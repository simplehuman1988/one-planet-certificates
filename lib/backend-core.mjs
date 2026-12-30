/* ==========================================================================
   ONE — Zero-Dependency Backend Engine (Node.js)
   Powers both Vercel Serverless Functions (api/*.mjs) and local server.js:
   - Real server-side PDF 1.4 export (canvas JPEG wrapper + pure vector PDF)
   - Real server-side PNG export (canvas PNG passthrough + pure zlib PNG)
   - Backend Share & Pay-It-Forward links (/api/share & /c/<token> with OG)
   ========================================================================== */
import zlib from "node:zlib";

export const CERT_THEMES = {
  nordic: {
    id: "nordic",
    label: "Nordic Sky",
    bgHex: "#ffffff",
    outerHex: "#049bff",
    accentHex: "#0084d1",
    mintHex: "#00bb7f",
    inkHex: "#08182c",
    mutedHex: "#535d6c",
    hairlineHex: "#dff2fe",
    skyTop: [223, 242, 254],
    skyBottom: [238, 251, 244],
    paperRgb: [255, 255, 255],
    outerRgb: [4, 155, 255],
    accentRgb: [0, 132, 209],
    mintRgb: [0, 187, 127],
    inkRgb: [8, 24, 44],
    mutedRgb: [83, 93, 108]
  },
  terracotta: {
    id: "terracotta",
    label: "Warm Terracotta",
    bgHex: "#fffaf6",
    outerHex: "#ef713f",
    accentHex: "#c85224",
    mintHex: "#f99c00",
    inkHex: "#241610",
    mutedHex: "#7c4732",
    hairlineHex: "#fbd8c2",
    skyTop: [255, 232, 214],
    skyBottom: [255, 248, 238],
    paperRgb: [255, 250, 246],
    outerRgb: [239, 113, 63],
    accentRgb: [200, 82, 36],
    mintRgb: [249, 156, 0],
    inkRgb: [36, 22, 16],
    mutedRgb: [124, 71, 50]
  },
  midnight: {
    id: "midnight",
    label: "Midnight Botanical",
    bgHex: "#090b0c",
    outerHex: "#00bb7f",
    accentHex: "#00e096",
    mintHex: "#049bff",
    inkHex: "#ffffff",
    mutedHex: "#9ad6ff",
    hairlineHex: "#1f2930",
    skyTop: [12, 28, 36],
    skyBottom: [16, 48, 42],
    paperRgb: [9, 11, 12],
    outerRgb: [0, 187, 127],
    accentRgb: [0, 224, 150],
    mintRgb: [4, 155, 255],
    inkRgb: [255, 255, 255],
    mutedRgb: [154, 214, 255]
  }
};

const LEGACY_THEME_MAP = {
  standard: "nordic",
  marigold: "terracotta",
  rangoli: "midnight"
};

export function resolveThemeId(id) {
  if (CERT_THEMES[id]) return id;
  if (LEGACY_THEME_MAP[id]) return LEGACY_THEME_MAP[id];
  return "nordic";
}

export function getTheme(id) {
  return CERT_THEMES[resolveThemeId(id)] || CERT_THEMES.nordic;
}

export function generateCertId() {
  const year = new Date().getFullYear();
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `ONE-${year}-${code}`;
}

export function slugify(text) {
  return (
    String(text || "friend")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "friend"
  );
}

export function certFilename(cert, ext) {
  const slug = slugify(cert?.recipient);
  const safeId = String(cert?.id || "ONE-CERT").replace(/[^A-Za-z0-9_-]/g, "");
  return `ONE-certificate-${slug}-${safeId}.${ext}`;
}

export function formatDate(isoString) {
  const date = isoString ? new Date(isoString) : new Date();
  const valid = Number.isNaN(date.getTime()) ? new Date() : date;
  try {
    return valid.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric"
    });
  } catch {
    return valid.toISOString().slice(0, 10);
  }
}

