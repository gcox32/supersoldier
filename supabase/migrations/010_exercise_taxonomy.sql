-- ============================================================================
-- 010: Exercise Taxonomy Schema & WorkoutSet Duration/Distance Metrics
-- Adds 4-domain taxonomy metadata + tracking_mode to public.exercises,
-- duration/distance fields to public.workout_sets, and inserts Handstand Push-Up.
-- ============================================================================

alter table public.exercises
  add column if not exists tracking_mode text not null default 'weight_reps',
  add column if not exists domains text[] not null default '{}',
  add column if not exists taxonomy_source text,
  add column if not exists compound jsonb,
  add column if not exists isolation jsonb,
  add column if not exists conditioning jsonb,
  add column if not exists core jsonb;

alter table public.workout_sets
  add column if not exists duration_seconds integer,
  add column if not exists distance_meters numeric;

insert into public.exercises (id, name, aliases, muscle_group, secondary_muscles, equipment, leverage_tier, cues, movie_ref_quote)
values (
  'ex-hspu',
  'Handstand Push-Up',
  array['HSPU', 'Wall Handstand Push-Up'],
  'shoulders',
  array['triceps', 'core'],
  'bodyweight',
  'high',
  'Hollow-body line against wall, lower head smoothly to tripod position in front of hands, press cleanly to lockout.',
  'Free-body closed-chain vertical pressing mastery.'
)
on conflict (id) do nothing;
