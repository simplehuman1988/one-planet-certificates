"use client";

export type CertThemeId = "nordic" | "terracotta" | "midnight";

export interface CertPayload {
  id: string;
  recipient: string;
  giver: string;
  relationship: string;
  action: string;
  place: string;
  city: string;
  message: string;
  theme: CertThemeId;
  date: string;
  photoDataUrl?: string;
  generation?: number;
}

export const CERT_THEMES: Record<
  CertThemeId,
  {
    id: CertThemeId;
    label: string;
    dot: string;
    outerStart: string;
    outerMid: string;
    outerEnd: string;
    paper: string;
    innerBorder: string;
    hairline: string;
    lead: string;
    name: string;
    giver: string;
    body: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  nordic: {
    id: "nordic",
    label: "Nordic Sky",
    dot: "#049bff",
    outerStart: "#049bff",
    outerMid: "#bdf0ff",
    outerEnd: "#08182c",
    paper: "#ffffff",
    innerBorder: "#049bff",
    hairline: "#dff2fe",
    lead: "#535d6c",
    name: "#08182c",
    giver: "#0084d1",
    body: "#384454",
    badgeBg: "#090b0c",
    badgeText: "#ffffff"
  },
  terracotta: {
    id: "terracotta",
    label: "Warm Terracotta",
    dot: "#ef713f",
    outerStart: "#ef713f",
    outerMid: "#ffe6d5",
    outerEnd: "#f99c00",
    paper: "#fffaf6",
    innerBorder: "#ef713f",
    hairline: "#fbd8c2",
    lead: "#7c4732",
    name: "#241610",
    giver: "#c85224",
    body: "#4c362c",
    badgeBg: "#ef713f",
    badgeText: "#ffffff"
  },
  midnight: {
    id: "midnight",
    label: "Midnight Botanical",
    dot: "#00bb7f",
    outerStart: "#00bb7f",
    outerMid: "#049bff",
    outerEnd: "#00bb7f",
    paper: "#090b0c",
    innerBorder: "#00bb7f",
    hairline: "#1f2930",
    lead: "#9ad6ff",
    name: "#ffffff",
    giver: "#00e096",
    body: "#d5dde5",
    badgeBg: "#00bb7f",
    badgeText: "#090b0c"
  }
};

export const ECO_ACTIONS = [
  { id: "cleaned_desk", icon: "✨", label: "Cleaned my desk", phrase: "I cleaned my desk for you" },
  { id: "cleaned_friend_desk", icon: "🤝", label: "Friend's desk", phrase: "I cleaned my friend's desk for you" },
  { id: "cleaned_area", icon: "🧹", label: "Local area", phrase: "I cleaned a local area for you" },
  { id: "cleaned_park", icon: "🌳", label: "Park / street", phrase: "I cleaned a local park for you" },
  { id: "picked_litter", icon: "♻️", label: "Picked up litter", phrase: "I picked up litter for you" },
  { id: "planted_tree", icon: "🌱", label: "Planted a tree", phrase: "I planted a tree for you" }
] as const;

export const RELATIONSHIPS = [
  "Friend",
  "Family",
  "Teacher",
  "Mentor",
  "Colleague",
  "Earth Champion",
  "Someone Special"
];

