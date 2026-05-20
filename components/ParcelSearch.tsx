"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KO_LIST } from "@/data/ko";

export default function ParcelSearch() {
  const router = useRouter();
  const [ko, setKo] = useState("");
  const [broj, setBroj] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = ko && broj.trim().length > 0;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    const params = new URLSearchParams({ ko, broj: broj.trim() });
    router.push(`/parcela?${params.toString()}`);
  }

  function tryExample() {
    setKo("susak");
    setBroj("6994/7");
  }

  // Group KOs by city for the dropdown
  const groups = KO_LIST.reduce<Record<string, typeof KO_LIST>>((acc, k) => {
    (acc[k.grad] ||= []).push(k);
    return acc;
  }, {});

  return (
    <form
      onSubmit={onSubmit}
      className="w-full max-w-xl mx-auto"
      suppressHydrationWarning
    >
      <div className="grid grid-cols-1 sm:grid-cols-[1.2fr_1fr] gap-3">
        <label className="block">
          <span className="sr-only">Katastarska općina</span>
          <select
            value={ko}
            onChange={(e) => setKo(e.target.value)}
            className="w-full h-14 px-4 rounded-lg border-2 border-sand-200 bg-white text-navy-900 font-medium focus:border-coral-400 focus:outline-none transition-colors"
            required
            suppressHydrationWarning
          >
            <option value="" disabled>
              Katastarska općina
            </option>
            {Object.entries(groups).map(([grad, list]) => (
              <optgroup key={grad} label={grad}>
                {list.map((k) => (
                  <option key={k.id} value={k.id}>
                    k.o. {k.naziv}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="sr-only">Broj čestice</span>
          <input
            type="text"
            inputMode="text"
            value={broj}
            onChange={(e) => setBroj(e.target.value)}
            placeholder="Broj čestice (npr. 1234/5)"
            className="w-full h-14 px-4 rounded-lg border-2 border-sand-200 bg-white text-navy-900 font-medium placeholder:text-navy-300 focus:border-coral-400 focus:outline-none transition-colors"
            required
            suppressHydrationWarning
          />
        </label>
      </div>

      <div className="mt-5 flex justify-center">
        <button
          type="submit"
          disabled={!canSubmit || submitting}
          className="group inline-flex items-center gap-2 px-7 h-14 rounded-lg bg-coral-500 hover:bg-coral-600 disabled:bg-sand-300 disabled:cursor-not-allowed text-white font-semibold tracking-tight transition-colors"
          suppressHydrationWarning
        >
          {submitting ? "Tražim…" : "Pronađi parcelu"}
          <span aria-hidden className="transition-transform group-hover:translate-x-0.5">
            →
          </span>
        </button>
      </div>

      <div className="mt-5 text-center text-sm text-navy-400">
        <button
          type="button"
          onClick={tryExample}
          className="underline decoration-dotted underline-offset-4 hover:text-navy-700 transition-colors"
          suppressHydrationWarning
        >
          Probaj s primjerom: 6994/7 · k.o. Sušak (Rijeka)
        </button>
      </div>
    </form>
  );
}
