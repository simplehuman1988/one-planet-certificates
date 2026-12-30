import { NextRequest, NextResponse } from "next/server";
import { getSandboxState, getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSessionFromRequest } from "@/lib/auth-session";

function isAuthorizedAdmin(req: NextRequest): boolean {
  const session = getSessionFromRequest(req);
  if (session?.role === "admin") return true;
  const adminSecret = process.env.ADMIN_API_SECRET;
  const headerSecret = req.headers.get("x-admin-secret");
  if (adminSecret && headerSecret && headerSecret === adminSecret) return true;
  return false;
}

/**
 * Role-Gated Admin Console API (/api/admin/approve-license)
 *  - GET:  Trade-License Queue (partner_verifications), Video Moderation Queue (campaigns),
 *          Private Voucher Vault (voucher_vault), Payout & KYC Queue (payout_requests)
 *  - POST: approve/reject licenses, moderate videos, upload private voucher codes, approve payouts/KYC
 */
export async function GET(req: NextRequest) {
  const admin = getSupabaseAdmin();
  if (admin) {
    if (!isAuthorizedAdmin(req)) {
      return NextResponse.json({ error: "Admin role required." }, { status: 403 });
    }

    const [{ data: licenses }, { data: campaigns }, { data: vouchers }, { data: payouts }] =
      await Promise.all([
        admin
          .from("partner_verifications")
          .select("id, company_name, license_number, issuing_authority, expiry_date, industry, file_name, storage_object_path, status, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
        admin
          .from("campaigns")
          .select("id, company_name, package_id, video_title, video_url, city, cta_type, status, delivered_views, guaranteed_views_cap, clicks, poll_votes_a, poll_votes_b")
          .order("created_at", { ascending: false })
          .limit(50),
        admin
          .from("voucher_vault")
          .select("id, vendor_name, city, secret_code, status")
          .order("created_at", { ascending: false })
          .limit(100),
        admin
          .from("payout_requests")
          .select("id, user_id, payout_type, gross_cents, fee_cents, net_cents, destination, status, created_at")
          .order("created_at", { ascending: false })
          .limit(50)
      ]);

    const vList = vouchers || [];
    const vaultCounts = {
      available: vList.filter((v) => v.status === "available").length,
      reserved: vList.filter((v) => v.status === "reserved").length,
      claimed: vList.filter((v) => v.status === "claimed").length
    };

    return NextResponse.json({
      ok: true,
      licenses: (licenses || []).map((l) => ({
        id: l.id,
        companyName: l.company_name,
        licenseNumber: l.license_number,
        issuingAuthority: l.issuing_authority,
        expiryDate: l.expiry_date,
        industry: l.industry,
        fileName: l.file_name,
        storagePath: l.storage_object_path,
        status: l.status,
        submittedAt: l.created_at
      })),
      campaigns: (campaigns || []).map((c) => ({
        id: c.id,
        companyName: c.company_name,
        packageId: c.package_id,
        videoTitle: c.video_title,
        videoUrl: c.video_url,
        city: c.city,
        ctaType: c.cta_type,
        status: c.status,
        deliveredViews: c.delivered_views,
        guaranteedCap: c.guaranteed_views_cap,
        clicks: c.clicks,
        pollVotesA: c.poll_votes_a,
        pollVotesB: c.poll_votes_b
      })),
      vaultCounts,
      vaultCodes: vList.map((v) => ({
        id: v.id,
        vendorName: v.vendor_name,
        city: v.city,
        status: v.status,
        maskedCode: `${String(v.secret_code).slice(0, 4)}••••${String(v.secret_code).slice(-2)}`
      })),
      payoutQueue: (payouts || []).map((p) => ({
        id: p.id,
        userId: p.user_id,
        netAed: Math.round(Number(p.net_cents || 0) / 100),
        feeAed: Math.round(Number(p.fee_cents || 0) / 100),
        destination: p.destination,
        status: p.status,
        createdAt: p.created_at
      }))
    });
  }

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
    const admin = getSupabaseAdmin();

    if (admin) {
      if (!isAuthorizedAdmin(req)) {
        return NextResponse.json({ error: "Admin role required." }, { status: 403 });
      }

      if (action === "license_decision") {
        const id = String(body.id || "");
        const status = body.status === "verified" ? "verified" : "rejected";
        const { data, error } = await admin
          .from("partner_verifications")
          .update({ status, reviewed_at: new Date().toISOString() })
          .eq("id", id)
          .select("id, status")
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ ok: true, license: data });
      }

      if (action === "video_decision") {
        const id = String(body.id || "");
        const status = ["approved", "paused", "rejected"].includes(body.status)
          ? body.status
          : "approved";
        const { data, error } = await admin
          .from("campaigns")
          .update({ status, updated_at: new Date().toISOString() })
          .eq("id", id)
          .select("id, status")
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ ok: true, campaign: data });
      }

      if (action === "add_voucher") {
        const vendorName = String(body.vendorName || "").trim();
        const city = String(body.city || "Dubai").trim();
        const secretCode = String(body.secretCode || "").trim().toUpperCase();
        if (!vendorName || !secretCode) {
          return NextResponse.json(
            { error: "Vendor name and single-use secret code required." },
            { status: 400 }
          );
        }
        const { error } = await admin.from("voucher_vault").insert({
          vendor_name: vendorName,
          city,
          secret_code: secretCode,
          status: "available"
        });
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({
          ok: true,
          message: "Single-use 50 AED voucher added to private vault."
        });
      }

      if (action === "approve_kyc") {
        const targetUserId = String(body.userId || "").trim();
        if (!targetUserId) {
          return NextResponse.json({ error: "Missing userId" }, { status: 400 });
        }
        const { error } = await admin
          .from("profiles")
          .update({ kyc_verified: true, updated_at: new Date().toISOString() })
          .eq("id", targetUserId);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ ok: true, message: "User KYC approved." });
      }

      if (action === "payout_decision") {
        const id = String(body.id || "").trim();
        const status = body.status === "approved" ? "approved" : "rejected";
        const { error } = await admin
          .from("payout_requests")
          .update({ status, updated_at: new Date().toISOString() })
          .eq("id", id);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ ok: true, status });
      }

      return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
    }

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
        return NextResponse.json(
          { error: "Vendor name and single-use secret code required." },
          { status: 400 }
        );
      }
      sb.vaultCodes.unshift({
        id: "vlt_" + Date.now(),
        vendorName,
        city,
        secretCode,
        status: "available"
      });
      return NextResponse.json({
        ok: true,
        message: "Single-use 50 AED voucher added to private vault."
      });
    }

    return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin action failed" },
      { status: 500 }
    );
  }
}
