"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildActionHeadline,
  CERT_THEMES,
  DEDICATION_PRESETS,
  downloadCertificateFile,
  ECO_ACTIONS,
  ECO_PRODUCTS,
  generateCertId,
  type CertPayload,
  type CertThemeId
} from "@/lib/certificate-client";
import {
  formatMoney,
  getLocaleConfig,
  LOCALE_MAP,
  RECENT_UAE_WINNERS
} from "@/lib/localization";
import WalletLedgerModal, { type LedgerEntry } from "./WalletLedgerModal";
import PhoneOtpModal from "./PhoneOtpModal";
import B2bSponsorsModal from "./B2bSponsorsModal";
import GiftTokenModal from "./GiftTokenModal";
import CertificateComposerModal from "./CertificateComposerModal";

type AdState = "idle" | "preparing" | "playing" | "confirming" | "unlocked";

function getCountdownTo8PM(): string {
  const now = new Date();
  const target = new Date(now);
  target.setHours(20, 0, 0, 0);
  if (now >= target) {
    target.setDate(target.getDate() + 1);
  }
  const diff = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, "0");
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
  const s = String(diff % 60).padStart(2, "0");
  return `${h}h ${m}m ${s}s`;
}

export default function OneStudioApp() {
  // Country / Locale (UAE default: 1 AED/day, 60 AED withdrawal)
  const [countryCode, setCountryCode] = useState("AE");
  const locale = useMemo(() => getLocaleConfig(countryCode), [countryCode]);

  // Auth & User Profile (Phone OTP)
  const [userId, setUserId] = useState<string>("");
  const [phoneNumber, setPhoneNumber] = useState<string>("");
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [kycVerified, setKycVerified] = useState(false);

  // View & Wizard state
  const [view, setView] = useState<"start" | "hub">("start");
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [theme, setTheme] = useState<CertThemeId>("nordic");

  // Step 1: Action + City + Place + Photo (SHA-256 verified on backend)
  const [actionType, setActionType] = useState<string>("cleaned_desk");
  const [city, setCity] = useState<string>("Dubai");
  const [place, setPlace] = useState<string>("");
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [photoBase64, setPhotoBase64] = useState<string>("");
  const [photoSha256, setPhotoSha256] = useState<string>("");
  const [creatingAction, setCreatingAction] = useState(false);

  // Step 2: Dedicate
  const [giverName, setGiverName] = useState<string>("");
  const [recipientName, setRecipientName] = useState<string>("");
  const [dedicationPresetId, setDedicationPresetId] = useState<string>(DEDICATION_PRESETS[0].id);
  const [dedicationWhy, setDedicationWhy] = useState<string>(DEDICATION_PRESETS[0].message);

  // Server-issued action & share slug
  const [shareSlug, setShareSlug] = useState<string>("");
  const [adSessionId, setAdSessionId] = useState<string>("");
  const [incomingRef, setIncomingRef] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);

  // Step 4: Server-Verified Ad State Machine
  const [adState, setAdState] = useState<AdState>("idle");
  const [adProgress, setAdProgress] = useState<number>(0);
  const [stepError, setStepError] = useState<string>("");

  // Wallet, Daily Slots, Referrals & Golden Drop
  const [confirmedCents, setConfirmedCents] = useState<number>(0);
  const [pendingCents, setPendingCents] = useState<number>(0);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [dailySlots, setDailySlots] = useState({ total: 250, used: 184, remaining: 66 });
  const [waitlistJoined, setWaitlistJoined] = useState(false);
  const [referrals, setReferrals] = useState<Array<{ id: string; status: string }>>([]);
  const [goldenTickets, setGoldenTickets] = useState<number>(0);
  const [countdown, setCountdown] = useState<string>("--h --m --s");
  const [activeVoucher, setActiveVoucher] = useState<{
    id: string;
    vendor_name: string;
    discount_label: string;
    reserved_until?: string;
    status: string;
  } | null>(null);
  const [revealedVoucherCode, setRevealedVoucherCode] = useState<string>("");

  // 5 Free Certificates Hub
  const [certificates, setCertificates] = useState<CertPayload[]>([]);
  const [activeCertIdx, setActiveCertIdx] = useState<number>(0);
  const [downloadingFmt, setDownloadingFmt] = useState<"pdf" | "png" | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);

  // Modals
  const [walletOpen, setWalletOpen] = useState(false);
  const [otpOpen, setOtpOpen] = useState(false);
  const [b2bOpen, setB2bOpen] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftAmount, setGiftAmount] = useState<number>(1);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live 8:00 PM countdown timer
  useEffect(() => {
    setCountdown(getCountdownTo8PM());
    const id = setInterval(() => setCountdown(getCountdownTo8PM()), 1000);
    return () => clearInterval(id);
  }, []);

  // Capture ?ref=share_slug on mount & log click telemetry (never grants ticket on click)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref") || "";
    if (ref) {
      setIncomingRef(ref);
      fetch("/api/share/verify-gift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareSlug: ref, event: "click" })
      }).catch(() => {});
    }
  }, []);

  const refreshWallet = useCallback(async () => {
    try {
      const q = new URLSearchParams();
      if (userId) q.set("userId", userId);
      q.set("city", city);
      const res = await fetch(`/api/wallet?${q.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setConfirmedCents(Number(data.confirmedCents || 0));
      setPendingCents(Number(data.pendingCents || 0));
      setLedger(Array.isArray(data.ledger) ? data.ledger : []);
      if (data.dailySlots) setDailySlots(data.dailySlots);
      if (Array.isArray(data.referrals)) setReferrals(data.referrals);
      setGoldenTickets(Number(data.goldenTickets || 0));
      setActiveVoucher(data.activeVoucher || null);
      if (data.profile) {
        if (data.profile.kyc_verified) setKycVerified(true);
      }
    } catch {
      // ignore transient network issues
    }
  }, [userId, city]);

  useEffect(() => {
    refreshWallet();
  }, [refreshWallet]);

  const headline = buildActionHeadline(actionType, place || city);
  const walletProgressPct = Math.min(
    100,
    Math.round((confirmedCents / locale.minWithdrawalCents) * 100)
  );

  // Handle photo selection
  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    setStepError("");
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setStepError("Please choose an image under 6 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      setPhotoPreview(result);
      setPhotoBase64(result);
      setPhotoSha256("");
    };
    reader.readAsDataURL(file);
  }

  // Step 1 -> Step 2 (server-side SHA-256 photo dedup & eco_action creation)
  async function handleStep1Continue() {
    setStepError("");
    if (!photoBase64) {
      setStepError("Please upload a photo of your clean-up or planting action (SHA-256 verified).");
      return;
    }
    if (shareSlug && photoSha256) {
      setWizardStep(2);
      return;
    }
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
          recipientName,
          dedicationNote: dedicationWhy,
          theme,
          photoBase64,
          refSlug: incomingRef
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setStepError(data.error || "Could not verify photo.");
        return;
      }
      setShareSlug(data.shareSlug);
      setAdSessionId(data.adSessionId);
      setPhotoSha256(data.photoSha256);
      if (typeof data.slotsRemaining === "number") {
        setDailySlots((prev) => ({ ...prev, remaining: data.slotsRemaining }));
      }
      setWizardStep(2);
    } catch {
      setStepError("Network error verifying your eco-action photo.");
    } finally {
      setCreatingAction(false);
    }
  }

  // Step 2 -> Step 3
  function handleStep2Continue() {
    setStepError("");
    if (!giverName.trim()) {
      setStepError("Please enter your name so we can sign your free certificate.");
      return;
    }
    setWizardStep(3);
  }

  // Build unique referral/gift link (?ref=share_slug)
  const referralShareUrl = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://one-planet-certificates.vercel.app";
    return shareSlug ? `${origin}/?ref=${encodeURIComponent(shareSlug)}` : origin;
  }, [shareSlug]);

  function handleShareChannel(channel: "whatsapp" | "linkedin" | "instagram" | "copy") {
    const text = `I just completed an eco-action (${headline}) and made a free ONE certificate for you! Open my gift link, verify via Phone OTP, and complete 1 action to earn 1 AED/day & enter the Daily Golden Drop: ${referralShareUrl}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(channel === "copy" ? referralShareUrl : text).catch(() => {});
    }
    if (channel === "copy" || channel === "instagram") {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
      return;
    }
    if (channel === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    } else if (channel === "linkedin") {
      window.open(
        `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(referralShareUrl)}`,
        "_blank",
        "noopener,noreferrer"
      );
    }
  }

  // Step 4: Explicit Preparing -> Playing -> Confirming -> Unlocked (server S2S postback)
  async function handleStartVerifiedAd() {
    if (adState !== "idle") return;
    setStepError("");
    setAdState("preparing");
    setAdProgress(8);

    await new Promise((r) => setTimeout(r, 700));
    setAdState("playing");

    // Visual sponsor playback progress (repeat clicks disabled while playing)
    for (let p = 18; p <= 94; p += 12) {
      await new Promise((r) => setTimeout(r, 420));
      setAdProgress(p);
    }

    setAdState("confirming");
    setAdProgress(98);

    try {
      const res = await fetch("/api/webhooks/ad-postback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adSessionId,
          countryCode
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setAdState("idle");
        setAdProgress(0);
        setStepError(
          data.error ||
            "Awaiting server-to-server ad network confirmation. Client-side credits are never accepted."
        );
        return;
      }

      setAdProgress(100);
      setAdState("unlocked");

      // Create the 5 free certificate slots immediately upon verified completion
      const nowIso = new Date().toISOString();
      const slots: CertPayload[] = Array.from({ length: 5 }, (_, idx) => ({
        id: generateCertId(),
        recipient: idx === 0 && recipientName.trim() ? recipientName.trim() : `Friend ${idx + 1}`,
        giver: giverName.trim() || "You",
        relationship: "Friend",
        action: actionType,
        place: place.trim() || city,
        city,
        message:
          dedicationWhy.trim() ||
          "I completed this eco-action for you as a small act of care — ONE Planet, ONE Action, ONE Achievement.",
        theme,
        date: nowIso,
        generation: 1
      }));
      setCertificates(slots);
      setActiveCertIdx(0);

      // If user came from a friend's ?ref= link and is Phone-OTP verified, trigger server referral verification
      if (incomingRef && userId && phoneVerified) {
        fetch("/api/share/verify-gift", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shareSlug: incomingRef,
            refereeUserId: userId,
            event: "verify_referee"
          })
        }).catch(() => {});
      }

      await refreshWallet();
      setView("hub");
    } catch {
      setAdState("idle");
      setAdProgress(0);
      setStepError("Could not confirm ad completion with server.");
    }
  }

  async function handleDownload(format: "pdf" | "png") {
    const active = certificates[activeCertIdx];
    if (!active) return;
    setDownloadingFmt(format);
    try {
      await downloadCertificateFile(active, format);
    } catch {
      setStepError(`Could not generate ${format.toUpperCase()}. Please try again.`);
    } finally {
      setDownloadingFmt(null);
    }
  }

  async function handleClaimWinnerVoucher() {
    if (!activeVoucher || !userId) return;
    try {
      const res = await fetch("/api/golden-drop/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, voucherId: activeVoucher.id })
      });
      const data = await res.json();
      if (res.ok && data.secretCode) {
        setRevealedVoucherCode(data.secretCode);
      } else {
        setStepError(data.error || "Could not reveal winner voucher.");
      }
    } catch {
      setStepError("Network error claiming voucher.");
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
    date: new Date().toISOString()
  };

  const hasClickedRef = referrals.some((r) => ["clicked", "otp_verified", "qualified"].includes(r.status));
  const hasOtpRef = referrals.some((r) => ["otp_verified", "qualified"].includes(r.status));
  const hasQualifiedRef = referrals.some((r) => r.status === "qualified") || goldenTickets > 0;
  const slotsPct = Math.min(100, Math.round((dailySlots.used / Math.max(1, dailySlots.total)) * 100));

  return (
    <>
      {/* Sticky Minimalist Header + Localized Wallet Bar */}
      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="brand"
            onClick={() => setView("start")}
            aria-label="ONE home"
          >
            <svg className="brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <circle cx="20" cy="20" r="18" fill="#dff2fe" stroke="#090b0c" strokeWidth="2" />
              <path d="M20 29V13" stroke="#090b0c" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M20 21c-4.5 0-7.5-3-7.5-7 4.4 0 7.5 2.7 7.5 7Z" fill="#049bff" />
              <path d="M20 17.5c0-4 3-7 7.2-7 0 4-2.8 7-7.2 7Z" fill="#090b0c" />
              <circle cx="20" cy="10" r="2" fill="#00bb7f" />
            </svg>
            <span className="brand-name">ONE</span>
          </button>

          {/* Header Wallet Bar */}
          <button
            type="button"
            className="header-wallet-bar"
            onClick={() => setWalletOpen(true)}
            title="Open Eco-Wallet & Immutable Ledger"
          >
            <strong className="tnum">
              {formatMoney(confirmedCents, locale)} / {formatMoney(locale.minWithdrawalCents, locale)}
            </strong>
            <span className="wallet-mini-bar" aria-hidden="true">
              <span className="wallet-mini-fill" style={{ width: `${walletProgressPct}%` }} />
            </span>
            {pendingCents > 0 && (
              <span className="wallet-pending-chip tnum">+{formatMoney(pendingCents, locale)} 48h</span>
            )}
          </button>

          <nav className="nav-links" aria-label="Main navigation">
            <a className="nav-item" href="#how-it-works">
              How it works
            </a>
            <button type="button" className="nav-item" onClick={() => setB2bOpen(true)}>
              For Brands / Advertise
            </button>
            <button type="button" className="nav-item" onClick={() => setOtpOpen(true)}>
              {phoneVerified ? `✓ ${phoneNumber}` : "Phone OTP Sign In"}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setGiftAmount(1);
                setGiftOpen(true);
              }}
            >
              $1 Token
            </button>
          </nav>

          <button
            type="button"
            className="menu-btn"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            Menu
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <nav className="mobile-drawer" aria-label="Mobile menu">
          <button
            type="button"
            className="drawer-link"
            onClick={() => {
              setWalletOpen(true);
              setMobileMenuOpen(false);
            }}
          >
            Wallet: {formatMoney(confirmedCents, locale)} / {formatMoney(locale.minWithdrawalCents, locale)}
          </button>
          <button
            type="button"
            className="drawer-link"
            onClick={() => {
              setOtpOpen(true);
              setMobileMenuOpen(false);
            }}
          >
            {phoneVerified ? `Verified: ${phoneNumber}` : "Phone OTP Sign In"}
          </button>
          <button
            type="button"
            className="drawer-link"
            onClick={() => {
              setB2bOpen(true);
              setMobileMenuOpen(false);
            }}
          >
            For Brands / Advertise
          </button>
          <a className="drawer-link" href="#token-of-gift" onClick={() => setMobileMenuOpen(false)}>
            $1 Token &amp; Eco Keepsakes
          </a>
        </nav>
      )}

      <main className="container page-main">
        <section className="hero-band" aria-label="Free eco-action certificate studio">
          <div className="hero-ambient" aria-hidden="true" />

          {/* Daily Earning Slots Indicator (tied to active B2B ad capacity) */}
          <div className="slots-banner">
            <div className="slots-left">
              <span className={`slots-pulse ${dailySlots.remaining === 0 ? "is-full" : ""}`} />
              {dailySlots.remaining > 0 ? (
                <span>
                  <strong>Daily Earning Slots:</strong>{" "}
                  <span className="tnum">
                    {dailySlots.remaining} / {dailySlots.total}
                  </span>{" "}
                  sponsor-funded <strong>{formatMoney(locale.dailyRewardCents, locale)}/day</strong> slots open in{" "}
                  <strong>{city}</strong>
                </span>
              ) : (
                <span>
                  <strong>Today&apos;s earning slots are full</strong> — free certificates are still 100% open!
                </span>
              )}
              <div className="slots-meter" aria-hidden="true">
                <div className="slots-meter-fill" style={{ width: `${slotsPct}%` }} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <select
                aria-label="Country / Currency"
                value={countryCode}
                onChange={(e) => {
                  const code = e.target.value;
                  setCountryCode(code);
                  setCity(getLocaleConfig(code).defaultCity);
                }}
                style={{
                  border: "1px solid #d9e2ec",
                  borderRadius: 8,
                  padding: "4px 8px",
                  fontSize: 12,
                  background: "#fff"
                }}
              >
                {Object.values(LOCALE_MAP).map((loc) => (
                  <option key={loc.countryCode} value={loc.countryCode}>
                    {loc.countryCode} · {loc.currency}
                  </option>
                ))}
              </select>
              {dailySlots.remaining === 0 && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setWaitlistJoined(true)}
                >
                  {waitlistJoined ? "Priority Waitlist Joined ✓" : "Join Tomorrow's Waitlist"}
                </button>
              )}
            </div>
          </div>

          {view === "start" ? (
            <div className="hero-view">
              <div className="hero-center-head">
                <span className="eyebrow fd-anim fd-d1">
                  <span className="eyebrow-dot" /> 100% Free Certificates · {formatMoney(locale.dailyRewardCents, locale)}/day · Daily Golden Drop
                </span>
                <h1 className="fd-anim fd-d2">
                  Clean a space or plant a tree. Gift a <span className="serif-accent">free certificate</span>.
                </h1>
                <p className="fd-anim fd-d3">
                  Upload 1 fresh eco-action photo, watch 1 server-verified sponsor video, and unlock{" "}
                  <strong>5 zero-watermark PDF/PNG certificates</strong> +{" "}
                  <strong>{formatMoney(locale.dailyRewardCents, locale)}/day</strong> in your verified wallet +
                  entry to the <strong>Daily Golden Drop (100% OFF food up to 50 AED)</strong>.
                </p>
              </div>

              {/* 3 Certificate Themes Preserved */}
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

              <div className="fd-stage fd-anim fd-d5">
                <div className="fd-window">
                  <div className="fd-window-bar">
                    <div className="fd-dots" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </div>
                    <div className="fd-url-pill">one.planet / eco-certificate-studio</div>
                    <div className="fd-status-tag">100% Free</div>
                  </div>

                  <div className="fd-window-body fd-wizard-layout">
                    {/* Left: Live Certificate Preview + Daily Golden Drop */}
                    <div className="fd-preview-col">
                      <div className="cert-preview-card is-botanical" id="start-cert-card" data-cert={theme}>
                        <div className="cert-preview-inner">
                          <svg
                            className="cert-botanical-corner"
                            viewBox="0 0 110 110"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M104 8C74 14 48 36 28 74"
                              stroke="currentColor"
                              strokeWidth="1.4"
                              strokeLinecap="round"
                              opacity="0.45"
                            />
                            <path
                              d="M84 18C72 8 62 12 64 26C76 28 84 24 84 18Z"
                              fill="currentColor"
                              opacity="0.32"
                            />
                            <path
                              d="M64 34C50 28 42 36 48 48C60 48 66 42 64 34Z"
                              fill="currentColor"
                              opacity="0.28"
                            />
                            <path
                              d="M46 54C32 52 28 62 36 72C46 68 50 62 46 54Z"
                              fill="currentColor"
                              opacity="0.25"
                            />
                          </svg>
                          <div className="cert-art-box is-organic">
                            <svg
                              className="tree-hero-svg is-grown"
                              viewBox="0 0 188 210"
                              fill="none"
                              aria-label="Natural botanical tree illustration"
                            >
                              <defs>
                                <linearGradient id="skyOrganic" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#edf8fc" />
                                  <stop offset="60%" stopColor="#e8f6ee" />
                                  <stop offset="100%" stopColor="#d2eadc" />
                                </linearGradient>
                                <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
                                  <stop offset="0%" stopColor="#f8bd5c" stopOpacity="0.55" />
                                  <stop offset="100%" stopColor="#f8bd5c" stopOpacity="0" />
                                </radialGradient>
                              </defs>
                              <rect width="188" height="210" fill="url(#skyOrganic)" />
                              <circle cx="144" cy="44" r="34" fill="url(#sunGlow)" />
                              <circle cx="144" cy="44" r="14" fill="#f5b349" />
                              <path
                                d="M0 210V172C46 144 114 148 188 168V210H0Z"
                                fill="#9ac9a6"
                              />
                              <path
                                d="M0 210V182C62 158 134 166 188 186V210H0Z"
                                fill="#6ba67c"
                              />
                              <path
                                d="M94 176C95 148 93 128 94 102"
                                stroke="#6a4c35"
                                strokeWidth="8.5"
                                strokeLinecap="round"
                              />
                              <path
                                d="M94 134C80 122 70 114 62 106M94 126C108 114 118 106 126 98"
                                stroke="#6a4c35"
                                strokeWidth="3.6"
                                strokeLinecap="round"
                              />
                              <circle cx="66" cy="96" r="24" fill="#3b8960" fillOpacity="0.92" />
                              <circle cx="122" cy="94" r="25" fill="#3b8960" fillOpacity="0.92" />
                              <circle cx="76" cy="72" r="26" fill="#276948" fillOpacity="0.95" />
                              <circle cx="112" cy="71" r="25" fill="#276948" fillOpacity="0.95" />
                              <circle cx="94" cy="58" r="28" fill="#4ea573" fillOpacity="0.96" />
                              <circle cx="92" cy="86" r="26" fill="#68b988" fillOpacity="0.86" />
                              <path
                                d="M46 118C52 110 60 110 62 116C56 122 48 122 46 118Z"
                                fill="#4ea573"
                                opacity="0.7"
                              />
                              <path
                                d="M136 112C142 105 150 107 151 113C144 118 138 117 136 112Z"
                                fill="#4ea573"
                                opacity="0.65"
                              />
                            </svg>
                          </div>
                          <div className="cert-preview-text">
                            <span className="cert-pill-eyebrow">ONE · Eco-Action Certificate</span>
                            <div className="cert-lead">{headline}</div>
                            <p className="cert-name">{recipientName.trim() || "Your Friend"}</p>
                            <p className="cert-giver">Dedicated by {giverName.trim() || "you"}</p>
                            {dedicationWhy.trim() && (
                              <p className="cert-quote-preview">“{dedicationWhy.trim()}”</p>
                            )}
                            <div className="cert-meta">
                              <span className="cert-free-tag">100% Free</span>
                              <span>{place.trim() || city}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="fd-perks-strip">
                        <div className="fd-perk">
                          <span>✦</span> 5 Free 1600×1120 PDF/PNG
                        </div>
                        <div className="fd-perk">
                          <span>★</span> {formatMoney(locale.dailyRewardCents, locale)}/day (48h verify)
                        </div>
                        <div className="fd-perk">
                          <span>🎟</span> Daily Golden Drop (50 AED)
                        </div>
                      </div>

                      {/* Daily Golden Drop Module (replaces old static coupon completely) */}
                      <div className="golden-drop-card">
                        <div className="golden-drop-top">
                          <span className="golden-badge">★ DAILY GOLDEN DROP · {city.toUpperCase()}</span>
                          <span className="golden-countdown tnum">Draw 8:00 PM · {countdown}</span>
                        </div>
                        <h3>
                          100% OFF Local Restaurant or Delivery (up to 50 AED) — 1 Verified Winner Every Day
                        </h3>
                        <div className="golden-stats-row">
                          <div className="golden-stat-box">
                            <span>Your Golden Tickets</span>
                            <strong className="tnum">{goldenTickets}x Draw Entries</strong>
                          </div>
                          <div className="golden-stat-box">
                            <span>Vault Security</span>
                            <strong>Single-use · 15m window</strong>
                          </div>
                        </div>

                        {activeVoucher && (
                          <div
                            style={{
                              padding: 12,
                              borderRadius: 12,
                              background: "rgba(0, 187, 127, 0.16)",
                              border: "1px solid #00bb7f"
                            }}
                          >
                            <strong style={{ display: "block", marginBottom: 4 }}>
                              🎉 You won today&apos;s {activeVoucher.vendor_name} drop!
                            </strong>
                            {revealedVoucherCode ? (
                              <code style={{ fontSize: 16, fontWeight: 700, color: "#fff" }}>
                                {revealedVoucherCode}
                              </code>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={handleClaimWinnerVoucher}
                              >
                                Reveal Single-Use Code (15-min window)
                              </button>
                            )}
                          </div>
                        )}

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

                    {/* Right: Rebuilt Low-Friction 4-Step Wizard */}
                    <div className="studio-panel fd-wizard-panel">
                      <div className="wiz-header">
                        <div className="wiz-steps" role="tablist" aria-label="4-step daily eco flow">
                          {[
                            { n: 1 as const, label: "Action" },
                            { n: 2 as const, label: "Dedicate" },
                            { n: 3 as const, label: "Multiply" },
                            { n: 4 as const, label: "Watch Ad" }
                          ].map((s) => (
                            <button
                              key={s.n}
                              type="button"
                              className={`wiz-dot ${wizardStep === s.n ? "is-active" : ""} ${
                                wizardStep > s.n ? "is-done" : ""
                              }`}
                              onClick={() => {
                                if (s.n < wizardStep) setWizardStep(s.n);
                              }}
                            >
                              <span className="tnum">{s.n}</span> {s.label}
                            </button>
                          ))}
                        </div>
                        <div className="wiz-bar">
                          <div className="wiz-bar-fill" style={{ width: `${wizardStep * 25}%` }} />
                        </div>
                      </div>

                      {/* STEP 1 — ACTION + SHA-256 PHOTO UPLOAD */}
                      {wizardStep === 1 && (
                        <div className="wiz-pane is-active">
                          <div className="wiz-step-tag">Step 1 of 4 · Action &amp; Proof</div>
                          <h2>What did you do for ONE Planet?</h2>
                          <p className="studio-sub">
                            Pick your eco-deed, select your city, and upload 1 fresh photo (SHA-256
                            deduplicated on our server).
                          </p>

                          <div className="action-grid" role="group" aria-label="Choose eco action">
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
                              <label htmlFor="start-city">City (matches Daily Golden Drop)</label>
                              <select
                                id="start-city"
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
                              <label htmlFor="start-place">
                                Specific place <span className="field-hint">(optional)</span>
                              </label>
                              <input
                                id="start-place"
                                className="input"
                                type="text"
                                maxLength={60}
                                placeholder="e.g., My desk, Jumeirah Park"
                                value={place}
                                onChange={(e) => setPlace(e.target.value)}
                              />
                            </div>
                          </div>

                          <div className="photo-dropzone" style={{ marginTop: 8 }}>
                            <label className="photo-drop-label" htmlFor="start-photo-input">
                              <input
                                id="start-photo-input"
                                type="file"
                                accept="image/*"
                                hidden
                                onChange={handlePhotoChange}
                              />
                              {photoPreview && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={photoPreview}
                                  alt="Uploaded eco-action preview"
                                  className="photo-thumb-lg"
                                />
                              )}
                              <span>
                                {photoPreview
                                  ? "✓ Photo ready — tap to replace (SHA-256 unique check)"
                                  : "📷 Upload eco-action photo (required — blocks reused photos)"}
                              </span>
                            </label>
                          </div>

                          <div className="wiz-nav" style={{ marginTop: 14 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-lg btn-block"
                              onClick={handleStep1Continue}
                              disabled={creatingAction}
                            >
                              {creatingAction ? "Hashing & Verifying Photo..." : "Continue to Dedicate →"}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* STEP 2 — DEDICATE */}
                      {wizardStep === 2 && (
                        <div className="wiz-pane is-active">
                          <div className="wiz-step-tag">Step 2 of 4 · Personalize</div>
                          <h2>Who is this certificate for?</h2>
                          <p className="studio-sub">
                            Watch your live certificate preview update on the left. No public post required to
                            earn {formatMoney(locale.dailyRewardCents, locale)}/day.
                          </p>

                          <div className="wiz-row-2">
                            <div className="field">
                              <label htmlFor="start-name">Your name</label>
                              <input
                                id="start-name"
                                className="input"
                                type="text"
                                maxLength={40}
                                placeholder="e.g., Alex Rivera"
                                value={giverName}
                                onChange={(e) => setGiverName(e.target.value)}
                                required
                              />
                            </div>
                            <div className="field">
                              <label htmlFor="start-recipient">
                                For who? <span className="field-hint">(optional)</span>
                              </label>
                              <input
                                id="start-recipient"
                                className="input"
                                type="text"
                                maxLength={40}
                                placeholder="e.g., Maya Patel"
                                value={recipientName}
                                onChange={(e) => setRecipientName(e.target.value)}
                              />
                            </div>
                          </div>

                          <div className="field">
                            <label htmlFor="start-why-select">
                              Why are you giving this certificate?
                            </label>
                            <select
                              id="start-why-select"
                              className="input"
                              value={dedicationPresetId}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDedicationPresetId(val);
                                if (val === "custom") {
                                  setDedicationWhy("");
                                } else {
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

                          {dedicationPresetId === "custom" ? (
                            <div className="field">
                              <label htmlFor="start-why">Your custom message</label>
                              <textarea
                                id="start-why"
                                className="textarea"
                                rows={2}
                                maxLength={240}
                                placeholder="Write your own heartfelt note of gratitude, consistency, or appreciation..."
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
                                padding: "8px 10px",
                                lineHeight: 1.45
                              }}
                            >
                              “{dedicationWhy}”
                            </p>
                          )}

                          <div className="wiz-nav wiz-nav-split">
                            <button
                              type="button"
                              className="btn btn-outline"
                              onClick={() => setWizardStep(1)}
                            >
                              ← Back
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-lg"
                              onClick={handleStep2Continue}
                            >
                              Next: 5x Food Voucher Multiplier →
                            </button>
                          </div>
                        </div>
                      )}

                      {/* STEP 3 — SHARE & UNLOCK (DAILY FOOD VOUCHER MULTIPLIER, NO HONOR-SYSTEM CHECKBOX) */}
                      {wizardStep === 3 && (
                        <div className="wiz-pane is-active">
                          <div className="wiz-step-tag">Step 3 of 4 · Optional 5x Golden Ticket</div>
                          <h2>Daily Food Voucher Multiplier</h2>
                          <p className="studio-sub">
                            <strong>No daily public post required</strong> to earn{" "}
                            {formatMoney(locale.dailyRewardCents, locale)}/day! Share your unique gift link to
                            earn a <strong>5x Golden Ticket</strong> whenever a friend verifies via Phone OTP +
                            completes 1 eco-action.
                          </p>

                          <div className="ref-link-box">
                            <code className="tnum">{referralShareUrl}</code>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleShareChannel("copy")}
                            >
                              {copiedLink ? "Copied ✓" : "Copy Link"}
                            </button>
                          </div>

                          <div className="claim-social-row" style={{ marginTop: 10 }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleShareChannel("whatsapp")}
                            >
                              WhatsApp
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleShareChannel("linkedin")}
                            >
                              LinkedIn
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleShareChannel("instagram")}
                            >
                              Instagram
                            </button>
                          </div>

                          {/* Live Referral Tracker */}
                          <div className="ref-tracker" aria-label="Live referral verification tracker">
                            <div className={`ref-step ${hasClickedRef ? "is-done" : ""}`}>
                              <strong>1. Link Clicked</strong>
                              <span>{hasClickedRef ? "Tracked ✓" : "Awaiting friend"}</span>
                            </div>
                            <div className={`ref-step ${hasOtpRef ? "is-done" : ""}`}>
                              <strong>2. Phone OTP</strong>
                              <span>{hasOtpRef ? "Verified ✓" : "Server check"}</span>
                            </div>
                            <div className={`ref-step ${hasQualifiedRef ? "is-done" : ""}`}>
                              <strong>3. Golden Ticket</strong>
                              <span>{hasQualifiedRef ? "5x Unlocked ★" : "After 1 action"}</span>
                            </div>
                          </div>

                          <div className="wiz-nav wiz-nav-split" style={{ marginTop: 16 }}>
                            <button
                              type="button"
                              className="btn btn-outline"
                              onClick={() => setWizardStep(2)}
                            >
                              ← Back
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-lg"
                              onClick={() => setWizardStep(4)}
                            >
                              Next: Watch Sponsor Ad →
                            </button>
                          </div>
                        </div>
                      )}

                      {/* STEP 4 — WATCH AD & UNLOCK (SERVER-VERIFIED S2S POSTBACK) */}
                      {wizardStep === 4 && (
                        <div className="wiz-pane is-active">
                          <div className="wiz-step-tag">Step 4 of 4 · Server-Verified Unlock</div>
                          <h2>Watch Sponsor Video &amp; Unlock</h2>
                          <p className="studio-sub">
                            Completing this sponsor video unlocks your{" "}
                            <strong>5 free PDF/PNG certificates</strong> immediately and credits{" "}
                            <strong>+{formatMoney(locale.dailyRewardCents, locale)}</strong> to your 48-hour
                            Pending Ledger strictly via our S2S postback.
                          </p>

                          {!phoneVerified && (
                            <div
                              style={{
                                padding: "10px 12px",
                                borderRadius: 12,
                                background: "#fff8eb",
                                border: "1px solid #f7d99b",
                                fontSize: 12.5,
                                marginBottom: 12,
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 10
                              }}
                            >
                              <span>
                                Verify <strong>Phone OTP</strong> to credit {formatMoney(locale.dailyRewardCents, locale)} to your wallet (optional for free certificates).
                              </span>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setOtpOpen(true)}
                              >
                                Verify OTP
                              </button>
                            </div>
                          )}

                          <div className="ad-player-box">
                            <div className="ad-state-pills" aria-label="Ad verification state">
                              <span
                                className={`ad-state-pill ${
                                  adState === "preparing"
                                    ? "is-active"
                                    : ["playing", "confirming", "unlocked"].includes(adState)
                                    ? "is-done"
                                    : ""
                                }`}
                              >
                                1. Preparing
                              </span>
                              <span
                                className={`ad-state-pill ${
                                  adState === "playing"
                                    ? "is-active"
                                    : ["confirming", "unlocked"].includes(adState)
                                    ? "is-done"
                                    : ""
                                }`}
                              >
                                2. Playing
                              </span>
                              <span
                                className={`ad-state-pill ${
                                  adState === "confirming"
                                    ? "is-active"
                                    : adState === "unlocked"
                                    ? "is-done"
                                    : ""
                                }`}
                              >
                                3. Confirming
                              </span>
                            </div>

                            <div className="ad-sponsor-tag">
                              SERVER-VERIFIED SPONSOR · {city.toUpperCase()}
                            </div>
                            <p className="ad-copy" style={{ marginTop: 6 }}>
                              {adState === "idle" &&
                                "Press Play once to start your guaranteed full-view sponsor video."}
                              {adState === "preparing" &&
                                "Preparing verified sponsor stream & binding ad session ID..."}
                              {adState === "playing" &&
                                "Playing sponsor video — repeat clicks disabled until S2S confirmation..."}
                              {adState === "confirming" &&
                                "Confirming completion via server-side S2S postback (/api/webhooks/ad-postback)..."}
                              {adState === "unlocked" &&
                                "Verified! 5 free certificates unlocked & +1.00 AED added to 48h Pending Ledger."}
                            </p>

                            <div className="ad-progress">
                              <div className="ad-progress-fill" style={{ width: `${adProgress}%` }} />
                            </div>

                            <button
                              type="button"
                              className="btn btn-primary btn-lg btn-block"
                              onClick={handleStartVerifiedAd}
                              disabled={adState !== "idle"}
                            >
                              {adState === "idle" && "▶ Play Sponsor Video & Unlock 5 Free Certificates"}
                              {adState === "preparing" && "Preparing Sponsor Stream..."}
                              {adState === "playing" && "Playing Sponsor Video..."}
                              {adState === "confirming" && "Confirming S2S Postback..."}
                              {adState === "unlocked" && "Unlocked ✓ Opening Studio..."}
                            </button>
                          </div>

                          <div className="wiz-nav" style={{ marginTop: 12 }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-block"
                              onClick={() => setWizardStep(3)}
                              disabled={adState !== "idle"}
                            >
                              ← Back to Multiplier
                            </button>
                          </div>
                        </div>
                      )}

                      {stepError && (
                        <p className="form-error" role="alert" style={{ marginTop: 12 }}>
                          {stepError}
                        </p>
                      )}

                      <div className="panel-footer-row">
                        <span>
                          Returning earner?{" "}
                          <button type="button" className="text-link" onClick={() => setOtpOpen(true)}>
                            Phone OTP Sign In
                          </button>
                        </span>
                        {certificates.length > 0 && (
                          <button type="button" className="text-link" onClick={() => setView("hub")}>
                            My 5 Certificates →
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* USER HUB — 5 FREE CERTIFICATES + WALLET BAR + DAILY GOLDEN DROP */
            <div className="hero-view">
              <div className="fd-stage">
                <div className="fd-window">
                  <div className="fd-window-bar">
                    <div className="fd-dots" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </div>
                    <div className="fd-url-pill">ONE Certificate Hub · 5 Free Gifts Unlocked</div>
                    <div className="fd-status-tag">Zero Watermark</div>
                  </div>

                  <div className="fd-window-body">
                    <div className="hero-left">
                      <h1 style={{ marginTop: 0, fontSize: 34 }}>
                        Your 5 free certificates are ready!
                      </h1>

                      <div className="cert-preview-card" data-cert={activeCert.theme}>
                        <div className="cert-preview-inner">
                          <div className="cert-preview-text" style={{ width: "100%" }}>
                            <div className="cert-lead">
                              {buildActionHeadline(activeCert.action, activeCert.place || activeCert.city)}
                            </div>
                            <p className="cert-name">{activeCert.recipient}</p>
                            <p className="cert-giver">from {activeCert.giver}</p>
                            <div className="cert-meta">
                              <span className="cert-free-tag tnum">{activeCert.id}</span>
                              <span>{activeCert.place || activeCert.city}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="hub-actions" style={{ marginTop: 14 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleDownload("pdf")}
                          disabled={downloadingFmt !== null}
                        >
                          {downloadingFmt === "pdf" ? "Generating PDF..." : "Download PDF (1600×1120)"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleDownload("png")}
                          disabled={downloadingFmt !== null}
                        >
                          {downloadingFmt === "png" ? "Generating PNG..." : "Download PNG (1600×1120)"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => handleShareChannel("copy")}
                        >
                          {copiedLink ? "Gift Link Copied ✓" : "Copy Referral Gift Link"}
                        </button>
                      </div>

                      {/* Hub Wallet Bar */}
                      <div className="wallet-card">
                        <div className="wallet-card-head">
                          <div>
                            <div style={{ fontSize: 12, color: "var(--slate)" }}>
                              Confirmed Eco-Wallet Balance
                            </div>
                            <div className="wallet-balance-big tnum">
                              {formatMoney(confirmedCents, locale)} /{" "}
                              {formatMoney(locale.minWithdrawalCents, locale)}
                            </div>
                          </div>
                          <span className="wallet-pending-chip tnum">
                            +{formatMoney(pendingCents, locale)} — verifies in 48h
                          </span>
                        </div>
                        <div className="wallet-progress-track">
                          <div
                            className="wallet-progress-fill"
                            style={{ width: `${walletProgressPct}%` }}
                          />
                        </div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            fontSize: 12.5
                          }}
                        >
                          <span>Day 15–20 micro-voucher · 60 AED cash withdrawal</span>
                          <button
                            type="button"
                            className="text-link"
                            onClick={() => setWalletOpen(true)}
                          >
                            Open Ledger &amp; Withdraw →
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="studio-panel">
                      <h2>Personalize all 5 free gifts</h2>
                      <p className="studio-sub">
                        Click any slot to customize recipient, dedication, and theme (Nordic Sky, Warm
                        Terracotta, or Midnight Botanical).
                      </p>

                      <div className="tree-tiles">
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
                              <div style={{ fontSize: 12, color: "var(--slate)" }}>
                                {CERT_THEMES[c.theme].label} · {c.place}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary btn-lg btn-block"
                        style={{ marginTop: 14 }}
                        onClick={() => setComposerOpen(true)}
                      >
                        Edit Certificate {activeCertIdx + 1} →
                      </button>

                      <div className="panel-footer-row">
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => {
                            setAdState("idle");
                            setAdProgress(0);
                            setWizardStep(1);
                            setView("start");
                          }}
                        >
                          ← Start a new eco-action
                        </button>
                        <button type="button" className="text-link" onClick={() => setB2bOpen(true)}>
                          Sponsor ONE →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* How It Works */}
        <section className="card-sage" id="how-it-works">
          <div className="section-center">
            <span className="eyebrow">
              <span className="eyebrow-dot" /> Low-Friction Daily Habit
            </span>
            <h2 className="section-title">
              We are ONE with you, and you are <span className="serif-accent">ONE of us.</span>
            </h2>
            <p className="section-desc">
              No daily social spam. Complete 1 real eco-action, watch 1 server-verified sponsor video,
              and build a sustainable daily habit for ONE Planet.
            </p>
          </div>
          <div className="steps-grid">
            <div className="step-card">
              <div className="step-num tnum">01</div>
              <h3>Snap 1 fresh eco-action</h3>
              <p>
                Clean your desk, tidy a local park, or plant a sapling. Our backend SHA-256 hashes your
                photo to keep rewards fair and duplicate-free.
              </p>
            </div>
            <div className="step-card">
              <div className="step-num tnum">02</div>
              <h3>Earn {formatMoney(locale.dailyRewardCents, locale)}/day</h3>
              <p>
                Watch 1 sponsor video verified via S2S postback. Credits land in your 48-hour Pending
                Ledger toward the 15–20 AED micro-voucher and 60 AED cash withdrawal.
              </p>
            </div>
            <div className="step-card">
              <div className="step-num tnum">03</div>
              <h3>5x Daily Golden Drop</h3>
              <p>
                Gift your 5 free certificates with your unique link. Each real friend who verifies via
                Phone OTP + completes 1 action grants you a 5x Golden Ticket for the 8:00 PM 50 AED food
                drop.
              </p>
            </div>
          </div>
        </section>

        {/* Optional $1 Token of Gratitude & Eco-Friendly Keepsakes (Preserved) */}
        <section className="card-surface" id="token-of-gift">
          <div className="section-center">
            <span className="eyebrow">
              <span className="eyebrow-dot" /> 100% Optional · Zero Pressure
            </span>
            <h2 className="section-title">A small token of appreciation</h2>
            <p className="section-desc">
              We work hard to keep ONE free for everyone. <strong>We never ask anything from you</strong> —
              if our effort inspires you, you can optionally offer a $1 token of gratitude or choose an
              eco-friendly keepsake.
            </p>
          </div>

          <div className="token-strip">
            <div>
              <h3>Send a $1 token of gratitude</h3>
              <p>Every small gesture helps keep free certificates running for our whole community.</p>
            </div>
            <div className="token-right">
              <div className="amount-chips" role="group" aria-label="Choose optional dollar amount">
                {[1, 3, 5].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className="amount-chip tnum"
                    aria-pressed={giftAmount === amt}
                    onClick={() => setGiftAmount(amt)}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setGiftOpen(true)}
              >
                Send a ${giftAmount} Token of Gratitude
              </button>
            </div>
          </div>

          <div className="eco-grid-head" id="eco-products">
            <h3>Eco-friendly keepsakes</h3>
            <span>Optional plastic-free gifts</span>
          </div>
          <div className="eco-grid">
            {ECO_PRODUCTS.map((p) => {
              const selected = selectedProducts.includes(p.id);
              return (
                <div className="eco-card" key={p.id}>
                  <div className="eco-card-top">
                    <span className="cert-free-tag">{p.tag}</span>
                    <strong className="tnum">${p.price}</strong>
                  </div>
                  <h4>{p.name}</h4>
                  <p>{p.description}</p>
                  <button
                    type="button"
                    className={`btn btn-sm btn-block ${selected ? "btn-primary" : "btn-outline"}`}
                    onClick={() => {
                      setSelectedProducts((prev) =>
                        prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                      );
                      setGiftOpen(true);
                    }}
                  >
                    {selected ? "Selected ✓" : `Add Keepsake ($${p.price})`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Footer with For Brands / Advertise link */}
        <footer className="site-footer">
          <div className="footer-top">
            <div>
              <div className="brand" style={{ cursor: "default", color: "#f6f7f4" }}>
                <span className="brand-name">ONE</span>
              </div>
              <p className="footer-motto">
                ONE Planet, ONE Action, ONE Achievement — Because we all are ONE. Because it&apos;s our ONE
                home.
              </p>
            </div>
            <nav className="footer-links" aria-label="Footer links">
              <button type="button" onClick={() => setView("start")}>
                Create Certificates
              </button>
              <button type="button" onClick={() => setWalletOpen(true)}>
                Eco-Wallet &amp; Ledger
              </button>
              <button type="button" onClick={() => setB2bOpen(true)}>
                For Brands / Advertise
              </button>
              <button type="button" onClick={() => setOtpOpen(true)}>
                Phone OTP Sign In
              </button>
            </nav>
          </div>
          <div className="footer-bottom">
            <span>© 2026 ONE — ONE Planet, ONE Action, ONE Achievement</span>
            <span>1 AED/day · 60 AED Cash Gate · Daily Golden Drop (8:00 PM)</span>
          </div>
        </footer>
      </main>

      {/* Modals */}
      <WalletLedgerModal
        open={walletOpen}
        onClose={() => setWalletOpen(false)}
        locale={locale}
        confirmedCents={confirmedCents}
        pendingCents={pendingCents}
        ledger={ledger}
        userId={userId}
        phoneVerified={phoneVerified}
        kycVerified={kycVerified}
        onOpenOtp={() => {
          setWalletOpen(false);
          setOtpOpen(true);
        }}
        onRefreshWallet={refreshWallet}
      />

      <PhoneOtpModal
        open={otpOpen}
        onClose={() => setOtpOpen(false)}
        defaultCity={city}
        onVerified={(u) => {
          setUserId(u.userId);
          setPhoneNumber(u.phone);
          setCity(u.city);
          setPhoneVerified(true);
        }}
      />

      <B2bSponsorsModal open={b2bOpen} onClose={() => setB2bOpen(false)} />

      <GiftTokenModal
        open={giftOpen}
        onClose={() => setGiftOpen(false)}
        initialAmount={giftAmount}
        selectedProducts={selectedProducts}
        onToggleProduct={(id) =>
          setSelectedProducts((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
          )
        }
      />

      <CertificateComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        cert={activeCert}
        onSave={(updated) => {
          setCertificates((prev) => prev.map((c, i) => (i === activeCertIdx ? updated : c)));
        }}
      />
    </>
  );
}