export const DEDICATION_PRESETS = [
  {
    id: "gratitude_inspire",
    category: "Gratitude",
    label: "Gratitude — Thank you for always inspiring me",
    message: "Thank you for always inspiring me with your kindness and support. I completed this eco-action in your name today."
  },
  {
    id: "gratitude_care",
    category: "Gratitude",
    label: "Gratitude — Grateful for everything you do",
    message: "Grateful for everything you do every day — this small act of care for ONE Planet is my thank you to you."
  },
  {
    id: "consistency_daily",
    category: "Consistency",
    label: "Consistency — Celebrating your daily discipline",
    message: "Celebrating your incredible consistency and dedication every single day. Small steady steps change the world."
  },
  {
    id: "consistency_quiet",
    category: "Consistency",
    label: "Consistency — Honoring the effort nobody sees",
    message: "Honoring the steady effort and resilience you show even when nobody is watching — keep going!"
  },
  {
    id: "kindness_bright",
    category: "Kindness",
    label: "Kindness — You make the world brighter",
    message: "Your everyday kindness makes the world brighter for everyone around you. Thank you for being you."
  },
  {
    id: "mentorship_guide",
    category: "Mentorship",
    label: "Mentorship — Thank you for guiding me",
    message: "Thank you for guiding, mentoring, and believing in me. Your wisdom has helped me grow."
  },
  {
    id: "friendship_lucky",
    category: "Friendship",
    label: "Friendship — Lucky to have you in my life",
    message: "So lucky to have a friend like you — I cleaned and cared for our shared home in your honor today."
  },
  {
    id: "teamwork_lift",
    category: "Teamwork",
    label: "Teamwork — Lifting the whole team up",
    message: "Thank you for being a dependable teammate who brings positive energy and lifts everyone up."
  },
  {
    id: "family_love",
    category: "Family",
    label: "Family — Always standing by me",
    message: "For always standing by me with unconditional love, patience, and strength. This certificate is for you."
  },
  {
    id: "milestone_proud",
    category: "Achievement",
    label: "Achievement — Proud of how far you've come",
    message: "Celebrating your hard-earned achievement! So proud of your persistence and how far you've come."
  },
  {
    id: "planet_one",
    category: "ONE Planet",
    label: "ONE Planet — Small actions, shared home",
    message: "Small local actions create a cleaner planet for all of us — ONE Planet, ONE Action, ONE Achievement."
  }
] as const;

export const ECO_PRODUCTS = [
  {
    id: "seed-pencils",
    name: "Plantable Seed Pencils (Set of 5)",
    price: 5,
    tag: "Zero-waste",
    description: "Recycled paper pencils tipped with basil, marigold, and herb seeds."
  },
  {
    id: "bamboo-bottle",
    name: "Engraved Bamboo Tumbler",
    price: 12,
    tag: "Reusable",
    description: "Double-walled insulated bottle etched with ONE Planet, ONE Achievement."
  },
  {
    id: "cotton-tote",
    name: "Organic Cotton Earth Tote",
    price: 8,
    tag: "Plastic-free",
    description: "Heavyweight unbleached organic cotton tote for daily zero-plastic errands."
  }
];

export function buildActionHeadline(action: string, place?: string): string {
  const cleanPlace = String(place || "").trim();
  const hasPlace = cleanPlace.length > 0;
  switch (action) {
    case "cleaned_desk":
      return hasPlace ? `I cleaned ${cleanPlace} for you` : "I cleaned my desk for you";
    case "cleaned_friend_desk":
      return hasPlace ? `I cleaned my friend's desk at ${cleanPlace} for you` : "I cleaned my friend's desk for you";
    case "cleaned_area":
      return hasPlace ? `I cleaned ${cleanPlace} for you` : "I cleaned a local area for you";
    case "cleaned_park":
      return hasPlace ? `I cleaned ${cleanPlace} for you` : "I cleaned a local park for you";
    case "picked_litter":
      return hasPlace ? `I picked up litter at ${cleanPlace} for you` : "I picked up litter for you";
    case "planted_tree":
      return hasPlace ? `I planted a tree at ${cleanPlace} for you` : "I planted a tree for you";
    default:
      return hasPlace ? `I cleaned ${cleanPlace} for you` : "I cleaned a space for you";
  }
}

export function generateCertId(): string {
  const year = new Date().getFullYear();
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `ONE-${year}-${code}`;
}

/**
 * Renders a crisp 1600×1120 zero-watermark certificate onto an offscreen canvas.
 */
function drawLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  color: string,
  alpha = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCornerSprig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flipX: number,
  flipY: number,
  stemColor: string,
  leafColor: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);
  ctx.strokeStyle = stemColor;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(38, 12, 86, 56);
  ctx.stroke();

  drawLeaf(ctx, 22, 6, 26, 9, -0.55, leafColor, 0.85);
  drawLeaf(ctx, 42, 18, 28, 10, 0.35, leafColor, 0.72);
  drawLeaf(ctx, 60, 32, 24, 9, -0.35, leafColor, 0.8);
  drawLeaf(ctx, 76, 46, 22, 8, 0.55, leafColor, 0.65);
  ctx.restore();
}

function drawSmilingOneCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  isDark: boolean
) {
  ctx.save();
  // Soft glow behind ONE character
  const glow = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.45);
  glow.addColorStop(0, isDark ? "rgba(0, 187, 127, 0.28)" : "rgba(0, 187, 127, 0.22)");
  glow.addColorStop(1, "rgba(0, 187, 127, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Tiny sprout leaves on top of head
  ctx.strokeStyle = "#1f7a53";
  ctx.lineWidth = Math.max(2, radius * 0.08);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius * 0.96);
  ctx.quadraticCurveTo(cx, cy - radius * 1.32, cx - radius * 0.04, cy - radius * 1.36);
  ctx.stroke();

  drawLeaf(ctx, cx, cy - radius * 1.18, radius * 0.42, radius * 0.16, -2.5, "#00bb7f", 1);
  drawLeaf(ctx, cx, cy - radius * 1.24, radius * 0.46, radius * 0.17, -0.55, "#2b9d6e", 1);

  // Round warm body of character ONE
  const bodyGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  bodyGrad.addColorStop(0, "#ffe484");
  bodyGrad.addColorStop(0.55, "#ffd059");
  bodyGrad.addColorStop(1, "#f6b24d");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isDark ? "#00e096" : "#08182c";
  ctx.lineWidth = Math.max(2, radius * 0.065);
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = "rgba(239, 113, 63, 0.35)";
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.44, cy + radius * 0.12, radius * 0.16, radius * 0.1, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + radius * 0.44, cy + radius * 0.12, radius * 0.16, radius * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Friendly eyes
  ctx.fillStyle = "#08182c";
  ctx.beginPath();
  ctx.arc(cx - radius * 0.3, cy - radius * 0.12, radius * 0.09, 0, Math.PI * 2);
  ctx.arc(cx + radius * 0.3, cy - radius * 0.12, radius * 0.09, 0, Math.PI * 2);
  ctx.fill();

  // Eye sparkles
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx - radius * 0.33, cy - radius * 0.15, radius * 0.032, 0, Math.PI * 2);
  ctx.arc(cx + radius * 0.27, cy - radius * 0.15, radius * 0.032, 0, Math.PI * 2);
  ctx.fill();

  // Warm joyful smile
  ctx.strokeStyle = "#08182c";
  ctx.lineWidth = Math.max(2.2, radius * 0.075);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy + radius * 0.02, radius * 0.34, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderCertificateCanvas(cert: CertPayload): Promise<HTMLCanvasElement> {
  const W = 1600;
  const H = 1120;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const theme = CERT_THEMES[cert.theme] || CERT_THEMES.nordic;
  const isDark = cert.theme === "midnight";
  const fontStack = '"Instrument Sans", "Inter", system-ui, sans-serif';

  // Soft natural outer matte border
  const outerGrad = ctx.createLinearGradient(0, 0, W, H);
  if (isDark) {
    outerGrad.addColorStop(0, "#0b1a18");
    outerGrad.addColorStop(0.5, "#0f2922");
    outerGrad.addColorStop(1, "#09141b");
  } else if (cert.theme === "terracotta") {
    outerGrad.addColorStop(0, "#f8e4d4");
    outerGrad.addColorStop(0.5, "#fdf3ea");
    outerGrad.addColorStop(1, "#f2d6be");
  } else {
    outerGrad.addColorStop(0, "#e6f4ee");
    outerGrad.addColorStop(0.5, "#edf7fc");
    outerGrad.addColorStop(1, "#dff0e8");
  }
  ctx.fillStyle = outerGrad;
  ctx.fillRect(0, 0, W, H);

  // Clean inner linen/paper sheet with subtle shadow
  ctx.save();
  ctx.shadowColor = isDark ? "rgba(0,0,0,0.45)" : "rgba(12, 34, 28, 0.08)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = theme.paper;
  ctx.beginPath();
  ctx.roundRect(42, 42, W - 84, H - 84, 22);
  ctx.fill();
  ctx.restore();

  // Neat double hairline frame
  ctx.strokeStyle = isDark ? "rgba(0, 187, 127, 0.35)" : "rgba(22, 92, 66, 0.22)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(62, 62, W - 124, H - 124, 14);
  ctx.stroke();

  ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(22, 92, 66, 0.09)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(72, 72, W - 144, H - 144, 10);
  ctx.stroke();

  // Delicate natural corner botanical sprigs
  const sprigStem = isDark ? "rgba(0, 224, 150, 0.45)" : "rgba(42, 114, 82, 0.35)";
  const sprigLeaf = isDark ? "#00bb7f" : cert.theme === "terracotta" ? "#d67a48" : "#3a946c";
  drawCornerSprig(ctx, W - 84, 84, -1, 1, sprigStem, sprigLeaf);
  drawCornerSprig(ctx, W - 84, H - 84, -1, -1, sprigStem, sprigLeaf);

  // Left panel: User's Real Eco-Action Photo (or Smiling ONE Character fallback)
  const artX = 106;
  const artY = 110;
  const artW = 446;
  const artH = 900;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(artX, artY, artW, artH, 18);
  ctx.clip();

  const uploadedImg = cert.photoDataUrl ? await loadImage(cert.photoDataUrl) : null;

  if (uploadedImg) {
    // Center-crop ("cover") user's real eco-action photo neatly inside the frame
    const imgRatio = uploadedImg.width / Math.max(1, uploadedImg.height);
    const boxRatio = artW / artH;
    let drawW = artW;
    let drawH = artH;
    let drawX = artX;
    let drawY = artY;
    if (imgRatio > boxRatio) {
      drawH = artH;
      drawW = artH * imgRatio;
      drawX = artX - (drawW - artW) / 2;
    } else {
      drawW = artW;
      drawH = artW / imgRatio;
      drawY = artY - (drawH - artH) / 2;
    }
    ctx.drawImage(uploadedImg, drawX, drawY, drawW, drawH);

    // Subtle bottom gradient caption pill
    const fade = ctx.createLinearGradient(artX, artY + artH - 180, artX, artY + artH);
    fade.addColorStop(0, "rgba(8, 24, 44, 0)");
    fade.addColorStop(1, "rgba(8, 24, 44, 0.72)");
    ctx.fillStyle = fade;
    ctx.fillRect(artX, artY + artH - 180, artW, 180);

    ctx.fillStyle = "#ffffff";
    ctx.font = `600 18px ${fontStack}`;
    ctx.fillText("WHAT I DID FOR YOU", artX + 24, artY + artH - 58);
    ctx.fillStyle = "#bdf0ff";
    ctx.font = `400 15px ${fontStack}`;
    ctx.fillText(`Verified Eco-Action · ${cert.place || cert.city || "UAE"}`, artX + 24, artY + artH - 32);

    // Cute smiling ONE character badge in top-left of photo
    drawSmilingOneCharacter(ctx, artX + 58, artY + 64, 32, false);
  } else {
    // Clean soft backdrop + friendly Smiling ONE character (no plant/tree)
    const sky = ctx.createLinearGradient(artX, artY, artX, artY + artH);
    if (isDark) {
      sky.addColorStop(0, "#0d2024");
      sky.addColorStop(1, "#0d241f");
    } else if (cert.theme === "terracotta") {
      sky.addColorStop(0, "#fff4e9");
      sky.addColorStop(1, "#f6dfc9");
    } else {
      sky.addColorStop(0, "#eef8fc");
      sky.addColorStop(1, "#d9efe4");
    }
    ctx.fillStyle = sky;
    ctx.fillRect(artX, artY, artW, artH);

    drawSmilingOneCharacter(ctx, artX + artW / 2, artY + artH * 0.46, 108, isDark);

    ctx.fillStyle = theme.name;
    ctx.font = `700 28px ${fontStack}`;
    ctx.textAlign = "center";
    ctx.fillText("Hi, I'm ONE!", artX + artW / 2, artY + artH * 0.68);
    ctx.fillStyle = theme.lead;
    ctx.font = `400 19px ${fontStack}`;
    ctx.fillText("ONE Planet · ONE Action", artX + artW / 2, artY + artH * 0.725);
    ctx.textAlign = "left";
  }
  ctx.restore();

  // Right clean editorial typography column
  const tx = 616;
  const maxW = 860;

  // Minimalist pill label
  ctx.fillStyle = isDark ? "rgba(0, 187, 127, 0.16)" : "rgba(38, 118, 82, 0.1)";
  ctx.beginPath();
  ctx.roundRect(tx, 124, 286, 40, 20);
  ctx.fill();
  ctx.fillStyle = isDark ? "#5cf2be" : "#1f6a48";
  ctx.font = `600 16px ${fontStack}`;
  ctx.fillText("ONE · ECO-ACTION CERTIFICATE", tx + 20, 150);

  // Action headline
  const headline = buildActionHeadline(cert.action, cert.place || cert.city);
  ctx.fillStyle = theme.lead;
  ctx.font = `500 25px ${fontStack}`;
  ctx.fillText(headline, tx, 232, maxW);

  // Recipient name
  ctx.fillStyle = theme.name;
  ctx.font = `700 78px ${fontStack}`;
  ctx.fillText(cert.recipient || "Your Friend", tx, 336, maxW);

  // Dedicated by
  ctx.fillStyle = theme.giver;
  ctx.font = `500 28px ${fontStack}`;
  ctx.fillText(`Dedicated with care by ${cert.giver || "A Grateful Friend"}`, tx, 396, maxW);

  // Subtle botanical divider line
  ctx.strokeStyle = theme.hairline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tx, 444);
  ctx.lineTo(tx + maxW, 444);
  ctx.stroke();
  drawLeaf(ctx, tx + maxW / 2 - 12, 444, 24, 7, 0, sprigLeaf, 0.85);

  // Dedication message (wrapped cleanly)
  ctx.fillStyle = theme.body;
  ctx.font = `400 27px ${fontStack}`;
  const note =
    cert.message ||
    "I completed this eco-action for you as a small act of care — because we are ONE with you, and you are ONE of us.";
  const words = `“${note}”`.split(/\s+/);
  let line = "";
  let y = 514;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, tx, y);
      line = word;
      y += 42;
      if (y > 710) break;
    } else {
      line = test;
    }
  }
  if (line && y <= 710) ctx.fillText(line, tx, y);

  // Motto
  ctx.fillStyle = theme.name;
  ctx.font = `600 22px ${fontStack}`;
  ctx.fillText("ONE Planet · ONE Action · ONE Achievement", tx, 816);
  ctx.fillStyle = theme.lead;
  ctx.font = `400 19px ${fontStack}`;
  ctx.fillText("We are ONE with you, and you are ONE of us. Because it's our ONE home.", tx, 850);

  // Footer metadata + Smiling ONE Character Seal
  const dateStr = new Date(cert.date || Date.now()).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  ctx.strokeStyle = theme.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tx, 902);
  ctx.lineTo(tx + maxW, 902);
  ctx.stroke();

  ctx.fillStyle = theme.lead;
  ctx.font = `600 16px ${fontStack}`;
  ctx.fillText(`CERTIFICATE ID · ${cert.id}`, tx, 944);
  ctx.font = `400 16px ${fontStack}`;
  ctx.fillText(`${cert.city || cert.place || "Dubai, UAE"}   •   ${dateStr}`, tx, 974);

  // Smiling ONE character stamp on bottom-right
  drawSmilingOneCharacter(ctx, tx + maxW - 52, 956, 30, isDark);

  return canvas;
}

export async function downloadCertificateFile(cert: CertPayload, format: "pdf" | "png"): Promise<void> {
  const canvas = await renderCertificateCanvas(cert);
  const endpoint = format === "pdf" ? "/api/certificate/pdf" : "/api/certificate/png";
  const imageDataUrl =
    format === "pdf" ? canvas.toDataURL("image/jpeg", 0.94) : canvas.toDataURL("image/png");

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cert: {
        ...cert,
        place: cert.place || cert.city || "Dubai"
      },
      imageDataUrl
    })
  });

  if (!res.ok) {
    throw new Error(`Certificate ${format.toUpperCase()} export failed`);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = (cert.recipient || "friend").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  a.href = url;
  a.download = `ONE-certificate-${safeName}-${cert.id}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
