"use client";

import React, { useMemo, useState } from "react";
import { VERIFIED_VENDORS } from "@/lib/phase1-data";

const CATEGORIES = [
  "All",
  "Sustainable Products",
  "ESG Services",
  "Eco-Certifications",
  "Local Food Partners"
] as const;

const CITIES = ["All UAE", "Dubai", "Abu Dhabi", "Sharjah"] as const;

export default function DirectoryPage() {
  const [category, setCategory] = useState<string>("All");
  const [cityFilter, setCityFilter] = useState<string>("All UAE");
  const [clickedId, setClickedId] = useState<string>("");

  const filtered = useMemo(() => {
    return VERIFIED_VENDORS.filter((v) => {
      const matchCat = category === "All" || v.category === category;
      const matchCity = cityFilter === "All UAE" || v.city === cityFilter;
      return matchCat && matchCity;
    });
  }, [category, cityFilter]);

  function handleOutboundClick(vendorId: string, url: string) {
    setClickedId(vendorId);
    fetch("/api/directory/track-click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vendorId })
    }).catch(() => {});
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <section className="hero-band" aria-label="Trade-License Verified Sustainable & ESG Directory">
      <div className="hero-ambient" aria-hidden="true" />

      <div className="hero-center-head">
        <span className="eyebrow">
          <span className="eyebrow-dot" /> Trade-License Verified Directory · UAE
        </span>
        <h1>
          Sustainable Products, ESG Services &amp; <span className="serif-accent">Local Food Partners</span>
        </h1>
        <p>
          Every business listed here is manually Trade-License Verified by ONE. Redeem your{" "}
          <strong>60 AED balance with 0 AED Fee</strong> at participating vendors — no middleman markup.
        </p>
      </div>

      {/* Category & City Filter Bar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          justifyContent: "center",
          alignItems: "center",
          marginTop: 20
        }}
      >
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className="fd-tab"
            aria-pressed={category === cat}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}

        <select
          aria-label="Filter by City"
          className="input"
          style={{ width: "auto", padding: "8px 12px" }}
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
        >
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Filterable Vendor Card Grid */}
      <div className="vendor-grid">
        {filtered.map((vendor) => (
          <article className="vendor-card" key={vendor.id}>
            <div style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                <span className="verified-badge">✓ Trade-License Verified by ONE</span>
                {vendor.acceptsZeroFeeCredit && (
                  <span className="zero-fee-tag">Accepts 60 AED 0-Fee Credit</span>
                )}
              </div>

              <div>
                <h3 style={{ margin: "0 0 4px", fontSize: 18 }}>{vendor.name}</h3>
                <div style={{ fontSize: 12, color: "var(--slate)" }}>
                  {vendor.category} · {vendor.city} · License {vendor.tradeLicenseNo}
                </div>
              </div>

              <p style={{ margin: 0, fontSize: 13.5, color: "#384454", lineHeight: 1.55 }}>
                {vendor.description}
              </p>

              <div style={{ fontSize: 13, fontWeight: 700, color: "#08182c" }}>{vendor.priceDisplay}</div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => handleOutboundClick(vendor.id, vendor.outboundUrl)}
            >
              {clickedId === vendor.id ? "Opening Partner →" : vendor.ctaLabel}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
