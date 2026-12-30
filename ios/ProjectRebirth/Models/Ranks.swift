import Foundation

enum RebirthRanks {
    static let all: [RankTier] = [
        RankTier(id: "4f-reject", code: "TIER 01", title: "Foundation", minScore: 0),
        RankTier(id: "camp-lehigh", code: "TIER 02", title: "Contender", minScore: 250),
        RankTier(id: "vita-candidate", code: "TIER 03", title: "Ironclad", minScore: 800),
        RankTier(id: "subject-01", code: "TIER 04", title: "Vanguard", minScore: 2000),
        RankTier(id: "howling-commando", code: "TIER 05", title: "Apex", minScore: 4500),
        RankTier(id: "first-avenger", code: "TIER 06", title: "Peak Human", minScore: 9000)
    ]

    private static func round1(_ value: Double) -> Double {
        (value * 10.0).rounded() / 10.0
    }

    static func formatWeightNumber(_ value: Double) -> String {
        if value.rounded() == value {
            return String(Int(value))
        }
        return String(format: "%.1f", value)
    }

    static func isBodyweightExercise(_ exercise: Exercise?) -> Bool {
        exercise?.equipment == "bodyweight"
    }

    static func resolveBodyweightAtDate(
        _ timestampISO: String,
        biometricReadings: [BiometricReading] = [],
        bodyMetrics: [BodyMetricLog] = []
    ) -> Double? {
        let targetDate = ISO8601DateFormatter.flexible.date(from: timestampISO)
            ?? ISO8601DateFormatter.standard.date(from: timestampISO)

        var points: [(date: Date, lbs: Double)] = []
        for r in biometricReadings where r.metricKey == .weight {
            let lbs = r.canonicalValue
            if lbs.isFinite && lbs > 0 {
                points.append((r.parsedDate, lbs))
            }
        }
        for bm in bodyMetrics where bm.weightLbs.isFinite && bm.weightLbs > 0 {
            points.append((bm.parsedDate, bm.weightLbs))
        }
        guard !points.isEmpty else { return nil }
        points.sort { $0.date < $1.date }

        guard let targetDate else {
            return round1(points.last!.lbs)
        }

        var latestAtOrBefore: (date: Date, lbs: Double)? = nil
        for p in points {
            if p.date <= targetDate {
                latestAtOrBefore = p
            } else {
                break
            }
        }
        if let match = latestAtOrBefore {
            return round1(match.lbs)
        }
        return round1(points[0].lbs)
    }

    static func resolveSessionBodyweightLbs(
        _ session: WorkoutSession,
        biometricReadings: [BiometricReading] = [],
        bodyMetrics: [BodyMetricLog] = []
    ) -> Double? {
        if let bw = session.bodyweightLbs, bw.isFinite, bw > 0 {
            return round1(bw)
        }
        return resolveBodyweightAtDate(
            session.startedAt,
            biometricReadings: biometricReadings,
            bodyMetrics: bodyMetrics
        )
    }

    static func effectiveWeightLbs(
        weightLbs: Double,
        exercise: Exercise?,
        sessionBodyweightLbs: Double?
    ) -> Double {
        if isBodyweightExercise(exercise) {
            if let bw = sessionBodyweightLbs, bw > 0 {
                return max(0, round1(bw + weightLbs))
            }
            return max(0, weightLbs)
        }
        return weightLbs
    }

    static func formatWeightLabel(
        weightLbs: Double,
        isBodyweight: Bool,
        bodyweightLbs: Double?
    ) -> String {
        if !isBodyweight {
            return "\(formatWeightNumber(weightLbs)) lb"
        }
        let bwStr = (bodyweightLbs != nil && (bodyweightLbs ?? 0) > 0)
            ? formatWeightNumber(bodyweightLbs!)
            : nil
        if weightLbs == 0 {
            return bwStr != nil ? "BW (\(bwStr!) lb)" : "BW"
        }
        if weightLbs > 0 {
            return bwStr != nil
                ? "BW (\(bwStr!)) + \(formatWeightNumber(weightLbs)) lb"
                : "BW + \(formatWeightNumber(weightLbs)) lb"
        }
        let absStr = formatWeightNumber(abs(weightLbs))
        return bwStr != nil ? "BW (\(bwStr!)) - \(absStr) lb" : "BW - \(absStr) lb"
    }

    static func estimated1RM(weightLbs: Double, reps: Int) -> Int {
        guard weightLbs > 0, reps > 0 else { return 0 }
        if reps == 1 { return Int(weightLbs.rounded()) }
        return Int((weightLbs * (1.0 + Double(reps) / 30.0)).rounded())
    }

