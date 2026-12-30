import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/**
 * Winner-only single-use voucher reveal (/api/golden-drop/claim)
 * Reveals `secret_code` ONLY to the server-selected winner inside their 15-minute claim window.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = String(body.userId || "").trim();
    const voucherId = String(body.voucherId || "").trim();

    if (!userId || !voucherId) {
      return NextResponse.json({ error: "Missing userId or voucherId" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "Connect Supabase voucher_vault to reveal live winner codes." },
        { status: 503 }
      );
    }

    const nowIso = new Date().toISOString();
    const { data: voucher, error } = await admin
      .from("voucher_vault")
      .select("id, vendor_name, city, discount_label, secret_code, status, assigned_user_id, reserved_until")
      .eq("id", voucherId)
      .eq("assigned_user_id", userId)
      .single();

    if (error || !voucher) {
      return NextResponse.json({ error: "No reserved voucher found for your account." }, { status: 404 });
    }

    if (voucher.status === "reserved" && voucher.reserved_until && voucher.reserved_until < nowIso) {
      await admin
        .from("voucher_vault")
        .update({ status: "expired" })
        .eq("id", voucher.id);
      return NextResponse.json(
        { error: "Your 15-minute claim window expired. The voucher has been returned." },
        { status: 410 }
      );
    }

    if (voucher.status === "reserved") {
      await admin
        .from("voucher_vault")
        .update({ status: "claimed", claimed_at: nowIso })
        .eq("id", voucher.id)
        .eq("assigned_user_id", userId);
    }

    return NextResponse.json({
      ok: true,
      vendorName: voucher.vendor_name,
      city: voucher.city,
      discountLabel: voucher.discount_label,
      secretCode: voucher.secret_code
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Claim failed" },
      { status: 500 }
    );
  }
}
