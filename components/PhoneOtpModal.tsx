"use client";

import React, { useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import { computeDeviceHash } from "@/lib/device-fingerprint";
import { LOCALE_MAP } from "@/lib/localization";

interface Props {
  open: boolean;
  onClose: () => void;
  defaultCity: string;
  onVerified: (user: { userId: string; phone: string; city: string; deviceHash: string }) => void;
}

export default function PhoneOtpModal({ open, onClose, defaultCity, onVerified }: Props) {
  const [phone, setPhone] = useState("+971 ");
  const [city, setCity] = useState(defaultCity || "Dubai");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  if (!open) return null;

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    const cleaned = phone.replace(/\s+/g, "");
    if (!/^\+[0-9]{9,15}$/.test(cleaned)) {
      setError("Enter a valid phone number with country code (e.g. +971501234567).");
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabaseBrowser();
      if (supabase) {
        const { error: otpErr } = await supabase.auth.signInWithOtp({ phone: cleaned });
        if (otpErr) {
          setError(otpErr.message);
          setLoading(false);
          return;
        }
        setInfo("6-digit SMS code sent via Supabase Auth.");
      } else {
        setInfo("Preview mode: enter any 6-digit code (e.g. 123456) to test Phone OTP flow.");
      }
      setStep("code");
    } catch {
      setError("Could not send OTP right now.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const cleaned = phone.replace(/\s+/g, "");
    if (otp.trim().length < 6) {
      setError("Enter the 6-digit SMS verification code.");
      return;
    }

    setLoading(true);
    try {
      const deviceHash = await computeDeviceHash();
      let userId = "";

      const supabase = getSupabaseBrowser();
      if (supabase) {
        const { data, error: verifyErr } = await supabase.auth.verifyOtp({
          phone: cleaned,
          token: otp.trim(),
          type: "sms"
        });
        if (verifyErr || !data.user) {
          setError(verifyErr?.message || "Invalid or expired OTP code.");
          setLoading(false);
          return;
        }
        userId = data.user.id;
      }

      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, phone: cleaned, deviceHash, city })
      });
      const result = await res.json();
      if (!res.ok) {
        setError(result.error || "Device verification blocked.");
        setLoading(false);
        return;
      }

      onVerified({
        userId: result.userId,
        phone: cleaned,
        city,
        deviceHash
      });
      onClose();
    } catch {
      setError("Verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="one-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="otp-modal-title">
      <div className="one-modal-card" style={{ maxWidth: 480 }}>
        <button type="button" className="one-modal-close" onClick={onClose} aria-label="Close Phone OTP">
          ×
        </button>

        <span className="eyebrow" style={{ marginBottom: 10 }}>
          <span className="eyebrow-dot" /> Anti-Farming Security
        </span>
        <h2 id="otp-modal-title" style={{ margin: "0 0 6px" }}>
          Verify Phone via OTP
        </h2>
        <p style={{ margin: "0 0 18px", fontSize: 14, color: "var(--slate)" }}>
          Required before earning <strong>1 AED/day</strong> or entering the{" "}
          <strong>Daily Golden Drop</strong>. Free certificates never require sign-in.
        </p>

        {step === "phone" ? (
          <form onSubmit={handleSendOtp}>
            <div className="field">
              <label htmlFor="otp-phone">Mobile number (with country code)</label>
              <input
                id="otp-phone"
                className="input"
                type="tel"
                placeholder="+971 50 123 4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="otp-city">Your City (for Daily Golden Drop matching)</label>
              <select
                id="otp-city"
                className="input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                {LOCALE_MAP.AE.cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            {error && <p className="form-error">{error}</p>}
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
              {loading ? "Sending SMS OTP..." : "Send 6-Digit SMS Code →"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp}>
            {info && (
              <p style={{ fontSize: 13, color: "#006944", background: "#effcf6", padding: 10, borderRadius: 10 }}>
                {info}
              </p>
            )}
            <div className="field">
              <label htmlFor="otp-code">6-Digit SMS Code sent to {phone}</label>
              <input
                id="otp-code"
                className="input tnum"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                required
              />
            </div>
            {error && <p className="form-error">{error}</p>}
            <div className="wiz-nav wiz-nav-split">
              <button type="button" className="btn btn-outline" onClick={() => setStep("phone")}>
                ← Change number
              </button>
              <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
                {loading ? "Verifying..." : "Verify & Sign In ✓"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
