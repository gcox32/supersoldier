import type { Exercise } from '@supersoldier/shared';

export type TrackingMode =
  | 'weight_reps'
  | 'bodyweight_reps'
  | 'time_distance'
  | 'time_only'
  | 'load_carry';

export type EnergySystem =
  | 'aerobic_base'
  | 'threshold'
  | 'anaerobic_glycolytic'
  | 'anaerobic_alactic';

export type ImpactLoad = 'low_impact' | 'moderate_impact' | 'high_impact';

export type TrunkFunction =
  | 'flexion'
  | 'anti_extension'
  | 'extension'
  | 'rotation_control'
  | 'lateral_carry';

export type CoreLoadType = 'dynamic' | 'isometric';

export interface ConditioningItem {
  id: string;
  name: string;
  shortLabel: string;
  energySystem: EnergySystem;
  impactLoad: ImpactLoad;
  trackingMode: TrackingMode;
  equipment: string;
  alsoCompound?: boolean;
  seedMatchIds?: string[];
  samplePrescription: string;
  notes: string;
}

export interface CoreItem {
  id: string;
  name: string;
  shortLabel: string;
  trunkFunction: TrunkFunction;
  loadType: CoreLoadType;
  trackingMode: TrackingMode;
  equipment: string;
  seedMatchIds?: string[];
  samplePrescription: string;
  notes: string;
}

export const TRACKING_MODE_META: Record<
  TrackingMode,
  { label: string; inputs: string[]; metric: string }
> = {
  weight_reps: {
    label: 'Weight × Reps',
    inputs: ['Weight (lbs)', 'Reps'],
    metric: 'e1RM / Tonnage',
  },
  bodyweight_reps: {
    label: 'Bodyweight + Reps',
    inputs: ['Reps', '+Added Wt (opt)'],
    metric: 'Total Reps / Added Load',
  },
  time_distance: {
    label: 'Duration + Distance',
    inputs: ['Duration (mm:ss)', 'Distance (mi/m)'],
    metric: 'Pace / Total Distance',
  },
  time_only: {
    label: 'Duration Only',
    inputs: ['Duration (mm:ss)'],
    metric: 'Total Work / Hold Time',
  },
  load_carry: {
    label: 'Load × Distance / Time',
    inputs: ['Weight (lbs)', 'Distance or Time'],
    metric: 'Load × Distance',
  },
};

export const ENERGY_SYSTEM_META: Record<
  EnergySystem,
  { label: string; short: string; zone: string; summary: string }
> = {
  aerobic_base: {
    label: 'Aerobic Base',
    short: 'Zone 2',
    zone: 'Z2 · 60–70% HR',
    summary: 'Conversational mitochondrial base; aids between-session recovery.',
  },
  threshold: {
    label: 'Lactate Threshold',
    short: 'Threshold',
    zone: 'Z3–4 · 80–88% HR',
    summary: 'Sustained grit and lactate clearance over 15–30 min efforts.',
  },
  anaerobic_glycolytic: {
    label: 'Anaerobic Glycolytic',
    short: 'Glycolytic',
    zone: '30s–2m Repeats',
    summary: 'High-output metabolic engine; intense local muscular burn.',
  },
  anaerobic_alactic: {
    label: 'Anaerobic Alactic',
    short: 'Alactic / Speed',
    zone: '5–20s Max Power',
    summary: 'Top-end sprint velocity, ATP-PC power, and CNS explosiveness.',
  },
};

export const IMPACT_LOAD_META: Record<
  ImpactLoad,
  { label: string; short: string; rank: number; badgeClass: string; recoveryNote: string }
> = {
  low_impact: {
    label: 'Low Impact',
    short: 'Low',
    rank: 0,
    badgeClass: 'border-[#4ADE80]/40 bg-[#143322]/60 text-[#86EFAC]',
    recoveryNote: 'Concentric-dominant; stacks safely with heavy Z1 squats & RDLs.',
  },
  moderate_impact: {
    label: 'Moderate Impact',
    short: 'Moderate',
    rank: 1,
    badgeClass: 'border-[#C5A059]/45 bg-[#3D3118]/60 text-[#E2C07A]',
    recoveryNote: 'Loaded cyclical or ballistic; moderate posterior-chain/joint tax.',
  },
  high_impact: {
    label: 'High Impact',
    short: 'High',
    rank: 2,
    badgeClass: 'border-[#EF4444]/40 bg-[#471515]/60 text-[#FCA5A5]',
    recoveryNote: 'High eccentric ground-reaction force; space 24–48h from heavy leg days.',
  },
};

