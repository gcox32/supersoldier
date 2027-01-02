import type {
  AnatomicalRegionId,
  CompoundCoordinates,
  ConditioningMetadata,
  CoreMetadata,
  EnergySystem,
  Exercise,
  ExerciseDomain,
  ImpactLoad,
  IsolationMetadata,
  MovementFamily,
  PathFreedomX,
  ResistanceProfile,
  StabilizationZ,
  TaxonomySource,
  TrackingMode,
  TrunkFunction,
  VectorY,
  WorkoutSession,
} from './types';

// ============================================================================
// 1. Metadata Constants (Shared by Web UI, Classifiers & Recommendation Engine)
// ============================================================================

export type RelationKind =
  | 'direct_swap'
  | 'stabilization_swap'
  | 'vector_neighbor'
  | 'modifier_variant';

export type AnatomyCameraFocus =
  | 'front_upper'
  | 'back_upper'
  | 'front_lower'
  | 'back_lower'
  | 'hero';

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
    label: 'Load × Distance',
    inputs: ['Weight (lbs)', 'Distance (m/yd)'],
    metric: 'Load × Distance',
  },
};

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

export interface AnatomicalRegionMeta {
  id: AnatomicalRegionId;
  label: string;
  group: string;
  side: 'front' | 'back' | 'lateral';
  cameraFocus: AnatomyCameraFocus;
  silhouetteNote: string;
}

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
  neck_lateral: {
    id: 'neck_lateral',
    label: 'Lateral Neck (Side Flexors)',
    group: 'Neck',
    side: 'lateral',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Builds 360-degree neck width visible from the front silhouette.',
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
  serratus_anterior: {
    id: 'serratus_anterior',
    label: 'Serratus Anterior',
    group: 'Trunk',
    side: 'lateral',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Rib-cage finger-like armor and scapular protraction stability.',
  },
  rectus_abdominis: {
    id: 'rectus_abdominis',
    label: 'Rectus Abdominis',
    group: 'Trunk',
    side: 'front',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Anterior six-pack wall and dynamic spinal flexion strength.',
  },
  obliques: {
    id: 'obliques',
    label: 'External & Internal Obliques',
    group: 'Trunk',
    side: 'lateral',
    cameraFocus: 'front_upper',
    silhouetteNote: 'Waistline taper, rotational torque, and lateral trunk bracing.',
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
  anterior_tibialis: {
    id: 'anterior_tibialis',
    label: 'Anterior Tibialis',
    group: 'Calves',
    side: 'front',
    cameraFocus: 'front_lower',
    silhouetteNote: 'Front-shin dorsiflexor armor protecting knees and ankles during sprints.',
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
    angleDeg: -90,
    role: 'Dynamic rectus abdominis hypertrophy and pelvic curl control.',
  },
  anti_extension: {
    label: 'Anti-Extension',
    short: 'Anti-Ext.',
    angleDeg: -18,
    role: 'Resists lumbar arch under overhead pressing, squats, and sprints.',
  },
  extension: {
    label: 'Spinal Extension',
    short: 'Extension',
    angleDeg: 54,
    role: 'Posterior spinal erector armor, lumbar resilience, and segmental flexion-extension control.',
  },
  rotation_control: {
    label: 'Rotation / Anti-Rotation',
    short: 'Rotation',
    angleDeg: 126,
    role: 'Oblique torque transfer and anti-twist spinal bracing.',
  },
  lateral_carry: {
    label: 'Lateral & Loaded Carry',
    short: 'Lateral / Carry',
    angleDeg: 198,
    role: 'Quadratus lumborum, grip, and unilateral pelvic stabilization.',
  },
};

// ============================================================================
// 2. Deterministic Auto-Classifier (Layer 1 — Offline, Zero-Latency)
// ============================================================================

export interface ResolvedExerciseTaxonomy {
  trackingMode: TrackingMode;
  domains: ExerciseDomain[];
  compound: CompoundCoordinates | null;
  isolation: IsolationMetadata | null;
  conditioning: ConditioningMetadata | null;
  core: CoreMetadata | null;
  taxonomySource: TaxonomySource;
}

const CANONICAL_ANCHOR_NAMES = new Set([
  'standing overhead press',
  'incline barbell bench press',
  'barbell bench press',
  'decline barbell bench press',
  'weighted parallel bar dip',
  'weighted pull-up',
  'machine high-to-low row',
  'bent-over barbell row',
  'barbell upright row',
  'barbell front squat',
  'back squat',
  'trap bar deadlift',
  'conventional deadlift',
  'romanian deadlift',
]);

function inferTrackingMode(ex: Pick<Exercise, 'name' | 'equipment' | 'muscleGroup'>): TrackingMode {
  const n = ex.name.toLowerCase();
  if (
    n.includes('farmer') ||
    n.includes('suitcase') ||
    n.includes('carry') ||
    n.includes('sled') ||
    n.includes('prowler') ||
    n.includes('ruck')
  ) {
    return 'load_carry';
  }
  if (
    n.includes('run') ||
    n.includes('sprint') ||
    n.includes('walk') ||
    n.includes('row erg') ||
    n.includes('skierg') ||
    n.includes('swim')
  ) {
    return 'time_distance';
  }
  if (
    n.includes('plank') ||
    n.includes('hollow') ||
    n.includes('dead hang') ||
    n.includes('assault bike') ||
    n.includes('air bike') ||
    n.includes('rope interval') ||
    n.includes('jump rope') ||
    n.includes('hold')
  ) {
    return 'time_only';
  }
  if (ex.equipment === 'bodyweight' || n.includes('ab wheel')) {
    return 'bodyweight_reps';
  }
  return 'weight_reps';
}

function inferModifiers(nameLower: string): string[] | undefined {
  const mods: string[] = [];
  if (nameLower.includes('close-grip') || nameLower.includes('close grip')) mods.push('close_grip');
  if (nameLower.includes('wide-grip') || nameLower.includes('wide grip')) mods.push('wide_grip');
  if (nameLower.includes('chin-up') || nameLower.includes('chinup') || nameLower.includes('supinated')) {
    mods.push('supinated');
  }
  if (nameLower.includes('neutral-grip') || nameLower.includes('neutral grip')) mods.push('neutral_grip');
  if (nameLower.includes('sumo')) mods.push('sumo');
  if (nameLower.includes('ring')) mods.push('unstable_rings');
  if (nameLower.includes('pendlay') || nameLower.includes('dead-stop')) mods.push('dead_stop');
  if (nameLower.includes('arnold')) mods.push('rotational');
  const isOlympic = /\b(clean|snatch|jerk)\b/.test(nameLower);
  if (isOlympic) {
    mods.push('olympic');
    if (nameLower.includes('high hang')) mods.push('high_hang');
    else if (nameLower.includes('low hang')) mods.push('low_hang');
    else if (/\bhang\b/.test(nameLower)) mods.push('hang');

    if (/\bpull\b/.test(nameLower)) mods.push('olympic_pull');
    else if (/\bpower\b/.test(nameLower)) mods.push('power_catch');
    else if (/\bmuscle\b/.test(nameLower)) mods.push('muscle_catch');
    else if (/\bsplit\b/.test(nameLower)) mods.push('split_catch');
    else if (/\bpush jerk\b/.test(nameLower)) mods.push('push_catch');
    else if (/\b(clean|snatch)\b/.test(nameLower)) mods.push('squat_catch');
  }
  if (
    isOlympic ||
    nameLower.includes('swing') ||
    nameLower.includes('push press')
  ) {
    mods.push('ballistic');
  }
  return mods.length > 0 ? mods : undefined;
}

export function classifyExerciseTaxonomy(
  ex: Pick<Exercise, 'name' | 'muscleGroup' | 'secondaryMuscles' | 'equipment'>
): ResolvedExerciseTaxonomy {
  const n = ex.name.toLowerCase();
  const eq = ex.equipment;
  const mg = ex.muscleGroup;
  const trackingMode = inferTrackingMode(ex);
  const modifiers = inferModifiers(n);

  // -------------------------------------------------------------------------
  // A. Multi-Domain Special Case: Kettlebell Swing (Conditioning + Compound)
  // -------------------------------------------------------------------------
  if (n.includes('kettlebell swing') || n.includes('kb swing')) {
    return {
      trackingMode: 'weight_reps',
      domains: ['conditioning', 'compound'],
      compound: {
        family: 'lower_body',
        anchorName: 'Pure Hinge (RDL)',
        vectorY: -2,
        freedomX: 1,
        stabilizationZ: 1,
        modifiers: ['ballistic'],
      },
      isolation: null,
      conditioning: {
        energySystem: 'anaerobic_glycolytic',
        impactLoad: 'moderate_impact',
      },
      core: null,
      taxonomySource: 'auto',
    };
  }

  // -------------------------------------------------------------------------
  // A2. Olympic Weightlifting (Compound Ballistic — Full Body)
  // -------------------------------------------------------------------------
  if (/\b(clean|snatch|jerk)\b/.test(n)) {
    const isUnilateralOly =
      n.includes('single-arm') || n.includes('1-arm') || n.includes('single arm');
    const olympicX: PathFreedomX = isUnilateralOly
      ? 3
      : eq === 'dumbbell' || eq === 'kettlebell'
        ? 2
        : 1;

    // Pure Jerks (Split / Push / Power Jerk) map to Upper Push Overhead (+2)
    if (/\bjerk\b/.test(n) && !/\bclean\b/.test(n)) {
      return {
        trackingMode: 'weight_reps',
        domains: ['compound'],
        compound: {
          family: 'upper_push',
          anchorName: 'Overhead Press',
          vectorY: 2,
          freedomX: olympicX,
          stabilizationZ: 1,
          ...(modifiers ? { modifiers } : {}),
        },
        isolation: null,
        conditioning: null,
        core: null,
        taxonomySource: 'auto',
      };
    }

    // Cleans, Snatches, Clean & Jerk, and Olympic Pulls map to Lower Body
    // Full Squat Cleans/Snatches & Clean & Jerk -> Balanced Lower (Y: 0)
    // Power / Muscle / Pull variations -> Hip-Biased Pull (Y: -1)
    const isFullSquatCatch =
      !n.includes('power') && !n.includes('muscle') && !/\bpull\b/.test(n);

    return {
      trackingMode: 'weight_reps',
      domains: ['compound'],
      compound: {
        family: 'lower_body',
        anchorName: isFullSquatCatch ? 'Balanced Lower' : 'Deadlift',
        vectorY: isFullSquatCatch ? 0 : -1,
        freedomX: olympicX,
        stabilizationZ: 1,
        ...(modifiers ? { modifiers } : {}),
      },
      isolation: null,
      conditioning: null,
      core: null,
      taxonomySource: 'auto',
    };
  }

  // -------------------------------------------------------------------------
  // B. Conditioning (full_body or explicit cardio/metcon modalities)
  // -------------------------------------------------------------------------
  if (
    mg === 'full_body' ||
    n.includes('sprint') ||
    n.includes('run') ||
    n.includes('incline treadmill') ||
    n.includes('row erg') ||
    n.includes('skierg') ||
    n.includes('assault bike') ||
    n.includes('sled') ||
    n.includes('ruck') ||
    n.includes('jump rope') ||
    n.includes('speed rope')
  ) {
    let energySystem: EnergySystem = 'aerobic_base';
    if (n.includes('sprint') || n.includes('sled')) energySystem = 'anaerobic_alactic';
    else if (n.includes('assault bike') || n.includes('skierg') || n.includes('60s')) {
      energySystem = 'anaerobic_glycolytic';
    } else if (
      (n.includes('threshold') || n.includes('jump rope') || n.includes('speed rope')) &&
      !n.includes('zone 2')
    ) {
      energySystem = 'threshold';
    }

    let impactLoad: ImpactLoad = 'low_impact';
    if (n.includes('sprint') || n.includes('run')) {
      impactLoad = n.includes('sled') ? 'low_impact' : 'high_impact';
    } else if (n.includes('ruck') || n.includes('rope')) {
      impactLoad = 'moderate_impact';
    }

    return {
      trackingMode,
      domains: ['conditioning'],
      compound: null,
      isolation: null,
      conditioning: { energySystem, impactLoad },
      core: null,
      taxonomySource: 'auto',
    };
  }

  // -------------------------------------------------------------------------
  // C. Core / Trunk (5-Spoke Armor Compass)
  // -------------------------------------------------------------------------
  if (
    mg === 'core' ||
    n.includes('jefferson curl') ||
    n.includes('back extension') ||
    n.includes('reverse hyper') ||
    n.includes('pallof') ||
    n.includes('woodchop') ||
    n.includes('suitcase carry') ||
    n.includes('farmer') ||
    n.includes('ab wheel') ||
    n.includes('hollow') ||
    n.includes('plank') ||
    n.includes('dead hang') ||
    n.includes('leg raise') ||
    n.includes('crunch')
  ) {
    let trunkFunction: TrunkFunction = 'flexion';
    let loadType: 'dynamic' | 'isometric' = 'dynamic';

    if (n.includes('back extension') || n.includes('jefferson') || n.includes('reverse hyper')) {
      trunkFunction = 'extension';
      loadType = 'dynamic';
    } else if (n.includes('ab wheel') || n.includes('hollow') || n.includes('dead bug')) {
      trunkFunction = 'anti_extension';
      loadType = n.includes('ab wheel') ? 'dynamic' : 'isometric';
    } else if (n.includes('pallof') || n.includes('woodchop') || n.includes('rotation')) {
      trunkFunction = 'rotation_control';
      loadType = n.includes('pallof') ? 'isometric' : 'dynamic';
    } else if (
      n.includes('suitcase') ||
      n.includes('farmer') ||
      n.includes('side plank') ||
      n.includes('dead hang') ||
      n.includes('carry')
    ) {
      trunkFunction = 'lateral_carry';
      loadType = 'isometric';
    } else {
      trunkFunction = 'flexion';
      loadType = 'dynamic';
    }

    // Multi-domain bridge: targeted ab/oblique core exercises also light up the 3D Anatomy view
    let isolation: IsolationMetadata | null = null;
    if (trunkFunction === 'flexion' || n.includes('ab wheel') || n.includes('hollow')) {
      isolation = {
        primaryRegion: 'rectus_abdominis',
        secondaryRegions: ['obliques'],
        resistanceProfile: n.includes('ab wheel') ? 'lengthened' : 'shortened',
      };
    } else if (
      trunkFunction === 'rotation_control' ||
      n.includes('suitcase') ||
      n.includes('side plank')
    ) {
      isolation = {
        primaryRegion: 'obliques',
        secondaryRegions: ['rectus_abdominis'],
        resistanceProfile: 'mid_range',
      };
    }

    return {
      trackingMode,
      domains: isolation ? ['core', 'isolation'] : ['core'],
      compound: null,
      isolation,
      conditioning: null,
      core: { trunkFunction, loadType },
      taxonomySource: 'auto',
    };
  }

  // -------------------------------------------------------------------------
  // D. Isolations (Single-Joint — Mapped to 3D Male Anatomy Regions)
  // -------------------------------------------------------------------------
  const isCompoundException =
    n.includes('nordic') ||
    n.includes('close-grip bench') ||
    n.includes('dip') ||
    n.includes('press') ||
    n.includes('row') ||
    n.includes('squat') ||
    n.includes('deadlift') ||
    n.includes('rdl') ||
    n.includes('lunge') ||
    n.includes('step-up') ||
    n.includes('hip thrust') ||
    n.includes('good morning') ||
    n.includes('pull-up') ||
    n.includes('chin-up') ||
    (n.includes('pulldown') && !n.includes('straight-arm'));

  const isIsolationKeyword =
    !isCompoundException &&
    (n.includes('curl') ||
      n.includes('extension') ||
      n.includes('pushdown') ||
      n.includes('skullcrusher') ||
      n.includes('raise') ||
      n.includes('fly') ||
      n.includes('pec deck') ||
      n.includes('face pull') ||
      n.includes('shrug') ||
      n.includes('serratus') ||
      n.includes('tibialis') ||
      n.includes('straight-arm') ||
      n.includes('adduction') ||
      n.includes('abduction') ||
      mg === 'calves' ||
      mg === 'neck' ||
      mg === 'biceps' ||
      mg === 'triceps' ||
      mg === 'forearms');

  if (isIsolationKeyword) {
    let primaryRegion: AnatomicalRegionId = 'side_delt';
    let secondaryRegions: AnatomicalRegionId[] | undefined;
    let resistanceProfile: ResistanceProfile = 'mid_range';

    if (mg === 'neck' || n.includes('neck')) {
      if (n.includes('lateral') || n.includes('side')) primaryRegion = 'neck_lateral';
      else if (n.includes('extension')) {
        primaryRegion = 'neck_posterior';
        secondaryRegions = ['upper_traps'];
      } else primaryRegion = 'neck_anterior';
      resistanceProfile = 'mid_range';
    } else if (n.includes('tibialis')) {
      primaryRegion = 'anterior_tibialis';
      resistanceProfile = 'shortened';
    } else if (n.includes('serratus')) {
      primaryRegion = 'serratus_anterior';
      secondaryRegions = ['front_delt'];
      resistanceProfile = 'shortened';
    } else if (mg === 'calves' || n.includes('calf')) {
      if (n.includes('seated')) {
        primaryRegion = 'calves_soleus';
      } else {
        primaryRegion = 'calves_gastrocnemius';
        secondaryRegions = ['calves_soleus'];
      }
      resistanceProfile = 'lengthened';
    } else if (n.includes('kelso') || n.includes('y-t-w') || n.includes('ytw')) {
      primaryRegion = 'mid_lower_traps';
      secondaryRegions = ['rear_delt'];
      resistanceProfile = 'shortened';
    } else if (n.includes('rear delt') || n.includes('face pull')) {
      primaryRegion = 'rear_delt';
      secondaryRegions = ['mid_lower_traps'];
      resistanceProfile = n.includes('face pull') ? 'shortened' : 'mid_range';
    } else if (n.includes('lateral raise')) {
      primaryRegion = 'side_delt';
      resistanceProfile = eq === 'cable' ? 'lengthened' : 'shortened';
    } else if (n.includes('front raise')) {
      primaryRegion = 'front_delt';
      resistanceProfile = 'mid_range';
    } else if (n.includes('low-to-high') || (n.includes('incline') && n.includes('fly'))) {
      primaryRegion = 'upper_pec';
      secondaryRegions = ['front_delt'];
      resistanceProfile = 'shortened';
    } else if (n.includes('pec deck') || n.includes('fly')) {
      primaryRegion = 'mid_lower_pec';
      resistanceProfile = 'mid_range';
    } else if (n.includes('straight-arm')) {
      primaryRegion = 'lats';
      secondaryRegions = ['triceps_long_head'];
      resistanceProfile = 'lengthened';
    } else if (n.includes('shrug')) {
      primaryRegion = 'upper_traps';
      resistanceProfile = 'shortened';
    } else if (
      mg === 'forearms' ||
      n.includes('hammer') ||
      n.includes('reverse') ||
      n.includes('wrist')
    ) {
      primaryRegion = 'brachialis_forearms';
      if (n.includes('hammer')) secondaryRegions = ['biceps_long_head'];
      resistanceProfile = 'mid_range';
    } else if (mg === 'biceps' || (n.includes('curl') && !n.includes('leg'))) {
      if (n.includes('incline')) {
        primaryRegion = 'biceps_long_head';
        secondaryRegions = ['biceps_short_head'];
        resistanceProfile = 'lengthened';
      } else if (n.includes('preacher')) {
        primaryRegion = 'biceps_short_head';
        secondaryRegions = ['brachialis_forearms'];
        resistanceProfile = 'lengthened';
      } else if (n.includes('concentration') || n.includes('spider')) {
        primaryRegion = 'biceps_short_head';
        resistanceProfile = 'shortened';
      } else {
        primaryRegion = 'biceps_long_head';
        secondaryRegions = ['biceps_short_head'];
        resistanceProfile = 'mid_range';
      }
    } else if (mg === 'triceps' || n.includes('tricep') || n.includes('pushdown') || n.includes('skullcrusher')) {
      if (n.includes('overhead') || n.includes('skullcrusher') || n.includes('lying')) {
        primaryRegion = 'triceps_long_head';
        secondaryRegions = ['triceps_lateral_medial'];
        resistanceProfile = 'lengthened';
      } else {
        primaryRegion = 'triceps_lateral_medial';
        secondaryRegions = ['triceps_long_head'];
        resistanceProfile = 'shortened';
      }
    } else if (n.includes('leg extension')) {
      primaryRegion = 'quads_rectus_femoris';
      resistanceProfile = 'shortened';
    } else if (n.includes('leg curl')) {
      primaryRegion = 'hamstrings_knee_flexion';
      resistanceProfile = n.includes('seated') ? 'lengthened' : 'shortened';
    } else if (n.includes('adduction')) {
      primaryRegion = 'adductors';
      resistanceProfile = 'lengthened';
    } else if (n.includes('abduction')) {
      primaryRegion = 'glute_medius';
      resistanceProfile = 'shortened';
    }

    return {
      trackingMode,
      domains: ['isolation'],
      compound: null,
      isolation: {
        primaryRegion,
        ...(secondaryRegions ? { secondaryRegions } : {}),
        resistanceProfile,
      },
      conditioning: null,
      core: null,
      taxonomySource: 'auto',
    };
  }

  // -------------------------------------------------------------------------
  // E. Compound Strength (3-Plane Biomechanical Lattice)
  // -------------------------------------------------------------------------
  let family: MovementFamily = 'upper_push';
  if (
    mg === 'quads' ||
    mg === 'hamstrings' ||
    mg === 'glutes' ||
    n.includes('squat') ||
    n.includes('deadlift') ||
    n.includes('rdl') ||
    n.includes('lunge') ||
    n.includes('step-up') ||
    n.includes('leg press') ||
    n.includes('nordic') ||
    n.includes('hip thrust') ||
    n.includes('good morning')
  ) {
    family = 'lower_body';
  } else if (
    mg === 'back' ||
    n.includes('pull-up') ||
    n.includes('chin-up') ||
    n.includes('pulldown') ||
    n.includes('row')
  ) {
    family = 'upper_pull';
  } else {
    family = 'upper_push';
  }

  // Plane Y — Force Vector / Knee-Hip Dominance
  let vectorY: VectorY = 0;
  let anchorName = 'Flat Bench Press';

  if (family === 'upper_push') {
    if (
      n.includes('overhead') ||
      n.includes('ohp') ||
      n.includes('shoulder press') ||
      n.includes('arnold') ||
      n.includes('push press') ||
      n.includes('handstand') ||
      n.includes('hspu')
    ) {
      vectorY = 2;
      anchorName = 'Overhead Press';
    } else if (n.includes('incline') || n.includes('landmine')) {
      vectorY = 1;
      anchorName = 'Incline Press';
    } else if (n.includes('dip')) {
      vectorY = -2;
      anchorName = 'Parallel Bar Dip';
    } else if (n.includes('decline')) {
      vectorY = -1;
      anchorName = 'Decline Press';
    } else {
      vectorY = 0;
      anchorName = 'Flat Bench Press';
    }
  } else if (family === 'upper_pull') {
    if (n.includes('pull-up') || n.includes('chin-up') || n.includes('pulldown')) {
      vectorY = 2;
      anchorName = 'Vertical Pull';
    } else if (n.includes('high-to-low') || n.includes('high row')) {
      vectorY = 1;
      anchorName = 'High-Angle Row';
    } else if (n.includes('upright')) {
      vectorY = -1;
      anchorName = 'Low-to-High Pull';
    } else {
      vectorY = 0;
      anchorName = 'Horizontal Row';
    }
  } else {
    // lower_body
    if (
      n.includes('front squat') ||
      n.includes('hack squat') ||
      n.includes('pistol') ||
      n.includes('goblet')
    ) {
      vectorY = 2;
      anchorName = 'Pure Knee Squat';
    } else if (
      n.includes('back squat') ||
      n.includes('leg press') ||
      n.includes('bulgarian') ||
      n.includes('step-up')
    ) {
      vectorY = 1;
      anchorName = 'Back Squat';
    } else if (n.includes('trap bar') || n.includes('lunge')) {
      vectorY = 0;
      anchorName = 'Balanced Lower';
    } else if (
      n.includes('rdl') ||
      n.includes('romanian') ||
      n.includes('nordic') ||
      n.includes('good morning') ||
      n.includes('hip thrust')
    ) {
      vectorY = -2;
      anchorName = 'Pure Hinge (RDL)';
    } else if (n.includes('deadlift')) {
      vectorY = -1;
      anchorName = 'Deadlift';
    } else {
      vectorY = 1;
      anchorName = 'Back Squat';
    }
  }

  // Plane X — Path & Limb Freedom
  let freedomX: PathFreedomX = 1;
  if (
    n.includes('single-arm') ||
    n.includes('single-leg') ||
    n.includes('1-arm') ||
    n.includes('1-leg') ||
    n.includes('split') ||
    n.includes('lunge') ||
    n.includes('step-up') ||
    n.includes('pistol') ||
    n.includes('meadows') ||
    n.includes('landmine press')
  ) {
    freedomX = 3;
  } else if (eq === 'machine' || n.includes('smith') || n.includes('hack') || n.includes('leg press')) {
    freedomX = 0;
  } else if (eq === 'barbell' || n.includes('trap bar') || (n.includes('pulldown') && !n.includes('single')) || n.includes('seated cable row')) {
    freedomX = 1;
  } else {
    freedomX = 2; // dumbbell, kettlebell, bodyweight bilateral independent
  }

  // Plane Z — Stabilization & Kinetic Structure
  let stabilizationZ: StabilizationZ = 0;
  if (
    n.includes('push-up') ||
    n.includes('pushup') ||
    n.includes('pull-up') ||
    n.includes('chin-up') ||
    n.includes('dip') ||
    n.includes('inverted') ||
    n.includes('pistol') ||
    n.includes('nordic')
  ) {
    stabilizationZ = 2;
  } else if (
    n.includes('chest-supported') ||
    n.includes('seated') ||
    n.includes('bench') ||
    n.includes('machine') ||
    n.includes('smith') ||
    n.includes('pulldown') ||
    n.includes('leg press') ||
    n.includes('hack squat') ||
    n.includes('hip thrust') ||
    n.includes('single-arm dumbbell row')
  ) {
    stabilizationZ = 0;
  } else {
    stabilizationZ = 1; // Free-standing axial (Standing OHP, Squat, DL, RDL, Bent-Over Row, Lunge, Landmine)
  }

  const isAnchor = CANONICAL_ANCHOR_NAMES.has(n);

  return {
    trackingMode,
    domains: ['compound'],
    compound: {
      family,
      anchorName,
      ...(isAnchor ? { isAnchor: true } : {}),
      vectorY,
      freedomX,
      stabilizationZ,
      ...(modifiers ? { modifiers } : {}),
    },
    isolation: null,
    conditioning: null,
    core: null,
    taxonomySource: 'auto',
  };
}

/**
 * Resolves an exercise's effective tracking mode, honoring explicit overrides while
 * gracefully falling back to deterministic inference for legacy rows that only have
 * the DB column default ('weight_reps') without verified taxonomy.
 */
export function resolveTrackingMode(
  ex?: Pick<Exercise, 'name' | 'equipment' | 'muscleGroup' | 'trackingMode' | 'taxonomySource'> | null
): TrackingMode {
  if (!ex) return 'weight_reps';
  if (ex.trackingMode && (ex.trackingMode !== 'weight_reps' || ex.taxonomySource === 'verified')) {
    return ex.trackingMode;
  }
  return inferTrackingMode(ex);
}

export interface TemplateTargetMeta {
  trackingMode: TrackingMode;
  targetLabel: string;
  placeholder: string;
  defaultTarget: string;
  usesReps: boolean;
  usesDistance: boolean;
  usesDuration: boolean;
}

/**
 * Returns template editor metadata (field label, placeholder, default target)
 * tailored to how the exercise is actually measured (reps vs distance vs duration).
 */
export function getTemplateTargetMeta(
  ex?: Pick<Exercise, 'name' | 'equipment' | 'muscleGroup' | 'trackingMode' | 'taxonomySource'> | null
): TemplateTargetMeta {
  const trackingMode = resolveTrackingMode(ex);
  const n = (ex?.name ?? '').toLowerCase();

  switch (trackingMode) {
    case 'load_carry': {
      const isSled = n.includes('sled') || n.includes('prowler');
      return {
        trackingMode,
        targetLabel: 'DISTANCE',
        placeholder: isSled ? '20m' : '40m',
        defaultTarget: isSled ? '20m' : '40m',
        usesReps: false,
        usesDistance: true,
        usesDuration: false,
      };
    }
    case 'time_distance': {
      const isSprint = n.includes('sprint');
      return {
        trackingMode,
        targetLabel: 'TIME / DIST',
        placeholder: isSprint ? '20-30s' : '25 min',
        defaultTarget: isSprint ? '20-30s' : '25 min',
        usesReps: false,
        usesDistance: true,
        usesDuration: true,
      };
    }
    case 'time_only':
      return {
        trackingMode,
        targetLabel: 'DURATION',
        placeholder: '45-60s',
        defaultTarget: '45-60s',
        usesReps: false,
        usesDistance: false,
        usesDuration: true,
      };
    case 'bodyweight_reps':
    case 'weight_reps':
    default:
      return {
        trackingMode,
        targetLabel: 'REPS',
        placeholder: '8-12',
        defaultTarget: '8-12',
        usesReps: true,
        usesDistance: false,
        usesDuration: false,
      };
  }
}

export function formatTemplateTarget(
  target: string,
  ex?: Pick<Exercise, 'name' | 'equipment' | 'muscleGroup' | 'trackingMode' | 'taxonomySource'> | null
): string {
  const trimmed = target.trim();
  const meta = getTemplateTargetMeta(ex);
  if (!trimmed) return meta.usesReps ? `${meta.defaultTarget} reps` : meta.defaultTarget;
  return meta.usesReps ? `${trimmed} reps` : trimmed;
}

/**
 * Returns an Exercise's explicit taxonomy if verified/stored, or deterministically
 * classifies it on the fly so every live Armory exercise participates seamlessly.
 */
export function resolveExerciseTaxonomy(ex: Exercise): ResolvedExerciseTaxonomy {
  const auto = classifyExerciseTaxonomy(ex);
  const trackingMode = resolveTrackingMode(ex);
  if (!ex.domains || ex.domains.length === 0) {
    return {
      ...auto,
      trackingMode,
    };
  }
  return {
    trackingMode,
    domains: ex.domains,
    compound: ex.compound !== undefined ? ex.compound : auto.compound,
    isolation: ex.isolation !== undefined ? ex.isolation : auto.isolation,
    conditioning: ex.conditioning !== undefined ? ex.conditioning : auto.conditioning,
    core: ex.core !== undefined ? ex.core : auto.core,
    taxonomySource: ex.taxonomySource ?? 'verified',
  };
}

// ============================================================================
// 3. Shared Graph & Volume Helpers
// ============================================================================

export function computeRecentSetsByExerciseId(
  sessions: WorkoutSession[],
  days = 14
): Map<string, number> {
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

export interface CompoundNodeEntry {
  exercise: Exercise;
  shortLabel: string;
  domains: ExerciseDomain[];
  compound: CompoundCoordinates;
  taxonomySource: TaxonomySource;
  trackingMode: TrackingMode;
}

export interface RelatedCompoundNode {
  entry: CompoundNodeEntry;
  kind: RelationKind;
  deltaLabel: string;
  rationale: string;
  distance: number;
}

export function makeShortExerciseLabel(name: string): string {
  return name
    .replace(/^Barbell /i, 'BB ')
    .replace(/^Dumbbell /i, 'DB ')
    .replace(/^Standing /i, 'St. ')
    .replace(/^Seated /i, 'Seat. ')
    .replace(/^Weighted /i, 'Wt. ')
    .replace(/^Single-Arm /i, '1-Arm ')
    .replace(/^Single-Leg /i, '1-Leg ')
    .replace(/^Chest-Supported /i, 'Chest-Supp ')
    .replace(/ Bench Press$/i, ' Bench')
    .replace(/ Overhead Press$/i, ' OHP')
    .replace(/ Shoulder Press$/i, ' OHP')
    .slice(0, 22);
}

export function computeCompoundRelations(
  selected: CompoundNodeEntry,
  familyEntries: CompoundNodeEntry[]
): RelatedCompoundNode[] {
  const results: RelatedCompoundNode[] = [];
  const sc = selected.compound;

  for (const other of familyEntries) {
    if (other.exercise.id === selected.exercise.id) continue;
    const oc = other.compound;

    const dy = oc.vectorY - sc.vectorY;
    const dx = oc.freedomX - sc.freedomX;
    const dz = oc.stabilizationZ - sc.stabilizationZ;
    const dist = Math.hypot(dy, dx, dz);

    if (dy === 0 && dx === 0 && dz === 0) {
      const modText = oc.modifiers?.join(', ') || sc.modifiers?.join(', ') || 'grip/stance';
      results.push({
        entry: other,
        kind: 'modifier_variant',
        deltaLabel: 'Δ(0, 0, 0)',
        rationale: `Same coordinate; differs by ${modText} modifier`,
        distance: 0.1,
      });
      continue;
    }

    if (dy === 0 && dz === 0 && dx !== 0) {
      results.push({
        entry: other,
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

    if (dy === 0 && dz !== 0) {
      const direction =
        oc.stabilizationZ === 0
          ? 'Axial deload (externally braced)'
          : oc.stabilizationZ === 2
            ? 'Free-body closed-chain motor pattern'
            : 'Adds free-standing axial bracing';
      results.push({
        entry: other,
        kind: 'stabilization_swap',
        deltaLabel: `ΔZ ${dz > 0 ? `+${dz}` : dz}${dx !== 0 ? `, ΔX ${dx > 0 ? `+${dx}` : dx}` : ''}`,
        rationale: direction,
        distance: dist,
      });
      continue;
    }

    if (Math.abs(dy) === 1 && Math.abs(dx) <= 1 && Math.abs(dz) <= 1) {
      results.push({
        entry: other,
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
