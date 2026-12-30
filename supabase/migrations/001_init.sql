-- ============================================================================
-- ONE — Free Eco-Action Certificates
-- Supabase PostgreSQL Schema & Strict Row Level Security (RLS) Policies
-- Browser is SELECT-only for its own rows; ALL writes happen exclusively via
-- Next.js server routes using SUPABASE_SERVICE_ROLE_KEY.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  phone_number text unique,
  phone_verified boolean not null default false,
  device_hash text not null,
  city text not null default 'Dubai',
  country_code text not null default 'AE',
  last_voucher_won_at timestamptz,
  kyc_verified boolean not null default false,
  waitlist_priority boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_device_hash on public.profiles(device_hash);
create index if not exists idx_profiles_city on public.profiles(city);

-- 2. ECO ACTIONS (SHA-256 photo deduplication + unique share_slug)
create table if not exists public.eco_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  action_type text not null,
  place text not null default '',
  city text not null default 'Dubai',
  recipient_name text not null default '',
  dedication_note text not null default '',
  theme text not null default 'nordic',
  photo_sha256 text not null unique,
  share_slug text not null unique,
  ad_unlocked boolean not null default false,
  ad_session_id text unique,
  created_at timestamptz not null default now()
);

create index if not exists idx_eco_actions_user_date on public.eco_actions(user_id, created_at desc);

-- 3. REFERRALS (Server-verified only — never credited on button click)
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referee_id uuid not null unique references public.profiles(id) on delete cascade,
  eco_action_id uuid not null references public.eco_actions(id) on delete cascade,
  status text not null check (status in ('clicked', 'otp_verified', 'qualified', 'rejected')) default 'clicked',
  created_at timestamptz not null default now(),
  qualified_at timestamptz,
  constraint referrals_no_self_referral check (referrer_id <> referee_id)
);

create index if not exists idx_referrals_referrer on public.referrals(referrer_id, status);

-- 4. REWARD LEDGER (Immutable append-only / status-transitioned by server cron)
create table if not exists public.reward_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount_cents integer not null, -- in minor units (e.g. 100 fils = 1.00 AED; negative for payouts)
  currency text not null default 'AED',
  source_type text not null check (source_type in ('ad_reward', 'micro_redemption', 'payout_request', 'reversal')),
  status text not null check (status in ('pending', 'confirmed', 'reversed')) default 'pending',
  external_tx_id text not null unique,
  clear_at timestamptz not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_reward_ledger_user on public.reward_ledger(user_id, created_at desc);
create index if not exists idx_reward_ledger_pending_clear on public.reward_ledger(status, clear_at);

-- 5. VOUCHER VAULT (Private single-use vendor codes; NEVER readable by anon/other users)
create table if not exists public.voucher_vault (
  id uuid primary key default gen_random_uuid(),
  vendor_name text not null,
  city text not null,
  discount_label text not null default '100% OFF (up to 50 AED)',
  max_value_cents integer not null default 5000,
  secret_code text not null unique,
  status text not null check (status in ('available', 'reserved', 'claimed', 'expired')) default 'available',
  assigned_user_id uuid references public.profiles(id) on delete set null,
  reserved_until timestamptz,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_voucher_vault_city_status on public.voucher_vault(city, status);

-- 6. GOLDEN DROP ENTRIES (1 verified winner per day per city, 5x weight per verified referral)
create table if not exists public.golden_drop_entries (
  id uuid primary key default gen_random_uuid(),
  draw_date date not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  city text not null default 'Dubai',
  referral_id uuid unique references public.referrals(id) on delete cascade,
  ticket_weight integer not null default 5,
  won boolean not null default false,
  voucher_id uuid references public.voucher_vault(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_golden_drop_draw_date on public.golden_drop_entries(draw_date, city, won);

-- 7. B2B ADVERTISER LEADS (For Brands / Sponsor & Guaranteed Views)
create table if not exists public.b2b_leads (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_info text not null,
  package_id text not null check (package_id in ('trial_1m_30s', 'standard_annual_30s', 'pro_annual_1m', 'premium_annual_2m')),
  package_price_aed integer not null,
  guaranteed_views integer not null,
  city text not null,
  notes text default '',
  status text not null default 'new',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ENABLE STRICT ROW LEVEL SECURITY (RLS) ON ALL TABLES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.eco_actions enable row level security;
alter table public.referrals enable row level security;
alter table public.reward_ledger enable row level security;
alter table public.voucher_vault enable row level security;
alter table public.golden_drop_entries enable row level security;
alter table public.b2b_leads enable row level security;

-- Revoke all direct write privileges from anon and authenticated roles
revoke insert, update, delete on public.profiles from anon, authenticated;
revoke insert, update, delete on public.eco_actions from anon, authenticated;
revoke insert, update, delete on public.referrals from anon, authenticated;
revoke insert, update, delete on public.reward_ledger from anon, authenticated;
revoke insert, update, delete on public.voucher_vault from anon, authenticated;
revoke insert, update, delete on public.golden_drop_entries from anon, authenticated;
revoke insert, update, delete on public.b2b_leads from anon, authenticated;

-- Browser SELECT-only policies (strictly own rows)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (auth.uid() = id);

drop policy if exists "eco_actions_select_own" on public.eco_actions;
create policy "eco_actions_select_own" on public.eco_actions
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "referrals_select_own" on public.referrals;
create policy "referrals_select_own" on public.referrals
  for select to authenticated
  using (auth.uid() = referrer_id or auth.uid() = referee_id);

drop policy if exists "reward_ledger_select_own" on public.reward_ledger;
create policy "reward_ledger_select_own" on public.reward_ledger
  for select to authenticated
  using (auth.uid() = user_id);

-- VOUCHER VAULT: Strictly private! Only the assigned winner can SELECT their row
-- AND ONLY while inside the 15-minute reservation window (or already claimed).
drop policy if exists "voucher_vault_select_winner_window" on public.voucher_vault;
create policy "voucher_vault_select_winner_window" on public.voucher_vault
  for select to authenticated
  using (
    auth.uid() = assigned_user_id
    and (
      (status = 'reserved' and reserved_until > now())
      or status = 'claimed'
    )
  );

drop policy if exists "golden_drop_entries_select_own" on public.golden_drop_entries;
create policy "golden_drop_entries_select_own" on public.golden_drop_entries
  for select to authenticated
  using (auth.uid() = user_id);

-- B2B leads: zero browser SELECT access (service role only)
drop policy if exists "b2b_leads_no_browser_read" on public.b2b_leads;
create policy "b2b_leads_no_browser_read" on public.b2b_leads
  for select to authenticated
  using (false);
