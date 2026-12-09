-- Usage stats for Plover (DESIGN §4.15). Run once in the Supabase SQL editor
-- of the live project. The extension inserts rows as the signed-in user; no
-- client role can read them. Read with the service role / SQL editor.

create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  client_id uuid not null unique,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  event text not null check (char_length(event) <= 64),
  props jsonb not null default '{}'
    check (pg_column_size(props) < 2048),
  ext_version text,
  occurred_at timestamptz not null,
  received_at timestamptz not null default now()
);

create index if not exists usage_events_user_time_idx
  on public.usage_events (user_id, occurred_at desc);
create index if not exists usage_events_event_time_idx
  on public.usage_events (event, occurred_at desc);

alter table public.usage_events enable row level security;

drop policy if exists "users insert own usage events" on public.usage_events;
create policy "users insert own usage events"
  on public.usage_events
  for insert
  to authenticated
  with check (user_id = auth.uid());

grant insert on public.usage_events to authenticated;

create or replace view public.user_last_seen
  with (security_invoker = true) as
select
  u.id as user_id,
  u.created_at as signed_up_at,
  max(e.occurred_at) filter (where e.event = 'opened') as last_opened_at
from auth.users u
left join public.usage_events e on e.user_id = u.id
group by u.id, u.created_at;

revoke all on public.user_last_seen from anon, authenticated;
