-- ============================================================================
-- Migration 014: Backfill Exercise Tracking Modes
-- Ensures Heavy Sled Push Sprint, loaded carries, conditioning intervals,
-- isometric holds, and bodyweight exercises store accurate tracking_mode values
-- instead of relying solely on the column default ('weight_reps').
-- ============================================================================

update public.exercises
set tracking_mode = 'load_carry'
where tracking_mode = 'weight_reps'
  and (
    lower(name) like '%sled%'
    or lower(name) like '%prowler%'
    or lower(name) like '%farmer%'
    or lower(name) like '%suitcase%'
    or lower(name) like '%carry%'
    or lower(name) like '%ruck%'
  );

update public.exercises
set tracking_mode = 'time_distance'
where tracking_mode = 'weight_reps'
  and (
    lower(name) like '%run%'
    or lower(name) like '%sprint%'
    or lower(name) like '%walk%'
    or lower(name) like '%row erg%'
    or lower(name) like '%skierg%'
    or lower(name) like '%swim%'
  );

update public.exercises
set tracking_mode = 'time_only'
where tracking_mode = 'weight_reps'
  and (
    lower(name) like '%plank%'
    or lower(name) like '%hollow%'
    or lower(name) like '%dead hang%'
    or lower(name) like '%assault bike%'
    or lower(name) like '%air bike%'
    or lower(name) like '%rope interval%'
    or lower(name) like '%jump rope%'
    or lower(name) like '%hold%'
  );

update public.exercises
set tracking_mode = 'bodyweight_reps'
where tracking_mode = 'weight_reps'
  and (
    equipment = 'bodyweight'
    or lower(name) like '%ab wheel%'
  );
