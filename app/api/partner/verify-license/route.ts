import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, getSandboxState, getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSessionFromRequest } from "@/lib/auth-session";
import { PHASE1_B2B_PACKAGES } from "@/lib/phase1-data";

/**
 * GET  /api/partner/verify-license -> returns partner_verifications & campaigns
 * POST /api/partner/verify-license -> uploads Trade License doc to private 'trade-licenses' bucket & submits verification
 * PUT  /api/partner/verify-license -> submits campaign (locked until Trade License is Verified)
 */
export async function GET() {
  const admin = getSupabaseAdmin();
  if (admin) {
    const [{ data: licenses }, { data: campaigns }] = await Promise.all([
      admin
        .from("partner_verifications")
        .select("id, company_name, license_number, issuing_authority, expiry_date, industry, file_name, storage_object_path, status, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("campaigns")
        .select("id, company_name, package_id, video_title, video_url, city, cta_type, status, delivered_views, guaranteed_views_cap, clicks, poll_votes_a, poll_votes_b")
        .order("created_at", { ascending: false })
        .limit(50)
    ]);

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
      }))
    });
  }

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
    const session = getSessionFromRequest(req);
    const companyName = String(body.companyName || "").trim().slice(0, 120);
    const licenseNumber = String(body.licenseNumber || "").trim().slice(0, 64);
    const issuingAuthority = String(body.issuingAuthority || "").trim().slice(0, 80);
    const expiryDate = String(body.expiryDate || "").trim();
    const industry = String(body.industry || "Sustainable Products").trim().slice(0, 60);
    const fileName = String(body.fileName || "trade-license.pdf").trim().slice(0, 120);
    const fileBase64 = typeof body.fileBase64 === "string" ? body.fileBase64 : "";

    if (!companyName || !licenseNumber || !issuingAuthority || !expiryDate) {
      return NextResponse.json(
        { error: "Please complete Company Name, Trade License Number, Issuing Authority, and Expiry Date." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    if (admin) {
      const ownerUserId =
        session?.userId && !session.isDemo && session.userId !== DEMO_USER_ID
          ? session.userId
          : null;

      let storageObjectPath = "";
      if (fileBase64) {
        const cleanB64 = fileBase64.replace(/^data:[^;]+;base64,/, "");
        const buf = Buffer.from(cleanB64, "base64");
        const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, "_");
        storageObjectPath = `${ownerUserId || "partner"}/${Date.now()}_${safeName}`;
        await admin.storage.from("trade-licenses").upload(storageObjectPath, buf, {
          contentType: fileName.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png",
          upsert: false
        });
      }

      const { data, error } = await admin
        .from("partner_verifications")
        .insert({
          owner_user_id: ownerUserId,
          company_name: companyName,
          license_number: licenseNumber,
          issuing_authority: issuingAuthority,
          expiry_date: expiryDate,
          industry,
          file_name: fileName,
          storage_object_path: storageObjectPath,
          status: "pending"
        })
        .select("id, created_at")
        .single();

      if (error || !data) {
        return NextResponse.json({ error: error?.message || "License submission failed." }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        license: {
          id: data.id,
          companyName,
          licenseNumber,
          issuingAuthority,
          expiryDate,
          industry,
          fileName,
          storagePath: storageObjectPath,
          status: "pending",
          submittedAt: data.created_at
        },
        message: "Trade License uploaded to private vault — status is Pending Admin Review. Campaign publishing unlocks upon verification."
      });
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
    const videoTitle = String(body.videoTitle || "").trim().slice(0, 120);
    const videoUrl = String(body.videoUrl || "").trim().slice(0, 300);
    const city = String(body.city || "Dubai").trim().slice(0, 48);
    const ctaType = (["follow", "offer", "poll"].includes(body.ctaType)
      ? body.ctaType
      : "follow") as "follow" | "offer" | "poll";

    const pkg = PHASE1_B2B_PACKAGES.find((p) => p.id === packageId) || PHASE1_B2B_PACKAGES[0];
    const admin = getSupabaseAdmin();

    if (admin) {
      let query = admin
        .from("partner_verifications")
        .select("id, company_name")
        .eq("status", "verified")
        .limit(1);
      if (companyName) query = query.eq("company_name", companyName);

      const { data: verified } = await query.maybeSingle();
      if (!verified) {
        return NextResponse.json(
          { error: "Campaign publishing is locked until your Trade License is verified by an ONE admin." },
          { status: 403 }
        );
      }

      const { data: inserted, error } = await admin
        .from("campaigns")
        .insert({
          verification_id: verified.id,
          company_name: verified.company_name,
          package_id: pkg.id,
          video_title: videoTitle || `${verified.company_name} Eco Feature`,
          video_url: videoUrl || "https://one-planet-certificates.vercel.app/watch",
          city,
          cta_type: ctaType,
          status: "pending",
          guaranteed_views_cap: pkg.guaranteedViews
        })
        .select("id")
        .single();

      if (error || !inserted) {
        return NextResponse.json({ error: error?.message || "Campaign submission failed." }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        campaign: {
          id: inserted.id,
          companyName: verified.company_name,
          packageId: pkg.id,
          videoTitle: videoTitle || `${verified.company_name} Eco Feature`,
          videoUrl: videoUrl || "https://one-planet-certificates.vercel.app/watch",
          city,
          ctaType,
          status: "pending",
          deliveredViews: 0,
          guaranteedCap: pkg.guaranteedViews,
          clicks: 0,
          pollVotesA: 0,
          pollVotesB: 0
        },
        message: "Campaign submitted to Video Moderation Queue."
      });
    }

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
