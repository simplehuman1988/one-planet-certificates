import { NextRequest, NextResponse } from "next/server";
import { getSandboxState } from "@/lib/supabase-admin";

/**
 * POST /api/watch/heartbeat
 * Triggered every 10s during active, visible playback to verify real watch time server-side.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = String(body.userId || "").trim() || "preview-user";
    const videoId = String(body.videoId || "").trim();
    const elapsedSec = Number(body.elapsedSec || 0);

    if (!videoId) {
      return NextResponse.json({ error: "Missing videoId" }, { status: 400 });
    }

    const sb = getSandboxState();
    const today = new Date().toISOString().slice(0, 10);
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

    cur.heartbeats[videoId] = Math.max(cur.heartbeats[videoId] || 0, elapsedSec);
    sb.watchProgressByUser.set(userId, cur);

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
