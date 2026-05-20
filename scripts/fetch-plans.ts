/**
 * Fetch all Rijeka spatial-plan PDFs we want in the RAG corpus, then
 * extract page-aware .txt files (`[STRANICA N]` markers between pages)
 * matching the convention of the existing rijeka-gup.txt.
 *
 * Run with:
 *   node --experimental-strip-types scripts/fetch-plans.ts
 *
 * Idempotent — skips PDFs already on disk and .txt files that look fresh.
 * Re-run with FORCE=1 to overwrite.
 *
 * Requires `pdftotext` (poppler-utils) on PATH. Confirmed installed at
 * /usr/bin/pdftotext.
 */

import { promises as fs } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const exec = promisify(execFile);

type PdfDoc = {
  doc_id: string;          // "odluka" | "obrazlozenje" | "tekstualni"…
  title: string;
  url: string;
  text_file: string;       // output .txt filename
  pdf_file: string;        // local PDF filename
};

type PlanSpec = {
  plan_id: string;
  documents: PdfDoc[];
};

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const PLANS_DIR = path.join(PROJECT_ROOT, "data", "plans");

// ── Inventory: PPUG + 8 in-force UPUs ─────────────────────────────────────
// URLs verified against rijeka.hr (2026-05). All "neslužbeni pročišćeni
// tekst" where available; older UPUs publish only the combined Tekstualni
// dio PDF (Odluka + Obrazloženje merged), which we ingest under
// doc_id "tekstualni" so the citation pane labels it sensibly.

