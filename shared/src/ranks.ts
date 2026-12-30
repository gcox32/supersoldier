import { toCanonicalValue } from './biometrics';
import type {
  BiometricReading,
  BodyMetricLog,
  Exercise,
  PersonalRecord,
  RankTier,
  WorkoutSession,
  WorkoutSet,
} from './types';

export const REBIRTH_RANKS: RankTier[] = [
  { id: '4f-reject', code: 'TIER 01', title: 'Foundation', minScore: 0, badgeColor: '#7A7566' },
  { id: 'camp-lehigh', code: 'TIER 02', title: 'Contender', minScore: 250, badgeColor: '#C5A059' },
  { id: 'vita-candidate', code: 'TIER 03', title: 'Ironclad', minScore: 800, badgeColor: '#38BDF8' },
  { id: 'subject-01', code: 'TIER 04', title: 'Vanguard', minScore: 2000, badgeColor: '#67E8F9' },
  { id: 'howling-commando', code: 'TIER 05', title: 'Apex', minScore: 4500, badgeColor: '#C83232' },
  { id: 'first-avenger', code: 'TIER 06', title: 'Peak Human', minScore: 9000, badgeColor: '#E2C07A' },
];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function formatWeightNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** Returns true if the exercise uses the athlete's bodyweight as base load. */
export function isBodyweightExercise(exercise?: Pick<Exercise, 'equipment'> | null): boolean {
  return exercise?.equipment === 'bodyweight';
}

/**
 * Resolves the athlete's bodyweight (lbs) at or immediately before `timestampIso`
 * from biometric readings and legacy body metrics. Falls back to the earliest
 * known weight reading if the session predates all logged weigh-ins.
 */
export function resolveBodyweightAtDate(
  timestampIso: string,
  biometricReadings: BiometricReading[] = [],
  bodyMetrics: BodyMetricLog[] = []
): number | null {
  const targetMs = new Date(timestampIso).getTime();
  const points: Array<{ ms: number; lbs: number }> = [];

  for (const r of biometricReadings) {
    if (r.metricKey !== 'weight') continue;
    const lbs = toCanonicalValue(r);
    const ms = new Date(r.measuredAt).getTime();
    if (Number.isFinite(lbs) && lbs > 0 && Number.isFinite(ms)) {
      points.push({ ms, lbs });
    }
  }

  for (const bm of bodyMetrics) {
    const ms = new Date(bm.loggedAt).getTime();
    if (Number.isFinite(bm.weightLbs) && bm.weightLbs > 0 && Number.isFinite(ms)) {
      points.push({ ms, lbs: bm.weightLbs });
    }
  }

  if (points.length === 0) return null;
  points.sort((a, b) => a.ms - b.ms);

  if (!Number.isFinite(targetMs)) {
    return round1(points[points.length - 1].lbs);
  }

  let latestAtOrBefore: { ms: number; lbs: number } | null = null;
  for (const p of points) {
    if (p.ms <= targetMs) {
      latestAtOrBefore = p;
    } else {
      break;
    }
  }

  if (latestAtOrBefore) return round1(latestAtOrBefore.lbs);
  return round1(points[0].lbs);
}

/**
 * Returns the snapshotted bodyweight on a session if present, otherwise resolves
 * the historical bodyweight at `session.startedAt` from biometrics.
 */
export function resolveSessionBodyweightLbs(
  session: Pick<WorkoutSession, 'startedAt' | 'bodyweightLbs'>,
  biometricReadings: BiometricReading[] = [],
  bodyMetrics: BodyMetricLog[] = []
): number | null {
  if (session.bodyweightLbs != null && Number.isFinite(session.bodyweightLbs) && session.bodyweightLbs > 0) {
    return round1(session.bodyweightLbs);
  }
  return resolveBodyweightAtDate(session.startedAt, biometricReadings, bodyMetrics);
}

/**
 * Returns the effective load moved for a set in pounds.
 * For bodyweight exercises, effective load = max(0, sessionBodyweightLbs + set.weightLbs),
 * where `set.weightLbs` is added external load (0 for pure bodyweight, +25 for weighted belt,
 * or negative for assisted).
 */
