-- ============================================================================
-- PROJECT: REBIRTH // SUPERSOLDIER — Nutrition & Fueling System Migration
-- Run this in your Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. User Nutrition Profile & Goal Math Settings
create table if not exists public.nutrition_profiles (
  id text primary key,                        -- e.g. 'default'
  birth_date date not null default '1995-01-01',
  activity_level text not null default 'moderate', -- 'sedentary' | 'light' | 'moderate' | 'very_active'
  goal_mode text not null default 'lean_bulk',     -- 'cut' | 'maintain' | 'lean_bulk' | 'bulk'
  weekly_rate_lbs numeric not null default 0.5,
  macro_preset text not null default 'balanced',   -- 'balanced' | 'high_carb' | 'lower_carb' | 'custom'
  protein_g_per_lb numeric not null default 1.0,
  fat_g_per_lb numeric not null default 0.32,
  training_day_kcal_delta integer not null default 0,
  custom_kcal_override integer,
  custom_protein_override integer,
  custom_carbs_override integer,
  custom_fat_override integer,
  updated_at timestamptz not null default now()
);

-- 2. Canonical Food Database (per 100g / 100ml anchor)
create table if not exists public.foods (
  id text primary key,
  name text not null,
  aliases text[] not null default '{}',
  brand text,
  category text not null default 'other',
  prep_state text not null default 'prepared',     -- 'raw' | 'cooked' | 'prepared'
  barcode text,
  photo_url text,
  source text not null default 'user',             -- 'seed' | 'user' | 'usda' | 'open_food_facts' | 'llm'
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

-- 3. Food-Specific Serving / Unit Translations
create table if not exists public.food_servings (
  id text primary key,
  food_id text not null references public.foods(id) on delete cascade,
  label text not null,
  gram_weight numeric not null,
  is_default boolean not null default false
);

create index if not exists idx_food_servings_food_id on public.food_servings (food_id);

-- 4. Reusable Composite Meals / Recipes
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

-- 5. Daily Food Log Entries (denormalized macros preserve historical accuracy)
create table if not exists public.food_log_entries (
  id text primary key,
  logged_date date not null,
  logged_at timestamptz not null default now(),
  meal_slot text not null default 'snack',         -- 'breakfast' | 'lunch' | 'dinner' | 'peri_workout' | 'snack'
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

-- 6. Daily Target Snapshots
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

-- 7. Row Level Security (Single-User Authenticated)
alter table public.nutrition_profiles enable row level security;
alter table public.foods enable row level security;
alter table public.food_servings enable row level security;
alter table public.meals enable row level security;
alter table public.meal_ingredients enable row level security;
alter table public.food_log_entries enable row level security;
alter table public.daily_nutrition_targets enable row level security;

do $$
declare
  tbl text;
  pol text;
begin
  foreach tbl in array array[
    'nutrition_profiles',
    'foods',
    'food_servings',
    'meals',
    'meal_ingredients',
    'food_log_entries',
    'daily_nutrition_targets'
  ] loop
    pol := 'authenticated_all_' || tbl;
    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = tbl and policyname = pol
    ) then
      execute format(
        'create policy %I on public.%I for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null)',
        pol, tbl
      );
    end if;
  end loop;
end $$;
