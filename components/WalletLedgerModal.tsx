"use client";

import React, { useState } from "react";
import { formatMoney, type LocaleConfig } from "@/lib/localization";

export interface LedgerEntry {
  id: string;
  amount_cents: number;
  currency: string;
  source_type: string;
  status: "pending" | "confirmed" | "reversed";
  external_tx_id: string;
  clear_at: string;
  created_at: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  locale: LocaleConfig;
  confirmedCents: number;
  pendingCents: number;
  ledger: LedgerEntry[];
  userId: string;
  phoneVerified: boolean;
  kycVerified: boolean;
  onOpenOtp: () => void;
  onRefreshWallet: () => void;
}

export default function WalletLedgerModal({
  open,
  onClose,
  locale,
  confirmedCents,
  pendingCents,
  ledger,
  userId,
  phoneVerified,
  kycVerified,
  onOpenOtp,
  onRefreshWallet
}: Props) {
  const [payoutMethod, setPayoutMethod] = useState("bank_uae");
  const [destination, setDestination] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  if (!open) return null;

  const pct = Math.min(100, Math.round((confirmedCents / locale.minWithdrawalCents) * 100));
  const microUnlocked = confirmedCents >= locale.microMilestoneMinCents;
  const cashUnlocked = confirmedCents >= locale.minWithdrawalCents;

  async function handleRequestPayout(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!phoneVerified) {
      onOpenOtp();
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/payouts/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, payoutMethod, destination })
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Withdrawal request could not be completed." });
      } else {
        setFeedback({ type: "ok", text: data.message || "Withdrawal queued!" });
        setDestination("");
        onRefreshWallet();
      }
    } catch {
      setFeedback({ type: "err", text: "Network error while requesting payout." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="one-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="wallet-modal-title">
      <div className="one-modal-card">
        <button type="button" className="one-modal-close" onClick={onClose} aria-label="Close wallet ledger">
          ×
        </button>

        <span className="eyebrow" style={{ marginBottom: 10 }}>
          <span className="eyebrow-dot" /> Immutable Wallet &amp; Ledger
        </span>
        <h2 id="wallet-modal-title" style={{ margin: "0 0 6px" }}>
          Your {locale.countryName} Eco-Wallet
        </h2>
        <p style={{ margin: "0 0 16px", fontSize: 14, color: "var(--slate)" }}>
          Every server-verified daily ad completion credits{" "}
          <strong>{formatMoney(locale.dailyRewardCents, locale)}/day</strong> into your 48-hour Pending
          Ledger before clearing to Confirmed.
        </p>

        <div className="wallet-card" style={{ marginTop: 0 }}>
          <div className="wallet-card-head">
            <div>
              <div style={{ fontSize: 12, color: "var(--slate)" }}>Confirmed Balance</div>
              <div className="wallet-balance-big tnum">
                {formatMoney(confirmedCents, locale)} / {formatMoney(locale.minWithdrawalCents, locale)}
              </div>
            </div>
            <span className="wallet-pending-chip tnum">
              +{formatMoney(pendingCents, locale)} Pending (verifies in 48h)
            </span>
          </div>
          <div className="wallet-progress-track">
            <div className="wallet-progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="wallet-milestone-note">
            <strong>Early Trust Milestone (Day 15–20 · 15–20 AED):</strong>{" "}
            {microUnlocked
              ? "Unlocked! You can redeem an instant 15–20 AED micro-voucher or keep saving toward 60 AED."
              : "Reach 15–20 AED confirmed to unlock a small instant micro-redemption voucher, while 60 AED unlocks full cash / bank / crypto withdrawal."}
          </div>
        </div>

        <form onSubmit={handleRequestPayout} style={{ marginTop: 18 }}>
          <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>
            Cash / Bank / Crypto Withdrawal (60 AED Minimum + KYC)
          </h3>
          <div className="wiz-row-2">
            <div className="field">
              <label htmlFor="payout-method">Method</label>
              <select
                id="payout-method"
                className="input"
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value)}
              >
                <option value="bank_uae">UAE Bank Transfer (IBAN)</option>
                <option value="crypto_usdc">USDC (Polygon / Base)</option>
                <option value="instant_voucher">Micro-Voucher (15–20 AED)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="payout-dest">IBAN / Wallet Address</label>
              <input
                id="payout-dest"
                className="input"
                type="text"
                placeholder="AE07 0331 ... or 0x..."
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || (!cashUnlocked && payoutMethod !== "instant_voucher")}
            >
              {submitting ? "Checking server ledger..." : "Request Withdrawal"}
            </button>
            <span style={{ fontSize: 12.5, color: "var(--slate)" }}>
              Phone OTP: <strong>{phoneVerified ? "Verified ✓" : "Required"}</strong> · KYC:{" "}
              <strong>{kycVerified ? "Verified ✓" : "Required at 60 AED"}</strong>
            </span>
          </div>
          {feedback && (
            <p
              style={{
                marginTop: 10,
                fontSize: 13,
                color: feedback.type === "ok" ? "#066e48" : "#b42318"
              }}
            >
              {feedback.text}
            </p>
          )}
        </form>

        <div style={{ marginTop: 22 }}>
          <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>Immutable Transaction Ledger</h3>
          {ledger.length === 0 ? (
            <p style={{ fontSize: 13.5, color: "var(--slate)" }}>
              No transactions yet. Complete your daily eco-action and server-verified ad to see your first{" "}
              <strong>+{formatMoney(locale.dailyRewardCents, locale)}</strong> Pending entry.
            </p>
          ) : (
            <div className="ledger-list">
              {ledger.map((row) => (
                <div className="ledger-row" key={row.id}>
                  <div>
                    <strong style={{ textTransform: "capitalize" }}>
                      {row.source_type.replace(/_/g, " ")}
                    </strong>
                    <div style={{ fontSize: 11.5, color: "var(--slate)" }}>
                      TX: {row.external_tx_id} ·{" "}
                      {row.status === "pending"
                        ? `Clears ${new Date(row.clear_at).toLocaleDateString()}`
                        : new Date(row.created_at).toLocaleDateString()}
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
    </div>
  );
}
