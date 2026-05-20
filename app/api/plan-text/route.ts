import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { ALL_PLANS } from "@/lib/plans";

export const runtime = "nodejs";

const PLANS = ALL_PLANS;

/**
 * Returns the plain-text version of a plan document (data/plans/*.txt).
 * The viewer fetches this once per (plan, doc) and renders it with the
 * cited chunk highlighted — same approach lex-radar uses.
 *
 * The response includes [STRANICA N] markers; the viewer strips them
 * client-side while preserving page anchors for scroll-into-view.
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

  const filePath = path.join(process.cwd(), "data", "plans", doc.text_file);
  try {
    const text = await fs.readFile(filePath, "utf8");
    return new NextResponse(text, {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=86400, immutable",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Tekstualna datoteka plana nije pronađena." },
      { status: 500 }
    );
  }
}
