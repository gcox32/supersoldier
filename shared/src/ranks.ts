import type { PersonalRecord, RankTier, WorkoutSession, WorkoutSet } from './types';

export const REBIRTH_RANKS: RankTier[] = [
  {
    id: '4f-reject',
    code: 'CLASS 4-F',
    title: 'Brooklyn Applicant',
    subtitle: 'Heart of a soldier, frame still in progress',
    minScore: 0,
    quote: 'I don’t like bullies; I don’t care where they’re from.',
    badgeColor: '#7A7566',
  },
  {
    id: 'camp-lehigh',
    code: 'SSR-01',
    title: 'Camp Lehigh Recruit',
    subtitle: 'First out of the dirt, first to the flagpole',
    minScore: 250,
    quote: 'He’s still skinny.',
    badgeColor: '#C5A059',
  },
  {
    id: 'vita-candidate',
    code: 'SSR-02',
    title: 'Vita-Ray Candidate',
    subtitle: 'Selected by Dr. Erskine for Project: Rebirth',
    minScore: 800,
    quote: 'Not a perfect soldier, but a good man.',
    badgeColor: '#38BDF8',
  },
  {
    id: 'subject-01',
    code: 'REBIRTH-01',
    title: 'Subject 01 // Post-Serum',
    subtitle: '100% Vita-Ray saturation achieved',
    minScore: 2000,
    quote: 'I did it. I really did it.',
    badgeColor: '#67E8F9',
  },
  {
    id: 'howling-commando',
    code: 'SSR-CMD',
    title: 'Howling Commando',
    subtitle: 'Behind enemy lines, unstoppable conditioning',
    minScore: 4500,
    quote: 'I can do this all day.',
    badgeColor: '#C83232',
  },
  {
    id: 'first-avenger',
    code: 'CAPT-USA',
    title: 'The First Avenger',
    subtitle: 'Peak human potential unlocked',
    minScore: 9000,
    quote: 'The price of freedom is high, and it’s a price I’m willing to pay.',
    badgeColor: '#E2C07A',
  },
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
