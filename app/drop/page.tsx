"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useOneApp } from "@/components/OneAppContext";
import { RECENT_UAE_WINNERS } from "@/lib/localization";

function getCountdownTo8PM(): string {
  const now = new Date();
  const target = new Date(now);
  target.setHours(20, 0, 0, 0);
  if (now >= target) target.setDate(target.getDate() + 1);
  const diff = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, "0");
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
  const s = String(diff % 60).padStart(2, "0");
  return `${h}h ${m}m ${s}s`;
}

export default function DailyDropPage() {
  const { city, userId, phoneVerified, goldenTickets, activeVoucher, setOtpOpen } = useOneApp();
  const [countdown, setCountdown] = useState("--h --m --s");
  const [revealedCode, setRevealedCode] = useState("");
  const [claimError, setClaimError] = useState("");
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    setCountdown(getCountdownTo8PM());
    const id = setInterval(() => setCountdown(getCountdownTo8PM()), 1000);
    return () => clearInterval(id);
  }, []);

  async function handleRevealWinnerCode() {
    if (!activeVoucher || !userId) return;
    setClaimError("");
    setClaiming(true);
    try {
      const res = await fetch("/api/golden-drop/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, voucherId: activeVoucher.id })
      });
      const data = await res.json();
      if (!res.ok) setClaimError(data.error || "Could not reveal winner code.");
      else setRevealedCode(data.secretCode);
    } catch {
      setClaimError("Network error revealing voucher.");
    } finally {
      setClaiming(false);
    }
  }

  return (
    <section className="hero-band" aria-label="Daily Golden Drop">
      <div className="hero-ambient" aria-hidden="true" />

      <div className="hero-center-head">
        <span className="eyebrow">
          <span className="eyebrow-dot" /> 1 Verified Winner Every Day · 8:00 PM UAE Time
        </span>
        <h1>
          Daily Golden Drop — <span className="serif-accent">100% OFF Food (up to 50 AED)</span>
        </h1>
        <p>
          Complete your 7 daily verified videos for 1 entry, or gift free eco-certificates to earn{" "}
          <strong>+5 Golden Tickets</strong> per verified friend. Codes are stored in a private backend
          vault and revealed only to the daily winner inside a 15-minute claim window.
        </p>
      </div>

      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        <div className="golden-drop-card" style={{ padding: 26 }}>
          <div className="golden-drop-top">
            <span className="golden-badge">★ TONIGHT&apos;S DRAW · {city.toUpperCase()}</span>
            <span className="golden-countdown tnum">8:00 PM UAE · {countdown}</span>
          </div>

          <h2 style={{ margin: 0, fontSize: 24, color: "#fff" }}>
            100% OFF Local Restaurant or Delivery (up to 50 AED)
          </h2>

          <div className="golden-stats-row">
            <div className="golden-stat-box">
              <span>Your Active Golden Tickets</span>
              <strong className="tnum" style={{ fontSize: 22 }}>
                {goldenTickets}x Entries
              </strong>
            </div>
            <div className="golden-stat-box">
              <span>Fairness &amp; Security</span>
              <strong>14-day cooldown · 15-min claim window</strong>
            </div>
          </div>

          {!phoneVerified && (
            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: "rgba(255,255,255,0.08)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap"
              }}
            >
              <span style={{ fontSize: 13.5 }}>
                Verify your phone via free SMS OTP to enter tonight&apos;s 8:00 PM Golden Drop.
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setOtpOpen(true)}>
                Verify Free Phone OTP
              </button>
            </div>
          )}

          {/* Winner Claim Window */}
          {activeVoucher && (
            <div
              style={{
                padding: 18,
                borderRadius: 14,
                background: "rgba(0, 187, 127, 0.18)",
                border: "1px solid #00bb7f"
              }}
            >
              <strong style={{ display: "block", fontSize: 16, marginBottom: 6 }}>
                🎉 Congratulations! You won today&apos;s {activeVoucher.vendor_name} voucher (up to 50 AED)!
              </strong>
              <p style={{ margin: "0 0 12px", fontSize: 13, color: "#d7f9ea" }}>
                Claim inside your 15-minute reservation window to reveal your unique single-use code.
              </p>
              {revealedCode ? (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: "#090b0c",
                    textAlign: "center",
                    fontSize: 20,
                    fontWeight: 700,
                    letterSpacing: "0.08em"
                  }}
                >
                  {revealedCode}
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleRevealWinnerCode}
                  disabled={claiming}
                >
                  {claiming ? "Fetching from Private Vault..." : "Reveal Single-Use Voucher Code →"}
                </button>
              )}
              {claimError && <p className="form-error">{claimError}</p>}
            </div>
          )}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/watch" className="btn btn-primary">
              Watch 7 Videos (+1 Entry) →
            </Link>
            <Link
              href="/certificates"
              className="btn btn-outline"
              style={{ color: "#fff", borderColor: "rgba(255,255,255,0.3)", background: "transparent" }}
            >
              Gift Certificates (+5x Golden Tickets)
            </Link>
          </div>

          <div className="winners-feed">
            <div className="winners-feed-title">Recent UAE Winners</div>
            {RECENT_UAE_WINNERS.map((w) => (
              <div className="winner-row" key={`${w.name}-${w.ago}`}>
                <span>
                  <strong>{w.name}</strong> ({w.city}) · {w.vendor}
                </span>
                <small className="tnum">
                  {w.value} · {w.ago}
                </small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
