"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import GuidedEcoFlow from "@/components/GuidedEcoFlow";
import GiftTokenModal from "@/components/GiftTokenModal";
import PlantoneFeed from "@/components/PlantoneFeed";
import { useOneApp } from "@/components/OneAppContext";
import { ECO_PRODUCTS } from "@/lib/certificate-client";
import { PHASE1_B2B_PACKAGES, VERIFIED_VENDORS } from "@/lib/phase1-data";
import {
  formatMoney,
  LOCALE_MAP,
  RECENT_UAE_WINNERS
} from "@/lib/localization";

function getCountdownToNextDraw(drawHourLocal: number) {
  const now = new Date();
  const target = new Date(now);
  target.setHours(drawHourLocal, 0, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  const diffSec = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  return {
    hours: Math.floor(diffSec / 3600),
    minutes: Math.floor((diffSec % 3600) / 60),
    seconds: diffSec % 60
  };
}

const VENDOR_CATEGORIES = [
  "All",
  "Sustainable Products",
  "ESG Services",
  "Eco-Certifications",
  "Local Food Partners"
] as const;

export default function OnePageWebsite() {
  const {
    locale,
    city,
    authenticated,
    confirmedCents,
    pendingCents,
    goldenTickets,
    openAuth
  } = useOneApp();

  // Verified Vendors filter state
  const [vendorCategory, setVendorCategory] = useState<string>("All");
  const [vendorCity, setVendorCity] = useState<string>("All Cities");

  // Live 8:00 PM Daily Golden Drop countdown
  const [countdown, setCountdown] = useState({ hours: 0, minutes: 0, seconds: 0 });

  // Brands inquiry state
  const [selectedPkg, setSelectedPkg] = useState<string>(PHASE1_B2B_PACKAGES[1].id);
  const [companyName, setCompanyName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [brandCity, setBrandCity] = useState("Dubai");
  const [inquiryLoading, setInquiryLoading] = useState(false);
  const [inquiryDone, setInquiryDone] = useState(false);
  const [inquiryError, setInquiryError] = useState("");

  // Optional $1 Token of Gratitude modal state
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftAmount, setGiftAmount] = useState(1);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);

  useEffect(() => {
    const tick = () => setCountdown(getCountdownToNextDraw(locale.drawHourLocal));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [locale.drawHourLocal]);

  const filteredVendors = useMemo(() => {
    return VERIFIED_VENDORS.filter((v) => {
      const catOk = vendorCategory === "All" || v.category === vendorCategory;
      const cityOk = vendorCity === "All Cities" || v.city === vendorCity;
      return catOk && cityOk;
    });
  }, [vendorCategory, vendorCity]);

  const walletPct = Math.min(100, Math.round((confirmedCents / locale.minWithdrawalCents) * 100));

  function handleVendorClick(vendorId: string, outboundUrl: string) {
    fetch("/api/directory/track-click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vendorId })
    }).catch(() => {});
    window.open(outboundUrl, "_blank", "noopener,noreferrer");
  }

  async function handleBrandInquiry(e: React.FormEvent) {
    e.preventDefault();
    setInquiryError("");
    if (!companyName.trim() || !contactEmail.trim()) {
      setInquiryError("Please enter your company name and contact email or WhatsApp.");
      return;
    }
    setInquiryLoading(true);
    try {
      const res = await fetch("/api/b2b/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: companyName.trim(),
          contactInfo: contactEmail.trim(),
          packageId: selectedPkg,
          city: brandCity
        })
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setInquiryError(d.error || "Could not submit inquiry right now.");
      } else {
        setInquiryDone(true);
        setCompanyName("");
        setContactEmail("");
      }
    } catch {
      setInquiryError("Network error while sending inquiry.");
    } finally {
      setInquiryLoading(false);
    }
  }

  return (
    <div className="one-page-stack">
      {/* SECTION 1: Hero & 4-Step Eco-Action Certificate Studio */}
      <GuidedEcoFlow />

      {/* SECTION 2: How ONE Works */}
      <section className="op-section card-sage" id="how-it-works">
        <div className="section-center">
          <span className="eyebrow">
            <span className="eyebrow-dot" /> How ONE Works
          </span>
          <h2 className="section-title">
            We are ONE with you, and you are <span className="serif-accent">ONE of us.</span>
          </h2>
          <p className="section-desc">
            A simple daily eco-habit funded by Trade-License Verified brands — 100% free for
            individuals, with transparent rewards and zero paywalls.
          </p>
        </div>

        <div className="steps-grid">
          <div className="step-card">
            <div className="step-num tnum">01</div>
            <h3>Capture Your Eco-Action</h3>
            <p>
              Clean your desk, tidy a park, pick up litter, or plant a tree. Upload your photo and
              dedicate <strong>5 free zero-watermark certificates</strong> featuring your action.
            </p>
          </div>
          <div className="step-card">
            <div className="step-num tnum">02</div>
            <h3>Watch 7 Verified Videos</h3>
            <p>
              Complete 7 short, Trade-License Verified planet &amp; brand videos daily to earn{" "}
              <strong>1.00 AED/day</strong> (clears in 48 hours) plus a Daily Drop entry.
            </p>
          </div>
          <div className="step-card">
            <div className="step-num tnum">03</div>
            <h3>Redeem 0-Fee Credit or Cash</h3>
            <p>
              At <strong>60.00 AED</strong>, redeem <strong>60 AED Full Credit (0 AED Fee)</strong> at
              verified sustainable vendors, or withdraw <strong>55 AED Cash</strong> (5 AED eco &amp;
              transfer fee).
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 2B: Plantone Social Zone (Nature, Tidiness, Daily Earnings & Winners) */}
      <section className="op-section card-surface" id="plantone">
        <div className="op-section-head" style={{ marginBottom: 18 }}>
          <div>
            <span className="eyebrow">
              <span className="eyebrow-dot" /> Plantone · Social by ONE
            </span>
            <h2 className="section-title" style={{ marginBottom: 6 }}>
              Share what you did for <span className="serif-accent">nature &amp; tidiness.</span>
            </h2>
            <p className="op-sub">
              Plantone is ONE&apos;s community zone — see real daily actions, what members earned
              today, and who won today&apos;s 8:00 PM Daily Golden Drop prize.
            </p>
          </div>
        </div>

        <PlantoneFeed compact />
      </section>

      {/* SECTION 3: Trade-License Verified Sustainable Vendors */}
      <section className="op-section card-surface" id="vendors">
        <div className="op-section-head">
          <div>
            <span className="eyebrow">
              <span className="eyebrow-dot" /> Trade-License Verified Directory
            </span>
            <h2 className="section-title" style={{ marginBottom: 6 }}>
              Verified sustainable &amp; local partners
            </h2>
            <p className="op-sub">
              Every listed vendor has a verified UAE Trade License. Use your 60 AED balance with{" "}
              <strong>0 AED Fee</strong> at participating partners.
            </p>
          </div>
          <select
            aria-label="Filter vendors by city"
            className="input op-city-select"
            value={vendorCity}
            onChange={(e) => setVendorCity(e.target.value)}
          >
            <option value="All Cities">All UAE Cities</option>
            {LOCALE_MAP.AE.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="action-chips" style={{ marginBottom: 18 }}>
          {VENDOR_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className="action-chip"
              aria-pressed={vendorCategory === cat}
              onClick={() => setVendorCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="vendor-grid">
          {filteredVendors.map((v) => (
            <article key={v.id} className="vendor-card">
              <div className="vendor-card-top">
                <span className="verified-badge">✓ Trade-License Verified</span>
                <span className="vendor-city">{v.city}</span>
              </div>
              <h3>{v.name}</h3>
              <p className="vendor-desc">{v.description}</p>
              <div className="vendor-meta-row">
                <strong className="tnum">{v.priceDisplay}</strong>
                {v.acceptsZeroFeeCredit && (
                  <span className="zero-fee-tag">60 AED · 0-Fee Credit</span>
                )}
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm btn-block"
                onClick={() => handleVendorClick(v.id, v.outboundUrl)}
              >
                {v.ctaLabel} →
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION 4: Transparent Eco-Wallet & 8:00 PM Daily Golden Drop */}
      <section className="op-section" id="rewards">
        <div className="rewards-split">
          {/* Left: Eco-Wallet */}
          <div className="op-card">
            <span className="eyebrow">
              <span className="eyebrow-dot" /> Transparent Eco-Wallet
            </span>
            <h2 style={{ margin: "10px 0 8px", fontSize: 24 }}>
              Clear rules from Day 1
            </h2>
            <p className="op-sub" style={{ marginBottom: 18 }}>
              Track every confirmed, pending (48h verification), and redeemed entry in an immutable
              ledger. Unlock a Day 15–20 micro-voucher (15–20 AED) before your 60 AED goal.
            </p>

            <div className="wallet-summary-box">
              <div>
                <span className="wallet-label">Confirmed Balance</span>
                <div className="wallet-big tnum">{formatMoney(confirmedCents, locale)}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <span className="wallet-label">Pending (48h)</span>
                <div className="wallet-pending-val tnum">+{formatMoney(pendingCents, locale)}</div>
              </div>
            </div>

            <div className="wallet-progress-track" style={{ marginBottom: 14 }}>
              <div className="wallet-progress-fill" style={{ width: `${walletPct}%` }} />
            </div>

            <div className="dual-payout-mini">
              <div className="dual-mini-item">
                <strong>60 AED Vendor Credit</strong>
                <span>0 AED Fee · Instant voucher code</span>
              </div>
              <div className="dual-mini-item">
                <strong>55 AED Cash Payout</strong>
                <span>5 AED Eco &amp; Transfer Fee · KYC required</span>
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
              {authenticated ? (
                <Link href="/wallet" className="btn btn-primary">
                  Open Full Wallet &amp; Ledger →
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => openAuth("signup")}
                  >
                    Create Free Account →
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => openAuth("demo")}
                  >
                    Try Demo Wallet
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Right: Daily Golden Drop */}
          <div className="op-card op-card-dark">
            <span className="eyebrow" style={{ background: "rgba(255,255,255,0.1)", color: "#e2f5ff" }}>
              <span className="eyebrow-dot" /> Daily Golden Drop · {city}
            </span>
            <h2 style={{ margin: "10px 0 8px", fontSize: 24, color: "#fff" }}>
              100% OFF Local Food (up to 50 AED)
            </h2>
            <p style={{ margin: "0 0 18px", fontSize: 14, color: "#cbd5e1", lineHeight: 1.55 }}>
              1 verified winner every evening at <strong>8:00 PM UAE time</strong>. Complete your 7
              daily videos for 1 entry, or gift a certificate to earn <strong>+5x Golden Tickets</strong>{" "}
              when your friend verifies.
            </p>

            <div className="drop-countdown-row">
              <div className="drop-time-cell">
                <strong className="tnum">{String(countdown.hours).padStart(2, "0")}</strong>
                <span>Hrs</span>
              </div>
              <div className="drop-time-cell">
                <strong className="tnum">{String(countdown.minutes).padStart(2, "0")}</strong>
                <span>Min</span>
              </div>
              <div className="drop-time-cell">
                <strong className="tnum">{String(countdown.seconds).padStart(2, "0")}</strong>
                <span>Sec</span>
              </div>
              <div className="drop-tickets-cell">
                <strong className="tnum">{goldenTickets}</strong>
                <span>Your Tickets</span>
              </div>
            </div>

            <div className="winners-mini-list">
              <div className="winners-mini-label">Recent Verified UAE Winners</div>
              {RECENT_UAE_WINNERS.slice(0, 3).map((w) => (
                <div key={w.name + w.ago} className="winner-mini-row">
                  <span>
                    <strong>{w.name}</strong> · {w.city}
                  </span>
                  <span>
                    {w.value} · {w.vendor}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 16 }}>
              <Link href="/drop" className="btn btn-light-pill">
                View Daily Drop &amp; Claim Rules →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: For Brands & Sponsors */}
      <section className="op-section card-surface" id="brands">
        <div className="section-center">
          <span className="eyebrow">
            <span className="eyebrow-dot" /> For Brands &amp; Sustainable Sponsors
          </span>
          <h2 className="section-title">100% guaranteed full-view video campaigns</h2>
          <p className="section-desc">
            Fund real daily eco-actions across the UAE. Every package includes anti-skip full-view
            verification, a mandatory 5-second Follow / Offer / Poll card, and Trade-License
            Verified Directory placement.
          </p>
        </div>

        <div className="brand-pkg-grid">
          {PHASE1_B2B_PACKAGES.map((pkg) => {
            const active = selectedPkg === pkg.id;
            return (
              <div
                key={pkg.id}
                className={`brand-pkg-card ${active ? "is-selected" : ""}`}
                onClick={() => setSelectedPkg(pkg.id)}
              >
                <div className="brand-pkg-top">
                  <span className="cert-free-tag">{pkg.badge}</span>
                  <span style={{ fontSize: 12, color: "var(--slate)" }}>{pkg.duration} video</span>
                </div>
                <h3>{pkg.name}</h3>
                <div className="brand-pkg-price tnum">{pkg.priceAed.toLocaleString()} AED</div>
                <div className="brand-pkg-views tnum">
                  {pkg.guaranteedViews.toLocaleString()} guaranteed full views
                </div>
                <p>{pkg.highlight}</p>
              </div>
            );
          })}
        </div>

        <div className="brand-inquiry-box">
          <div>
            <h3 style={{ margin: "0 0 6px" }}>Request a Brand Campaign &amp; Trade-License Review</h3>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--slate)" }}>
              Submit your company details below or open the{" "}
              <Link href="/partner" className="text-link">
                Brand Partner Portal →
              </Link>
            </p>
          </div>

          {inquiryDone ? (
            <div className="inquiry-success">
              ✓ Inquiry received! Our UAE partnerships team will reach out with your Trade-License
              onboarding link.
            </div>
          ) : (
            <form className="brand-inquiry-form" onSubmit={handleBrandInquiry}>
              <input
                className="input"
                type="text"
                placeholder="Company Name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
              />
              <input
                className="input"
                type="text"
                placeholder="Work Email or WhatsApp"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                required
              />
              <select
                className="input"
                value={brandCity}
                onChange={(e) => setBrandCity(e.target.value)}
              >
                {LOCALE_MAP.AE.cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn btn-primary" disabled={inquiryLoading}>
                {inquiryLoading ? "Sending..." : "Request Onboarding →"}
              </button>
            </form>
          )}
          {inquiryError && <p className="form-error">{inquiryError}</p>}
        </div>
      </section>

      {/* SECTION 6: Optional $1 Token of Gratitude & Eco-Friendly Keepsakes */}
      <section className="op-section card-surface" id="token-of-gift">
        <div className="section-center">
          <span className="eyebrow">
            <span className="eyebrow-dot" /> 100% Optional · Zero Pressure
          </span>
          <h2 className="section-title">A small token of appreciation</h2>
          <p className="section-desc">
            We work hard to keep ONE free for everyone. <strong>We never ask anything from you</strong>{" "}
            — if our effort inspires you, you can optionally offer a $1 token of gratitude or choose
            an eco-friendly keepsake.
          </p>
        </div>

        <div className="token-strip">
          <div>
            <h3>Send a $1 token of gratitude</h3>
            <p>Every small gesture helps keep free eco-certificates running for our whole community.</p>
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
            <button type="button" className="btn btn-primary" onClick={() => setGiftOpen(true)}>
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
    </div>
  );
}
