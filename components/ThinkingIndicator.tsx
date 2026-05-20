"use client";

import { useEffect, useState } from "react";

const WORDS = [
  "Razmišljam",
  "Promišljam",
  "Razmatram",
  "Istražujem",
  "Provjeravam",
  "Analiziram",
];

export default function ThinkingIndicator() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const tick = setInterval(() => {
      setIndex((i) => (i + 1) % WORDS.length);
    }, 1800);
    return () => clearInterval(tick);
  }, []);

  return (
    <span
      className="inline-flex items-center gap-2 text-[14px] text-coral-600 font-medium tracking-tight"
      aria-live="polite"
      aria-label="Marica razmišlja"
    >
      <span className="inline-flex items-center gap-1" aria-hidden>
        <Dot delay="0ms" />
        <Dot delay="160ms" />
        <Dot delay="320ms" />
      </span>
      <span className="italic text-coral-700">{WORDS[index]}…</span>
    </span>
  );
}

function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="inline-block w-1.5 h-1.5 rounded-full bg-coral-500 thinking-dot"
      style={{ animationDelay: delay }}
    />
  );
}
