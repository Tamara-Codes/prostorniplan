import Link from "next/link";
import type { Event } from "@/lib/data";
import { relativeDateHR, planTypeLabel } from "@/lib/utils";
import StatusBadge from "./StatusBadge";

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  PPUO: { bg: "bg-coral-50", text: "text-coral-700" },
  GUP: { bg: "bg-navy-50", text: "text-navy-700" },
  UPU: { bg: "bg-blue-50", text: "text-blue-700" },
  DPU: { bg: "bg-purple-50", text: "text-purple-700" },
  PPŽ: { bg: "bg-emerald-50", text: "text-emerald-700" },
};

export default function EventCard({ event }: { event: Event }) {
  const tc = TYPE_COLORS[event.vrsta_plana] ?? {
    bg: "bg-sand-100",
    text: "text-navy-700",
  };

  return (
    <Link
      href={`/radar/${event.id}`}
      className="card-hover paper-fold group flex flex-col bg-white rounded-2xl border border-sand-200/80 p-5 sm:p-6 h-full"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide uppercase ${tc.bg} ${tc.text}`}
        >
          {event.vrsta_plana}
        </span>
        <span className="text-xs text-navy-400 shrink-0">
          {relativeDateHR(event.datum_objave)}
        </span>
      </div>

      <h3 className="font-display font-semibold text-[17px] sm:text-lg text-navy-900 leading-snug mb-1 group-hover:text-coral-600 transition-colors">
        {event.naziv_plana}
      </h3>
      <p className="text-xs text-navy-400 mb-3">
        {event.opcina_naziv} · {planTypeLabel(event.vrsta_plana)}
      </p>
      <p className="text-sm text-navy-600 leading-relaxed mb-4 line-clamp-3 flex-1">
        {event.sazetak}
      </p>

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-sand-200/60">
        <StatusBadge status={event.status} />
        <span className="text-sm text-coral-500 font-semibold group-hover:translate-x-0.5 transition-transform">
          Otvori →
        </span>
      </div>
    </Link>
  );
}
