import type { PersonalRecord, RankTier, WorkoutSession, WorkoutSet } from './types';

export const REBIRTH_RANKS: RankTier[] = [
  { id: '4f-reject', code: 'TIER 01', title: 'Foundation', minScore: 0, badgeColor: '#7A7566' },
  { id: 'camp-lehigh', code: 'TIER 02', title: 'Contender', minScore: 250, badgeColor: '#C5A059' },
  { id: 'vita-candidate', code: 'TIER 03', title: 'Ironclad', minScore: 800, badgeColor: '#38BDF8' },
  { id: 'subject-01', code: 'TIER 04', title: 'Vanguard', minScore: 2000, badgeColor: '#67E8F9' },
  { id: 'howling-commando', code: 'TIER 05', title: 'Apex', minScore: 4500, badgeColor: '#C83232' },
  { id: 'first-avenger', code: 'TIER 06', title: 'Peak Human', minScore: 9000, badgeColor: '#E2C07A' },
];

/** Epley formula for estimated 1-rep max */
export function calculateEstimated1RM(weightLbs: number, reps: number): number {
  if (weightLbs <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightLbs);
  return Math.round(weightLbs * (1 + reps / 30));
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

export function computePersonalRecords(
  sessions: WorkoutSession[],
  exerciseNamesById: Record<string, string>
): PersonalRecord[] {
  const bestByExercise = new Map<string, PersonalRecord>();

  for (const session of sessions) {
    for (const set of session.sets) {
      if (!set.completed || set.isWarmup || set.weightLbs <= 0 || set.reps <= 0) continue;
      const e1rm = calculateEstimated1RM(set.weightLbs, set.reps);
      const existing = bestByExercise.get(set.exerciseId);
      if (!existing || e1rm > existing.estimated1RM) {
        bestByExercise.set(set.exerciseId, {
          exerciseId: set.exerciseId,
          exerciseName: exerciseNamesById[set.exerciseId] ?? 'Unknown Exercise',
          bestWeightLbs: set.weightLbs,
          bestReps: set.reps,
          estimated1RM: e1rm,
          achievedAt: set.completedAt ?? session.startedAt,
        });
      }
    }
  }

  return Array.from(bestByExercise.values()).sort((a, b) => b.estimated1RM - a.estimated1RM);
}

export function isNewPersonalRecord(
  candidate: Pick<WorkoutSet, 'exerciseId' | 'weightLbs' | 'reps' | 'isWarmup'>,
  historicalSessions: WorkoutSession[],
  excludeSetId?: string
): boolean {
  if (candidate.isWarmup || candidate.weightLbs <= 0 || candidate.reps <= 0) return false;
  const candidateE1RM = calculateEstimated1RM(candidate.weightLbs, candidate.reps);
  let previousBest = 0;

  for (const session of historicalSessions) {
    for (const s of session.sets) {
      if (s.id === excludeSetId) continue;
      if (!s.completed || s.isWarmup || s.exerciseId !== candidate.exerciseId) continue;
      const e1rm = calculateEstimated1RM(s.weightLbs, s.reps);
      if (e1rm > previousBest) previousBest = e1rm;
    }
  }

  return previousBest > 0 && candidateE1RM > previousBest;
}
