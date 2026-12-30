import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/**
 * Daily Golden Drop Server Draw (/api/cron/run-golden-drop)
 * Scheduled daily at 8:00 PM UAE time (16:00 UTC) via vercel.json crons.
 * - Protected by CRON_SECRET
 * - Enforces 14-day winner cooldown via profiles.last_voucher_won_at
 * - Selects 1 verified winner per city weighted by Golden Tickets (5x per verified referral)
 * - Reserves a single-use secret code from voucher_vault for a 15-minute claim window
 */
async function runDraw(req: NextRequest) {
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
      message: "Supabase not configured yet. Set NEXT_PUBLIC_SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY."
    });
  }

  const drawDate = new Date().toISOString().slice(0, 10);
  const cooldownCutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const reservedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  // First release any expired 15-minute reservations back to the vault
  await admin
    .from("voucher_vault")
    .update({ status: "available", assigned_user_id: null, reserved_until: null })
    .eq("status", "reserved")
    .lt("reserved_until", new Date().toISOString());

  // Fetch today's eligible entries
  const { data: entries, error } = await admin
    .from("golden_drop_entries")
    .select("id, user_id, city, ticket_weight")
    .eq("draw_date", drawDate)
    .eq("won", false);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!entries || entries.length === 0) {
    return NextResponse.json({ ok: true, drawDate, winners: [], message: "No entries today." });
  }

  // Group entries by city
  const byCity = new Map<string, typeof entries>();
  for (const e of entries) {
    const cityKey = e.city || "Dubai";
    const list = byCity.get(cityKey) || [];
    list.push(e);
    byCity.set(cityKey, list);
  }

  const winners: Array<{ city: string; userId: string; voucherId: string; reservedUntil: string }> = [];

  for (const [city, cityEntries] of byCity.entries()) {
    // Check if an available voucher exists for this city
    const { data: voucher } = await admin
      .from("voucher_vault")
      .select("id, vendor_name")
      .eq("city", city)
      .eq("status", "available")
      .limit(1)
      .maybeSingle();

    if (!voucher) continue;

    // Filter out users who are inside the 14-day cooldown or not phone-verified
    const userIds = Array.from(new Set(cityEntries.map((e) => e.user_id)));
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, phone_verified, last_voucher_won_at")
      .in("id", userIds);

    const eligibleSet = new Set(
      (profiles || [])
        .filter(
          (p) =>
            p.phone_verified &&
            (!p.last_voucher_won_at || p.last_voucher_won_at < cooldownCutoff)
        )
        .map((p) => p.id)
    );

    const pool: typeof cityEntries = [];
    for (const entry of cityEntries) {
      if (!eligibleSet.has(entry.user_id)) continue;
      const weight = Math.max(1, Math.min(25, Number(entry.ticket_weight || 1)));
      for (let i = 0; i < weight; i++) {
        pool.push(entry);
      }
    }

    if (pool.length === 0) continue;

    const picked = pool[crypto.randomInt(0, pool.length)];

    // Reserve single-use code for 15 minutes
    const { error: vErr } = await admin
      .from("voucher_vault")
      .update({
        status: "reserved",
        assigned_user_id: picked.user_id,
        reserved_until: reservedUntil
      })
      .eq("id", voucher.id)
      .eq("status", "available");

    if (vErr) continue;

    await Promise.all([
      admin
        .from("golden_drop_entries")
        .update({ won: true, voucher_id: voucher.id })
        .eq("id", picked.id),
      admin
        .from("profiles")
        .update({ last_voucher_won_at: new Date().toISOString() })
        .eq("id", picked.user_id)
    ]);

    winners.push({
      city,
      userId: picked.user_id,
      voucherId: voucher.id,
      reservedUntil
    });
  }

  return NextResponse.json({ ok: true, drawDate, winners });
}

export async function GET(req: NextRequest) {
  return runDraw(req);
}

export async function POST(req: NextRequest) {
  return runDraw(req);
}
