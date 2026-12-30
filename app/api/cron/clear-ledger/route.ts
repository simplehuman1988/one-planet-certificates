import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/**
 * Hourly Ledger Clearing Cron (/api/cron/clear-ledger)
 * Moves 48-hour Pending reward_ledger entries whose `clear_at <= now()` into Confirmed.
 */
async function clearLedger(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET || "";
  const authHeader = req.headers.get("authorization") || "";
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized cron invocation" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({
      ok: true,
      mode: "preview",
      clearedCount: 0
    });
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await admin
    .from("reward_ledger")
    .update({ status: "confirmed" })
    .eq("status", "pending")
    .lte("clear_at", nowIso)
    .select("id");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    clearedCount: data?.length || 0,
    clearedAt: nowIso
  });
}

export async function GET(req: NextRequest) {
  return clearLedger(req);
}

export async function POST(req: NextRequest) {
  return clearLedger(req);
}
