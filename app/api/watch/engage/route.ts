import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, getSandboxState, getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSessionFromRequest } from "@/lib/auth-session";

/**
 * POST /api/watch/engage
 * Records 5-second Client Benefit Card interactions (Follow / Verified Offer / Micro-Poll)
 * into public.client_engagements.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    const videoId = String(body.videoId || "").trim().slice(0, 64);
    const campaignId = body.campaignId ? String(body.campaignId).trim() : null;
    const rawType = String(body.type || "follow").trim();
    const type = (["follow", "offer", "poll"].includes(rawType) ? rawType : "follow") as
      | "follow"
      | "offer"
      | "poll";
    const value = String(body.value || "").trim().slice(0, 120);

    if (!videoId) {
      return NextResponse.json({ error: "Missing videoId" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (admin) {
      const realUserId =
        session?.userId && !session.isDemo && session.userId !== DEMO_USER_ID
          ? session.userId
          : null;
      await admin.from("client_engagements").insert({
        user_id: realUserId,
        campaign_id: campaignId,
        video_id: videoId,
        cta_type: type,
        cta_value: value
      });
      return NextResponse.json({ ok: true, recorded: true });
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