export function buildActionHeadline(action, place, actionLabel) {
  const cleanPlace = String(place || "").trim();
  const hasCustomPlace = cleanPlace && cleanPlace !== "ONE Global Community Grove";
  switch (action) {
    case "cleaned_desk":
      return hasCustomPlace ? `I cleaned ${cleanPlace} for you` : "I cleaned my desk for you";
    case "cleaned_friend_desk":
      return hasCustomPlace ? `I cleaned my friend's desk at ${cleanPlace} for you` : "I cleaned my friend's desk for you";
    case "cleaned_area":
      return hasCustomPlace ? `I cleaned ${cleanPlace} for you` : "I cleaned a local area for you";
    case "cleaned_park":
      return hasCustomPlace ? `I cleaned ${cleanPlace} for you` : "I cleaned a local park for you";
    case "picked_litter":
      return hasCustomPlace ? `I picked up litter at ${cleanPlace} for you` : "I picked up litter for you";
    case "planted_tree":
      return hasCustomPlace ? `I planted a tree at ${cleanPlace} for you` : "I planted a tree for you";
    default: {
      const custom = String(actionLabel || "").trim();
      if (custom) {
        if (/for you$/i.test(custom)) return custom;
        return hasCustomPlace ? `${custom} at ${cleanPlace} for you` : `${custom} for you`;
      }
      return hasCustomPlace ? `I cleaned ${cleanPlace} for you` : "I cleaned a space for you";
    }
  }
}

export function normalizeCert(raw = {}) {
  const generation = Math.max(1, Math.min(999, Number(raw.generation || raw.gen || 1) || 1));
  const action = String(raw.action || raw.a || "cleaned_area").trim().slice(0, 32) || "cleaned_area";
  const actionLabel = String(raw.actionLabel || raw.al || "").trim().slice(0, 80);
  const place = String(raw.place || raw.p || "My Local Area").trim().slice(0, 64) || "My Local Area";
  return {
    id: String(raw.id || generateCertId()).slice(0, 32),
    recipient: String(raw.recipient || raw.r || "Your Friend").trim().slice(0, 60) || "Your Friend",
    giver: String(raw.giver || raw.g || "A Grateful Friend").trim().slice(0, 60) || "A Grateful Friend",
    relationship: String(raw.relationship || raw.rel || "Friend").trim().slice(0, 32) || "Friend",
    action,
    actionLabel,
    actionHeadline: buildActionHeadline(action, place, actionLabel),
    message:
      String(
        raw.message ||
          raw.m ||
          "I cleaned this space for you as a small act of care. We are ONE with you, and you are ONE of us — for ONE Planet, ONE Achievement."
      )
        .trim()
        .slice(0, 360),
    theme: resolveThemeId(raw.theme || raw.t),
    date: raw.date || raw.d || new Date().toISOString(),
    place,
    parentCertId: raw.parentCertId || raw.pid ? String(raw.parentCertId || raw.pid).slice(0, 32) : "",
    originGiver: raw.originGiver || raw.og ? String(raw.originGiver || raw.og).trim().slice(0, 60) : "",
    generation
  };
}

export function encodeCertToken(cert) {
  const n = normalizeCert(cert);
  const compact = {
    id: n.id,
    r: n.recipient,
    g: n.giver,
    rel: n.relationship,
    a: n.action,
    m: n.message,
    t: n.theme,
    d: n.date,
    p: n.place
  };
  if (n.actionLabel) compact.al = n.actionLabel;
  if (n.parentCertId) compact.pid = n.parentCertId;
  if (n.originGiver) compact.og = n.originGiver;
  if (n.generation > 1) compact.gen = n.generation;
  return Buffer.from(JSON.stringify(compact), "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function decodeCertToken(token) {
  if (!token || typeof token !== "string") return null;
  try {
    let padded = token.replace(/-/g, "+").replace(/_/g, "/");
    while (padded.length % 4 !== 0) padded += "=";
    const json = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== "object") return null;
    return normalizeCert(parsed);
  } catch {
    return null;
  }
}

export function getOrigin(reqOrUrl, headers) {
  if (typeof reqOrUrl === "string") {
    try {
      return new URL(reqOrUrl).origin;
    } catch {
      // fall through
    }
  }
  const getHeader = (name) => {
    if (!headers) return "";
    if (typeof headers.get === "function") return headers.get(name) || "";
    return headers[name.toLowerCase()] || headers[name] || "";
  };
  const proto = getHeader("x-forwarded-proto") || "https";
  const host = getHeader("x-forwarded-host") || getHeader("host") || "one-planet-certificates.vercel.app";
  return `${proto}://${host}`;
}

