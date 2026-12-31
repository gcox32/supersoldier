-- ============================================================================
-- PROJECT: REBIRTH // SUPERSOLDIER — Supabase Postgres Schema & Storage Setup
-- Run this in your Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Exercise Armory
create table if not exists public.exercises (
  id text primary key,
  name text not null,
  aliases text[] not null default '{}',
  muscle_group text not null,
  secondary_muscles text[] default '{}',
  equipment text not null default 'barbell',
  leverage_tier text not null default 'standard',
  tracking_mode text not null default 'weight_reps',
  domains text[] not null default '{}',
  taxonomy_source text,
  compound jsonb,
  isolation jsonb,
  conditioning jsonb,
  core jsonb,
  cues text not null default '',
  video_url text,
  thumbnail_url text,
  movie_ref_quote text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Workout Blueprints (Templates)
create table if not exists public.workout_templates (
  id text primary key,
  name text not null,
  codename text not null default '',
  description text not null default '',
  focus text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.template_exercises (
  id text primary key,
  template_id text not null references public.workout_templates(id) on delete cascade,
  exercise_id text not null references public.exercises(id) on delete cascade,
  order_index integer not null default 0,
  target_sets integer not null default 3,
  target_reps text not null default '8-12',
  rest_seconds integer not null default 90,
  circuit_group text,
  notes text
);

-- 2b. Reusable Training Blocks (Finishers & Lagging-Part Emphasis Blocks)
create table if not exists public.training_blocks (
  id text primary key,
  name text not null,
  category text not null default 'emphasis',
  focus_label text not null default '',
  target_muscle_groups text[] not null default '{}',
  description text not null default '',
  estimated_minutes integer not null default 10,
  created_at timestamptz not null default now()
);

create table if not exists public.training_block_exercises (
  id text primary key,
  block_id text not null references public.training_blocks(id) on delete cascade,
  exercise_id text not null references public.exercises(id) on delete cascade,
  order_index integer not null default 0,
  target_sets integer not null default 3,
  target_reps text not null default '12-15',
  rest_seconds integer not null default 45,
  circuit_group text,
  notes text
);

-- 3. Workout Sessions & Sets
create table if not exists public.workout_sessions (
  id text primary key,
  template_id text references public.workout_templates(id) on delete set null,
  name text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  bodyweight_lbs numeric,
  notes text
);

create table if not exists public.workout_sets (
  id text primary key,
  session_id text not null references public.workout_sessions(id) on delete cascade,
  exercise_id text not null references public.exercises(id) on delete cascade,
  set_number integer not null,
  weight_lbs numeric not null default 0,
  reps integer not null default 0,
  duration_seconds integer,
  distance_meters numeric,
  rpe numeric,
  is_warmup boolean not null default false,
  is_pr boolean not null default false,
  completed boolean not null default false,
  completed_at timestamptz
);

-- 4. Project Rebirth Transformation Log
create table if not exists public.body_metrics (
  id text primary key,
  logged_at timestamptz not null default now(),
  weight_lbs numeric not null,
  chest_in numeric,
  arms_in numeric,
  waist_in numeric,
  shoulders_in numeric,
  thighs_in numeric,
  photo_url text,
  notes text
);

-- 5. SSR Media Vault (Movie Clips & Stills)
create table if not exists public.media_assets (
  id text primary key,
  slot_key text not null unique,
  title text not null,
  caption text not null default '',
  scene_quote text not null default '',
  media_type text not null default 'image',
  url text,
  loop boolean not null default true,
  muted boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 6. Scheduled / Planned Workouts (Calendar)
create table if not exists public.scheduled_workouts (
  id text primary key,
  scheduled_date date not null,
  template_id text references public.workout_templates(id) on delete set null,
  title text not null,
  notes text,
  created_at timestamptz not null default now()
);

-- 7. Timestamped Biometric Readings & Targets
create table if not exists public.biometric_readings (
  id text primary key,
  metric_key text not null,
  value numeric not null,
  unit text not null,
  measured_at timestamptz not null default now(),
  checkin_id text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_biometric_readings_key_time
  on public.biometric_readings (metric_key, measured_at desc);

create table if not exists public.biometric_targets (
  id text primary key,
  model_preset text not null default 'supersoldier',
  sex text not null default 'male',
  target_weight_lbs numeric,
  target_body_fat_pct numeric,
  target_waist_in numeric,
  target_shoulders_in numeric,
  target_chest_in numeric,
  target_arms_in numeric,
  target_thighs_in numeric,
  target_v_taper_ratio numeric not null default 1.618,
  max_whtr numeric not null default 0.47,
  updated_at timestamptz not null default now()
);

-- 8. Nutrition & Fueling System
create table if not exists public.nutrition_profiles (
  id text primary key,
  birth_date date not null default '1995-01-01',
  activity_level text not null default 'moderate',
  goal_mode text not null default 'lean_bulk',
  weekly_rate_lbs numeric not null default 0.5,
  macro_preset text not null default 'balanced',
  protein_g_per_lb numeric not null default 1.0,
  fat_g_per_lb numeric not null default 0.32,
  training_day_kcal_delta integer not null default 0,
  custom_kcal_override integer,
  custom_protein_override integer,
  custom_carbs_override integer,
  custom_fat_override integer,
  updated_at timestamptz not null default now()
);

create table if not exists public.foods (
  id text primary key,
  name text not null,
  aliases text[] not null default '{}',
  brand text,
  category text not null default 'other',
  prep_state text not null default 'prepared',
  barcode text,
  photo_url text,
  source text not null default 'user',
  external_id text,
  kcal_per_100g numeric not null,
  protein_per_100g numeric not null,
  carbs_per_100g numeric not null,
  fat_per_100g numeric not null,
  fiber_per_100g numeric,
  is_favorite boolean not null default false,
  use_count integer not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_foods_barcode on public.foods (barcode) where barcode is not null;

create table if not exists public.food_servings (
  id text primary key,
  food_id text not null references public.foods(id) on delete cascade,
  label text not null,
  gram_weight numeric not null,
  is_default boolean not null default false
);

create index if not exists idx_food_servings_food_id on public.food_servings (food_id);

create table if not exists public.meals (
  id text primary key,
  name text not null,
  notes text,
  servings_yield numeric not null default 1,
  is_favorite boolean not null default false,
  use_count integer not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.meal_ingredients (
  id text primary key,
  meal_id text not null references public.meals(id) on delete cascade,
  food_id text not null references public.foods(id) on delete cascade,
  serving_id text references public.food_servings(id) on delete set null,
  quantity numeric not null,
  gram_weight numeric not null
);

create index if not exists idx_meal_ingredients_meal_id on public.meal_ingredients (meal_id);

create table if not exists public.food_log_entries (
  id text primary key,
  logged_date date not null,
  logged_at timestamptz not null default now(),
  meal_slot text not null default 'snack',
  food_id text references public.foods(id) on delete set null,
  meal_id text references public.meals(id) on delete set null,
  display_name text not null,
  quantity numeric not null default 1,
  unit_label text not null default 'serving',
  gram_weight numeric,
  kcal numeric not null,
  protein_g numeric not null,
  carbs_g numeric not null,
  fat_g numeric not null,
  fiber_g numeric,
  is_estimated boolean not null default false,
  notes text
);

create index if not exists idx_food_log_entries_date on public.food_log_entries (logged_date desc);

create table if not exists public.daily_nutrition_targets (
  target_date date primary key,
  weight_lbs_used numeric not null,
  bmr integer not null,
  tdee integer not null,
  target_kcal integer not null,
  target_protein_g integer not null,
  target_carbs_g integer not null,
  target_fat_g integer not null,
  goal_mode text not null,
  is_training_day boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- Storage Bucket for Movie Clips, Stills, Exercise Demos & Progress Photos
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('ssr-media', 'ssr-media', true)
on conflict (id) do nothing;

-- Single-user authenticated RLS policies.
-- Disable public signups in Supabase Dashboard -> Authentication -> Sign In / Providers
-- and create your single user in Authentication -> Users.
-- Optional: replace `auth.uid() is not null` with `auth.uid() = 'YOUR-USER-UUID'::uuid`
-- for database-level single-UUID enforcement.
alter table public.exercises enable row level security;
alter table public.workout_templates enable row level security;
alter table public.template_exercises enable row level security;
alter table public.training_blocks enable row level security;
alter table public.training_block_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_sets enable row level security;
alter table public.body_metrics enable row level security;
alter table public.media_assets enable row level security;
alter table public.scheduled_workouts enable row level security;
alter table public.biometric_readings enable row level security;
alter table public.biometric_targets enable row level security;
alter table public.nutrition_profiles enable row level security;
alter table public.foods enable row level security;
alter table public.food_servings enable row level security;
alter table public.meals enable row level security;
alter table public.meal_ingredients enable row level security;
alter table public.food_log_entries enable row level security;
alter table public.daily_nutrition_targets enable row level security;

create policy "authenticated_all_exercises" on public.exercises for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_templates" on public.workout_templates for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_template_exercises" on public.template_exercises for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_training_blocks" on public.training_blocks for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_training_block_exercises" on public.training_block_exercises for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_sessions" on public.workout_sessions for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_sets" on public.workout_sets for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_body_metrics" on public.body_metrics for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_media_assets" on public.media_assets for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_scheduled_workouts" on public.scheduled_workouts for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_biometric_readings" on public.biometric_readings for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_biometric_targets" on public.biometric_targets for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_nutrition_profiles" on public.nutrition_profiles for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_foods" on public.foods for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_food_servings" on public.food_servings for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_meals" on public.meals for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_meal_ingredients" on public.meal_ingredients for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_food_log_entries" on public.food_log_entries for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_daily_nutrition_targets" on public.daily_nutrition_targets for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);

-- Media bucket stays readable for direct <img>/<video>/AVPlayer URLs,
-- while uploads, updates, and deletes require an authenticated session.
create policy "public_read_ssr_media"
  on storage.objects for select
  using (bucket_id = 'ssr-media');

create policy "authenticated_write_ssr_media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'ssr-media' and auth.uid() is not null);

create policy "authenticated_update_ssr_media"
  on storage.objects for update to authenticated
  using (bucket_id = 'ssr-media' and auth.uid() is not null);

create policy "authenticated_delete_ssr_media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'ssr-media' and auth.uid() is not null);
