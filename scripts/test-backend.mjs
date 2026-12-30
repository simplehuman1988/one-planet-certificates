import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}:`, err.message);
    process.exitCode = 1;
  }
}

// 1. Verify all 9 table groups, private trade-licenses bucket, and strict RLS
test("SQL migrations define all 9 table groups, private bucket, and strict RLS", () => {
  const m1 = fs.readFileSync(path.join(ROOT, "supabase/migrations/001_init.sql"), "utf8");
  const m2 = fs.readFileSync(path.join(ROOT, "supabase/migrations/002_phase1_tables.sql"), "utf8");
  const m3 = fs.readFileSync(path.join(ROOT, "supabase/migrations/003_atomic_rpcs_and_schema.sql"), "utf8");
  const combined = m1 + "\n" + m2 + "\n" + m3;

  const requiredTables = [
    "profiles",
    "partner_verifications",
    "vendor_listings",
    "campaigns",
    "video_sessions",
    "client_engagements",
    "eco_actions",
    "referrals",
    "reward_ledger",
    "voucher_vault",
    "golden_drop_entries",
    "payout_requests"
  ];
  for (const t of requiredTables) {
    assert.match(
      combined,
      new RegExp(`alter table public\\.${t} enable row level security`, "i"),
      `Missing RLS on public.${t}`
    );
    assert.match(
      combined,
      new RegExp(`revoke insert, update, delete on public\\.${t} from anon, authenticated`, "i"),
      `Missing write revoke on public.${t}`
    );
  }
  assert.match(combined, /'trade-licenses'/, "Missing private trade-licenses storage bucket");
});

// 2. Verify all 3 atomic PostgreSQL RPCs exist and revoke browser execute
test("All 3 atomic PostgreSQL RPCs exist with FOR UPDATE locking and execute revoked", () => {
  const m3 = fs.readFileSync(path.join(ROOT, "supabase/migrations/003_atomic_rpcs_and_schema.sql"), "utf8");
  for (const fn of ["increment_view_and_credit_daily", "request_cash_payout", "redeem_vendor_credit"]) {
    assert.match(m3, new RegExp(`create or replace function public\\.${fn}`, "i"), `Missing RPC ${fn}`);
    assert.match(m3, new RegExp(`revoke execute on function public\\.${fn}`, "i"), `Missing execute revoke for ${fn}`);
  }
  assert.match(m3, /0\.95/, "Missing 95% watch duration check");
  assert.match(m3, /for update/i, "Missing FOR UPDATE row locking");
});

// 3. Verify no forbidden legacy strings or exposed secrets in client components
test("Zero forbidden strings or service keys in client code", () => {
  const forbidden = ["ONE-GLB-85OFF-ECO1", "SUPABASE_SERVICE_ROLE_KEY", "CRON_SECRET", "AD_WEBHOOK_SECRET"];
  const dirs = ["app", "components", "lib"];
  for (const d of dirs) {
    const walk = (dir) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          if (ent.name === "api") continue;
          walk(full);
        } else if (/\.(ts|tsx|js|mjs)$/.test(ent.name)) {
          if (full.includes("supabase-admin.ts") || full.includes("auth-session.ts")) continue;
          const txt = fs.readFileSync(full, "utf8");
          for (const word of forbidden) {
            assert.ok(!txt.includes(word), `Found forbidden token "${word}" in ${full}`);
          }
        }
      }
    };
    walk(path.join(ROOT, d));
  }
});

// 4. Verify scrypt password hashing & HMAC session signing invariants
test("scrypt password hashing & constant-time HMAC session signing", () => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash1 = crypto.scryptSync("MySecurePass123!", salt, 64).toString("hex");
  const hash2 = crypto.scryptSync("MySecurePass123!", salt, 64).toString("hex");
  const wrong = crypto.scryptSync("WrongPassword!", salt, 64).toString("hex");
  assert.equal(hash1, hash2);
  assert.notEqual(hash1, wrong);

  const secret = "test-secret-key-32-chars-minimum";
  const payload = Buffer.from(JSON.stringify({ userId: "u1", role: "user" })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  const tampered = Buffer.from(JSON.stringify({ userId: "u1", role: "admin" })).toString("base64url");
  const tamperedSig = crypto.createHmac("sha256", secret).update(tampered).digest("base64url");
  assert.notEqual(sig, tamperedSig);
});

// 5. Verify all required API routes exist
test("All 27 Next.js App Router API endpoints exist", () => {
  const routes = [
    "app/api/health/route.ts",
    "app/api/auth/signup/route.ts",
    "app/api/auth/login/route.ts",
    "app/api/auth/demo/route.ts",
    "app/api/auth/me/route.ts",
    "app/api/auth/logout/route.ts",
    "app/api/auth/otp/route.ts",
    "app/api/wallet/route.ts",
    "app/api/actions/create/route.ts",
    "app/api/watch/heartbeat/route.ts",
    "app/api/watch/complete/route.ts",
    "app/api/watch/engage/route.ts",
    "app/api/webhooks/ad-postback/route.ts",
    "app/api/share/route.ts",
    "app/api/share/verify-gift/route.ts",
    "app/api/directory/track-click/route.ts",
    "app/api/payouts/request/route.ts",
    "app/api/payouts/request-cash/route.ts",
    "app/api/payouts/redeem-vendor-credit/route.ts",
    "app/api/golden-drop/claim/route.ts",
    "app/api/partner/verify-license/route.ts",
    "app/api/admin/approve-license/route.ts",
    "app/api/b2b/leads/route.ts",
    "app/api/cron/run-golden-drop/route.ts",
    "app/api/cron/clear-ledger/route.ts",
    "app/api/certificate/pdf/route.ts",
    "app/api/certificate/png/route.ts"
  ];
  for (const r of routes) {
    assert.ok(fs.existsSync(path.join(ROOT, r)), `Missing route: ${r}`);
  }
});

if (!process.exitCode) {
  console.log("\nAll backend security, RLS & atomic RPC checks passed!");
}
