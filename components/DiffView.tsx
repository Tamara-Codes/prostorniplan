"use client";

import { useState } from "react";
import type { Diff } from "@/lib/data";
import { cn } from "@/lib/utils";

type View = "sazetak" | "tragovi" | "paralelno";

const TABS: { id: View; label: string }[] = [
  { id: "sazetak", label: "Sažetak" },
  { id: "tragovi", label: "Tragovi izmjena" },
  { id: "paralelno", label: "Paralelno" },
];

export default function DiffView({ diff }: { diff: Diff }) {
  const [view, setView] = useState<View>("tragovi");

  return (
    <article className="bg-white rounded-2xl border border-sand-200/80 overflow-hidden">
      <header className="px-5 sm:px-6 py-4 border-b border-sand-200/80 bg-sand-50/60 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-display font-semibold text-base text-navy-900">
            Članak {diff.clanak}
            {diff.stavak ? `, stavak ${diff.stavak}` : ""}
          </span>
          <p className="text-xs text-navy-400 mt-0.5">{labelForPattern(diff.pattern)}</p>
        </div>
        <ConfidenceBadge confidence={diff.confidence} />
      </header>

      {/* View toggle */}
      <div className="px-5 sm:px-6 pt-4 pb-3">
        <div
          role="tablist"
          aria-label="Način prikaza promjene"
          className="inline-flex p-1 bg-sand-100 rounded-lg border border-sand-200/80"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={view === t.id}
              onClick={() => setView(t.id)}
              className={cn(
                "px-3 sm:px-4 py-1.5 text-xs sm:text-[13px] font-semibold rounded-md transition-colors",
                view === t.id
                  ? "bg-white text-navy-900 shadow-sm"
                  : "text-navy-500 hover:text-navy-700"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* View content */}
      <div className="px-5 sm:px-6 pb-5 sm:pb-6">
        {view === "sazetak" ? <SummaryView diff={diff} /> : null}
        {view === "tragovi" ? <TrackChangesView diff={diff} /> : null}
        {view === "paralelno" ? <ParallelView diff={diff} /> : null}
      </div>

      <details className="px-5 sm:px-6 py-3 group border-t border-sand-200/60 bg-sand-50/40">
        <summary className="text-xs text-navy-400 cursor-pointer select-none hover:text-navy-700 transition-colors">
          Tekst izmjene (citirano iz službenog dokumenta)
        </summary>
        <p className="mt-2 text-xs text-navy-600 italic leading-relaxed">
          „{(diff as Diff & { amendment_text: string }).amendment_text}"
        </p>
      </details>
    </article>
  );
}

function ConfidenceBadge({ confidence }: { confidence: number }) {
  const ok = confidence >= 100;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap",
        ok
          ? "border-green-200 bg-green-50 text-green-700"
          : "border-amber-200 bg-amber-50 text-amber-700"
      )}
    >
      <span aria-hidden>{ok ? "✓" : "!"}</span>
      {ok ? "Točno citirano" : `${confidence}% sigurnost`}
    </span>
  );
}

function labelForPattern(pattern: Diff["pattern"]): string {
  switch (pattern) {
    case "word_substitution":
      return "Zamjena riječi — citirano riječ-po-riječ iz izmjene";
    case "article_insertion":
      return "Dodan novi članak";
    case "paragraph_replacement":
      return "Zamjena cijelog stavka";
  }
}

/* ─────────── 1. Sažetak — what changed in one line ─────────── */

function SummaryView({ diff }: { diff: Diff }) {
  if (diff.pattern === "word_substitution") {
    return (
      <div className="py-2">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="tc-old text-sm font-medium">{diff.old_words}</span>
          <span className="text-navy-400 text-lg">→</span>
          <span className="tc-new text-sm">{diff.new_words}</span>
        </div>
        <p className="text-xs text-navy-500 mt-3 leading-relaxed">
          U članku <strong>{diff.clanak}</strong>
          {diff.stavak ? `, stavku ${diff.stavak}` : ""}, riječi su zamijenjene.
        </p>
      </div>
    );
  }
  if (diff.pattern === "article_insertion") {
    return (
      <div className="py-2">
        <p className="text-sm text-navy-700 mb-2">
          Dodan je <strong className="text-green-700">novi članak {diff.clanak}</strong>.
        </p>
        <p className="text-xs text-navy-500 leading-relaxed">{diff.new_full_text}</p>
      </div>
    );
  }
  // paragraph_replacement
  return (
    <div className="py-2">
      <p className="text-sm text-navy-700">
        Cijeli stavak je zamijenjen. Vidi <em>Tragovi izmjena</em> ili{" "}
        <em>Paralelno</em> za detalj.
      </p>
    </div>
  );
}

/* ─────────── 2. Tragovi izmjena — single doc, red + green inline ─────────── */

function TrackChangesView({ diff }: { diff: Diff }) {
  if (diff.pattern === "word_substitution") {
    return (
      <p className="text-[15px] sm:text-base leading-loose text-navy-800 font-display">
        <span>{diff.context_before}</span>
        <span className="tc-old">{diff.old_words}</span>
        <span> </span>
        <span className="tc-new">{diff.new_words}</span>
        <span>{diff.context_after}</span>
      </p>
    );
  }
  if (diff.pattern === "article_insertion") {
    return (
      <div className="tc-added-block text-[15px] sm:text-base leading-relaxed font-display">
        <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-green-700 block mb-1.5">
          + Dodan članak {diff.clanak}
        </span>
        {diff.new_full_text}
      </div>
    );
  }
  // paragraph_replacement
  const tokens = computeWordDiff(diff.old_full_text, diff.new_full_text);
  return (
    <p className="text-[15px] sm:text-base leading-loose text-navy-800 font-display">
      {tokens.map((tok, i) =>
        tok.type === "same" ? (
          <span key={i}>{tok.text}</span>
        ) : tok.type === "old" ? (
          <span key={i} className="tc-old">{tok.text}</span>
        ) : (
          <span key={i} className="tc-new">{tok.text}</span>
        )
      )}
    </p>
  );
}

