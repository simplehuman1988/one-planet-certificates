"use client";

import React, { useState } from "react";
import { B2B_PACKAGES, LOCALE_MAP } from "@/lib/localization";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function B2bSponsorsModal({ open, onClose }: Props) {
  const [selectedPkg, setSelectedPkg] = useState<string>(B2B_PACKAGES[1].id);
  const [companyName, setCompanyName] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [city, setCity] = useState("Dubai");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/b2b/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName,
          contactInfo,
          packageId: selectedPkg,
          city
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setResult({ type: "err", text: data.error || "Could not submit inquiry." });
      } else {
        setResult({ type: "ok", text: data.message });
        setCompanyName("");
        setContactInfo("");
      }
    } catch {
      setResult({ type: "err", text: "Network error submitting inquiry." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="one-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="b2b-modal-title">
      <div className="one-modal-card is-wide">
        <button type="button" className="one-modal-close" onClick={onClose} aria-label="Close Sponsor modal">
          ×
        </button>

        <span className="eyebrow" style={{ marginBottom: 10 }}>
          <span className="eyebrow-dot" /> For Brands · Sponsor &amp; Guaranteed Views
        </span>
        <h2 id="b2b-modal-title" style={{ margin: "0 0 6px" }}>
          100% Guaranteed Full-View Sponsorships
        </h2>
        <p style={{ margin: 0, fontSize: 14.5, color: "var(--slate)" }}>
          Fund daily verified eco-actions in the UAE. Every single view is server-verified to 100%
          completion by real Phone-OTP-verified residents.
        </p>

        <div className="b2b-grid" role="radiogroup" aria-label="Choose sponsor package">
          {B2B_PACKAGES.map((pkg) => {
            const active = selectedPkg === pkg.id;
            return (
              <button
                key={pkg.id}
                type="button"
                className={`b2b-pkg ${active ? "is-selected" : ""}`}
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
                <p style={{ margin: "8px 0 0", fontSize: 12.5, color: "var(--slate)" }}>
                  {pkg.highlight}
                </p>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="wiz-row-2">
            <div className="field">
              <label htmlFor="b2b-company">Company Name</label>
              <input
                id="b2b-company"
                className="input"
                type="text"
                placeholder="e.g., Green Bowl Kitchen LLC"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="b2b-contact">Work Email or WhatsApp</label>
              <input
                id="b2b-contact"
                className="input"
                type="text"
                placeholder="marketing@brand.ae or +971..."
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="wiz-row-2">
            <div className="field">
              <label htmlFor="b2b-package">Selected Package</label>
              <select
                id="b2b-package"
                className="input"
                value={selectedPkg}
                onChange={(e) => setSelectedPkg(e.target.value)}
              >
                {B2B_PACKAGES.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name} ({pkg.duration}) — {pkg.priceAed.toLocaleString()} AED ({pkg.guaranteedViews.toLocaleString()} views)
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="b2b-city">Target City</label>
              <select
                id="b2b-city"
                className="input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                {LOCALE_MAP.AE.cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="All UAE">All UAE Cities</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
            {submitting ? "Submitting sponsor inquiry..." : "Reserve Guaranteed Full Views →"}
          </button>

          {result && (
            <p
              style={{
                marginTop: 12,
                fontSize: 13.5,
                color: result.type === "ok" ? "#066e48" : "#b42318",
                textAlign: "center"
              }}
            >
              {result.text}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
