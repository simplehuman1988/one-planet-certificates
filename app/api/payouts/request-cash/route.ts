import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSupabaseAdmin, getSandboxState } from "@/lib/supabase-admin";

const MIN_WITHDRAWAL_FILS = 6000; // 60.00 AED
const ECO_TRANSFER_FEE_FILS = 500; // 5.00 AED Eco & Transfer Charge -> 55.00 AED Net

/**
 * POST /api/payouts/request-cash
 * Enforces 60.00 AED confirmed balance + KYC verification.
 * Itemizes: 60.00 AED Balance - 5.00 AED Eco & Transfer Charge = 55.00 AED Net.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = String(body.userId || "").trim();
    const destination = String(body.destination || "").trim();

    if (!userId) {
      return NextResponse.json({ error: "Phone OTP sign-in required." }, { status: 401 });
    }
    if (!destination) {
      return NextResponse.json({ error: "Please enter your UAE IBAN or payout destination." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (admin) {
      const { data: profile } = await admin
        .from("profiles")
        .select("phone_verified, kyc_verified")
        .eq("id", userId)
        .single();

      if (!profile?.phone_verified) {
        return NextResponse.json({ error: "Phone OTP verification required." }, { status: 403 });
      }
      if (!profile?.kyc_verified) {
        return NextResponse.json(
          { error: "KYC verification is required before 55.00 AED cash withdrawal." },
          { status: 403 }
        );
      }

      const { data: rows } = await admin
        .from("reward_ledger")
        .select("amount_cents")
        .eq("user_id", userId)
        .eq("status", "confirmed");

      const confirmed = (rows || []).reduce((s, r) => s + Number(r.amount_cents || 0), 0);
      if (confirmed < MIN_WITHDRAWAL_FILS) {
        return NextResponse.json(
          {
            error: `Requires 60.00 AED confirmed balance. Current confirmed: ${(confirmed / 100).toFixed(2)} AED.`
          },
          { status: 400 }
        );
      }

      const baseTx = `cash_${userId.slice(0, 8)}_${crypto.randomBytes(5).toString("hex")}`;
      const clearAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

      await admin.from("reward_ledger").insert([
        {
          user_id: userId,
          amount_cents: -(MIN_WITHDRAWAL_FILS - ECO_TRANSFER_FEE_FILS),
          currency: "AED",
          source_type: "payout_request",
          status: "pending",
          external_tx_id: `${baseTx}_net`,
          clear_at: clearAt,
          metadata: { type: "cash_payout", netAed: 55, destinationMasked: destination.slice(-4) }
        },
        {
          user_id: userId,
          amount_cents: -ECO_TRANSFER_FEE_FILS,
          currency: "AED",
          source_type: "payout_request",
          status: "confirmed",
          external_tx_id: `${baseTx}_fee`,
          clear_at: new Date().toISOString(),
          metadata: { type: "eco_charge", feeAed: 5 }
        }
      ]);

      return NextResponse.json({
        ok: true,
        netAed: 55,
        feeAed: 5,
        message: "55.00 AED net cash payout queued (5.00 AED Eco & Transfer Fee applied)."
      });
    }

    const sb = getSandboxState();
    const list = sb.ledgerByUser.get(userId) || [];
    const confirmed = list
      .filter((r) => r.status === "confirmed")
      .reduce((s, r) => s + r.amount_cents, 0);

    if (confirmed < MIN_WITHDRAWAL_FILS) {
      return NextResponse.json(
        {
          error: `Requires 60.00 AED confirmed balance (55.00 AED Net after 5.00 AED Eco & Transfer Fee). Current confirmed: ${(confirmed / 100).toFixed(2)} AED.`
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
      { error: err instanceof Error ? err.message : "Cash payout failed" },
      { status: 500 }
    );
  }
}