/* ─────────── 3. Paralelno — Bilo | Sada side-by-side ─────────── */

function ParallelView({ diff }: { diff: Diff }) {
  const { bilo, sada, biloHighlight, sadaHighlight } = buildParallel(diff);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
      <ParallelPane
        side="old"
        label="Bilo"
        meta={metaForSide(diff, "old")}
        text={bilo}
        highlightRange={biloHighlight}
        empty={diff.pattern === "article_insertion"}
      />
      <ParallelPane
        side="new"
        label="Sada"
        meta={metaForSide(diff, "new")}
        text={sada}
        highlightRange={sadaHighlight}
      />
    </div>
  );
}

function ParallelPane({
  side,
  label,
  meta,
  text,
  highlightRange,
  empty,
}: {
  side: "old" | "new";
  label: string;
  meta: string;
  text: string;
  highlightRange?: [number, number];
  empty?: boolean;
}) {
  const before = highlightRange ? text.slice(0, highlightRange[0]) : text;
  const high = highlightRange ? text.slice(highlightRange[0], highlightRange[1]) : "";
  const after = highlightRange ? text.slice(highlightRange[1]) : "";

  return (
    <div
      className={cn(
        "rounded-lg border bg-white overflow-hidden",
        side === "old" ? "border-coral-200/80" : "border-green-200/80"
      )}
    >
      <header
        className={cn(
          "px-3.5 py-2 flex items-center justify-between border-b text-[11px] font-bold tracking-wider uppercase",
          side === "old"
            ? "bg-coral-50 text-coral-700 border-coral-100"
            : "bg-green-50 text-green-700 border-green-100"
        )}
      >
        <span>{label}</span>
        <span className="font-sans tracking-normal text-[10px] normal-case font-medium opacity-80">
          {meta}
        </span>
      </header>
      <div className="px-4 sm:px-5 py-4 min-h-[120px]">
        {empty ? (
          <p className="text-sm text-navy-400 italic">
            (Ovaj članak nije postojao u prethodnoj verziji plana.)
          </p>
        ) : (
          <p className="text-[15px] leading-loose text-navy-800 font-display">
            <span>{before}</span>
            {high ? (
              <span className={side === "old" ? "tc-old" : "tc-new"}>{high}</span>
            ) : null}
            <span>{after}</span>
          </p>
        )}
      </div>
    </div>
  );
}

function metaForSide(diff: Diff, side: "old" | "new"): string {
  const article = `čl. ${diff.clanak}${diff.stavak ? `/${diff.stavak}` : ""}`;
  return side === "old" ? `${article} · prethodna verzija` : `${article} · sada`;
}

function buildParallel(diff: Diff): {
  bilo: string;
  sada: string;
  biloHighlight?: [number, number];
  sadaHighlight?: [number, number];
} {
  if (diff.pattern === "word_substitution") {
    const bilo = `${diff.context_before}${diff.old_words}${diff.context_after}`;
    const sada = `${diff.context_before}${diff.new_words}${diff.context_after}`;
    const cb = diff.context_before.length;
    return {
      bilo,
      sada,
      biloHighlight: [cb, cb + diff.old_words.length],
      sadaHighlight: [cb, cb + diff.new_words.length],
    };
  }
  if (diff.pattern === "article_insertion") {
    return {
      bilo: "",
      sada: diff.new_full_text,
      sadaHighlight: [0, diff.new_full_text.length],
    };
  }
  // paragraph_replacement
  return {
    bilo: diff.old_full_text,
    sada: diff.new_full_text,
    biloHighlight: [0, diff.old_full_text.length],
    sadaHighlight: [0, diff.new_full_text.length],
  };
}

/* ─────────── Word diff for paragraph_replacement track-changes ─────────── */

type Token = { type: "same" | "old" | "new"; text: string };

function computeWordDiff(oldText: string, newText: string): Token[] {
  const oldTokens = tokenize(oldText);
  const newTokens = tokenize(newText);
  const m = oldTokens.length;
  const n = newTokens.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = oldTokens[i - 1] === newTokens[j - 1]
        ? dp[i - 1][j - 1] + 1
        : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }

  const result: Token[] = [];
  let i = m;
  let j = n;
  while (i > 0 && j > 0) {
    if (oldTokens[i - 1] === newTokens[j - 1]) {
      result.unshift({ type: "same", text: oldTokens[i - 1] });
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      result.unshift({ type: "old", text: oldTokens[i - 1] });
      i--;
    } else {
      result.unshift({ type: "new", text: newTokens[j - 1] });
      j--;
    }
  }
  while (i > 0) {
    result.unshift({ type: "old", text: oldTokens[i - 1] });
    i--;
  }
  while (j > 0) {
    result.unshift({ type: "new", text: newTokens[j - 1] });
    j--;
  }

  return coalesce(result);
}

function tokenize(s: string): string[] {
  return s.match(/(\s+|[^\s\w]+|\w+)/g) ?? [];
}

function coalesce(tokens: Token[]): Token[] {
  const out: Token[] = [];
  for (const t of tokens) {
    const last = out[out.length - 1];
    if (last && last.type === t.type) {
      last.text += t.text;
    } else {
      out.push({ ...t });
    }
  }
  return out;
}
