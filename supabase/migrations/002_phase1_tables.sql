-- ============================================================================
-- ONE — Phase 1 Production Backend Tables & Strict RLS Policies
-- Additive, idempotent migration extending 001_init.sql
-- ============================================================================

-- 1. Extend profiles with role column ('user' | 'admin')
alter table public.profiles
  add column if not exists role text not null default 'user'
  check (role in ('user', 'admin'));

-- Allow nullable device_hash for email/password signups before phone OTP
alter table public.profiles
  alter column device_hash set default 'unverified';

-- 2. Expand reward_ledger.source_type check to cover all Phase 1 ledger events
alter table public.reward_ledger
  drop constraint if exists reward_ledger_source_type_check;

alter table public.reward_ledger
  add constraint reward_ledger_source_type_check
  check (
    source_type in (
      'daily_7_videos',
      'ad_reward',
      'micro_redemption',
      'cash_payout',
      'eco_charge',
      'vendor_credit',
      'payout_request',
      'reversal'
    )
  );

-- 3. WATCH SESSIONS (Server-verified 7 daily videos + 10s heartbeat tracking)
create table if not exists public.watch_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  watch_date date not null default current_date,
  video_id text not null,
  verified_seconds integer not null default 0,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, watch_date, video_id)
);

create index if not exists idx_watch_sessions_user_date
  on public.watch_sessions(user_id, watch_date);

-- 4. WATCH ENGAGEMENTS (5-second Client Benefit Card: Follow / Offer / Poll)
create table if not exists public.watch_engagements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  video_id text not null,
  cta_type text not null check (cta_type in ('follow', 'offer', 'poll')),
  cta_value text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_watch_engagements_video
  on public.watch_engagements(video_id, cta_type);

-- 5. DIRECTORY CLICKS (Trade-License Verified Vendor outbound tracking)
create table if not exists public.directory_clicks (
  id uuid primary key default gen_random_uuid(),
  vendor_id text not null,
  user_id uuid references public.profiles(id) on delete set null,
  city text not null default 'Dubai',
  created_at timestamptz not null default now()
);

create index if not exists idx_directory_clicks_vendor
  on public.directory_clicks(vendor_id, created_at desc);

-- 6. BRAND TRADE LICENSES (Admin-gated verification before campaign publishing)
create table if not exists public.brand_licenses (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid references public.profiles(id) on delete set null,
  company_name text not null,
  license_number text not null,
  issuing_authority text not null,
  expiry_date date not null,
  industry text not null default 'Sustainable Products',
  file_name text not null default 'trade-license.pdf',
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_brand_licenses_status
  on public.brand_licenses(status, created_at desc);

-- 7. BRAND VIDEO CAMPAIGNS (4-tier guaranteed full-view ROI tracking)
create table if not exists public.brand_campaigns (
  id uuid primary key default gen_random_uuid(),
  license_id uuid references public.brand_licenses(id) on delete cascade,
  company_name text not null,
  package_id text not null check (package_id in ('trial_1m_30s', 'standard_annual_30s', 'pro_annual_1m', 'premium_annual_2m')),
  video_title text not null,
  video_url text not null,
  city text not null default 'Dubai',
  cta_type text not null default 'follow' check (cta_type in ('follow', 'offer', 'poll')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'paused', 'rejected')),
  delivered_views integer not null default 0,
  guaranteed_cap integer not null default 2047,
  clicks integer not null default 0,
  poll_votes_a integer not null default 0,
  poll_votes_b integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_brand_campaigns_status
  on public.brand_campaigns(status, city);

-- 8. PAYOUT REQUESTS (55 AED Net Cash Payouts & 60 AED 0-Fee Vendor Credits)
create table if not exists public.payout_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  payout_type text not null check (payout_type in ('cash_55_net', 'vendor_credit_60')),
  gross_cents integer not null default 6000,
  fee_cents integer not null default 0,
  net_cents integer not null default 6000,
  destination text not null default '',
  vendor_id text,
  credit_code text unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'completed', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_payout_requests_user
  on public.payout_requests(user_id, status, created_at desc);

-- ============================================================================
-- ENABLE STRICT ROW LEVEL SECURITY (RLS) ON ALL NEW TABLES
-- ============================================================================
alter table public.watch_sessions enable row level security;
alter table public.watch_engagements enable row level security;
alter table public.directory_clicks enable row level security;
alter table public.brand_licenses enable row level security;
alter table public.brand_campaigns enable row level security;
alter table public.payout_requests enable row level security;

-- Revoke all direct write privileges from anon and authenticated roles
revoke insert, update, delete on public.watch_sessions from anon, authenticated;
revoke insert, update, delete on public.watch_engagements from anon, authenticated;
revoke insert, update, delete on public.directory_clicks from anon, authenticated;
revoke insert, update, delete on public.brand_licenses from anon, authenticated;
revoke insert, update, delete on public.brand_campaigns from anon, authenticated;
revoke insert, update, delete on public.payout_requests from anon, authenticated;

-- Browser SELECT-only policies (strictly own rows where applicable)
drop policy if exists "watch_sessions_select_own" on public.watch_sessions;
create policy "watch_sessions_select_own" on public.watch_sessions
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "payout_requests_select_own" on public.payout_requests;
create policy "payout_requests_select_own" on public.payout_requests
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "brand_licenses_select_own" on public.brand_licenses;
create policy "brand_licenses_select_own" on public.brand_licenses
  for select to authenticated
  using (auth.uid() = owner_user_id);

drop policy if exists "brand_campaigns_select_approved" on public.brand_campaigns;
create policy "brand_campaigns_select_approved" on public.brand_campaigns
  for select to authenticated
  using (status = 'approved');

drop policy if exists "watch_engagements_no_browser_read" on public.watch_engagements;
create policy "watch_engagements_no_browser_read" on public.watch_engagements
  for select to authenticated
  using (false);

drop policy if exists "directory_clicks_no_browser_read" on public.directory_clicks;
create policy "directory_clicks_no_browser_read" on public.directory_clicks
  for select to authenticated
  using (false);
