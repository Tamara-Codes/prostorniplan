import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventById } from "@/lib/data";
import { formatDateHR, planTypeLabel } from "@/lib/utils";
import StatusBadge from "@/components/StatusBadge";
import DiffView from "@/components/DiffView";
import MapDiff from "@/components/MapDiff";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const event = getEventById(id);
  if (!event) notFound();

  return (
    <div className="max-w-content mx-auto px-4 sm:px-5 py-6 sm:py-10">
      {/* Back link */}
      <Link
        href="/radar"
        className="inline-flex items-center gap-1.5 text-sm text-navy-500 hover:text-coral-600 transition-colors mb-5"
      >
        <span aria-hidden>←</span> Natrag na radar
      </Link>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-6 lg:gap-10">
        {/* Main column */}
        <div className="min-w-0 space-y-6 sm:space-y-8">
          {/* Title block */}
          <header>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase bg-coral-50 text-coral-700">
                {event.vrsta_plana}
              </span>
              <StatusBadge status={event.status} />
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl lg:text-4xl text-navy-900 leading-tight mb-2">
              {event.naziv_plana}
            </h1>
            <p className="text-sm sm:text-base text-navy-500">
              {event.opcina_naziv} · {planTypeLabel(event.vrsta_plana)} · stupanje na snagu {formatDateHR(event.datum_stupanja)}
            </p>
          </header>

          {/* Summary */}
          <section className="bg-white rounded-2xl border border-sand-200/80 p-5 sm:p-6">
            <h2 className="text-[10px] font-bold uppercase tracking-wider text-navy-400 mb-2">
              Sažetak promjene
            </h2>
            <p className="text-[15px] sm:text-base leading-relaxed text-navy-800">
              {event.sazetak}
            </p>
          </section>

          {/* Banners */}
          {event.status === "compliance_lag" && event.compliance ? (
            <ComplianceBanner compliance={event.compliance} />
          ) : null}
          {event.status === "pending_review" && event.pending_review ? (
            <PendingBanner pending={event.pending_review} />
          ) : null}

          {/* Diffs (textual) */}
          {event.tip_promjene === "textual" && event.diffs ? (
            <section className="space-y-4 sm:space-y-5">
              <h2 className="font-display font-semibold text-xl text-navy-900">
                Konkretne promjene odredbi
              </h2>
              {event.diffs.map((d) => (
                <DiffView key={d.id} diff={d} />
              ))}
            </section>
          ) : null}

          {/* Map */}
          {event.tip_promjene === "kartografski" ? (
            <section className="space-y-3">
              <h2 className="font-display font-semibold text-xl text-navy-900">
                Kartografski prikaz
              </h2>
              <MapDiff
                staraKarta={event.izvori.stara_karta}
                novaKarta={event.izvori.nova_karta}
                naziv="Karta 4.2 — Korištenje i namjena površina"
              />
            </section>
          ) : null}
        </div>

        {/* Sidebar (stacks below on mobile) */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          {/* Meta card */}
          <div className="bg-white rounded-2xl border border-sand-200/80 p-5">
            <h3 className="text-[10px] font-bold uppercase tracking-wider text-navy-400 mb-3">
              Metapodaci
            </h3>
            <dl className="space-y-3 text-sm">
              <Field label="Stupanje na snagu" value={formatDateHR(event.datum_stupanja)} />
              <Field label="Datum objave" value={formatDateHR(event.datum_objave)} />
              <Field label="Oznaka u ISPU-u" value={event.oznaka} mono />
              <Field label="Općina" value={event.opcina_naziv} />
              <Field label="Vrsta plana" value={planTypeLabel(event.vrsta_plana)} />
            </dl>
          </div>

          {/* Sources */}
          <div className="bg-white rounded-2xl border border-sand-200/80 overflow-hidden">
            <h3 className="px-5 pt-5 pb-2 text-[10px] font-bold uppercase tracking-wider text-navy-400">
              Izvorni dokumenti
            </h3>
            <ul className="divide-y divide-sand-200/80">
              {event.izvori.izmjena_pdf ? (
                <SourceLink href={event.izvori.izmjena_pdf} label="Tekst izmjene" hint="PDF" />
              ) : null}
              {event.izvori.stari_plan_pdf ? (
                <SourceLink href={event.izvori.stari_plan_pdf} label="Stari plan" hint="PDF" />
              ) : null}
              {event.izvori.ekatalog_url ? (
                <SourceLink
                  href={event.izvori.ekatalog_url}
                  label="Stranica plana u eKatalogu"
                  hint="ISPU"
                />
              ) : null}
            </ul>
          </div>

          {/* Trust note */}
          <div className="bg-sand-100 border border-sand-200 rounded-2xl p-4">
            <p className="text-xs text-navy-600 leading-relaxed">
              <strong className="text-navy-800">Napomena:</strong>{" "}
              prikazujemo samo promjene koje smo s 100% sigurnošću mogli citirati
              iz službene izmjene. Ako parser nije siguran u nešto, ne prikazujemo
              ništa — ide ručno na pregled.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] text-navy-400 uppercase tracking-wide">{label}</dt>
      <dd
        className={`text-navy-800 mt-0.5 ${
          mono ? "font-mono text-xs break-all" : "text-sm font-medium"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function SourceLink({ href, label, hint }: { href: string; label: string; hint: string }) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noopener"
        className="flex items-center justify-between px-5 py-3 hover:bg-sand-50 transition-colors group"
      >
        <span className="text-sm text-navy-800 group-hover:text-coral-600 transition-colors">
          {label}
        </span>
        <span className="flex items-center gap-2 text-[10px] font-bold tracking-wide uppercase text-navy-400">
          {hint}
          <span className="text-coral-500">↗</span>
        </span>
      </a>
    </li>
  );
}

function ComplianceBanner({
  compliance,
}: {
  compliance: NonNullable<ReturnType<typeof getEventById>>["compliance"];
}) {
  if (!compliance) return null;
  return (
    <section className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center text-sm font-bold shrink-0">
          !
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-display font-semibold text-base text-amber-900 mb-1">
            Pročišćeni tekst kasni {compliance.dana_kasni} dana
          </h3>
          <p className="text-sm text-amber-800 leading-relaxed">{compliance.poruka}</p>
          <p className="text-xs text-amber-700 mt-2">
            Zakonski rok je istekao {formatDateHR(compliance.rok_isteka)}.
            Dok pročišćeni tekst nije objavljen, koristite izmjenu i stari plan paralelno.
          </p>
        </div>
      </div>
    </section>
  );
}

function PendingBanner({
  pending,
}: {
  pending: NonNullable<ReturnType<typeof getEventById>>["pending_review"];
}) {
  if (!pending) return null;
  return (
    <section className="bg-sand-100 border border-sand-300 rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-navy-800 text-white flex items-center justify-center text-sm shrink-0">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-display font-semibold text-base text-navy-900 mb-1">
            Tamara provjerava ovu izmjenu
          </h3>
          <p className="text-sm text-navy-700 leading-relaxed">{pending.razlog}</p>
          <p className="text-xs text-navy-500 mt-2">{pending.ocekivano_javljanje}</p>
        </div>
      </div>
    </section>
  );
}
