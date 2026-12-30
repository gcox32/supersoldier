import type { Exercise, WorkoutSession } from '@supersoldier/shared';

export type ExerciseDomain = 'compound' | 'isolation' | 'core' | 'conditioning';
export type MovementFamily = 'upper_push' | 'upper_pull' | 'lower_body';
export type VectorY = -2 | -1 | 0 | 1 | 2;
export type PathFreedomX = 0 | 1 | 2 | 3;
export type StabilizationZ = 0 | 1 | 2;

export interface TaxonomyNode {
  id: string;
  name: string;
  shortLabel: string;
  domains: ExerciseDomain[];
  family: MovementFamily;
  anchorId: string;
  anchorName: string;
  isAnchor?: boolean;
  vectorY: VectorY;
  freedomX: PathFreedomX;
  stabilizationZ: StabilizationZ;
  equipment: string;
  modifiers?: string[];
  /** Optional match against seeded/user Armory exercise IDs or lowercase name */
  seedMatchIds?: string[];
  notes: string;
}

export type RelationKind = 'direct_swap' | 'stabilization_swap' | 'vector_neighbor' | 'modifier_variant';

export interface RelatedNode {
  node: TaxonomyNode;
  kind: RelationKind;
  deltaLabel: string;
  rationale: string;
  distance: number;
}

export const FAMILY_META: Record<
  MovementFamily,
  {
    label: string;
    codename: string;
    yAxisTitle: string;
    yLabels: Record<VectorY, { short: string; angle: string }>;
  }
> = {
  upper_push: {
    label: 'Upper Push',
    codename: 'SECTOR // UPPER PUSH',
    yAxisTitle: 'Force Vector (Push Angle)',
    yLabels: {
      2: { short: 'Overhead', angle: '+90°' },
      1: { short: 'Incline', angle: '+30–45°' },
      0: { short: 'Horizontal', angle: '0°' },
      [-1]: { short: 'Decline', angle: '-15–30°' },
      [-2]: { short: 'Downward', angle: '-75°' },
    },
  },
  upper_pull: {
    label: 'Upper Pull',
    codename: 'SECTOR // UPPER PULL',
    yAxisTitle: 'Force Vector (Pull Angle)',
    yLabels: {
      2: { short: 'Vertical Pull', angle: '+90°' },
      1: { short: 'High-to-Low', angle: '+45°' },
      0: { short: 'Horizontal', angle: '0°' },
      [-1]: { short: 'Low-to-High', angle: '-45°' },
      [-2]: { short: 'Elevation', angle: '-90°' },
    },
  },
  lower_body: {
    label: 'Lower Body',
    codename: 'SECTOR // LOWER BODY',
    yAxisTitle: 'Knee ↔ Hip Dominance',
    yLabels: {
      2: { short: 'Pure Knee', angle: '+2 Knee' },
      1: { short: 'Knee-Biased', angle: '+1 Squat' },
      0: { short: 'Balanced', angle: '0 Hybrid' },
      [-1]: { short: 'Hip-Biased', angle: '-1 Pull' },
      [-2]: { short: 'Pure Hinge', angle: '-2 Hip' },
    },
  },
};

export const X_AXIS_LABELS: Record<PathFreedomX, { short: string; detail: string }> = {
  0: { short: 'X0 Fixed', detail: 'Machine / constrained rail' },
  1: { short: 'X1 Coupled', detail: 'Barbell / rigid bilateral' },
  2: { short: 'X2 Indep.', detail: 'DB / rings / dual-limb' },
  3: { short: 'X3 Unilat.', detail: 'Single-limb / split stance' },
};

export const Z_AXIS_LABELS: Record<StabilizationZ, { short: string; detail: string }> = {
  0: { short: 'Z0 Braced', detail: 'Externally supported (pad/bench)' },
  1: { short: 'Z1 Axial', detail: 'Free-standing under external load' },
  2: { short: 'Z2 Free-Body', detail: 'Closed-chain calisthenic / free scapulae' },
};