export const TRUNK_FUNCTION_META: Record<
  TrunkFunction,
  { label: string; short: string; angleDeg: number; role: string }
> = {
  flexion: {
    label: 'Spinal / Pelvic Flexion',
    short: 'Flexion',
    angleDeg: -90, // Top
    role: 'Dynamic rectus abdominis hypertrophy and pelvic curl control.',
  },
  anti_extension: {
    label: 'Anti-Extension',
    short: 'Anti-Ext.',
    angleDeg: -18, // Upper-Right
    role: 'Resists lumbar arch under overhead pressing, squats, and sprints.',
  },
  extension: {
    label: 'Spinal Extension',
    short: 'Extension',
    angleDeg: 54, // Lower-Right
    role: 'Posterior spinal erector armor, lumbar resilience, and segmental flexion-extension control.',
  },
  rotation_control: {
    label: 'Rotation / Anti-Rotation',
    short: 'Rotation',
    angleDeg: 126, // Lower-Left
    role: 'Oblique torque transfer and anti-twist spinal bracing.',
  },
  lateral_carry: {
    label: 'Lateral & Loaded Carry',
    short: 'Lateral / Carry',
    angleDeg: 198, // Upper-Left
    role: 'Quadratus lumborum, grip, and unilateral pelvic stabilization.',
  },
};

