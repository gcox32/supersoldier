-- ============================================================================
-- PROJECT: REBIRTH // SUPERSOLDIER — Biometrics Time-Series & Targets Migration
-- Run this in your Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Individual Timestamped Biometric Readings
create table if not exists public.biometric_readings (
  id text primary key,
  metric_key text not null,        -- 'weight' | 'waist' | 'neck' | 'shoulders' | 'chest' | 'arms' | 'thighs' | 'calves' | 'hips' | 'body_fat_pct' | 'height' | 'wrist'
  value numeric not null,
  unit text not null,              -- 'lb' | 'in' | 'pct' | 'kg' | 'cm'
  measured_at timestamptz not null default now(),
  checkin_id text,                 -- optional grouping ID for multi-measure check-ins / photos
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_biometric_readings_key_time
  on public.biometric_readings (metric_key, measured_at desc);

-- 2. User Biometric Targets & Proportion Model
create table if not exists public.biometric_targets (
  id text primary key,             -- e.g. 'default'
  model_preset text not null default 'supersoldier', -- 'supersoldier' | 'athletic' | 'custom'
  sex text not null default 'male',                  -- 'male' | 'female'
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

-- 3. Row Level Security (Single-User Authenticated)
alter table public.biometric_readings enable row level security;
alter table public.biometric_targets enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'biometric_readings' and policyname = 'authenticated_all_biometric_readings'
  ) then
    create policy "authenticated_all_biometric_readings"
      on public.biometric_readings for all to authenticated
      using (auth.uid() is not null) with check (auth.uid() is not null);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'biometric_targets' and policyname = 'authenticated_all_biometric_targets'
  ) then
    create policy "authenticated_all_biometric_targets"
      on public.biometric_targets for all to authenticated
      using (auth.uid() is not null) with check (auth.uid() is not null);
  end if;
end $$;

-- 4. One-Time Idempotent Backfill from Legacy body_metrics
insert into public.biometric_readings (id, metric_key, value, unit, measured_at, checkin_id, notes)
select id || '-weight', 'weight', weight_lbs, 'lb', logged_at, id, notes
from public.body_metrics
where weight_lbs is not null
on conflict (id) do nothing;

insert into public.biometric_readings (id, metric_key, value, unit, measured_at, checkin_id, notes)
select id || '-waist', 'waist', waist_in, 'in', logged_at, id, notes
from public.body_metrics
where waist_in is not null
on conflict (id) do nothing;

insert into public.biometric_readings (id, metric_key, value, unit, measured_at, checkin_id, notes)
select id || '-shoulders', 'shoulders', shoulders_in, 'in', logged_at, id, notes
from public.body_metrics
where shoulders_in is not null
on conflict (id) do nothing;

insert into public.biometric_readings (id, metric_key, value, unit, measured_at, checkin_id, notes)
select id || '-chest', 'chest', chest_in, 'in', logged_at, id, notes
from public.body_metrics
where chest_in is not null
on conflict (id) do nothing;

insert into public.biometric_readings (id, metric_key, value, unit, measured_at, checkin_id, notes)
select id || '-arms', 'arms', arms_in, 'in', logged_at, id, notes
from public.body_metrics
where arms_in is not null
on conflict (id) do nothing;

insert into public.biometric_readings (id, metric_key, value, unit, measured_at, checkin_id, notes)
select id || '-thighs', 'thighs', thighs_in, 'in', logged_at, id, notes
from public.body_metrics
where thighs_in is not null
on conflict (id) do nothing;
