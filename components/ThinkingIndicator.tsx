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
      className="inline-flex items-baseline text-[14px] italic"
      aria-live="polite"
      aria-label="Marica razmišlja"
    >
      <span className="thinking-shimmer">{WORDS[index]}…</span>
    </span>
  );
}
