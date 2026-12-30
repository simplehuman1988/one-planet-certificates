import { NextRequest, NextResponse } from "next/server";
import {
  DEMO_USER_ID,
  getSandboxState,
  getSupabaseAdmin,
  seedDemoAccountData
} from "@/lib/supabase-admin";
import { getSessionFromRequest } from "@/lib/auth-session";
import { RECENT_UAE_WINNERS } from "@/lib/localization";

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    const userId = String(session?.userId || req.nextUrl.searchParams.get("userId") || "").trim();
    const city = String(session?.city || req.nextUrl.searchParams.get("city") || "Dubai").trim();

    const admin = getSupabaseAdmin();

    if (admin && userId && !session?.isDemo && userId !== DEMO_USER_ID) {
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);
      const dailyCapacity = Number(process.env.DAILY_EARNING_SLOTS_CAPACITY || 250);

      const [
        { data: ledgerRows },
        { data: profile },
        { data: referrals },
        { data: tickets },
        { data: activeVoucher },
        { count: todayUnlocked }
      ] = await Promise.all([
        admin
          .from("reward_ledger")
          .select("id, amount_cents, currency, source_type, status, external_tx_id, clear_at, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(50),
        admin
          .from("profiles")
          .select("phone_verified, kyc_verified, city, country_code, last_voucher_won_at, waitlist_priority")
          .eq("id", userId)
          .maybeSingle(),
        admin
          .from("referrals")
          .select("id, status, created_at, qualified_at")
          .eq("referrer_id", userId)
          .order("created_at", { ascending: false })
          .limit(20),
        admin
          .from("golden_drop_entries")
          .select("id, ticket_weight, draw_date, won")
          .eq("user_id", userId)
          .eq("draw_date", new Date().toISOString().slice(0, 10)),
        admin
          .from("voucher_vault")
          .select("id, vendor_name, city, discount_label, status, reserved_until")
          .eq("assigned_user_id", userId)
          .in("status", ["reserved", "claimed"])
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        admin
          .from("eco_actions")
          .select("id", { count: "exact", head: true })
          .gte("created_at", startOfDay.toISOString())
          .eq("ad_unlocked", true)
      ]);

      const rows = ledgerRows || [];
      const confirmedCents = rows
        .filter((r) => r.status === "confirmed")
        .reduce((s, r) => s + Number(r.amount_cents || 0), 0);
      const pendingCents = rows
        .filter((r) => r.status === "pending" && Number(r.amount_cents) > 0)
        .reduce((s, r) => s + Number(r.amount_cents || 0), 0);

      const goldenTickets = (tickets || []).reduce(
        (s, t) => s + Number(t.ticket_weight || 1),
        0
      );

      const slotsUsed = todayUnlocked || 0;
      const slotsRemaining = Math.max(0, dailyCapacity - slotsUsed);

      return NextResponse.json({
        ok: true,
        confirmedCents,
        pendingCents,
        minWithdrawalCents: 6000,
        ledger: rows,
        profile: profile || { phone_verified: false, kyc_verified: false, city, country_code: "AE" },
        referrals: referrals || [],
        goldenTickets,
        activeVoucher: activeVoucher || null,
        dailySlots: {
          total: dailyCapacity,
          used: slotsUsed,
          remaining: slotsRemaining
        },
        recentWinners: RECENT_UAE_WINNERS
      });
    }

    // Server wallet state
    const sb = getSandboxState();
    if (userId === DEMO_USER_ID) {
      seedDemoAccountData();
    }
    const effectiveUser = userId || "";
    const rows = effectiveUser ? sb.ledgerByUser.get(effectiveUser) || [] : [];
    const confirmedCents = rows
      .filter((r) => r.status === "confirmed")
      .reduce((s, r) => s + r.amount_cents, 0);
    const pendingCents = rows
      .filter((r) => r.status === "pending" && r.amount_cents > 0)
      .reduce((s, r) => s + r.amount_cents, 0);
    const today = new Date().toISOString().slice(0, 10);
    const watchRec = effectiveUser ? sb.watchProgressByUser.get(effectiveUser) : undefined;
    const videosToday = watchRec && watchRec.date === today ? watchRec.completedVideoIds.length : 0;

    return NextResponse.json({
      ok: true,
      confirmedCents,
      pendingCents,
      minWithdrawalCents: 6000,
      videosToday,
      ledger: rows,
      profile: {
        phone_verified: Boolean(effectiveUser),
        kyc_verified: false,
        role: session?.role === "admin" ? "admin" : "user",
        city,
        country_code: "AE",
        waitlist_priority: false
      },
      referrals: effectiveUser ? sb.referralsByUser.get(effectiveUser) || [] : [],
      goldenTickets: effectiveUser ? sb.ticketsByUser.get(effectiveUser) || 0 : 0,
      activeVoucher: null,
      dailySlots: {
        total: sb.dailySlotsTotal,
        used: sb.dailySlotsUsed,
        remaining: Math.max(0, sb.dailySlotsTotal - sb.dailySlotsUsed)
      },
      recentWinners: RECENT_UAE_WINNERS
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load wallet" },
      { status: 500 }
    );
  }
}
