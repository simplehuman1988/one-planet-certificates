"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  buildActionHeadline,
  CERT_THEMES,
  DEDICATION_PRESETS,
  downloadCertificateFile,
  ECO_ACTIONS,
  generateCertId,
  type CertPayload,
  type CertThemeId
} from "@/lib/certificate-client";
import { formatMoney, LOCALE_MAP } from "@/lib/localization";
import { RELAXATION_VIDEOS } from "@/lib/phase1-data";
import { useOneApp } from "./OneAppContext";
import CertificateComposerModal from "./CertificateComposerModal";

type PlayerState = "idle" | "preparing" | "playing" | "paused_away" | "confirming" | "benefit_card";

export default function GuidedEcoFlow() {
  const {
    countryCode,
    setCountryCode,
    locale,
    city,
    setCity,
    userId,
    phoneVerified,
    confirmedCents,
    pendingCents,
    videosToday,
    dailySlots,
    referrals,
    goldenTickets,
    authenticated,
    openAuth,
    setOtpOpen,
    refreshWallet
  } = useOneApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [plantonePosting, setPlantonePosting] = useState(false);
  const [plantoneShared, setPlantoneShared] = useState(false);
  const [theme, setTheme] = useState<CertThemeId>("nordic");

  // Step 1: Eco-Action + City/Place + Photo (SHA-256)
  const [actionType, setActionType] = useState("cleaned_desk");
  const [place, setPlace] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoBase64, setPhotoBase64] = useState("");
  const [shareSlug, setShareSlug] = useState("");
  const [creatingAction, setCreatingAction] = useState(false);

  // Step 2: Dedicate
  const [giverName, setGiverName] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [presetId, setPresetId] = useState<string>(DEDICATION_PRESETS[0].id);
  const [dedicationWhy, setDedicationWhy] = useState<string>(DEDICATION_PRESETS[0].message);

  // Step 3: In-Flow 7 Daily Verified Videos (Anti-skip + 5s Client Benefit Card)
  const [videoIdx, setVideoIdx] = useState(0);
  const [playerState, setPlayerState] = useState<PlayerState>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [benefitCountdown, setBenefitCountdown] = useState(5);
  const [engaged, setEngaged] = useState(false);
  const [pollChoice, setPollChoice] = useState<number | null>(null);
  const [completedCount, setCompletedCount] = useState(videosToday);
  const lastHeartbeatRef = useRef(0);

  // Step 4: Download & Gift 5 Free Certificates
  const [certificates, setCertificates] = useState<CertPayload[]>([]);
  const [activeCertIdx, setActiveCertIdx] = useState(0);
  const [downloadingFmt, setDownloadingFmt] = useState<"pdf" | "png" | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [waitlistJoined, setWaitlistJoined] = useState(false);
  const [error, setError] = useState("");

  const video = RELAXATION_VIDEOS[Math.min(videoIdx, RELAXATION_VIDEOS.length - 1)];
  const headline = buildActionHeadline(actionType, place || city);

  useEffect(() => {
    setCompletedCount(videosToday);
    if (videosToday > 0 && videosToday < 7) {
      setVideoIdx(videosToday);
    }
  }, [videosToday]);

  // Anti-skip tab visibility auto-pause
  useEffect(() => {
    function onVis() {
      if (document.visibilityState === "hidden" && playerState === "playing") {
        setPlayerState("paused_away");
      }
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [playerState]);

  // Active playback timer + 10s heartbeat
  useEffect(() => {
    if (playerState !== "playing") return;
    const t = setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 1;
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
    return () => clearInterval(t);
  }, [playerState, userId, video.id]);

  // Server-verified completion at end of video
  useEffect(() => {
    if (playerState !== "playing" || elapsed < video.durationSec) return;
    let cancelled = false;

    async function confirmVideo() {
      setPlayerState("confirming");
      setError("");
      try {
        const res = await fetch("/api/watch/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, videoId: video.id, city })
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error || "Sign in with Free Phone OTP to verify and earn.");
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
      } catch {
        if (!cancelled) {
          setError("Could not confirm video completion.");
          setPlayerState("idle");
        }
      }
    }

    confirmVideo();
    return () => {
      cancelled = true;
    };
  }, [elapsed, playerState, video.durationSec, video.id, userId, city, completedCount, refreshWallet]);

  // Mandatory 5-second Client Benefit Card timer
  useEffect(() => {
    if (playerState !== "benefit_card" || benefitCountdown <= 0) return;
    const t = setTimeout(() => setBenefitCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [playerState, benefitCountdown]);

  function buildCertificates() {
    if (certificates.length > 0) return;
    const nowIso = new Date().toISOString();
    const list: CertPayload[] = Array.from({ length: 5 }, (_, idx) => ({
      id: generateCertId(),
      recipient: idx === 0 && recipientName.trim() ? recipientName.trim() : `Friend ${idx + 1}`,
      giver: giverName.trim() || "You",
      relationship: "Friend",
      action: actionType,
      place: place.trim() || city,
      city,
      message: dedicationWhy.trim() || DEDICATION_PRESETS[0].message,
      theme,
      date: nowIso,
      photoDataUrl: photoPreview || undefined,
      generation: 1
    }));
    setCertificates(list);
    setActiveCertIdx(0);
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      setPhotoPreview(res);
      setPhotoBase64(res);
    };
    reader.readAsDataURL(file);
  }

  async function handleStep1Next() {
    setError("");
    if (photoBase64 && !shareSlug) {
      setCreatingAction(true);
      try {
        const res = await fetch("/api/actions/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: userId || undefined,
            actionType,
            place,
            city,
            theme,
            photoBase64
          })
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Duplicate photo detected.");
          setCreatingAction(false);
          return;
        }
        setShareSlug(data.shareSlug);
      } catch {
        setError("Could not verify photo right now.");
      } finally {
        setCreatingAction(false);
      }
    }
    setStep(2);
  }

  function handleStep2Next() {
    setError("");
    if (!giverName.trim()) {
      setError("Please enter your name so we can sign your 5 free certificates.");
      return;
    }
    buildCertificates();
    setStep(3);
  }

  async function handleStartVideo() {
    setError("");
    if (!phoneVerified) {
      setOtpOpen(true);
      return;
    }
    setPlayerState("preparing");
    lastHeartbeatRef.current = 0;
    setElapsed(0);
    await new Promise((r) => setTimeout(r, 500));
    setPlayerState("playing");
  }

  function handleEngage(type: "follow" | "offer" | "poll", value?: string, openUrl?: string) {
    setEngaged(true);
    fetch("/api/watch/engage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoId: video.id, type, value })
    }).catch(() => {});
    if (openUrl) window.open(openUrl, "_blank", "noopener,noreferrer");
  }

  function handleNextVideoOrUnlock() {
    if (videoIdx < RELAXATION_VIDEOS.length - 1 && completedCount < 7) {
      setVideoIdx((i) => i + 1);
      setElapsed(0);
      setPlayerState("idle");
    } else {
      buildCertificates();
      setStep(4);
    }
  }

  async function handleExport(fmt: "pdf" | "png") {
    const target = certificates[activeCertIdx] || {
      id: generateCertId(),
      recipient: recipientName.trim() || "Your Friend",
      giver: giverName.trim() || "You",
      relationship: "Friend",
      action: actionType,
      place: place.trim() || city,
      city,
      message: dedicationWhy.trim() || DEDICATION_PRESETS[0].message,
      theme,
      date: new Date().toISOString(),
      photoDataUrl: photoPreview || undefined
    };
    setDownloadingFmt(fmt);
    try {
      await downloadCertificateFile(target, fmt);
    } catch {
      setError(`Could not generate ${fmt.toUpperCase()}.`);
    } finally {
      setDownloadingFmt(null);
    }
  }

  const referralUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://one-planet-certificates.vercel.app";
    return shareSlug ? `${origin}/?ref=${encodeURIComponent(shareSlug)}` : origin;
  }, [shareSlug]);

  function handleShare(channel: "whatsapp" | "linkedin" | "instagram" | "copy") {
    const msg = `I completed an eco-action (${headline}) and made a free ONE certificate for you! Open my gift link, verify via Phone OTP, and watch 7 daily videos to earn 1.00 AED & unlock +5 Golden Tickets: ${referralUrl}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(channel === "copy" ? referralUrl : msg).catch(() => {});
    }
    if (channel === "copy" || channel === "instagram") {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
      return;
    }
    if (channel === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    } else if (channel === "linkedin") {
      window.open(
        `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(referralUrl)}`,
        "_blank",
        "noopener,noreferrer"
      );
    }
  }

  const activeCert = certificates[activeCertIdx] || {
    id: "ONE-2026-PREVIEW",
    recipient: recipientName.trim() || "Your Friend",
    giver: giverName.trim() || "you",
    relationship: "Friend",
    action: actionType,
    place: place.trim() || city,
    city,
    message: dedicationWhy.trim(),
    theme,
    date: new Date().toISOString(),
    photoDataUrl: photoPreview || undefined
  };

  const hasClickedRef = referrals.some((r) => ["clicked", "otp_verified", "qualified"].includes(r.status));
  const hasOtpRef = referrals.some((r) => ["otp_verified", "qualified"].includes(r.status));
  const hasQualifiedRef = referrals.some((r) => r.status === "qualified") || goldenTickets >= 5;
  const videoPct = Math.min(100, Math.round((elapsed / video.durationSec) * 100));
  const walletPct = Math.min(100, Math.round((confirmedCents / locale.minWithdrawalCents) * 100));

  return (
    <section className="hero-band" id="studio" aria-label="ONE Step-by-Step Eco-Action Studio">
      <div className="hero-ambient" aria-hidden="true" />

      <div className="hero-center-head">
        <span className="eyebrow fd-anim fd-d1">
          <span className="eyebrow-dot" /> 100% Free Forever · ONE Planet, ONE Action, ONE Achievement
        </span>
        <h1 className="fd-anim fd-d2">
          Do an eco-action. Gift <span className="serif-accent">5 free certificates</span> &amp; earn{" "}
          {formatMoney(locale.dailyRewardCents, locale)}/day.
        </h1>
        <p className="fd-anim fd-d3">
          Upload your eco-action photo, dedicate your certificate to up to 5 people, watch 7 verified
          daily videos to earn <strong>{formatMoney(locale.dailyRewardCents, locale)}</strong>, and redeem
          with 0 AED fee at Trade-License Verified vendors.
        </p>
      </div>

      {/* 3 Preserved Themes */}
      <div className="fd-tabs-wrap fd-anim fd-d4">
        <div className="fd-style-tabs" role="group" aria-label="Choose certificate design">
          {(Object.keys(CERT_THEMES) as CertThemeId[]).map((tid) => (
            <button
              key={tid}
              type="button"
              className="fd-tab"
              aria-pressed={theme === tid}
              onClick={() => setTheme(tid)}
            >
              <span className="fd-tab-dot" style={{ background: CERT_THEMES[tid].dot }} />{" "}
              {CERT_THEMES[tid].label}
            </button>
          ))}
        </div>
      </div>

      {/* Unified Uncluttered 4-Step Studio Window */}
      <div className="fd-stage fd-anim fd-d5">
        <div className="fd-window">
          <div className="fd-window-bar">
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className={`slots-pulse ${dailySlots.remaining === 0 ? "is-full" : ""}`} />
              <span style={{ fontSize: 12.5, fontWeight: 600, color: "#0f172a" }}>
                {dailySlots.remaining > 0 ? (
                  <>
                    {city} Earning Slots:{" "}
                    <span className="tnum">
                      {dailySlots.remaining}/{dailySlots.total}
                    </span>{" "}
                    open
                  </>
                ) : (
                  "Today's earning slots are full"
                )}
              </span>
              {dailySlots.remaining === 0 && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ padding: "3px 10px", fontSize: 11.5 }}
                  onClick={() => setWaitlistJoined(true)}
                >
                  {waitlistJoined ? "Priority Queue Joined ✓" : "Join Queue"}
                </button>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <select
                aria-label="Country / Currency"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                style={{
                  border: "1px solid #d9e2ec",
                  borderRadius: 999,
                  padding: "3px 10px",
                  fontSize: 12,
                  background: "#fff",
                  color: "#0f172a"
                }}
              >
                {Object.values(LOCALE_MAP).map((loc) => (
                  <option key={loc.countryCode} value={loc.countryCode}>
                    {loc.countryCode} · {loc.currency}
                  </option>
                ))}
              </select>
              <div className="fd-status-tag">Step {step} of 4</div>
            </div>
          </div>

          <div className="fd-window-body fd-wizard-layout">
            {/* Left: Live Natural Botanical Certificate Preview + Compact Wallet Progress */}
            <div className="fd-preview-col">
              <div className="cert-preview-card is-botanical" data-cert={activeCert.theme}>
                <div className="cert-preview-inner">
                  <svg className="cert-botanical-corner" viewBox="0 0 110 110" fill="none" aria-hidden="true">
                    <path d="M104 8C74 14 48 36 28 74" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.45" />
                    <path d="M84 18C72 8 62 12 64 26C76 28 84 24 84 18Z" fill="currentColor" opacity="0.32" />
                    <path d="M64 34C50 28 42 36 48 48C60 48 66 42 64 34Z" fill="currentColor" opacity="0.28" />
                  </svg>
                  <div className="cert-art-box is-organic one-photo-frame">
                    {activeCert.photoDataUrl || photoPreview ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={activeCert.photoDataUrl || photoPreview}
                          alt="What I did for you — eco-action photo"
                          className="cert-uploaded-photo"
                        />
                        <div className="cert-photo-caption">What I did for you</div>
                        <svg
                          className="one-smiley-badge"
                          viewBox="0 0 64 64"
                          fill="none"
                          aria-label="Smiling ONE character"
                        >
                          <path d="M32 14V6" stroke="#1f7a53" strokeWidth="2.5" strokeLinecap="round" />
                          <path d="M32 10C24 6 20 8 22 14C26 15 30 13 32 10Z" fill="#00bb7f" />
                          <path d="M32 8C38 4 43 6 41 12C37 13 33 11 32 8Z" fill="#2b9d6e" />
                          <circle cx="32" cy="36" r="22" fill="#ffd464" stroke="#08182c" strokeWidth="2.2" />
                          <ellipse cx="22" cy="39" rx="3.8" ry="2.2" fill="#ef713f" fillOpacity="0.35" />
                          <ellipse cx="42" cy="39" rx="3.8" ry="2.2" fill="#ef713f" fillOpacity="0.35" />
                          <circle cx="25" cy="33" r="2.4" fill="#08182c" />
                          <circle cx="39" cy="33" r="2.4" fill="#08182c" />
                          <path d="M24 41C27 46 37 46 40 41" stroke="#08182c" strokeWidth="2.4" strokeLinecap="round" />
                        </svg>
                      </>
                    ) : (
                      <div className="one-mascot-wrap">
                        <svg
                          className="one-mascot-svg"
                          viewBox="0 0 140 156"
                          fill="none"
                          aria-label="Smiling ONE character"
                        >
                          <defs>
                            <linearGradient id="oneBodyGrad" x1="20" y1="30" x2="120" y2="136" gradientUnits="userSpaceOnUse">
                              <stop offset="0%" stopColor="#ffe78c" />
                              <stop offset="55%" stopColor="#ffd059" />
                              <stop offset="100%" stopColor="#f6b24d" />
                            </linearGradient>
                          </defs>
                          <circle cx="70" cy="86" r="56" fill="#00bb7f" fillOpacity="0.12" />
                          <path d="M70 40C70 28 70 22 69 18" stroke="#1f7a53" strokeWidth="4" strokeLinecap="round" />
                          <path d="M70 28C54 18 45 24 49 36C58 38 66 34 70 28Z" fill="#00bb7f" />
                          <path d="M70 24C84 14 94 20 90 32C81 34 73 30 70 24Z" fill="#2b9d6e" />
                          <circle cx="70" cy="86" r="44" fill="url(#oneBodyGrad)" stroke="#08182c" strokeWidth="3.2" />
                          <ellipse cx="50" cy="92" rx="7" ry="4.2" fill="#ef713f" fillOpacity="0.35" />
                          <ellipse cx="90" cy="92" rx="7" ry="4.2" fill="#ef713f" fillOpacity="0.35" />
                          <circle cx="56" cy="80" r="4.5" fill="#08182c" />
                          <circle cx="84" cy="80" r="4.5" fill="#08182c" />
                          <circle cx="54.5" cy="78.5" r="1.5" fill="#ffffff" />
                          <circle cx="82.5" cy="78.5" r="1.5" fill="#ffffff" />
                          <path d="M54 96C60 107 80 107 86 96" stroke="#08182c" strokeWidth="3.6" strokeLinecap="round" />
                        </svg>
                        <div className="one-mascot-label">
                          <strong>ONE</strong>
                          <span>Upload your eco-action photo to show it here</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="cert-preview-text">
                    <span className="cert-pill-eyebrow">ONE · Eco-Action Certificate</span>
                    <div className="cert-lead">{headline}</div>
                    <p className="cert-name">{activeCert.recipient}</p>
                    <p className="cert-giver">Dedicated by {activeCert.giver}</p>
                    {activeCert.message && <p className="cert-quote-preview">“{activeCert.message}”</p>}
                    <div className="cert-meta">
                      <span className="cert-free-tag">100% Free</span>
                      <span>{activeCert.place || city}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="fd-perks-strip">
                <div className="fd-perk">
                  <span>✦</span> 5 Free 1600×1120 PDF/PNG
                </div>
                <div className="fd-perk">
                  <span>★</span> 1.00 AED / Day (7 Videos)
                </div>
                <div className="fd-perk">
                  <span>🎟</span> 8:00 PM Drop (50 AED)
                </div>
              </div>

              {/* Compact Wallet Summary */}
              <div className="wallet-card">
                <div className="wallet-card-head">
                  <strong className="tnum" style={{ fontSize: 15 }}>
                    {formatMoney(confirmedCents, locale)} / {formatMoney(locale.minWithdrawalCents, locale)}
                  </strong>
                  <span className="wallet-pending-chip tnum">
                    +{formatMoney(pendingCents, locale)} Pending (48h)
                  </span>
                </div>
                <div className="wallet-progress-track">
                  <div className="wallet-progress-fill" style={{ width: `${walletPct}%` }} />
                </div>
                <div style={{ fontSize: 12, color: "var(--slate)", lineHeight: 1.45 }}>
                  <strong>60 AED Earned = 55 AED Cash</strong> (5 AED Eco &amp; Transfer Fee){" "}
                  <strong>OR 60 AED Full Credit (0 AED Fee)</strong> at{" "}
                  <Link href="/directory" style={{ color: "#0084d1", fontWeight: 600 }}>
                    Verified Vendors
                  </Link>
                  .
                </div>
              </div>
            </div>

            {/* Right: Strict 1-by-1 4-Step Wizard */}
            <div className="studio-panel fd-wizard-panel">
              <div className="wiz-header">
                <div className="wiz-steps" role="tablist" aria-label="4-step guided flow">
                  {[
                    { n: 1 as const, label: "Action" },
                    { n: 2 as const, label: "Dedicate" },
                    { n: 3 as const, label: "Watch 7" },
                    { n: 4 as const, label: "Download & Gift" }
                  ].map((s) => (
                    <button
                      key={s.n}
                      type="button"
                      className={`wiz-dot ${step === s.n ? "is-active" : ""} ${step > s.n ? "is-done" : ""}`}
                      onClick={() => {
                        if (s.n <= step) setStep(s.n);
                      }}
                    >
                      <span className="tnum">{s.n}</span> {s.label}
                    </button>
                  ))}
                </div>
                <div className="wiz-bar">
                  <div className="wiz-bar-fill" style={{ width: `${step * 25}%` }} />
                </div>
              </div>

              {/* STEP 1 — ACTION */}
              {step === 1 && (
                <div className="wiz-pane is-active">
                  <div className="wiz-step-tag">Step 1 of 4 · Eco-Action</div>
                  <h2>What did you do for ONE Planet?</h2>
                  <p className="studio-sub">
                    Pick your clean-up or planting deed and city. Attach a photo for SHA-256 duplicate
                    protection.
                  </p>
                  <div className="action-grid">
                    {ECO_ACTIONS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        className="action-card"
                        aria-pressed={actionType === a.id}
                        onClick={() => setActionType(a.id)}
                      >
                        <span className="act-ico">{a.icon}</span>
                        <span>{a.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="wiz-row-2" style={{ marginTop: 14 }}>
                    <div className="field">
                      <label htmlFor="flow-city">City</label>
                      <select
                        id="flow-city"
                        className="input"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      >
                        {locale.cities.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="flow-place">Specific place (optional)</label>
                      <input
                        id="flow-place"
                        className="input"
                        type="text"
                        placeholder="e.g., My desk, Jumeirah Park"
                        value={place}
                        onChange={(e) => setPlace(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="photo-dropzone">
                    <label className="photo-drop-label" htmlFor="flow-photo">
                      <input id="flow-photo" type="file" accept="image/*" hidden onChange={handlePhotoUpload} />
                      {photoPreview && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photoPreview} alt="Eco action" className="photo-thumb-lg" />
                      )}
                      <span>
                        {photoPreview
                          ? "✓ Photo ready — tap to replace (SHA-256 verified)"
                          : "📷 Upload eco-action photo (SHA-256 unique check)"}
                      </span>
                    </label>
                  </div>
                  <div className="wiz-nav" style={{ marginTop: 14 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-lg btn-block"
                      onClick={handleStep1Next}
                      disabled={creatingAction}
                    >
                      {creatingAction ? "Verifying Photo..." : "Step 2: Dedicate Certificate →"}
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2 — DEDICATE */}
              {step === 2 && (
                <div className="wiz-pane is-active">
                  <div className="wiz-step-tag">Step 2 of 4 · Dedicate</div>
                  <h2>Who is this certificate for?</h2>
                  <p className="studio-sub">
                    Personalize your certificate — watch the natural botanical preview update live on the
                    left.
                  </p>
                  <div className="wiz-row-2">
                    <div className="field">
                      <label htmlFor="flow-giver">Your name</label>
                      <input
                        id="flow-giver"
                        className="input"
                        type="text"
                        placeholder="e.g., Alex Rivera"
                        value={giverName}
                        onChange={(e) => setGiverName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="flow-rec">For who? (optional)</label>
                      <input
                        id="flow-rec"
                        className="input"
                        type="text"
                        placeholder="e.g., Maya Patel"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="flow-why-select">Why are you giving this certificate?</label>
                    <select
                      id="flow-why-select"
                      className="input"
                      value={presetId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPresetId(val);
                        if (val === "custom") setDedicationWhy("");
                        else {
                          const found = DEDICATION_PRESETS.find((p) => p.id === val);
                          if (found) setDedicationWhy(found.message);
                        }
                      }}
                    >
                      {DEDICATION_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                      <option value="custom">✏️ Write my own custom message...</option>
                    </select>
                  </div>
                  {presetId === "custom" ? (
                    <div className="field">
                      <label htmlFor="flow-why-custom">Your custom message</label>
                      <textarea
                        id="flow-why-custom"
                        className="textarea"
                        rows={2}
                        maxLength={240}
                        placeholder="Write your own heartfelt message of gratitude, consistency, or appreciation..."
                        value={dedicationWhy}
                        onChange={(e) => setDedicationWhy(e.target.value)}
                      />
                    </div>
                  ) : (
                    <p
                      style={{
                        margin: "-4px 0 12px",
                        fontSize: 12.5,
                        color: "var(--slate)",
                        background: "#f7fafc",
                        border: "1px solid #e6edf3",
                        borderRadius: 10,
                        padding: "8px 10px"
                      }}
                    >
                      “{dedicationWhy}”
                    </p>
                  )}
                  <div className="wiz-nav wiz-nav-split">
                    <button type="button" className="btn btn-outline" onClick={() => setStep(1)}>
                      ← Back
                    </button>
                    <button type="button" className="btn btn-primary btn-lg" onClick={handleStep2Next}>
                      Step 3: Watch 7 Daily Videos →
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3 — WATCH 7 VERIFIED VIDEOS (EARN 1.00 AED & UNLOCK) */}
              {step === 3 && (
                <div className="wiz-pane is-active">
                  <div className="wiz-step-tag">
                    Step 3 of 4 · Daily Verified Videos ({completedCount} / 7)
                  </div>
                  <h2>Watch 7 short videos to earn 1.00 AED</h2>
                  <p className="studio-sub">
                    Complete 7 verified brand videos today to credit{" "}
                    <strong>+1.00 AED</strong> (clears in 48h), enter tonight&apos;s 8:00 PM Food Drop,
                    and unlock your 5 free PDF/PNG certificates.
                  </p>

                  <div className={`theater-screen theme-${video.ambientTheme}`} style={{ borderRadius: 16, minHeight: 230, aspectRatio: "auto" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <span className="golden-badge">VIDEO {video.index} / 7 · {video.brandName}</span>
                      <span className="golden-countdown tnum">{elapsed}s / {video.durationSec}s</span>
                    </div>

                    <div style={{ textAlign: "center", padding: "14px 0" }}>
                      <strong style={{ fontSize: 18, display: "block", marginBottom: 4 }}>{video.title}</strong>
                      <span style={{ fontSize: 13, color: "rgba(255,255,255,0.86)" }}>{video.tagline}</span>
                      {playerState === "idle" && (
                        <div style={{ marginTop: 14 }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ background: "#fff", color: "#090b0c" }}
                            onClick={handleStartVideo}
                          >
                            {phoneVerified ? `▶ Play Video ${video.index} of 7` : "Verify Free Phone OTP & Play ▶"}
                          </button>
                        </div>
                      )}
                      {playerState === "preparing" && <p style={{ marginTop: 10, fontSize: 13 }}>Preparing verified stream...</p>}
                      {playerState === "confirming" && <p style={{ marginTop: 10, fontSize: 13 }}>Confirming completion with server...</p>}
                    </div>

                    <div style={{ pointerEvents: "none" }}>
                      <div className="ad-progress">
                        <div className="ad-progress-fill" style={{ width: `${videoPct}%` }} />
                      </div>
                    </div>

                    {playerState === "paused_away" && (
                      <div className="theater-overlay">
                        <strong style={{ color: "#fff" }}>Paused while tab is away</strong>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => setPlayerState("playing")}>
                          ▶ Resume Video
                        </button>
                      </div>
                    )}

                    {playerState === "benefit_card" && (
                      <div className="theater-overlay">
                        <span className="golden-badge">{video.brandName}</span>
                        <strong style={{ color: "#fff", fontSize: 16 }}>
                          {video.ctaType === "follow" && `Follow ${video.brandHandle}`}
                          {video.ctaType === "offer" && (video.offerLabel || "View Verified Vendor Offer")}
                          {video.ctaType === "poll" && video.pollQuestion}
                        </strong>
                        {video.ctaType === "follow" && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleEngage("follow", video.brandHandle, video.followUrl)}
                          >
                            {engaged ? `Followed ${video.brandHandle} ✓` : `Follow ${video.brandHandle}`}
                          </button>
                        )}
                        {video.ctaType === "offer" && (
                          <Link
                            href="/directory"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleEngage("offer", video.brandName)}
                          >
                            View Verified Offer →
                          </Link>
                        )}
                        {video.ctaType === "poll" && video.pollOptions && (
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                            {video.pollOptions.map((opt, idx) => (
                              <button
                                key={opt}
                                type="button"
                                className="btn btn-outline btn-sm"
                                style={{
                                  color: "#fff",
                                  background: pollChoice === idx ? "#00bb7f" : "rgba(255,255,255,0.12)",
                                  borderColor: "rgba(255,255,255,0.3)"
                                }}
                                onClick={() => {
                                  setPollChoice(idx);
                                  handleEngage("poll", String(idx));
                                }}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ background: "#fff", color: "#090b0c" }}
                          disabled={benefitCountdown > 0}
                          onClick={handleNextVideoOrUnlock}
                        >
                          {benefitCountdown > 0
                            ? `Next unlocks in ${benefitCountdown}s...`
                            : completedCount >= 7
                            ? "Continue to Step 4: Download & Gift →"
                            : "Next Video →"}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="wiz-nav wiz-nav-split" style={{ marginTop: 14 }}>
                    <button type="button" className="btn btn-outline" onClick={() => setStep(2)}>
                      ← Back
                    </button>
                    <button
                      type="button"
                      className="btn btn-soft"
                      onClick={() => {
                        buildCertificates();
                        setStep(4);
                      }}
                    >
                      Skip to Free Certificates Only →
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 4 — DOWNLOAD PDF/PNG & GIFT (+5x GOLDEN TICKETS) */}
              {step === 4 && (
                <div className="wiz-pane is-active">
                  <div className="wiz-step-tag">Step 4 of 4 · Download &amp; Gift</div>
                  <h2>Your 5 free certificates are ready!</h2>
                  <p className="studio-sub">
                    Export zero-watermark 1600×1120 PDF/PNG now, and optionally share your gift link to
                    earn <strong>+5 Golden Tickets</strong> when a friend verifies via Phone OTP + watches
                    7 videos.
                  </p>

                  <div className="hub-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleExport("pdf")}
                      disabled={downloadingFmt !== null}
                    >
                      {downloadingFmt === "pdf" ? "Exporting..." : "Download PDF"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleExport("png")}
                      disabled={downloadingFmt !== null}
                    >
                      {downloadingFmt === "png" ? "Exporting..." : "Download PNG"}
                    </button>
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => setComposerOpen(true)}>
                      Edit Slot {activeCertIdx + 1}
                    </button>
                  </div>

                  {/* Clean 1-Tap Share to Plantone Social Zone */}
                  <div
                    style={{
                      marginTop: 12,
                      padding: "12px 14px",
                      borderRadius: 14,
                      background: "#f4fbf7",
                      border: "1px solid #bce8d2",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      flexWrap: "wrap"
                    }}
                  >
                    <div style={{ fontSize: 13, color: "#0b4a30" }}>
                      <strong>🌱 Inspire others on Plantone</strong>
                      <div style={{ fontSize: 12, color: "var(--slate)" }}>
                        Share your {actionType === "planted_tree" || actionType === "picked_litter" ? "nature" : "tidiness"} action with the ONE community in 1 tap.
                      </div>
                    </div>
                    {plantoneShared ? (
                      <Link href="/plantone" className="btn btn-primary btn-sm">
                        Posted on Plantone ✓ View →
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={plantonePosting}
                        onClick={async () => {
                          if (!authenticated) {
                            openAuth("signup");
                            return;
                          }
                          setPlantonePosting(true);
                          setError("");
                          try {
                            const actObj = ECO_ACTIONS.find((a) => a.id === actionType);
                            const isNature = actionType === "planted_tree" || actionType === "picked_litter";
                            const captionText = `${actObj?.label || "Completed an eco-action"}${place.trim() ? ` at ${place.trim()}` : ""} and gifted 5 free ONE certificates${recipientName.trim() ? ` dedicated to ${recipientName.trim()}` : ""}!`;
                            const res = await fetch("/api/plantone/posts", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                category: isNature ? "nature" : "tidiness",
                                actionLabel: actObj?.label || "ONE Eco-Action",
                                caption: captionText,
                                city: city || "Dubai",
                                photoUrl: photoPreview || null,
                                rewardBadge: completedCount >= 7 ? "+1.00 AED Earned Today" : "5 Free Certificates Gifted"
                              })
                            });
                            if (res.ok) {
                              setPlantoneShared(true);
                            } else {
                              const d = await res.json().catch(() => ({}));
                              setError(d.error || "Could not share on Plantone right now.");
                            }
                          } catch {
                            setError("Network error while sharing on Plantone.");
                          } finally {
                            setPlantonePosting(false);
                          }
                        }}
                      >
                        {plantonePosting ? "Sharing..." : "Share on Plantone →"}
                      </button>
                    )}
                  </div>

                  {certificates.length > 0 && (
                    <div className="tree-tiles" style={{ marginTop: 12 }}>
                      {certificates.map((c, idx) => (
                        <button
                          key={c.id}
                          type="button"
                          className={`tree-tile ${idx === activeCertIdx ? "is-active" : ""}`}
                          onClick={() => setActiveCertIdx(idx)}
                        >
                          <span className="tile-num tnum">0{idx + 1}</span>
                          <div>
                            <strong>{c.recipient}</strong>
                            <div style={{ fontSize: 11.5, color: "var(--slate)" }}>
                              {CERT_THEMES[c.theme].label}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="ref-link-box" style={{ marginTop: 12 }}>
                    <code className="tnum">{referralUrl}</code>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleShare("copy")}>
                      {copiedLink ? "Copied ✓" : "Copy Link"}
                    </button>
                  </div>

                  <div className="claim-social-row" style={{ marginTop: 8 }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleShare("whatsapp")}>
                      WhatsApp
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleShare("linkedin")}>
                      LinkedIn
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleShare("instagram")}>
                      Instagram
                    </button>
                  </div>

                  <div className="ref-tracker">
                    <div className={`ref-step ${hasClickedRef ? "is-done" : ""}`}>
                      <strong>Link Clicked</strong>
                      <span>{hasClickedRef ? "Tracked ✓" : "Waiting"}</span>
                    </div>
                    <div className={`ref-step ${hasOtpRef ? "is-done" : ""}`}>
                      <strong>Friend Phone OTP</strong>
                      <span>{hasOtpRef ? "Verified ✓" : "Server check"}</span>
                    </div>
                    <div className={`ref-step ${hasQualifiedRef ? "is-done" : ""}`}>
                      <strong>7 Videos Done</strong>
                      <span>{hasQualifiedRef ? "+5 Tickets ★" : "+5 Golden Tickets"}</span>
                    </div>
                  </div>
                </div>
              )}

              {error && <p className="form-error" style={{ marginTop: 10 }}>{error}</p>}
            </div>
          </div>
        </div>
      </div>

      <CertificateComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        cert={activeCert}
        onSave={(updated) => {
          setCertificates((prev) => prev.map((c, i) => (i === activeCertIdx ? updated : c)));
        }}
      />
    </section>
  );
}