    static func sessionVolumeLbs(
        _ session: WorkoutSession,
        exercises: [Exercise],
        biometricReadings: [BiometricReading] = [],
        bodyMetrics: [BodyMetricLog] = []
    ) -> Int {
        let exById = Dictionary(uniqueKeysWithValues: exercises.map { ($0.id, $0) })
        let sessionBw = resolveSessionBodyweightLbs(
            session,
            biometricReadings: biometricReadings,
            bodyMetrics: bodyMetrics
        )
        let total = session.sets
            .filter(\.completed)
            .reduce(0.0) { sum, set in
                let eff = effectiveWeightLbs(
                    weightLbs: set.weightLbs,
                    exercise: exById[set.exerciseId],
                    sessionBodyweightLbs: sessionBw
                )
                guard eff > 0, set.reps > 0 else { return sum }
                return sum + eff * Double(set.reps)
            }
        return Int(total.rounded())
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

    static func personalRecords(
        sessions: [WorkoutSession],
        exercises: [Exercise],
        biometricReadings: [BiometricReading] = [],
        bodyMetrics: [BodyMetricLog] = []
    ) -> [PersonalRecord] {
        let exById = Dictionary(uniqueKeysWithValues: exercises.map { ($0.id, $0) })
        var bestByExercise: [String: PersonalRecord] = [:]

        for session in sessions {
            let sessionBw = resolveSessionBodyweightLbs(
                session,
                biometricReadings: biometricReadings,
                bodyMetrics: bodyMetrics
            )
            for set in session.sets where set.completed && !set.isWarmup && set.reps > 0 {
                let ex = exById[set.exerciseId]
                let isBw = isBodyweightExercise(ex)
                let effWeight = effectiveWeightLbs(
                    weightLbs: set.weightLbs,
                    exercise: ex,
                    sessionBodyweightLbs: sessionBw
                )
                guard effWeight > 0 else { continue }
                let e1rm = estimated1RM(weightLbs: effWeight, reps: set.reps)
                if let existing = bestByExercise[set.exerciseId] {
                    if existing.estimated1RM > e1rm { continue }
                    if existing.estimated1RM == e1rm && (existing.effectiveWeightLbs ?? existing.bestWeightLbs) >= effWeight {
                        continue
                    }
                }
                bestByExercise[set.exerciseId] = PersonalRecord(
                    exerciseId: set.exerciseId,
                    exerciseName: ex?.name ?? "Exercise",
                    bestWeightLbs: set.weightLbs,
                    bestReps: set.reps,
                    estimated1RM: e1rm,
                    achievedAt: set.completedAt ?? session.startedAt,
                    isBodyweight: isBw,
                    bodyweightLbs: isBw ? sessionBw : nil,
                    effectiveWeightLbs: effWeight
                )
            }
        }
        return bestByExercise.values.sorted { $0.estimated1RM > $1.estimated1RM }
    }

    static func isNewPR(
        candidate: WorkoutSet,
        historicalSessions: [WorkoutSession],
        exercise: Exercise? = nil,
        sessionBodyweightLbs: Double? = nil,
        biometricReadings: [BiometricReading] = [],
        bodyMetrics: [BodyMetricLog] = []
    ) -> Bool {
        guard !candidate.isWarmup, candidate.reps > 0 else { return false }
        let candidateWeight = effectiveWeightLbs(
            weightLbs: candidate.weightLbs,
            exercise: exercise,
            sessionBodyweightLbs: sessionBodyweightLbs
        )
        guard candidateWeight > 0 else { return false }
        let candidateE1RM = estimated1RM(weightLbs: candidateWeight, reps: candidate.reps)
        var previousBest = 0
        for session in historicalSessions {
            let sessionBw = resolveSessionBodyweightLbs(
                session,
                biometricReadings: biometricReadings,
                bodyMetrics: bodyMetrics
            )
            for s in session.sets where s.id != candidate.id && s.completed && !s.isWarmup && s.exerciseId == candidate.exerciseId {
                let effWeight = effectiveWeightLbs(
                    weightLbs: s.weightLbs,
                    exercise: exercise,
                    sessionBodyweightLbs: sessionBw
                )
                guard effWeight > 0 else { continue }
                let e1rm = estimated1RM(weightLbs: effWeight, reps: s.reps)
                if e1rm > previousBest { previousBest = e1rm }
            }
        }
        return previousBest > 0 && candidateE1RM > previousBest
    }
}
