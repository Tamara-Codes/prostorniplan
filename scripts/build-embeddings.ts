/**
 * One-shot build script: chunks all plan .txt files, calls Gemini's
 * text-embedding-004 (RETRIEVAL_DOCUMENT task type, 768 dims), writes the
 * result to data/plans/<plan-id>.embeddings.json.
 *
 * Run with:
 *   node --experimental-strip-types scripts/build-embeddings.ts
 *
 * Requires GEMINI_API_KEY in env (or in .env.local — we load it manually).
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import { chunkPlanFromLines, pickSnippet, type Chunk } from "../lib/chunker.ts";
import { extractPdfPages } from "../lib/pdf-extract.ts";

type PlanDoc = {
  id: string;     // "odluka" | "obrazlozenje"
  title: string;
  pdf_file: string; // filename in data/plans/
};

type PlanBuildSpec = {
  plan_id: string;
  documents: PlanDoc[];
};

// Mirror of the Plan defs in lib/plans.ts — kept here so the build script
// has zero @/ alias dependencies and can run with raw `node`.
const PLAN_SPECS: PlanBuildSpec[] = [
  {
    plan_id: "rijeka-ppug",
    documents: [
      { id: "odluka",       title: "Odluka o donošenju PPUG-a Rijeke",      pdf_file: "rijeka-ppug.pdf" },
      { id: "obrazlozenje", title: "Obrazloženje PPUG-a Rijeke",            pdf_file: "rijeka-ppug-obrazlozenje.pdf" },
    ],
  },
  {
    plan_id: "rijeka-gup",
    documents: [
      { id: "odluka",       title: "Odluka o donošenju GUP-a Rijeke",       pdf_file: "rijeka-gup.pdf" },
      { id: "obrazlozenje", title: "Obrazloženje GUP-a Rijeke",             pdf_file: "rijeka-gup-obrazlozenje.pdf" },
    ],
  },
  {
    plan_id: "rijeka-upu-pehlin",
    documents: [
      { id: "tekstualni",   title: "UPU Pehlin — Tekstualni dio",           pdf_file: "rijeka-upu-pehlin.pdf" },
    ],
  },
  {
    plan_id: "rijeka-upu-lukovici",
    documents: [
      { id: "tekstualni",   title: "UPU Lukovići-Brašćine-Pulac — Tekstualni dio", pdf_file: "rijeka-upu-lukovici.pdf" },
    ],
  },
  {
    plan_id: "rijeka-upu-srdoci",
    documents: [
      { id: "tekstualni",   title: "UPU komunalno-servisno Srdoči — Tekstualni dio", pdf_file: "rijeka-upu-srdoci.pdf" },
    ],
  },
  {
    plan_id: "rijeka-upu-gornja-drenova",
    documents: [
      { id: "tekstualni",   title: "UPU Gornja Drenova — Tekstualni dio",   pdf_file: "rijeka-upu-gornja-drenova.pdf" },
    ],
  },
  {
    plan_id: "rijeka-upu-rujevica-sport",
    documents: [
      { id: "tekstualni",   title: "UPU sportskog područja Rujevica — Tekstualni dio i prilozi", pdf_file: "rijeka-upu-rujevica-sport.pdf" },
    ],
  },
  {
    plan_id: "rijeka-upu-krnjevo",
    documents: [
      { id: "tekstualni",   title: "UPU dijela područja Krnjevo — Tekstualni dio", pdf_file: "rijeka-upu-krnjevo.pdf" },
    ],
  },
  {
    plan_id: "rijeka-upu-pavlovac",
    documents: [
      { id: "odredbe",      title: "UPU Pavlovac — Odredbe za provođenje",  pdf_file: "rijeka-upu-pavlovac-odredbe.pdf" },
      { id: "obrazlozenje", title: "UPU Pavlovac — Obrazloženje",           pdf_file: "rijeka-upu-pavlovac-obrazlozenje.pdf" },
    ],
  },
  {
    plan_id: "rijeka-upu-rujevica-centar",
    documents: [
      { id: "odredbe",      title: "UPU sekundarnog gradskog središta Rujevica — Odredbe za provođenje", pdf_file: "rijeka-upu-rujevica-centar-odredbe.pdf" },
    ],
  },
];

const EMBED_MODEL = "gemini-embedding-001";
const EMBED_DIMS = 768;
const BATCH_SIZE = 50;          // batchEmbedContents accepts up to 100
const TASK_TYPE = "RETRIEVAL_DOCUMENT";
const API_BASE = "https://generativelanguage.googleapis.com/v1beta";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const PLANS_DIR = path.join(PROJECT_ROOT, "data", "plans");

// --- env loader (no dotenv dep) -------------------------------------------

async function loadDotEnv() {
  for (const name of [".env.local", ".env"]) {
    const p = path.join(PROJECT_ROOT, name);
    try {
      const raw = await fs.readFile(p, "utf8");
      for (const line of raw.split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
        if (!m) continue;
        const key = m[1];
        let value = m[2];
        if ((value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = value;
      }
    } catch {
      // file not present — ignore
    }
  }
}

// --- encoding repair ------------------------------------------------------

/**
 * Some PDFs (e.g. UPU Pehlin — Acrobat PDFMaker 9.1 from Word) embed font
 * subsets without ToUnicode tables. Both pdftotext and pdfjs-dist then map
 * Croatian diacritics to Latin-1 lookalikes:
 *
 *   þ → č    ÿ → đ    ü → ć    û → Ć    ý → Č    Ĉ → Đ
 *
 * The substitution is deterministic per font, so we can repair it in
 * post-processing. We detect the bug by counting þ/ÿ in extracted text;
 * trigger only when the file looks broken so we never corrupt well-extracted
 * plans that happen to contain "ÿ" in a literal glyph table.
 */