export const RELATION_STYLE: Record<
  RelationKind,
  { label: string; colorHex: string; badgeClass: string }
> = {
  direct_swap: {
    label: 'Direct Swap (ΔX)',
    colorHex: '#38BDF8',
    badgeClass: 'border-[#38BDF8]/40 bg-[#0E3A4D]/60 text-[#67E8F9]',
  },
  stabilization_swap: {
    label: 'Stabilization / Chain (ΔZ)',
    colorHex: '#C5A059',
    badgeClass: 'border-[#C5A059]/45 bg-[#3D3118]/60 text-[#E2C07A]',
  },
  vector_neighbor: {
    label: 'Vector Neighbor (ΔY)',
    colorHex: '#4ADE80',
    badgeClass: 'border-[#4ADE80]/40 bg-[#143322]/60 text-[#86EFAC]',
  },
  modifier_variant: {
    label: 'Modifier Variant',
    colorHex: '#F472B6',
    badgeClass: 'border-[#F472B6]/40 bg-[#3B182C]/60 text-[#F9A8D4]',
  },
};

export const TAXONOMY_CATALOG: TaxonomyNode[] = [
  // =========================================================================
  // UPPER PUSH
  // =========================================================================
  {
    id: 'up-ohp-standing-bb',
    name: 'Standing Overhead Press',
    shortLabel: 'Standing OHP',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-ohp-standing-bb',
    anchorName: 'Overhead Press',
    isAnchor: true,
    vectorY: 2,
    freedomX: 1,
    stabilizationZ: 1,
    equipment: 'barbell',
    seedMatchIds: ['ex-ohp'],
    notes: 'Vertical (+90°) pressing anchor with full standing axial bracing and zero leg drive.',
  },
  {
    id: 'up-ohp-seated-bb',
    name: 'Seated Barbell Overhead Press',
    shortLabel: 'Seated BB OHP',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-ohp-standing-bb',
    anchorName: 'Overhead Press',
    vectorY: 2,
    freedomX: 1,
    stabilizationZ: 0,
    equipment: 'barbell',
    notes: 'Removes standing axial bracing (Z1 → Z0) while keeping the exact +90° barbell press vector.',
  },
  {
    id: 'up-ohp-seated-db',
    name: 'Seated Dumbbell Shoulder Press',
    shortLabel: 'Seated DB OHP',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-ohp-standing-bb',
    anchorName: 'Overhead Press',
    vectorY: 2,
    freedomX: 2,
    stabilizationZ: 0,
    equipment: 'dumbbell',
    notes: 'Independent bilateral overhead press with torso support; shoulder-friendly scapular plane.',
  },
  {
    id: 'up-ohp-machine',
    name: 'Machine Shoulder Press',
    shortLabel: 'Machine OHP',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-ohp-standing-bb',
    anchorName: 'Overhead Press',
    vectorY: 2,
    freedomX: 0,
    stabilizationZ: 0,
    equipment: 'machine',
    notes: 'Fixed-path vertical press for high local delt stimulus and minimal systemic fatigue.',
  },
  {
    id: 'up-hspu',
    name: 'Handstand Push-Up',
    shortLabel: 'HSPU',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-ohp-standing-bb',
    anchorName: 'Overhead Press',
    vectorY: 2,
    freedomX: 2,
    stabilizationZ: 2,
    equipment: 'bodyweight',
    notes: 'Free-body closed-chain vertical press with inverted scapular upward rotation.',
  },
  {
    id: 'up-incline-bb',
    name: 'Incline Barbell Bench Press',
    shortLabel: 'Incline BB',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-incline-bb',
    anchorName: 'Incline Press',
    isAnchor: true,
    vectorY: 1,
    freedomX: 1,
    stabilizationZ: 0,
    equipment: 'barbell',
    notes: 'Canonical +30–45° incline overload anchor targeting clavicular pec and anterior deltoid.',
  },
  {
    id: 'up-incline-db',
    name: 'Incline Dumbbell Press',
    shortLabel: 'Incline DB',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-incline-bb',
    anchorName: 'Incline Press',
    vectorY: 1,
    freedomX: 2,
    stabilizationZ: 0,
    equipment: 'dumbbell',
    seedMatchIds: ['ex-incline-db-press'],
    notes: 'Lateral independent-limb sibling to Incline BB Bench with deeper stretch and convergence.',
  },
  {
    id: 'up-incline-smith',
    name: 'Smith Machine Incline Press',
    shortLabel: 'Smith Incline',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-incline-bb',
    anchorName: 'Incline Press',
    vectorY: 1,
    freedomX: 0,
    stabilizationZ: 0,
    equipment: 'machine',
    notes: 'Constrained-path incline press for controlled hypertrophy sets close to failure.',
  },
  {
    id: 'up-flat-bb',
    name: 'Barbell Bench Press',
    shortLabel: 'Flat BB Bench',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-flat-bb',
    anchorName: 'Flat Bench Press',
    isAnchor: true,
    vectorY: 0,
    freedomX: 1,
    stabilizationZ: 0,
    equipment: 'barbell',
    seedMatchIds: ['ex-barbell-bench'],
    notes: 'Canonical 0° horizontal pressing anchor. Maximum bilateral overload ceiling.',
  },
  {
    id: 'up-flat-cgbp',
    name: 'Close-Grip Bench Press',
    shortLabel: 'Close-Grip BB',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-flat-bb',
    anchorName: 'Flat Bench Press',
    vectorY: 0,
    freedomX: 1,
    stabilizationZ: 0,
    equipment: 'barbell',
    modifiers: ['close_grip'],
    notes: 'Same (0, X1, Z0) coordinate as Flat Bench; narrow grip shifts emphasis toward triceps.',
  },
  {
    id: 'up-flat-db',
    name: 'Flat Dumbbell Bench Press',
    shortLabel: 'Flat DB Bench',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-flat-bb',
    anchorName: 'Flat Bench Press',
    vectorY: 0,
    freedomX: 2,
    stabilizationZ: 0,
    equipment: 'dumbbell',
    notes: 'Cleanest 1:1 lateral swap from Flat BB Bench: same 0° vector and bench bracing, independent path.',
  },
  {
    id: 'up-flat-machine',
    name: 'Machine Chest Press',
    shortLabel: 'Machine Press',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-flat-bb',
    anchorName: 'Flat Bench Press',
    vectorY: 0,
    freedomX: 0,
    stabilizationZ: 0,
    equipment: 'machine',
    notes: 'Fixed-path horizontal press; ideal when shoulders are fatigued or pushing high-rep hypertrophy.',
  },
  {
    id: 'up-flat-single-cable',
    name: 'Single-Arm Standing Cable Press',
    shortLabel: '1-Arm Cable Press',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-flat-bb',
    anchorName: 'Flat Bench Press',
    vectorY: 0,
    freedomX: 3,
    stabilizationZ: 1,
    equipment: 'cable',
    notes: 'Unilateral horizontal press with high anti-rotation trunk demand.',
  },
  {
    id: 'up-pushup',
    name: 'Push-Up',
    shortLabel: 'Push-Up',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-flat-bb',
    anchorName: 'Flat Bench Press',
    vectorY: 0,
    freedomX: 2,
    stabilizationZ: 2,
    equipment: 'bodyweight',
    notes: 'Same 0° force vector as Flat Bench, but closed-chain: free-gliding scapulae (serratus) + plank core.',
  },
  {
    id: 'up-decline-bb',
    name: 'Decline Barbell Bench Press',
    shortLabel: 'Decline BB',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-decline-bb',
    anchorName: 'Decline Press',
    isAnchor: true,
    vectorY: -1,
    freedomX: 1,
    stabilizationZ: 0,
    equipment: 'barbell',
    notes: 'Downward-angled (-15–30°) barbell press biasing costal lower pec.',
  },
  {
    id: 'up-dip',
    name: 'Weighted Parallel Bar Dip',
    shortLabel: 'Weighted Dip',
    domains: ['compound'],
    family: 'upper_push',
    anchorId: 'up-dip',
    anchorName: 'Parallel Bar Dip',
    isAnchor: true,
    vectorY: -2,
    freedomX: 2,
    stabilizationZ: 2,
    equipment: 'bodyweight',
    notes: 'Downward (-75°) free-body closed-chain push; pairs lower-pec stretch with heavy triceps lockout.',
  },

  // =========================================================================
  // UPPER PULL
  // =========================================================================
  {
    id: 'upl-pullup',
    name: 'Weighted Pull-Up',
    shortLabel: 'Weighted Pull-Up',
    domains: ['compound'],
    family: 'upper_pull',
    anchorId: 'upl-pullup',
    anchorName: 'Vertical Pull',
    isAnchor: true,
    vectorY: 2,
    freedomX: 2,
    stabilizationZ: 2,
    equipment: 'bodyweight',
    modifiers: ['pronated'],
    seedMatchIds: ['ex-weighted-pullup'],
    notes: 'Canonical +90° vertical pull in closed-chain free-body space; premier V-taper builder.',
  },
  {
    id: 'upl-chinup',
    name: 'Weighted Chin-Up',
    shortLabel: 'Chin-Up',
    domains: ['compound'],
    family: 'upper_pull',
    anchorId: 'upl-pullup',
    anchorName: 'Vertical Pull',
    vectorY: 2,
    freedomX: 2,
    stabilizationZ: 2,
    equipment: 'bodyweight',
    modifiers: ['supinated'],
    notes: 'Same (+2, X2, Z2) coordinate as Pull-Up; supinated grip shifts load toward biceps and lower lats.',
  },
  {
    id: 'upl-lat-pulldown',
    name: 'Lat Pulldown',
    shortLabel: 'Lat Pulldown',
    domains: ['compound'],
    family: 'upper_pull',
    anchorId: 'upl-pullup',
    anchorName: 'Vertical Pull',
    vectorY: 2,
    freedomX: 1,
    stabilizationZ: 0,
    equipment: 'cable',
    notes: 'Externally braced (Z0) counterpart to Pull-Up; easy to scale load precisely for hypertrophy.',
  },
  {
    id: 'upl-single-pulldown',
    name: 'Single-Arm Cable Pulldown',
    shortLabel: '1-Arm Pulldown',
    domains: ['compound'],
    family: 'upper_pull',
    anchorId: 'upl-pullup',
    anchorName: 'Vertical Pull',
    vectorY: 2,
    freedomX: 3,
    stabilizationZ: 0,
    equipment: 'cable',
    notes: 'Unilateral vertical pull allowing full iliac lat line-of-pull alignment.',
  },
  {
    id: 'upl-high-row',
    name: 'Machine High-to-Low Row',
    shortLabel: 'High-to-Low Row',
    domains: ['compound'],
    family: 'upper_pull',
    anchorId: 'upl-high-row',
    anchorName: 'High-Angle Row',
    isAnchor: true,
    vectorY: 1,
    freedomX: 0,
    stabilizationZ: 0,
    equipment: 'machine',
    notes: 'Bridges vertical pulldown and horizontal row at +45° to hit upper lats and lower traps.',
  },
  {
    id: 'upl-bb-row',
    name: 'Bent-Over Barbell Row',
    shortLabel: 'Bent-Over BB Row',
    domains: ['compound'],
    family: 'upper_pull',
    anchorId: 'upl-bb-row',
    anchorName: 'Horizontal Row',
    isAnchor: true,
    vectorY: 0,
    freedomX: 1,
    stabilizationZ: 1,
    equipment: 'barbell',
    notes: 'Canonical 0° horizontal pull with high isometric spinal-erector and posterior-chain demand.',
  },
  {
    id: 'upl-chest-row-db',
    name: 'Chest-Supported Dumbbell Row',
    shortLabel: 'Chest-Supp DB Row',
    domains: ['compound'],
    family: 'upper_pull',
    anchorId: 'upl-bb-row',
    anchorName: 'Horizontal Row',
    vectorY: 0,
    freedomX: 2,
    stabilizationZ: 0,
    equipment: 'dumbbell',
    seedMatchIds: ['ex-chest-supported-row'],
    notes: 'Drops lower-back axial fatigue (Z1 → Z0) while preserving 0° mid-back thickness.',
  },
  {
    id: 'upl-single-db-row',
    name: 'Single-Arm Dumbbell Row',
    shortLabel: '1-Arm DB Row',
    domains: ['compound'],
    family: 'upper_pull',
    anchorId: 'upl-bb-row',
    anchorName: 'Horizontal Row',
    vectorY: 0,
    freedomX: 3,
    stabilizationZ: 0,
    equipment: 'dumbbell',
    notes: 'Unilateral horizontal row with bench brace; great for correcting side-to-side lat imbalances.',
  },
  {
    id: 'upl-inverted-row',
    name: 'Inverted Ring Row',
    shortLabel: 'Inverted Row',
    domains: ['compound'],
    family: 'upper_pull',
    anchorId: 'upl-bb-row',
    anchorName: 'Horizontal Row',
    vectorY: 0,
    freedomX: 2,
    stabilizationZ: 2,
    equipment: 'bodyweight',
    notes: 'Closed-chain horizontal counterpart to Push-Up; full scapular retraction + posterior plank.',
  },
  {
    id: 'upl-upright-row',
    name: 'Barbell Upright Row',
    shortLabel: 'Upright Row',
    domains: ['compound'],
    family: 'upper_pull',
    anchorId: 'upl-upright-row',
    anchorName: 'Low-to-High Pull',
    isAnchor: true,
    vectorY: -1,
    freedomX: 1,
    stabilizationZ: 1,
    equipment: 'barbell',
    notes: 'Low-to-high (-45°) pull emphasizing lateral delts and upper trapezius.',
  },

  // =========================================================================
  // LOWER BODY (KNEE ↔ HIP CONTINUUM)
  // =========================================================================
  {
    id: 'lb-front-squat',
    name: 'Barbell Front Squat',
    shortLabel: 'Front Squat',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-front-squat',
    anchorName: 'Pure Knee Squat',
    isAnchor: true,
    vectorY: 2,
    freedomX: 1,
    stabilizationZ: 1,
    equipment: 'barbell',
    notes: 'Upright torso maximizes knee flexion and quad dominance under anterior axial load.',
  },
  {
    id: 'lb-hack-squat',
    name: 'Hack Squat Machine',
    shortLabel: 'Hack Squat',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-front-squat',
    anchorName: 'Pure Knee Squat',
    vectorY: 2,
    freedomX: 0,
    stabilizationZ: 0,
    equipment: 'machine',
    notes: 'Externally braced, fixed-path quad overload (Z1 → Z0) with zero spinal-stability bottleneck.',
  },
  {
    id: 'lb-pistol-squat',
    name: 'Pistol Squat',
    shortLabel: 'Pistol Squat',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-front-squat',
    anchorName: 'Pure Knee Squat',
    vectorY: 2,
    freedomX: 3,
    stabilizationZ: 2,
    equipment: 'bodyweight',
    notes: 'Unilateral free-body closed-chain squat demanding deep ankle/hip mobility and balance.',
  },
  {
    id: 'lb-back-squat',
    name: 'Back Squat',
    shortLabel: 'Back Squat',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-back-squat',
    anchorName: 'Back Squat',
    isAnchor: true,
    vectorY: 1,
    freedomX: 1,
    stabilizationZ: 1,
    equipment: 'barbell',
    seedMatchIds: ['ex-barbell-squat'],
    notes: 'Canonical knee-biased bilateral lower-body anchor; high systemic overload.',
  },
  {
    id: 'lb-leg-press',
    name: '45° Leg Press',
    shortLabel: 'Leg Press',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-back-squat',
    anchorName: 'Back Squat',
    vectorY: 1,
    freedomX: 0,
    stabilizationZ: 0,
    equipment: 'machine',
    notes: 'Axial-deload swap for Back Squat (Z1 → Z0) preserving high quad/glute mechanical tension.',
  },
  {
    id: 'lb-bulgarian-split',
    name: 'Bulgarian Split Squat',
    shortLabel: 'Bulgarian Split',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-back-squat',
    anchorName: 'Back Squat',
    vectorY: 1,
    freedomX: 3,
    stabilizationZ: 1,
    equipment: 'dumbbell',
    notes: 'Unilateral (X3) sibling to Back Squat; exposes hip-stability and quad/glute asymmetries.',
  },
  {
    id: 'lb-trap-bar-dl',
    name: 'Trap Bar Deadlift',
    shortLabel: 'Trap Bar DL',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-trap-bar-dl',
    anchorName: 'Balanced Lower',
    isAnchor: true,
    vectorY: 0,
    freedomX: 1,
    stabilizationZ: 1,
    equipment: 'barbell',
    notes: 'True midpoint (Y = 0) between squat and hinge; balanced quad and posterior-chain drive.',
  },
  {
    id: 'lb-walking-lunge',
    name: 'Dumbbell Walking Lunge',
    shortLabel: 'Walking Lunge',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-trap-bar-dl',
    anchorName: 'Balanced Lower',
    vectorY: 0,
    freedomX: 3,
    stabilizationZ: 1,
    equipment: 'dumbbell',
    notes: 'Unilateral balanced knee/hip locomotion pattern; sits lateral to Trap Bar DL on Plane X.',
  },
  {
    id: 'lb-conv-dl',
    name: 'Conventional Deadlift',
    shortLabel: 'Conv. Deadlift',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-conv-dl',
    anchorName: 'Deadlift',
    isAnchor: true,
    vectorY: -1,
    freedomX: 1,
    stabilizationZ: 1,
    equipment: 'barbell',
    notes: 'Hip-biased floor pull with moderate knee extension off the ground.',
  },
  {
    id: 'lb-rdl',
    name: 'Romanian Deadlift',
    shortLabel: 'Barbell RDL',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-rdl',
    anchorName: 'Pure Hinge (RDL)',
    isAnchor: true,
    vectorY: -2,
    freedomX: 1,
    stabilizationZ: 1,
    equipment: 'barbell',
    seedMatchIds: ['ex-rdl'],
    notes: 'Canonical pure hip-hinge (-2) anchor for hamstring and glute hypertrophy.',
  },
  {
    id: 'lb-single-rdl',
    name: 'Single-Leg Dumbbell RDL',
    shortLabel: '1-Leg DB RDL',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-rdl',
    anchorName: 'Pure Hinge (RDL)',
    vectorY: -2,
    freedomX: 3,
    stabilizationZ: 1,
    equipment: 'dumbbell',
    notes: 'Unilateral pure hinge challenging glute medius and pelvic anti-rotation.',
  },
  {
    id: 'lb-kb-swing',
    name: 'Kettlebell Swing',
    shortLabel: 'KB Swing',
    domains: ['conditioning', 'compound'],
    family: 'lower_body',
    anchorId: 'lb-rdl',
    anchorName: 'Pure Hinge (RDL)',
    vectorY: -2,
    freedomX: 1,
    stabilizationZ: 1,
    equipment: 'kettlebell',
    modifiers: ['ballistic'],
    seedMatchIds: ['ex-kb-swing'],
    notes: 'Multi-domain bridge: lives in Conditioning AND occupies (-2, X1, Z1) as a ballistic hip hinge.',
  },
  {
    id: 'lb-nordic-curl',
    name: 'Nordic Hamstring Curl',
    shortLabel: 'Nordic Curl',
    domains: ['compound'],
    family: 'lower_body',
    anchorId: 'lb-rdl',
    anchorName: 'Pure Hinge (RDL)',
    vectorY: -2,
    freedomX: 2,
    stabilizationZ: 2,
    equipment: 'bodyweight',
    notes: 'Free-body closed-chain posterior chain eccentric overload.',
  },
];

