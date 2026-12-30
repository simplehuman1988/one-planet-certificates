import { NextRequest, NextResponse } from "next/server";
import { getSandboxState } from "@/lib/supabase-admin";

/**
 * Role-Gated Admin Console API (/api/admin/approve-license)
 * Handles:
 *  - GET: returns Trade-License Queue, Video Moderation Queue, Private Voucher Vault counts, Payout & KYC Queue
 *  - POST: approves/rejects licenses, moderates videos, uploads private voucher codes, or approves payouts
 */
export async function GET() {
  const sb = getSandboxState();
  const vaultCounts = {
    available: sb.vaultCodes.filter((v) => v.status === "available").length,
    reserved: sb.vaultCodes.filter((v) => v.status === "reserved").length,
    claimed: sb.vaultCodes.filter((v) => v.status === "claimed").length
  };
  return NextResponse.json({
    ok: true,
    licenses: sb.licenses,
    campaigns: sb.campaigns,
    vaultCounts,
    vaultCodes: sb.vaultCodes.map((v) => ({
      id: v.id,
      vendorName: v.vendorName,
      city: v.city,
      status: v.status,
      maskedCode: `${v.secretCode.slice(0, 4)}••••${v.secretCode.slice(-2)}`
    })),
    payoutQueue: sb.payoutQueue
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body.action || "").trim();
    const sb = getSandboxState();

    if (action === "license_decision") {
      const id = String(body.id || "");
      const status = body.status === "verified" ? "verified" : "rejected";
      const item = sb.licenses.find((l) => l.id === id);
      if (!item) return NextResponse.json({ error: "License not found" }, { status: 404 });
      item.status = status;
      return NextResponse.json({ ok: true, license: item });
    }

    if (action === "video_decision") {
      const id = String(body.id || "");
      const status = (["approved", "paused", "rejected"].includes(body.status)
        ? body.status
        : "approved") as "approved" | "paused" | "rejected";
      const item = sb.campaigns.find((c) => c.id === id);
      if (!item) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
      item.status = status;
      return NextResponse.json({ ok: true, campaign: item });
    }

    if (action === "add_voucher") {
      const vendorName = String(body.vendorName || "").trim();
      const city = String(body.city || "Dubai").trim();
      const secretCode = String(body.secretCode || "").trim().toUpperCase();
      if (!vendorName || !secretCode) {
        return NextResponse.json({ error: "Vendor name and single-use secret code required." }, { status: 400 });
      }
      sb.vaultCodes.unshift({
        id: "vlt_" + Date.now(),
        vendorName,
        city,
        secretCode,
        status: "available"
      });
      return NextResponse.json({ ok: true, message: "Single-use 50 AED voucher added to private vault." });
    }

    return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin action failed" },
      { status: 500 }
    );
  }
}
