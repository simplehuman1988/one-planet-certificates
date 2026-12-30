"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RELAXATION_VIDEOS } from "@/lib/phase1-data";
import { useOneApp } from "@/components/OneAppContext";

type PlayerState = "idle" | "preparing" | "playing" | "paused_away" | "confirming" | "benefit_card";

export default function WatchPage() {
  const { userId, phoneVerified, city, videosToday, setOtpOpen, refreshWallet } = useOneApp();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [playerState, setPlayerState] = useState<PlayerState>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [benefitCountdown, setBenefitCountdown] = useState(5);
  const [engaged, setEngaged] = useState(false);
  const [pollChoice, setPollChoice] = useState<number | null>(null);
  const [completedCount, setCompletedCount] = useState(videosToday);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const lastHeartbeatRef = useRef(0);
  const video = RELAXATION_VIDEOS[Math.min(currentIdx, RELAXATION_VIDEOS.length - 1)];

  useEffect(() => {
    setCompletedCount(videosToday);
    if (videosToday > 0 && videosToday < 7) {
      setCurrentIdx(videosToday);
    }
  }, [videosToday]);

  // Anti-Skip UX: auto-pause immediately if user switches tabs or minimizes browser
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === "hidden" && playerState === "playing") {
        setPlayerState("paused_away");
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [playerState]);

  // Active playback timer + 10-second server heartbeat
  useEffect(() => {
    if (playerState !== "playing") return;
    const timer = setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 1;
        // Trigger POST /api/watch/heartbeat every 10 seconds
        if (next - lastHeartbeatRef.current >= 10) {
          lastHeartbeatRef.current = next;
          fetch("/api/watch/heartbeat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userId: userId || "preview-user",
              videoId: video.id,
              elapsedSec: next
            })
          }).catch(() => {});
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [playerState, userId, video.id]);

  // Trigger server completion when video reaches full duration (never credits client-side first)
  useEffect(() => {
    if (playerState !== "playing" || elapsed < video.durationSec) return;
    let cancelled = false;

    async function confirmCompletion() {
      setPlayerState("confirming");
      setErrorMsg("");
      try {
        const res = await fetch("/api/watch/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            videoId: video.id,
            city
          })
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setErrorMsg(data.error || "Sign in with Phone OTP to save verified watch progress.");
          setPlayerState("idle");
          setElapsed(0);
          return;
        }
        setCompletedCount(Number(data.videosCompleted || completedCount + 1));
        await refreshWallet();
        setBenefitCountdown(5);
        setEngaged(false);
        setPollChoice(null);
        setPlayerState("benefit_card");
        if (data.dailyGoalReached) {
          setShowCompleteModal(true);
        }
      } catch {
        if (!cancelled) {
          setErrorMsg("Could not confirm completion with server.");
          setPlayerState("idle");
        }
      }
    }

    confirmCompletion();
    return () => {
      cancelled = true;
    };
  }, [elapsed, playerState, video.durationSec, video.id, userId, city, completedCount, refreshWallet]);

  // Mandatory 5-second Client Benefit Card countdown before activating "Next Video ->"
  useEffect(() => {
    if (playerState !== "benefit_card" || benefitCountdown <= 0) return;
    const t = setTimeout(() => setBenefitCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [playerState, benefitCountdown]);

  async function handleStartVideo() {
    setErrorMsg("");
    if (!phoneVerified) {
      setOtpOpen(true);
      return;
    }
    setPlayerState("preparing");
    lastHeartbeatRef.current = 0;
    setElapsed(0);
    await new Promise((r) => setTimeout(r, 600));
    setPlayerState("playing");
  }

  async function handleEngage(type: "follow" | "offer" | "poll", value?: string, openUrl?: string) {
    setEngaged(true);
    fetch("/api/watch/engage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoId: video.id, type, value })
    }).catch(() => {});
    if (openUrl) {
      window.open(openUrl, "_blank", "noopener,noreferrer");
    }
  }

  function handleNextVideo() {
    if (currentIdx < RELAXATION_VIDEOS.length - 1) {
      setCurrentIdx((i) => i + 1);
      setElapsed(0);
      setPlayerState("idle");
    } else {
      setShowCompleteModal(true);
    }
  }

  const pct = Math.min(100, Math.round((elapsed / video.durationSec) * 100));

  return (
    <section className="hero-band" aria-label="Daily Verified Video Player">
      <div className="hero-ambient" aria-hidden="true" />

      <div className="hero-center-head" style={{ marginBottom: 24 }}>
        <span className="eyebrow">
          <span className="eyebrow-dot" /> Daily Sponsor Videos · {completedCount} / 7 Videos Today
        </span>
        <h1 style={{ fontSize: 36 }}>Watch 7 verified videos daily for ONE Planet</h1>
        <p>
          Watch 7 verified planet &amp; brand stories daily to earn <strong>+1.00 AED</strong> (clears in
          48h), unlock <strong>5 free eco-certificates</strong>, and enter tonight&apos;s 8:00 PM Food
          Drop.
        </p>
      </div>

      <div className="theater-wrap">
        {/* Top Progress Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "14px 20px",
            borderBottom: "1px solid #ededed",
            flexWrap: "wrap",
            gap: 10
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <strong className="tnum" style={{ fontSize: 15 }}>
              {completedCount} / 7 Videos Completed
            </strong>
            <span className="cert-free-tag">Video {video.index} of 7</span>
          </div>
          <div className="ad-state-pills" style={{ margin: 0, minWidth: 260 }}>
            <span
              className={`ad-state-pill ${
                playerState === "preparing"
                  ? "is-active"
                  : ["playing", "confirming", "benefit_card"].includes(playerState)
                  ? "is-done"
                  : ""
              }`}
              style={{ color: playerState === "preparing" ? "#fff" : "#384454", background: playerState === "preparing" ? "#049bff" : "#f0f4f8" }}
            >
              Preparing
            </span>
            <span
              className={`ad-state-pill ${
                playerState === "playing"
                  ? "is-active"
                  : ["confirming", "benefit_card"].includes(playerState)
                  ? "is-done"
                  : ""
              }`}
              style={{ color: playerState === "playing" ? "#fff" : "#384454", background: playerState === "playing" ? "#049bff" : "#f0f4f8" }}
            >
              Playing
            </span>
            <span
              className={`ad-state-pill ${
                playerState === "confirming"
                  ? "is-active"
                  : playerState === "benefit_card"
                  ? "is-done"
                  : ""
              }`}
              style={{ color: playerState === "confirming" ? "#fff" : "#384454", background: playerState === "confirming" ? "#049bff" : "#f0f4f8" }}
            >
              Confirming
            </span>
          </div>
        </div>

        {/* Ambient Theater Screen (Seek bar disabled by design) */}
        <div className={`theater-screen theme-${video.ambientTheme}`}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="golden-badge">
              SPONSORED STORY · {video.brandName.toUpperCase()}
            </span>
            <span className="golden-countdown tnum">
              {elapsed}s / {video.durationSec}s · Anti-Skip Active
            </span>
          </div>

          <div style={{ maxWidth: 560, margin: "0 auto", textAlign: "center" }}>
            <h2 style={{ margin: "0 0 8px", fontSize: 28, color: "#fff" }}>{video.title}</h2>
            <p style={{ margin: 0, fontSize: 15.5, color: "rgba(255,255,255,0.88)", lineHeight: 1.5 }}>
              {video.tagline}
            </p>
            {playerState === "idle" && (
              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ marginTop: 20, background: "#ffffff", color: "#090b0c" }}
                onClick={handleStartVideo}
              >
                {phoneVerified ? `▶ Play Video ${video.index} of 7` : "Verify Free Phone OTP & Play ▶"}
              </button>
            )}
          </div>

          {/* Non-interactive progress bar (no seek / fast-forward scrubber) */}
          <div style={{ pointerEvents: "none" }} aria-label="Non-skippable playback progress">
            <div className="ad-progress" style={{ height: 8 }}>
              <div className="ad-progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {/* Visibility Auto-Pause Overlay */}
          {playerState === "paused_away" && (
            <div className="theater-overlay">
              <h3 style={{ margin: 0, fontSize: 22, color: "#fff" }}>
                Paused while away — resume to continue watching
              </h3>
              <p style={{ margin: 0, maxWidth: 420, color: "#cbd8e6", fontSize: 14 }}>
                Playback automatically pauses when you switch tabs so every brand view is 100% genuine.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => setPlayerState("playing")}
              >
                ▶ Resume Video
              </button>
            </div>
          )}

          {/* Mandatory 5-Second Client Benefit Card */}
          {playerState === "benefit_card" && (
            <div className="theater-overlay">
              <span className="golden-badge">CLIENT BENEFIT CARD · {video.brandName}</span>
              <h3 style={{ margin: 0, fontSize: 22, color: "#fff" }}>
                {video.ctaType === "follow" && `Follow ${video.brandHandle}`}
                {video.ctaType === "offer" && (video.offerLabel || "Explore Verified Vendor Offer")}
                {video.ctaType === "poll" && video.pollQuestion}
              </h3>

              {video.ctaType === "follow" && (
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => handleEngage("follow", video.brandHandle, video.followUrl)}
                >
                  {engaged ? `Followed ${video.brandHandle} ✓` : `Follow ${video.brandHandle}`}
                </button>
              )}

              {video.ctaType === "offer" && (
                <Link
                  href={video.offerUrl || "/directory"}
                  className="btn btn-primary btn-lg"
                  onClick={() => handleEngage("offer", video.brandName)}
                >
                  View Verified Offer →
                </Link>
              )}

              {video.ctaType === "poll" && video.pollOptions && (
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                  {video.pollOptions.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      className={`btn ${pollChoice === idx ? "btn-primary" : "btn-outline"}`}
                      style={{
                        background: pollChoice === idx ? "#00bb7f" : "rgba(255,255,255,0.12)",
                        color: "#fff",
                        borderColor: "rgba(255,255,255,0.3)"
                      }}
                      onClick={() => {
                        setPollChoice(idx);
                        handleEngage("poll", String(idx));
                      }}
                    >
                      {opt} {pollChoice === idx ? "✓" : ""}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ marginTop: 8, background: "#ffffff", color: "#090b0c" }}
                disabled={benefitCountdown > 0}
                onClick={handleNextVideo}
              >
                {benefitCountdown > 0
                  ? `Next Video unlocks in ${benefitCountdown}s...`
                  : currentIdx < 6
                  ? "Next Video →"
                  : "Finish 7 / 7 Session ✓"}
              </button>
            </div>
          )}
        </div>

        {errorMsg && (
          <p className="form-error" style={{ padding: "12px 20px", margin: 0 }}>
            {errorMsg}
          </p>
        )}
      </div>

      {/* 7/7 Completion Modal */}
      {showCompleteModal && (
        <div className="one-modal-backdrop" role="dialog" aria-modal="true">
          <div className="one-modal-card" style={{ maxWidth: 500, textAlign: "center" }}>
            <button
              type="button"
              className="one-modal-close"
              onClick={() => setShowCompleteModal(false)}
              aria-label="Close completion modal"
            >
              ×
            </button>
            <div className="thankyou-circle" style={{ margin: "0 auto 14px" }}>
              ✓
            </div>
            <h2 style={{ margin: "0 0 8px" }}>7 / 7 Daily Videos Complete!</h2>
            <p style={{ fontSize: 15, color: "var(--slate)", lineHeight: 1.55 }}>
              <strong>+1.00 AED added to Pending</strong> (clears in 48h) +{" "}
              <strong>5 Free Eco-Certificates unlocked</strong> +{" "}
              <strong>1 Entry into tonight&apos;s 8:00 PM Food Drop</strong>.
            </p>
            <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
              <Link href="/certificates" className="btn btn-primary btn-lg btn-block">
                Create &amp; Gift 5 Free Certificates →
              </Link>
              <Link href="/wallet" className="btn btn-outline btn-block">
                View Wallet &amp; 48h Pending Ledger
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
