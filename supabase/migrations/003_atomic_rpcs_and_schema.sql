-- ============================================================================
-- ONE Platform Phase 1 MVP — Complete 9-Table Schema, Private Storage Bucket,
-- Strict Row Level Security (RLS), and 3 Atomic PostgreSQL RPCs
--
-- Tables covered across 001 + 002 + 003:
--   1. profiles
--   2. partner_verifications
--   3. vendor_listings
--   4. campaigns
--   5. video_sessions
--   6. client_engagements
--   7. eco_actions + referrals
--   8. reward_ledger
--   9. voucher_vault + golden_drop_entries
-- Plus private Storage bucket: 'trade-licenses'
-- ============================================================================

-- 1. PARTNER VERIFICATIONS (Trade-License Review Queue)
create table if not exists public.partner_verifications (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid references public.profiles(id) on delete set null,
  company_name text not null,
  license_number text not null unique,
  issuing_authority text not null,
  expiry_date date not null,
  industry text not null default 'Sustainable Products',
  storage_object_path text not null default '',
  file_name text not null default 'trade-license.pdf',
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_partner_verifications_status
  on public.partner_verifications(status, created_at desc);

-- 2. VENDOR LISTINGS (Trade-License Verified Directory)
create table if not exists public.vendor_listings (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  verification_id uuid references public.partner_verifications(id) on delete cascade,
  name text not null,
  category text not null check (category in ('Sustainable Products', 'ESG Services', 'Eco-Certifications', 'Local Food Partners')),
  city text not null default 'Dubai',
  description text not null default '',
  price_display text not null default '',
  accepts_zero_fee_credit boolean not null default false,
  trade_license_no text not null,
  outbound_url text not null,
  cta_label text not null default 'Visit Website / Request Quote on WhatsApp',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_vendor_listings_city_cat
  on public.vendor_listings(city, category, active);

-- 3. CAMPAIGNS (4-Tier Guaranteed Full-View Campaigns with Auto-Pause Cap)
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  verification_id uuid references public.partner_verifications(id) on delete cascade,
  company_name text not null,
  package_id text not null check (package_id in ('trial_1m_30s', 'standard_annual_30s', 'pro_annual_1m', 'premium_annual_2m')),
  video_title text not null,
  video_url text not null,
  city text not null default 'Dubai',
  cta_type text not null default 'follow' check (cta_type in ('follow', 'offer', 'poll')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'paused', 'completed', 'rejected')),
  delivered_views integer not null default 0,
  guaranteed_views_cap integer not null default 2047,
  clicks integer not null default 0,
  poll_votes_a integer not null default 0,
  poll_votes_b integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_campaigns_status_city
  on public.campaigns(status, city);

-- 4. VIDEO SESSIONS (10s Server Heartbeats + 95% Watch Verification)
create table if not exists public.video_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  watch_date date not null default current_date,
  video_id text not null,
  duration_sec integer not null default 30,
  verified_seconds integer not null default 0,
  heartbeat_count integer not null default 0,
  last_heartbeat_at timestamptz,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, watch_date, video_id)
);

create index if not exists idx_video_sessions_user_date
  on public.video_sessions(user_id, watch_date, completed);

-- 5. CLIENT ENGAGEMENTS (Mandatory 5-Second Client Benefit Card Actions)
create table if not exists public.client_engagements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  video_id text not null,
  cta_type text not null check (cta_type in ('follow', 'offer', 'poll')),
  cta_value text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_client_engagements_video
  on public.client_engagements(video_id, cta_type);

-- ============================================================================
-- PRIVATE SUPABASE STORAGE BUCKET FOR TRADE LICENSES
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'trade-licenses',
  'trade-licenses',
  false,
  10485760,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760;

-- Strictly deny anon/public direct reads on trade-licenses bucket;
-- only the uploading partner (own folder) or server service_role can read.
drop policy if exists "trade_licenses_select_own" on storage.objects;
create policy "trade_licenses_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'trade-licenses'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- STRICT ROW LEVEL SECURITY (RLS) ON ALL NEW TABLES
-- Browser is SELECT-only on own rows; ALL writes use SUPABASE_SERVICE_ROLE_KEY.
-- ============================================================================
alter table public.partner_verifications enable row level security;
alter table public.vendor_listings enable row level security;
alter table public.campaigns enable row level security;
alter table public.video_sessions enable row level security;
alter table public.client_engagements enable row level security;

revoke insert, update, delete on public.partner_verifications from anon, authenticated;
revoke insert, update, delete on public.vendor_listings from anon, authenticated;
revoke insert, update, delete on public.campaigns from anon, authenticated;
revoke insert, update, delete on public.video_sessions from anon, authenticated;
revoke insert, update, delete on public.client_engagements from anon, authenticated;

drop policy if exists "partner_verifications_select_own" on public.partner_verifications;
create policy "partner_verifications_select_own" on public.partner_verifications
  for select to authenticated
  using (auth.uid() = owner_user_id);