const SPECS: PlanSpec[] = [
  {
    plan_id: "rijeka-ppug",
    documents: [
      {
        doc_id: "odluka",
        title: "Odluka o donošenju PPUG-a (pročišćeni tekst)",
        url: "https://www.rijeka.hr/wp-content/uploads/2020/03/Odluka-o-donošenju-Prostornog-plana-uređenja-Grada-Rijeke-neslužbeni-pročišćeni-tekst-1.pdf",
        pdf_file: "rijeka-ppug.pdf",
        text_file: "rijeka-ppug.txt",
      },
      {
        doc_id: "obrazlozenje",
        title: "Obrazloženje PPUG-a (pročišćeni tekst)",
        url: "https://www.rijeka.hr/wp-content/uploads/2020/03/Obrazlozenje-Prostornog-plana-uređenja-Grada-Rijeke-neslužbeni-pročišćeni-tekst-1.pdf",
        pdf_file: "rijeka-ppug-obrazlozenje.pdf",
        text_file: "rijeka-ppug-obrazlozenje.txt",
      },
    ],
  },
  {
    plan_id: "rijeka-upu-pehlin",
    documents: [
      {
        doc_id: "tekstualni",
        title: "UPU područja Pehlin — Tekstualni dio",
        url: "https://www.rijeka.hr/wp-content/uploads/2016/09/Tekstualni.pdf",
        pdf_file: "rijeka-upu-pehlin.pdf",
        text_file: "rijeka-upu-pehlin.txt",
      },
    ],
  },
  {
    plan_id: "rijeka-upu-lukovici",
    documents: [
      {
        doc_id: "tekstualni",
        title: "UPU područja Lukovići-Brašćine-Pulac — Tekstualni dio",
        url: "https://www.rijeka.hr/wp-content/uploads/2016/08/UPU-3-1.pdf",
        pdf_file: "rijeka-upu-lukovici.pdf",
        text_file: "rijeka-upu-lukovici.txt",
      },
    ],
  },
  {
    plan_id: "rijeka-upu-srdoci",
    documents: [
      {
        doc_id: "tekstualni",
        title: "UPU komunalno-servisnog područja Srdoči — Tekstualni dio",
        url: "https://www.rijeka.hr/wp-content/uploads/2016/08/UPU-4.pdf",
        pdf_file: "rijeka-upu-srdoci.pdf",
        text_file: "rijeka-upu-srdoci.txt",
      },
    ],
  },
  {
    plan_id: "rijeka-upu-gornja-drenova",
    documents: [
      {
        doc_id: "tekstualni",
        title: "UPU gradskog područja Gornja Drenova — Tekstualni dio",
        url: "https://www.rijeka.hr/wp-content/uploads/2016/08/UPU-5.pdf",
        pdf_file: "rijeka-upu-gornja-drenova.pdf",
        text_file: "rijeka-upu-gornja-drenova.txt",
      },
    ],
  },
  {
    plan_id: "rijeka-upu-rujevica-sport",
    documents: [
      {
        doc_id: "tekstualni",
        title: "UPU sportskog područja Rujevica — Tekstualni dio i prilozi",
        url: "https://www.rijeka.hr/wp-content/uploads/2017/05/UPU_sport_Rujevica_tekstualni_dio_i_prilozi.pdf",
        pdf_file: "rijeka-upu-rujevica-sport.pdf",
        text_file: "rijeka-upu-rujevica-sport.txt",
      },
    ],
  },
  {
    plan_id: "rijeka-upu-krnjevo",
    documents: [
      {
        doc_id: "tekstualni",
        title: "UPU dijela područja Krnjevo — Tekstualni dio",
        url: "https://www.rijeka.hr/wp-content/uploads/2018/05/UPU_Krnjevo_Tekstualni_dio.pdf",
        pdf_file: "rijeka-upu-krnjevo.pdf",
        text_file: "rijeka-upu-krnjevo.txt",
      },
    ],
  },
  {
    plan_id: "rijeka-upu-pavlovac",
    documents: [
      {
        doc_id: "odredbe",
        title: "UPU dijela stambenog područja Pavlovac — Odredbe za provođenje",
        url: "https://www.rijeka.hr/wp-content/uploads/2021/04/UPU-dijela-stambenog-područja-Pavlovac-Odredbe-za-provođenje.pdf",
        pdf_file: "rijeka-upu-pavlovac-odredbe.pdf",
        text_file: "rijeka-upu-pavlovac-odredbe.txt",
      },
      {
        doc_id: "obrazlozenje",
        title: "UPU dijela stambenog područja Pavlovac — Obrazloženje",
        url: "https://www.rijeka.hr/wp-content/uploads/2021/04/UPU-dijela-stambenog-područja-Pavlovac-Obrazloženje.pdf",
        pdf_file: "rijeka-upu-pavlovac-obrazlozenje.pdf",
        text_file: "rijeka-upu-pavlovac-obrazlozenje.txt",
      },
    ],
  },
  {
    plan_id: "rijeka-upu-rujevica-centar",
    documents: [
      {
        doc_id: "odredbe",
        title: "UPU sekundarnog gradskog središta Rujevica — Odredbe za provođenje",
        url: "https://www.rijeka.hr/wp-content/uploads/2024/11/Urbanistički-plan-uređenja-sekundarnog-gradskog-središta-Rujevica-Odredbe-za-provođenje.pdf",
        pdf_file: "rijeka-upu-rujevica-centar-odredbe.pdf",
        text_file: "rijeka-upu-rujevica-centar-odredbe.txt",
      },
    ],
  },
];

