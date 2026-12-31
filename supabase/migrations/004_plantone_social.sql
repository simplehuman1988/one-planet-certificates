-- ============================================================================
-- ONE Platform — Migration 004: Plantone Social Community Zone
-- Plantone is ONE's built-in social platform where people share what they did
-- for nature & tidiness, what they earned today, and who won daily prizes.
-- ============================================================================

create table if not exists public.plantone_posts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  author_name text not null,
  author_city text not null default 'Dubai',
  category text not null check (category in ('nature', 'tidiness', 'earning', 'winner')),
  action_label text not null default '',
  caption text not null check (char_length(caption) between 4 and 400),
  photo_url text,
  reward_badge text,
  is_official boolean not null default false,
  likes_count integer not null default 0 check (likes_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_plantone_posts_created_at
  on public.plantone_posts (created_at desc);

create index if not exists idx_plantone_posts_category
  on public.plantone_posts (category, created_at desc);

create table if not exists public.plantone_likes (
  post_id uuid not null references public.plantone_posts(id) on delete cascade,
  user_id text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- Strict RLS: Public community feed is read-only for browsers; all writes via server API
alter table public.plantone_posts enable row level security;
alter table public.plantone_likes enable row level security;

drop policy if exists "plantone_posts_public_read" on public.plantone_posts;
create policy "plantone_posts_public_read"
  on public.plantone_posts
  for select
  to anon, authenticated
  using (true);

drop policy if exists "plantone_likes_public_read" on public.plantone_likes;
create policy "plantone_likes_public_read"
  on public.plantone_likes
  for select
  to anon, authenticated
  using (true);

revoke insert, update, delete on public.plantone_posts from anon, authenticated;
revoke insert, update, delete on public.plantone_likes from anon, authenticated;

-- Seed 4 clean initial Plantone posts (idempotent by fixed UUIDs)
insert into public.plantone_posts (
  id, user_id, author_name, author_city, category, action_label, caption, reward_badge, is_official, likes_count, created_at
) values
  (
    '11111111-1111-4111-8111-111111111101',
    'plantone-official',
    'ONE × Plantone',
    'Dubai',
    'winner',
    'Daily 8:00 PM Golden Drop',
    'Congrats to Sara A. in Dubai! Today''s verified Daily Golden Drop winner claimed a 100% OFF (50 AED) local healthy meal voucher via ONE.',
    'Won 50 AED Food Voucher',
    true,
    24,
    now() - interval '25 minutes'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'demo-maya-patel',
    'Maya Patel',
    'Dubai',
    'tidiness',
    'Cleaned my desk',
    'Cleared and organized my entire study desk before work and gifted 5 free ONE certificates to my teammates to pass the habit forward.',
    '+1.00 AED Earned Today',
    false,
    18,
    now() - interval '2 hours'
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'community-omar',
    'Omar Al-Mansoori',
    'Abu Dhabi',
    'nature',
    'Planted a tree',
    'Planted two native Ghaf saplings along our neighborhood walkway this morning. Small daily actions add up for ONE Planet.',
    '5 Free Certificates Gifted',
    false,
    31,
    now() - interval '5 hours'
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'community-priya',
    'Priya Nair',
    'Sharjah',
    'earning',
    '7 / 7 Verified Daily Videos',
    'Finished my 7 daily verified eco-brand videos and crossed 18.00 AED confirmed in my ONE Wallet—almost at my Day 20 local vendor micro-voucher!',
    '+1.00 AED · 18.00 AED Total',
    false,
    14,
    now() - interval '7 hours'
  )
on conflict (id) do nothing;
