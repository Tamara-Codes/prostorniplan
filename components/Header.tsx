import Link from "next/link";

export default function Header() {
  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-sand-50/80 border-b border-sand-200/60">
      <div className="max-w-content mx-auto px-4 sm:px-5 py-3 sm:py-4 flex items-center justify-between">
        <Link href="/radar" className="flex items-center gap-3 group" aria-label="Marica zna — početna">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-coral-400 bg-coral-50/70 text-coral-500 transition-colors duration-300 group-hover:border-coral-500 group-hover:bg-coral-500 group-hover:text-white"
            aria-hidden
          >
            <span className="font-display italic font-semibold text-[20px] leading-none -translate-y-[1px]">
              M
            </span>
          </span>
          <div className="block leading-tight">
            <div className="font-display italic text-[18px] sm:text-[20px] leading-none tracking-[-0.01em]">
              <span className="font-bold text-navy-800">Marica</span>
              <span className="ml-1.5 font-normal text-coral-500">zna</span>
            </div>
            <div className="hidden sm:block mt-1 text-[10.5px] text-navy-400 font-medium tracking-[0.08em] uppercase">
              Radar prostornih planova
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
