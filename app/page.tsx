import type { Metadata } from "next";
import ParcelSearch from "@/components/ParcelSearch";

export const metadata: Metadata = {
  title: "Marica zna — što smiješ graditi na svojoj parceli",
  description:
    "Unesi katastarsku česticu i Marica ti u par sekundi javi sve uvjete iz prostornog plana — s izvorom.",
};

export default function LandingPage() {
  return (
    <section className="relative overflow-hidden">
      {/* Decorative blobs (defined in globals.css) */}
      <span className="blob-1" aria-hidden style={{ top: "-80px", left: "-120px" }} />
      <span className="blob-2" aria-hidden style={{ bottom: "-60px", right: "-80px" }} />

      <div className="relative max-w-content mx-auto px-5 sm:px-8 pt-6 sm:pt-20 pb-12 sm:pb-32">
        <h1 className="font-display font-bold text-navy-900 text-center leading-[1.05] tracking-[-0.025em] text-[32px] sm:text-[64px] lg:text-[76px]">
          Što smiješ{" "}
          <span className="italic text-coral-500">graditi</span>
          <br className="hidden sm:block" />{" "}
          na svojoj parceli?
        </h1>

        <p className="mt-4 sm:mt-8 max-w-2xl mx-auto text-center text-navy-500 text-base sm:text-xl leading-relaxed">
          Unesi katastarsku česticu i Marica ti u par sekundi javi sve uvjete
          iz prostornog plana — visinu, kig, kis, udaljenosti — uz citat iz
          originalnog dokumenta.
        </p>

        <div className="mt-8 sm:mt-14">
          <ParcelSearch />
        </div>
      </div>
    </section>
  );
}
