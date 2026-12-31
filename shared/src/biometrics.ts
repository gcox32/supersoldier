import type {
  BiometricDirective,
  BiometricKey,
  BiometricReading,
  BiometricSex,
  BiometricTargets,
  BiometricUnit,
  BodyMetricLog,
  Exercise,
  MuscleGroup,
  WorkoutSession,
  WorkoutTemplate,
} from './types';

export interface BiometricMetricMeta {
  key: BiometricKey;
  label: string;
  shortLabel: string;
  defaultUnit: BiometricUnit;
  unitLabel: string;
  step: number;
  placeholder: string;
  protocolHint: string;
  staleAfterDays: number;
  category: 'composition' | 'proportion' | 'frame';
}

export const BIOMETRIC_META: Record<BiometricKey, BiometricMetricMeta> = {
  weight: {
    key: 'weight',
    label: 'Bodyweight',
    shortLabel: 'Weight',
    defaultUnit: 'lb',
    unitLabel: 'lb',
    step: 0.1,
    placeholder: '175.0',
    protocolHint: 'Morning fasted, after restroom',
    staleAfterDays: 7,
    category: 'composition',
  },
  waist: {
    key: 'waist',
    label: 'Waist',
    shortLabel: 'Waist',
    defaultUnit: 'in',
    unitLabel: 'in',
    step: 0.1,
    placeholder: '32.0',
    protocolHint: 'Relaxed at navel, morning fasted',
    staleAfterDays: 14,
    category: 'composition',
  },
  neck: {
    key: 'neck',
    label: 'Neck',
    shortLabel: 'Neck',
    defaultUnit: 'in',
    unitLabel: 'in',
    step: 0.1,
    placeholder: '15.5',
    protocolHint: 'Just below larynx, looking straight ahead',
    staleAfterDays: 30,
    category: 'composition',
  },
  shoulders: {
    key: 'shoulders',
    label: 'Shoulders',
    shortLabel: 'Shoulders',
    defaultUnit: 'in',
    unitLabel: 'in',
    step: 0.1,
    placeholder: '48.0',
    protocolHint: 'Widest point around deltoids, arms relaxed',
    staleAfterDays: 30,
    category: 'proportion',
  },
  chest: {
    key: 'chest',
    label: 'Chest',
    shortLabel: 'Chest',
    defaultUnit: 'in',
    unitLabel: 'in',
    step: 0.1,
    placeholder: '42.0',
    protocolHint: 'Nipple line, relaxed normal exhale',
    staleAfterDays: 30,
    category: 'proportion',
  },
  arms: {
    key: 'arms',
    label: 'Arms',
    shortLabel: 'Arms',
    defaultUnit: 'in',
    unitLabel: 'in',
    step: 0.1,
    placeholder: '15.5',
    protocolHint: 'Flexed peak biceps circumference',
    staleAfterDays: 30,
    category: 'proportion',
  },
  thighs: {
    key: 'thighs',
    label: 'Thighs',
    shortLabel: 'Thighs',
    defaultUnit: 'in',
    unitLabel: 'in',
    step: 0.1,
    placeholder: '23.5',
    protocolHint: 'Mid-to-upper thigh, standing relaxed',
    staleAfterDays: 30,
    category: 'proportion',
  },
  calves: {
    key: 'calves',
    label: 'Calves',
    shortLabel: 'Calves',
    defaultUnit: 'in',
    unitLabel: 'in',
    step: 0.1,
    placeholder: '15.5',
    protocolHint: 'Widest point standing evenly',
    staleAfterDays: 45,
    category: 'proportion',
  },
  hips: {
    key: 'hips',
    label: 'Hips',
    shortLabel: 'Hips',
    defaultUnit: 'in',
    unitLabel: 'in',
    step: 0.1,
    placeholder: '38.0',
    protocolHint: 'Widest point around glutes',
    staleAfterDays: 30,
    category: 'composition',
  },
  body_fat_pct: {
    key: 'body_fat_pct',
    label: 'Body Fat %',
    shortLabel: 'Body Fat',
    defaultUnit: 'pct',
    unitLabel: '%',
    step: 0.1,
    placeholder: '13.5',
    protocolHint: 'Direct DEXA, caliper, or BIA reading',
    staleAfterDays: 30,
    category: 'composition',
  },
  height: {
    key: 'height',
    label: 'Height',
    shortLabel: 'Height',
    defaultUnit: 'in',
    unitLabel: 'in',
    step: 0.25,
    placeholder: '71.0',
    protocolHint: 'Barefoot standing tall (e.g. 71 = 5\'11")',
    staleAfterDays: 3650,
    category: 'frame',
  },
  wrist: {
    key: 'wrist',
    label: 'Wrist',
    shortLabel: 'Wrist',
    defaultUnit: 'in',
    unitLabel: 'in',
    step: 0.1,
    placeholder: '6.75',
    protocolHint: 'Just above wrist bone (frame-size anchor)',
    staleAfterDays: 3650,
    category: 'frame',
  },
};

export const BIOMETRIC_KEY_ORDER: BiometricKey[] = [
  'weight',
  'waist',
  'shoulders',
  'chest',
  'arms',
  'thighs',
  'neck',
  'body_fat_pct',
  'calves',
  'hips',
  'height',
  'wrist',
];

export const DEFAULT_BIOMETRIC_TARGETS: BiometricTargets = {
  id: 'default',
  modelPreset: 'supersoldier',
  sex: 'male',
  targetWeightLbs: null,
  targetBodyFatPct: 12,
  targetWaistIn: null,
  targetShouldersIn: null,
  targetChestIn: null,
  targetArmsIn: null,
  targetThighsIn: null,
  targetVTaperRatio: 1.618, // Golden Ratio φ (band 1.60 - 1.64)
  maxWhtr: 0.47,
  updatedAt: new Date(0).toISOString(),
};

