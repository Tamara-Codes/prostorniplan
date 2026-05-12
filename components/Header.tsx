import Link from "next/link";

export default function Header() {
  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-sand-50/80 border-b border-sand-200/60">
      <div className="max-w-content mx-auto px-4 sm:px-5 py-3 sm:py-4 flex items-center justify-between">
        <Link href="/radar" className="flex items-center gap-3 group" aria-label="Marica zna — početna">
          <div className="relative w-10 h-10 bg-navy-800 rounded-lg flex items-center justify-center text-white group-hover:bg-coral-500 transition-colors duration-300">
            <span className="font-display font-bold text-[22px] leading-none -mt-0.5">M</span>
            <span className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-coral-400 group-hover:bg-white transition-colors duration-300" aria-hidden />
          </div>
          <div className="block">
            <div className="font-display font-bold text-navy-800 text-[15px] sm:text-[17px] leading-tight">
              <span className="italic font-medium text-coral-500">Marica</span> zna
            </div>
            <div className="hidden sm:block text-[11px] text-navy-400 font-medium tracking-wide italic">
              Radar prostornih planova.
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-6">
          <Link
            href="/radar"
            className="hidden lg:block text-sm text-navy-500 hover:text-navy-800 transition-colors"
          >
            Radar
          </Link>
          <Link
            href="/planovi"
            className="hidden lg:block text-sm text-navy-500 hover:text-navy-800 transition-colors"
          >
            Planovi
          </Link>
          <Link
            href="/asistent"
            className="hidden lg:block text-sm text-navy-500 hover:text-navy-800 transition-colors"
          >
            Marica
          </Link>
          <Link
            href="/postavke"
            className="hidden lg:block text-sm text-navy-500 hover:text-navy-800 transition-colors"
          >
            Postavke
          </Link>
        </nav>
      </div>
    </header>
  );
}
