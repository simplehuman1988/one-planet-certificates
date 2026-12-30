import { NextRequest } from "next/server";
import { buildServerPng, certFilename, normalizeCert } from "@/lib/backend-core.mjs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cert = normalizeCert(body?.cert || body || {});
    let pngBuffer: Buffer;

    if (body?.imageDataUrl && typeof body.imageDataUrl === "string" && body.imageDataUrl.includes("base64,")) {
      const b64 = body.imageDataUrl.split("base64,")[1];
      pngBuffer = Buffer.from(b64, "base64");
    } else {
      pngBuffer = buildServerPng(cert);
    }

    return new Response(new Uint8Array(pngBuffer), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="${certFilename(cert, "png")}"`,
        "Cache-Control": "no-store"
      }
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "PNG export failed" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
