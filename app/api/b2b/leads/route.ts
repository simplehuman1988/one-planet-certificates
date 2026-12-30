import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, getSandboxState } from "@/lib/supabase-admin";
import { B2B_PACKAGES } from "@/lib/localization";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const companyName = String(body.companyName || "").trim().slice(0, 120);
    const contactInfo = String(body.contactInfo || "").trim().slice(0, 120);
    const packageId = String(body.packageId || "trial_1m_30s").trim();
    const city = String(body.city || "Dubai").trim().slice(0, 60);
    const notes = String(body.notes || "").trim().slice(0, 400);

    if (!companyName || !contactInfo) {
      return NextResponse.json(
        { error: "Please enter your company name and email or phone contact." },
        { status: 400 }
      );
    }

    const pkg = B2B_PACKAGES.find((p) => p.id === packageId) || B2B_PACKAGES[0];
    const admin = getSupabaseAdmin();

    if (admin) {
      const { data, error } = await admin
        .from("b2b_leads")
        .insert({
          company_name: companyName,
          contact_info: contactInfo,
          package_id: pkg.id,
          package_price_aed: pkg.priceAed,
          guaranteed_views: pkg.guaranteedViews,
          city,
          notes
        })
        .select("id, created_at")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        leadId: data.id,
        packageName: pkg.name,
        message: "Sponsor inquiry received! Our UAE partnerships team will reach out within 24 hours."
      });
    }

    const sb = getSandboxState();
    const lead = {
      id: "lead_" + Date.now(),
      company_name: companyName,
      contact_info: contactInfo,
      package_id: pkg.id,
      package_price_aed: pkg.priceAed,
      guaranteed_views: pkg.guaranteedViews,
      city,
      notes,
      created_at: new Date().toISOString()
    };
    sb.b2bLeads.push(lead);

    return NextResponse.json({
      ok: true,
      mode: "preview",
      leadId: lead.id,
      packageName: pkg.name,
      message: "Sponsor inquiry saved! Our UAE partnerships team will reach out within 24 hours."
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save B2B inquiry" },
      { status: 500 }
    );
  }
}
