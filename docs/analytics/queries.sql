-- Dashboard queries for public.usage_events (run in the Supabase SQL editor).

-- Sign-ups per day
select created_at::date as day, count(*) as signups
from auth.users
group by 1 order by 1 desc;

-- Daily active users (users who opened Plover)
select occurred_at::date as day, count(distinct user_id) as dau
from public.usage_events
where event = 'opened'
group by 1 order by 1 desc;

-- Weekly active users
select date_trunc('week', occurred_at)::date as week,
       count(distinct user_id) as wau
from public.usage_events
where event = 'opened'
group by 1 order by 1 desc;

-- Last seen per user
select user_id, signed_up_at, last_opened_at
from public.user_last_seen
order by last_opened_at desc nulls last;

-- Install to sign-up funnel (installs are recorded locally and sent after
-- the first sign-in, so every row here belongs to a user who signed in)
select
  count(distinct user_id) filter (where event = 'installed') as installed,
  count(distinct user_id) filter (where event in ('signed_in', 'signed_up'))
    as signed_in,
  count(distinct user_id) filter (where event = 'task_created') as made_a_task,
  count(distinct user_id) filter (where event = 'timer_started')
    as started_a_timer,
  count(distinct user_id) filter (where event = 'pomodoro_completed')
    as finished_a_block
from public.usage_events;

-- Feature usage, last 30 days
select event, count(*) as events, count(distinct user_id) as users
from public.usage_events
where occurred_at > now() - interval '30 days'
  and event <> 'opened'
group by 1 order by events desc;

-- Week-1 retention: share of each sign-up week's users who opened Plover
-- 7 to 13 days after signing up
select
  date_trunc('week', u.created_at)::date as cohort_week,
  count(*) as users,
  count(*) filter (where exists (
    select 1 from public.usage_events e
    where e.user_id = u.id
      and e.event = 'opened'
      and e.occurred_at >= u.created_at + interval '7 days'
      and e.occurred_at < u.created_at + interval '14 days'
  )) as retained_week_1
from auth.users u
group by 1 order by 1 desc;
