import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { ALL_PLANS } from "@/lib/plans";

export const runtime = "nodejs";

const PLANS = ALL_PLANS;

/**
 * Streams the original PDF for a plan document so the citation panel can
 * render it via an iframe (using the browser's native PDF viewer). We
 * keep the file under data/plans/ rather than /public so it's not
 * blindly indexable, and so plan_id + doc_id remain the only addressing
 * scheme used in citations.
 */
export async function GET(req: NextRequest) {
  const planId = req.nextUrl.searchParams.get("plan");
  const docId = req.nextUrl.searchParams.get("doc");
  if (!planId || !docId) {
    return NextResponse.json(
      { error: "Missing plan or doc query param." },
      { status: 400 }
    );
  }

  const plan = PLANS.find((p) => p.id === planId);
  const doc = plan?.documents.find((d) => d.id === docId);
  if (!plan || !doc) {
    return NextResponse.json(
      { error: `Unknown plan/doc: ${planId}/${docId}` },
      { status: 404 }
    );
  }

  const filePath = path.join(process.cwd(), "data", "plans", doc.file);
  try {
    const buf = await fs.readFile(filePath);
    // Convert to Uint8Array so Next.js's Response type is happy across runtimes.
    const body = new Uint8Array(buf);
    return new NextResponse(body, {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `inline; filename="${doc.file}"`,
        "cache-control": "public, max-age=86400, immutable",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "PDF datoteka plana nije pronađena." },
      { status: 500 }
    );
  }
}
