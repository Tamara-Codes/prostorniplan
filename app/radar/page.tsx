import { events, opcineData } from "@/lib/data";
import EventCard from "@/components/EventCard";
import { relativeDateHR } from "@/lib/utils";
import Link from "next/link";

export default function RadarPage() {
  const subscribed = new Set(
    opcineData.pretplaceno.filter((o) => o.subscribed).map((o) => o.id)
  );
  const filtered = events
    .filter((e) => subscribed.has(e.opcina_id))
    .sort((a, b) => b.datum_objave.localeCompare(a.datum_objave));

  const stats = {
    total: filtered.length,
    rendered: filtered.filter((e) => e.status === "rendered").length,
    lag: filtered.filter((e) => e.status === "compliance_lag").length,
    pending: filtered.filter((e) => e.status === "pending_review").length,
    opcine: opcineData.pretplaceno.filter((o) => o.subscribed).length,
  };

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="blob-1 -top-40 -right-32 hidden lg:block" />
        <div className="blob-2 top-20 -left-24 hidden lg:block" />

        <div className="max-w-content mx-auto px-4 sm:px-5 pt-10 sm:pt-14 lg:pt-20 pb-8 sm:pb-12 relative">
          <div className="max-w-3xl">
            <div className="stamp text-coral-600 mb-6">
              <span aria-hidden>📍</span> {opcineData.zupanija.naziv} županija
            </div>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-navy-900 leading-[1.1] mb-4 sm:mb-5">
              Pozdrav, <span className="italic text-coral-500">{opcineData.user.ime}</span>.
            </h1>
            <p className="text-base sm:text-lg lg:text-xl text-navy-500 leading-relaxed max-w-2xl">
              Evo što se promijenilo u {stats.opcine} općina koje pratite.
            </p>
          </div>

          {/* Stats strip */}
          <div className="mt-8 sm:mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 max-w-3xl">
            <StatCard label="Promjena ukupno" value={stats.total} accent />
            <StatCard label="Spremno za pregled" value={stats.rendered} />
            <StatCard label="Kasni pročišćeni" value={stats.lag} />
            <StatCard label="U obradi (Tamara)" value={stats.pending} />
          </div>
        </div>
      </section>

      {/* Feed */}
      <section className="max-w-content mx-auto px-4 sm:px-5 pb-16 sm:pb-24">
        <div className="flex items-end justify-between mb-5 sm:mb-7">
          <h2 className="font-display font-bold text-xl sm:text-2xl text-navy-900">
            Detektirane promjene
          </h2>
          <Link
            href="/postavke"
            className="text-sm text-navy-500 hover:text-coral-600 transition-colors"
          >
            Promijeni općine →
          </Link>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-sand-200/80 p-10 text-center">
            <p className="text-navy-500">
              Nema novih promjena. Provjeravamo svaki dan u 03:00.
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
