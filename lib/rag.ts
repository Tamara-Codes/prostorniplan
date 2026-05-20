import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Tiny in-process vector store for spatial plan chunks.
 *
 *   load once at first request   →   in-memory array of chunks + vectors
 *   embed user query (Gemini)    →   cosine search, top-K
 *   return chunks with snippet   →   frontend uses snippet for PDF highlight
 *
 * One JSON file per plan (built by scripts/build-embeddings.ts). Loaded
 * lazily and cached in a module-level Map for the process lifetime.
 */

const EMBED_MODEL = "gemini-embedding-001";
const EMBED_DIMS = 768;
const API_BASE = "https://generativelanguage.googleapis.com/v1beta";

type LineBox = { x: number; y: number; w: number; h: number };

/** page (1-indexed) → list of line boxes in PDF user-space coords */
export type ChunkBBoxes = Record<number, LineBox[]>;

type StoredChunk = {
  doc_id: string;
  chunk_index: number;
  page: number;
  label: string;
  text: string;
  doc_title: string;
  snippet: string;
  bboxes?: ChunkBBoxes;
  embedding: number[];
};

type EmbeddingsFile = {
  plan_id: string;
  model: string;
  dimensions: number;
  built_at: string;
  chunks: StoredChunk[];
};

export type RetrievedChunk = {
  plan_id: string;
  plan_kratko: string;
  plan_vrsta: string;
  doc_id: string;
  doc_title: string;
  chunk_index: number;
  page: number;
  label: string;
  text: string;
  snippet: string;
  similarity: number;
  /** Original cosine similarity before specificity weighting (debug only). */
  raw_similarity?: number;
  bboxes?: ChunkBBoxes;
};

const planCache = new Map<string, Promise<EmbeddingsFile>>();

function loadPlanEmbeddings(planId: string): Promise<EmbeddingsFile> {
  const cached = planCache.get(planId);
  if (cached) return cached;
  const filePath = path.join(process.cwd(), "data", "plans", `${planId}.embeddings.json`);
  const promise = fs.readFile(filePath, "utf8").then((raw) => {
    const data = JSON.parse(raw) as EmbeddingsFile;
    if (data.dimensions !== EMBED_DIMS) {
      console.warn(
        `[rag] plan ${planId}: embeddings file has ${data.dimensions} dims, ` +
          `expected ${EMBED_DIMS}. Rebuild with scripts/build-embeddings.ts.`
      );
    }
    return data;
  });
  planCache.set(planId, promise);
  // If the file read fails, clear cache so a retry can succeed
  promise.catch(() => planCache.delete(planId));
  return promise;
}

export async function embedQuery(query: string, apiKey: string): Promise<number[]> {
  const url = `${API_BASE}/models/${EMBED_MODEL}:embedContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: `models/${EMBED_MODEL}`,
      content: { parts: [{ text: query }] },
      task_type: "RETRIEVAL_QUERY",
      output_dimensionality: EMBED_DIMS,
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`embedContent failed: ${res.status} ${txt.slice(0, 500)}`);
  }
  const data = (await res.json()) as { embedding: { values: number[] } };
  return data.embedding.values;
}

function cosine(a: number[], b: number[]): number {
  // Gemini embeddings are normalised — dot product == cosine similarity.
  // We still compute defensively (a few extra ops per chunk, ~1k chunks).
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

export type PlanForSearch = {
  id: string;
  kratko: string;
  vrsta: string;
  /** Higher = more specific. Drives the similarity boost. */
  specificity: number;
};

/**
 * Cross-plan retrieval. Scores every chunk from every applicable plan
 * against the query, applies a small specificity boost so more-specific
 * plans (UPU > GUP > PPUG) tend to win ties, and returns the global top-K.
 *
 * The boost is intentionally small (8 % per specificity step) so that a
 * clearly-more-relevant GUP chunk can still outrank a marginally-related
 * UPU chunk. The model handles the hierarchy explicitly via the system
 * prompt; the boost just nudges retrieval in the right direction.
 */
export async function searchPlans(
  plans: PlanForSearch[],
  queryEmbedding: number[],
  topK = 6
): Promise<RetrievedChunk[]> {
  if (plans.length === 0) return [];

  const SPECIFICITY_BOOST = 0.08;
  // Load all plan embeddings in parallel.
  const loaded = await Promise.all(
    plans.map(async (p) => ({ plan: p, file: await loadPlanEmbeddings(p.id) }))
  );

  type Scored = {
    plan: PlanForSearch;
    chunk: StoredChunk;
    raw: number;
    weighted: number;
  };
  const scored: Scored[] = [];
  for (const { plan, file } of loaded) {
    const weight = 1 + SPECIFICITY_BOOST * plan.specificity;
    for (const c of file.chunks) {
      const raw = cosine(c.embedding, queryEmbedding);
      scored.push({ plan, chunk: c, raw, weighted: raw * weight });
    }
  }
  scored.sort((a, b) => b.weighted - a.weighted);

  return scored.slice(0, topK).map(({ plan, chunk: c, raw, weighted }) => ({
    plan_id: plan.id,
    plan_kratko: plan.kratko,
    plan_vrsta: plan.vrsta,
    doc_id: c.doc_id,
    doc_title: c.doc_title,
    chunk_index: c.chunk_index,
    page: c.page,
    label: c.label,
    text: c.text,
    snippet: c.snippet,
    similarity: weighted,
    raw_similarity: raw,
    bboxes: c.bboxes,
  }));
}

/**
 * Single-plan retrieval. Retained for backward compatibility; new callers
 * should prefer searchPlans with the resolved set of applicable plans.
 */
export async function searchPlan(
  planId: string,
  queryEmbedding: number[],
  topK = 6,
  meta?: { kratko?: string; vrsta?: string }
): Promise<RetrievedChunk[]> {
  return searchPlans(
    [{ id: planId, kratko: meta?.kratko ?? planId, vrsta: meta?.vrsta ?? "", specificity: 0 }],
    queryEmbedding,
    topK
  );
}

/**
 * Render retrieved chunks as a numbered context block for the LLM prompt.
 * The model only sees [N] labels — it does NOT need to remember page
 * numbers or copy snippets, because the frontend resolves [N] → page/snippet
 * from the same sources list.
 */
export function formatSourcesForPrompt(sources: RetrievedChunk[]): string {
  return sources
    .map((s, i) => {
      // Lead the header with the plan so the model can apply the hierarchy
      // (UPU > GUP > PPUG) when sources from different plans disagree.
      const header = `[${i + 1}] ${s.plan_kratko} (${s.plan_vrsta}) — ${s.doc_title} — ${s.label} — str. ${s.page}`;
      return `${header}\n${s.text}`;
    })
    .join("\n\n---\n\n");
}