export function buildBackendSharePayload(cert, origin) {
  const normalized = normalizeCert(cert);
  const token = encodeCertToken(normalized);
  const cleanOrigin = String(origin || "https://one-planet-certificates.vercel.app").replace(/\/+$/, "");
  const shareUrl = `${cleanOrigin}/c/${token}`;
  const pdfUrl = `${cleanOrigin}/api/certificate/pdf?t=${encodeURIComponent(token)}`;
  const pngUrl = `${cleanOrigin}/api/certificate/png?t=${encodeURIComponent(token)}`;
  const chainLine =
    normalized.generation > 1 && normalized.originGiver
      ? ` (Pay-It-Forward Generation ${normalized.generation}, inspired by ${normalized.originGiver})`
      : "";
  const shareMessage =
    `${normalized.actionHeadline}, ${normalized.recipient}! Here is your free ONE Planet certificate from ${normalized.giver}${chainLine}. ` +
    `"${normalized.message}" — Download your PDF/PNG and do an eco-action to gift 5 more free certificates: ${shareUrl}`;

  return {
    ok: true,
    token,
    cert: normalized,
    shareUrl,
    pdfUrl,
    pngUrl,
    shareMessage,
    payItForward: {
      generation: normalized.generation,
      nextGeneration: normalized.generation + 1,
      parentCertId: normalized.parentCertId || null,
      originGiver: normalized.originGiver || normalized.giver,
      freeGiftsAvailable: 5
    }
  };
}

/* ==========================================================================
   PDF 1.4 Builders (Zero External Dependencies)
   1) buildPdfFromJpegBuffer: embeds high-res canvas JPEG in landscape A4 PDF
   2) buildServerVectorPdf: pure server-side vector PDF 1.4 for GET / direct
   ========================================================================== */
function pad10(num) {
  return String(num).padStart(10, "0");
}

function pdfEscape(str) {
  return String(str || "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function rgbPdf(rgb) {
  return `${(rgb[0] / 255).toFixed(3)} ${(rgb[1] / 255).toFixed(3)} ${(rgb[2] / 255).toFixed(3)}`;
}

function wrapLines(text, maxChars, maxLines) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
      if (maxLines && lines.length >= maxLines - 1) break;
    } else {
      cur = candidate;
    }
  }
  if (cur) lines.push(cur);
  return maxLines ? lines.slice(0, maxLines) : lines;
}

export function buildPdfFromJpegBuffer(jpegBuf, wPx = 1600, hPx = 1120) {
  const pageW = 841.89; // Landscape A4 points
  const pageH = 595.28;
  const margin = 16;
  const scale = Math.min((pageW - margin * 2) / wPx, (pageH - margin * 2) / hPx);
  const drawW = wPx * scale;
  const drawH = hPx * scale;
  const drawX = (pageW - drawW) / 2;
  const drawY = (pageH - drawH) / 2;

  const contentStream = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm\n/Im0 Do\nQ\n`;
  const contentBuf = Buffer.from(contentStream, "ascii");

  const chunks = [];
  const offsets = [0];
  let pos = 0;
  const push = (buf) => {
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf, "ascii");
    chunks.push(b);
    pos += b.length;
  };
  const beginObj = (n) => {
    offsets[n] = pos;
    push(`${n} 0 obj\n`);
  };
  const endObj = () => push("\nendobj\n");

  push(Buffer.from("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n", "latin1"));
  beginObj(1);
  push("<< /Type /Catalog /Pages 2 0 R >>");
  endObj();
  beginObj(2);
  push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  endObj();
  beginObj(3);
  push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`
  );
  endObj();
  beginObj(4);
  push(
    `<< /Type /XObject /Subtype /Image /Width ${wPx} /Height ${hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBuf.length} >>\nstream\n`
  );
  push(jpegBuf);
  push("\nendstream");
  endObj();
  beginObj(5);
  push(`<< /Length ${contentBuf.length} >>\nstream\n`);
  push(contentBuf);
  push("endstream");
  endObj();

  const xrefPos = pos;
  const xrefLines = ["xref", "0 6", "0000000000 65535 f "];
  for (let i = 1; i <= 5; i++) xrefLines.push(`${pad10(offsets[i])} 00000 n `);
  push(xrefLines.join("\n") + "\n");
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  return Buffer.concat(chunks);
}

