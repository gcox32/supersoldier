-- ============================================================================
-- 007: Workout Session Bodyweight Snapshot
-- Captures the athlete's bodyweight at the time of each workout session so
-- bodyweight and weighted-bodyweight exercises (e.g. pull-ups, dips) preserve
-- accurate total load, e1RM, and PR progression as bodyweight changes.
-- ============================================================================

alter table public.workout_sessions
  add column if not exists bodyweight_lbs numeric;

-- Backfill existing sessions using the latest weight reading at or before
-- session.started_at (falling back to body_metrics if no biometric_readings exist).
update public.workout_sessions ws
set bodyweight_lbs = round(coalesce(
  (
    select case when br.unit = 'kg' then br.value * 2.20462262 else br.value end
    from public.biometric_readings br
    where br.metric_key = 'weight'
      and br.measured_at <= ws.started_at
    order by br.measured_at desc
    limit 1
  ),
  (
    select bm.weight_lbs
    from public.body_metrics bm
    where bm.logged_at <= ws.started_at
    order by bm.logged_at desc
    limit 1
  )
)::numeric, 1)
where ws.bodyweight_lbs is null;
