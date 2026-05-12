import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-content mx-auto px-4 sm:px-5 py-20 sm:py-32 text-center">
      <p className="font-display font-extrabold text-7xl text-coral-500/30 mb-4">
        404
      </p>
      <h1 className="font-display font-bold text-2xl sm:text-3xl text-navy-900 mb-2">
        Stranica nije pronađena
      </h1>
      <p className="text-sm text-navy-500 mb-8">
        Možda je plan obrisan ili ID nije ispravan.
      </p>
      <Link
        href="/radar"
        className="inline-flex items-center gap-2 px-6 py-3 bg-navy-800 hover:bg-navy-700 text-white font-semibold rounded-xl transition-colors text-sm"
      >
        Natrag na radar →
      </Link>
    </div>
  );
}
