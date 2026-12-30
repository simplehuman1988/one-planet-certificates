"use client";

import React, { useEffect, useState } from "react";
import { LOCALE_MAP } from "@/lib/localization";
import { useOneApp, type AuthModalTab } from "./OneAppContext";

export default function AuthModal() {
  const {
    otpOpen,
    setOtpOpen,
    authTab,
    city: defaultCity,
    setVerifiedUser,
    loginAsDemo,
    refreshWallet
  } = useOneApp();

  const [tab, setTab] = useState<AuthModalTab>(authTab);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("+971 ");
  const [city, setCity] = useState(defaultCity || "Dubai");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setTab(authTab);
    setError("");
  }, [authTab, otpOpen]);

  if (!otpOpen) return null;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
        setLoading(false);
        return;
      }
      setVerifiedUser({
        userId: data.user.userId,
        email: data.user.email,
        fullName: data.user.fullName,
        phone: data.user.phone || "",
        city: data.user.city || "Dubai",
        role: data.user.role || "user",
        isDemo: false
      });
      await refreshWallet();
      setOtpOpen(false);
    } catch {
      setError("Could not sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password, phone, city })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create your account.");
        setLoading(false);
        return;
      }
      setVerifiedUser({
        userId: data.user.userId,
        email: data.user.email,
        fullName: data.user.fullName,
        phone: data.user.phone || "",
        city: data.user.city || "Dubai",
        role: data.user.role || "user",
        isDemo: false
      });
      await refreshWallet();
      setOtpOpen(false);
    } catch {
      setError("Sign up failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemo() {
    setError("");
    setLoading(true);
    try {
      await loginAsDemo();
      await refreshWallet();
    } catch {
      setError("Could not launch demo account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="one-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="one-modal-card" style={{ maxWidth: 460 }}>
        <button
          type="button"
          className="one-modal-close"
          onClick={() => setOtpOpen(false)}
          aria-label="Close sign in dialog"
        >
          ×
        </button>

        <div className="auth-tabs" role="tablist" aria-label="Account access options">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "login"}
            className={`auth-tab ${tab === "login" ? "is-active" : ""}`}
            onClick={() => {
              setTab("login");
              setError("");
            }}
          >
            Log In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "signup"}
            className={`auth-tab ${tab === "signup" ? "is-active" : ""}`}
            onClick={() => {
              setTab("signup");
              setError("");
            }}
          >
            Sign Up
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "demo"}
            className={`auth-tab ${tab === "demo" ? "is-active" : ""}`}
            onClick={() => {
              setTab("demo");
              setError("");
            }}
          >
            Try Demo
          </button>
        </div>

        {tab === "login" && (
          <form onSubmit={handleLogin}>
            <h2 id="auth-modal-title" style={{ margin: "0 0 4px", fontSize: 22 }}>
              Welcome back to ONE
            </h2>
            <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "var(--slate)" }}>
              Sign in to access your Eco-Wallet, daily 7-video progress, and 8:00 PM Daily Drop entries.
            </p>

            <div className="field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                className="input"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                className="input"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error && <p className="form-error">{error}</p>}

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Log In →"}
            </button>

            <div className="auth-divider">
              <span>or</span>
            </div>

            <button
              type="button"
              className="btn btn-outline btn-block"
              onClick={handleDemo}
              disabled={loading}
            >
              Explore with 1-Click Demo Account
            </button>
          </form>
        )}

        {tab === "signup" && (
          <form onSubmit={handleSignup}>
            <h2 id="auth-modal-title" style={{ margin: "0 0 4px", fontSize: 22 }}>
              Create your free ONE account
            </h2>
            <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "var(--slate)" }}>
              100% free forever. Earn 1.00 AED/day, gift 5 eco-certificates, and enter the 8:00 PM Daily Drop.
            </p>

            <div className="field">
              <label htmlFor="signup-name">Full name</label>
              <input
                id="signup-name"
                className="input"
                type="text"
                autoComplete="name"
                placeholder="e.g., Alex Rivera"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="signup-email">Email address</label>
              <input
                id="signup-email"
                className="input"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="signup-password">Password (min. 8 characters)</label>
              <input
                id="signup-password"
                className="input"
                type="password"
                autoComplete="new-password"
                minLength={8}
                placeholder="Create a secure password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field">
                <label htmlFor="signup-phone">Phone (optional)</label>
                <input
                  id="signup-phone"
                  className="input"
                  type="tel"
                  placeholder="+971 50 123 4567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="signup-city">City</label>
                <select
                  id="signup-city"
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
            </div>

            {error && <p className="form-error">{error}</p>}

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              disabled={loading}
            >
              {loading ? "Creating account..." : "Create Free Account →"}
            </button>
          </form>
        )}

        {tab === "demo" && (
          <div>
            <h2 id="auth-modal-title" style={{ margin: "0 0 6px", fontSize: 22 }}>
              Try the Interactive Demo Account
            </h2>
            <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "var(--slate)" }}>
              Preview a pre-populated ONE member account without signing up. You can switch to a real
              account anytime.
            </p>

            <div className="demo-profile-card">
              <div className="demo-profile-row">
                <span>Member</span>
                <strong>Maya Patel · Dubai</strong>
              </div>
              <div className="demo-profile-row">
                <span>Confirmed Wallet</span>
                <strong className="tnum">18.00 AED</strong>
              </div>
              <div className="demo-profile-row">
                <span>Pending (48h verify)</span>
                <strong className="tnum">+1.00 AED</strong>
              </div>
              <div className="demo-profile-row">
                <span>Today&apos;s Videos</span>
                <strong className="tnum">3 / 7 Completed</strong>
              </div>
              <div className="demo-profile-row">
                <span>8:00 PM Drop Entries</span>
                <strong className="tnum">5 Golden Tickets</strong>
              </div>
            </div>

            {error && <p className="form-error">{error}</p>}

            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={handleDemo}
              disabled={loading}
            >
              {loading ? "Loading Demo Account..." : "Continue as Demo User →"}
            </button>

            <p style={{ textAlign: "center", marginTop: 12, fontSize: 12.5, color: "var(--slate)" }}>
              Ready for your own rewards?{" "}
              <button
                type="button"
                className="text-link"
                onClick={() => setTab("signup")}
              >
                Create a real account
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
