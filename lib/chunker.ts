/**
 * Page-aware chunking for spatial plan .txt files.
 *
 * Inputs: text with [STRANICA N] page markers (produced by our PDF→txt extractor).
 *
 * Strategies (chosen per-document):
 *   - "article"  — split on `Članak N.` boundaries (Odluka)
 *   - "section"  — split on numbered section headings `N.N.N...` (Obrazloženje)
 *   - "fixed"    — fallback fixed-size sliding window at paragraph boundaries
 *
 * Each chunk knows its starting page so the frontend can deep-link the PDF
 * viewer without asking the model to "remember" page numbers.
 */

export type ChunkStrategy = "article" | "section" | "fixed";

export type Chunk = {
  doc_id: string;       // "odluka" | "obrazlozenje"
  chunk_index: number;  // sequential within the doc
  page: number;         // page where the chunk starts
  label: string;        // e.g. "Članak 47" or "3.2.4.4 Proizvodnja..."
  text: string;         // verbatim chunk body
  /**
   * Per-page line rectangles in PDF user-space units (origin bottom-left).
   * Populated by chunkPlanFromLines; absent when chunking pure .txt.
   */
  bboxes?: ChunkBBoxes;
};

export type LineBox = { x: number; y: number; w: number; h: number };

/** page → list of line rectangles for the chunk on that page */
export type ChunkBBoxes = Record<number, LineBox[]>;

/**
 * Line input shape consumed by chunkPlanFromLines. Mirrors PdfLine in
 * lib/pdf-extract.ts but defined here so the build script can pass
 * either real PDF lines or synthetic ones.
 */
