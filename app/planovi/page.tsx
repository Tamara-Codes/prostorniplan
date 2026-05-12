import Link from "next/link";
import { plansForSubscribedOpcine, opcineData } from "@/lib/data";
import PlanCard from "@/components/PlanCard";

export default function PlanoviPage() {
  const plans = plansForSubscribedOpcine();

  // Group by općina for the section layout
  const byOpcina = new Map<string, typeof plans>();
  for (const p of plans) {
    if (!byOpcina.has(p.opcina_id)) byOpcina.set(p.opcina_id, []);
    byOpcina.get(p.opcina_id)!.push(p);
  }

  const stats = {
    total: plans.length,
    sluzbeni: plans.filter((p) => p.izvor.tip === "sluzbeni_procisceni_tekst").length,
    rekonstrukcija: plans.filter((p) =>
      p.izvor.tip.startsWith("rekonstrukcija")
    ).length,
    pending: plans.filter((p) => p.izvor.tip === "stara_verzija_pending_review").length,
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
              <span aria-hidden>📚</span> Vaši važeći planovi
            </div>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-navy-900 leading-[1.1] mb-4 sm:mb-5">
              Planovi koji <span className="italic text-coral-500">vrijede</span> za vaše općine.
            </h1>
            <p className="text-base sm:text-lg lg:text-xl text-navy-500 leading-relaxed max-w-2xl">
              Svi važeći prostorni planovi u jednom indeksu. Marica automatski zna sve njihove odredbe i odgovara na pitanja s referencom na članak.
            </p>
          </div>

          <div className="mt-8 sm:mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 max-w-3xl">
            <StatCard label="Planova ukupno" value={stats.total} accent />
            <StatCard label="Službeni pročišćeni" value={stats.sluzbeni} />
            <StatCard label="Naša rekonstrukcija" value={stats.rekonstrukcija} />
            <StatCard label="Stara (u obradi)" value={stats.pending} />
          </div>

          <div className="mt-6">
            <Link
              href="/asistent"
              className="inline-flex items-center gap-2 px-5 py-3 bg-navy-800 hover:bg-navy-700 text-white font-semibold rounded-xl transition-colors text-sm shadow-sm hover:shadow-lg hover:shadow-navy-800/20"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 12a8 8 0 0 1-12.5 6.6L3 20l1.5-5.2A8 8 0 1 1 21 12z" />
              </svg>
              Pitaj Maricu o bilo kojem planu →
            </Link>
          </div>
        </div>
      </section>

      {/* Plans grouped by općina */}
      <section className="max-w-content mx-auto px-4 sm:px-5 pb-16 sm:pb-24 space-y-10 sm:space-y-14">
        {opcineData.pretplaceno
          .filter((o) => o.subscribed)
          .map((o) => {
            const list = byOpcina.get(o.id) ?? [];
            if (list.length === 0) return null;
            return (
              <div key={o.id}>
                <div className="flex items-end justify-between mb-4 sm:mb-5">
                  <h2 className="font-display font-bold text-xl sm:text-2xl text-navy-900">
                    {o.naziv}
                  </h2>
                  <span className="text-xs text-navy-400">
                    {list.length} {list.length === 1 ? "plan" : "plana/planova"}
                  </span>
                </div>
                <div className="grid gap-4 sm:gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((p) => (
                    <PlanCard key={p.id} plan={p} />
                  ))}
                </div>
              </div>
            );
          })}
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