export function getEffectiveSetWeightLbs(
  set: Pick<WorkoutSet, 'weightLbs'>,
  exercise?: Pick<Exercise, 'equipment'> | null,
  sessionBodyweightLbs?: number | null
): number {
  if (isBodyweightExercise(exercise)) {
    if (sessionBodyweightLbs != null && sessionBodyweightLbs > 0) {
      return Math.max(0, round1(sessionBodyweightLbs + set.weightLbs));
    }
    return Math.max(0, set.weightLbs);
  }
  return set.weightLbs;
}

/** Formats a set's load for display (e.g. "BW (180 lb)", "BW (180) + 25 lb", or "185 lb"). */
export function formatSetWeightLabel(
  weightLbs: number,
  isBodyweight: boolean,
  bodyweightLbs?: number | null
): string {
  if (!isBodyweight) {
    return `${formatWeightNumber(weightLbs)} lb`;
  }
  const hasBw = bodyweightLbs != null && bodyweightLbs > 0;
  const bwStr = hasBw ? formatWeightNumber(bodyweightLbs) : null;
  if (weightLbs === 0) {
    return bwStr ? `BW (${bwStr} lb)` : 'BW';
  }
  if (weightLbs > 0) {
    return bwStr
      ? `BW (${bwStr}) + ${formatWeightNumber(weightLbs)} lb`
      : `BW + ${formatWeightNumber(weightLbs)} lb`;
  }
  return bwStr
    ? `BW (${bwStr}) - ${formatWeightNumber(Math.abs(weightLbs))} lb`
    : `BW - ${formatWeightNumber(Math.abs(weightLbs))} lb`;
}

/** Epley formula for estimated 1-rep max */
export function calculateEstimated1RM(weightLbs: number, reps: number): number {
  if (weightLbs <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightLbs);
  return Math.round(weightLbs * (1 + reps / 30));
}

/** Calculate total session volume using effective load for bodyweight exercises. */
export function calculateSessionVolumeLbs(
  session: WorkoutSession,
  exercises: Exercise[] = [],
  biometricReadings: BiometricReading[] = [],
  bodyMetrics: BodyMetricLog[] = []
): number {
  const exerciseById = new Map(exercises.map((e) => [e.id, e]));
  const sessionBw = resolveSessionBodyweightLbs(session, biometricReadings, bodyMetrics);
  let total = 0;
  for (const set of session.sets) {
    if (!set.completed) continue;
    const effWeight = getEffectiveSetWeightLbs(set, exerciseById.get(set.exerciseId), sessionBw);
    if (effWeight > 0 && set.reps > 0) {
      total += effWeight * set.reps;
    }
  }
  return Math.round(total);
}

/** Calculate total Vita-Ray Score from completed workouts & sets */
export function calculateVitaRayScore(sessions: WorkoutSession[]): number {
  let score = 0;
  for (const session of sessions) {
    const completedSets = session.sets.filter((s) => s.completed && !s.isWarmup);
    if (completedSets.length === 0) continue;
    score += 100; // Base mission completion points
    for (const set of completedSets) {
      score += 10;
      if (set.isPr) score += 75;
    }
  }
  return score;
}

export function getRankProgress(sessions: WorkoutSession[]) {
  const score = calculateVitaRayScore(sessions);
  let currentRank = REBIRTH_RANKS[0];
  let nextRank: RankTier | null = REBIRTH_RANKS[1] ?? null;

  for (let i = 0; i < REBIRTH_RANKS.length; i++) {
    if (score >= REBIRTH_RANKS[i].minScore) {
      currentRank = REBIRTH_RANKS[i];
      nextRank = REBIRTH_RANKS[i + 1] ?? null;
    }
  }

  const progressPct = nextRank
    ? Math.min(
        100,
        Math.round(
          ((score - currentRank.minScore) / (nextRank.minScore - currentRank.minScore)) * 100
        )
      )
    : 100;

  return {
    score,
    currentRank,
    nextRank,
    progressPct,
    pointsToNext: nextRank ? Math.max(0, nextRank.minScore - score) : 0,
  };
}

