import type { Exercise } from '@supersoldier/shared';

export type AnatomicalRegionId =
  | 'neck_anterior'
  | 'neck_posterior'
  | 'upper_traps'
  | 'mid_lower_traps'
  | 'front_delt'
  | 'side_delt'
  | 'rear_delt'
  | 'upper_pec'
  | 'mid_lower_pec'
  | 'lats'
  | 'biceps_long_head'
  | 'biceps_short_head'
  | 'brachialis_forearms'
  | 'triceps_long_head'
  | 'triceps_lateral_medial'
  | 'quads_rectus_femoris'
  | 'hamstrings_knee_flexion'
  | 'adductors'
  | 'glute_medius'
  | 'calves_gastrocnemius'
  | 'calves_soleus';

export type ResistanceProfile = 'lengthened' | 'mid_range' | 'shortened';

export type AnatomyCameraFocus = 'front_upper' | 'back_upper' | 'front_lower' | 'back_lower' | 'hero';

export interface AnatomicalRegionMeta {
  id: AnatomicalRegionId;
  label: string;
  group: string;
  side: 'front' | 'back' | 'lateral';
  cameraFocus: AnatomyCameraFocus;
  silhouetteNote: string;
}

export interface IsolationCatalogItem {
  id: string;
  name: string;
  primaryRegion: AnatomicalRegionId;
  secondaryRegions?: AnatomicalRegionId[];
  resistanceProfile: ResistanceProfile;
  equipment: string;
  seedMatchIds?: string[];
  notes: string;
}

export const RESISTANCE_PROFILE_META: Record<
  ResistanceProfile,
  { label: string; short: string; colorHex: string; badgeClass: string; description: string }
> = {
  lengthened: {
    label: 'Lengthened Bias',
    short: 'Lengthened',
    colorHex: '#38BDF8',
    badgeClass: 'border-[#38BDF8]/40 bg-[#0E3A4D]/60 text-[#67E8F9]',
    description: 'Peak tension in deep stretch; highest hypertrophy stimulus per set.',
  },
  mid_range: {
    label: 'Mid-Range Bias',
    short: 'Mid-Range',
    colorHex: '#4ADE80',
    badgeClass: 'border-[#4ADE80]/40 bg-[#143322]/60 text-[#86EFAC]',
    description: 'Balanced resistance curve peaking near 90° joint angle.',
  },
  shortened: {
    label: 'Shortened Bias',
    short: 'Shortened',
    colorHex: '#C5A059',
    badgeClass: 'border-[#C5A059]/45 bg-[#3D3118]/60 text-[#E2C07A]',
    description: 'Peak tension at full contraction/lockout; low soreness finisher.',
  },
};

