import Link from "next/link";
import { KO_LIST } from "@/data/ko";
import Workspace from "@/components/Workspace";

type SearchParams = Promise<{ ko?: string; broj?: string }>;

export default async function ParcelaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { ko: koId, broj } = await searchParams;
  const ko = KO_LIST.find((k) => k.id === koId);

  if (!ko || !broj) {
    return (
      <section className="max-w-content mx-auto px-5 sm:px-8 py-16">
        <p className="text-navy-500">Nedostaju podaci o parceli.</p>
        <Link
          href="/"
          className="mt-4 inline-block text-coral-500 hover:text-coral-600 font-medium"
        >
          ← natrag na početnu
        </Link>
      </section>
    );
  }

  return <Workspace ko={ko} broj={broj.trim()} />;
}
