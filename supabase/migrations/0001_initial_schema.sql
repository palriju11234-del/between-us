-- Between Us — Initial Schema (Milestone 2)
-- Core tables: rooms, players, questions, rounds, submissions, score_events

create extension if not exists "pgcrypto";

-- 1. Rooms
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null check (char_length(code) = 6),
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'completed', 'closed')),
  host_player_id uuid,
  selected_mode text check (selected_mode in ('truth_or_dare', 'know_me', 'this_or_that', 'after_dark')),
  current_round integer not null default 0,
  settings jsonb not null default '{"rounds": 10, "play_style": "same_room", "requirePartnerConfirmation": true}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 hours')
);

-- Unique constraint on active (non-closed) room codes
create unique index if not exists idx_rooms_active_code
  on public.rooms (code)
  where status <> 'closed';

create index if not exists idx_rooms_expires_at
  on public.rooms (expires_at);

-- 2. Players
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  session_id text not null,
  nickname text not null check (char_length(nickname) between 1 and 20),
  avatar_key text not null,
  ready boolean not null default false,
  connected_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  age_confirmed boolean not null default false,
  after_dark_opt_in boolean not null default false,
  after_dark_tier text check (after_dark_tier in ('temptation', 'desire', 'unfiltered')),
  unique (room_id, session_id)
);

create index if not exists idx_players_room_id
  on public.players (room_id);

-- Link rooms.host_player_id -> players.id after players exists
alter table public.rooms
  drop constraint if exists fk_rooms_host_player;

alter table public.rooms
  add constraint fk_rooms_host_player
  foreign key (host_player_id) references public.players(id) on delete set null;

-- 3. Questions (curated prompt bank)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('truth_or_dare', 'know_me', 'this_or_that', 'after_dark')),
  prompt_text text not null,
  answer_type text not null,
  options jsonb,
  category text not null,
  intensity text not null default 'standard',
  active boolean not null default true
);

create index if not exists idx_questions_mode_active
  on public.questions (mode, active);

-- 4. Rounds
create table if not exists public.rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_number integer not null,
  mode text not null check (mode in ('truth_or_dare', 'know_me', 'this_or_that', 'after_dark')),
  prompt_id uuid references public.questions(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'active', 'revealed', 'skipped', 'completed')),
  active_player_id uuid references public.players(id) on delete set null,
  started_at timestamptz not null default now(),
  revealed_at timestamptz,
  unique (room_id, round_number)
);

create index if not exists idx_rounds_room_id
  on public.rounds (room_id);

-- 5. Submissions (restricted before reveal)
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  answer_payload jsonb,
  submitted_at timestamptz not null default now(),
  status text not null default 'submitted' check (status in ('submitted', 'completed', 'skipped', 'confirmed')),
  unique (round_id, player_id)
);

create index if not exists idx_submissions_round_id
  on public.submissions (round_id);

create index if not exists idx_submissions_player_id
  on public.submissions (player_id);

-- 6. Score Events (idempotent per room + round + player + reason)
create table if not exists public.score_events (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_id uuid not null references public.rounds(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  points integer not null check (points >= 0),
  reason text not null,
  created_at timestamptz not null default now(),
  unique (room_id, round_id, player_id, reason)
);

create index if not exists idx_score_events_room_id
  on public.score_events (room_id);

create index if not exists idx_score_events_round_id
  on public.score_events (round_id);

create index if not exists idx_score_events_player_id
  on public.score_events (player_id);

-- Enable Row Level Security (RLS) on all tables.
-- All browser reads/writes go through authenticated Next.js Route Handlers
-- using SUPABASE_SERVICE_ROLE_KEY; anon clients have no direct table access.
alter table public.rooms enable row level security;
alter table public.players enable row level security;
alter table public.questions enable row level security;
alter table public.rounds enable row level security;
alter table public.submissions enable row level security;
alter table public.score_events enable row level security;

-- Grant server-only service_role full access to public tables
-- (anon and authenticated retain zero direct table access)
grant usage on schema public to service_role;
grant all privileges on table
  public.rooms,
  public.players,
  public.questions,
  public.rounds,
  public.submissions,
  public.score_events
  to service_role;
