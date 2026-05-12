import React from "react";

/**
 * Minimal markdown renderer for chat bubbles.
 * Handles: paragraphs, bullet lists (* or -), **bold**, `code`, inline (čl. X).
 * Strips heavy formatting (### headings become bold paragraphs, ## removed).
 * Italics intentionally not handled — too ambiguous with bullet syntax.
 */

type Block =
  | { type: "para"; text: string }
  | { type: "list"; items: string[] };

export default function MarkdownText({ text }: { text: string }) {
  const blocks = parseBlocks(text);
  return (
    <div className="space-y-2.5">
      {blocks.map((b, i) =>
        b.type === "list" ? (
          <ul key={i} className="list-disc pl-5 space-y-1 marker:text-coral-400">
            {b.items.map((it, j) => (
              <li key={j} className="leading-relaxed">{renderInline(it)}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="leading-relaxed">
            {renderInline(b.text)}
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
    const line = raw.replace(/\s+$/, ""); // trim trailing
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
    // Convert headings to bold lines (we don't render real headings in chat)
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

function renderInline(text: string): React.ReactNode {
  // Handles **bold** and `code` only.
  const parts: React.ReactNode[] = [];
  const re = /\*\*([^*\n]+)\*\*|`([^`\n]+)`/g;
  let lastIndex = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > lastIndex) parts.push(text.slice(lastIndex, m.index));
    if (m[1] !== undefined) {
      parts.push(
        <strong key={key++} className="font-semibold text-navy-900">
          {m[1]}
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
    }
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}
