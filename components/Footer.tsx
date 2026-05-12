import Link from "next/link";

export default function Footer() {
  return (
    <footer className="hidden lg:block border-t border-sand-200/80 bg-sand-50">
      <div className="max-w-content mx-auto px-5 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="font-display italic text-[15px] leading-none tracking-[-0.01em]">
            <span className="font-bold text-navy-800">Marica</span>
            <span className="ml-1.5 font-normal text-coral-500">zna</span>
          </div>
          <p className="text-xs text-navy-400 mt-1.5">
            Radar promjena prostornih planova hrvatskih općina.
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs text-navy-400">
          <Link href="/radar" className="hover:text-navy-700 transition-colors">
            Radar
          </Link>
          <Link href="/planovi" className="hover:text-navy-700 transition-colors">
            Planovi
          </Link>
          <Link href="/asistent" className="hover:text-navy-700 transition-colors">
            Marica
          </Link>
          <Link href="/postavke" className="hover:text-navy-700 transition-colors">
            Postavke
          </Link>
          <span className="text-navy-300">·</span>
          <a
            href="https://katalog.mgipu.hr"
            target="_blank"
            rel="noopener"
            className="hover:text-navy-700 transition-colors"
          >
            Izvor: eKatalog ISPU ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
