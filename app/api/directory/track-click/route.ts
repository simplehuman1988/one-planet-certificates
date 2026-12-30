import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, getSandboxState, getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSessionFromRequest } from "@/lib/auth-session";

/**
 * POST /api/directory/track-click
 * Tracks outbound clicks on Trade-License Verified sustainable vendor listings.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    const vendorId = String(body.vendorId || "").trim().slice(0, 64);
    const city = String(session?.city || body.city || "Dubai").trim().slice(0, 48);

    if (!vendorId) {
      return NextResponse.json({ error: "Missing vendorId" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (admin) {
      const realUserId =
        session?.userId && !session.isDemo && session.userId !== DEMO_USER_ID
          ? session.userId
          : null;
      await admin.from("directory_clicks").insert({
        vendor_id: vendorId,
        user_id: realUserId,
        city
      });
      const { count } = await admin
        .from("directory_clicks")
        .select("id", { count: "exact", head: true })
        .eq("vendor_id", vendorId);

      return NextResponse.json({
        ok: true,
        vendorId,
        totalClicks: count || 1
      });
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
