"use client";

/**
 * Lightweight browser device fingerprint (SHA-256) to deter multi-account farming.
 */
export async function computeDeviceHash(): Promise<string> {
  if (typeof window === "undefined") return "server-render";
  const parts = [
    navigator.userAgent || "",
    navigator.language || "",
    String(screen?.width || 0),
    String(screen?.height || 0),
    String(screen?.colorDepth || 0),
    Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    String(navigator.hardwareConcurrency || 0)
  ].join("|");

  try {
    const encoded = new TextEncoder().encode(parts);
    const buf = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    let hash = 0;
    for (let i = 0; i < parts.length; i++) {
      hash = (hash * 31 + parts.charCodeAt(i)) >>> 0;
    }
    return "fallback_" + hash.toString(16).padStart(8, "0");
  }
}
