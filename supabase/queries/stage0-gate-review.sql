-- Exhale Stage 0 gate review. Read-only: it only SELECTs.
-- Run it in the Supabase SQL editor (project hlipziitsogzzadkikfp).
-- It returns ONE cell of JSON. Copy that cell and paste it back to Claude.
-- Replace OWNER_EMAIL with the owner's sign-in email (add any other test-account emails) before running.
-- To measure one cohort, such as a recruitment round, set cohort_start to the round's first day.
-- Only browser identities whose first event falls on or after that date are counted.
-- Leave it at 2000-01-01 to count everyone.

with params as (
  select date '2000-01-01' as cohort_start
),
owner as (
  select id from auth.users
  where lower(email) in ('OWNER_EMAIL')
),
ev_all as (
  select e.user_id,
         e.event,
         coalesce(e.properties, '{}'::jsonb) as p,
         e.created_at,
         (e.created_at at time zone 'UTC')::date as day,
         coalesce(u.is_anonymous, true) as anon
  from public.app_events e
  left join auth.users u on u.id = e.user_id
  where e.user_id is not null
    and e.user_id not in (select id from owner)
),
cohort as (
  select user_id from ev_all
  group by user_id
  having min(created_at) >= (select cohort_start from params)
),
ev as (
  select * from ev_all
  where user_id in (select user_id from cohort)
),
starts as (
  select * from ev
  where event = 'session_started'
    and coalesce(p->>'resumed', 'false') <> 'true'
),
completes as (
  select * from ev where event = 'session_complete'
),
exits as (
  select * from ev where event = 'session_exited'
),
user_days as (
  select user_id,
         bool_and(anon) as anon,
         count(distinct day) as active_days,
         min(day) as first_day,
         max(day) as last_day
  from starts
  group by user_id
),
user_completes as (
  select user_id, count(*) as n
  from completes
  group by user_id
),
first_starts as (
  select distinct on (user_id) user_id, created_at
  from starts
  order by user_id, created_at
),
first_session as (
  -- Events before 2026-12 carry no session id (see session_endings for later sessions).
  -- A first session counts as finished when a completion arrives before that identity's
  -- next fresh start, or within an hour if there is none.
  select f.user_id,
         exists (
           select 1 from completes c
           where c.user_id = f.user_id
             and c.created_at > f.created_at
             and c.created_at < coalesce(
               (select min(s.created_at) from starts s
                where s.user_id = f.user_id and s.created_at > f.created_at),
               f.created_at + interval '1 hour')
         ) as completed
  from first_starts f
),
monthly as (
  select to_char(day, 'YYYY-MM') as m,
         count(distinct user_id) as users_n,
         count(*) as starts_n
  from starts
  group by 1
),
monthly_new as (
  select to_char(first_day, 'YYYY-MM') as m, count(*) as new_users_n
  from user_days
  group by 1
),
monthly_completes as (
  select to_char(day, 'YYYY-MM') as m, count(*) as completes_n
  from completes
  group by 1
),
rhythm_stats as (
  -- Current rhythm set (Soft/Box/Flow/Relax) has been stable since 2026-06-22.
  select coalesce(p->>'rhythm', '(none)') as r,
         count(*) filter (where event = 'session_started'
                            and coalesce(p->>'resumed', 'false') <> 'true') as starts_n,
         count(*) filter (where event = 'session_complete') as completes_n,
         count(*) filter (where event = 'session_exited'
                            and coalesce(p->>'phase', '') <> 'settle') as breathing_exits_n,
         count(distinct user_id) filter (where event = 'session_started') as users_n
  from ev
  where created_at >= '2026-06-22'
  group by 1
),
length_stats as (
  select coalesce(p->>'length', '(none)') as l,
         count(*) filter (where event = 'session_started'
                            and coalesce(p->>'resumed', 'false') <> 'true') as starts_n,
         count(*) filter (where event = 'session_complete') as completes_n
  from ev
  where event in ('session_started', 'session_complete')
  group by 1
),
exit_phase as (
  select coalesce(p->>'phase', '(none)') as phase,
         count(*) as exit_n,
         round(percentile_cont(0.5) within group (
           order by (p->>'elapsed')::numeric / nullif((p->>'duration')::numeric, 0)
         )::numeric, 2) as median_fraction_done
  from exits
  group by 1
),
tracked_sessions as (
  -- Sessions logged with a session_id (shipped 2026-12). Each visit to the session screen
  -- gets one id. A resume within the 60-second window is a new visit with a new id.
  select p->>'session_id' as sid,
         bool_or(event = 'session_started'
                 and coalesce(p->>'resumed', 'false') <> 'true') as fresh_start,
         bool_or(event = 'session_started' and p->>'resumed' = 'true') as resumed,
         -- Any event, not just the start: a start without Beginning in (Breathe again,
         -- resume) can be logged before the browser has granted the lock.
         bool_or(p->>'wake_lock' = 'true') as wake_lock,
         bool_or(event = 'session_complete') as completed,
         bool_or(event = 'session_exited') as exited,
         bool_or(event = 'session_left') as left_screen,
         count(*) filter (where event = 'session_hidden') as hides,
         (array_agg(event order by created_at desc))[1] as last_event,
         (array_agg(p order by created_at desc))[1] as last_p
  from ev
  where p ? 'session_id'
  group by 1
),
tracked_endings as (
  select *,
         case
           when completed then 'completed'
           when exited then 'exited'
           when left_screen then 'left_screen'
           when last_event = 'session_hidden' then 'hidden_no_return'
           else 'no_signal'
         end as ending
  from tracked_sessions
  where not resumed
)
select jsonb_pretty(jsonb_build_object(
  'window', jsonb_build_object(
    'cohort_start', (select cohort_start from params),
    'first_event', (select min(created_at) from ev),
    'last_event', (select max(created_at) from ev),
    'owner_accounts_excluded', (select count(*) from owner)
  ),
  'overall', jsonb_build_object(
    'users_any_event', (select count(distinct user_id) from ev),
    'users_started', (select count(*) from user_days),
    'users_completed', (select count(*) from user_completes),
    'fresh_starts', (select count(*) from starts),
    'resumed_starts', (select count(*) from ev
                       where event = 'session_started' and p->>'resumed' = 'true'),
    'completes', (select count(*) from completes),
    'exits_during_settle', (select count(*) from exits where p->>'phase' = 'settle'),
    'exits_during_breathing', (select count(*) from exits
                               where coalesce(p->>'phase', '') <> 'settle')
  ),
  'first_session', jsonb_build_object(
    'users', (select count(*) from first_session),
    'completed', (select count(*) from first_session where completed)
  ),
  'return_use', jsonb_build_object(
    'users_active_2plus_days', (select count(*) from user_days where active_days >= 2),
    'users_active_3plus_days', (select count(*) from user_days where active_days >= 3),
    'users_back_after_7plus_days', (select count(*) from user_days
                                    where last_day - first_day >= 7),
    'anonymous_users_active_2plus_days', (select count(*) from user_days
                                          where active_days >= 2 and anon),
    'signed_in_users_who_started', (select count(*) from user_days where not anon),
    'users_by_completed_sessions', (select jsonb_build_object(
        '1', count(*) filter (where n = 1),
        '2-3', count(*) filter (where n between 2 and 3),
        '4-9', count(*) filter (where n between 4 and 9),
        '10+', count(*) filter (where n >= 10))
      from user_completes)
  ),
  'by_month', (select jsonb_object_agg(m.m, jsonb_build_object(
        'users', m.users_n,
        'new_users', coalesce(n.new_users_n, 0),
        'fresh_starts', m.starts_n,
        'completes', coalesce(c.completes_n, 0)))
      from monthly m
      left join monthly_new n on n.m = m.m
      left join monthly_completes c on c.m = m.m),
  'by_rhythm_since_2026_06_22', (select jsonb_object_agg(r, jsonb_build_object(
        'starts', starts_n,
        'completes', completes_n,
        'breathing_exits', breathing_exits_n,
        'users', users_n))
      from rhythm_stats),
  'by_length', (select jsonb_object_agg(l, jsonb_build_object(
        'starts', starts_n,
        'completes', completes_n))
      from length_stats),
  'exits_by_phase', (select jsonb_object_agg(phase, jsonb_build_object(
        'exits', exit_n,
        'median_fraction_done', median_fraction_done))
      from exit_phase),
  'session_endings', jsonb_build_object(
    -- Only sessions that carry a session_id. "breathing" means guided breathing began
    -- (a fresh session_started); "settle_only" means the visit ended during Beginning in.
    'breathing', (select jsonb_object_agg(ending, n) from (
        select ending, count(*) as n from tracked_endings
        where fresh_start group by 1) x),
    'settle_only', (select jsonb_object_agg(ending, n) from (
        select ending, count(*) as n from tracked_endings
        where not fresh_start group by 1) x),
    'breathing_with_wake_lock', (select count(*) from tracked_endings
                                 where fresh_start and wake_lock),
    'completed_after_a_hide', (select count(*) from tracked_endings
                               where fresh_start and completed and hides > 0),
    'hidden_no_return', (select jsonb_build_object(
        'median_elapsed_s', round(percentile_cont(0.5) within group (
            order by (last_p->>'elapsed')::numeric)::numeric, 0),
        'by_state', (select jsonb_object_agg(s, n) from (
            select coalesce(last_p->>'state', '(none)') as s, count(*) as n
            from tracked_endings
            where fresh_start and ending = 'hidden_no_return' group by 1) y),
        'by_phase', (select jsonb_object_agg(ph, n) from (
            select coalesce(last_p->>'phase', '(none)') as ph, count(*) as n
            from tracked_endings
            where fresh_start and ending = 'hidden_no_return' group by 1) z))
      from tracked_endings
      where fresh_start and ending = 'hidden_no_return'),
    'left_screen_median_elapsed_s', (select round(percentile_cont(0.5) within group (
        order by (last_p->>'elapsed')::numeric)::numeric, 0)
      from tracked_endings
      where fresh_start and ending = 'left_screen')
  )
)) as stage0_gate_review;