export const ANATOMICAL_REGIONS: Record<AnatomicalRegionId, AnatomicalRegionMeta> = {
  neck_anterior: {
    id: 'neck_anterior',
    label: 'Anterior Neck (Flexors)',
    group: 'Neck',
    side: 'front',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Collar-frame density and anterior cervical armor.',
  },
  neck_posterior: {
    id: 'neck_posterior',
    label: 'Posterior Neck (Extensors)',
    group: 'Neck',
    side: 'back',
    cameraFocus: 'back_upper',
    silhouetteNote: 'Thickens the yoke from behind and stabilizes posture.',
  },
  upper_traps: {
    id: 'upper_traps',
    label: 'Upper Trapezius',
    group: 'Upper Back',
    side: 'back',
    cameraFocus: 'back_upper',
    silhouetteNote: 'Builds collar-to-shoulder yoke thickness.',
  },
  mid_lower_traps: {
    id: 'mid_lower_traps',
    label: 'Mid & Lower Traps',
    group: 'Upper Back',
    side: 'back',
    cameraFocus: 'back_upper',
    silhouetteNote: 'Upper-back detail and scapular retraction stability.',
  },
  front_delt: {
    id: 'front_delt',
    label: 'Anterior Deltoid',
    group: 'Shoulders',
    side: 'front',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Usually well-covered by incline & overhead compounds.',
  },
  side_delt: {
    id: 'side_delt',
    label: 'Lateral Deltoid',
    group: 'Shoulders',
    side: 'lateral',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Primary driver of shoulder-to-waist (φ) V-taper width.',
  },
  rear_delt: {
    id: 'rear_delt',
    label: 'Posterior Deltoid',
    group: 'Shoulders',
    side: 'back',
    cameraFocus: 'back_upper',
    silhouetteNote: 'Creates 3D shoulder cap depth from side and rear views.',
  },
  upper_pec: {
    id: 'upper_pec',
    label: 'Clavicular (Upper) Pec',
    group: 'Chest',
    side: 'front',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Upper-chest shelf right below the collarbone.',
  },
  mid_lower_pec: {
    id: 'mid_lower_pec',
    label: 'Sternal / Lower Pec',
    group: 'Chest',
    side: 'front',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Horizontal adduction fullness across the sternum.',
  },
  lats: {
    id: 'lats',
    label: 'Latissimus Dorsi',
    group: 'Upper Back',
    side: 'back',
    cameraFocus: 'back_upper',
    silhouetteNote: 'Direct shoulder-extension isolation for V-taper sweep.',
  },
  biceps_long_head: {
    id: 'biceps_long_head',
    label: 'Biceps (Long Head)',
    group: 'Arms',
    side: 'front',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Outer biceps peak; maximally stretched with elbows behind torso.',
  },
  biceps_short_head: {
    id: 'biceps_short_head',
    label: 'Biceps (Short Head)',
    group: 'Arms',
    side: 'front',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Inner biceps thickness; emphasized with elbows in front of torso.',
  },
  brachialis_forearms: {
    id: 'brachialis_forearms',
    label: 'Brachialis & Forearms',
    group: 'Arms',
    side: 'lateral',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Pushes biceps outward and thickens lower-arm/wrist silhouette.',
  },
  triceps_long_head: {
    id: 'triceps_long_head',
    label: 'Triceps (Long Head)',
    group: 'Arms',
    side: 'back',
    cameraFocus: 'back_upper',
    silhouetteNote: 'Largest triceps head; requires overhead shoulder flexion to stretch.',
  },
  triceps_lateral_medial: {
    id: 'triceps_lateral_medial',
    label: 'Triceps (Lateral & Medial)',
    group: 'Arms',
    side: 'back',
    cameraFocus: 'back_upper',
    silhouetteNote: 'Outer horseshoe sweep and lockout crispness.',
  },
  quads_rectus_femoris: {
    id: 'quads_rectus_femoris',
    label: 'Quads (Rectus Femoris)',
    group: 'Thighs',
    side: 'front',
    cameraFocus: 'front_lower',
    silhouetteNote: 'Only quad head under-stimulated by squats alone; isolated via knee extension.',
  },
  hamstrings_knee_flexion: {
    id: 'hamstrings_knee_flexion',
    label: 'Hamstrings (Knee Flexion)',
    group: 'Thighs',
    side: 'back',
    cameraFocus: 'back_lower',
    silhouetteNote: 'Complements hip-hinge RDLs by training short head of biceps femoris.',
  },
  adductors: {
    id: 'adductors',
    label: 'Hip Adductors',
    group: 'Thighs',
    side: 'front',
    cameraFocus: 'front_lower',
    silhouetteNote: 'Inner-thigh thickness and squat-bottom stability.',
  },
  glute_medius: {
    id: 'glute_medius',
    label: 'Glute Medius / Upper Glute',
    group: 'Thighs',
    side: 'back',
    cameraFocus: 'back_lower',
    silhouetteNote: 'Lateral hip stability and athletic upper-glute shelf.',
  },
  calves_gastrocnemius: {
    id: 'calves_gastrocnemius',
    label: 'Calves (Gastrocnemius)',
    group: 'Calves',
    side: 'back',
    cameraFocus: 'back_lower',
    silhouetteNote: 'Upper diamond calf fullness; requires straight-knee plantar flexion.',
  },
  calves_soleus: {
    id: 'calves_soleus',
    label: 'Calves (Soleus)',
    group: 'Calves',
    side: 'back',
    cameraFocus: 'back_lower',
    silhouetteNote: 'Lower-leg width underneath gastrocnemius; isolated with bent knees.',
  },
};

