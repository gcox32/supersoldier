-- ============================================================================
-- Migration 013: Replace Workout Templates with 6 Super Soldier Workouts
-- Grounded in docs/PHILOSOPHY.md, docs/TRAINING_DIRECTION_LOGIC.md, and
-- docs/EXERCISE_TAXONOMY.md.
--
-- Safe for existing history: workout_sessions.template_id and
-- scheduled_workouts.template_id use ON DELETE SET NULL; template_exercises
-- uses ON DELETE CASCADE.
-- ============================================================================

begin;

delete from public.workout_templates;

insert into public.workout_templates (id, name, codename, description, focus)
values
  (
    'tpl-push-a',
    'Upper Push A — Clavicular Armor',
    'PUSH A',
    'Heavy clavicular chest and weighted dips backed by medial-delt width, long-head triceps, and anti-extension trunk armor.',
    'Upper Chest / Medial Delts / Triceps / Core'
  ),
  (
    'tpl-pull-a',
    'Upper Pull A — V-Taper & Width',
    'PULL A',
    'Weighted vertical pulling and chest-supported thickness paired with rear-delt caps, lengthened biceps, and anterior neck armor.',
    'Lats / Upper Back / Rear Delts / Biceps / Neck'
  ),
  (
    'tpl-legs-a',
    'Lower Body A — Quad Drive & Hinge',
    'LEGS A',
    'Heavy axial squatting and RDL strength anchored with unilateral athletic drive, lengthened hamstrings, calves, and flexion core.',
    'Quads / Hamstrings / Calves / Core'
  ),
  (
    'tpl-push-b',
    'Upper Push B — Overhead & Chest Shelf',
    'PUSH B',
    'Standing overhead pressing authority paired with incline and flat chest volume, side-delt width, heavy triceps, and anti-rotation core.',
    'Overhead Strength / Chest / Medial Delts / Triceps / Core'
  ),
  (
    'tpl-pull-b',
    'Upper Pull B — Thickness, Arms & Collar',
    'PULL B',
    'Weighted chin-ups and strict dumbbell rows backed by rotator-cuff longevity, direct arm volume, and posterior neck armor.',
    'Back / Arms / Rear Delts / Neck'
  ),
  (
    'tpl-engine',
    'Lower B & Super Soldier Engine',
    'ENGINE',
    'Total-body force, ballistic hip power, heavy loaded carries, posterior spinal armor, and polarized speed + Zone 2 engine.',
    'Total-Body Power / Carries / Speed / Aerobic Base'
  );

