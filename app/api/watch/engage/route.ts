import { NextRequest, NextResponse } from "next/server";
import { getSandboxState } from "@/lib/supabase-admin";

/**
 * POST /api/watch/engage
 * Records 5-second Client Benefit Card interactions (Follow / Verified Offer / Micro-Poll).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const videoId = String(body.videoId || "").trim();
    const type = String(body.type || "follow").trim();
    const value = String(body.value || "").trim().slice(0, 120);

    if (!videoId) {
      return NextResponse.json({ error: "Missing videoId" }, { status: 400 });
    }

    const sb = getSandboxState();
    sb.engagements.unshift({
      videoId,
      type,
      value,
      at: new Date().toISOString()
    });
    if (sb.campaigns[0]) {
      if (type === "poll") {
        if (value === "0") sb.campaigns[0].pollVotesA += 1;
        else sb.campaigns[0].pollVotesB += 1;
      } else {
        sb.campaigns[0].clicks += 1;
      }
    }

    return NextResponse.json({ ok: true, recorded: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Engage tracking failed" },
      { status: 500 }
    );
  }
}
