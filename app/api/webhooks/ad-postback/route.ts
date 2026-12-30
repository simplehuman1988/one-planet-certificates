import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import {
  getSupabaseAdmin,
  getSandboxState,
  verifyHmacSignature
} from "@/lib/supabase-admin";
import { getLocaleConfig } from "@/lib/localization";

/**
 * S2S Ad Completion Postback Endpoint (/api/webhooks/ad-postback)
 *
 * SECURITY RULE: Never trust client-side reward credit calls!
 * In production (when AD_WEBHOOK_SECRET is configured), this endpoint requires a valid
 * HMAC-SHA256 `x-one-signature` header sent directly by the ad network's S2S postback server.
 * Upon verification, it:
 *   1. Unlocks `eco_actions.ad_unlocked = true` (instant 5 free PDF/PNG certificates).
 *   2. Inserts an immutable `pending` row in `reward_ledger` (+100 fils / 1.00 AED)
 *      with `clear_at = now() + 48 hours` and unique `external_tx_id`.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-one-signature");
    const secret = process.env.AD_WEBHOOK_SECRET || "";

    const body = JSON.parse(rawBody || "{}");
    const adSessionId = String(body.adSessionId || body.session_id || "").trim();
    const externalTxId = String(body.externalTxId || body.transaction_id || "").trim();
    const countryCode = String(body.countryCode || "AE").toUpperCase();

    if (!adSessionId) {
      return NextResponse.json({ error: "Missing adSessionId" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();

    // Production S2S verification gate
    if (admin) {
      if (!secret) {
        return NextResponse.json(
          { error: "Server misconfiguration: AD_WEBHOOK_SECRET is not set." },
          { status: 500 }
        );
      }
      const isValidSig = verifyHmacSignature(rawBody, signature, secret);
      if (!isValidSig) {
        return NextResponse.json(
          { error: "Unauthorized S2S postback signature. Client-side credits are rejected." },
          { status: 401 }
        );
      }

      // Look up eco_action by ad_session_id
      const { data: action, error: findErr } = await admin
        .from("eco_actions")
        .select("id, user_id, city, ad_unlocked")
        .eq("ad_session_id", adSessionId)
        .single();

      if (findErr || !action) {
        return NextResponse.json({ error: "Invalid ad session" }, { status: 404 });
      }

      // Check user is phone-verified before crediting cash
      const { data: profile } = await admin
        .from("profiles")
        .select("phone_verified, country_code")
        .eq("id", action.user_id)
        .single();

      // Always unlock certificates upon verified ad completion
      await admin
        .from("eco_actions")
        .update({ ad_unlocked: true })
        .eq("id", action.id);

      if (!profile?.phone_verified) {
        return NextResponse.json({
          ok: true,
          adUnlocked: true,
          credited: false,
          reason: "Certificates unlocked. Verify Phone OTP to earn daily cash rewards."
        });
      }

      const locale = getLocaleConfig(profile.country_code || countryCode);
      const txId = externalTxId || `s2s_${adSessionId}`;
      const clearAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

      const { error: ledgerErr } = await admin.from("reward_ledger").insert({
        user_id: action.user_id,
        amount_cents: locale.dailyRewardCents,
        currency: locale.currency,
        source_type: "ad_reward",
        status: "pending",
        external_tx_id: txId,
        clear_at: clearAt,
        metadata: {
          eco_action_id: action.id,
          ad_session_id: adSessionId,
          city: action.city
        }
      });

      if (ledgerErr && ledgerErr.code !== "23505") {
        return NextResponse.json({ error: ledgerErr.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        adUnlocked: true,
        credited: true,
        status: "pending",
        amountCents: locale.dailyRewardCents,
        currency: locale.currency,
        clearAt
      });
    }

    // Preview/sandbox mode when Supabase is not yet configured:
    // Still validates that the adSessionId was server-issued by /api/actions/create and unused.
    const sb = getSandboxState();
    const session = sb.adSessions.get(adSessionId);
    if (!session) {
      return NextResponse.json(
        { error: "Unknown ad session. Start from Step 1 to issue a verified server session." },
        { status: 404 }
      );
    }
    if (session.consumed) {
      return NextResponse.json({
        ok: true,
        mode: "preview",
        adUnlocked: true,
        alreadyCredited: true
      });
    }

    session.consumed = true;
    sb.dailySlotsUsed = Math.min(sb.dailySlotsTotal, sb.dailySlotsUsed + 1);

    const locale = getLocaleConfig(countryCode);
    const clearAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const list = sb.ledgerByUser.get(session.user_id) || [];
    list.unshift({
      id: "led_" + crypto.randomBytes(6).toString("hex"),
      user_id: session.user_id,
      amount_cents: locale.dailyRewardCents,
      currency: locale.currency,
      source_type: "ad_reward",
      status: "pending",
      external_tx_id: externalTxId || `s2s_${adSessionId}`,
      clear_at: clearAt,
      created_at: new Date().toISOString()
    });
    sb.ledgerByUser.set(session.user_id, list);

    return NextResponse.json({
      ok: true,
      mode: "preview",
      adUnlocked: true,
      credited: true,
      status: "pending",
      amountCents: locale.dailyRewardCents,
      currency: locale.currency,
      clearAt
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Postback processing failed" },
      { status: 500 }
    );
  }
}
