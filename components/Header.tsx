import Link from "next/link";
import MaricaNavLink from "./MaricaNavLink";

export default function Header() {
  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-sand-50/80 border-b border-sand-200/60">
      <div className="max-w-content mx-auto px-4 sm:px-5 py-3 sm:py-4 flex items-center justify-between">
        <Link href="/" className="block group" aria-label="Marica zna — početna">
          <div className="font-display font-extrabold text-[22px] sm:text-[26px] leading-none tracking-[-0.02em]">
            <span className="text-coral-500">Marica</span>{" "}
            <span className="text-navy-800">zna</span>
          </div>
          <div className="hidden sm:block mt-1.5 text-[11px] text-navy-400 font-medium group-hover:text-navy-600 transition-colors">
            uvjeti gradnje po katastarskoj čestici
          </div>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-6">
          <MaricaNavLink className="hidden lg:block text-sm text-navy-500 hover:text-navy-800 transition-colors">
            Marica
          </MaricaNavLink>
          <Link
            href="/dokumenti"
            className="hidden lg:block text-sm text-navy-500 hover:text-navy-800 transition-colors"
          >
            Dokumenti
          </Link>
        </nav>
      </div>
    </header>
  );
}
