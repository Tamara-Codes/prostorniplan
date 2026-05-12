import { opcineData } from "@/lib/data";

export default function PostavkePage() {
  return (
    <div className="max-w-content mx-auto px-4 sm:px-5 py-6 sm:py-10">
      <header className="mb-6 sm:mb-8">
        <div className="stamp text-coral-600 mb-3">
          <span aria-hidden>⚙</span> Postavke
        </div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl lg:text-4xl text-navy-900 leading-tight mb-1">
          Što pratimo za Vas.
        </h1>
        <p className="text-sm sm:text-base text-navy-500">
          Promijenite općine, vrste planova i način obavještavanja.
        </p>
      </header>

      <div className="grid lg:grid-cols-[280px_minmax(0,1fr)] gap-6 lg:gap-10">
        {/* Profile sidebar */}
        <aside className="space-y-5">
          <div className="bg-white rounded-2xl border border-sand-200/80 p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-12 w-12 rounded-full bg-navy-800 text-white flex items-center justify-center font-display font-bold text-lg">
                {opcineData.user.ime.charAt(0)}
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-navy-900">
                  {opcineData.user.ime}
                </p>
                <p className="text-xs text-navy-400 truncate">
                  {opcineData.user.firma}
                </p>
              </div>
            </div>
            <dl className="space-y-2 text-xs">
              <div>
                <dt className="text-navy-400 uppercase tracking-wide">Email</dt>
                <dd className="text-navy-700 mt-0.5 break-all">
                  {opcineData.user.email}
                </dd>
              </div>
              <div>
                <dt className="text-navy-400 uppercase tracking-wide">Županija</dt>
                <dd className="text-navy-700 mt-0.5">
                  {opcineData.zupanija.naziv}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Settings panels */}
        <div className="space-y-6 sm:space-y-8 min-w-0">
          {/* Općine */}
          <section>
            <div className="flex items-end justify-between mb-3">
              <h2 className="font-display font-semibold text-lg text-navy-900">
                Općine koje pratim
              </h2>
              <span className="text-xs text-navy-400">
                {opcineData.pretplaceno.filter((o) => o.subscribed).length}{" "}
                aktivnih · {opcineData.pretplaceno.length} ukupno
              </span>
            </div>
            <ul className="bg-white rounded-2xl border border-sand-200/80 divide-y divide-sand-200/80 overflow-hidden">
              {opcineData.pretplaceno.map((o) => (
                <Row
                  key={o.id}
                  label={o.naziv}
                  sub={o.tip === "grad" ? "Grad" : "Općina"}
                  checked={o.subscribed}
                />
              ))}
            </ul>
          </section>

          {/* Plan types */}
          <section>
            <h2 className="font-display font-semibold text-lg text-navy-900 mb-3">
              Vrste planova
            </h2>
            <ul className="bg-white rounded-2xl border border-sand-200/80 divide-y divide-sand-200/80 overflow-hidden">
              {opcineData.vrste_planova.map((vp) => (
                <Row
                  key={vp.code}
                  label={vp.naziv}
                  sub={vp.code}
                  checked={vp.subscribed}
                />
              ))}
            </ul>
          </section>

          {/* Notifications */}
          <section>
            <h2 className="font-display font-semibold text-lg text-navy-900 mb-3">
              Obavijesti
            </h2>
            <ul className="bg-white rounded-2xl border border-sand-200/80 divide-y divide-sand-200/80 overflow-hidden">
              <Row
                label="Email — dnevni sažetak u 8:00"
                sub={opcineData.user.email}
                checked
              />
              <Row
                label="WhatsApp — samo hitne promjene"
                sub="nije postavljeno"
                checked={false}
              />
              <Row
                label="Slack — integracija s vašim radnim Slackom"
                sub="dostupno na Studio paketu"
                checked={false}
              />
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  sub,
  checked,
}: {
  label: string;
  sub?: string;
  checked: boolean;
}) {
  return (
    <li className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-sand-50/60 transition-colors">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] text-navy-900">{label}</p>
        {sub ? <p className="text-xs text-navy-400 mt-0.5 truncate">{sub}</p> : null}
      </div>
      <span
        className={`shrink-0 inline-flex items-center justify-start h-6 w-11 rounded-full transition-colors px-0.5 ${
          checked ? "bg-coral-500 justify-end" : "bg-sand-300"
        }`}
      >
        <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
      </span>
    </li>
  );
}
