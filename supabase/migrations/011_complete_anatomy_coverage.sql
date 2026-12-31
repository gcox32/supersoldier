-- ============================================================================
-- 011: Complete 26/26 3D Anatomy Coverage (+4 Targeted Isolations -> 110 Total)
-- Idempotent insert: preserves any existing rows/customizations via ON CONFLICT DO NOTHING.
-- ============================================================================

insert into public.exercises (id, name, aliases, muscle_group, secondary_muscles, equipment, leverage_tier, cues, movie_ref_quote)
values
  ('ex-tibialis-raise', 'Tibialis Raise', array['Wall Tibialis Raise', 'Tib Raise', 'Tib Bar Raise'], 'calves', '{}', 'bodyweight', 'standard', 'Lean back against wall with feet out in front, pull toes high toward shins, pause at peak dorsiflexion.', 'Front-shin armor protecting knees and ankles during sprints.'),
  ('ex-serratus-punch', 'Cable Serratus Punch', array['Serratus Punch', 'Scapular Protraction Press'], 'chest', array['shoulders'], 'cable', 'standard', 'Keep elbow locked straight, drive shoulder blade smoothly forward around ribcage into peak protraction.', 'Rib-cage serratus armor and overhead scapular stability.'),
  ('ex-front-raise', 'Dumbbell / Cable Front Raise', array['Front Raise', 'DB Front Raise', 'Cable Front Raise'], 'shoulders', '{}', 'dumbbell', 'standard', 'Slight elbow bend, raise weight smoothly to eye level in front of torso with zero lower-back swing.', 'Direct anterior deltoid isolation.'),
  ('ex-kelso-shrug', 'Chest-Supported Kelso Shrug', array['Kelso Shrug', 'Prone Trap Shrug', 'Scapular Retraction Row'], 'back', array['shoulders'], 'dumbbell', 'high', 'Lie chest-down on 30° incline bench with arms hanging straight, retract shoulder blades hard without bending elbows.', 'Direct mid and lower trapezius thickness.')
on conflict (id) do nothing;
