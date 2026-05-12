import Link from "next/link";

export default function Header() {
  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-sand-50/80 border-b border-sand-200/60">
      <div className="max-w-content mx-auto px-4 sm:px-5 py-3 sm:py-4 flex items-center justify-between">
        <Link href="/radar" className="flex items-center gap-3 group">
          <div className="w-10 h-10 bg-navy-800 rounded-lg flex items-center justify-center text-white font-display font-bold text-[11px] tracking-tight group-hover:bg-coral-500 transition-colors duration-300 leading-tight text-center">
            PP
          </div>
          <div className="block">
            <div className="font-display font-bold text-navy-800 text-[15px] sm:text-[17px] leading-tight">
              prostorniplan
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
