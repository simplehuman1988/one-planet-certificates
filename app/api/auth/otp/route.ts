import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/**
 * Phone OTP Profile Sync & Anti-Farming Device Hash Registration (/api/auth/otp)
 * After Supabase Phone OTP verification completes (or in preview mode), this server
 * route checks device_hash uniqueness and upserts the verified profile via service role.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = String(body.userId || "").trim();
    const phone = String(body.phone || "").trim();
    const deviceHash = String(body.deviceHash || "").trim();
    const city = String(body.city || "Dubai").trim().slice(0, 48);
    const displayName = String(body.displayName || "").trim().slice(0, 60);

    if (!phone || !/^\+?[0-9\s-]{8,18}$/.test(phone)) {
      return NextResponse.json(
        { error: "Enter a valid phone number with country code (e.g. +971 50 123 4567)." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    if (admin && userId) {
      // Anti-farming check: max 1 verified account per device_hash
      if (deviceHash) {
        const { data: existingDevice } = await admin
          .from("profiles")
          .select("id")
          .eq("device_hash", deviceHash)
          .neq("id", userId)
          .limit(1)
          .maybeSingle();

        if (existingDevice) {
          return NextResponse.json(
            {
              error:
                "This device is already linked to another verified ONE account. Multi-account farming is blocked."
            },
            { status: 403 }
          );
        }
      }

      const { error } = await admin.from("profiles").upsert(
        {
          id: userId,
          display_name: displayName,
          phone_number: phone,
          phone_verified: true,
          device_hash: deviceHash || "unknown",
          city,
          country_code: phone.startsWith("+971") ? "AE" : "AE",
          updated_at: new Date().toISOString()
        },
        { onConflict: "id" }
      );

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({
        ok: true,
        phoneVerified: true,
        userId,
        phone,
        city
      });
    }

    // Preview mode response (when Supabase Phone OTP provider is not yet connected)
    return NextResponse.json({
      ok: true,
      mode: "preview",
      phoneVerified: true,
      userId: userId || "preview_" + phone.replace(/\D/g, "").slice(-8),
      phone,
      city,
      note: "Preview OTP verified locally. Connect Supabase Auth Phone provider for production SMS OTP."
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "OTP sync failed" },
      { status: 500 }
    );
  }
}