export type ChunkLine = {
  page: number;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

const TARGET_CHARS = 1400;
const MAX_CHARS = 2200;
const OVERLAP_CHARS = 180;

/**
 * Walk a plan .txt file line by line, building chunks. Returns chunks with
 * a `page` attribute taken from the most recent `[STRANICA N]` marker.
 */
export function chunkPlanText(rawText: string, docId: string): Chunk[] {
  const strategy = pickStrategy(rawText);
  return chunkWithStrategy(rawText, docId, strategy);
}

function pickStrategy(text: string): ChunkStrategy {
  const articleCount = (text.match(/^\s*Članak\s+\d/gm) || []).length;
  if (articleCount >= 20) return "article";
  const sectionCount = (text.match(/^\s*\d+\.\d+(\.\d+)*\.?\s+\S/gm) || []).length;
  if (sectionCount >= 20) return "section";
  return "fixed";
}

function chunkWithStrategy(text: string, docId: string, strategy: ChunkStrategy): Chunk[] {
  const lines = text.split(/\r?\n/);
  const chunks: Chunk[] = [];

  let currentPage = 1;
  let currentLabel = "";
  let buf: string[] = [];
  let bufStartPage = 1;
  let bufLabel = "";

  const flush = (forceLabel?: string) => {
    const body = buf.join("\n").trim();
    if (body.length < 40) return; // skip near-empty
    chunks.push({
      doc_id: docId,
      chunk_index: chunks.length,
      page: bufStartPage,
      label: forceLabel ?? bufLabel,
      text: body,
    });
    buf = [];
  };

  const startNewChunk = (label: string) => {
    flush();
    bufLabel = label;
    bufStartPage = currentPage;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();

    const pageMatch = line.match(/^\[STRANICA\s+(\d+)\]/);
    if (pageMatch) {
      currentPage = parseInt(pageMatch[1], 10);
      // page marker itself is not part of any chunk body
      continue;
    }

    if (strategy === "article") {
      const articleMatch = line.match(/^\s*Članak\s+(\d+[a-zA-Z]?)\.?/);
      if (articleMatch) {
        currentLabel = `Članak ${articleMatch[1]}`;
        startNewChunk(currentLabel);
        buf.push(line);
        continue;
      }
    } else if (strategy === "section") {
      // headings like "3.2.4.4.2.3.   Some text" — must have at least one dot,
      // and the trailing text must look like a heading (Title Case-ish, short)
      const sectionMatch = line.match(/^\s*(\d+\.\d+(?:\.\d+)*\.?)\s+(.{2,80})$/);
      if (sectionMatch && !line.match(/\d+\s+m²|tona|godišnje/i)) {
        const heading = `${sectionMatch[1]} ${sectionMatch[2].trim()}`.slice(0, 90);
        currentLabel = heading;
        startNewChunk(currentLabel);
        buf.push(line);
        continue;
      }
    }

    buf.push(line);

    // Size guard — split oversized chunks at paragraph boundaries
    const accum = buf.join("\n");
    if (accum.length >= MAX_CHARS) {
      // try to split at a blank line near the end
      const splitIdx = findSoftSplit(buf, TARGET_CHARS);
      const head = buf.slice(0, splitIdx).join("\n").trim();
      const tail = buf.slice(splitIdx).join("\n");
      if (head.length >= 40) {
        chunks.push({
          doc_id: docId,
          chunk_index: chunks.length,
          page: bufStartPage,
          label: bufLabel || currentLabel || `str. ${bufStartPage}`,
          text: head,
        });
      }
      // restart buffer with overlap (last ~OVERLAP chars of head)
      const overlap = head.slice(-OVERLAP_CHARS);
      buf = [overlap, tail].filter(Boolean);
      bufStartPage = currentPage;
      bufLabel = currentLabel || `str. ${currentPage}`;
    }
  }

  flush();

  // For fixed strategy or fallback, ensure every chunk has a label
  return chunks.map((c) => ({
    ...c,
    label: c.label || `str. ${c.page}`,
  }));
}

/**
 * Find a paragraph boundary index in `buf` that puts ~targetChars in the head.
 * Returns a line index (not char offset).
 */
function findSoftSplit(buf: string[], targetChars: number): number {
  let chars = 0;
  let lastBlank = -1;
  for (let i = 0; i < buf.length; i++) {
    chars += buf[i].length + 1;
    if (buf[i].trim() === "") lastBlank = i;
    if (chars >= targetChars) {
      if (lastBlank > 0) return lastBlank;
      return i + 1;
    }
  }
  return buf.length;
}

/**
 * Pick a short verbatim snippet (5-12 words) from a chunk that is
 * representative of its content — used as the highlight keyword in the
 * PDF viewer. Prefers the first informative content line, skipping
 * headings, page markers, and structural noise.
 */
export function pickSnippet(chunkText: string, maxChars = 80): string {
  const lines = chunkText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (!isInformativeLine(line)) continue;
    if (line.length <= maxChars) return line;
    const cut = line.slice(0, maxChars);
    const lastSpace = cut.lastIndexOf(" ");
    return lastSpace > 30 ? cut.slice(0, lastSpace) : cut;
  }
  // fallback: stitched content (skip noise lines)
  const flat = lines.filter(isInformativeLine).join(" ").replace(/\s+/g, " ").trim();
  if (!flat) return chunkText.replace(/\s+/g, " ").trim().slice(0, maxChars);
  if (flat.length <= maxChars) return flat;
  const cut = flat.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(" ");
  return lastSpace > 30 ? cut.slice(0, lastSpace) : cut;
}

/**
 * PDF-line-aware chunker. Consumes lines emitted by lib/pdf-extract.ts
 * and produces chunks that carry per-page bounding boxes for the
 * contributing lines. Strategy detection (article/section/fixed) mirrors
 * chunkPlanText so retrieval quality stays consistent.
 *
 * Why a separate entry point? The old chunker walks raw .txt with
 * [STRANICA N] markers. PDF lines already know their page, and joining
 * lines into chunk text needs to preserve the per-line bbox mapping —
 * easier to keep these two flows distinct than to retrofit.
 */
export function chunkPlanFromLines(lines: ChunkLine[], docId: string): Chunk[] {
  const strategy = pickStrategyFromLines(lines);
  return chunkLinesWithStrategy(lines, docId, strategy);
}

function pickStrategyFromLines(lines: ChunkLine[]): ChunkStrategy {
  const articleCount = lines.filter((l) => /^\s*Članak\s+\d/.test(l.text)).length;
  if (articleCount >= 20) return "article";
  const sectionCount = lines.filter((l) =>
    /^\s*\d+\.\d+(\.\d+)*\.?\s+\S/.test(l.text)
  ).length;
  if (sectionCount >= 20) return "section";
  return "fixed";
}

