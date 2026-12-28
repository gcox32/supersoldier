-- ============================================================================
-- 005: Exercise Leverage Tier (Silhouette & Hypertrophy Leverage Ranking)
-- ============================================================================

alter table public.exercises
  add column if not exists leverage_tier text not null default 'standard';

-- Backfill starter Armory exercises with domain-calibrated leverage tiers
update public.exercises
set leverage_tier = 'apex'
where id in (
  'ex-incline-db-press',
  'ex-weighted-pullup',
  'ex-lateral-raise',
  'ex-barbell-squat',
  'ex-rdl',
  'ex-incline-curl',
  'ex-standing-calf-raise',
  'ex-plate-neck-curl'
) and leverage_tier = 'standard';

update public.exercises
set leverage_tier = 'high'
where id in (
  'ex-barbell-bench',
  'ex-chest-supported-row',
  'ex-ohp',
  'ex-rope-pushdown',
  'ex-hanging-leg-raise',
  'ex-seated-calf-raise',
  'ex-neck-extension'
) and leverage_tier = 'standard';