/**
 * Convert legacy flat BodyMetricLog entries into normalized timestamped BiometricReadings.
 */
export function backfillReadingsFromBodyMetrics(logs: BodyMetricLog[]): BiometricReading[] {
  const readings: BiometricReading[] = [];
  for (const log of logs) {
    if (typeof log.weightLbs === 'number' && !Number.isNaN(log.weightLbs)) {
      readings.push({
        id: `${log.id}-weight`,
        metricKey: 'weight',
        value: log.weightLbs,
        unit: 'lb',
        measuredAt: log.loggedAt,
        checkinId: log.id,
        notes: log.notes ?? null,
      });
    }
    const tapeFields: Array<[BiometricKey, number | null | undefined]> = [
      ['waist', log.waistIn],
      ['shoulders', log.shouldersIn],
      ['chest', log.chestIn],
      ['arms', log.armsIn],
      ['thighs', log.thighsIn],
    ];
    for (const [key, val] of tapeFields) {
      if (typeof val === 'number' && !Number.isNaN(val)) {
        readings.push({
          id: `${log.id}-${key}`,
          metricKey: key,
          value: val,
          unit: 'in',
          measuredAt: log.loggedAt,
          checkinId: log.id,
          notes: log.notes ?? null,
        });
      }
    }
  }
  return readings.sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime()
  );
}

/**
 * Convert any reading to canonical imperial unit (lb / in / pct) for math parity.
 */
export function toCanonicalValue(reading: BiometricReading): number {
  if (reading.unit === 'kg') return reading.value * 2.20462262;
  if (reading.unit === 'cm') return reading.value / 2.54;
  return reading.value;
}

export function getReadingHistory(
  readings: BiometricReading[],
  metricKey: BiometricKey
): BiometricReading[] {
  return readings
    .filter((r) => r.metricKey === metricKey)
    .sort((a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime());
}

export function getLatestReading(
  readings: BiometricReading[],
  metricKey: BiometricKey
): BiometricReading | null {
  const history = getReadingHistory(readings, metricKey);
  return history.length > 0 ? history[history.length - 1] : null;
}

export function getDaysSince(isoTimestamp: string, now: Date = new Date()): number {
  const ms = now.getTime() - new Date(isoTimestamp).getTime();
  return Math.max(0, Math.floor(ms / (24 * 60 * 60 * 1000)));
}

/**
 * Rolling median weight over the last N days (defaults to 7 days).
 * Falls back to the latest weight reading if no readings exist inside the window.
 */
export function getRollingMedianWeight(
  readings: BiometricReading[],
  windowDays = 7,
  now: Date = new Date()
): number | null {
  const history = getReadingHistory(readings, 'weight');
  if (history.length === 0) return null;

  const cutoff = now.getTime() - windowDays * 24 * 60 * 60 * 1000;
  const recent = history
    .filter((r) => new Date(r.measuredAt).getTime() >= cutoff)
    .map(toCanonicalValue)
    .sort((a, b) => a - b);

  if (recent.length === 0) {
    return Number(toCanonicalValue(history[history.length - 1]).toFixed(1));
  }

  const mid = Math.floor(recent.length / 2);
  const median =
    recent.length % 2 === 1 ? recent[mid] : (recent[mid - 1] + recent[mid]) / 2;
  return Number(median.toFixed(1));
}

export interface MetricVelocity {
  delta: number;
  ratePerWeek: number;
  ratePerMonth: number;
  spanDays: number;
}

/**
 * Computes change between the oldest reading inside `windowDays` (or previous reading)
 * and the latest reading for a given metric.
 */
export function getMetricVelocity(
  readings: BiometricReading[],
  metricKey: BiometricKey,
  windowDays = 30,
  now: Date = new Date()
): MetricVelocity | null {
  const history = getReadingHistory(readings, metricKey);
  if (history.length < 2) return null;

  const latest = history[history.length - 1];
  const cutoff = now.getTime() - windowDays * 24 * 60 * 60 * 1000;
  const inWindow = history.filter((r) => new Date(r.measuredAt).getTime() >= cutoff);
  const baseline = inWindow.length >= 2 ? inWindow[0] : history[history.length - 2];

  const spanMs = new Date(latest.measuredAt).getTime() - new Date(baseline.measuredAt).getTime();
  const spanDays = spanMs / (24 * 60 * 60 * 1000);
  if (spanDays < 1) return null;

  const delta = toCanonicalValue(latest) - toCanonicalValue(baseline);
  const ratePerWeek = (delta / spanDays) * 7;
  const ratePerMonth = (delta / spanDays) * 30;
  return {
    delta: Number(delta.toFixed(2)),
    ratePerWeek: Number(ratePerWeek.toFixed(2)),
    ratePerMonth: Number(ratePerMonth.toFixed(2)),
    spanDays: Math.round(spanDays),
  };
}

/**
 * U.S. Navy Body Fat % formula (inputs in inches).
 */
export function estimateNavyBodyFatPct(params: {
  sex: BiometricSex;
  heightIn: number;
  waistIn: number;
  neckIn: number;
  hipsIn?: number | null;
}): number | null {
  const { sex, heightIn, waistIn, neckIn, hipsIn } = params;
  if (heightIn <= 0 || waistIn <= 0 || neckIn <= 0) return null;

  let bf: number;
  if (sex === 'female') {
    if (!hipsIn || hipsIn <= 0) return null;
    const diff = waistIn + hipsIn - neckIn;
    if (diff <= 0) return null;
    bf = 163.205 * Math.log10(diff) - 97.684 * Math.log10(heightIn) - 78.387;
  } else {
    const diff = waistIn - neckIn;
    if (diff <= 0) return null;
    bf = 86.01 * Math.log10(diff) - 70.041 * Math.log10(heightIn) + 36.76;
  }

  if (!Number.isFinite(bf)) return null;
  const clamped = Math.max(3, Math.min(55, bf));
  return Number(clamped.toFixed(1));
}

export function computeLeanBodyMass(weightLbs: number, bodyFatPct: number): number {
  return Number((weightLbs * (1 - bodyFatPct / 100)).toFixed(1));
}

export function computeFFMI(leanMassLbs: number, heightIn: number): number | null {
  if (leanMassLbs <= 0 || heightIn <= 0) return null;
  const leanMassKg = leanMassLbs * 0.45359237;
  const heightM = heightIn * 0.0254;
  const ffmi = leanMassKg / (heightM * heightM);
  // Normalized FFMI to 1.80m
  const normalized = ffmi + 6.1 * (1.8 - heightM);
  return Number(normalized.toFixed(1));
}

/**
 * Computes average weekly working sets per primary muscle group over the last `windowDays`.
 */
export function computeWeeklySetsByMuscle(
  sessions: WorkoutSession[],
  exercises: Exercise[],
  windowDays = 14,
  now: Date = new Date()
): Record<MuscleGroup, number> {
  const counts: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    shoulders: 0,
    neck: 0,
    biceps: 0,
    triceps: 0,
    forearms: 0,
    quads: 0,
    hamstrings: 0,
    glutes: 0,
    calves: 0,
    core: 0,
    full_body: 0,
  };

  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const cutoff = now.getTime() - windowDays * 24 * 60 * 60 * 1000;
  const weeks = Math.max(1, windowDays / 7);

  for (const session of sessions) {
    if (new Date(session.startedAt).getTime() < cutoff) continue;
    for (const set of session.sets) {
      if (!set.completed || set.isWarmup) continue;
      const ex = exMap.get(set.exerciseId);
      if (!ex) continue;
      counts[ex.muscleGroup] += 1;
      for (const sec of ex.secondaryMuscles ?? []) {
        counts[sec] += 0.5;
      }
    }
  }

  for (const key of Object.keys(counts) as MuscleGroup[]) {
    counts[key] = Number((counts[key] / weeks).toFixed(1));
  }
  return counts;
}

