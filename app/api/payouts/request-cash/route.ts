import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, getSandboxState, getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSessionFromRequest } from "@/lib/auth-session";

const MIN_WITHDRAWAL_FILS = 6000; // 60.00 AED

/**
 * POST /api/payouts/request-cash
 * Calls atomic PostgreSQL RPC public.request_cash_payout():
 *   - Locks profile (FOR UPDATE)
 *   - Enforces confirmed balance >= 6000 fils (60.00 AED) + kyc_verified = true
 *   - Atomically inserts -5500 (cash_payout) and -500 (eco_charge)
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    const userId = String(session?.userId || body.userId || "").trim();
    const destination = String(body.destination || "").trim().slice(0, 120);

    if (!userId) {
      return NextResponse.json({ error: "Sign in required to request a cash payout." }, { status: 401 });
    }
    if (!destination) {
      return NextResponse.json({ error: "Please enter your UAE IBAN or payout destination." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (admin && !session?.isDemo && userId !== DEMO_USER_ID) {
      const { data: rpcRes, error: rpcErr } = await admin.rpc("request_cash_payout", {
        p_user_id: userId,
        p_destination: destination
      });

      if (rpcErr) {
        return NextResponse.json({ error: rpcErr.message }, { status: 500 });
      }

      const result = rpcRes as {
        ok: boolean;
        status?: number;
        error?: string;
        payout_request_id?: string;
        netAed?: number;
        feeAed?: number;
        message?: string;
      };

      if (!result?.ok) {
        return NextResponse.json(
          { error: result?.error || "Cash payout blocked." },
          { status: result?.status || 400 }
        );
      }

      return NextResponse.json({
        ok: true,
        payoutRequestId: result.payout_request_id,
        netAed: result.netAed ?? 55,
        feeAed: result.feeAed ?? 5,
        message: result.message || "55.00 AED net cash payout queued (5.00 AED Eco & Transfer Fee applied)."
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
