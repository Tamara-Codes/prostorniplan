import type { Metadata } from "next";
import { ALL_PLANS } from "@/lib/plans";
import DokumentiList from "@/components/DokumentiList";

export const metadata: Metadata = {
  title: "Dokumenti — Marica zna",
  description:
    "Prostorni planovi koje Marica koristi pri odgovaranju. Pregled svih dokumenata u bazi po planu.",
};

export default function DokumentiPage() {
  // Pass plain data into the client component so it can be searched/filtered
  // entirely on the client. The full list is small (10s of plans) so no
  // pagination is needed.
  const plans = ALL_PLANS.map((p) => ({
    id: p.id,
    naziv: p.naziv,
    kratko: p.kratko,
    vrsta: p.vrsta,
    grad: p.grad,
    verzija: p.verzija,
    sluzbeni_glasnik: p.sluzbeni_glasnik,
    documents: p.documents.map((d) => ({
      id: d.id,
      title: d.title,
    })),
  }));

  return <DokumentiList plans={plans} />;
}
