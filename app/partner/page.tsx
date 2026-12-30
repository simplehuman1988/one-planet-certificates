"use client";

import React, { useEffect, useState } from "react";
import { PHASE1_B2B_PACKAGES } from "@/lib/phase1-data";
import { LOCALE_MAP } from "@/lib/localization";

interface LicenseRecord {
  id: string;
  companyName: string;
  licenseNumber: string;
  status: "pending" | "verified" | "rejected";
}

interface CampaignRecord {
  id: string;
  companyName: string;
  videoTitle: string;
  city: string;
  deliveredViews: number;
  guaranteedCap: number;
  clicks: number;
  pollVotesA: number;
  pollVotesB: number;
  status: string;
}

export default function PartnerPortalPage() {
  const [licenses, setLicenses] = useState<LicenseRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);

  // Step 1: Trade License Form
  const [companyName, setCompanyName] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [issuingAuthority, setIssuingAuthority] = useState("Dubai DET");
  const [expiryDate, setExpiryDate] = useState("2027-12-31");
  const [industry, setIndustry] = useState("Sustainable Products");
  const [fileName, setFileName] = useState("trade-license.pdf");
  const [licMsg, setLicMsg] = useState("");

  // Step 2 & 3: Package & Campaign Builder
  const [selectedPkg, setSelectedPkg] = useState<string>(PHASE1_B2B_PACKAGES[1].id);
  const [videoTitle, setVideoTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [targetCity, setTargetCity] = useState("Dubai");
  const [ctaType, setCtaType] = useState<"follow" | "offer" | "poll">("follow");
  const [campMsg, setCampMsg] = useState("");

  async function loadPartnerData() {
    const res = await fetch("/api/partner/verify-license");
    if (!res.ok) return;
    const data = await res.json();
    setLicenses(data.licenses || []);
    setCampaigns(data.campaigns || []);
  }

  useEffect(() => {
    loadPartnerData();
  }, []);

  const hasVerifiedLicense = licenses.some((l) => l.status === "verified");
  const latestLicense = licenses[0];

  async function handleSubmitLicense(e: React.FormEvent) {
    e.preventDefault();
    setLicMsg("");
    const res = await fetch("/api/partner/verify-license", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyName,
        licenseNumber,
        issuingAuthority,
        expiryDate,
        industry,
        fileName
      })
    });
    const data = await res.json();
    setLicMsg(data.message || data.error || "");
    if (res.ok) loadPartnerData();
  }

  async function handleSubmitCampaign(e: React.FormEvent) {
    e.preventDefault();
    setCampMsg("");
    const res = await fetch("/api/partner/verify-license", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyName: latestLicense?.companyName || companyName,
        packageId: selectedPkg,
        videoTitle,
        videoUrl,
        city: targetCity,
        ctaType
      })
    });
    const data = await res.json();
    setCampMsg(data.message || data.error || "");
    if (res.ok) {
      setVideoTitle("");
      setVideoUrl("");
      loadPartnerData();
    }
  }

  const roi = campaigns[0];
  const roiPct = roi
    ? Math.min(100, Math.round((roi.deliveredViews / Math.max(1, roi.guaranteedCap)) * 100))
    : 0;

  return (
    <section className="hero-band" aria-label="Brand & Influencer Video Drop Portal">
      <div className="hero-ambient" aria-hidden="true" />

      <div className="hero-center-head">
        <span className="eyebrow">
          <span className="eyebrow-dot" /> For Brands &amp; Influencers · 100% Guaranteed Full Views
        </span>
        <h1>Sponsor Daily Videos &amp; Verified Directory</h1>
        <p>
          Verify your UAE Trade License once, pick a guaranteed full-view package, and reach real
          Phone-OTP-verified residents with anti-skip enforcement.
        </p>
      </div>

      <div style={{ maxWidth: 980, margin: "0 auto", display: "grid", gap: 22 }}>
        {/* Step 1: Trade-License Verification Banner & Form */}
        <form className="hub-card" onSubmit={handleSubmitLicense}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div>
              <span className="cert-free-tag">Step 1 · Required Before Publishing</span>
              <h3 style={{ marginTop: 8 }}>Trade-License Verification</h3>
            </div>
            <span className={hasVerifiedLicense ? "verified-badge" : "wallet-pending-chip"}>
              Status: {hasVerifiedLicense ? "Verified ✓" : "Pending Admin Review"}
            </span>
          </div>

          <div className="wiz-row-2">
            <div className="field">
              <label htmlFor="p-comp">Company Name</label>
              <input
                id="p-comp"
                className="input"
                type="text"
                placeholder="e.g., Green Bowl Kitchen LLC"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="p-lic">Trade License Number</label>
              <input
                id="p-lic"
                className="input"
                type="text"
                placeholder="e.g., DED-948210"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="wiz-row-2">
            <div className="field">
              <label htmlFor="p-auth">Issuing Authority</label>
              <input
                id="p-auth"
                className="input"
                type="text"
                value={issuingAuthority}
                onChange={(e) => setIssuingAuthority(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="p-exp">Expiry Date</label>
              <input
                id="p-exp"
                className="input"
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="wiz-row-2">
            <div className="field">
              <label htmlFor="p-ind">Industry Category</label>
              <select
                id="p-ind"
                className="input"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
              >
                <option value="Sustainable Products">Sustainable Products</option>
                <option value="ESG Services">ESG Services</option>
                <option value="Eco-Certifications">Eco-Certifications</option>
                <option value="Local Food Partners">Local Food Partners</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="p-file">Upload Trade License (PDF / Image)</label>
              <input
                id="p-file"
                className="input"
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setFileName(e.target.files?.[0]?.name || "trade-license.pdf")}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary">
            Submit Trade License for Verification →
          </button>
          {licMsg && <p style={{ fontSize: 13.5, color: "#066e48", margin: 0 }}>{licMsg}</p>}
        </form>

        {/* Step 2: 4-Tier Package Selector */}
        <div className="hub-card">
          <div>
            <span className="cert-free-tag">Step 2 · Guaranteed Full-View Pricing</span>
            <h3 style={{ marginTop: 8 }}>Choose Your Video Drop Package</h3>
          </div>

          <div className="b2b-grid" style={{ margin: "6px 0 0" }}>
            {PHASE1_B2B_PACKAGES.map((pkg) => (
              <button
                key={pkg.id}
                type="button"
                className={`b2b-pkg ${selectedPkg === pkg.id ? "is-selected" : ""}`}
                onClick={() => setSelectedPkg(pkg.id)}
              >
                <div className="b2b-pkg-top">
                  <strong>
                    {pkg.name} ({pkg.duration})
                  </strong>
                  <span className="cert-free-tag">{pkg.badge}</span>
                </div>
                <div className="b2b-price tnum">{pkg.priceAed.toLocaleString()} AED</div>
                <div className="b2b-views tnum">
                  {pkg.guaranteedViews.toLocaleString()} guaranteed full views
                </div>
                <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "var(--slate)" }}>
                  {pkg.highlight}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Step 3: Campaign & Listing Builder (locked until Trade License is verified) */}
        <form className="hub-card" onSubmit={handleSubmitCampaign}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div>
              <span className="cert-free-tag">Step 3 · Campaign &amp; Directory Listing Builder</span>
              <h3 style={{ marginTop: 8 }}>Configure Your 5-Second Client Benefit Card</h3>
            </div>
            {!hasVerifiedLicense && (
              <span className="wallet-pending-chip">Locked until Trade License is Verified</span>
            )}
          </div>

          <div className="wiz-row-2">
            <div className="field">
              <label htmlFor="c-title">Video Title</label>
              <input
                id="c-title"
                className="input"
                type="text"
                placeholder="e.g., Plastic-Free Morning Routine"
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="c-url">Video URL (MP4 / Cloud Link)</label>
              <input
                id="c-url"
                className="input"
                type="url"
                placeholder="https://..."
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
              />
            </div>
          </div>

          <div className="wiz-row-2">
            <div className="field">
              <label htmlFor="c-city">Target City</label>
              <select
                id="c-city"
                className="input"
                value={targetCity}
                onChange={(e) => setTargetCity(e.target.value)}
              >
                {LOCALE_MAP.AE.cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="c-cta">5-Second Benefit Card CTA</label>
              <select
                id="c-cta"
                className="input"
                value={ctaType}
                onChange={(e) => setCtaType(e.target.value as "follow" | "offer" | "poll")}
              >
                <option value="follow">One-Tap Follow @Creator / Brand</option>
                <option value="offer">View Verified Directory Offer</option>
                <option value="poll">1-Question 2-Option Micro-Poll</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={!hasVerifiedLicense}
          >
            {hasVerifiedLicense ? "Publish to Video Moderation Queue →" : "Verify Trade License First"}
          </button>
          {campMsg && <p style={{ fontSize: 13.5, color: "#066e48", margin: 0 }}>{campMsg}</p>}
        </form>

        {/* Live ROI Dashboard */}
        {roi && (
          <div className="hub-card">
            <span className="verified-badge" style={{ width: "fit-content" }}>
              Live ROI Dashboard
            </span>
            <h3>
              {roi.companyName} — {roi.videoTitle}
            </h3>
            <div className="wallet-progress-track" style={{ height: 12 }}>
              <div className="wallet-progress-fill" style={{ width: `${roiPct}%` }} />
            </div>
            <div className="hub-grid-3" style={{ marginTop: 6 }}>
              <div className="wallet-milestone-note">
                <div>Delivered / Guaranteed Views</div>
                <strong className="tnum" style={{ fontSize: 17 }}>
                  {roi.deliveredViews.toLocaleString()} / {roi.guaranteedCap.toLocaleString()} ({roiPct}%)
                </strong>
              </div>
              <div className="wallet-milestone-note">
                <div>Total Follow / Offer Clicks</div>
                <strong className="tnum" style={{ fontSize: 17 }}>
                  {roi.clicks.toLocaleString()} clicks
                </strong>
              </div>
              <div className="wallet-milestone-note">
                <div>Micro-Poll Breakdown ({roi.city})</div>
                <strong className="tnum" style={{ fontSize: 15 }}>
                  Option A: {roi.pollVotesA} · Option B: {roi.pollVotesB}
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