export interface PersonalRecordContext {
  exercises?: Exercise[];
  biometricReadings?: BiometricReading[];
  bodyMetrics?: BodyMetricLog[];
}

export function computePersonalRecords(
  sessions: WorkoutSession[],
  exerciseNamesById: Record<string, string>,
  context?: PersonalRecordContext
): PersonalRecord[] {
  const exerciseById = new Map((context?.exercises ?? []).map((e) => [e.id, e]));
  const bestByExercise = new Map<string, PersonalRecord>();

  for (const session of sessions) {
    const sessionBw = resolveSessionBodyweightLbs(
      session,
      context?.biometricReadings,
      context?.bodyMetrics
    );
    for (const set of session.sets) {
      if (!set.completed || set.isWarmup || set.reps <= 0) continue;
      const exercise = exerciseById.get(set.exerciseId);
      const isBw = isBodyweightExercise(exercise);
      const effectiveWeight = getEffectiveSetWeightLbs(set, exercise, sessionBw);
      if (effectiveWeight <= 0) continue;
      const e1rm = calculateEstimated1RM(effectiveWeight, set.reps);
      const existing = bestByExercise.get(set.exerciseId);
      if (
        !existing ||
        e1rm > existing.estimated1RM ||
        (e1rm === existing.estimated1RM && effectiveWeight > (existing.effectiveWeightLbs ?? existing.bestWeightLbs))
      ) {
        bestByExercise.set(set.exerciseId, {
          exerciseId: set.exerciseId,
          exerciseName: exercise?.name ?? exerciseNamesById[set.exerciseId] ?? 'Unknown Exercise',
          bestWeightLbs: set.weightLbs,
          bestReps: set.reps,
          estimated1RM: e1rm,
          achievedAt: set.completedAt ?? session.startedAt,
          isBodyweight: isBw,
          bodyweightLbs: isBw ? sessionBw : null,
          effectiveWeightLbs: effectiveWeight,
        });
      }
    }
  }

  return Array.from(bestByExercise.values()).sort((a, b) => b.estimated1RM - a.estimated1RM);
}

export interface IsNewPersonalRecordOptions extends PersonalRecordContext {
  excludeSetId?: string;
  sessionBodyweightLbs?: number | null;
}

export function isNewPersonalRecord(
  candidate: Pick<WorkoutSet, 'exerciseId' | 'weightLbs' | 'reps' | 'isWarmup'>,
  historicalSessions: WorkoutSession[],
  excludeSetIdOrOptions?: string | IsNewPersonalRecordOptions
): boolean {
  const options: IsNewPersonalRecordOptions =
    typeof excludeSetIdOrOptions === 'string'
      ? { excludeSetId: excludeSetIdOrOptions }
      : (excludeSetIdOrOptions ?? {});

  if (candidate.isWarmup || candidate.reps <= 0) return false;
  const exercise = options.exercises?.find((e) => e.id === candidate.exerciseId);
  const candidateWeight = getEffectiveSetWeightLbs(candidate, exercise, options.sessionBodyweightLbs);
  if (candidateWeight <= 0) return false;

  const candidateE1RM = calculateEstimated1RM(candidateWeight, candidate.reps);
  let previousBest = 0;

  for (const session of historicalSessions) {
    const sessionBw = resolveSessionBodyweightLbs(
      session,
      options.biometricReadings,
      options.bodyMetrics
    );
    for (const s of session.sets) {
      if (s.id === options.excludeSetId) continue;
      if (!s.completed || s.isWarmup || s.exerciseId !== candidate.exerciseId) continue;
      const effWeight = getEffectiveSetWeightLbs(s, exercise, sessionBw);
      if (effWeight <= 0) continue;
      const e1rm = calculateEstimated1RM(effWeight, s.reps);
      if (e1rm > previousBest) previousBest = e1rm;
    }
  }

  return previousBest > 0 && candidateE1RM > previousBest;
}
