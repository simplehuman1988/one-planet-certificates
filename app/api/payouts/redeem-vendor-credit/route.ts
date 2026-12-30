import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSupabaseAdmin, getSandboxState } from "@/lib/supabase-admin";
import { VERIFIED_VENDORS } from "@/lib/phase1-data";

const MIN_CREDIT_FILS = 6000; // 60.00 AED (0 AED Fee)

/**
 * POST /api/payouts/redeem-vendor-credit
 * Redeems 60.00 AED confirmed balance with 0 AED Fee at a participating Trade-License Verified vendor
 * and returns a unique single-use 60 AED credit code.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = String(body.userId || "").trim();
    const vendorId = String(body.vendorId || "").trim();

    if (!userId) {
      return NextResponse.json({ error: "Phone OTP sign-in required." }, { status: 401 });
    }

    const vendor = VERIFIED_VENDORS.find((v) => v.id === vendorId && v.acceptsZeroFeeCredit);
    if (!vendor) {
      return NextResponse.json(
        { error: "Please select a participating 0-Fee Trade-License Verified vendor." },
        { status: 400 }
      );
    }

    const creditCode = `ONE60-${vendor.id.slice(4, 8).toUpperCase()}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;

    const admin = getSupabaseAdmin();
    if (admin) {
      const { data: rows } = await admin
        .from("reward_ledger")
        .select("amount_cents")
        .eq("user_id", userId)
        .eq("status", "confirmed");

      const confirmed = (rows || []).reduce((s, r) => s + Number(r.amount_cents || 0), 0);
      if (confirmed < MIN_CREDIT_FILS) {
        return NextResponse.json(
          {
            error: `Requires 60.00 AED confirmed balance. Current confirmed: ${(confirmed / 100).toFixed(2)} AED.`
          },
          { status: 400 }
        );
      }

      const txId = `vcred_${userId.slice(0, 8)}_${crypto.randomBytes(5).toString("hex")}`;
      await admin.from("reward_ledger").insert({
        user_id: userId,
        amount_cents: -MIN_CREDIT_FILS,
        currency: "AED",
        source_type: "micro_redemption",
        status: "confirmed",
        external_tx_id: txId,
        clear_at: new Date().toISOString(),
        metadata: { type: "vendor_credit", vendorId: vendor.id, vendorName: vendor.name, creditCode }
      });

      return NextResponse.json({
        ok: true,
        vendorName: vendor.name,
        amountAed: 60,
        feeAed: 0,
        creditCode
      });
    }

    const sb = getSandboxState();
    const list = sb.ledgerByUser.get(userId) || [];
    const confirmed = list
      .filter((r) => r.status === "confirmed")
      .reduce((s, r) => s + r.amount_cents, 0);

    if (confirmed < MIN_CREDIT_FILS) {
      return NextResponse.json(
        {
          error: `Requires 60.00 AED confirmed balance to unlock 60.00 AED (0 AED Fee) vendor credit. Current confirmed: ${(confirmed / 100).toFixed(2)} AED.`
        },
        { status: 400 }
      );
    }

    list.unshift({
      id: "led_" + crypto.randomBytes(6).toString("hex"),
      user_id: userId,
      amount_cents: -MIN_CREDIT_FILS,
      currency: "AED",
      source_type: "vendor_credit",
      status: "confirmed",
      external_tx_id: creditCode,
      clear_at: new Date().toISOString(),
      created_at: new Date().toISOString()
    });
    sb.ledgerByUser.set(userId, list);

    return NextResponse.json({
      ok: true,
      vendorName: vendor.name,
      amountAed: 60,
      feeAed: 0,
      creditCode
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Vendor credit redemption failed" },
      { status: 500 }
    );
  }
}
