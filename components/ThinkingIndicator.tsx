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
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const tick = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIndex((i) => (i + 1) % WORDS.length);
        setVisible(true);
      }, 220);
    }, 1500);
    return () => clearInterval(tick);
  }, []);

  return (
    <span
      className="inline-flex items-center gap-2 text-navy-500 text-[14px] italic"
      aria-live="polite"
    >
      <span className="relative inline-flex h-2 w-2">
        <span className="absolute inset-0 rounded-full bg-coral-400 opacity-60 animate-ping" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-coral-500" />
      </span>
      <span
        className="transition-opacity duration-200 ease-out"
        style={{ opacity: visible ? 1 : 0 }}
      >
        {WORDS[index]}
      </span>
      <span className="inline-flex gap-0.5">
        <span
          className="inline-block h-1 w-1 rounded-full bg-navy-400 animate-bounce"
          style={{ animationDelay: "0ms" }}
        />
        <span
          className="inline-block h-1 w-1 rounded-full bg-navy-400 animate-bounce"
          style={{ animationDelay: "150ms" }}
        />
        <span
          className="inline-block h-1 w-1 rounded-full bg-navy-400 animate-bounce"
          style={{ animationDelay: "300ms" }}
        />
      </span>
    </span>
  );
}