export const CONDITIONING_CATALOG: ConditioningItem[] = [
  // Low Impact
  {
    id: 'cond-incline-walk',
    name: 'Incline Treadmill Walk',
    shortLabel: 'Incline Walk',
    energySystem: 'aerobic_base',
    impactLoad: 'low_impact',
    trackingMode: 'time_distance',
    equipment: 'machine',
    samplePrescription: '35–45 min @ 10–12% incline',
    notes: 'Zero-pounding Zone 2 cardiac output; pairs cleanly on leg recovery days.',
  },
  {
    id: 'cond-threshold-row',
    name: '20-Min Threshold Row Erg',
    shortLabel: 'Threshold Row',
    energySystem: 'threshold',
    impactLoad: 'low_impact',
    trackingMode: 'time_distance',
    equipment: 'machine',
    samplePrescription: '20 min steady @ ~2:00/500m',
    notes: 'Full-body concentric lactate-threshold work without eccentric knee pounding.',
  },
  {
    id: 'cond-assault-bike',
    name: 'Assault Bike 60s Repeats',
    shortLabel: 'Air Bike 60s',
    energySystem: 'anaerobic_glycolytic',
    impactLoad: 'low_impact',
    trackingMode: 'time_only',
    equipment: 'machine',
    samplePrescription: '6 × 60s hard / 90s easy',
    notes: 'Brutal glycolytic conditioning with zero eccentric soreness for heavy lifting weeks.',
  },
  {
    id: 'cond-sled-push',
    name: 'Heavy Sled Push Sprint',
    shortLabel: 'Heavy Sled',
    energySystem: 'anaerobic_alactic',
    impactLoad: 'low_impact',
    trackingMode: 'load_carry',
    equipment: 'other',
    samplePrescription: '8 × 20m @ heavy load, 90s rest',
    notes: 'Concentric-only horizontal acceleration power; safest high-output swap for outdoor sprints.',
  },

  // Moderate Impact
  {
    id: 'cond-ruck-march',
    name: 'Weighted Ruck March',
    shortLabel: 'Ruck March',
    energySystem: 'aerobic_base',
    impactLoad: 'moderate_impact',
    trackingMode: 'load_carry',
    equipment: 'other',
    samplePrescription: '45 min · 35 lb pack · 3.0 mi',
    notes: 'Builds aerobic base, posture endurance, and upper-back trap resilience.',
  },
  {
    id: 'cond-kb-swing',
    name: 'Kettlebell Swing',
    shortLabel: 'KB Swing',
    energySystem: 'anaerobic_glycolytic',
    impactLoad: 'moderate_impact',
    trackingMode: 'weight_reps',
    equipment: 'kettlebell',
    alsoCompound: true,
    seedMatchIds: ['ex-kb-swing'],
    samplePrescription: '10 × 15–20 EMOM @ 53 lb',
    notes: 'Multi-domain bridge: glycolytic conditioning engine AND ballistic (-2) hip hinge.',
  },
  {
    id: 'cond-jump-rope',
    name: 'Double-Under / Speed Rope Intervals',
    shortLabel: 'Speed Rope',
    energySystem: 'threshold',
    impactLoad: 'moderate_impact',
    trackingMode: 'time_only',
    equipment: 'other',
    samplePrescription: '10 × 90s on / 30s off',
    notes: 'Rhythmic calf stiffness and cardiovascular stamina in minimal space.',
  },

  // High Impact
  {
    id: 'cond-zone2-run',
    name: 'Tempo / Zone 2 Run',
    shortLabel: 'Zone 2 Run',
    energySystem: 'aerobic_base',
    impactLoad: 'high_impact',
    trackingMode: 'time_distance',
    equipment: 'bodyweight',
    seedMatchIds: ['ex-tempo-run'],
    samplePrescription: '30–45 min · 3–5 mi @ conversational pace',
    notes: 'Classic aerobic foundation; track duration + distance rather than weight × reps.',
  },
  {
    id: 'cond-tempo-run',
    name: 'Lactate Threshold Tempo Run',
    shortLabel: 'Tempo Run',
    energySystem: 'threshold',
    impactLoad: 'high_impact',
    trackingMode: 'time_distance',
    equipment: 'bodyweight',
    samplePrescription: '20 min @ comfortably hard threshold pace',
    notes: 'Raises sustainable running speed; space away from maximal squat sessions.',
  },
  {
    id: 'cond-sprint-intervals',
    name: 'Sprint Intervals',
    shortLabel: 'Sprint Intervals',
    energySystem: 'anaerobic_alactic',
    impactLoad: 'high_impact',
    trackingMode: 'time_distance',
    equipment: 'bodyweight',
    seedMatchIds: ['ex-sprint-intervals'],
    samplePrescription: '6–8 × 20s (100m) max effort / 90s walk',
    notes: 'Top-end athletic speed and hamstring recruitment; swap to Heavy Sled if legs are cooked.',
  },
];

