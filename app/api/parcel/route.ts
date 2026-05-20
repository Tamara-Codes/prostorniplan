import { NextRequest, NextResponse } from "next/server";
import { fetchParcel } from "@/lib/wfs";
import { getPlansForParcel } from "@/lib/plans";

export async function GET(req: NextRequest) {
  const koId = req.nextUrl.searchParams.get("ko");
  const broj = req.nextUrl.searchParams.get("broj");

  if (!koId || !broj) {
    return NextResponse.json(
      { feature: null, error: "Nedostaju ko ili broj parametri." },
      { status: 400 }
    );
  }

  const result = await fetchParcel(koId, broj);

  // Resolve which spatial plans govern this parcel so the workspace can
  // show plan chips before the user asks anything. Cheap (~5 ms on cached
  // parcels) — no reason to make the UI fire a second request for this.
  const plans = result.feature
    ? (await getPlansForParcel(result.feature.geometry)).map(({ plan, specificity }) => ({
        id: plan.id,
        kratko: plan.kratko,
        vrsta: plan.vrsta,
        specificity,
      }))
    : [];

  return NextResponse.json({
    feature: result.feature,
    plans,
    error: result.error,
  });
}
