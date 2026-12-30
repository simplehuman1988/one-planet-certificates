"use client";

import React, { useEffect, useState } from "react";
import { useOneApp } from "@/components/OneAppContext";

interface AdminData {
  licenses: Array<{
    id: string;
    companyName: string;
    licenseNumber: string;
    issuingAuthority: string;
    expiryDate: string;
    fileName: string;
    status: string;
  }>;
  campaigns: Array<{
    id: string;
    companyName: string;
    videoTitle: string;
    city: string;
    status: string;
  }>;
  vaultCounts: { available: number; reserved: number; claimed: number };
  vaultCodes: Array<{ id: string; vendorName: string; city: string; status: string; maskedCode: string }>;
  payoutQueue: Array<{ id: string; userId: string; netAed: number; destination: string; status: string }>;
}

export default function AdminConsolePage() {
  const { role } = useOneApp();
  const [tab, setTab] = useState<"licenses" | "videos" | "vault" | "payouts">("licenses");
  const [data, setData] = useState<AdminData | null>(null);
  const [vendorName, setVendorName] = useState("");
  const [vaultCity, setVaultCity] = useState("Dubai");
  const [secretCode, setSecretCode] = useState("");
  const [msg, setMsg] = useState("");

  async function loadAdmin() {
    const res = await fetch("/api/admin/approve-license");
    if (!res.ok) return;
    setData(await res.json());
  }

  useEffect(() => {
    loadAdmin();
  }, []);

  if (role !== "admin") {
    return (
      <section className="hero-band" style={{ textAlign: "center", padding: "80px 24px" }}>
        <h1>Admin Access Required</h1>
        <p style={{ color: "var(--slate)" }}>
          This Operations Console is role-gated to profiles with <code>role === &apos;admin&apos;</code>.
        </p>
      </section>
    );
  }

  async function handleDecision(payload: Record<string, unknown>) {
    setMsg("");
    const res = await fetch("/api/admin/approve-license", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const out = await res.json();
    if (out.message) setMsg(out.message);
    await loadAdmin();
  }

  async function handleAddVoucher(e: React.FormEvent) {
    e.preventDefault();
    await handleDecision({
      action: "add_voucher",
      vendorName,
      city: vaultCity,
      secretCode
    });
    setVendorName("");
    setSecretCode("");
  }

  return (
    <section className="hero-band" aria-label="Role-Gated Admin Operations Console">
      <div className="hero-center-head">
        <span className="eyebrow">
          <span className="eyebrow-dot" /> Operations Console · Role-Gated Admin
        </span>
        <h1>ONE Admin Workspace</h1>
      </div>

      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", marginBottom: 20 }}>
          {[
            { id: "licenses" as const, label: "1. Trade-License Queue" },
            { id: "videos" as const, label: "2. Video Moderation Queue" },
            { id: "vault" as const, label: "3. Private Voucher Vault" },
            { id: "payouts" as const, label: "4. Payout & KYC Queue" }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className="fd-tab"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {msg && (
          <p style={{ padding: 10, borderRadius: 10, background: "#e6f9f1", color: "#066e48", fontSize: 13 }}>
            {msg}
          </p>
        )}

        {tab === "licenses" && (
          <div className="hub-card">
            <h3>Trade-License Verification Queue</h3>
            <div className="ledger-list">
              {(data?.licenses || []).map((lic) => (
                <div className="ledger-row" key={lic.id}>
                  <div>
                    <strong>{lic.companyName}</strong> ({lic.licenseNumber})
                    <div style={{ fontSize: 12, color: "var(--slate)" }}>
                      {lic.issuingAuthority} · Expires {lic.expiryDate} · Doc: {lic.fileName}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span className={`ledger-badge is-${lic.status === "verified" ? "confirmed" : lic.status === "rejected" ? "reversed" : "pending"}`}>
                      {lic.status}
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        handleDecision({ action: "license_decision", id: lic.id, status: "verified" })
                      }
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        handleDecision({ action: "license_decision", id: lic.id, status: "rejected" })
                      }
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "videos" && (
          <div className="hub-card">
            <h3>Video Moderation Queue</h3>
            <div className="ledger-list">
              {(data?.campaigns || []).map((c) => (
                <div className="ledger-row" key={c.id}>
                  <div>
                    <strong>{c.videoTitle}</strong> — {c.companyName} ({c.city})
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span className="cert-free-tag">{c.status}</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        handleDecision({ action: "video_decision", id: c.id, status: "approved" })
                      }
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        handleDecision({ action: "video_decision", id: c.id, status: "paused" })
                      }
                    >
                      Pause
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        handleDecision({ action: "video_decision", id: c.id, status: "rejected" })
                      }
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "vault" && (
          <div className="hub-card">
            <h3>Private Voucher Vault (50 AED Single-Use Codes)</h3>
            <div className="hub-grid-3" style={{ marginTop: 4 }}>
              <div className="wallet-milestone-note">
                Available: <strong className="tnum">{data?.vaultCounts.available ?? 0}</strong>
              </div>
              <div className="wallet-milestone-note">
                Reserved (15m): <strong className="tnum">{data?.vaultCounts.reserved ?? 0}</strong>
              </div>
              <div className="wallet-milestone-note">
                Claimed: <strong className="tnum">{data?.vaultCounts.claimed ?? 0}</strong>
              </div>
            </div>

            <form onSubmit={handleAddVoucher} style={{ marginTop: 12 }}>
              <div className="wiz-row-2">
                <div className="field">
                  <label htmlFor="v-name">Vendor Name</label>
                  <input
                    id="v-name"
                    className="input"
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    placeholder="e.g., Green Bowl Kitchen"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="v-city">City</label>
                  <input
                    id="v-city"
                    className="input"
                    value={vaultCity}
                    onChange={(e) => setVaultCity(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="v-code">Single-Use 50 AED Secret Code</label>
                <input
                  id="v-code"
                  className="input"
                  value={secretCode}
                  onChange={(e) => setSecretCode(e.target.value)}
                  placeholder="e.g., GBK-50-X9K2"
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Add to Private Vault →
              </button>
            </form>

            <div className="ledger-list">
              {(data?.vaultCodes || []).map((v) => (
                <div className="ledger-row" key={v.id}>
                  <span>
                    <strong>{v.vendorName}</strong> ({v.city}) · <code>{v.maskedCode}</code>
                  </span>
                  <span className="cert-free-tag">{v.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "payouts" && (
          <div className="hub-card">
            <h3>Payout (55 AED Net) &amp; KYC Queue</h3>
            {(data?.payoutQueue || []).length === 0 ? (
              <p style={{ color: "var(--slate)", fontSize: 13.5 }}>
                No pending 55 AED cash withdrawal requests right now.
              </p>
            ) : (
              <div className="ledger-list">
                {(data?.payoutQueue || []).map((p) => (
                  <div className="ledger-row" key={p.id}>
                    <span>
                      User {p.userId} · <strong>{p.netAed} AED Net</strong> → {p.destination}
                    </span>
                    <span className="ledger-badge is-pending">{p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