export interface BiometricRatioStatus {
  id: string;
  label: string;
  formulaLabel: string;
  actual: number | null;
  targetMin: number;
  targetMax: number;
  targetCenter: number;
  status: 'optimal' | 'below' | 'above' | 'missing';
  isStale: boolean;
  metricKeys: BiometricKey[];
}

export interface BiometricSummary {
  latestByKey: Partial<Record<BiometricKey, BiometricReading>>;
  staleKeys: BiometricKey[];
  rollingWeightLbs: number | null;
  weightVelocity: MetricVelocity | null;
  waistVelocity: MetricVelocity | null;
  estimatedBodyFatPct: number | null;
  bodyFatSource: 'direct' | 'navy' | null;
  leanBodyMassLbs: number | null;
  ffmi: number | null;
  ratios: BiometricRatioStatus[];
  weeklySetsByMuscle: Record<MuscleGroup, number>;
  directives: BiometricDirective[];
}

function isMetricStale(
  reading: BiometricReading | null | undefined,
  key: BiometricKey,
  now: Date
): boolean {
  if (!reading) return true;
  return getDaysSince(reading.measuredAt, now) > BIOMETRIC_META[key].staleAfterDays;
}

export function computeBiometricSummary(
  readings: BiometricReading[],
  targets: BiometricTargets,
  sessions: WorkoutSession[],
  exercises: Exercise[],
  now: Date = new Date()
): BiometricSummary {
  const latestByKey: Partial<Record<BiometricKey, BiometricReading>> = {};
  const staleKeys: BiometricKey[] = [];

  for (const key of BIOMETRIC_KEY_ORDER) {
    const latest = getLatestReading(readings, key);
    if (latest) {
      latestByKey[key] = latest;
      if (isMetricStale(latest, key, now)) {
        staleKeys.push(key);
      }
    }
  }

  const val = (key: BiometricKey): number | null =>
    latestByKey[key] ? toCanonicalValue(latestByKey[key]!) : null;

  const rollingWeightLbs = getRollingMedianWeight(readings, 7, now);
  const weightVelocity = getMetricVelocity(readings, 'weight', 14, now);
  const waistVelocity = getMetricVelocity(readings, 'waist', 30, now);

  const heightIn = val('height');
  const waistIn = val('waist');
  const neckIn = val('neck');
  const hipsIn = val('hips');
  const shouldersIn = val('shoulders');
  const chestIn = val('chest');
  const armsIn = val('arms');
  const thighsIn = val('thighs');
  const calvesIn = val('calves');
  const wristIn = val('wrist');
  const directBfReading = latestByKey.body_fat_pct;

  // Body fat %: prefer fresh direct reading; otherwise compute U.S. Navy estimate
  const navyBf =
    heightIn && waistIn && neckIn
      ? estimateNavyBodyFatPct({
          sex: targets.sex,
          heightIn,
          waistIn,
          neckIn,
          hipsIn,
        })
      : null;

  let estimatedBodyFatPct: number | null = null;
  let bodyFatSource: 'direct' | 'navy' | null = null;
  if (directBfReading && (!navyBf || !isMetricStale(directBfReading, 'body_fat_pct', now))) {
    estimatedBodyFatPct = Number(toCanonicalValue(directBfReading).toFixed(1));
    bodyFatSource = 'direct';
  } else if (navyBf != null) {
    estimatedBodyFatPct = navyBf;
    bodyFatSource = 'navy';
  }

  const leanBodyMassLbs =
    rollingWeightLbs != null && estimatedBodyFatPct != null
      ? computeLeanBodyMass(rollingWeightLbs, estimatedBodyFatPct)
      : null;
  const ffmi =
    leanBodyMassLbs != null && heightIn != null
      ? computeFFMI(leanBodyMassLbs, heightIn)
      : null;

  const vTaperCenter = targets.targetVTaperRatio || 1.618;
  const vTaperMin = Number((vTaperCenter - 0.018).toFixed(2)); // 1.60 around 1.618
  const vTaperMax = Number((vTaperCenter + 0.022).toFixed(2)); // 1.64 around 1.618

  const makeRatio = (
    id: string,
    label: string,
    formulaLabel: string,
    actual: number | null,
    targetMin: number,
    targetMax: number,
    targetCenter: number,
    metricKeys: BiometricKey[]
  ): BiometricRatioStatus => {
    const isStale = metricKeys.some((k) => isMetricStale(latestByKey[k], k, now));
    if (actual == null) {
      return {
        id,
        label,
        formulaLabel,
        actual: null,
        targetMin,
        targetMax,
        targetCenter,
        status: 'missing',
        isStale: true,
        metricKeys,
      };
    }
    const rounded = Number(actual.toFixed(3));
    const status =
      rounded < targetMin ? 'below' : rounded > targetMax ? 'above' : 'optimal';
    return {
      id,
      label,
      formulaLabel,
      actual: rounded,
      targetMin,
      targetMax,
      targetCenter,
      status,
      isStale,
      metricKeys,
    };
  };

  const whtr = waistIn && heightIn ? waistIn / heightIn : null;
  const vTaper = shouldersIn && waistIn ? shouldersIn / waistIn : null;
  const chestWaist = chestIn && waistIn ? chestIn / waistIn : null;
  const armsWaist = armsIn && waistIn ? armsIn / waistIn : null;
  const thighsWaist = thighsIn && waistIn ? thighsIn / waistIn : null;
  const calvesArms = calvesIn && armsIn ? calvesIn / armsIn : null;
  const neckArms = neckIn && armsIn ? neckIn / armsIn : null;

  const ffmiMin = targets.sex === 'female' ? 18.0 : 22.0;
  const ffmiMax = targets.sex === 'female' ? 19.5 : 23.5;
  const ffmiCenter = targets.sex === 'female' ? 18.8 : 22.8;
  const ffmiKeys: BiometricKey[] =
    bodyFatSource === 'direct' ? ['weight', 'height', 'body_fat_pct'] : ['weight', 'height', 'waist'];

  const ratios: BiometricRatioStatus[] = [
    makeRatio('whtr', 'Waist-to-Height', 'waist / height', whtr, 0.43, targets.maxWhtr || 0.47, 0.45, [
      'waist',
      'height',
    ]),
    makeRatio('ffmi', 'Lean Density (FFMI)', 'LBM / height² (norm)', ffmi, ffmiMin, ffmiMax, ffmiCenter, ffmiKeys),
    makeRatio(
      'v_taper',
      'Shoulder-to-Waist (φ)',
      'shoulders / waist',
      vTaper,
      vTaperMin,
      vTaperMax,
      vTaperCenter,
      ['shoulders', 'waist']
    ),
    makeRatio('chest_waist', 'Chest-to-Waist', 'chest / waist', chestWaist, 1.35, 1.42, 1.38, [
      'chest',
      'waist',
    ]),
    makeRatio('arms_waist', 'Arms-to-Waist', 'arms / waist', armsWaist, 0.48, 0.52, 0.5, [
      'arms',
      'waist',
    ]),
    makeRatio('thighs_waist', 'Thighs-to-Waist', 'thighs / waist', thighsWaist, 0.72, 0.78, 0.75, [
      'thighs',
      'waist',
    ]),
    makeRatio('calves_arms', 'Calves-to-Arms', 'calves / arms', calvesArms, 0.95, 1.0, 0.98, [
      'calves',
      'arms',
    ]),
    makeRatio('neck_arms', 'Neck-to-Arms', 'neck / arms', neckArms, 0.95, 1.0, 0.98, [
      'neck',
      'arms',
    ]),
  ];

  const weeklySetsByMuscle = computeWeeklySetsByMuscle(sessions, exercises, 14, now);
  const directives: BiometricDirective[] = [];

  const confidenceFor = (keys: BiometricKey[]): 'high' | 'medium' | 'low' => {
    const staleCount = keys.filter((k) => isMetricStale(latestByKey[k], k, now)).length;
    if (staleCount === 0) return 'high';
    if (staleCount === keys.length) return 'low';
    return 'medium';
  };

  // --- 1. Nutrition / Body Composition Directives ---
  const highBfCutoff = targets.sex === 'female' ? 24 : 16;
  const leanBfCutoff = targets.sex === 'female' ? 21.5 : 14.5;
  const maxWhtrCutoff = targets.maxWhtr || 0.47;
  const waistOverTarget =
    waistIn != null && targets.targetWaistIn != null && waistIn > targets.targetWaistIn + 1.5;
  const highWhtr = whtr != null && whtr > maxWhtrCutoff;
  const highBf = estimatedBodyFatPct != null && estimatedBodyFatPct > highBfCutoff;
  const needsLeanMassDensity = ffmi != null && ffmi < ffmiMin;
  const isLeanBase =
    whtr != null &&
    whtr <= 0.46 &&
    (estimatedBodyFatPct == null || estimatedBodyFatPct <= leanBfCutoff);
  const weightNotGainingEnough =
    (weightVelocity != null && weightVelocity.ratePerWeek <= 0.05) ||
    (needsLeanMassDensity && (weightVelocity == null || weightVelocity.ratePerWeek < 0.25));

  if (highWhtr || waistOverTarget || highBf) {
    const reasons: string[] = [];
    if (highWhtr && whtr != null) reasons.push(`WHtR ${whtr.toFixed(2)} (>${maxWhtrCutoff.toFixed(2)})`);
    if (waistOverTarget && waistIn != null && targets.targetWaistIn != null) {
      reasons.push(`waist ${waistIn.toFixed(1)}" vs ${targets.targetWaistIn.toFixed(1)}" target`);
    }
    if (highBf && estimatedBodyFatPct != null) {
      reasons.push(`est. BF ${estimatedBodyFatPct.toFixed(1)}% (>${highBfCutoff}%)`);
    }
    directives.push({
      id: 'dir-nutrition-cut',
      domain: 'nutrition',
      priority: 'high',
      title: 'Prioritize Fat Loss (Mini-Cut Phase)',
      action:
        'Run a -400 to -500 kcal/day deficit with protein at 1.0–1.1 g/lb and maintain heavy compound lifts until WHtR returns ≤ 0.45.',
      rationale: `Body composition signal: ${reasons.join(' · ')}.`,
      suggestedGoalMode: 'cut',
      metricKeysUsed: ['waist', 'height', 'neck'].filter((k) => Boolean(latestByKey[k as BiometricKey])) as BiometricKey[],
      confidence: confidenceFor(['waist']),
    });
  } else if (
    waistVelocity &&
    waistVelocity.ratePerMonth > 0.25 &&
    weightVelocity &&
    weightVelocity.ratePerWeek > 0.4
  ) {
    directives.push({
      id: 'dir-nutrition-tighten',
      domain: 'nutrition',
      priority: 'medium',
      title: 'Tighten Calorie Surplus',
      action: 'Trim 150–200 kcal/day to slow fat accumulation while keeping progressive overload moving.',
      rationale: `Waist is rising +${waistVelocity.ratePerMonth.toFixed(2)}"/mo alongside +${weightVelocity.ratePerWeek.toFixed(2)} lb/wk weight gain.`,
      suggestedGoalMode: 'lean_bulk',
      metricKeysUsed: ['waist', 'weight'],
      confidence: confidenceFor(['waist', 'weight']),
    });
  } else if (isLeanBase && weightNotGainingEnough) {
    const signals: string[] = [`WHtR ${whtr!.toFixed(2)}`];
    if (estimatedBodyFatPct != null) signals.push(`BF ${estimatedBodyFatPct}%`);
    if (ffmi != null) signals.push(`FFMI ${ffmi.toFixed(1)} vs ${ffmiMin.toFixed(1)}–${ffmiMax.toFixed(1)}`);
    const trendNote = weightVelocity
      ? ` with 14-day weight trend (${weightVelocity.ratePerWeek > 0 ? '+' : ''}${weightVelocity.ratePerWeek} lb/wk)`
      : ' — tissue accretion is the primary bottleneck';
    directives.push({
      id: 'dir-nutrition-lean-bulk',
      domain: 'nutrition',
      priority: 'medium',
      title: 'Prioritize Lean Mass (Lean Bulk)',
      action: 'Run a controlled +200 to +300 kcal/day surplus (+0.3–0.5 lb/wk) with 0.95–1.0 g/lb protein to build lean density.',
      rationale: `Lean base confirmed (${signals.join(', ')})${trendNote}.`,
      suggestedGoalMode: 'lean_bulk',
      metricKeysUsed: ['weight', 'waist', 'height'],
      confidence: confidenceFor(['weight', 'waist']),
    });
  } else if (
    weightVelocity &&
    weightVelocity.ratePerWeek >= 0.25 &&
    weightVelocity.ratePerWeek <= 0.65 &&
    waistVelocity &&
    Math.abs(waistVelocity.ratePerMonth) <= 0.15
  ) {
    directives.push({
      id: 'dir-nutrition-optimal',
      domain: 'nutrition',
      priority: 'positive',
      title: 'Optimal Lean Mass Gain',
      action: 'Stay the course—current fueling and training stimulus are dialed in.',
      rationale: `Weight up +${weightVelocity.ratePerWeek.toFixed(2)} lb/wk while waist held steady (${waistVelocity.ratePerMonth >= 0 ? '+' : ''}${waistVelocity.ratePerMonth.toFixed(2)}"/mo).`,
      suggestedGoalMode: 'lean_bulk',
      metricKeysUsed: ['weight', 'waist'],
      confidence: confidenceFor(['weight', 'waist']),
    });
  }

  // --- 2. Training / Lagging Muscle Group Directives ---
  // Tier 1 (primary structural mass) always outranks Tier 2 (finishing symmetry) for top directive slots.
  // Within each tier, gaps are weighted by visual silhouette impact (e.g. shoulders > chest > thighs > arms; neck > calves).
  const VISUAL_IMPACT_WEIGHT = {
    shoulders: 1.5,
    chest: 1.25,
    thighs: 1.1,
    arms: 1.0,
    neck: 0.65,
    calves: 0.45,
  } as const;

  const trainingCandidates: Array<{
    tier: 1 | 2;
    weightedScore: number;
    directive: BiometricDirective;
  }> = [];

  const volumeNote = (groups: MuscleGroup[]): string => {
    const total = groups.reduce((acc, g) => acc + (weeklySetsByMuscle[g] ?? 0), 0);
    if (sessions.length === 0) return '';
    if (total < 8) {
      return ` Recent 14-day volume is only ${total.toFixed(1)} sets/wk — clear volume deficit.`;
    }
    return ` Recent 14-day volume: ${total.toFixed(1)} sets/wk.`;
  };

  // Frame-anchored reference waist (height * 0.445) keeps structural inch targets honest to
  // your skeleton so a narrow waist does not under-call needed mass and waist bloat does not
  // artificially inflate upper-body targets. Falls back to actual waist when height is missing.
  const referenceWaist = heightIn ? heightIn * 0.445 : waistIn;

  // Shoulders / V-Taper
  const targetShoulders =
    targets.targetShouldersIn ??
    (referenceWaist ? Number((referenceWaist * vTaperCenter).toFixed(1)) : null);
  const shoulderGap =
    shouldersIn != null && targetShoulders != null
      ? (targetShoulders - shouldersIn) / targetShoulders
      : 0;
  if (
    (vTaper != null && vTaper < 1.5) ||
    (shouldersIn != null && targetShoulders != null && shouldersIn < targetShoulders - 1.0)
  ) {
    trainingCandidates.push({
      tier: 1,
      weightedScore:
        Math.max(shoulderGap, vTaper ? (vTaperCenter - vTaper) / vTaperCenter : 0) *
        VISUAL_IMPACT_WEIGHT.shoulders,
      directive: {
        id: 'dir-train-shoulders',
        domain: 'training',
        priority: 'high',
        title: 'Prioritize Shoulder & Upper-Back Width',
        action:
          'Add +4–6 weekly sets of lateral/rear delts and wide pulling (Lateral Raises, Overhead Press, Weighted Pull-Ups). Place shoulder work early in sessions.',
        rationale: `Shoulders ${shouldersIn?.toFixed(1)}" vs ${targetShoulders?.toFixed(1)}" target${vTaper ? ` (V-taper ${vTaper.toFixed(2)} vs φ ${vTaperMin}–${vTaperMax})` : ''}.${volumeNote(['shoulders', 'back'])}`,
        targetMuscleGroups: ['shoulders', 'back'],
        metricKeysUsed: ['shoulders', 'waist'],
        confidence: confidenceFor(['shoulders', 'waist']),
      },
    });
  }

  // Chest
  const targetChest =
    targets.targetChestIn ?? (referenceWaist ? Number((referenceWaist * 1.38).toFixed(1)) : null);
  const chestGap =
    chestIn != null && targetChest != null ? (targetChest - chestIn) / targetChest : 0;
  if (
    (chestWaist != null && chestWaist < 1.3) ||
    (chestIn != null && targetChest != null && chestIn < targetChest - 1.0)
  ) {
    trainingCandidates.push({
      tier: 1,
      weightedScore:
        Math.max(chestGap, chestWaist ? (1.38 - chestWaist) / 1.38 : 0) *
        VISUAL_IMPACT_WEIGHT.chest,
      directive: {
        id: 'dir-train-chest',
        domain: 'training',
        priority: 'medium',
        title: 'Prioritize Chest Thickness',
        action:
          'Target 12–16 weekly working sets of incline & flat pressing, leading Push sessions with upper-chest work.',
        rationale: `Chest ${chestIn?.toFixed(1)}" vs ${targetChest?.toFixed(1)}" target${chestWaist ? ` (Chest/Waist ${chestWaist.toFixed(2)} vs 1.35–1.42)` : ''}.${volumeNote(['chest'])}`,
        targetMuscleGroups: ['chest'],
        metricKeysUsed: ['chest', 'waist'],
        confidence: confidenceFor(['chest', 'waist']),
      },
    });
  }

  // Arms
  const targetArms =
    targets.targetArmsIn ??
    (wristIn
      ? Number((wristIn * 2.5).toFixed(1))
      : referenceWaist
        ? Number((referenceWaist * 0.5).toFixed(1))
        : null);
  const armGap = armsIn != null && targetArms != null ? (targetArms - armsIn) / targetArms : 0;
  if (
    (armsWaist != null && armsWaist < 0.46) ||
    (armsIn != null && targetArms != null && armsIn < targetArms - 0.5)
  ) {
    trainingCandidates.push({
      tier: 1,
      weightedScore:
        Math.max(armGap, armsWaist ? (0.5 - armsWaist) / 0.5 : 0) *
        VISUAL_IMPACT_WEIGHT.arms,
      directive: {
        id: 'dir-train-arms',
        domain: 'training',
        priority: 'medium',
        title: 'Prioritize Direct Arm Volume',
        action:
          'Add +4–6 direct weekly sets for biceps & triceps (long-head overhead extensions + incline/hammer curls).',
        rationale: `Arms ${armsIn?.toFixed(1)}" vs ${targetArms?.toFixed(1)}" target${armsWaist ? ` (Arms/Waist ${armsWaist.toFixed(2)} vs 0.48–0.52)` : ''}.${volumeNote(['biceps', 'triceps'])}`,
        targetMuscleGroups: ['biceps', 'triceps'],
        metricKeysUsed: ['arms', 'waist'],
        confidence: confidenceFor(['arms', 'waist']),
      },
    });
  }

  // Thighs
  const targetThighs =
    targets.targetThighsIn ?? (referenceWaist ? Number((referenceWaist * 0.75).toFixed(1)) : null);
  const thighGap =
    thighsIn != null && targetThighs != null ? (targetThighs - thighsIn) / targetThighs : 0;
  if (
    (thighsWaist != null && thighsWaist < 0.7) ||
    (thighsIn != null && targetThighs != null && thighsIn < targetThighs - 1.0)
  ) {
    trainingCandidates.push({
      tier: 1,
      weightedScore:
        Math.max(thighGap, thighsWaist ? (0.75 - thighsWaist) / 0.75 : 0) *
        VISUAL_IMPACT_WEIGHT.thighs,
      directive: {
        id: 'dir-train-legs',
        domain: 'training',
        priority: 'medium',
        title: 'Prioritize Lower-Body Mass',
        action:
          'Drive progressive overload on squats & hinges with 12–16 weekly sets across quads, hamstrings, and glutes.',
        rationale: `Thighs ${thighsIn?.toFixed(1)}" vs ${targetThighs?.toFixed(1)}" target${thighsWaist ? ` (Thighs/Waist ${thighsWaist.toFixed(2)} vs 0.72–0.78)` : ''}.${volumeNote(['quads', 'hamstrings', 'glutes'])}`,
        targetMuscleGroups: ['quads', 'hamstrings', 'glutes'],
        metricKeysUsed: ['thighs', 'waist'],
        confidence: confidenceFor(['thighs', 'waist']),
      },
    });
  }

  // Calves
  const targetCalves = armsIn
    ? Number((armsIn * 0.98).toFixed(1))
    : wristIn
      ? Number((wristIn * 2.5).toFixed(1))
      : referenceWaist
        ? Number((referenceWaist * 0.5).toFixed(1))
        : null;
  const calfGap =
    calvesIn != null && targetCalves != null ? (targetCalves - calvesIn) / targetCalves : 0;
  if (
    (calvesArms != null && calvesArms < 0.92) ||
    (calvesIn != null && targetCalves != null && calvesIn < targetCalves - 0.5)
  ) {
    const calfKeys: BiometricKey[] = armsIn ? ['calves', 'arms'] : ['calves'];
    trainingCandidates.push({
      tier: 2,
      weightedScore:
        Math.max(calfGap, calvesArms ? (0.98 - calvesArms) / 0.98 : 0) *
        VISUAL_IMPACT_WEIGHT.calves,
      directive: {
        id: 'dir-train-calves',
        domain: 'training',
        priority: 'medium',
        title: 'Prioritize Calf Development',
        action:
          'Add +6–8 weekly sets of standing & seated calf raises with a full stretch pause at the bottom.',
        rationale: `Calves ${calvesIn?.toFixed(1)}" vs ${targetCalves?.toFixed(1)}" target${calvesArms ? ` (Calves/Arms ${calvesArms.toFixed(2)} vs 0.95–1.00)` : ''}.${volumeNote(['calves'])}`,
        targetMuscleGroups: ['calves'],
        metricKeysUsed: calfKeys,
        confidence: confidenceFor(calfKeys),
      },
    });
  }

  // Neck
  const targetNeck = armsIn
    ? Number((armsIn * 0.98).toFixed(1))
    : wristIn
      ? Number((wristIn * 2.45).toFixed(1))
      : null;
  const neckGap = neckIn != null && targetNeck != null ? (targetNeck - neckIn) / targetNeck : 0;
  if (
    (neckArms != null && neckArms < 0.92) ||
    (neckIn != null && targetNeck != null && neckIn < targetNeck - 0.5)
  ) {
    const neckKeys: BiometricKey[] = armsIn ? ['neck', 'arms'] : ['neck'];
    trainingCandidates.push({
      tier: 2,
      weightedScore:
        Math.max(neckGap, neckArms ? (0.98 - neckArms) / 0.98 : 0) *
        VISUAL_IMPACT_WEIGHT.neck,
      directive: {
        id: 'dir-train-neck',
        domain: 'training',
        priority: 'medium',
        title: 'Prioritize Neck Thickness',
        action:
          'Add +4–6 weekly sets of controlled neck flexion, neck extension, and heavy trap work.',
        rationale: `Neck ${neckIn?.toFixed(1)}" vs ${targetNeck?.toFixed(1)}" target${neckArms ? ` (Neck/Arms ${neckArms.toFixed(2)} vs 0.95–1.00)` : ''}.${volumeNote(['neck'])}`,
        targetMuscleGroups: ['neck'],
        metricKeysUsed: neckKeys,
        confidence: confidenceFor(neckKeys),
      },
    });
  }

  // Surface top 2 lagging training directives: primary structural tier first, then visual-impact weighted gap
  trainingCandidates
    .sort((a, b) => a.tier - b.tier || b.weightedScore - a.weightedScore)
    .slice(0, 2)
    .forEach((c) => directives.push(c.directive));

  // --- 3. Measurement Hygiene & Missing Anchor Prompts ---
  if (!latestByKey.height) {
    directives.push({
      id: 'dir-measure-height',
      domain: 'measurement',
      priority: 'info',
      title: 'Log Your Height Anchor',
      action: 'Record your height once to unlock Waist-to-Height Ratio, U.S. Navy Body Fat %, and FFMI.',
      rationale: 'Height is missing from your biometric profile.',
      metricKeysUsed: ['height'],
      confidence: 'high',
    });
  }
  if (!latestByKey.neck && latestByKey.waist && latestByKey.height) {
    directives.push({
      id: 'dir-measure-neck',
      domain: 'measurement',
      priority: 'info',
      title: 'Add Neck Measure for Auto Body Fat %',
      action: 'Log a quick neck circumference measurement to automatically calculate U.S. Navy Body Fat % and Lean Body Mass.',
      rationale: 'Waist and height are present; neck completes the Navy BF% formula.',
      metricKeysUsed: ['neck'],
      confidence: 'high',
    });
  }
  if (!latestByKey.weight || isMetricStale(latestByKey.weight, 'weight', now)) {
    const days = latestByKey.weight ? getDaysSince(latestByKey.weight.measuredAt, now) : null;
    directives.push({
      id: 'dir-measure-weight',
      domain: 'measurement',
      priority: 'info',
      title: 'Fresh Weigh-In Due',
      action: 'Log a morning fasted weight reading to keep rolling TDEE and mass-gain velocity accurate.',
      rationale:
        days != null
          ? `Last weight reading was ${days} days ago (recommended ≤ 7 days).`
          : 'No weight readings logged yet.',
      metricKeysUsed: ['weight'],
      confidence: 'high',
    });
  }
  if (!latestByKey.waist || isMetricStale(latestByKey.waist, 'waist', now)) {
    const days = latestByKey.waist ? getDaysSince(latestByKey.waist.measuredAt, now) : null;
    directives.push({
      id: 'dir-measure-waist',
      domain: 'measurement',
      priority: 'info',
      title: 'Waist Tape Check-In Due',
      action: 'Log a relaxed morning waist measurement at the navel to keep fat-loss/recomp rules accurate.',
      rationale:
        days != null
          ? `Last waist reading was ${days} days ago (recommended ≤ 14 days).`
          : 'No waist readings logged yet.',
      metricKeysUsed: ['waist'],
      confidence: 'high',
    });
  }

  return {
    latestByKey,
    staleKeys,
    rollingWeightLbs,
    weightVelocity,
    waistVelocity,
    estimatedBodyFatPct,
    bodyFatSource,
    leanBodyMassLbs,
    ffmi,
    ratios,
    weeklySetsByMuscle,
    directives,
  };
}