drop policy if exists "vendor_listings_select_active" on public.vendor_listings;
create policy "vendor_listings_select_active" on public.vendor_listings
  for select to anon, authenticated
  using (active = true);

drop policy if exists "campaigns_select_approved" on public.campaigns;
create policy "campaigns_select_approved" on public.campaigns
  for select to authenticated
  using (status = 'approved');

drop policy if exists "video_sessions_select_own" on public.video_sessions;
create policy "video_sessions_select_own" on public.video_sessions
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "client_engagements_select_own" on public.client_engagements;
create policy "client_engagements_select_own" on public.client_engagements
  for select to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- ATOMIC RPC 1: increment_view_and_credit_daily()
-- - Verifies 95%+ watch duration from server heartbeats
-- - Increments campaign delivered_views and auto-pauses at guaranteed_views_cap
-- - On video 7/7: enforces daily slot cap, inserts +100 fils (48h pending)
--   with unique idempotency key + 1 golden_drop_entry
-- ============================================================================
create or replace function public.increment_view_and_credit_daily(
  p_user_id uuid,
  p_video_id text,
  p_city text default 'Dubai',
  p_duration_sec integer default 30,
  p_campaign_id uuid default null,
  p_daily_slot_cap integer default 250
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := current_date;
  v_required_sec integer := greatest(1, ceil(p_duration_sec * 0.95));
  v_verified_sec integer := 0;
  v_videos_completed integer := 0;
  v_slots_used integer := 0;
  v_tx_id text := 'watch7_' || p_user_id::text || '_' || to_char(v_today, 'YYYY-MM-DD');
  v_reward_credited boolean := false;
  v_campaign_paused boolean := false;
  v_new_views integer;
  v_cap integer;
  v_inserted_id uuid;
begin
  -- Lock user profile to serialize concurrent watch completions
  perform 1 from public.profiles where id = p_user_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'User profile not found.');
  end if;

  -- Verify 95%+ watch duration recorded via 10s server heartbeats
  select coalesce(verified_seconds, 0)
    into v_verified_sec
  from public.video_sessions
  where user_id = p_user_id
    and watch_date = v_today
    and video_id = p_video_id
  for update;

  if v_verified_sec < v_required_sec then
    return jsonb_build_object(
      'ok', false,
      'error', format('Watch verification incomplete: %ss / %ss required (95%% minimum).', v_verified_sec, v_required_sec),
      'verified_seconds', v_verified_sec,
      'required_seconds', v_required_sec
    );
  end if;

  -- Mark video session completed
  update public.video_sessions
     set completed = true,
         completed_at = coalesce(completed_at, now()),
         updated_at = now()
   where user_id = p_user_id
     and watch_date = v_today
     and video_id = p_video_id;

  -- Increment campaign delivered_views and auto-pause at guaranteed_views_cap
  if p_campaign_id is not null then
    select delivered_views + 1, guaranteed_views_cap
      into v_new_views, v_cap
    from public.campaigns
    where id = p_campaign_id and status = 'approved'
    for update;

    if found then
      update public.campaigns
         set delivered_views = v_new_views,
             status = case when v_new_views >= v_cap then 'paused' else status end,
             updated_at = now()
       where id = p_campaign_id;

      if v_new_views >= v_cap then
        v_campaign_paused := true;
      end if;
    end if;
  end if;

  -- Count today's verified completed videos
  select count(*)
    into v_videos_completed
  from public.video_sessions
  where user_id = p_user_id
    and watch_date = v_today
    and completed = true;

  -- On video 7/7: check daily earning slot cap & idempotently credit +100 fils (48h pending)
  if v_videos_completed >= 7 then
    select count(*)
      into v_slots_used
    from public.reward_ledger
    where source_type = 'daily_7_videos'
      and created_at >= date_trunc('day', now());

    if v_slots_used < p_daily_slot_cap then
      insert into public.reward_ledger (
        user_id, amount_cents, currency, source_type, status, external_tx_id, clear_at, metadata
      )
      values (
        p_user_id,
        100,
        'AED',
        'daily_7_videos',
        'pending',
        v_tx_id,
        now() + interval '48 hours',
        jsonb_build_object('source', 'daily_7_videos', 'city', p_city, 'draw_date', v_today)
      )
      on conflict (external_tx_id) do nothing
      returning id into v_inserted_id;

      if v_inserted_id is not null then
        v_reward_credited := true;
        insert into public.golden_drop_entries (draw_date, user_id, city, ticket_weight, won)
        values (v_today, p_user_id, p_city, 1, false);
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'videos_completed', v_videos_completed,
    'daily_goal_reached', v_videos_completed >= 7,
    'reward_credited', v_reward_credited,
    'campaign_auto_paused', v_campaign_paused
  );
end;
$$;

