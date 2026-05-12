import type { Plan } from "@/lib/data";
import { formatDateHR, planTypeLabel } from "@/lib/utils";
import { cn } from "@/lib/utils";

const SOURCE_BADGE: Record<
  Plan["izvor"]["tip"],
  { label: string; cls: string; icon: string }
> = {
  sluzbeni_procisceni_tekst: {
    label: "Službeni pročišćeni tekst",
    cls: "bg-green-50 text-green-700 border-green-200",
    icon: "✓",
  },
  rekonstrukcija_unutar_roka: {
    label: "Naša rekonstrukcija (rok teče)",
    cls: "bg-sand-100 text-navy-600 border-sand-300",
    icon: "↻",
  },
  rekonstrukcija_zbog_kasnjenja: {
    label: "Naša rekonstrukcija (općina kasni)",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    icon: "!",
  },
  stara_verzija_pending_review: {
    label: "Verzija prije zadnje izmjene",
    cls: "bg-coral-50 text-coral-700 border-coral-200",
    icon: "…",
  },
};

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  PPUO: { bg: "bg-coral-50", text: "text-coral-700" },
  GUP: { bg: "bg-navy-50", text: "text-navy-700" },
  UPU: { bg: "bg-blue-50", text: "text-blue-700" },
  DPU: { bg: "bg-purple-50", text: "text-purple-700" },
  PPŽ: { bg: "bg-emerald-50", text: "text-emerald-700" },
};

export default function PlanCard({ plan }: { plan: Plan }) {
  const src = SOURCE_BADGE[plan.izvor.tip];
  const tc = TYPE_COLORS[plan.vrsta_plana] ?? {
    bg: "bg-sand-100",
    text: "text-navy-700",
  };

  return (
    <article className="card-hover paper-fold flex flex-col bg-white rounded-2xl border border-sand-200/80 p-5 sm:p-6 h-full">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide uppercase ${tc.bg} ${tc.text}`}
        >
          {plan.vrsta_plana}
        </span>
        <span className="text-xs text-navy-400 shrink-0">
          v{plan.verzija} · {formatDateHR(plan.datum_verzije)}
        </span>
      </div>

      <h3 className="font-display font-semibold text-base sm:text-[17px] text-navy-900 leading-snug mb-1">
        {plan.naziv}
      </h3>
      <p className="text-xs text-navy-400 mb-4">
        {plan.opcina_naziv} · {planTypeLabel(plan.vrsta_plana)} · {plan.broj_clanaka} članaka
      </p>

      <div
        className={cn(
          "rounded-lg border px-3 py-2.5 mb-4 flex items-start gap-2",
          src.cls
        )}
      >
        <span className="font-bold text-base leading-none mt-0.5">{src.icon}</span>
        <div className="text-[13px] leading-snug">
          <p className="font-semibold">{src.label}</p>
          <p className="text-[11px] mt-1 opacity-90 leading-relaxed">
            {plan.izvor.napomena}
          </p>
        </div>
      </div>

      <div className="mt-auto pt-3 border-t border-sand-200/60 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-green-700">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 12a8 8 0 0 1-12.5 6.6L3 20l1.5-5.2A8 8 0 1 1 21 12z" />
          </svg>
          Marica zna o ovom planu
        </span>
        {plan.izvori_pdf[0] ? (
          <a
            href={plan.izvori_pdf[0]}
            target="_blank"
            rel="noopener"
            className="text-sm text-coral-500 font-semibold hover:text-coral-600 transition-colors"
          >
            Otvori PDF ↗
          </a>
        ) : null}
      </div>
    </article>
  );
}
