"use client";

import React, { useMemo, useState } from "react";
import { useOneApp } from "@/components/OneAppContext";
import { formatMoney } from "@/lib/localization";
import { VERIFIED_VENDORS } from "@/lib/phase1-data";

const ZERO_FEE_VENDORS = VERIFIED_VENDORS.filter((v) => v.acceptsZeroFeeCredit);

export default function WalletPage() {
  const {
    locale,
    userId,
    phoneVerified,
    kycVerified,
    confirmedCents,
    pendingCents,
    ledger,
    setOtpOpen,
    refreshWallet
  } = useOneApp();

  const [iban, setIban] = useState("");
  const [selectedVendorId, setSelectedVendorId] = useState(ZERO_FEE_VENDORS[0]?.id || "");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "confirmed" | "reversed">("all");
  const [busy, setBusy] = useState<"cash" | "credit" | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [revealedCreditCode, setRevealedCreditCode] = useState<string>("");

  const pct = Math.min(100, Math.round((confirmedCents / locale.minWithdrawalCents) * 100));
  const unlocked60 = confirmedCents >= 6000;

  const filteredLedger = useMemo(() => {
    if (filterStatus === "all") return ledger;
    return ledger.filter((r) => r.status === filterStatus);
  }, [ledger, filterStatus]);

  async function handleCashOut(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!phoneVerified) {
      setOtpOpen(true);
      return;
    }
    setBusy("cash");
    try {
      const res = await fetch("/api/payouts/request-cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, destination: iban })
      });
      const data = await res.json();
      if (!res.ok) setFeedback({ type: "err", text: data.error || "Cash withdrawal failed." });
      else {
        setFeedback({ type: "ok", text: data.message });
        setIban("");
        await refreshWallet();
      }
    } catch {
      setFeedback({ type: "err", text: "Network error submitting cash withdrawal." });
    } finally {
      setBusy(null);
    }
  }

  async function handleVendorCredit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!phoneVerified) {
      setOtpOpen(true);
      return;
    }
    setBusy("credit");
    try {
      const res = await fetch("/api/payouts/redeem-vendor-credit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, vendorId: selectedVendorId })
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Vendor credit redemption failed." });
      } else {
        setRevealedCreditCode(data.creditCode);
        setFeedback({
          type: "ok",
          text: `60.00 AED (0 AED Fee) credit unlocked for ${data.vendorName}!`
        });
        await refreshWallet();
      }
    } catch {
      setFeedback({ type: "err", text: "Network error redeeming vendor credit." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="hero-band" aria-label="Transparent Ledger & Dual 60 AED Withdrawal">
      <div className="hero-ambient" aria-hidden="true" />

      <div className="hero-center-head">
        <span className="eyebrow">
          <span className="eyebrow-dot" /> Immutable Ledger · Dual 60 AED Withdrawal
        </span>
        <h1>Transparent Eco-Wallet</h1>
        <p>
          <strong>60 AED Earned = 55 AED Cash</strong> (5 AED Eco &amp; Transfer Fee){" "}
          <strong>OR 60 AED Full Credit (0 AED Fee)</strong> at Trade-License Verified Vendors.
        </p>
      </div>

      {/* Top Summary */}
      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <div className="dual-withdraw-grid">
          <div className="hub-card">
            <span style={{ fontSize: 12.5, color: "var(--slate)" }}>Confirmed Balance</span>
            <div className="wallet-balance-big tnum" style={{ fontSize: 30 }}>
              {formatMoney(confirmedCents, locale)}
            </div>
            <div className="wallet-progress-track">
              <div className="wallet-progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <small style={{ color: "var(--slate)" }}>
              Progress toward <strong>60.00 AED</strong> withdrawal threshold ({pct}%)
            </small>
          </div>

          <div className="hub-card">
            <span style={{ fontSize: 12.5, color: "var(--slate)" }}>Pending Balance (48h Verification)</span>
            <div className="wallet-balance-big tnum" style={{ fontSize: 30, color: "#a15c00" }}>
              +{formatMoney(pendingCents, locale)}
            </div>
            <div className="wallet-milestone-note">
              <strong>Early Trust Milestone (Day 15–20 Micro-Redemption):</strong> First-time users can
              redeem a one-time <strong>15–20 AED</strong> local verified vendor voucher before reaching
              the 60 AED withdrawal gate.
            </div>
          </div>
        </div>

        {/* Dual Withdrawal Selector */}
        <div className="dual-withdraw-grid" style={{ marginTop: 20 }}>
          {/* Card A — Cash Out (55.00 AED Net) */}
          <form className="hub-card" onSubmit={handleCashOut}>
            <div style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="cert-free-tag">Option A · Bank / Cash</span>
                <span className="wallet-pending-chip">
                  KYC: {kycVerified ? "Verified ✓" : "Required"}
                </span>
              </div>
              <h3>Cash Out (55.00 AED Net)</h3>
              <div
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: "#f8fafc",
                  border: "1px solid #e6edf3",
                  fontSize: 13,
                  display: "grid",
                  gap: 4
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Earned Balance</span>
                  <strong className="tnum">60.00 AED</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", color: "#8a4b08" }}>
                  <span>Eco &amp; Transfer Charge</span>
                  <strong className="tnum">-5.00 AED</strong>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    borderTop: "1px solid #e2e8f0",
                    paddingTop: 6,
                    marginTop: 4
                  }}
                >
                  <strong>Net Cash Payout</strong>
                  <strong className="tnum">55.00 AED</strong>
                </div>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="cash-iban">UAE IBAN / Payout Destination</label>
                <input
                  id="cash-iban"
                  className="input"
                  type="text"
                  placeholder="AE07 0331 ..."
                  value={iban}
                  onChange={(e) => setIban(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-outline btn-lg btn-block"
              disabled={busy !== null || !unlocked60 || !kycVerified}
            >
              {busy === "cash"
                ? "Verifying Ledger..."
                : !unlocked60
                ? "Unlocks at 60.00 AED Confirmed"
                : !kycVerified
                ? "Complete KYC to Withdraw 55 AED"
                : "Request 55.00 AED Net Cash Out"}
            </button>
          </form>

          {/* Card B — Verified Vendor Credit (60.00 AED • 0 AED Fee — Recommended) */}
          <form
            className="hub-card"
            style={{ border: "1.5px solid #090b0c", background: "#fafdff" }}
            onSubmit={handleVendorCredit}
          >
            <div style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="verified-badge">Option B · Recommended</span>
                <span className="zero-fee-tag">0 AED Fee</span>
              </div>
              <h3>Verified Vendor Credit (60.00 AED)</h3>
              <p>
                Keep <strong>100% of your 60.00 AED</strong> with zero transfer fee. Pick any
                participating Trade-License Verified vendor to reveal a single-use 60 AED credit code.
              </p>

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="credit-vendor">Participating Trade-License Verified Vendor</label>
                <select
                  id="credit-vendor"
                  className="input"
                  value={selectedVendorId}
                  onChange={(e) => setSelectedVendorId(e.target.value)}
                >
                  {ZERO_FEE_VENDORS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.city})
                    </option>
                  ))}
                </select>
              </div>

              {revealedCreditCode && (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: "#e6f9f1",
                    border: "1px solid #00bb7f",
                    textAlign: "center"
                  }}
                >
                  <div style={{ fontSize: 12, color: "#066e48" }}>Single-Use 60 AED Vendor Credit Code</div>
                  <strong className="tnum" style={{ fontSize: 18 }}>
                    {revealedCreditCode}
                  </strong>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              disabled={busy !== null || !unlocked60}
            >
              {busy === "credit"
                ? "Minting Single-Use Code..."
                : unlocked60
                ? "Redeem 60.00 AED (0 AED Fee) →"
                : "Unlocks at 60.00 AED Confirmed"}
            </button>
          </form>
        </div>

        {feedback && (
          <p
            style={{
              marginTop: 14,
              padding: "10px 14px",
              borderRadius: 12,
              background: feedback.type === "ok" ? "#e6f9f1" : "#fdecec",
              color: feedback.type === "ok" ? "#066e48" : "#a61e1e",
              fontSize: 13.5
            }}
          >
            {feedback.text}
          </p>
        )}

        {/* Immutable Activity Ledger */}
        <div className="hub-card" style={{ marginTop: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <h3 style={{ margin: 0 }}>Immutable Activity Ledger</h3>
            <div style={{ display: "flex", gap: 6 }}>
              {(["all", "pending", "confirmed", "reversed"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  className="fd-tab"
                  aria-pressed={filterStatus === st}
                  onClick={() => setFilterStatus(st)}
                  style={{ textTransform: "capitalize", padding: "5px 10px", fontSize: 12 }}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredLedger.length === 0 ? (
            <p style={{ color: "var(--slate)", fontSize: 13.5 }}>
              No ledger entries yet. Complete 7/7 verified videos on <strong>/watch</strong> to see your
              first <strong>+1.00 AED Pending</strong> row.
            </p>
          ) : (
            <div className="ledger-list">
              {filteredLedger.map((row) => (
                <div className="ledger-row" key={row.id}>
                  <div>
                    <strong style={{ textTransform: "capitalize" }}>
                      {row.source_type.replace(/_/g, " ")}
                    </strong>
                    <div style={{ fontSize: 11.5, color: "var(--slate)" }}>
                      {new Date(row.created_at).toLocaleDateString()} · TX {row.external_tx_id}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <strong className="tnum">
                      {row.amount_cents >= 0 ? "+" : ""}
                      {formatMoney(row.amount_cents, locale)}
                    </strong>
                    <span className={`ledger-badge is-${row.status}`}>{row.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