const FORCE = process.env.FORCE === "1";

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function fetchPdf(doc: PdfDoc): Promise<string> {
  const pdfPath = path.join(PLANS_DIR, doc.pdf_file);
  if (!FORCE && (await exists(pdfPath))) {
    const stat = await fs.stat(pdfPath);
    console.log(`  ✓ ${doc.pdf_file} (${(stat.size / 1024).toFixed(0)} KB, cached)`);
    return pdfPath;
  }
  console.log(`  ↓ ${doc.pdf_file}`);
  const res = await fetch(doc.url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${doc.url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  // Sanity-check: PDFs start with "%PDF-" magic bytes
  if (!buf.slice(0, 5).toString("ascii").startsWith("%PDF-")) {
    throw new Error(`Not a PDF (first bytes: ${buf.slice(0, 16).toString("hex")}) — ${doc.url}`);
  }
  await fs.writeFile(pdfPath, buf);
  console.log(`    → ${(buf.length / 1024).toFixed(0)} KB`);
  return pdfPath;
}

async function extractText(pdfPath: string, doc: PdfDoc): Promise<void> {
  const txtPath = path.join(PLANS_DIR, doc.text_file);
  if (!FORCE && (await exists(txtPath))) {
    console.log(`  ✓ ${doc.text_file} (cached)`);
    return;
  }
  // pdftotext writes to stdout when output is "-"; -layout preserves columns;
  // page breaks come through as form-feed (\f) characters.
  const { stdout } = await exec("pdftotext", ["-layout", pdfPath, "-"], {
    maxBuffer: 50 * 1024 * 1024,
  });
  const fixed = repairBrokenEncoding(stdout, doc.text_file);
  const withMarkers = insertPageMarkers(fixed);
  await fs.writeFile(txtPath, withMarkers);
  const pages = (withMarkers.match(/\[STRANICA \d+\]/g) || []).length;
  console.log(`  → ${doc.text_file} (${pages} pages, ${(withMarkers.length / 1024).toFixed(0)} KB)`);
}

/**
 * Some Acrobat PDFMaker 9.1-produced PDFs (e.g. UPU Pehlin) embed Arial
 * subsets without ToUnicode tables. pdftotext then maps glyph indices via a
 * fallback that turns Croatian diacritics into Latin-1 lookalikes:
 *
 *   þ → č    ÿ → đ    ü → ć    û → Ć    ý → Č    Ĉ → Đ
 *
 * The substitution is deterministic per font, so we can repair it in
 * post-processing. We trigger only when the file contains a meaningful
 * number of þ/ÿ characters AND lacks the proper Croatian letters — that
 * way we never corrupt a well-extracted plan that happens to mention "ÿ"
 * in a quoted glyph table.
 */
function repairBrokenEncoding(text: string, filename: string): string {
  const looksBroken =
    (text.match(/þ/g) || []).length > 20 &&
    (text.match(/ÿ/g) || []).length > 20 &&
    (text.match(/č/g) || []).length < 5;
  if (!looksBroken) return text;
  console.log(`    ⚠ ${filename}: detected broken font encoding, repairing…`);
  return text
    .replace(/þ/g, "č")
    .replace(/ÿ/g, "đ")
    .replace(/ü/g, "ć")
    .replace(/û/g, "Ć")
    .replace(/ý/g, "Č")
    .replace(/Ĉ/g, "Đ")
    .replace(/º/g, "°");
}

/**
 * pdftotext emits a form-feed (\x0c) between pages. We replace each \f with
 * a `[STRANICA N]` line so lib/chunker.ts can find page boundaries the same
 * way it does for the existing GUP files.
 */
function insertPageMarkers(raw: string): string {
  const lines: string[] = ["[STRANICA 1]"];
  let pageNo = 1;
  for (const line of raw.split(/\r?\n/)) {
    // A line may contain a form-feed mid-line if the page break landed
    // between glyph runs; we split on \f to handle that cleanly.
    const parts = line.split("\f");
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) {
        pageNo += 1;
        lines.push(`[STRANICA ${pageNo}]`);
      }
      if (parts[i].length > 0) lines.push(parts[i]);
    }
  }
  return lines.join("\n");
}

async function main() {
  await fs.mkdir(PLANS_DIR, { recursive: true });
  for (const spec of SPECS) {
    console.log(`\n=== ${spec.plan_id} ===`);
    for (const doc of spec.documents) {
      const pdfPath = await fetchPdf(doc);
      await extractText(pdfPath, doc);
    }
  }
  console.log("\nDone.");
}

main().catch((err) => {
  console.error("\nFailed:", err);
  process.exit(1);
});