export const CORE_CATALOG: CoreItem[] = [
  // Flexion
  {
    id: 'core-hanging-leg-raise',
    name: 'Hanging Leg Raise',
    shortLabel: 'Hanging Leg Raise',
    trunkFunction: 'flexion',
    loadType: 'dynamic',
    trackingMode: 'bodyweight_reps',
    equipment: 'bodyweight',
    seedMatchIds: ['ex-hanging-leg-raise'],
    samplePrescription: '3 × 10–15 strict pelvic curl',
    notes: 'High-leverage dynamic spinal/pelvic flexion with bonus grip and lat decompression.',
  },
  {
    id: 'core-cable-crunch',
    name: 'Kneeling Cable Crunch',
    shortLabel: 'Cable Crunch',
    trunkFunction: 'flexion',
    loadType: 'dynamic',
    trackingMode: 'weight_reps',
    equipment: 'cable',
    samplePrescription: '3 × 12–15 progressive load',
    notes: 'Easiest rectus abdominis movement to load incrementally for visible ab thickness.',
  },
  // Anti-Extension
  {
    id: 'core-ab-wheel',
    name: 'Ab Wheel Rollout',
    shortLabel: 'Ab Wheel',
    trunkFunction: 'anti_extension',
    loadType: 'dynamic',
    trackingMode: 'bodyweight_reps',
    equipment: 'other',
    samplePrescription: '3 × 8–12 controlled eccentric',
    notes: 'Premier dynamic anti-extension builder; transfers directly to Standing OHP bracing.',
  },
  {
    id: 'core-hollow-hold',
    name: 'Hollow Body Hold',
    shortLabel: 'Hollow Hold',
    trunkFunction: 'anti_extension',
    loadType: 'isometric',
    trackingMode: 'time_only',
    equipment: 'bodyweight',
    samplePrescription: '3 × 30–45s posterior pelvic tilt',
    notes: 'Pure isometric anterior-core tension; logs duration instead of reps.',
  },
  // Spinal Extension
  {
    id: 'core-back-extension',
    name: '45° Back Extension',
    shortLabel: 'Back Extension',
    trunkFunction: 'extension',
    loadType: 'dynamic',
    trackingMode: 'bodyweight_reps',
    equipment: 'bodyweight',
    samplePrescription: '3 × 12–15 controlled spinal hinge / plate hugged',
    notes: 'Foundational posterior trunk armor for spinal erectors, glutes, and lower-back durability.',
  },
  {
    id: 'core-jefferson-curl',
    name: 'Jefferson Curl',
    shortLabel: 'Jefferson Curl',
    trunkFunction: 'extension',
    loadType: 'dynamic',
    trackingMode: 'weight_reps',
    equipment: 'barbell',
    samplePrescription: '3 × 6–8 slow vertebra-by-vertebra @ light load',
    notes: 'Loaded segmental spinal flexion-to-extension; builds bulletproof end-range posterior chain control.',
  },
  // Rotation / Anti-Rotation
  {
    id: 'core-pallof-press',
    name: 'Cable Pallof Press',
    shortLabel: 'Pallof Press',
    trunkFunction: 'rotation_control',
    loadType: 'isometric',
    trackingMode: 'weight_reps',
    equipment: 'cable',
    samplePrescription: '3 × 10/side (2s hold at extension)',
    notes: 'Teaches anti-rotation trunk rigidity under asymmetric unilateral loads.',
  },
  {
    id: 'core-cable-woodchop',
    name: 'High-to-Low Cable Woodchop',
    shortLabel: 'Cable Woodchop',
    trunkFunction: 'rotation_control',
    loadType: 'dynamic',
    trackingMode: 'weight_reps',
    equipment: 'cable',
    samplePrescription: '3 × 12/side explosive',
    notes: 'Dynamic oblique rotational power across the diagonal athletic sling.',
  },
  // Lateral / Carry
  {
    id: 'core-suitcase-carry',
    name: 'Heavy Suitcase Carry',
    shortLabel: 'Suitcase Carry',
    trunkFunction: 'lateral_carry',
    loadType: 'isometric',
    trackingMode: 'load_carry',
    equipment: 'dumbbell',
    samplePrescription: '3 × 40m/side @ heavy DB/KB',
    notes: 'Unilateral anti-lateral-flexion armor; lights up obliques, QL, and grip.',
  },
  {
    id: 'core-farmers-walk',
    name: "Farmer's Walk",
    shortLabel: "Farmer's Walk",
    trunkFunction: 'lateral_carry',
    loadType: 'isometric',
    trackingMode: 'load_carry',
    equipment: 'dumbbell',
    samplePrescription: '4 × 30–40m @ heavy bilateral',
    notes: 'Full-body loaded locomotion; builds traps, forearms, and walking spinal stiffness.',
  },
  {
    id: 'core-side-plank',
    name: 'Weighted / Copenhagen Side Plank',
    shortLabel: 'Side Plank',
    trunkFunction: 'lateral_carry',
    loadType: 'isometric',
    trackingMode: 'time_only',
    equipment: 'bodyweight',
    samplePrescription: '3 × 35–45s/side',
    notes: 'Direct lateral trunk and adductor isometric durability.',
  },
];

export function matchCatalogArmory(
  item: { name: string; seedMatchIds?: string[] },
  armoryExercises: Exercise[]
): Exercise | null {
  if (item.seedMatchIds?.length) {
    const byId = armoryExercises.find((e) => item.seedMatchIds!.includes(e.id));
    if (byId) return byId;
  }
  const target = item.name.toLowerCase();
  return armoryExercises.find((e) => e.name.toLowerCase() === target) ?? null;
}
