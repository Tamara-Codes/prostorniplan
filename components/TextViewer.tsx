"use client";

import "@react-pdf-viewer/core/lib/styles/index.css";

import { useEffect, useMemo, useRef } from "react";
import {
  Viewer,
  Worker,
  SpecialZoomLevel,
  type RenderPageProps,
} from "@react-pdf-viewer/core";
import { pageNavigationPlugin } from "@react-pdf-viewer/page-navigation";
import type { ChunkBBoxes } from "./MarkdownText";

/**
 * Citation panel that renders the original PDF and draws highlight
 * rectangles over the cited chunk using bounding boxes computed at
 * indexing time (lib/pdf-extract.ts → lib/chunker.ts → embeddings.json).
 *
 * Because the bboxes come from the same PDF text layer react-pdf-viewer
 * renders, the highlights land exactly on the cited lines with no
 * fuzzy string matching.
 */

export type TextCitation = {
  planId: string;
  docId: string;
  docTitle: string;
  page: number;
  label?: string;
  /** Per-page line rectangles in PDF user-space units. */
  bboxes?: ChunkBBoxes;
};

type Props = {
  citation: TextCitation | null;
  onClose: () => void;
};

const PDFJS_VERSION = "3.11.174";
const WORKER_URL = `https://unpkg.com/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.js`;

export default function TextViewer({ citation, onClose }: Props) {
  useEffect(() => {
    if (!citation) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [citation, onClose]);

  const fileUrl = useMemo(
    () =>
      citation
        ? `/api/plan-pdf?plan=${encodeURIComponent(
            citation.planId
          )}&doc=${encodeURIComponent(citation.docId)}`
        : null,
    [citation]
  );

  if (!citation || !fileUrl) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Zatvori prikaz dokumenta"
        onClick={onClose}
        className="fixed inset-0 z-[1000] bg-navy-900/40 backdrop-blur-sm"
      />
      <aside
        className="fixed top-0 right-0 z-[1001] h-full w-full sm:w-[70vw] lg:w-[55vw] xl:w-[45vw] bg-white shadow-2xl flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        <header className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-sand-200 shrink-0">
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-wider text-navy-400 font-semibold">
              Izvor
            </div>
            <div className="font-display font-bold text-navy-900 text-base sm:text-lg truncate">
              {citation.docTitle}
            </div>
            <div className="text-xs text-navy-500">
              {citation.label ? `${citation.label} · ` : ""}str. {citation.page}
            </div>
          </div>
          <a
            href={fileUrl}
            target="_blank"
            rel="noreferrer"
            className="ml-3 text-xs text-navy-500 hover:text-navy-900 underline decoration-dotted underline-offset-4 shrink-0"
          >
            otvori u kartici ↗
          </a>
          <button
            type="button"
            onClick={onClose}
            className="text-navy-400 hover:text-navy-900 text-2xl leading-none px-2"
            aria-label="Zatvori"
          >
            ×
          </button>
        </header>

        <div className="flex-1 min-h-0 bg-sand-100">
          <PdfPane
            key={`${fileUrl}#p${citation.page}`}
            fileUrl={fileUrl}
            initialPage={citation.page}
            bboxes={citation.bboxes}
          />
        </div>
      </aside>
    </>
  );
}

function PdfPane({
  fileUrl,
  initialPage,
  bboxes,
}: {
  fileUrl: string;
  initialPage: number;
  bboxes: ChunkBBoxes | undefined;
}) {
  const pageNavigationPluginInstance = pageNavigationPlugin();
  const { jumpToPage } = pageNavigationPluginInstance;

  // PDF pages are 1-indexed in citations; react-pdf-viewer is 0-indexed.
  const targetPage = Math.max(0, initialPage - 1);

  // Note: each layer must be wrapped in a <div> spreading its `attrs`,
  // otherwise react-pdf-viewer can't lay pages out and `jumpToPage`
  // silently no-ops on the first page.
  const renderPage = (props: RenderPageProps) => (
    <>
      <div {...props.canvasLayer.attrs}>{props.canvasLayer.children}</div>
      <div {...props.textLayer.attrs}>{props.textLayer.children}</div>
      <HighlightOverlay
        pageIndex={props.pageIndex}
        pageWidth={props.width}
        pageHeight={props.height}
        scale={props.scale}
        rotation={props.rotation}
        bboxes={bboxes}
        // Scroll the highlight into view on the first cited page only,
        // so the user lands on the marked text instead of the top of
        // the page.
        autoScroll={props.pageIndex === targetPage}
      />
      <div {...props.annotationLayer.attrs}>{props.annotationLayer.children}</div>
    </>
  );

  return (
    <Worker workerUrl={WORKER_URL}>
      <div className="h-full w-full overflow-hidden">
        <Viewer
          fileUrl={fileUrl}
          initialPage={targetPage}
          defaultScale={SpecialZoomLevel.PageWidth}
          plugins={[pageNavigationPluginInstance]}
          onDocumentLoad={() => jumpToPage(targetPage)}
          renderPage={renderPage}
        />
      </div>
    </Worker>
  );
}