type LineLike = { text: string };

function repairBrokenEncodingLines<T extends LineLike>(lines: T[], pdfFile: string): T[] {
  let thorn = 0;
  let yuml = 0;
  let cset = 0;
  for (const l of lines) {
    for (const ch of l.text) {
      if (ch === "þ") thorn++;
      else if (ch === "ÿ") yuml++;
      else if (ch === "č") cset++;
    }
  }
  const broken = thorn > 20 && yuml > 20 && cset < 5;
  if (!broken) return lines;
  console.log(`    ⚠ ${pdfFile}: broken font encoding detected, repairing…`);
  return lines.map((l) => ({ ...l, text: repairText(l.text) }));
}

function repairText(s: string): string {
  return s
    .replace(/þ/g, "č")
    .replace(/ÿ/g, "đ")
    .replace(/ü/g, "ć")
    .replace(/û/g, "Ć")
    .replace(/ý/g, "Č")
    .replace(/Ĉ/g, "Đ")
    .replace(/º/g, "°");
}

// --- main -----------------------------------------------------------------

type StoredChunk = Chunk & {
  doc_title: string;
  snippet: string;
  embedding: number[];
};

type EmbeddingsFile = {
  plan_id: string;
  model: string;
  dimensions: number;
  built_at: string;
  chunks: StoredChunk[];
};

async function batchEmbed(texts: string[], apiKey: string): Promise<number[][]> {
  // batchEmbedContents accepts heterogeneous requests, each with its own
  // task_type / output_dimensionality. Snake_case is the REST convention.
  const body = {
    requests: texts.map((t) => ({
      model: `models/${EMBED_MODEL}`,
      content: { parts: [{ text: t }] },
      task_type: TASK_TYPE,
      output_dimensionality: EMBED_DIMS,
    })),
  };
  const url = `${API_BASE}/models/${EMBED_MODEL}:batchEmbedContents?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`batchEmbedContents failed: ${res.status} ${txt.slice(0, 500)}`);
  }
  const data = (await res.json()) as { embeddings: Array<{ values: number[] }> };
  if (!data.embeddings || data.embeddings.length !== texts.length) {
    throw new Error(`Embeddings count mismatch: got ${data.embeddings?.length}, expected ${texts.length}`);
  }
  return data.embeddings.map((e) => e.values);
}

async function buildPlan(spec: PlanBuildSpec, apiKey: string) {
  console.log(`\n=== Plan: ${spec.plan_id} ===`);

  // 1. Extract every PDF, build line-aware chunks with bboxes
  const allChunks: Array<Chunk & { doc_title: string; snippet: string }> = [];
  for (const doc of spec.documents) {
    const pdfPath = path.join(PLANS_DIR, doc.pdf_file);
    process.stdout.write(`  ${doc.id}: extracting ${doc.pdf_file}…`);
    const pages = await extractPdfPages(pdfPath);
    const rawLines = pages.flatMap((p) => p.lines);
    const lines = repairBrokenEncodingLines(rawLines, doc.pdf_file);
    process.stdout.write(` ${pages.length} pages, ${lines.length} lines\n`);

    const chunks = chunkPlanFromLines(lines, doc.id);
    console.log(`  ${doc.id}: ${chunks.length} chunks`);
    for (const c of chunks) {
      allChunks.push({ ...c, doc_title: doc.title, snippet: pickSnippet(c.text) });
    }
  }
  console.log(`  total: ${allChunks.length} chunks`);

  // 2. Embed in batches
  const stored: StoredChunk[] = [];
  let dims = 0;

  for (let i = 0; i < allChunks.length; i += BATCH_SIZE) {
    const batch = allChunks.slice(i, i + BATCH_SIZE);
    const t0 = Date.now();
    const vectors = await batchEmbed(batch.map((c) => c.text), apiKey);
    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    for (let j = 0; j < batch.length; j++) {
      const emb = vectors[j];
      if (!dims) dims = emb.length;
      stored.push({ ...batch[j], embedding: emb });
    }
    console.log(`  embedded ${stored.length}/${allChunks.length} (+${batch.length} in ${elapsed}s)`);
  }

  // 3. Write JSON
  const out: EmbeddingsFile = {
    plan_id: spec.plan_id,
    model: EMBED_MODEL,
    dimensions: dims,
    built_at: new Date().toISOString(),
    chunks: stored,
  };
  const outPath = path.join(PLANS_DIR, `${spec.plan_id}.embeddings.json`);
  await fs.writeFile(outPath, JSON.stringify(out));
  const sizeMb = ((JSON.stringify(out).length) / 1024 / 1024).toFixed(2);
  console.log(`  → wrote ${outPath} (${sizeMb} MB, ${dims} dims)`);
}

async function main() {
  await loadDotEnv();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY not set (checked env, .env.local, .env)");
    process.exit(1);
  }
  for (const spec of PLAN_SPECS) {
    await buildPlan(spec, apiKey);
  }
  console.log("\nDone.");
}

main().catch((err) => {
  console.error("Build failed:", err);
  process.exit(1);
});
