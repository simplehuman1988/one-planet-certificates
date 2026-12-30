import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdmin,
  getSandboxState,
  sha256Hex,
  generateShareSlug,
  generateAdSessionId
} from "@/lib/supabase-admin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = String(body.userId || "").trim();
    const actionType = String(body.actionType || "cleaned_desk").trim();
    const place = String(body.place || "").trim().slice(0, 80);
    const city = String(body.city || "Dubai").trim().slice(0, 48);
    const recipientName = String(body.recipientName || "").trim().slice(0, 60);
    const dedicationNote = String(body.dedicationNote || "").trim().slice(0, 320);
    const theme = String(body.theme || "nordic").trim();
    const photoBase64 = String(body.photoBase64 || "");
    const refSlug = String(body.refSlug || "").trim();

    if (!photoBase64 || photoBase64.length < 32) {
      return NextResponse.json(
        { error: "Please upload a real eco-action photo to verify your deed." },
        { status: 400 }
      );
    }

    // Compute strict server-side SHA-256 hash of raw photo bytes to block reused/duplicate photos
    const base64Data = photoBase64.includes(",") ? photoBase64.split(",")[1] : photoBase64;
    const photoBuffer = Buffer.from(base64Data, "base64");
    const photoSha256 = sha256Hex(photoBuffer);
    const shareSlug = generateShareSlug();
    const adSessionId = generateAdSessionId();

    const admin = getSupabaseAdmin();

    if (admin && userId) {
      // Check active daily B2B ad capacity (e.g. sum of active sponsor daily slots)
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);
      const { count: todayCount } = await admin
        .from("eco_actions")
        .select("id", { count: "exact", head: true })
        .gte("created_at", startOfDay.toISOString())
        .eq("ad_unlocked", true);

      const dailyCapacity = Number(process.env.DAILY_EARNING_SLOTS_CAPACITY || 250);
      const slotsRemaining = Math.max(0, dailyCapacity - (todayCount || 0));

      const { data: inserted, error } = await admin
        .from("eco_actions")
        .insert({
          user_id: userId,
          action_type: actionType,
          place,
          city,
          recipient_name: recipientName,
          dedication_note: dedicationNote,
          theme,
          photo_sha256: photoSha256,
          share_slug: shareSlug,
          ad_unlocked: false,
          ad_session_id: adSessionId
        })
        .select("id, share_slug, ad_session_id, photo_sha256, city")
        .single();

      if (error) {
        if (error.code === "23505" && String(error.message).includes("photo_sha256")) {
          return NextResponse.json(
            {
              error:
                "This photo was already submitted earlier. Please capture a fresh photo of today's eco-action."
            },
            { status: 409 }
          );
        }
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      // If user arrived via a friend's ?ref=share_slug, record pending referral
      if (refSlug) {
        const { data: parentAction } = await admin
          .from("eco_actions")
          .select("id, user_id")
          .eq("share_slug", refSlug)
          .maybeSingle();

        if (parentAction && parentAction.user_id !== userId) {
          await admin.from("referrals").upsert(
            {
              referrer_id: parentAction.user_id,
              referee_id: userId,
              eco_action_id: parentAction.id,
              status: "clicked"
            },
            { onConflict: "referee_id" }
          );
        }
      }

      return NextResponse.json({
        ok: true,
        actionId: inserted.id,
        shareSlug: inserted.share_slug,
        adSessionId: inserted.ad_session_id,
        photoSha256: inserted.photo_sha256,
        slotsRemaining,
        waitlistOnly: slotsRemaining === 0
      });
    }

    // Preview/sandbox fallback when Supabase env vars are not yet configured
    const sb = getSandboxState();
    if (sb.photoHashes.has(photoSha256)) {
      return NextResponse.json(
        {
          error:
            "Duplicate photo detected (SHA-256 match). Please upload a new photo of today's eco-action."
        },
        { status: 409 }
      );
    }

    sb.photoHashes.add(photoSha256);
    const effectiveUser = userId || "preview-user";
    const actionId = "act_" + shareSlug.slice(4);
    sb.actionsBySlug.set(shareSlug, {
      id: actionId,
      user_id: effectiveUser,
      city,
      action_type: actionType,
      ad_unlocked: false,
      ad_session_id: adSessionId
    });
    sb.adSessions.set(adSessionId, {
      user_id: effectiveUser,
      action_id: actionId,
      city,
      consumed: false
    });

    const slotsRemaining = Math.max(0, sb.dailySlotsTotal - sb.dailySlotsUsed);

    return NextResponse.json({
      ok: true,
      mode: "preview",
      actionId,
      shareSlug,
      adSessionId,
      photoSha256,
      slotsRemaining,
      waitlistOnly: slotsRemaining === 0
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create eco-action" },
      { status: 500 }
    );
  }
}
