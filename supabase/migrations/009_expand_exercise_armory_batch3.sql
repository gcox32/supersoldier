-- ============================================================================
-- 009: Expand Exercise Armory Batch 3 (+20 Exercises — 105 Total Armory)
-- Idempotent insert: preserves any existing rows/customizations via ON CONFLICT DO NOTHING.
-- ============================================================================

insert into public.exercises (id, name, aliases, muscle_group, secondary_muscles, equipment, leverage_tier, cues, movie_ref_quote)
values
  -- Compound: Upper Push
  ('ex-ring-pushup', 'Gymnastic Ring Push-Up', array['Ring Push-Up', 'Ring Pushups'], 'chest', array['triceps', 'shoulders', 'core'], 'bodyweight', 'high', 'Suspend rings just above floor, descend into deep pec stretch, press and turn rings out (RTO) cleanly at top.', 'Unstable closed-chain pec hypertrophy and shoulder stability.'),
  ('ex-landmine-press', 'Half-Kneeling Landmine Press', array['Landmine Press', 'Single-Arm Landmine Press'], 'shoulders', array['chest', 'triceps', 'core'], 'barbell', 'high', 'Kneel tall with glute squeezed, press barbell sleeve along natural upward arc without leaning back.', 'Joint-friendly diagonal pressing and anti-rotation control.'),
  ('ex-arnold-press', 'Seated Arnold Press', array['Arnold Press'], 'shoulders', array['triceps'], 'dumbbell', 'high', 'Start palms facing chest at bottom, smoothly rotate wrists out as you press overhead to full extension.', 'Full-ROM anterior and lateral deltoid development.'),
  ('ex-push-press', 'Barbell Push Press', array['Push Press'], 'shoulders', array['triceps', 'quads', 'core'], 'barbell', 'high', 'Crisp shallow vertical knee dip with upright torso, explode through hips and lock bar overhead aggressively.', 'Ballistic overhead power and total-body force transfer.'),

  -- Compound: Upper Pull
  ('ex-neutral-pullup', 'Neutral-Grip Pull-Up', array['Neutral Pull-Up', 'Hammer-Grip Pull-Up'], 'back', array['biceps', 'forearms', 'core'], 'bodyweight', 'apex', 'Palms facing each other at shoulder width, dead hang at bottom, drive elbows straight down to ribs.', 'Joint-friendly lat width and brachioradialis tie-in.'),
  ('ex-tbar-row', 'Chest-Supported T-Bar Row', array['T-Bar Row', 'Lever T-Bar Row'], 'back', array['biceps'], 'machine', 'apex', 'Keep sternum pinned to pad, allow full scapular protraction at bottom, row hard to full mid-back squeeze.', 'Heavy upper-back thickness with zero spinal fatigue.'),
  ('ex-meadows-row', 'Landmine Meadows Row', array['Meadows Row', 'Single-Arm Landmine Row'], 'back', array['biceps', 'forearms', 'core'], 'barbell', 'high', 'Stand perpendicular to barbell sleeve, brace free forearm on thigh, drive elbow high and back through upper lats.', 'Unilateral upper-back density and grip overload.'),
  ('ex-pendlay-row', 'Pendlay Row', array['Strict Floor Row', 'Dead-Stop Barbell Row'], 'back', array['biceps', 'core'], 'barbell', 'high', 'Torso parallel to floor, pull bar explosively from dead stop to lower chest, return cleanly to floor each rep.', 'Explosive dead-stop horizontal pulling power.'),

  -- Compound: Lower Body
  ('ex-goblet-squat', 'Kettlebell / Dumbbell Goblet Squat', array['Goblet Squat'], 'quads', array['glutes', 'core'], 'kettlebell', 'standard', 'Hold weight tight against sternum, elbows inside knees at bottom depth, keep chest proud throughout.', 'Clean anterior-loaded squat mechanics and mobility.'),
  ('ex-reverse-lunge', 'Dumbbell Reverse Lunge', array['Reverse Lunge', 'DB Reverse Lunge'], 'glutes', array['quads', 'hamstrings'], 'dumbbell', 'high', 'Step straight back into deep hip flexion with vertical front shin, drive powerfully through front heel.', 'Knee-friendly unilateral glute and quad builder.'),
  ('ex-step-up', 'Weighted Box Step-Up', array['Step-Up', 'DB Step-Up'], 'quads', array['glutes', 'calves'], 'dumbbell', 'high', 'Plant full foot on knee-height box, drive up strictly through top leg without bouncing off bottom toe.', 'Single-leg concentric drive and athletic hip stability.'),
  ('ex-good-morning', 'Barbell Good Morning', array['Good Morning'], 'hamstrings', array['glutes', 'back', 'core'], 'barbell', 'high', 'Bar seated securely across upper back, soft knees, push hips straight back until torso nears parallel.', 'Posterior-chain hinge strength and spinal erector armor.'),

  -- Isolations
  ('ex-ez-bar-curl', 'Standing EZ-Bar Curl', array['EZ-Bar Curl', 'Barbell Curl'], 'biceps', array['forearms'], 'barbell', 'high', 'Pin elbows slightly in front of ribs, curl smoothly to full contraction without swinging lower back.', 'Classic bilateral biceps overload.'),
  ('ex-skullcrusher', 'EZ-Bar Skullcrusher', array['Skullcrusher', 'Lying Triceps Extension'], 'triceps', '{}', 'barbell', 'apex', 'Angle upper arms slightly behind vertical, lower bar smoothly behind forehead into deep stretch, extend cleanly.', 'Heavy lengthened-bias triceps mass builder.'),
  ('ex-single-arm-cable-pushdown', 'Single-Arm Cable Triceps Extension', array['Single-Arm Pushdown', 'Cross-Body Triceps Extension'], 'triceps', '{}', 'cable', 'high', 'Grab bare cable ball or cuff, sweep elbow straight down and slightly across hip into full lockout.', 'Precision unilateral triceps alignment with zero elbow strain.'),
  ('ex-lateral-neck-flexion', 'Lateral Neck Flexion', array['Side Neck Curl', 'Neck Side Flexion'], 'neck', '{}', 'other', 'high', 'Lie sideways on bench with padded plate on temple, lower ear smoothly and flex laterally under full control.', '360-degree lateral neck width and collar armor.'),

  -- Conditioning
  ('ex-skierg-intervals', 'SkiErg 500m Repeats', array['SkiErg', 'Ski Erg Intervals'], 'full_body', array['back', 'triceps', 'core'], 'machine', 'standard', 'Reach tall on toes, hinge hips hard while pulling handles past thighs; crisp rhythm with zero lower-body impact.', 'Upper-body and trunk glycolytic engine.'),
  ('ex-hill-sprints', 'Hill Sprints', array['Incline Sprints', 'Uphill Sprints'], 'full_body', array['glutes', 'hamstrings', 'quads', 'calves'], 'bodyweight', 'high', '8–12% grade, 10–15 second all-out efforts driving knees high and punching arms; walk down for full recovery.', 'Explosive sprint mechanics with reduced hamstring-strain risk.'),

  -- Core
  ('ex-dead-hang', 'Active / Weighted Dead Hang', array['Dead Hang', 'Bar Hang'], 'core', array['forearms', 'back'], 'bodyweight', 'high', 'Full grip on pull-up bar, breathe steadily while decompressing spine and bracing ribs lightly.', 'Shoulder decompression, grip endurance, and hanging stamina.'),
  ('ex-reverse-hyper', 'Reverse Hyperextension', array['Reverse Hyper'], 'core', array['glutes', 'hamstrings'], 'machine', 'high', 'Brace torso on pad, swing legs smoothly up to horizontal using glutes and lower back without jerking.', 'Posterior-chain decompression and lumbar resilience.')
on conflict (id) do nothing;
