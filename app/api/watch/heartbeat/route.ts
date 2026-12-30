import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, getSandboxState, getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSessionFromRequest } from "@/lib/auth-session";

/**
 * POST /api/watch/heartbeat
 * Triggered every 10s during active, visible playback to verify real watch time server-side
 * in public.video_sessions (required for 95%+ watch verification in increment_view_and_credit_daily).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    const userId = String(session?.userId || body.userId || "").trim();
    const videoId = String(body.videoId || "").trim().slice(0, 64);
    const elapsedSec = Math.max(0, Math.min(3600, Math.floor(Number(body.elapsedSec || 0))));
    const durationSec = Math.max(5, Math.min(3600, Math.floor(Number(body.durationSec || 30))));
    const campaignId = body.campaignId ? String(body.campaignId).trim() : null;

    if (!videoId) {
      return NextResponse.json({ error: "Missing videoId" }, { status: 400 });
    }

    const today = new Date().toISOString().slice(0, 10);
    const admin = getSupabaseAdmin();

    if (admin && userId && !session?.isDemo && userId !== DEMO_USER_ID) {
      const { data: existing } = await admin
        .from("video_sessions")
        .select("verified_seconds, heartbeat_count, completed")
        .eq("user_id", userId)
        .eq("watch_date", today)
        .eq("video_id", videoId)
        .maybeSingle();

      // Anti-cheat clamp: allow at most +15s jump per 10s heartbeat tick
      const prevSec = Number(existing?.verified_seconds || 0);
      const clampedNext = Math.min(durationSec, Math.max(prevSec, Math.min(elapsedSec, prevSec + 15)));
      const nextCount = Number(existing?.heartbeat_count || 0) + 1;

      await admin.from("video_sessions").upsert(
        {
          user_id: userId,
          campaign_id: campaignId,
          watch_date: today,
          video_id: videoId,
          duration_sec: durationSec,
          verified_seconds: clampedNext,
          heartbeat_count: nextCount,
          last_heartbeat_at: new Date().toISOString(),
          completed: Boolean(existing?.completed),
          updated_at: new Date().toISOString()
        },
        { onConflict: "user_id,watch_date,video_id" }
      );

      const { count } = await admin
        .from("video_sessions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("watch_date", today)
        .eq("completed", true);

      return NextResponse.json({
        ok: true,
        videoId,
        verifiedSeconds: clampedNext,
        heartbeatCount: nextCount,
        videosCompleted: count || 0
      });
    }

    const effectiveUser = userId || "guest";
    const sb = getSandboxState();
    const cur = sb.watchProgressByUser.get(effectiveUser) || {
      date: today,
      completedVideoIds: [],
      heartbeats: {},
      dailyCredited: false
    };
    if (cur.date !== today) {
      cur.date = today;
      cur.completedVideoIds = [];
      cur.heartbeats = {};
      cur.dailyCredited = false;
    }

    cur.heartbeats[videoId] = Math.max(cur.heartbeats[videoId] || 0, elapsedSec);
    sb.watchProgressByUser.set(effectiveUser, cur);

    return NextResponse.json({
      ok: true,
      videoId,
      verifiedSeconds: cur.heartbeats[videoId],
      videosCompleted: cur.completedVideoIds.length
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Heartbeat failed" },
      { status: 500 }
    );
  }
}
