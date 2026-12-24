-- Minimal public read-only table for external keep-alive pings.
create table if not exists public.heartbeat (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

alter table public.heartbeat enable row level security;

create policy "anon read heartbeat" on public.heartbeat
  for select to anon using (true);

-- Anon gets SELECT only; no write or TRUNCATE privileges at the grant level.
revoke all on public.heartbeat from anon, authenticated;
grant select on public.heartbeat to anon;