insert into public.template_exercises (id, template_id, exercise_id, order_index, target_sets, target_reps, rest_seconds, notes)
values
  -- 1. Upper Push A
  ('te-pa-1', 'tpl-push-a', 'ex-incline-bb-bench', 0, 4, '5-7', 150, 'Strength anchor — build the upper-chest shelf.'),
  ('te-pa-2', 'tpl-push-a', 'ex-weighted-dip', 1, 3, '6-10', 120, 'Closed-chain Z2 relative strength & lower-pec sweep.'),
  ('te-pa-3', 'tpl-push-a', 'ex-seated-db-ohp', 2, 3, '8-10', 105, null),
  ('te-pa-4', 'tpl-push-a', 'ex-lateral-raise', 3, 4, '12-15', 60, '#1 silhouette priority — constant-tension side delt cap.'),
  ('te-pa-5', 'tpl-push-a', 'ex-overhead-tri-ext', 4, 3, '10-12', 75, 'Lengthened-bias triceps long-head hypertrophy.'),
  ('te-pa-6', 'tpl-push-a', 'ex-ab-wheel', 5, 3, '10-12', 60, '360° trunk armor — anti-extension.'),

  -- 2. Upper Pull A
  ('te-pla-1', 'tpl-pull-a', 'ex-weighted-pullup', 0, 4, '5-8', 150, 'Relative-strength anchor & primary lat-width builder.'),
  ('te-pla-2', 'tpl-pull-a', 'ex-tbar-row', 1, 4, '8-10', 120, 'Braced Z0 mid-back thickness with zero lower-back fatigue.'),
  ('te-pla-3', 'tpl-pull-a', 'ex-high-to-low-row', 2, 3, '10-12', 90, 'High-to-low Y:+1 vector for lower-lat V-taper sweep.'),
  ('te-pla-4', 'tpl-pull-a', 'ex-rear-delt-fly', 3, 4, '12-15', 60, '3D shoulder cap & posterior shoulder balance.'),
  ('te-pla-5', 'tpl-pull-a', 'ex-incline-curl', 4, 3, '10-12', 75, 'Lengthened-bias biceps long-head hypertrophy.'),
  ('te-pla-6', 'tpl-pull-a', 'ex-plate-neck-curl', 5, 3, '15-20', 60, 'Tier 2 collar symmetry — anterior neck thickness.'),

  -- 3. Lower Body A
  ('te-la-1', 'tpl-legs-a', 'ex-barbell-squat', 0, 4, '5-6', 180, 'Foundational lower-body strength & quad/glute mass.'),
  ('te-la-2', 'tpl-legs-a', 'ex-rdl', 1, 3, '6-8', 150, 'Heavy posterior-chain hinge.'),
  ('te-la-3', 'tpl-legs-a', 'ex-bulgarian-split-squat', 2, 3, '8-10', 90, 'Unilateral X3 athletic stability & thigh density.'),
  ('te-la-4', 'tpl-legs-a', 'ex-seated-leg-curl', 3, 3, '10-12', 75, 'Lengthened-bias hamstring hypertrophy.'),
  ('te-la-5', 'tpl-legs-a', 'ex-standing-calf-raise', 4, 4, '10-15', 60, 'Straight-knee gastrocnemius & sprint propulsion.'),
  ('te-la-6', 'tpl-legs-a', 'ex-hanging-leg-raise', 5, 3, '10-15', 60, '360° trunk armor — dynamic flexion + grip.'),

  -- 4. Upper Push B
  ('te-pb-1', 'tpl-push-b', 'ex-ohp', 0, 4, '5-6', 150, 'Standing Z1 overhead strength & full-body axial bracing.'),
  ('te-pb-2', 'tpl-push-b', 'ex-incline-db-press', 1, 4, '8-10', 120, 'Apex clavicular pec hypertrophy with full ROM.'),
  ('te-pb-3', 'tpl-push-b', 'ex-barbell-bench', 2, 3, '6-8', 150, 'Horizontal pressing strength anchor.'),
  ('te-pb-4', 'tpl-push-b', 'ex-lateral-raise', 3, 4, '12-15', 60, '2×/week side-delt priority for φ V-taper width.'),
  ('te-pb-5', 'tpl-push-b', 'ex-skullcrusher', 4, 3, '8-12', 75, 'Apex compound-feel triceps mass builder.'),
  ('te-pb-6', 'tpl-push-b', 'ex-pallof-press', 5, 3, '12-15', 60, '360° trunk armor — rotation control.'),

  -- 5. Upper Pull B
  ('te-plb-1', 'tpl-pull-b', 'ex-weighted-chinup', 0, 4, '6-8', 150, 'Supinated Z2 vertical pull — heavy lats & biceps overload.'),
  ('te-plb-2', 'tpl-pull-b', 'ex-chest-supported-row', 1, 4, '8-12', 90, 'Strict independent-limb upper-back thickness.'),
  ('te-plb-3', 'tpl-pull-b', 'ex-face-pull', 2, 3, '15-20', 60, 'External rotation, rear delts, and pressing shoulder health.'),
  ('te-plb-4', 'tpl-pull-b', 'ex-hammer-curl', 3, 3, '10-12', 75, 'Brachialis & forearm density for thicker arms.'),
  ('te-plb-5', 'tpl-pull-b', 'ex-rope-pushdown', 4, 3, '12-15', 60, 'Low-fatigue direct triceps volume to hit arm targets.'),
  ('te-plb-6', 'tpl-pull-b', 'ex-neck-extension', 5, 3, '15-20', 60, 'Tier 2 collar symmetry — posterior neck armor.'),

  -- 6. Lower B & Super Soldier Engine
  ('te-eng-1', 'tpl-engine', 'ex-trap-bar-dl', 0, 4, '5', 180, 'Explosive knee/hip drive, total-body strength & grip.'),
  ('te-eng-2', 'tpl-engine', 'ex-kb-swing', 1, 4, '15', 75, 'Ballistic posterior-chain power & metabolic output.'),
  ('te-eng-3', 'tpl-engine', 'ex-suitcase-carry', 2, 3, '40m', 75, '360° trunk armor — lateral anti-flexion & real-world grip.'),
  ('te-eng-4', 'tpl-engine', 'ex-back-extension', 3, 3, '12-15', 60, '360° trunk armor — posterior spinal endurance.'),
  ('te-eng-5', 'tpl-engine', 'ex-seated-calf-raise', 4, 3, '12-15', 60, 'Soleus density & lower-leg running resilience.'),
  ('te-eng-6', 'tpl-engine', 'ex-sprint-intervals', 5, 6, '20-30s', 90, 'Anaerobic speed & fast-twitch athleticism.'),
  ('te-eng-7', 'tpl-engine', 'ex-tempo-run', 6, 1, '25 min', 60, 'Aerobic base (Zone 2 / Tempo) — can also be split to a separate day.');

commit;
