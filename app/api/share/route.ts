import { NextRequest, NextResponse } from "next/server";
import { encodeCertToken, decodeCertToken, normalizeCert } from "@/lib/backend-core.mjs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cert = normalizeCert(body?.cert || body || {});
    const refSlug = String(body?.refSlug || "").trim();
    const token = encodeCertToken(cert);
    const origin = req.nextUrl.origin;
    const url = refSlug
      ? `${origin}/c/${token}?ref=${encodeURIComponent(refSlug)}`
      : `${origin}/c/${token}`;

    return NextResponse.json({
      ok: true,
      token,
      url,
      cert
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Share mint failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("t") || "";
  const cert = decodeCertToken(token);
  if (!cert) {
    return NextResponse.json({ error: "Invalid share token" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, cert });
}
