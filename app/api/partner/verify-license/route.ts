import { NextRequest, NextResponse } from "next/server";
import { getSandboxState } from "@/lib/supabase-admin";
import { PHASE1_B2B_PACKAGES } from "@/lib/phase1-data";

/**
 * GET /api/partner/verify-license -> returns partner license status & ROI campaigns
 * POST /api/partner/verify-license -> submits Trade License verification (sets Pending Admin Review)
 * PUT /api/partner/verify-license -> submits campaign (locked until license is Verified)
 */
export async function GET() {
  const sb = getSandboxState();
  return NextResponse.json({
    ok: true,
    licenses: sb.licenses,
    campaigns: sb.campaigns
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const companyName = String(body.companyName || "").trim().slice(0, 120);
    const licenseNumber = String(body.licenseNumber || "").trim().slice(0, 64);
    const issuingAuthority = String(body.issuingAuthority || "").trim().slice(0, 80);
    const expiryDate = String(body.expiryDate || "").trim();
    const industry = String(body.industry || "Sustainable Products").trim();
    const fileName = String(body.fileName || "trade-license.pdf").trim().slice(0, 120);

    if (!companyName || !licenseNumber || !issuingAuthority || !expiryDate) {
      return NextResponse.json(
        { error: "Please complete Company Name, Trade License Number, Issuing Authority, and Expiry Date." },
        { status: 400 }
      );
    }

    const sb = getSandboxState();
    const entry = {
      id: "lic_" + Date.now(),
      companyName,
      licenseNumber,
      issuingAuthority,
      expiryDate,
      industry,
      fileName,
      status: "pending" as const,
      submittedAt: new Date().toISOString()
    };
    sb.licenses.unshift(entry);

    return NextResponse.json({
      ok: true,
      license: entry,
      message: "Trade License submitted — status is Pending Admin Review. Campaign publishing unlocks upon verification."
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "License submission failed" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const companyName = String(body.companyName || "").trim();
    const packageId = String(body.packageId || "trial_1m_30s").trim();
    const videoTitle = String(body.videoTitle || "").trim();
    const videoUrl = String(body.videoUrl || "").trim();
    const city = String(body.city || "Dubai").trim();
    const ctaType = (body.ctaType || "follow") as "follow" | "offer" | "poll";

    const sb = getSandboxState();
    const verified = sb.licenses.find(
      (l) => l.status === "verified" && (!companyName || l.companyName === companyName)
    );
    if (!verified) {
      return NextResponse.json(
        { error: "Campaign publishing is locked until your Trade License is verified by an ONE admin." },
        { status: 403 }
      );
    }

    const pkg = PHASE1_B2B_PACKAGES.find((p) => p.id === packageId) || PHASE1_B2B_PACKAGES[0];
    const campaign = {
      id: "cmp_" + Date.now(),
      companyName: verified.companyName,
      packageId: pkg.id,
      videoTitle: videoTitle || `${verified.companyName} Eco Feature`,
      videoUrl: videoUrl || "https://one-planet-certificates.vercel.app/watch",
      city,
      ctaType,
      status: "pending" as const,
      deliveredViews: 0,
      guaranteedCap: pkg.guaranteedViews,
      clicks: 0,
      pollVotesA: 0,
      pollVotesB: 0
    };
    sb.campaigns.unshift(campaign);

    return NextResponse.json({
      ok: true,
      campaign,
      message: "Campaign submitted to Video Moderation Queue."
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Campaign submission failed" },
      { status: 500 }
    );
  }
}
