import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

/**
 * Server-only Supabase Admin Client using SUPABASE_SERVICE_ROLE_KEY.
 * NEVER import this file in any "use client" component.
 */
let cachedAdmin: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedAdmin) return cachedAdmin;
  cachedAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    }
  );
  return cachedAdmin;
}

export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function verifyHmacSignature(payload: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  const cleanSig = signature.replace(/^sha256=/i, "").trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(cleanSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateShareSlug(): string {
  return "one-" + crypto.randomBytes(5).toString("hex");
}

export function generateAdSessionId(): string {
  return "adsess_" + crypto.randomBytes(10).toString("hex");
}

/**
 * In-memory sandbox store used ONLY when NEXT_PUBLIC_SUPABASE_URL /
 * SUPABASE_SERVICE_ROLE_KEY are not yet configured in Vercel env vars.
 * Keeps local dev and initial preview deployments functional while preserving
 * all server-side validation rules (SHA-256 photo dedup, S2S postback, 60 AED gate).
 */
export interface SandboxLedgerRow {
  id: string;
  user_id: string;
  amount_cents: number;
  currency: string;
  source_type: "daily_7_videos" | "ad_reward" | "micro_redemption" | "cash_payout" | "eco_charge" | "vendor_credit" | "payout_request" | "reversal";
  status: "pending" | "confirmed" | "reversed";
  external_tx_id: string;
  clear_at: string;
  created_at: string;
}

export interface SandboxLicense {
  id: string;
  companyName: string;
  licenseNumber: string;
  issuingAuthority: string;
  expiryDate: string;
  industry: string;
  fileName: string;
  status: "pending" | "verified" | "rejected";
  submittedAt: string;
}

export interface SandboxCampaign {
  id: string;
  companyName: string;
  packageId: string;
  videoTitle: string;
  videoUrl: string;
  city: string;
  ctaType: "follow" | "offer" | "poll";
  status: "pending" | "approved" | "paused" | "rejected";
  deliveredViews: number;
  guaranteedCap: number;
  clicks: number;
  pollVotesA: number;
  pollVotesB: number;
}

export interface SandboxVaultCode {
  id: string;
  vendorName: string;
  city: string;
  secretCode: string;
  status: "available" | "reserved" | "claimed";
}

export interface SandboxUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  city: string;
  passwordHash: string;
  role: "user" | "admin";
  createdAt: string;
}

export interface SandboxState {
  usersByEmail: Map<string, SandboxUser>;
  photoHashes: Set<string>;
  actionsBySlug: Map<string, { id: string; user_id: string; city: string; action_type: string; ad_unlocked: boolean; ad_session_id: string }>;
  adSessions: Map<string, { user_id: string; action_id: string; city: string; consumed: boolean }>;
  ledgerByUser: Map<string, SandboxLedgerRow[]>;
  referralsByUser: Map<string, Array<{ id: string; status: "clicked" | "otp_verified" | "qualified"; friend_label: string; created_at: string }>>;
  ticketsByUser: Map<string, number>;
  watchProgressByUser: Map<string, { date: string; completedVideoIds: string[]; heartbeats: Record<string, number>; dailyCredited: boolean }>;
  engagements: Array<{ videoId: string; type: string; value?: string; at: string }>;
  directoryClicks: Record<string, number>;
  licenses: SandboxLicense[];
  campaigns: SandboxCampaign[];
  vaultCodes: SandboxVaultCode[];
  payoutQueue: Array<{ id: string; userId: string; netAed: number; feeAed: number; destination: string; status: "pending" | "approved"; createdAt: string }>;
  dailySlotsTotal: number;
  dailySlotsUsed: number;
  b2bLeads: Array<Record<string, unknown>>;
}

const g = globalThis as unknown as { __ONE_SANDBOX__?: SandboxState };

export function getSandboxState(): SandboxState {
  if (!g.__ONE_SANDBOX__) {
    g.__ONE_SANDBOX__ = {
      usersByEmail: new Map<string, SandboxUser>(),
      photoHashes: new Set<string>(),
      actionsBySlug: new Map(),
      adSessions: new Map(),
      ledgerByUser: new Map(),
      referralsByUser: new Map(),
      ticketsByUser: new Map(),
      watchProgressByUser: new Map(),
      engagements: [],
      directoryClicks: {},
      licenses: [
        {
          id: "lic-demo-1",
          companyName: "Green Bowl Kitchen UAE",
          licenseNumber: "DED-948210",
          issuingAuthority: "Dubai DET",
          expiryDate: "2027-08-15",
          industry: "Local Food Partners",
          fileName: "green-bowl-trade-license.pdf",
          status: "pending",
          submittedAt: new Date().toISOString()
        }
      ],
      campaigns: [
        {
          id: "cmp-demo-1",
          companyName: "Green Bowl Kitchen UAE",
          packageId: "standard_annual_30s",
          videoTitle: "Morning Mangroves of Abu Dhabi",
          videoUrl: "https://one-planet-certificates.vercel.app/watch",
          city: "Dubai",
          ctaType: "follow",
          status: "approved",
          deliveredViews: 4820,
          guaranteedCap: 23625,
          clicks: 312,
          pollVotesA: 194,
          pollVotesB: 118
        }
      ],
      vaultCodes: [
        { id: "vlt-1", vendorName: "Green Bowl Kitchen UAE", city: "Dubai", secretCode: "GBK-UAE-50-9A2F", status: "available" },
        { id: "vlt-2", vendorName: "Oasis Organic Roasters", city: "Abu Dhabi", secretCode: "OAS-AUH-50-7C4E", status: "available" }
      ],
      payoutQueue: [],
      dailySlotsTotal: 250,
      dailySlotsUsed: 184,
      b2bLeads: []
    };
  }
  return g.__ONE_SANDBOX__;
}

export const DEMO_USER_ID = "demo-user-maya";

export function seedDemoAccountData() {
  const sb = getSandboxState();
  if (!sb.ledgerByUser.has(DEMO_USER_ID)) {
    const now = Date.now();
    sb.ledgerByUser.set(DEMO_USER_ID, [
      {
        id: "demo-led-1",
        user_id: DEMO_USER_ID,
        amount_cents: 100,
        currency: "AED",
        source_type: "daily_7_videos",
        status: "pending",
        external_tx_id: "demo-tx-today",
        clear_at: new Date(now + 48 * 3600 * 1000).toISOString(),
        created_at: new Date(now - 2 * 3600 * 1000).toISOString()
      },
      {
        id: "demo-led-2",
        user_id: DEMO_USER_ID,
        amount_cents: 1800,
        currency: "AED",
        source_type: "daily_7_videos",
        status: "confirmed",
        external_tx_id: "demo-tx-confirmed-18",
        clear_at: new Date(now - 48 * 3600 * 1000).toISOString(),
        created_at: new Date(now - 72 * 3600 * 1000).toISOString()
      }
    ]);
  }
  if (!sb.ticketsByUser.has(DEMO_USER_ID)) {
    sb.ticketsByUser.set(DEMO_USER_ID, 5);
  }
  if (!sb.referralsByUser.has(DEMO_USER_ID)) {
    sb.referralsByUser.set(DEMO_USER_ID, [
      {
        id: "demo-ref-1",
        status: "qualified",
        friend_label: "Amina K.",
        created_at: new Date(Date.now() - 86400000).toISOString()
      }
    ]);
  }
  const today = new Date().toISOString().slice(0, 10);
  if (!sb.watchProgressByUser.has(DEMO_USER_ID)) {
    sb.watchProgressByUser.set(DEMO_USER_ID, {
      date: today,
      completedVideoIds: ["vid-1", "vid-2", "vid-3"],
      heartbeats: {},
      dailyCredited: false
    });
  }
}