-- ============================================================================
-- ATOMIC RPC 2: request_cash_payout()
-- - Locks profile row (FOR UPDATE)
-- - Enforces confirmed balance >= 6000 fils (60.00 AED) + kyc_verified = true
-- - Atomically inserts -5500 (cash_payout) and -500 (eco_charge) + payout_requests
-- ============================================================================
create or replace function public.request_cash_payout(
  p_user_id uuid,
  p_destination text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kyc boolean;
  v_confirmed integer;
  v_base_tx text := 'cash_' || substr(p_user_id::text, 1, 8) || '_' || encode(gen_random_bytes(5), 'hex');
  v_req_id uuid;
begin
  select kyc_verified
    into v_kyc
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'status', 404, 'error', 'Profile not found.');
  end if;

  if not coalesce(v_kyc, false) then
    return jsonb_build_object('ok', false, 'status', 403, 'error', 'KYC verification is required before 55.00 AED cash withdrawal.');
  end if;

  select coalesce(sum(amount_cents), 0)
    into v_confirmed
  from public.reward_ledger
  where user_id = p_user_id
    and status = 'confirmed';

  if v_confirmed < 6000 then
    return jsonb_build_object(
      'ok', false,
      'status', 400,
      'error', format('Requires 60.00 AED confirmed balance. Current confirmed: %s AED.', to_char(v_confirmed / 100.0, 'FM999990.00'))
    );
  end if;

  insert into public.payout_requests (
    user_id, payout_type, gross_cents, fee_cents, net_cents, destination, status
  )
  values (p_user_id, 'cash_55_net', 6000, 500, 5500, p_destination, 'pending')
  returning id into v_req_id;

  insert into public.reward_ledger (
    user_id, amount_cents, currency, source_type, status, external_tx_id, clear_at, metadata
  )
  values
    (
      p_user_id, -5500, 'AED', 'cash_payout', 'pending', v_base_tx || '_net',
      now() + interval '48 hours',
      jsonb_build_object('payout_request_id', v_req_id, 'netAed', 55, 'destinationMasked', right(p_destination, 4))
    ),
    (
      p_user_id, -500, 'AED', 'eco_charge', 'confirmed', v_base_tx || '_fee',
      now(),
      jsonb_build_object('payout_request_id', v_req_id, 'feeAed', 5)
    );

  return jsonb_build_object(
    'ok', true,
    'payout_request_id', v_req_id,
    'netAed', 55,
    'feeAed', 5,
    'message', '55.00 AED net cash payout queued (5.00 AED Eco & Transfer Fee applied).'
  );
end;
$$;

-- ============================================================================
-- ATOMIC RPC 3: redeem_vendor_credit()
-- - Locks profile row (FOR UPDATE)
-- - Enforces confirmed balance >= 6000 fils (60.00 AED)
-- - Atomically inserts -6000 (vendor_credit, 0 AED fee) & issues unique code
-- ============================================================================
create or replace function public.redeem_vendor_credit(
  p_user_id uuid,
  p_vendor_id text,
  p_vendor_name text,
  p_credit_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_confirmed integer;
  v_tx_id text := 'vcred_' || substr(p_user_id::text, 1, 8) || '_' || encode(gen_random_bytes(5), 'hex');
  v_req_id uuid;
begin
  perform 1 from public.profiles where id = p_user_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'status', 404, 'error', 'Profile not found.');
  end if;

  select coalesce(sum(amount_cents), 0)
    into v_confirmed
  from public.reward_ledger
  where user_id = p_user_id
    and status = 'confirmed';

  if v_confirmed < 6000 then
    return jsonb_build_object(
      'ok', false,
      'status', 400,
      'error', format('Requires 60.00 AED confirmed balance. Current confirmed: %s AED.', to_char(v_confirmed / 100.0, 'FM999990.00'))
    );
  end if;

  insert into public.payout_requests (
    user_id, payout_type, gross_cents, fee_cents, net_cents, vendor_id, credit_code, status
  )
  values (p_user_id, 'vendor_credit_60', 6000, 0, 6000, p_vendor_id, p_credit_code, 'completed')
  returning id into v_req_id;

  insert into public.reward_ledger (
    user_id, amount_cents, currency, source_type, status, external_tx_id, clear_at, metadata
  )
  values (
    p_user_id, -6000, 'AED', 'vendor_credit', 'confirmed', v_tx_id, now(),
    jsonb_build_object('payout_request_id', v_req_id, 'vendorId', p_vendor_id, 'vendorName', p_vendor_name, 'creditCode', p_credit_code)
  );

  return jsonb_build_object(
    'ok', true,
    'payout_request_id', v_req_id,
    'vendorName', p_vendor_name,
    'amountAed', 60,
    'feeAed', 0,
    'creditCode', p_credit_code
  );
end;
$$;

-- Revoke direct browser RPC execution; only service_role calls these RPCs from Next.js server routes
revoke execute on function public.increment_view_and_credit_daily(uuid, text, text, integer, uuid, integer) from public, anon, authenticated;
revoke execute on function public.request_cash_payout(uuid, text) from public, anon, authenticated;
revoke execute on function public.redeem_vendor_credit(uuid, text, text, text) from public, anon, authenticated;
