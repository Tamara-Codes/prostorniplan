type Props = {
  staraKarta?: string;
  novaKarta?: string;
  naziv: string;
};

export default function MapDiff({ staraKarta, novaKarta, naziv }: Props) {
  return (
    <article className="bg-white rounded-2xl border border-sand-200/80 overflow-hidden">
      <header className="px-5 sm:px-6 py-4 border-b border-sand-200/80 bg-sand-50/60">
        <span className="font-display font-semibold text-base text-navy-900">
          {naziv}
        </span>
        <p className="text-xs text-navy-400 mt-0.5">
          Kartografski prikaz — usporedi staru i novu verziju
        </p>
      </header>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 p-2 sm:p-3 bg-sand-100/40">
        <MapPane label="Bilo" src={staraKarta} variant="old" />
        <MapPane label="Sada" src={novaKarta} variant="new" />
      </div>

      <div className="px-5 sm:px-6 py-3 border-t border-sand-200/60 flex flex-wrap gap-3 justify-between text-xs">
        <a
          href={staraKarta}
          target="_blank"
          rel="noopener"
          className="text-coral-500 hover:text-coral-600 font-semibold transition-colors"
        >
          Otvori staru kartu ↗
        </a>
        <a
          href={novaKarta}
          target="_blank"
          rel="noopener"
          className="text-coral-500 hover:text-coral-600 font-semibold transition-colors"
        >
          Otvori novu kartu ↗
        </a>
      </div>
    </article>
  );
}

function MapPane({
  label,
  src,
  variant,
}: {
  label: string;
  src?: string;
  variant: "old" | "new";
}) {
  return (
    <div className="relative aspect-[3/4] sm:aspect-[4/5] overflow-hidden rounded-lg bg-white border border-sand-200/80">
      <span
        className={`absolute top-2 left-2 z-10 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
          variant === "old"
            ? "bg-coral-100 text-coral-700"
            : "bg-green-100 text-green-700"
        }`}
      >
        {label}
      </span>
      {src ? (
        <img
          src={src}
          alt={label}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-navy-400">
          Karta nije dostupna
        </div>
      )}
    </div>
  );
}