/**
 * Draws semi-transparent yellow rectangles on top of the rendered page
 * at the positions stored in `bboxes`. The boxes are in PDF user-space
 * coords (origin bottom-left); we flip Y and scale into render space.
 */
function HighlightOverlay({
  pageIndex,
  pageWidth,
  pageHeight,
  scale,
  rotation,
  bboxes,
  autoScroll,
}: {
  pageIndex: number;
  pageWidth: number;  // page width at scale=1 (PDF user-space)
  pageHeight: number; // page height at scale=1
  scale: number;
  rotation: number;
  bboxes: ChunkBBoxes | undefined;
  autoScroll: boolean;
}) {
  if (!bboxes) return null;
  const boxes = bboxes[pageIndex + 1]; // citation pages are 1-indexed
  if (!boxes || boxes.length === 0) return null;

  // For simplicity assume rotation=0 (the GUP PDFs are upright).
  void rotation;
  void pageWidth;

  // Union of all line bboxes → one continuous block covering the cited
  // region. Per-line stripes look noisy; the user wants a single quote
  // block like a marker pen would leave.
  let minX = Infinity;
  let maxRight = -Infinity;
  let minY = Infinity;
  let maxTop = -Infinity;
  for (const b of boxes) {
    if (b.x < minX) minX = b.x;
    if (b.x + b.w > maxRight) maxRight = b.x + b.w;
    if (b.y < minY) minY = b.y;
    if (b.y + b.h > maxTop) maxTop = b.y + b.h;
  }

  // pageHeight from react-pdf-viewer is in *rendered* pixels (already
  // scale-applied). Boxes are in PDF user-space units. Convert:
  //   screen_y = pageHeight - (pdf_top * scale)
  //   screen_x = pdf_x * scale
  const PAD = 3;
  const left = (minX - PAD) * scale;
  const top = pageHeight - (maxTop + PAD) * scale;
  const width = (maxRight - minX + 2 * PAD) * scale;
  const height = (maxTop - minY + 2 * PAD) * scale;

  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden>
      <HighlightBox
        left={left}
        top={top}
        width={width}
        height={height}
        autoScroll={autoScroll}
      />
    </div>
  );
}

function HighlightBox({
  left,
  top,
  width,
  height,
  autoScroll,
}: {
  left: number;
  top: number;
  width: number;
  height: number;
  autoScroll: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Scroll the highlight into view once the cited page has mounted.
  // Instant (not smooth) so we don't fight jumpToPage's own scroll —
  // a smooth animation could otherwise interleave with the viewer's
  // page-jump and briefly show page 1 mid-animation. A short timeout
  // lets the viewer finish its initial layout pass first.
  useEffect(() => {
    if (!autoScroll) return;
    const id = window.setTimeout(() => {
      ref.current?.scrollIntoView({ block: "center", behavior: "auto" });
    }, 120);
    return () => window.clearTimeout(id);
  }, [autoScroll, top]); // re-trigger if the layout shifts (e.g. zoom)

  return (
    <div
      ref={ref}
      style={{
        position: "absolute",
        left,
        top,
        width,
        height,
        background: "rgba(252, 211, 77, 0.28)", // amber-300 @ 28%
        borderLeft: "3px solid rgba(217, 119, 6, 0.85)", // amber-600
        borderRadius: 3,
        mixBlendMode: "multiply",
      }}
    />
  );
}
