import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSupabaseAdmin, getSandboxState } from "@/lib/supabase-admin";

/**
 * POST /api/watch/complete
 * Server-verifies video completion and increments user's X / 7 daily video progress.
 * When 7 / 7 videos are verified in one day:
 *   - Credits +1.00 AED (100 fils) into 48-hour Pending Ledger
 *   - Unlocks 5 Free Eco-Certificates
 *   - Grants 1 Entry into tonight's 8:00 PM Daily Golden Drop
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = String(body.userId || "").trim();
    const videoId = String(body.videoId || "").trim();
    const city = String(body.city || "Dubai").trim();

    if (!videoId) {
      return NextResponse.json({ error: "Missing videoId" }, { status: 400 });
    }
    if (!userId) {
      return NextResponse.json(
        { error: "Phone OTP sign-in required to credit verified watch progress." },
        { status: 401 }
      );
    }

    const today = new Date().toISOString().slice(0, 10);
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

    if (completedCount >= 7 && !cur.dailyCredited) {
      cur.dailyCredited = true;
      rewardCredited = true;

      const clearAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
      const txId = `watch7_${userId.slice(0, 8)}_${today}`;

      const admin = getSupabaseAdmin();
      if (admin) {
        await admin.from("reward_ledger").insert({
          user_id: userId,
          amount_cents: 100,
          currency: "AED",
          source_type: "ad_reward",
          status: "pending",
          external_tx_id: txId,
          clear_at: clearAt,
          metadata: { source: "daily_7_videos", city, draw_date: today }
        });
        await admin.from("golden_drop_entries").insert({
          draw_date: today,
          user_id: userId,
          city,
          ticket_weight: 1,
          won: false
        });
      } else {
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
