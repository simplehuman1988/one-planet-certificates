"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatMoney } from "@/lib/localization";
import { useOneApp } from "./OneAppContext";
import AuthModal from "./AuthModal";

const ONE_PAGE_LINKS = [
  { href: "/#studio", label: "Create" },
  { href: "/plantone", label: "Plantone" },
  { href: "/#vendors", label: "Verified Vendors" },
  { href: "/#rewards", label: "Wallet & Drop" },
  { href: "/#brands", label: "For Brands" }
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    locale,
    authenticated,
    userName,
    isDemo,
    role,
    confirmedCents,
    pendingCents,
    openAuth,
    logout
  } = useOneApp();

  const walletPct = Math.min(100, Math.round((confirmedCents / locale.minWithdrawalCents) * 100));

  return (
    <>
      {authenticated && isDemo && (
        <div className="demo-session-banner">
          <span>
            Viewing <strong>Demo Account</strong> ({userName} · 18.00 AED sample balance)
          </span>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button
              type="button"
              className="demo-banner-link"
              onClick={() => openAuth("signup")}
            >
              Create Real Account
            </button>
            <button type="button" className="demo-banner-link" onClick={() => logout()}>
              Exit Demo
            </button>
          </div>
        </div>
      )}

      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand" aria-label="ONE home">
            <svg className="brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <circle cx="20" cy="20" r="18" fill="#dff2fe" stroke="#090b0c" strokeWidth="2" />
              <circle cx="14.5" cy="17.5" r="2" fill="#090b0c" />
              <circle cx="25.5" cy="17.5" r="2" fill="#090b0c" />
              <path
                d="M13.5 23.5c2 3.2 11 3.2 13 0"
                stroke="#090b0c"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="20" cy="9.5" r="2.2" fill="#00bb7f" />
            </svg>
            <span className="brand-name">ONE</span>
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            {ONE_PAGE_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className="nav-item">
                {item.label}
              </Link>
            ))}
            {role === "admin" && (
              <Link
                href="/admin"
                className={`nav-item ${pathname === "/admin" ? "is-current" : ""}`}
              >
                Admin
              </Link>
            )}
          </nav>

          <div className="header-actions">
            {authenticated ? (
              <>
                <Link
                  href="/wallet"
                  className="header-wallet-bar"
                  title="Open Eco-Wallet & Ledger"
                  style={{ textDecoration: "none" }}
                >
                  <strong className="tnum">{formatMoney(confirmedCents, locale)}</strong>
                  <span className="wallet-mini-bar" aria-hidden="true">
                    <span className="wallet-mini-fill" style={{ width: `${walletPct}%` }} />
                  </span>
                  {pendingCents > 0 && (
                    <span className="wallet-pending-chip tnum">
                      +{formatMoney(pendingCents, locale)}
                    </span>
                  )}
                </Link>

                <div className="account-chip">
                  <span className="account-avatar" aria-hidden="true">
                    {(userName || "O").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="account-name">
                    {userName}
                    {isDemo && <em className="demo-pill">DEMO</em>}
                  </span>
                  <button
                    type="button"
                    className="account-signout"
                    onClick={() => logout()}
                    title="Sign out"
                  >
                    Sign out
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => openAuth("demo")}
                >
                  Try Demo
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openAuth("login")}
                >
                  Log In
                </button>
                <button
                  type="button"
                  className="btn btn-accent-soft btn-sm hide-xs"
                  onClick={() => openAuth("signup")}
                >
                  Sign Up
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="container page-main phase1-main">{children}</main>

      <footer className="container site-footer" style={{ maxWidth: 1240, borderRadius: 0 }}>
        <div className="footer-top">
          <div>
            <div className="brand" style={{ cursor: "default", color: "#f6f7f4" }}>
              <span className="brand-name">ONE</span>
            </div>
            <p className="footer-motto">
              ONE Planet, ONE Action, ONE Achievement — Gift 5 free eco-action certificates, watch 7
              verified daily videos to earn 1.00 AED/day, and support Trade-License Verified
              sustainable vendors.
            </p>
          </div>
          <nav className="footer-links" aria-label="Footer links">
            <Link href="/#studio">Free Certificates</Link>
            <Link href="/plantone">Plantone Social</Link>
            <Link href="/#vendors">Verified Vendors</Link>
            <Link href="/#rewards">Wallet &amp; Drop</Link>
            <Link href="/#brands">For Brands</Link>
            <Link href="/wallet">Open Full Wallet</Link>
          </nav>
        </div>
        <div className="footer-bottom">
          <span>© 2026 ONE — ONE Planet, ONE Action, ONE Achievement</span>
          <span>1.00 AED/day · 55 AED Cash or 60 AED 0-Fee Vendor Credit · 8:00 PM Daily Drop</span>
        </div>
      </footer>

      {/* Mobile Persistent Bottom Nav */}
      <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        <Link href="/#studio" className={pathname === "/" ? "is-active" : ""}>
          <span>✦</span>
          <small>Create</small>
        </Link>
        <Link href="/plantone" className={pathname === "/plantone" ? "is-active" : ""}>
          <span>🌱</span>
          <small>Plantone</small>
        </Link>
        <Link href="/#vendors">
          <span>✓</span>
          <small>Vendors</small>
        </Link>
        <Link href="/#rewards">
          <span>◎</span>
          <small>Rewards</small>
        </Link>
        <button
          type="button"
          className="mobile-nav-btn"
          onClick={() => openAuth(authenticated ? "login" : "signup")}
        >
          <span>●</span>
          <small>{authenticated ? "Account" : "Sign In"}</small>
        </button>
      </nav>

      <AuthModal />
    </>
  );
}