/**
 * Matches a taxonomy node against the user's live Armory exercises and computes 14-day sets.
 */
export function matchArmoryExercise(
  node: TaxonomyNode,
  armoryExercises: Exercise[]
): Exercise | null {
  if (node.seedMatchIds?.length) {
    const byId = armoryExercises.find((e) => node.seedMatchIds!.includes(e.id));
    if (byId) return byId;
  }
  const target = node.name.toLowerCase();
  return armoryExercises.find((e) => e.name.toLowerCase() === target) ?? null;
}

export function computeRecentSetsByExerciseId(sessions: WorkoutSession[], days = 14): Map<string, number> {
  const cutoff = Date.now() - days * 86400_000;
  const counts = new Map<string, number>();
  for (const session of sessions) {
    const t = new Date(session.startedAt).getTime();
    if (Number.isNaN(t) || t < cutoff) continue;
    for (const set of session.sets) {
      if (!set.completed || set.isWarmup) continue;
      counts.set(set.exerciseId, (counts.get(set.exerciseId) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Classifies biomechanical relationships from a selected node to all other nodes in the same family.
 */
export function computeNodeRelations(
  selected: TaxonomyNode,
  familyNodes: TaxonomyNode[]
): RelatedNode[] {
  const results: RelatedNode[] = [];

  for (const other of familyNodes) {
    if (other.id === selected.id) continue;

    const dy = other.vectorY - selected.vectorY;
    const dx = other.freedomX - selected.freedomX;
    const dz = other.stabilizationZ - selected.stabilizationZ;
    const dist = Math.hypot(dy, dx, dz);

    // 1. Exact same (Y, X, Z) coordinate -> modifier / bias variant
    if (dy === 0 && dx === 0 && dz === 0) {
      const modText = other.modifiers?.join(', ') || selected.modifiers?.join(', ') || 'grip/tempo';
      results.push({
        node: other,
        kind: 'modifier_variant',
        deltaLabel: 'Δ(0, 0, 0)',
        rationale: `Same coordinate; differs by ${modText} modifier`,
        distance: 0.1,
      });
      continue;
    }

    // 2. Same vector & same stabilization -> Direct Swap (ΔX)
    if (dy === 0 && dz === 0 && dx !== 0) {
      results.push({
        node: other,
        kind: 'direct_swap',
        deltaLabel: `ΔX ${dx > 0 ? `+${dx}` : dx}`,
        rationale:
          dx > 0
            ? 'More limb freedom / stabilizer demand, identical force vector'
            : 'More constrained path / higher local isolation, identical force vector',
        distance: dist,
      });
      continue;
    }

    // 3. Same vector, different stabilization -> Stabilization / Chain Swap (ΔZ)
    if (dy === 0 && dz !== 0) {
      const direction =
        other.stabilizationZ === 0
          ? 'Axial deload (externally braced)'
          : other.stabilizationZ === 2
            ? 'Free-body closed-chain motor pattern'
            : 'Adds free-standing axial bracing';
      results.push({
        node: other,
        kind: 'stabilization_swap',
        deltaLabel: `ΔZ ${dz > 0 ? `+${dz}` : dz}${dx !== 0 ? `, ΔX ${dx > 0 ? `+${dx}` : dx}` : ''}`,
        rationale: direction,
        distance: dist,
      });
      continue;
    }

    // 4. Adjacent vector step (|ΔY| === 1, or |ΔY| === 2 if canonical anchor on same X)
    if (Math.abs(dy) === 1 && Math.abs(dx) <= 1 && Math.abs(dz) <= 1) {
      results.push({
        node: other,
        kind: 'vector_neighbor',
        deltaLabel: `ΔY ${dy > 0 ? `+${dy}` : dy}`,
        rationale:
          dy > 0
            ? 'Shifts force vector upward / more knee-dominant'
            : 'Shifts force vector downward / more hip-dominant',
        distance: dist,
      });
    }
  }

  return results.sort((a, b) => a.distance - b.distance);
}
