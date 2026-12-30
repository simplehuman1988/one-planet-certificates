import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, getSandboxState } from "@/lib/supabase-admin";

/**
 * Server-Verified Gift Referral Endpoint (/api/share/verify-gift)
 *
 * SECURITY RULE: Never credit a Golden Ticket on share button click!
 * A Golden Ticket (5x draw entry) is ONLY credited when the server confirms:
 *   1. A real friend (different user_id, different device_hash) opened ?ref=share_slug
 *   2. The friend verified their phone via Phone OTP (`profiles.phone_verified = true`)
 *   3. The friend completed at least 1 eco-action (`eco_actions` count >= 1)
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const shareSlug = String(body.shareSlug || "").trim();
    const refereeUserId = String(body.refereeUserId || "").trim();
    const event = String(body.event || "verify_referee").trim(); // "click" | "verify_referee"

    if (!shareSlug) {
      return NextResponse.json({ error: "Missing shareSlug" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();

    if (admin) {
      const { data: parentAction } = await admin
        .from("eco_actions")
        .select("id, user_id, city")
        .eq("share_slug", shareSlug)
        .maybeSingle();

      if (!parentAction) {
        return NextResponse.json({ error: "Invalid gift link" }, { status: 404 });
      }

      if (event === "click") {
        // Click telemetry only — grants ZERO tickets
        return NextResponse.json({
          ok: true,
          stage: "clicked",
          goldenTicketGranted: false,
          message: "Gift link opened. Friend must verify Phone OTP + complete 1 eco-action to unlock Golden Ticket."
        });
      }

      if (!refereeUserId || refereeUserId === parentAction.user_id) {
        return NextResponse.json(
          { error: "Self-referrals are not eligible for Golden Tickets." },
          { status: 403 }
        );
      }

      // Verify both profiles & anti-farming device_hash check
      const [{ data: referrer }, { data: referee }] = await Promise.all([
        admin.from("profiles").select("id, device_hash, city").eq("id", parentAction.user_id).single(),
        admin.from("profiles").select("id, phone_verified, device_hash").eq("id", refereeUserId).single()
      ]);

      if (!referee?.phone_verified) {
        return NextResponse.json(
          { error: "Friend has not completed Phone OTP verification yet.", stage: "clicked" },
          { status: 400 }
        );
      }

      if (referrer?.device_hash && referee.device_hash && referrer.device_hash === referee.device_hash) {
        return NextResponse.json(
          { error: "Same-device referral blocked by anti-farming protection." },
          { status: 403 }
        );
      }

      // Confirm referee completed at least 1 eco-action
      const { count: refereeActions } = await admin
        .from("eco_actions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", refereeUserId);

      if (!refereeActions || refereeActions < 1) {
        return NextResponse.json(
          { error: "Friend verified Phone OTP but has not completed 1 eco-action yet.", stage: "otp_verified" },
          { status: 400 }
        );
      }

      // Mark referral qualified and insert unique Golden Ticket entry (5x weight)
      const { data: referral, error: refErr } = await admin
        .from("referrals")
        .upsert(
          {
            referrer_id: parentAction.user_id,
            referee_id: refereeUserId,
            eco_action_id: parentAction.id,
            status: "qualified",
            qualified_at: new Date().toISOString()
          },
          { onConflict: "referee_id" }
        )
        .select("id")
        .single();

      if (refErr || !referral) {
        return NextResponse.json({ error: refErr?.message || "Referral error" }, { status: 400 });
      }

      const drawDate = new Date().toISOString().slice(0, 10);
      const { error: ticketErr } = await admin.from("golden_drop_entries").insert({
        draw_date: drawDate,
        user_id: parentAction.user_id,
        city: parentAction.city || referrer?.city || "Dubai",
        referral_id: referral.id,
        ticket_weight: 5,
        won: false
      });

      if (ticketErr && ticketErr.code !== "23505") {
        return NextResponse.json({ error: ticketErr.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        stage: "qualified",
        goldenTicketGranted: true,
        ticketWeight: 5
      });
    }

    // Preview mode: click only logs "clicked" — NEVER grants a Golden Ticket on click
    const sb = getSandboxState();
    const action = sb.actionsBySlug.get(shareSlug);
    if (event === "click") {
      if (action) {
        const list = sb.referralsByUser.get(action.user_id) || [];
        list.unshift({
          id: "ref_" + Date.now(),
          status: "clicked",
          friend_label: "Friend opened gift link",
          created_at: new Date().toISOString()
        });
        sb.referralsByUser.set(action.user_id, list.slice(0, 10));
      }
      return NextResponse.json({
        ok: true,
        mode: "preview",
        stage: "clicked",
        goldenTicketGranted: false
      });
    }

    return NextResponse.json({
      ok: true,
      mode: "preview",
      stage: "otp_verified",
      goldenTicketGranted: false,
      message: "Connect Supabase Phone OTP to verify live referee signups."
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to verify gift referral" },
      { status: 500 }
    );
  }
}
