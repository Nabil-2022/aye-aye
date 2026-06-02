create extension if not exists pgcrypto;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  invite_token text not null unique,
  title text not null,
  owner_member_id uuid,
  minimum_participants integer not null default 4 check (minimum_participants between 2 and 50),
  max_participants integer not null default 12 check (max_participants between 2 and 50),
  status text not null default 'open' check (status in ('open', 'revealed', 'closed')),
  revealed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  member_token text not null unique,
  pseudo text not null check (char_length(pseudo) between 2 and 32),
  normalized_pseudo text not null,
  is_blocked boolean not null default false,
  joined_at timestamptz not null default now(),
  left_at timestamptz
);

alter table public.rooms
  add constraint rooms_owner_member_fk
  foreign key (owner_member_id) references public.room_members(id)
  deferrable initially deferred;

create unique index room_members_active_pseudo_idx
  on public.room_members(room_id, normalized_pseudo)
  where left_at is null;

create table public.prompt_packs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  prompts jsonb not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.room_prompts (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  prompt_pack_id uuid not null references public.prompt_packs(id),
  prompt_key text not null,
  prompt_text text not null,
  position integer not null check (position >= 0),
  created_at timestamptz not null default now(),
  unique (room_id, prompt_key),
  unique (room_id, position)
);

create table public.votes (
  id uuid primary key default gen_random_uuid(),
  room_prompt_id uuid not null references public.room_prompts(id) on delete cascade,
  voter_member_id uuid not null references public.room_members(id) on delete cascade,
  candidate_member_id uuid not null references public.room_members(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (room_prompt_id, voter_member_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  reporter_member_id uuid references public.room_members(id) on delete set null,
  reported_member_id uuid references public.room_members(id) on delete set null,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.share_events (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  member_id uuid references public.room_members(id) on delete set null,
  event_type text not null check (event_type in ('invite_link_copied', 'result_card_downloaded', 'result_shared', 'room_cloned')),
  channel text,
  created_at timestamptz not null default now()
);

create index rooms_invite_token_active_idx on public.rooms(invite_token) where deleted_at is null;
create index room_prompts_room_idx on public.room_prompts(room_id, position);
create index votes_prompt_idx on public.votes(room_prompt_id);
create index reports_open_idx on public.reports(status) where deleted_at is null;
create index share_events_room_idx on public.share_events(room_id, created_at desc);

alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.prompt_packs enable row level security;
alter table public.room_prompts enable row level security;
alter table public.votes enable row level security;
alter table public.reports enable row level security;
alter table public.share_events enable row level security;

create policy "active prompt packs are readable"
  on public.prompt_packs
  for select
  to anon, authenticated
  using (is_active = true);

create policy "share events are append only"
  on public.share_events
  for insert
  to anon, authenticated
  with check (true);

create policy "reports are append only"
  on public.reports
  for insert
  to anon, authenticated
  with check (deleted_at is null);
