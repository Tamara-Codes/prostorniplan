/**
 * Retrieval eval for Marica's RAG.
 *
 * For every golden question: build the retrieval query the same way the chat
 * route does, embed it, search the applicable plans, and check whether the
 * evidence strings from eval/golden.json appear in the retrieved chunks.
 *
 * Metrics
 *   hit@6   all evidence strings are in the 6 chunks the model would see
 *   hit@20  same, top 20 (tells us whether a reranker could help)
 *   MRR     1 / rank of the first chunk containing any evidence string
 *
 * Questions without evidence ("not-in-plan") are skipped here; they are
 * for the answer-quality eval.
 *
 * Run:
 *   node --experimental-strip-types --conditions=react-server eval/run-eval.ts [--label baseline]
 *
 * Needs GEMINI_API_KEY (env, .env.local or .env).
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import { embedQuery, searchPlans, type PlanForSearch, type RetrievedChunk } from "../lib/rag.ts";
import { findPlanById } from "../lib/plans.ts";

type Turn = { role: "user" | "model"; content: string };
type Golden = {
  id: string;
  category: string;
  plans: string[];
  zone?: string;
  history?: Turn[];
  question: string;
  expected: string;
  evidence: Array<{ plan: string; text: string }>;
};

const SPECIFICITY: Record<string, number> = { DPU: 4, UPU: 3, GUP: 2, PPUG: 1, PPUO: 1 };
const K_SEE = 6;
const K_WIDE = 20;
const ROOT = path.resolve(import.meta.dirname, "..");

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

async function loadDotEnv() {
  for (const name of [".env.local", ".env"]) {
    try {
      const raw = await fs.readFile(path.join(ROOT, name), "utf8");
      for (const line of raw.split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
        if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
      }
    } catch {
      /* not present */
    }
  }
}

/** Same as buildRetrievalQuery in app/api/chat/route.ts (baseline: last message only). */
function buildQuery(q: Golden): string {
  return q.zone ? `Zona ${q.zone}. ${q.question}` : q.question;
}

function planSpecs(ids: string[]): PlanForSearch[] {
  return ids.map((id) => {
    const p = findPlanById(id);
    if (!p) throw new Error(`Unknown plan ${id}`);
    return { id: p.id, kratko: p.kratko, vrsta: p.vrsta, specificity: SPECIFICITY[p.vrsta] ?? 0 };
  });
}

function evidenceFound(q: Golden, chunks: RetrievedChunk[]): boolean {
  return q.evidence.every((e) =>
    chunks.some((c) => c.plan_id === e.plan && norm(c.text).includes(norm(e.text)))
  );
}

function firstRank(q: Golden, chunks: RetrievedChunk[]): number | null {
  const i = chunks.findIndex((c) =>
    q.evidence.some((e) => c.plan_id === e.plan && norm(c.text).includes(norm(e.text)))
  );
  return i === -1 ? null : i + 1;
}

async function main() {
  await loadDotEnv();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY not set");
    process.exit(1);
  }
  const labelIdx = process.argv.indexOf("--label");
  const label = labelIdx > -1 ? process.argv[labelIdx + 1] : "run";

  const golden = JSON.parse(
    await fs.readFile(path.join(ROOT, "eval", "golden.json"), "utf8")
  ) as Golden[];
  const scored = golden.filter((q) => q.evidence.length > 0);

  const rows = [];
  for (const q of scored) {
    const query = buildQuery(q);
    const vec = await embedQuery(query, apiKey);
    const top = await searchPlans(planSpecs(q.plans), vec, K_WIDE);
    const rank = firstRank(q, top);
    const row = {
      id: q.id,
      category: q.category,
      query,
      hit6: evidenceFound(q, top.slice(0, K_SEE)),
      hit20: evidenceFound(q, top),
      rank,
      top6: top.slice(0, K_SEE).map((c) => ({
        plan: c.plan_id,
        page: c.page,
        label: c.label,
        sim: Number(c.similarity.toFixed(4)),
      })),
    };
    rows.push(row);
    console.log(
      `${row.hit6 ? "✓" : row.hit20 ? "~" : "✗"} ${q.id.padEnd(13)} rank=${rank ?? "-"}  ${q.question.slice(0, 70)}`
    );
  }

  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const summarize = (rs: typeof rows) => ({
    n: rs.length,
    hit6: Number(mean(rs.map((r) => (r.hit6 ? 1 : 0))).toFixed(3)),
    hit20: Number(mean(rs.map((r) => (r.hit20 ? 1 : 0))).toFixed(3)),
    mrr: Number(mean(rs.map((r) => (r.rank ? 1 / r.rank : 0))).toFixed(3)),
  });

  const byCategory: Record<string, ReturnType<typeof summarize>> = {};
  for (const cat of [...new Set(rows.map((r) => r.category))]) {
    byCategory[cat] = summarize(rows.filter((r) => r.category === cat));
  }
  const summary = { label, at: new Date().toISOString(), overall: summarize(rows), byCategory };

  console.log("\nOverall:", summary.overall);
  console.table(byCategory);

  const outDir = path.join(ROOT, "eval", "results");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `${summary.at.slice(0, 19).replace(/[:T]/g, "-")}-${label}.json`);
  await fs.writeFile(outPath, JSON.stringify({ summary, rows }, null, 1));
  console.log(`\n→ ${path.relative(ROOT, outPath)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
