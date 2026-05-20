"use client";

import { useMemo, useState } from "react";
import type { PlanType } from "@/lib/plans";

export type DokumentiPlan = {
  id: string;
  naziv: string;
  kratko: string;
  vrsta: PlanType;
  grad: string;
  verzija: string;
  sluzbeni_glasnik?: string;
  documents: { id: string; title: string }[];
};

type SortKey = "type" | "name" | "city";

const TYPE_STYLE: Record<PlanType, { bg: string; border: string; text: string; chipActive: string }> = {
  GUP: {
    bg: "bg-navy-50",
    border: "border-navy-100",
    text: "text-navy-700",
    chipActive: "bg-navy-700 border-navy-700 text-white",
  },
  UPU: {
    bg: "bg-blue-50",
    border: "border-blue-100",
    text: "text-blue-700",
    chipActive: "bg-blue-700 border-blue-700 text-white",
  },
  DPU: {
    bg: "bg-purple-50",
    border: "border-purple-100",
    text: "text-purple-700",
    chipActive: "bg-purple-700 border-purple-700 text-white",
  },
  PPUG: {
    bg: "bg-coral-50",
    border: "border-coral-100",
    text: "text-coral-700",
    chipActive: "bg-coral-600 border-coral-600 text-white",
  },
  PPUO: {
    bg: "bg-coral-50",
    border: "border-coral-100",
    text: "text-coral-700",
    chipActive: "bg-coral-600 border-coral-600 text-white",
  },
};

const TYPE_ORDER: PlanType[] = ["PPUG", "GUP", "UPU", "PPUO", "DPU"];