function chunkLinesWithStrategy(
  lines: ChunkLine[],
  docId: string,
  strategy: ChunkStrategy
): Chunk[] {
  const chunks: Chunk[] = [];

  // Buffer of lines currently composing the next chunk.
  let buf: ChunkLine[] = [];
  let bufLabel = "";
  let currentLabel = "";

  const flush = (forcedLabel?: string) => {
    const body = buf.map((l) => l.text).join("\n").trim();
    if (body.length < 40) {
      buf = [];
      return;
    }
    chunks.push({
      doc_id: docId,
      chunk_index: chunks.length,
      page: buf[0].page,
      label: forcedLabel ?? bufLabel ?? `str. ${buf[0].page}`,
      text: body,
      bboxes: groupLinesByPage(buf),
    });
    buf = [];
  };

  const startNewChunk = (label: string) => {
    flush();
    bufLabel = label;
  };

  for (const line of lines) {
    if (strategy === "article") {
      const m = line.text.match(/^\s*Članak\s+(\d+[a-zA-Z]?)\.?/);
      if (m) {
        currentLabel = `Članak ${m[1]}`;
        startNewChunk(currentLabel);
        buf.push(line);
        continue;
      }
    } else if (strategy === "section") {
      const m = line.text.match(/^\s*(\d+\.\d+(?:\.\d+)*\.?)\s+(.{2,80})$/);
      if (m && !line.text.match(/\d+\s+m²|tona|godišnje/i)) {
        const heading = `${m[1]} ${m[2].trim()}`.slice(0, 90);
        currentLabel = heading;
        startNewChunk(currentLabel);
        buf.push(line);
        continue;
      }
    }

    buf.push(line);

    // Size guard — split at line boundaries when we exceed MAX_CHARS.
    const accumLen = buf.reduce((n, l) => n + l.text.length + 1, 0);
    if (accumLen >= MAX_CHARS) {
      // Find a soft split: prefer a line index near TARGET_CHARS.
      const splitIdx = findLineSplit(buf, TARGET_CHARS);
      const head = buf.slice(0, splitIdx);
      const headText = head.map((l) => l.text).join("\n").trim();
      if (headText.length >= 40) {
        chunks.push({
          doc_id: docId,
          chunk_index: chunks.length,
          page: head[0].page,
          label: bufLabel || currentLabel || `str. ${head[0].page}`,
          text: headText,
          bboxes: groupLinesByPage(head),
        });
      }
      buf = buf.slice(splitIdx);
      bufLabel = currentLabel || (buf[0] ? `str. ${buf[0].page}` : bufLabel);
    }
  }

  flush();

  return chunks.map((c) => ({ ...c, label: c.label || `str. ${c.page}` }));
}

function findLineSplit(buf: ChunkLine[], targetChars: number): number {
  let chars = 0;
  for (let i = 0; i < buf.length; i++) {
    chars += buf[i].text.length + 1;
    if (chars >= targetChars) return Math.max(1, i);
  }
  return buf.length;
}

function groupLinesByPage(lines: ChunkLine[]): ChunkBBoxes {
  const out: ChunkBBoxes = {};
  for (const l of lines) {
    (out[l.page] ||= []).push({
      x: round2(l.x),
      y: round2(l.y),
      w: round2(l.width),
      h: round2(l.height),
    });
  }
  return out;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isInformativeLine(line: string): boolean {
  if (line.length < 25) return false;
  if (/^\[STRANICA/.test(line)) return false;
  if (/^Članak\s+\d/.test(line)) return false;
  if (/^\d+\.\d+(\.\d+)*\.?\s/.test(line)) return false; // numbered section heading
  // TOC dot-leader lines: ".........  83" or "Text ........ 14"
  if (/\.{6,}/.test(line)) return false;
  // mostly digits / punctuation
  const letters = (line.match(/[A-Za-zŠĐČĆŽšđčćž]/g) || []).length;
  if (letters < 15) return false;
  return true;
}
