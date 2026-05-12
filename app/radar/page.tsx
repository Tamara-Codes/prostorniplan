"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { events, opcineData } from "@/lib/data";
import EventCard from "@/components/EventCard";
import { cn } from "@/lib/utils";

const TODAY = "2026-04-26";
const LS_KEY = "lastRadarVisit";

type FilterKey = "since-visit" | "7d" | "30d" | "3m" | "all";

const FILTERS: { key: FilterKey; label: string; days: number | null }[] = [
  { key: "since-visit", label: "Od prošlog posjeta", days: null },
  { key: "7d", label: "7 dana", days: 7 },
  { key: "30d", label: "30 dana", days: 30 },
  { key: "3m", label: "3 mjeseca", days: 90 },
  { key: "all", label: "Sve", days: null },
];

function shiftDate(iso: string, deltaDays: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export default function RadarPage() {
  const [filter, setFilter] = useState<FilterKey>("since-visit");
  const [lastVisit, setLastVisit] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(LS_KEY);
    setLastVisit(stored);
    localStorage.setItem(LS_KEY, TODAY);
    setHydrated(true);
  }, []);

  const subscribed = useMemo(
    () =>
      new Set(
        opcineData.pretplaceno.filter((o) => o.subscribed).map((o) => o.id)
      ),
    []
  );

  const opcineCount = useMemo(
    () => opcineData.pretplaceno.filter((o) => o.subscribed).length,
    []
  );

  const subscribedEvents = useMemo(
    () =>
      events
        .filter((e) => subscribed.has(e.opcina_id))
        .sort((a, b) => b.datum_objave.localeCompare(a.datum_objave)),
    [subscribed]
  );

  const cutoff = useMemo<string | null>(() => {
    if (filter === "all") return null;
    if (filter === "since-visit") return lastVisit;
    const def = FILTERS.find((x) => x.key === filter);
    if (!def || def.days === null) return null;
    return shiftDate(TODAY, -def.days);
  }, [filter, lastVisit]);

  const filtered = useMemo(() => {
    if (filter === "since-visit" && !lastVisit) return [];
    if (!cutoff) return subscribedEvents;
    return subscribedEvents.filter((e) => e.datum_objave >= cutoff);
  }, [subscribedEvents, cutoff, filter, lastVisit]);

  const stats = {
    total: filtered.length,
    rendered: filtered.filter((e) => e.status === "rendered").length,
    lag: filtered.filter((e) => e.status === "compliance_lag").length,
    pending: filtered.filter((e) => e.status === "pending_review").length,
  };

  const heroSubline = (() => {
    if (filter === "since-visit") {
      if (!lastVisit)
        return `Pratite ${opcineCount} općina. Odaberite vremenski period za pregled promjena.`;
      if (filtered.length === 0)
        return `Niste propustili ništa od prošlog posjeta u ${opcineCount} općina koje pratite.`;
      return `${filtered.length} ${plural(filtered.length, "promjena", "promjene", "promjena")} od Vašeg prošlog posjeta.`;
    }
    if (filter === "all") {
      return `${opcineCount} općina koje pratite — ${filtered.length} ${plural(filtered.length, "promjena", "promjene", "promjena")} ukupno.`;
    }
    const windowLabel: Record<Exclude<FilterKey, "since-visit" | "all">, string> = {
      "7d": "u zadnjih 7 dana",
      "30d": "u zadnjih 30 dana",
      "3m": "u zadnja 3 mjeseca",
    };
    return `${filtered.length} ${plural(filtered.length, "promjena", "promjene", "promjena")} ${windowLabel[filter]}, u ${opcineCount} općina koje pratite.`;
  })();

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="blob-1 -top-40 -right-32 hidden lg:block" />
        <div className="blob-2 top-20 -left-24 hidden lg:block" />

        <div className="max-w-content mx-auto px-4 sm:px-5 pt-10 sm:pt-14 lg:pt-20 pb-8 sm:pb-12 relative">
          <div className="max-w-3xl">
            <div className="stamp text-coral-600 mb-6">
              <span aria-hidden>📍</span> {opcineData.zupanija.naziv} županija
            </div>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-navy-900 leading-[1.1] mb-4 sm:mb-5">
              Pozdrav,{" "}
              <span className="italic text-coral-500">
                {opcineData.user.ime}
              </span>
              .
            </h1>
            <p className="text-base sm:text-lg lg:text-xl text-navy-500 leading-relaxed max-w-2xl min-h-[3.5rem]">
              {hydrated ? heroSubline : `Pratite ${opcineCount} općina.`}
            </p>
          </div>

          <div className="mt-8 sm:mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 max-w-3xl">
            <StatCard label="Promjena u prikazu" value={stats.total} accent />
            <StatCard label="Spremno za pregled" value={stats.rendered} />
            <StatCard label="Kasni pročišćeni" value={stats.lag} />
            <StatCard label="U obradi (Tamara)" value={stats.pending} />
          </div>
        </div>
      </section>

      <section className="max-w-content mx-auto px-4 sm:px-5 pb-16 sm:pb-24">
        <div className="flex items-end justify-between mb-4 sm:mb-5 gap-3">
          <h2 className="font-display font-bold text-xl sm:text-2xl text-navy-900">
            Detektirane promjene
          </h2>
          <Link
            href="/postavke"
            className="text-sm text-navy-500 hover:text-coral-600 transition-colors shrink-0"
          >
            Promijeni općine →
          </Link>
        </div>

        <div
          className="flex flex-wrap gap-2 mb-5 sm:mb-7"
          role="tablist"
          aria-label="Vremenski period"
        >
          {FILTERS.map((f) => {
            const active = filter === f.key;
            const disabled = f.key === "since-visit" && hydrated && !lastVisit;
            return (
              <button
                key={f.key}
                role="tab"
                aria-selected={active}
                disabled={disabled}
                onClick={() => setFilter(f.key)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors border",
                  active
                    ? "bg-navy-800 text-white border-navy-800"
                    : "bg-white text-navy-600 border-sand-200 hover:border-coral-300 hover:text-coral-600",
                  disabled && "opacity-40 cursor-not-allowed hover:border-sand-200 hover:text-navy-600"
                )}
                title={
                  disabled
                    ? "Niste prije posjetili — odaberite drugi period."
                    : undefined
                }
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-sand-200/80 p-8 sm:p-10 text-center">
            <p className="text-navy-500">
              {filter === "since-visit" && !lastVisit
                ? "Ovo Vam je prvi posjet. Odaberite period s lijeva za pregled."
                : "Nema promjena u odabranom periodu."}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div className="bg-white rounded-xl border border-sand-200/80 px-4 py-3 sm:py-4">
      <div
        className={`font-display font-extrabold text-2xl sm:text-3xl ${
          accent ? "text-coral-500" : "text-navy-800"
        }`}
      >
        {value}
      </div>
      <div className="text-[11px] sm:text-xs text-navy-400 mt-0.5 leading-tight">
        {label}
      </div>
    </div>
  );
}
