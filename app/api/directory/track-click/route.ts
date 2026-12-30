import { NextRequest, NextResponse } from "next/server";
import { getSandboxState } from "@/lib/supabase-admin";

/**
 * POST /api/directory/track-click
 * Tracks outbound clicks on Trade-License Verified sustainable vendor listings.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const vendorId = String(body.vendorId || "").trim();
    if (!vendorId) {
      return NextResponse.json({ error: "Missing vendorId" }, { status: 400 });
    }

    const sb = getSandboxState();
    sb.directoryClicks[vendorId] = (sb.directoryClicks[vendorId] || 0) + 1;

    return NextResponse.json({
      ok: true,
      vendorId,
      totalClicks: sb.directoryClicks[vendorId]
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Track click failed" },
      { status: 500 }
    );
  }
}
