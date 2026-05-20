import React from "react";

/**
 * Minimal markdown renderer for chat bubbles.
 *
 * Handles paragraphs, bullet lists (* or -), **bold**, `code`, and citation
 * tokens of the form [N] — where N is the 1-based index into the `sources`
 * list streamed alongside the message. Each [N] becomes a clickable button
 * that opens the source PDF at the right page with the right snippet
 * highlighted.
 *
 * Crucial property: the model is not asked to remember page numbers or
 * snippets. It only writes [N]; the page + snippet come from the
 * retrieved-chunks metadata that the backend already has.
 */

type Block =
  | { type: "para"; text: string }
  | { type: "list"; items: string[] };

/** PDF user-space coords (origin bottom-left). */
export type LineBox = { x: number; y: number; w: number; h: number };
/** page (1-indexed) → list of line boxes covering the chunk on that page. */
export type ChunkBBoxes = Record<number, LineBox[]>;

export type SourceRef = {
  n: number;
  plan_id: string;
  plan_kratko: string;
  plan_vrsta: string;
  doc_id: string;
  doc_title: string;
  page: number;
  label: string;
  snippet: string;
  /** Highlight rectangles (per page) covering the chunk's lines. */
  bboxes?: ChunkBBoxes;
  similarity: number;
};

export type CitationMarker = {
  plan_id: string;
  doc: string;       // doc_id
  page: number;
  label?: string;
  bboxes?: ChunkBBoxes;
  doc_title?: string;
};

type Props = {
  text: string;
  sources?: SourceRef[];
  onCite?: (cite: CitationMarker) => void;
};

export default function MarkdownText({ text, sources, onCite }: Props) {
  const blocks = parseBlocks(text);
  return (
    <div className="space-y-2.5">
      {blocks.map((b, i) =>
        b.type === "list" ? (
          <ul key={i} className="list-disc pl-5 space-y-1 marker:text-coral-400">
            {b.items.map((it, j) => (
              <li key={j} className="leading-relaxed">
                {renderInline(it, sources, onCite)}
              </li>
            ))}
          </ul>
        ) : (
          <p key={i} className="leading-relaxed">
            {renderInline(b.text, sources, onCite)}
          </p>
        )
      )}
    </div>
  );
}

function parseBlocks(text: string): Block[] {
  const lines = text.split(/\r?\n/);
  const blocks: Block[] = [];
  let paraBuf: string[] = [];
  let list: string[] | null = null;

  const flushPara = () => {
    if (paraBuf.length) {
      blocks.push({ type: "para", text: paraBuf.join(" ").trim() });
      paraBuf = [];
    }
  };
  const flushList = () => {
    if (list && list.length) {
      blocks.push({ type: "list", items: list });
    }
    list = null;
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (line.trim() === "") {
      flushPara();
      flushList();
      continue;
    }
    const listMatch = line.match(/^\s*[*\-•]\s+(.+)/);
    if (listMatch) {
      flushPara();
      if (!list) list = [];
      list.push(listMatch[1]);
      continue;
    }
    flushList();
    const heading = line.match(/^#{1,6}\s+(.+)/);
    if (heading) {
      flushPara();
      blocks.push({ type: "para", text: `**${heading[1]}**` });
      continue;
    }
    paraBuf.push(line);
  }
  flushPara();
  flushList();
  return blocks;
}

function renderInline(
  text: string,
  sources?: SourceRef[],
  onCite?: (cite: CitationMarker) => void
): React.ReactNode {
  // **bold**, `code`, and bare [N] citation tokens.
  // We match `[N]` only when N is 1-99 to avoid eating "[STRANICA 13]" etc.
  // Bold content is rendered recursively so a citation inside the bold
  // (e.g. "**etaža [5]**") still produces a clickable [N] button.
  const parts: React.ReactNode[] = [];
  const re = /\*\*([^*\n]+?)\*\*|`([^`\n]+)`|\[(\d{1,2})\]/g;
  let lastIndex = 0;
  let key = 0;
  let m: RegExpExecArray | null;

  const pushText = (s: string) => {
    if (!s) return;
    // Strip orphan `**` markers the model emits without a matching pair.
    // Without this they leak into the rendered text as literal asterisks.
    const cleaned = s.replace(/\*\*/g, "");
    if (cleaned) parts.push(cleaned);
  };

  while ((m = re.exec(text)) !== null) {
    if (m.index > lastIndex) pushText(text.slice(lastIndex, m.index));
    if (m[1] !== undefined) {
      parts.push(
        <strong key={key++} className="font-semibold text-navy-900">
          {renderInline(m[1], sources, onCite)}
        </strong>
      );
    } else if (m[2] !== undefined) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-sand-100 px-1 py-0.5 text-[0.9em] font-mono"
        >
          {m[2]}
        </code>
      );
    } else if (m[3] !== undefined) {
      const n = parseInt(m[3], 10);
      const src = sources?.find((s) => s.n === n);
      if (!src) {
        // No matching source — keep the raw text so we don't silently drop info.
        parts.push(m[0]);
      } else {
        parts.push(
          <button
            key={key++}
            type="button"
            onClick={() =>
              onCite?.({
                plan_id: src.plan_id,
                doc: src.doc_id,
                page: src.page,
                label: src.label,
                bboxes: src.bboxes,
                doc_title: src.doc_title,
              })
            }
            className="align-super ml-0.5 text-[0.65rem] font-semibold tabular-nums text-coral-600 hover:text-coral-700 hover:underline decoration-coral-400 underline-offset-2 cursor-pointer leading-none"
            aria-label={`Otvori izvor ${n} (${src.doc_title}, str. ${src.page})`}
            title={`${src.doc_title} · str. ${src.page}`}
          >
            [{n}]
          </button>
        );
      }
    }
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < text.length) pushText(text.slice(lastIndex));
  return parts;
}
