import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { DEMO_USER_ID, getSandboxState, getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSessionFromRequest } from "@/lib/auth-session";
import { RELAXATION_VIDEOS } from "@/lib/phase1-data";

/**
 * POST /api/watch/complete
 * Calls atomic PostgreSQL RPC public.increment_view_and_credit_daily():
 *   - Verifies 95%+ watch duration recorded via 10s heartbeats
 *   - Increments campaign delivered_views and auto-pauses at guaranteed_views_cap
 *   - On video 7/7: enforces daily earning slot cap, inserts +100 fils (pending 48h)
 *     with unique idempotency key + 1 golden_drop_entry
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    const userId = String(session?.userId || body.userId || "").trim();
    const videoId = String(body.videoId || "").trim().slice(0, 64);
    const city = String(session?.city || body.city || "Dubai").trim().slice(0, 48);
    const campaignId = body.campaignId ? String(body.campaignId).trim() : null;

    if (!videoId) {
      return NextResponse.json({ error: "Missing videoId" }, { status: 400 });
    }
    if (!userId) {
      return NextResponse.json(
        { error: "Please sign in or try the Demo Account to credit verified watch progress." },
        { status: 401 }
      );
    }

    const catalogVideo = RELAXATION_VIDEOS.find((v) => v.id === videoId);
    const durationSec = Number(body.durationSec || catalogVideo?.durationSec || 30);
    const dailySlotCap = Number(process.env.DAILY_EARNING_SLOTS_CAPACITY || 250);
    const today = new Date().toISOString().slice(0, 10);

    const admin = getSupabaseAdmin();
    if (admin && !session?.isDemo && userId !== DEMO_USER_ID) {
      // Ensure final elapsed heartbeat is synced before atomic 95% RPC verification
      if (body.elapsedSec) {
        const elapsedSec = Math.min(durationSec, Math.floor(Number(body.elapsedSec)));
        await admin.from("video_sessions").upsert(
          {
            user_id: userId,
            campaign_id: campaignId,
            watch_date: today,
            video_id: videoId,
            duration_sec: durationSec,
            verified_seconds: elapsedSec,
            last_heartbeat_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          },
          { onConflict: "user_id,watch_date,video_id" }
        );
      }

      const { data: rpcRes, error: rpcErr } = await admin.rpc("increment_view_and_credit_daily", {
        p_user_id: userId,
        p_video_id: videoId,
        p_city: city,
        p_duration_sec: durationSec,
        p_campaign_id: campaignId,
        p_daily_slot_cap: dailySlotCap
      });

      if (rpcErr) {
        return NextResponse.json({ error: rpcErr.message }, { status: 500 });
      }

      const result = rpcRes as {
        ok: boolean;
        error?: string;
        videos_completed?: number;
        daily_goal_reached?: boolean;
        reward_credited?: boolean;
        campaign_auto_paused?: boolean;
      };

      if (!result?.ok) {
        return NextResponse.json(
          { error: result?.error || "Watch duration verification failed." },
          { status: 400 }
        );
      }

      const completedCount = Number(result.videos_completed || 1);
      return NextResponse.json({
        ok: true,
        videoId,
        videosCompleted: completedCount,
        dailyGoalReached: Boolean(result.daily_goal_reached),
        rewardCredited: Boolean(result.reward_credited),
        campaignAutoPaused: Boolean(result.campaign_auto_paused),
        message: result.daily_goal_reached
          ? "+1.00 AED added to Pending (clears in 48h) + 5 Free Eco-Certificates unlocked + 1 Entry into tonight's 8:00 PM Food Drop."
          : `Verified ${completedCount} / 7 videos today.`
      });
    }

    // Demo / in-memory fallback
    const sb = getSandboxState();
    const cur = sb.watchProgressByUser.get(userId) || {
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

    if (!cur.completedVideoIds.includes(videoId)) {
      cur.completedVideoIds.push(videoId);
    }

    const completedCount = cur.completedVideoIds.length;
    let rewardCredited = false;

    if (completedCount >= 7 && !cur.dailyCredited && sb.dailySlotsUsed < sb.dailySlotsTotal) {
      cur.dailyCredited = true;
      rewardCredited = true;
      const clearAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
      const txId = `watch7_${userId.slice(0, 12)}_${today}`;
      const list = sb.ledgerByUser.get(userId) || [];
      list.unshift({
        id: "led_" + crypto.randomBytes(6).toString("hex"),
        user_id: userId,
        amount_cents: 100,
        currency: "AED",
        source_type: "daily_7_videos",
        status: "pending",
        external_tx_id: txId,
        clear_at: clearAt,
        created_at: new Date().toISOString()
      });
      sb.ledgerByUser.set(userId, list);
      sb.ticketsByUser.set(userId, (sb.ticketsByUser.get(userId) || 0) + 1);
      sb.dailySlotsUsed = Math.min(sb.dailySlotsTotal, sb.dailySlotsUsed + 1);
    }

    sb.watchProgressByUser.set(userId, cur);

    return NextResponse.json({
      ok: true,
      videoId,
      videosCompleted: completedCount,
      dailyGoalReached: completedCount >= 7,
      rewardCredited,
      message:
        completedCount >= 7
          ? "+1.00 AED added to Pending (clears in 48h) + 5 Free Eco-Certificates unlocked + 1 Entry into tonight's 8:00 PM Food Drop."
          : `Verified ${completedCount} / 7 videos today.`
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Completion failed" },
      { status: 500 }
    );
  }
}
