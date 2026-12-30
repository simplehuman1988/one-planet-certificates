import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSupabaseAdmin, getSandboxState } from "@/lib/supabase-admin";

const MIN_WITHDRAWAL_FILS = 6000; // 60.00 AED minimum withdrawal gate

/**
 * Cash / Bank / Crypto Withdrawal Endpoint (/api/payouts/request)
 * Strictly enforces:
 *   1. phone_verified === true
 *   2. kyc_verified === true
 *   3. confirmed_balance >= 6000 fils (60.00 AED)
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = String(body.userId || "").trim();
    const payoutMethod = String(body.payoutMethod || "bank_uae").trim();
    const destination = String(body.destination || "").trim();

    if (!userId) {
      return NextResponse.json({ error: "Phone OTP sign-in required before requesting a payout." }, { status: 401 });
    }
    if (!destination) {
      return NextResponse.json({ error: "Please provide your IBAN / payout destination." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();

    if (admin) {
      const { data: profile, error: profErr } = await admin
        .from("profiles")
        .select("phone_verified, kyc_verified")
        .eq("id", userId)
        .single();

      if (profErr || !profile) {
        return NextResponse.json({ error: "Profile not found." }, { status: 404 });
      }
      if (!profile.phone_verified) {
        return NextResponse.json({ error: "Phone OTP verification is required." }, { status: 403 });
      }
      if (!profile.kyc_verified) {
        return NextResponse.json(
          { error: "KYC verification is required before cash withdrawal. Complete quick ID verification first." },
          { status: 403 }
        );
      }

      const { data: rows, error: ledErr } = await admin
        .from("reward_ledger")
        .select("amount_cents, status")
        .eq("user_id", userId)
        .eq("status", "confirmed");

      if (ledErr) {
        return NextResponse.json({ error: ledErr.message }, { status: 500 });
      }

      const confirmedBalance = (rows || []).reduce((sum, r) => sum + Number(r.amount_cents || 0), 0);
      if (confirmedBalance < MIN_WITHDRAWAL_FILS) {
        return NextResponse.json(
          {
            error: `Minimum withdrawal is 60.00 AED. Your confirmed balance is ${(confirmedBalance / 100).toFixed(2)} AED.`,
            confirmedBalance
          },
          { status: 400 }
        );
      }

      const txId = `payout_${userId.slice(0, 8)}_${crypto.randomBytes(6).toString("hex")}`;
      const { error: insertErr } = await admin.from("reward_ledger").insert({
        user_id: userId,
        amount_cents: -confirmedBalance,
        currency: "AED",
        source_type: "payout_request",
        status: "pending",
        external_tx_id: txId,
        clear_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        metadata: { payoutMethod, destinationMasked: destination.slice(-4) }
      });

      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        payoutId: txId,
        amountCents: confirmedBalance,
        message: "Withdrawal queued for settlement."
      });
    }

    // Preview mode enforces the exact same 60 AED + KYC rule
    const sb = getSandboxState();
    const list = sb.ledgerByUser.get(userId) || [];
    const confirmedBalance = list
      .filter((r) => r.status === "confirmed")
      .reduce((sum, r) => sum + r.amount_cents, 0);

    if (confirmedBalance < MIN_WITHDRAWAL_FILS) {
      return NextResponse.json(
        {
          error: `Minimum withdrawal is 60.00 AED (6000 fils). Current confirmed balance: ${(confirmedBalance / 100).toFixed(2)} AED.`,
          confirmedBalance
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "KYC verification is required before cash withdrawal." },
      { status: 403 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payout request failed" },
      { status: 500 }
    );
  }
}
