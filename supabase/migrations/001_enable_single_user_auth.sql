-- ============================================================================
-- Migration 001: Lock down RLS to authenticated single-user access
-- Run this in your Supabase Dashboard -> SQL Editor on an existing database.
--
-- Before or after running this:
--   1. Go to Authentication -> Sign In / Providers and disable "Allow new users to sign up".
--   2. Go to Authentication -> Users -> Add user -> Create new user (your email & password).
--   3. Optional: to pin RLS to your exact user UUID at the database level,
--      replace `auth.uid() is not null` below with `auth.uid() = 'YOUR-USER-UUID'::uuid`.
-- ============================================================================

-- Ensure scheduled_workouts exists for databases initialized before Calendar view was added
create table if not exists public.scheduled_workouts (
  id text primary key,
  scheduled_date date not null,
  template_id text references public.workout_templates(id) on delete set null,
  title text not null,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.scheduled_workouts enable row level security;

-- Drop legacy open policies if they exist
drop policy if exists "personal_all_exercises" on public.exercises;
drop policy if exists "personal_all_templates" on public.workout_templates;
drop policy if exists "personal_all_template_exercises" on public.template_exercises;
drop policy if exists "personal_all_sessions" on public.workout_sessions;
drop policy if exists "personal_all_sets" on public.workout_sets;
drop policy if exists "personal_all_body_metrics" on public.body_metrics;
drop policy if exists "personal_all_media_assets" on public.media_assets;
drop policy if exists "personal_all_scheduled_workouts" on public.scheduled_workouts;

-- Drop new policy names as well so this migration is idempotent
drop policy if exists "authenticated_all_exercises" on public.exercises;
drop policy if exists "authenticated_all_templates" on public.workout_templates;
drop policy if exists "authenticated_all_template_exercises" on public.template_exercises;
drop policy if exists "authenticated_all_sessions" on public.workout_sessions;
drop policy if exists "authenticated_all_sets" on public.workout_sets;
drop policy if exists "authenticated_all_body_metrics" on public.body_metrics;
drop policy if exists "authenticated_all_media_assets" on public.media_assets;
drop policy if exists "authenticated_all_scheduled_workouts" on public.scheduled_workouts;

-- Create authenticated-only table policies
create policy "authenticated_all_exercises" on public.exercises for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_templates" on public.workout_templates for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_template_exercises" on public.template_exercises for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_sessions" on public.workout_sessions for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_sets" on public.workout_sets for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_body_metrics" on public.body_metrics for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_media_assets" on public.media_assets for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated_all_scheduled_workouts" on public.scheduled_workouts for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);

-- Lock down ssr-media storage writes/updates/deletes to authenticated sessions
drop policy if exists "public_write_ssr_media" on storage.objects;
drop policy if exists "public_update_ssr_media" on storage.objects;
drop policy if exists "public_delete_ssr_media" on storage.objects;
drop policy if exists "authenticated_write_ssr_media" on storage.objects;
drop policy if exists "authenticated_update_ssr_media" on storage.objects;
drop policy if exists "authenticated_delete_ssr_media" on storage.objects;

create policy "authenticated_write_ssr_media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'ssr-media' and auth.uid() is not null);

create policy "authenticated_update_ssr_media"
  on storage.objects for update to authenticated
  using (bucket_id = 'ssr-media' and auth.uid() is not null);

create policy "authenticated_delete_ssr_media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'ssr-media' and auth.uid() is not null);
