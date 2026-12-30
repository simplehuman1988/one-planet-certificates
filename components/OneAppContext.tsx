"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getLocaleConfig, type LocaleConfig } from "@/lib/localization";
import type { LedgerEntry } from "./WalletLedgerModal";

export type AuthModalTab = "login" | "signup" | "demo";

export interface AuthenticatedUser {
  userId: string;
  email?: string;
  fullName?: string;
  phone: string;
  city: string;
  role?: "user" | "admin";
  isDemo?: boolean;
}

export interface OneAppState {
  countryCode: string;
  setCountryCode: (c: string) => void;
  locale: LocaleConfig;
  city: string;
  setCity: (c: string) => void;
  userId: string;
  userEmail: string;
  userName: string;
  phoneNumber: string;
  phoneVerified: boolean;
  authenticated: boolean;
  isDemo: boolean;
  kycVerified: boolean;
  role: "user" | "admin";
  setVerifiedUser: (u: AuthenticatedUser) => void;
  loginAsDemo: () => Promise<void>;
  logout: () => Promise<void>;
  confirmedCents: number;
  pendingCents: number;
  ledger: LedgerEntry[];
  videosToday: number;
  dailySlots: { total: number; used: number; remaining: number };
  goldenTickets: number;
  referrals: Array<{ id: string; status: string }>;
  activeVoucher: {
    id: string;
    vendor_name: string;
    discount_label: string;
    reserved_until?: string;
    status: string;
  } | null;
  otpOpen: boolean;
  setOtpOpen: (open: boolean) => void;
  authTab: AuthModalTab;
  openAuth: (tab?: AuthModalTab) => void;
  refreshWallet: () => Promise<void>;
}

const OneAppContext = createContext<OneAppState | null>(null);

export function OneAppProvider({ children }: { children: React.ReactNode }) {
  const [countryCode, setCountryCodeState] = useState("AE");
  const [city, setCity] = useState("Dubai");
  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userName, setUserName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [kycVerified, setKycVerified] = useState(false);
  const [role, setRole] = useState<"user" | "admin">("user");

  const [confirmedCents, setConfirmedCents] = useState(0);
  const [pendingCents, setPendingCents] = useState(0);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [videosToday, setVideosToday] = useState(0);
  const [dailySlots, setDailySlots] = useState({ total: 250, used: 184, remaining: 66 });
  const [goldenTickets, setGoldenTickets] = useState(0);
  const [referrals, setReferrals] = useState<Array<{ id: string; status: string }>>([]);
  const [activeVoucher, setActiveVoucher] = useState<OneAppState["activeVoucher"]>(null);
  const [otpOpen, setOtpOpen] = useState(false);
  const [authTab, setAuthTab] = useState<AuthModalTab>("login");

  const locale = useMemo(() => getLocaleConfig(countryCode), [countryCode]);

  const setCountryCode = useCallback((code: string) => {
    setCountryCodeState(code);
    setCity(getLocaleConfig(code).defaultCity);
  }, []);

  const openAuth = useCallback((tab: AuthModalTab = "login") => {
    setAuthTab(tab);
    setOtpOpen(true);
  }, []);

  const applyUser = useCallback((u: AuthenticatedUser) => {
    setUserId(u.userId);
    setUserEmail(u.email || "");
    setUserName(u.fullName || u.email?.split("@")[0] || "ONE Member");
    setPhoneNumber(u.phone || "");
    if (u.city) setCity(u.city);
    setPhoneVerified(true);
    setIsDemo(Boolean(u.isDemo));
    setRole(u.role === "admin" ? "admin" : "user");
  }, []);

  // Restore real signed HTTP-only cookie session on mount
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.authenticated || !data.user) return;
        applyUser({
          userId: data.user.userId,
          email: data.user.email,
          fullName: data.user.fullName,
          phone: data.user.phone || "",
          city: data.user.city || "Dubai",
          role: data.user.role === "admin" ? "admin" : "user",
          isDemo: Boolean(data.user.isDemo)
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applyUser]);

  const setVerifiedUser = useCallback(
    (u: AuthenticatedUser) => {
      applyUser(u);
    },
    [applyUser]
  );

  const loginAsDemo = useCallback(async () => {
    const res = await fetch("/api/auth/demo", { method: "POST" });
    if (!res.ok) return;
    const data = await res.json();
    if (data.user) {
      applyUser({
        userId: data.user.userId,
        email: data.user.email,
        fullName: data.user.fullName,
        phone: data.user.phone || "",
        city: data.user.city || "Dubai",
        role: "user",
        isDemo: true
      });
      setOtpOpen(false);
    }
  }, [applyUser]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUserId("");
    setUserEmail("");
    setUserName("");
    setPhoneNumber("");
    setPhoneVerified(false);
    setIsDemo(false);
    setKycVerified(false);
    setRole("user");
    setConfirmedCents(0);
    setPendingCents(0);
    setLedger([]);
    setVideosToday(0);
    setGoldenTickets(0);
    setReferrals([]);
    setActiveVoucher(null);
  }, []);

  const refreshWallet = useCallback(async () => {
    try {
      const q = new URLSearchParams();
      if (userId) q.set("userId", userId);
      q.set("city", city);
      const res = await fetch(`/api/wallet?${q.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setConfirmedCents(Number(data.confirmedCents || 0));
      setPendingCents(Number(data.pendingCents || 0));
      setLedger(Array.isArray(data.ledger) ? data.ledger : []);
      setVideosToday(Number(data.videosToday || 0));
      if (data.dailySlots) setDailySlots(data.dailySlots);
      if (Array.isArray(data.referrals)) setReferrals(data.referrals);
      setGoldenTickets(Number(data.goldenTickets || 0));
      setActiveVoucher(data.activeVoucher || null);
      if (data.profile?.kyc_verified) setKycVerified(true);
      if (data.profile?.role === "admin") setRole("admin");
    } catch {
      // ignore
    }
  }, [userId, city]);

  useEffect(() => {
    refreshWallet();
  }, [refreshWallet]);

  return (
    <OneAppContext.Provider
      value={{
        countryCode,
        setCountryCode,
        locale,
        city,
        setCity,
        userId,
        userEmail,
        userName,
        phoneNumber,
        phoneVerified,
        authenticated: Boolean(userId),
        isDemo,
        kycVerified,
        role,
        setVerifiedUser,
        loginAsDemo,
        logout,
        confirmedCents,
        pendingCents,
        ledger,
        videosToday,
        dailySlots,
        goldenTickets,
        referrals,
        activeVoucher,
        otpOpen,
        setOtpOpen,
        authTab,
        openAuth,
        refreshWallet
      }}
    >
      {children}
    </OneAppContext.Provider>
  );
}

export function useOneApp(): OneAppState {
  const ctx = useContext(OneAppContext);
  if (!ctx) throw new Error("useOneApp must be used inside OneAppProvider");
  return ctx;
}
