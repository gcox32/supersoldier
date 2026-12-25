import Foundation

enum RebirthRanks {
    static let all: [RankTier] = [
        RankTier(
            id: "4f-reject",
            code: "CLASS 4-F",
            title: "Brooklyn Applicant",
            subtitle: "Heart of a soldier, frame still in progress",
            minScore: 0,
            quote: "I don't like bullies; I don't care where they're from."
        ),
        RankTier(
            id: "camp-lehigh",
            code: "SSR-01",
            title: "Camp Lehigh Recruit",
            subtitle: "First out of the dirt, first to the flagpole",
            minScore: 250,
            quote: "He's still skinny."
        ),
        RankTier(
            id: "vita-candidate",
            code: "SSR-02",
            title: "Vita-Ray Candidate",
            subtitle: "Selected by Dr. Erskine for Project: Rebirth",
            minScore: 800,
            quote: "Not a perfect soldier, but a good man."
        ),
        RankTier(
            id: "subject-01",
            code: "REBIRTH-01",
            title: "Subject 01 // Post-Serum",
            subtitle: "100% Vita-Ray saturation achieved",
            minScore: 2000,
            quote: "I did it. I really did it."
        ),
        RankTier(
            id: "howling-commando",
            code: "SSR-CMD",
            title: "Howling Commando",
            subtitle: "Behind enemy lines, unstoppable conditioning",
            minScore: 4500,
            quote: "I can do this all day."
        ),
        RankTier(
            id: "first-avenger",
            code: "CAPT-USA",
            title: "The First Avenger",
            subtitle: "Peak human potential unlocked",
            minScore: 9000,
            quote: "The price of freedom is high, and it's a price I'm willing to pay."
        )
    ]

    static func estimated1RM(weightLbs: Double, reps: Int) -> Int {
        guard weightLbs > 0, reps > 0 else { return 0 }
        if reps == 1 { return Int(weightLbs.rounded()) }
        return Int((weightLbs * (1.0 + Double(reps) / 30.0)).rounded())
    }

    static func vitaRayScore(sessions: [WorkoutSession]) -> Int {
        var score = 0
        for session in sessions {
            let workingSets = session.sets.filter { $0.completed && !$0.isWarmup }
            guard !workingSets.isEmpty else { continue }
            score += 100
            for set in workingSets {
                score += 10
                if set.isPr { score += 75 }
            }
        }
        return score
    }

    struct Progress {
        let score: Int
        let currentRank: RankTier
        let nextRank: RankTier?
        let fraction: Double
        let pointsToNext: Int
    }

    static func progress(for sessions: [WorkoutSession]) -> Progress {
        let score = vitaRayScore(sessions: sessions)
        var current = all[0]
        var next: RankTier? = all.count > 1 ? all[1] : nil

        for idx in all.indices {
            if score >= all[idx].minScore {
                current = all[idx]
                next = idx + 1 < all.count ? all[idx + 1] : nil
            }
        }

        let fraction: Double
        let toNext: Int
        if let next {
            let span = max(1, next.minScore - current.minScore)
            fraction = min(1.0, max(0.0, Double(score - current.minScore) / Double(span)))
            toNext = max(0, next.minScore - score)
        } else {
            fraction = 1.0
            toNext = 0
        }

        return Progress(
            score: score,
            currentRank: current,
            nextRank: next,
            fraction: fraction,
            pointsToNext: toNext
        )
    }

    static func personalRecords(sessions: [WorkoutSession], exercises: [Exercise]) -> [PersonalRecord] {
        let names = Dictionary(uniqueKeysWithValues: exercises.map { ($0.id, $0.name) })
        var bestByExercise: [String: PersonalRecord] = [:]

        for session in sessions {
            for set in session.sets where set.completed && !set.isWarmup && set.weightLbs > 0 && set.reps > 0 {
                let e1rm = estimated1RM(weightLbs: set.weightLbs, reps: set.reps)
                if let existing = bestByExercise[set.exerciseId], existing.estimated1RM >= e1rm {
                    continue
                }
                bestByExercise[set.exerciseId] = PersonalRecord(
                    exerciseId: set.exerciseId,
                    exerciseName: names[set.exerciseId] ?? "Exercise",
                    bestWeightLbs: set.weightLbs,
                    bestReps: set.reps,
                    estimated1RM: e1rm,
                    achievedAt: set.completedAt ?? session.startedAt
                )
            }
        }
        return bestByExercise.values.sorted { $0.estimated1RM > $1.estimated1RM }
    }

    static func isNewPR(candidate: WorkoutSet, historicalSessions: [WorkoutSession]) -> Bool {
        guard !candidate.isWarmup, candidate.weightLbs > 0, candidate.reps > 0 else { return false }
        let candidateE1RM = estimated1RM(weightLbs: candidate.weightLbs, reps: candidate.reps)
        var previousBest = 0
        for session in historicalSessions {
            for s in session.sets where s.id != candidate.id && s.completed && !s.isWarmup && s.exerciseId == candidate.exerciseId {
                let e1rm = estimated1RM(weightLbs: s.weightLbs, reps: s.reps)
                if e1rm > previousBest { previousBest = e1rm }
            }
        }
        return previousBest > 0 && candidateE1RM > previousBest
    }
}