export default function DokumentiList({ plans }: { plans: DokumentiPlan[] }) {
  const [query, setQuery] = useState("");
  const [activeTypes, setActiveTypes] = useState<Set<PlanType>>(new Set());
  const [sort, setSort] = useState<SortKey>("type");

  // Build the visible list: filter by type chip selection + search query,
  // then sort. Type chips: empty set = "show all" (no filter).
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = plans.filter((p) => {
      if (activeTypes.size > 0 && !activeTypes.has(p.vrsta)) return false;
      if (q) {
        const hay = `${p.kratko} ${p.naziv} ${p.grad}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    out = out.slice().sort((a, b) => {
      if (sort === "name") return a.kratko.localeCompare(b.kratko, "hr");
      if (sort === "city") {
        const c = a.grad.localeCompare(b.grad, "hr");
        return c !== 0 ? c : a.kratko.localeCompare(b.kratko, "hr");
      }
      // default: by type
      const ai = TYPE_ORDER.indexOf(a.vrsta);
      const bi = TYPE_ORDER.indexOf(b.vrsta);
      if (ai !== bi) return ai - bi;
      return a.kratko.localeCompare(b.kratko, "hr");
    });
    return out;
  }, [plans, query, activeTypes, sort]);

  // Type chips show only the types that actually exist in the corpus so
  // we don't render dead "DPU" chips while there are no DPUs.
  const availableTypes = useMemo(() => {
    const set = new Set<PlanType>();
    for (const p of plans) set.add(p.vrsta);
    return TYPE_ORDER.filter((t) => set.has(t));
  }, [plans]);

  function toggleType(t: PlanType) {
    setActiveTypes((curr) => {
      const next = new Set(curr);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  }

  function clearFilters() {
    setActiveTypes(new Set());
    setQuery("");
  }

  const totalDocs = visible.reduce((n, p) => n + p.documents.length, 0);
  const totalPlans = plans.length;
  const showingAll = visible.length === totalPlans && !query && activeTypes.size === 0;

  return (
    <section className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-content mx-auto px-5 sm:px-8 py-10 sm:py-14">
        <header className="mb-6 sm:mb-8">
          <h1 className="font-display font-bold text-navy-900 text-3xl sm:text-4xl tracking-tight">
            Dokumenti
          </h1>
          <p className="mt-3 text-navy-500 max-w-2xl">
            Prostorni planovi koje Marica koristi pri odgovaranju. Sve što stoji
            u ovim dokumentima može biti citirano — Marica nikad ne izlazi izvan
            njih.
          </p>
        </header>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
          <div className="relative flex-1 min-w-0">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pretraži po nazivu plana ili gradu…"
              className="w-full h-10 pl-9 pr-3 rounded-md border-2 border-sand-200 bg-white text-sm text-navy-900 placeholder:text-navy-300 focus:border-coral-400 focus:outline-none transition-colors"
              suppressHydrationWarning
            />
            <span
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </span>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-navy-500 shrink-0">
            <span className="uppercase tracking-wider font-semibold text-navy-400">
              Sortiraj
            </span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-9 px-2 rounded-md border-2 border-sand-200 bg-white text-sm text-navy-900 focus:border-coral-400 focus:outline-none"
              suppressHydrationWarning
            >
              <option value="type">Po vrsti</option>
              <option value="name">Po nazivu</option>
              <option value="city">Po gradu</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mb-6">
          <span className="text-[11px] uppercase tracking-wider text-navy-400 font-semibold mr-1">
            Vrsta
          </span>
          {availableTypes.map((t) => {
            const active = activeTypes.has(t);
            const style = TYPE_STYLE[t];
            return (
              <button
                key={t}
                type="button"
                onClick={() => toggleType(t)}
                className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold tracking-tight transition-colors ${
                  active
                    ? style.chipActive
                    : `${style.bg} ${style.border} ${style.text} hover:opacity-80`
                }`}
                aria-pressed={active}
              >
                {t}
              </button>
            );
          })}
          {(activeTypes.size > 0 || query) && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-1 text-xs text-navy-400 hover:text-coral-500 underline decoration-dotted underline-offset-4"
            >
              očisti
            </button>
          )}
          <span className="ml-auto text-xs text-navy-400">
            {showingAll ? (
              <>
                {totalPlans} {totalPlans === 1 ? "plan" : "planova"} · {totalDocs}{" "}
                {totalDocs === 1 ? "dokument" : "dokumenata"}
              </>
            ) : (
              <>
                Prikazano {visible.length} od {totalPlans}
              </>
            )}
          </span>
        </div>

        {visible.length === 0 ? (
          <p className="text-sm text-navy-500 py-10 text-center">
            Nema planova koji odgovaraju filteru.
          </p>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {visible.map((plan) => (
              <PlanCard key={plan.id} plan={plan} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function PlanCard({ plan }: { plan: DokumentiPlan }) {
  const style = TYPE_STYLE[plan.vrsta];
  return (
    <li className="rounded-xl border-2 border-sand-200 bg-white p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display font-bold text-navy-900 text-lg leading-tight">
            {plan.kratko}
          </h2>
          <p className="text-sm text-navy-500 mt-0.5 truncate" title={plan.naziv}>
            {plan.naziv}
          </p>
        </div>
        <span
          className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-semibold tracking-tight ${style.bg} ${style.border} ${style.text}`}
        >
          {plan.vrsta}
        </span>
      </div>

      <div className="text-xs text-navy-400 flex flex-wrap gap-x-3 gap-y-1">
        <span>{plan.grad}</span>
        <span aria-hidden>·</span>
        <span>{plan.verzija}</span>
        {plan.sluzbeni_glasnik && (
          <>
            <span aria-hidden>·</span>
            <span>{plan.sluzbeni_glasnik}</span>
          </>
        )}
      </div>

      <ul className="flex flex-col gap-1.5">
        {plan.documents.map((doc) => {
          const href = `/api/plan-pdf?plan=${encodeURIComponent(plan.id)}&doc=${encodeURIComponent(doc.id)}`;
          return (
            <li key={doc.id}>
              <a
                href={href}
                target="_blank"
                rel="noopener"
                className="group inline-flex items-start gap-2 text-sm text-navy-700 hover:text-coral-500 transition-colors"
              >
                <span aria-hidden className="mt-0.5 text-navy-300 group-hover:text-coral-400">
                  ◷
                </span>
                <span className="underline decoration-dotted underline-offset-4">
                  {doc.title}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </li>
  );
}
