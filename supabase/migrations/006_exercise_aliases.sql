-- ============================================================================
-- 006: Exercise Lookup Aliases (Search & Import Deduplication Synonyms)
-- ============================================================================

alter table public.exercises
  add column if not exists aliases text[] not null default '{}';

-- Backfill common lookup synonyms on starter Armory exercises (only when empty)
update public.exercises set aliases = array['Incline DB Bench', 'DB Incline Press']
  where id = 'ex-incline-db-press' and cardinality(aliases) = 0;

update public.exercises set aliases = array['Flat Bench', 'BB Bench', 'Bench Press']
  where id = 'ex-barbell-bench' and cardinality(aliases) = 0;

update public.exercises set aliases = array['Pull-Up', 'Pullup', 'Weighted Pullup']
  where id = 'ex-weighted-pullup' and cardinality(aliases) = 0;

update public.exercises set aliases = array['Incline DB Row', 'Chest Supported Row']
  where id = 'ex-chest-supported-row' and cardinality(aliases) = 0;

update public.exercises set aliases = array['OHP', 'Military Press', 'Strict Press', 'Barbell OHP']
  where id = 'ex-ohp' and cardinality(aliases) = 0;

update public.exercises set aliases = array['Side Delt Raise', 'Cable Side Raise']
  where id = 'ex-lateral-raise' and cardinality(aliases) = 0;

update public.exercises set aliases = array['Barbell Squat', 'BB Squat', 'Squat']
  where id = 'ex-barbell-squat' and cardinality(aliases) = 0;

update public.exercises set aliases = array['RDL', 'Barbell RDL']
  where id = 'ex-rdl' and cardinality(aliases) = 0;

update public.exercises set aliases = array['Incline DB Curl']
  where id = 'ex-incline-curl' and cardinality(aliases) = 0;

update public.exercises set aliases = array['Rope Pushdown', 'Tricep Pushdown']
  where id = 'ex-rope-pushdown' and cardinality(aliases) = 0;

update public.exercises set aliases = array['HLR']
  where id = 'ex-hanging-leg-raise' and cardinality(aliases) = 0;

update public.exercises set aliases = array['Sprints', 'HIIT Sprints']
  where id = 'ex-sprint-intervals' and cardinality(aliases) = 0;

update public.exercises set aliases = array['Zone 2 Run', 'Easy Run', 'Tempo Run']
  where id = 'ex-tempo-run' and cardinality(aliases) = 0;

update public.exercises set aliases = array['KB Swing']
  where id = 'ex-kb-swing' and cardinality(aliases) = 0;
