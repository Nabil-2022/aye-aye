alter table public.rooms
  add column if not exists blocked_at timestamptz,
  add column if not exists blocked_reason text;

create table public.rejected_content (
  id uuid primary key default gen_random_uuid(),
  content_hash text not null,
  context text not null check (context in ('pseudo', 'free_text', 'free_image')),
  provider text not null,
  categories text[] not null default '{}',
  reason text not null,
  review_required boolean not null default false,
  created_at timestamptz not null default now(),
  unique (content_hash, context)
);

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_alias text not null,
  action text not null check (action in ('report_reviewed', 'report_dismissed', 'room_blocked', 'room_unblocked')),
  target_kind text not null check (target_kind in ('report', 'room')),
  target_public_token text not null,
  reason text,
  created_at timestamptz not null default now()
);

create index rooms_blocked_idx on public.rooms(blocked_at) where blocked_at is not null;
create index rejected_content_created_idx on public.rejected_content(created_at desc);
create index admin_audit_logs_created_idx on public.admin_audit_logs(created_at desc);

alter table public.rejected_content enable row level security;
alter table public.admin_audit_logs enable row level security;

create policy "rejected content is service role only"
  on public.rejected_content
  for all
  using (false)
  with check (false);

create policy "admin audit logs are service role only"
  on public.admin_audit_logs
  for all
  using (false)
  with check (false);
