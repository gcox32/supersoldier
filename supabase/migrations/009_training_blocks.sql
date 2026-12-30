-- ============================================================================
-- 009: Reusable Training Blocks (Finishers & Lagging-Part Emphasis Blocks)
-- Allows tacking on a reusable conditioning, core, or emphasis block at the
-- end of a live workout, with optional superset/circuit grouping inside.
-- ============================================================================

create table if not exists public.training_blocks (
  id text primary key,
  name text not null,
  category text not null default 'emphasis', -- 'conditioning' | 'core' | 'emphasis'
  focus_label text not null default '',      -- e.g. 'Shoulders', 'Forearms', 'Core', 'Conditioning'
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

alter table public.training_blocks enable row level security;
alter table public.training_block_exercises enable row level security;

drop policy if exists "authenticated_all_training_blocks" on public.training_blocks;
drop policy if exists "authenticated_all_training_block_exercises" on public.training_block_exercises;

create policy "authenticated_all_training_blocks"
  on public.training_blocks for all to authenticated
  using (auth.uid() is not null) with check (auth.uid() is not null);

create policy "authenticated_all_training_block_exercises"
  on public.training_block_exercises for all to authenticated
  using (auth.uid() is not null) with check (auth.uid() is not null);