export function buildServerVectorPdf(rawCert) {
  const cert = normalizeCert(rawCert);
  const theme = getTheme(cert.theme);
  const pageW = 841.89;
  const pageH = 595.28;

  const ops = [];
  // Outer themed canvas
  ops.push(`${rgbPdf(theme.outerRgb)} rg 0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)} re f`);
  // Inner certificate paper
  ops.push(`${rgbPdf(theme.paperRgb)} rg 24 24 ${(pageW - 48).toFixed(2)} ${(pageH - 48).toFixed(2)} re f`);
  // Double hairline border
  ops.push(`${rgbPdf(theme.outerRgb)} RG 2.2 w 38 38 ${(pageW - 76).toFixed(2)} ${(pageH - 76).toFixed(2)} re S`);
  ops.push(`${rgbPdf(theme.mintRgb)} RG 0.9 w 46 46 ${(pageW - 92).toFixed(2)} ${(pageH - 92).toFixed(2)} re S`);

  // Decorative top ribbon pill
  ops.push(`${rgbPdf(theme.outerRgb)} rg 321 500 200 28 re f`);
  ops.push(`BT /F2 11 Tf 1 1 1 rg 343 510 Td (ONE PLANET  |  100% FREE) Tj ET`);

  // Left botanical emblem backdrop
  ops.push(`${rgbPdf(theme.skyTop)} rg 74 170 210 260 re f`);
  ops.push(`${rgbPdf(theme.outerRgb)} RG 1.2 w 74 170 210 260 re S`);
  // Sun
  ops.push(`0.976 0.612 0.000 rg 238 382 18 0 0 18 0 0 cm`);
  // Draw vector tree cleanly without mutating CTM
  ops.pop();
  ops.push(`0.976 0.612 0.000 rg 224 374 28 28 re f`); // sunlit accent badge
  // Ground & trunk
  ops.push(`0.369 0.600 0.408 rg 74 170 210 42 re f`);
  ops.push(`0.424 0.282 0.161 rg 173 200 12 96 re f`);
  // Tree canopy layers (styled geometric canopy)
  ops.push(`0.043 0.290 0.188 rg 128 286 102 68 re f`);
  ops.push(`0.000 0.733 0.498 rg 144 316 70 62 re f`);
  ops.push(`0.169 0.616 0.431 rg 118 264 122 48 re f`);

  // Right typography column
  ops.push(`BT /F2 12 Tf ${rgbPdf(theme.mutedRgb)} rg 320 442 Td (${pdfEscape(cert.actionHeadline.toUpperCase())}) Tj ET`);
  const recSize = cert.recipient.length > 22 ? 30 : 38;
  ops.push(`BT /F2 ${recSize} Tf ${rgbPdf(theme.inkRgb)} rg 320 392 Td (${pdfEscape(cert.recipient)}) Tj ET`);
  ops.push(
    `BT /F1 18 Tf ${rgbPdf(theme.accentRgb)} rg 320 356 Td (${pdfEscape(`Gifted by ${cert.giver} (${cert.relationship})`)}) Tj ET`
  );

  // Horizontal accent rule
  ops.push(`${rgbPdf(theme.outerRgb)} RG 1.4 w 320 336 m 764 336 l S`);

  // Wrapped personal message
  const msgLines = wrapLines(`"${cert.message}"`, 62, 5);
  let y = 304;
  for (const line of msgLines) {
    ops.push(`BT /F1 13 Tf ${rgbPdf(theme.inkRgb)} rg 320 ${y} Td (${pdfEscape(line)}) Tj ET`);
    y -= 20;
  }

  // Pay-it-forward generation note if applicable
  if (cert.generation > 1 && cert.originGiver) {
    ops.push(
      `BT /F2 11 Tf ${rgbPdf(theme.mintRgb)} rg 320 ${y - 6} Td (${pdfEscape(
        `Pay-It-Forward Chain · Generation ${cert.generation} (inspired by ${cert.originGiver})`
      )}) Tj ET`
    );
  }

  // Motto
  ops.push(
    `BT /F2 12 Tf ${rgbPdf(theme.mutedRgb)} rg 320 156 Td (${pdfEscape(
      "We are ONE with you, and you are ONE of us - for ONE Planet, ONE Achievement."
    )}) Tj ET`
  );

  // Footer metadata
  ops.push(`${rgbPdf(theme.outerRgb)} RG 0.8 w 74 114 m 764 114 l S`);
  ops.push(`BT /F2 10 Tf ${rgbPdf(theme.mutedRgb)} rg 74 90 Td (CERTIFICATE ID: ${pdfEscape(cert.id)}) Tj ET`);
  ops.push(`BT /F1 10 Tf ${rgbPdf(theme.mutedRgb)} rg 340 90 Td (ISSUED: ${pdfEscape(formatDate(cert.date))}) Tj ET`);
  ops.push(`BT /F1 10 Tf ${rgbPdf(theme.mutedRgb)} rg 560 90 Td (STYLE: ${pdfEscape(theme.label)}) Tj ET`);
  ops.push(`BT /F1 9 Tf ${rgbPdf(theme.mutedRgb)} rg 74 70 Td (PLACE: ${pdfEscape(cert.place)}  |  one-planet-certificates.vercel.app) Tj ET`);

  const contentBuf = Buffer.from(ops.join("\n") + "\n", "ascii");
  const chunks = [];
  const offsets = [0];
  let pos = 0;
  const push = (buf) => {
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf, "ascii");
    chunks.push(b);
    pos += b.length;
  };
  const beginObj = (n) => {
    offsets[n] = pos;
    push(`${n} 0 obj\n`);
  };
  const endObj = () => push("\nendobj\n");

  push(Buffer.from("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n", "latin1"));
  beginObj(1);
  push("<< /Type /Catalog /Pages 2 0 R >>");
  endObj();
  beginObj(2);
  push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  endObj();
  beginObj(3);
  push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`
  );
  endObj();
  beginObj(4);
  push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  endObj();
  beginObj(5);
  push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  endObj();
  beginObj(6);
  push(`<< /Length ${contentBuf.length} >>\nstream\n`);
  push(contentBuf);
  push("endstream");
  endObj();

  const xrefPos = pos;
  const xrefLines = ["xref", "0 7", "0000000000 65535 f "];
  for (let i = 1; i <= 6; i++) xrefLines.push(`${pad10(offsets[i])} 00000 n `);
  push(xrefLines.join("\n") + "\n");
  push(`trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  return Buffer.concat(chunks);
}