export const ISOLATION_CATALOG: IsolationCatalogItem[] = [
  // Shoulders
  {
    id: 'iso-cable-lat-raise',
    name: 'Cable Lateral Raise',
    primaryRegion: 'side_delt',
    resistanceProfile: 'lengthened',
    equipment: 'cable',
    seedMatchIds: ['ex-lateral-raise'],
    notes: 'Wrist-height cable loads the lateral delt right out of the bottom stretch.',
  },
  {
    id: 'iso-db-lat-raise',
    name: 'Dumbbell Lateral Raise',
    primaryRegion: 'side_delt',
    resistanceProfile: 'shortened',
    equipment: 'dumbbell',
    notes: 'Gravity peaks at 90° abduction (shortened); great paired with cable lateral raises.',
  },
  {
    id: 'iso-rear-delt-fly',
    name: 'Reverse Pec Deck / Rear Delt Fly',
    primaryRegion: 'rear_delt',
    secondaryRegions: ['mid_lower_traps'],
    resistanceProfile: 'mid_range',
    equipment: 'machine',
    notes: 'Direct posterior deltoid sweep without lower-back fatigue.',
  },
  {
    id: 'iso-face-pull',
    name: 'Cable Face Pull',
    primaryRegion: 'rear_delt',
    secondaryRegions: ['mid_lower_traps'],
    resistanceProfile: 'shortened',
    equipment: 'cable',
    notes: 'External rotation + rear delt peak contraction for shoulder longevity.',
  },
  // Chest & Back Isolations
  {
    id: 'iso-low-high-fly',
    name: 'Low-to-High Cable Fly',
    primaryRegion: 'upper_pec',
    secondaryRegions: ['front_delt'],
    resistanceProfile: 'shortened',
    equipment: 'cable',
    notes: 'Pure clavicular pec adduction without triceps becoming the bottleneck.',
  },
  {
    id: 'iso-pec-deck',
    name: 'Pec Deck Machine Fly',
    primaryRegion: 'mid_lower_pec',
    resistanceProfile: 'mid_range',
    equipment: 'machine',
    notes: 'Constant-tension horizontal chest adduction across full ROM.',
  },
  {
    id: 'iso-straight-arm-pulldown',
    name: 'Straight-Arm Cable Pulldown',
    primaryRegion: 'lats',
    secondaryRegions: ['triceps_long_head'],
    resistanceProfile: 'lengthened',
    equipment: 'cable',
    notes: 'Isolates shoulder extension for lat width without biceps fatigue.',
  },
  {
    id: 'iso-bb-shrug',
    name: 'Barbell / Dumbbell Shrug',
    primaryRegion: 'upper_traps',
    resistanceProfile: 'shortened',
    equipment: 'barbell',
    notes: 'Direct scapular elevation for upper-trapezius yoke thickness.',
  },
  // Arms — Biceps & Forearms
  {
    id: 'iso-incline-db-curl',
    name: 'Incline Dumbbell Curl',
    primaryRegion: 'biceps_long_head',
    secondaryRegions: ['biceps_short_head'],
    resistanceProfile: 'lengthened',
    equipment: 'dumbbell',
    seedMatchIds: ['ex-incline-curl'],
    notes: 'Elbows pinned behind torso maximally stretch the biceps long head.',
  },
  {
    id: 'iso-preacher-curl',
    name: 'Preacher Curl',
    primaryRegion: 'biceps_short_head',
    secondaryRegions: ['brachialis_forearms'],
    resistanceProfile: 'lengthened',
    equipment: 'barbell',
    notes: 'Elbows braced in front of torso eliminate sway and bias the short head.',
  },
  {
    id: 'iso-concentration-curl',
    name: 'Concentration / Spider Curl',
    primaryRegion: 'biceps_short_head',
    resistanceProfile: 'shortened',
    equipment: 'dumbbell',
    notes: 'Peak contraction finisher with minimal systemic fatigue.',
  },
  {
    id: 'iso-hammer-curl',
    name: 'Dumbbell Hammer Curl',
    primaryRegion: 'brachialis_forearms',
    secondaryRegions: ['biceps_long_head'],
    resistanceProfile: 'mid_range',
    equipment: 'dumbbell',
    notes: 'Neutral grip targets brachialis and brachioradialis for thicker arms.',
  },
  // Arms — Triceps
  {
    id: 'iso-rope-pushdown',
    name: 'Cable Rope Triceps Pushdown',
    primaryRegion: 'triceps_lateral_medial',
    secondaryRegions: ['triceps_long_head'],
    resistanceProfile: 'shortened',
    equipment: 'cable',
    seedMatchIds: ['ex-rope-pushdown'],
    notes: 'Elbows at sides emphasize lateral and medial heads at full lockout.',
  },
  {
    id: 'iso-overhead-tri-ext',
    name: 'Overhead Cable Triceps Extension',
    primaryRegion: 'triceps_long_head',
    secondaryRegions: ['triceps_lateral_medial'],
    resistanceProfile: 'lengthened',
    equipment: 'cable',
    notes: 'Shoulder flexion stretches the bi-articular long head for superior arm mass.',
  },
  // Neck
  {
    id: 'iso-plate-neck-curl',
    name: 'Plate Neck Curl',
    primaryRegion: 'neck_anterior',
    resistanceProfile: 'mid_range',
    equipment: 'other',
    seedMatchIds: ['ex-plate-neck-curl'],
    notes: 'Direct anterior cervical flexion for collar-line density.',
  },
  {
    id: 'iso-neck-extension',
    name: 'Neck Harness Extension',
    primaryRegion: 'neck_posterior',
    secondaryRegions: ['upper_traps'],
    resistanceProfile: 'mid_range',
    equipment: 'other',
    seedMatchIds: ['ex-neck-extension'],
    notes: 'Posterior neck armor balancing anterior flexion work.',
  },
  // Lower Body & Calves
  {
    id: 'iso-leg-extension',
    name: 'Seated Leg Extension',
    primaryRegion: 'quads_rectus_femoris',
    resistanceProfile: 'shortened',
    equipment: 'machine',
    notes: 'Trains rectus femoris in isolation (hip flexed), filling the squat gap.',
  },
  {
    id: 'iso-seated-leg-curl',
    name: 'Seated Leg Curl',
    primaryRegion: 'hamstrings_knee_flexion',
    resistanceProfile: 'lengthened',
    equipment: 'machine',
    notes: 'Hip-flexed posture stretches hamstrings across the hip for superior hypertrophy.',
  },
  {
    id: 'iso-lying-leg-curl',
    name: 'Lying Leg Curl',
    primaryRegion: 'hamstrings_knee_flexion',
    resistanceProfile: 'shortened',
    equipment: 'machine',
    notes: 'Hip-extended knee flexion; lower stretch fatigue than seated leg curl.',
  },
  {
    id: 'iso-hip-adduction',
    name: 'Seated Hip Adduction Machine',
    primaryRegion: 'adductors',
    resistanceProfile: 'lengthened',
    equipment: 'machine',
    notes: 'Direct inner-thigh mass and groin resilience.',
  },
  {
    id: 'iso-hip-abduction',
    name: 'Cable / Machine Hip Abduction',
    primaryRegion: 'glute_medius',
    resistanceProfile: 'shortened',
    equipment: 'machine',
    notes: 'Isolates upper-lateral glute medius for pelvic stability.',
  },
  {
    id: 'iso-standing-calf',
    name: 'Standing Calf Raise',
    primaryRegion: 'calves_gastrocnemius',
    secondaryRegions: ['calves_soleus'],
    resistanceProfile: 'lengthened',
    equipment: 'machine',
    seedMatchIds: ['ex-standing-calf-raise'],
    notes: 'Straight-knee stretch loads the two-joint gastrocnemius maximally.',
  },
  {
    id: 'iso-seated-calf',
    name: 'Seated Calf Raise',
    primaryRegion: 'calves_soleus',
    resistanceProfile: 'lengthened',
    equipment: 'machine',
    seedMatchIds: ['ex-seated-calf-raise'],
    notes: 'Bent knee puts gastrocnemius slack, isolating the underlying soleus.',
  },
];

export function matchIsolationArmoryExercise(
  item: IsolationCatalogItem,
  armoryExercises: Exercise[]
): Exercise | null {
  if (item.seedMatchIds?.length) {
    const byId = armoryExercises.find((e) => item.seedMatchIds!.includes(e.id));
    if (byId) return byId;
  }
  const target = item.name.toLowerCase();
  return armoryExercises.find((e) => e.name.toLowerCase() === target) ?? null;
}
