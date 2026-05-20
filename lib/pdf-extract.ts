/**
 * Server-side PDF text extraction with positions.
 *
 * Uses pdfjs-dist's legacy Node build to walk each page and emit text
 * items with their bounding rectangles in PDF user-space units. Items
 * are then grouped into lines (same baseline) so downstream chunking
 * and highlighting can operate on logical lines rather than glyph runs.
 *
 * PDF coordinate convention: origin at bottom-left, Y increases upward.
 * We keep that convention in the output (transform[4]=x, transform[5]=y)
 * and let the renderer flip Y at display time using the viewport.
 */

import { promises as fs } from "node:fs";
import { createRequire } from "node:module";

// pdfjs-dist v3 is CJS-only and ships its Node-friendly bundle as
// legacy/build/pdf.js. Load it via createRequire so this file works
// under `node --experimental-strip-types` (native ESM context).
const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any
const pdfjsLib = require("pdfjs-dist/legacy/build/pdf.js") as any;

export type PdfTextItem = {
  str: string;
  x: number;          // PDF coords: left edge of the item
  y: number;          // PDF coords: baseline Y (transform[5])
  width: number;
  height: number;     // font height (transform[3])
  hasEOL: boolean;
};

export type PdfLine = {
  page: number;       // 1-indexed
  text: string;       // line text joined from items (single spaces between)
  // Bounding rectangle of the line in PDF user-space units.
  x: number;
  y: number;          // bottom-left Y
  width: number;
  height: number;
};

export type PdfPage = {
  pageNumber: number; // 1-indexed
  width: number;      // viewport width at scale=1 (PDF user-space)
  height: number;
  lines: PdfLine[];
};

export async function extractPdfPages(pdfPath: string): Promise<PdfPage[]> {
  const raw = await fs.readFile(pdfPath);
  const data = new Uint8Array(raw);

  const loadingTask = pdfjsLib.getDocument({
    data,
    // Run in main thread — pdfjs-dist Node ships without a worker.
    useWorkerFetch: false,
    isEvalSupported: false,
    useSystemFonts: false,
    standardFontDataUrl: undefined,
  });
  const doc = await loadingTask.promise;

  const pages: PdfPage[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();

    const items: PdfTextItem[] = [];
    for (const it of content.items as Array<Record<string, unknown>>) {
      // TextMarkedContent items don't have `str` — filter them out.
      if (typeof it.str !== "string") continue;
      const t = it.transform as number[] | undefined;
      if (!t || t.length < 6) continue;
      items.push({
        str: it.str as string,
        x: t[4],
        y: t[5],
        width: (it.width as number) ?? 0,
        height: (it.height as number) ?? Math.abs(t[3]),
        hasEOL: Boolean(it.hasEOL),
      });
    }

    const lines = groupItemsIntoLines(items).map((l) => ({ ...l, page: p }));
    pages.push({
      pageNumber: p,
      width: viewport.width,
      height: viewport.height,
      lines,
    });
  }

  await doc.cleanup();
  return pages;
}

/**
 * Group text items that share roughly the same baseline into single
 * logical lines. We tolerate a few PDF-unit difference because pdfjs
 * returns each glyph run as its own item, and a single line of text
 * can be split into several items due to font/style changes.
 */
function groupItemsIntoLines(items: PdfTextItem[]): PdfLine[] {
  if (items.length === 0) return [];

  // Sort top-to-bottom (PDF Y is bottom-up so higher Y = earlier line),
  // then left-to-right within a line.
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(a.y - b.y) > 2) return b.y - a.y;
    return a.x - b.x;
  });

  const lines: PdfLine[] = [];
  let bucket: PdfTextItem[] = [];

  const flush = () => {
    if (bucket.length === 0) return;
    const minX = Math.min(...bucket.map((i) => i.x));
    const maxRight = Math.max(...bucket.map((i) => i.x + i.width));
    const minY = Math.min(...bucket.map((i) => i.y));
    const maxHeight = Math.max(...bucket.map((i) => i.height));
    const text = bucket
      .map((i) => i.str)
      .join("")
      .replace(/\s+/g, " ")
      .trim();
    if (text.length > 0) {
      lines.push({
        page: 0, // filled by caller
        text,
        x: minX,
        y: minY,
        width: maxRight - minX,
        height: maxHeight,
      });
    }
    bucket = [];
  };

  for (const it of sorted) {
    if (bucket.length === 0) {
      bucket.push(it);
      continue;
    }
    const last = bucket[bucket.length - 1];
    // Same line if baselines align within ~2 units AND we haven't crossed
    // an explicit hasEOL marker.
    if (Math.abs(it.y - last.y) <= 2 && !last.hasEOL) {
      bucket.push(it);
    } else {
      flush();
      bucket.push(it);
    }
  }
  flush();

  return lines;
}