/* ==========================================================================
   Pure-Node PNG Generator (Zero External Dependencies, uses built-in zlib)
   Used for GET /api/certificate/png?t=<token> & Open Graph preview cards
   ========================================================================== */
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export function buildServerPng(rawCert) {
  const cert = normalizeCert(rawCert);
  const theme = getTheme(cert.theme);
  const W = 1200;
  const H = 630;
  const stride = W * 3 + 1;
  const raw = Buffer.alloc(stride * H);

  const setPixel = (x, y, r, g, b) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const idx = y * stride + 1 + x * 3;
    raw[idx] = r;
    raw[idx + 1] = g;
    raw[idx + 2] = b;
  };

  const fillRect = (x0, y0, w, h, rgb) => {
    const x1 = Math.min(W, Math.round(x0 + w));
    const y1 = Math.min(H, Math.round(y0 + h));
    const sx = Math.max(0, Math.round(x0));
    const sy = Math.max(0, Math.round(y0));
    for (let y = sy; y < y1; y++) {
      let idx = y * stride + 1 + sx * 3;
      for (let x = sx; x < x1; x++) {
        raw[idx] = rgb[0];
        raw[idx + 1] = rgb[1];
        raw[idx + 2] = rgb[2];
        idx += 3;
      }
    }
  };

  const fillCircle = (cx, cy, rad, rgb) => {
    const r2 = rad * rad;
    const y0 = Math.max(0, Math.floor(cy - rad));
    const y1 = Math.min(H - 1, Math.ceil(cy + rad));
    const x0 = Math.max(0, Math.floor(cx - rad));
    const x1 = Math.min(W - 1, Math.ceil(cx + rad));
    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) setPixel(x, y, rgb[0], rgb[1], rgb[2]);
      }
    }
  };

  // Gradient outer frame
  for (let y = 0; y < H; y++) {
    raw[y * stride] = 0; // filter type 0
    const t = y / H;
    const r = Math.round(theme.outerRgb[0] * (1 - t) + theme.mintRgb[0] * t);
    const g = Math.round(theme.outerRgb[1] * (1 - t) + theme.mintRgb[1] * t);
    const b = Math.round(theme.outerRgb[2] * (1 - t) + theme.mintRgb[2] * t);
    let idx = y * stride + 1;
    for (let x = 0; x < W; x++) {
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      idx += 3;
    }
  }

  // Inner paper + hairline border
  fillRect(28, 28, W - 56, H - 56, theme.paperRgb);
  fillRect(46, 46, W - 92, 3, theme.outerRgb);
  fillRect(46, H - 49, W - 92, 3, theme.outerRgb);
  fillRect(46, 46, 3, H - 92, theme.outerRgb);
  fillRect(W - 49, 46, 3, H - 92, theme.outerRgb);

  // Botanical illustration card on left
  fillRect(96, 110, 320, 410, theme.skyTop);
  fillRect(96, 420, 320, 100, [94, 153, 104]);
  fillCircle(356, 174, 34, [249, 156, 0]);
  // Tree trunk & canopy
  fillRect(244, 290, 24, 160, [108, 72, 41]);
  fillCircle(206, 286, 56, [29, 122, 76]);
  fillCircle(306, 286, 56, [29, 122, 76]);
  fillCircle(224, 238, 60, [11, 74, 48]);
  fillCircle(288, 238, 60, [11, 74, 48]);
  fillCircle(256, 214, 64, [0, 187, 127]);
  fillCircle(256, 274, 58, [43, 157, 110]);

  // Right editorial bands representing certificate hierarchy
  fillRect(468, 126, 220, 34, theme.outerRgb);
  fillRect(468, 198, 560, 24, theme.inkRgb);
  fillRect(468, 240, 410, 16, theme.accentRgb);
  fillRect(468, 290, 610, 4, theme.outerRgb);
  fillRect(468, 324, 590, 12, theme.mutedRgb);
  fillRect(468, 352, 540, 12, theme.mutedRgb);
  fillRect(468, 380, 460, 12, theme.mutedRgb);
  fillRect(468, 456, 260, 40, theme.mintRgb);
  fillRect(750, 466, 240, 16, theme.mutedRgb);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderShareLandingHtml(cert, origin) {
  const payload = buildBackendSharePayload(cert, origin);
  const c = payload.cert;
  const title = `${c.actionHeadline}, ${c.recipient} — from ${c.giver} | ONE`;
  const desc = `${c.message} · Download your free PDF/PNG certificate and clean a space or plant a tree to gift 5 more.`;
  const appTarget = `${origin.replace(/\/+$/, "")}/?cert=${encodeURIComponent(payload.token)}#cert=${encodeURIComponent(payload.token)}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  <meta property="og:url" content="${escapeHtml(payload.shareUrl)}" />
  <meta property="og:image" content="${escapeHtml(payload.pngUrl)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(desc)}" />
  <meta name="twitter:image" content="${escapeHtml(payload.pngUrl)}" />
  <meta http-equiv="refresh" content="0;url=${escapeHtml(appTarget)}" />
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,-apple-system,sans-serif;background:#f7fbff;color:#08182c;padding:24px;}
    .card{max-width:520px;background:#fff;border:1px solid #e5e5e5;border-radius:20px;padding:32px;text-align:center;box-shadow:0 20px 50px rgba(8,24,44,.08);}
    h1{margin:0 0 10px;font-size:24px;line-height:1.2;}
    p{margin:0 0 20px;color:#535d6c;font-size:15px;line-height:1.5;}
    .btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;}
    a{display:inline-flex;align-items:center;justify-content:center;padding:11px 18px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px;}
    .primary{background:#090b0c;color:#fff;}
    .secondary{background:#eef4f8;color:#08182c;}
  </style>
</head>
<body>
  <div class="card">
    <h1>${escapeHtml(c.actionHeadline)}</h1>
    <p>For <strong>${escapeHtml(c.recipient)}</strong> — from ${escapeHtml(c.giver)} · Opening your ONE certificate…</p>
    <div class="btns">
      <a class="primary" href="${escapeHtml(appTarget)}">Open Certificate &amp; Pay It Forward</a>
      <a class="secondary" href="${escapeHtml(payload.pdfUrl)}">Download PDF</a>
      <a class="secondary" href="${escapeHtml(payload.pngUrl)}">Download PNG</a>
    </div>
  </div>
  <script>window.location.replace(${JSON.stringify(appTarget)});</script>
</body>
</html>`;
}