export const BIOMETRIC_TO_MUSCLES: Partial<Record<BiometricKey, MuscleGroup[]>> = {
  shoulders: ['shoulders', 'back'],
  chest: ['chest'],
  arms: ['biceps', 'triceps'],
  thighs: ['quads', 'hamstrings', 'glutes'],
  calves: ['calves'],
  neck: ['neck'],
  waist: ['core'],
};

export interface TrainingPrescription {
  directiveId: string;
  metricKey: BiometricKey;
  title: string;
  rationale: string;
  targetMuscleGroups: MuscleGroup[];
  currentWeeklySets: number;
  recommendedExercises: Exercise[];
  matchingTemplateIds: string[];
  exerciseActionLine: string;
}

/**
 * Connects lagging biometric measurements -> target MuscleGroups -> specific Exercises in the Armory -> Workout Templates.
 */
export function computeTrainingPrescriptions(
  summary: BiometricSummary,
  templates: WorkoutTemplate[],
  exercises: Exercise[]
): TrainingPrescription[] {
  const trainingDirectives = summary.directives.filter(
    (d) => d.domain === 'training' && d.targetMuscleGroups && d.targetMuscleGroups.length > 0
  );

  const leveragePriority = (tier: Exercise['leverageTier']): number => {
    if (tier === 'apex') return 3;
    if (tier === 'high') return 2;
    return 1;
  };

  const equipmentPriority = (eq: Exercise['equipment']): number => {
    if (eq === 'barbell') return 3;
    if (eq === 'dumbbell') return 2;
    if (eq === 'cable' || eq === 'bodyweight') return 1;
    return 0;
  };

  return trainingDirectives.map((dir) => {
    const groups = new Set(dir.targetMuscleGroups ?? []);
    const metricKey = dir.metricKeysUsed[0] ?? 'shoulders';

    // Rank Armory exercises: primary muscle match -> leverage tier -> equipment tie-breaker
    const matching = exercises
      .filter(
        (ex) =>
          groups.has(ex.muscleGroup) ||
          (ex.secondaryMuscles ?? []).some((m) => groups.has(m))
      )
      .sort((a, b) => {
        const aPrimary = groups.has(a.muscleGroup) ? 1 : 0;
        const bPrimary = groups.has(b.muscleGroup) ? 1 : 0;
        if (bPrimary !== aPrimary) return bPrimary - aPrimary;
        const levDiff = leveragePriority(b.leverageTier) - leveragePriority(a.leverageTier);
        if (levDiff !== 0) return levDiff;
        return equipmentPriority(b.equipment) - equipmentPriority(a.equipment);
      })
      .slice(0, 4);

    const primaryIds = new Set(
      exercises.filter((ex) => groups.has(ex.muscleGroup)).map((ex) => ex.id)
    );
    const matchingTemplateIds = templates
      .filter((tpl) => tpl.exercises.some((te) => primaryIds.has(te.exerciseId)))
      .map((tpl) => tpl.id);

    const currentWeeklySets = Number(
      (dir.targetMuscleGroups ?? [])
        .reduce((acc, g) => acc + (summary.weeklySetsByMuscle[g] ?? 0), 0)
        .toFixed(1)
    );

    const topNames = matching.slice(0, 2).map((e) => e.name);
    const exerciseActionLine =
      topNames.length > 0
        ? `Increase ${topNames.join(' & ')} volume (+3–5 sets/wk) or frequency.`
        : dir.action;

    return {
      directiveId: dir.id,
      metricKey,
      title: dir.title,
      rationale: dir.rationale,
      targetMuscleGroups: dir.targetMuscleGroups ?? [],
      currentWeeklySets,
      recommendedExercises: matching,
      matchingTemplateIds,
      exerciseActionLine,
    };
  });
}
