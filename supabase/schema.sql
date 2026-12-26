-- ============================================================================
-- PROJECT: REBIRTH // SUPERSOLDIER — Supabase Postgres Schema & Storage Setup
-- Run this in your Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Exercise Armory
create table if not exists public.exercises (
  id text primary key,
  name text not null,
  muscle_group text not null,
  secondary_muscles text[] default '{}',
  equipment text not null default 'barbell',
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
  notes text
);

-- 3. Workout Sessions & Sets
create table if not exists public.workout_sessions (
  id text primary key,
  template_id text references public.workout_templates(id) on delete set null,
  name text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  notes text
);

create table if not exists public.workout_sets (
  id text primary key,
  session_id text not null references public.workout_sessions(id) on delete cascade,
  exercise_id text not null references public.exercises(id) on delete cascade,
  set_number integer not null,
  weight_lbs numeric not null default 0,
  reps integer not null default 0,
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
alter table public.workout_sessions enable row level security;
alter table public.workout_sets enable row level security;
alter table public.body_metrics enable row level security;
alter table public.media_assets enable row level security;
alter table public.scheduled_workouts enable row level security;
alter table public.biometric_readings enable row level security;
alter table public.biometric_targets enable row level security;

create policy "authenticated_all_exercises" on public.exercises for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_templates" on public.workout_templates for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_template_exercises" on public.template_exercises for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_sessions" on public.workout_sessions for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_sets" on public.workout_sets for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_body_metrics" on public.body_metrics for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_media_assets" on public.media_assets for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_scheduled_workouts" on public.scheduled_workouts for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_biometric_readings" on public.biometric_readings for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_biometric_targets" on public.biometric_targets for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);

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
