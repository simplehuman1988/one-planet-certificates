import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { DEMO_USER_ID, getSandboxState, getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSessionFromRequest } from "@/lib/auth-session";
import { VERIFIED_VENDORS } from "@/lib/phase1-data";

const MIN_CREDIT_FILS = 6000; // 60.00 AED (0 AED Fee)

/**
 * POST /api/payouts/redeem-vendor-credit
 * Calls atomic PostgreSQL RPC public.redeem_vendor_credit():
 *   - Locks profile (FOR UPDATE)
 *   - Enforces confirmed balance >= 6000 fils (60.00 AED)
 *   - Atomically inserts -6000 (vendor_credit, 0 AED fee) & issues unique single-use code
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    const userId = String(session?.userId || body.userId || "").trim();
    const vendorId = String(body.vendorId || "").trim();

    if (!userId) {
      return NextResponse.json({ error: "Sign in required to redeem vendor credit." }, { status: 401 });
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
    if (admin && !session?.isDemo && userId !== DEMO_USER_ID) {
      const { data: rpcRes, error: rpcErr } = await admin.rpc("redeem_vendor_credit", {
        p_user_id: userId,
        p_vendor_id: vendor.id,
        p_vendor_name: vendor.name,
        p_credit_code: creditCode
      });

      if (rpcErr) {
        return NextResponse.json({ error: rpcErr.message }, { status: 500 });
      }

      const result = rpcRes as {
        ok: boolean;
        status?: number;
        error?: string;
        payout_request_id?: string;
        vendorName?: string;
        amountAed?: number;
        feeAed?: number;
        creditCode?: string;
      };

      if (!result?.ok) {
        return NextResponse.json(
          { error: result?.error || "Vendor credit redemption blocked." },
          { status: result?.status || 400 }
        );
      }

      return NextResponse.json({
        ok: true,
        payoutRequestId: result.payout_request_id,
        vendorName: result.vendorName || vendor.name,
        amountAed: result.amountAed ?? 60,
        feeAed: result.feeAed ?? 0,
        creditCode: result.creditCode || creditCode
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
