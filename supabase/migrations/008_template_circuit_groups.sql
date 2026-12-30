-- ============================================================================
-- 008: Template Exercise Circuit / Superset Grouping
-- Allows grouping contiguous exercises within a workout template into a
-- superset (2 exercises) or circuit (3+ exercises) via a shared circuit_group
-- identifier. Null means straight sets.
-- ============================================================================

alter table public.template_exercises
  add column if not exists circuit_group text;
