"use client";

import React from "react";
import Link from "next/link";
import PlantoneFeed from "@/components/PlantoneFeed";

export default function PlantonePage() {
  return (
    <div className="one-page-stack" style={{ paddingTop: 12 }}>
      <section className="op-section card-sage">
        <div className="section-center" style={{ marginBottom: 22 }}>
          <span className="eyebrow">
            <span className="eyebrow-dot" /> Plantone · Social by ONE
          </span>
          <h1 className="section-title" style={{ fontSize: "clamp(2rem, 4vw, 3rem)" }}>
            Real actions for <span className="serif-accent">nature, tidiness &amp; daily wins.</span>
          </h1>
          <p className="section-desc">
            Plantone is the social community inside ONE — share what you cleaned or planted, track
            what members earned today, and celebrate every verified Daily Golden Drop winner.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 14 }}>
            <Link href="/#studio" className="btn btn-outline btn-sm">
              ← Create Free Eco-Certificate
            </Link>
            <Link href="/drop" className="btn btn-soft btn-sm">
              View 8:00 PM Daily Drop
            </Link>
          </div>
        </div>

        <PlantoneFeed />
      </section>
    </div>
  );
}
