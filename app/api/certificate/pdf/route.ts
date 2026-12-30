import { NextRequest } from "next/server";
import { buildPdfFromJpegBuffer, buildServerVectorPdf, certFilename, normalizeCert } from "@/lib/backend-core.mjs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cert = normalizeCert(body?.cert || body || {});
    let pdfBuffer: Buffer;

    if (body?.imageDataUrl && typeof body.imageDataUrl === "string" && body.imageDataUrl.includes("base64,")) {
      const b64 = body.imageDataUrl.split("base64,")[1];
      const jpegBuf = Buffer.from(b64, "base64");
      pdfBuffer = buildPdfFromJpegBuffer(jpegBuf, 1600, 1120);
    } else {
      pdfBuffer = buildServerVectorPdf(cert);
    }

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${certFilename(cert, "pdf")}"`,
        "Cache-Control": "no-store"
      }
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "PDF export failed" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
