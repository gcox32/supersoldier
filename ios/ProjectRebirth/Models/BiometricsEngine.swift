import Foundation

struct MetricVelocity {
    let delta: Double
    let ratePerWeek: Double
    let ratePerMonth: Double
    let spanDays: Int
}

struct BiometricRatioStatus: Identifiable {
    enum Status: String {
        case optimal, below, above, missing
    }

    let id: String
    let label: String
    let formulaLabel: String
    let actual: Double?
    let targetMin: Double
    let targetMax: Double
    let targetCenter: Double
    let status: Status
    let isStale: Bool
    let metricKeys: [BiometricKey]
}

struct BiometricDirective: Identifiable {
    enum Domain: String {
        case nutrition, training, measurement
    }

    enum Priority: String {
        case high, medium, positive, info
    }

    enum Confidence: String {
        case high, medium, low
    }

    let id: String
    let domain: Domain
    let priority: Priority
    let title: String
    let action: String
    let rationale: String
    let targetMuscleGroups: [MuscleGroup]
    let suggestedGoalMode: String?
    let metricKeysUsed: [BiometricKey]
    let confidence: Confidence
}

struct BiometricSummary {
    let latestByKey: [BiometricKey: BiometricReading]
    let staleKeys: [BiometricKey]
    let rollingWeightLbs: Double?
    let weightVelocity: MetricVelocity?
    let waistVelocity: MetricVelocity?
    let estimatedBodyFatPct: Double?
    let bodyFatSource: String? // "direct" | "navy"
    let leanBodyMassLbs: Double?
    let ffmi: Double?
    let ratios: [BiometricRatioStatus]
    let weeklySetsByMuscle: [MuscleGroup: Double]
    let directives: [BiometricDirective]
}

struct TrainingPrescription: Identifiable {
    var id: String { directiveId }
    let directiveId: String
    let metricKey: BiometricKey
    let title: String
    let rationale: String
    let targetMuscleGroups: [MuscleGroup]
    let currentWeeklySets: Double
    let recommendedExercises: [Exercise]
    let matchingTemplateIds: [String]
    let exerciseActionLine: String
}

enum BiometricsEngine {
    static func backfillReadings(from logs: [BodyMetricLog]) -> [BiometricReading] {
        var result: [BiometricReading] = []
        for log in logs {
            result.append(
                BiometricReading(
                    id: "\(log.id)-weight",
                    metricKey: .weight,
                    value: log.weightLbs,
                    unit: "lb",
                    measuredAt: log.loggedAt,
                    checkinId: log.id,
                    notes: log.notes
                )
            )
            let tapes: [(BiometricKey, Double?)] = [
                (.waist, log.waistIn),
                (.shoulders, log.shouldersIn),
                (.chest, log.chestIn),
                (.arms, log.armsIn),
                (.thighs, log.thighsIn),
            ]
            for (key, val) in tapes {
                if let val {
                    result.append(
                        BiometricReading(
                            id: "\(log.id)-\(key.rawValue)",
                            metricKey: key,
                            value: val,
                            unit: "in",
                            measuredAt: log.loggedAt,
                            checkinId: log.id,
                            notes: log.notes
                        )
                    )
                }
            }
        }
        return result.sorted { $0.parsedDate < $1.parsedDate }
    }

    static func history(for key: BiometricKey, in readings: [BiometricReading]) -> [BiometricReading] {
        readings
            .filter { $0.metricKey == key }
            .sorted { $0.parsedDate < $1.parsedDate }
    }

    static func latest(for key: BiometricKey, in readings: [BiometricReading]) -> BiometricReading? {
        history(for: key, in: readings).last
    }

    static func daysSince(_ date: Date, now: Date = Date()) -> Int {
        max(0, Int(now.timeIntervalSince(date) / 86_400))
    }

    static func isStale(_ reading: BiometricReading?, key: BiometricKey, now: Date = Date()) -> Bool {
        guard let reading else { return true }
        return daysSince(reading.parsedDate, now: now) > key.staleAfterDays
    }

    static func rollingMedianWeight(readings: [BiometricReading], windowDays: Int = 7, now: Date = Date()) -> Double? {
        let hist = history(for: .weight, in: readings)
        guard !hist.isEmpty else { return nil }
        let cutoff = now.addingTimeInterval(-Double(windowDays) * 86_400)
        let recent = hist
            .filter { $0.parsedDate >= cutoff }
            .map(\.canonicalValue)
            .sorted()

        guard !recent.isEmpty else {
            return round1(hist.last!.canonicalValue)
        }
        let mid = recent.count / 2
        let median = recent.count % 2 == 1 ? recent[mid] : (recent[mid - 1] + recent[mid]) / 2.0
        return round1(median)
    }

    static func velocity(for key: BiometricKey, in readings: [BiometricReading], windowDays: Int = 30, now: Date = Date()) -> MetricVelocity? {
        let hist = history(for: key, in: readings)
        guard hist.count >= 2, let latest = hist.last else { return nil }
        let cutoff = now.addingTimeInterval(-Double(windowDays) * 86_400)
        let inWindow = hist.filter { $0.parsedDate >= cutoff }
        let baseline = inWindow.count >= 2 ? inWindow.first! : hist[hist.count - 2]

        let spanDays = latest.parsedDate.timeIntervalSince(baseline.parsedDate) / 86_400
        guard spanDays >= 1 else { return nil }

        let delta = latest.canonicalValue - baseline.canonicalValue
        return MetricVelocity(
            delta: round2(delta),
            ratePerWeek: round2((delta / spanDays) * 7.0),
            ratePerMonth: round2((delta / spanDays) * 30.0),
            spanDays: Int(spanDays.rounded())
        )
    }

    static func estimateNavyBodyFatPct(sex: String, heightIn: Double, waistIn: Double, neckIn: Double, hipsIn: Double? = nil) -> Double? {
        guard heightIn > 0, waistIn > 0, neckIn > 0 else { return nil }
        let bf: Double
        if sex == "female" {
            guard let hipsIn, hipsIn > 0 else { return nil }
            let diff = waistIn + hipsIn - neckIn
            guard diff > 0 else { return nil }
            bf = 163.205 * log10(diff) - 97.684 * log10(heightIn) - 78.387
        } else {
            let diff = waistIn - neckIn
            guard diff > 0 else { return nil }
            bf = 86.01 * log10(diff) - 70.041 * log10(heightIn) + 36.76
        }
        guard bf.isFinite else { return nil }
        return round1(min(55, max(3, bf)))
    }

    static func weeklySetsByMuscle(sessions: [WorkoutSession], exercises: [Exercise], windowDays: Int = 14, now: Date = Date()) -> [MuscleGroup: Double] {
        var counts: [MuscleGroup: Double] = [:]
        for g in MuscleGroup.allCases { counts[g] = 0 }

        let exMap = Dictionary(uniqueKeysWithValues: exercises.map { ($0.id, $0) })
        let cutoff = now.addingTimeInterval(-Double(windowDays) * 86_400)
        let weeks = max(1.0, Double(windowDays) / 7.0)

        for session in sessions where session.parsedStartDate >= cutoff {
            for set in session.sets where set.completed && !set.isWarmup {
                guard let ex = exMap[set.exerciseId] else { continue }
                if let primary = MuscleGroup(rawValue: ex.muscleGroup) {
                    counts[primary, default: 0] += 1.0
                }
                for sec in ex.secondaryMuscles ?? [] {
                    if let secondary = MuscleGroup(rawValue: sec) {
                        counts[secondary, default: 0] += 0.5
                    }
                }
            }
        }
        for g in MuscleGroup.allCases {
            counts[g] = round1((counts[g] ?? 0) / weeks)
        }
        return counts
    }

    static func computeSummary(
        readings: [BiometricReading],
        targets: BiometricTargets,
        sessions: [WorkoutSession],
        exercises: [Exercise],
        now: Date = Date()
    ) -> BiometricSummary {
        var latestByKey: [BiometricKey: BiometricReading] = [:]
        var staleKeys: [BiometricKey] = []

        for key in BiometricKey.allCases {
            if let r = latest(for: key, in: readings) {
                latestByKey[key] = r
                if isStale(r, key: key, now: now) {
                    staleKeys.append(key)
                }
            }
        }

        func val(_ key: BiometricKey) -> Double? { latestByKey[key]?.canonicalValue }

        let rollingWeight = rollingMedianWeight(readings: readings, windowDays: 7, now: now)
        let weightVel = velocity(for: .weight, in: readings, windowDays: 14, now: now)
        let waistVel = velocity(for: .waist, in: readings, windowDays: 30, now: now)

        let heightIn = val(.height)
        let waistIn = val(.waist)
        let neckIn = val(.neck)
        let hipsIn = val(.hips)
        let shouldersIn = val(.shoulders)
        let chestIn = val(.chest)
        let armsIn = val(.arms)
        let thighsIn = val(.thighs)
        let calvesIn = val(.calves)
        let wristIn = val(.wrist)

        let navyBf: Double? = {
            guard let heightIn, let waistIn, let neckIn else { return nil }
            return estimateNavyBodyFatPct(sex: targets.sex, heightIn: heightIn, waistIn: waistIn, neckIn: neckIn, hipsIn: hipsIn)
        }()

        var estimatedBf: Double? = nil
        var bfSource: String? = nil
        if let direct = latestByKey[.body_fat_pct], (navyBf == nil || !isStale(direct, key: .body_fat_pct, now: now)) {
            estimatedBf = round1(direct.canonicalValue)
            bfSource = "direct"
        } else if let navyBf {
            estimatedBf = navyBf
            bfSource = "navy"
        }

        let lbm: Double? = {
            guard let rollingWeight, let estimatedBf else { return nil }
            return round1(rollingWeight * (1.0 - estimatedBf / 100.0))
        }()

        let ffmi: Double? = {
            guard let lbm, let heightIn, lbm > 0, heightIn > 0 else { return nil }
            let leanKg = lbm * 0.45359237
            let heightM = heightIn * 0.0254
            let raw = leanKg / (heightM * heightM)
            return round1(raw + 6.1 * (1.8 - heightM))
        }()

        let vTaperCenter = targets.targetVTaperRatio > 0 ? targets.targetVTaperRatio : 1.618
        let vTaperMin = round2(vTaperCenter - 0.018) // 1.60 around 1.618
        let vTaperMax = round2(vTaperCenter + 0.022) // 1.64 around 1.618

        func makeRatio(
            id: String, label: String, formula: String,
            actual: Double?, min: Double, max: Double, center: Double,
            keys: [BiometricKey]
        ) -> BiometricRatioStatus {
            let stale = keys.contains { isStale(latestByKey[$0], key: $0, now: now) }
            guard let actual else {
                return BiometricRatioStatus(
                    id: id, label: label, formulaLabel: formula,
                    actual: nil, targetMin: min, targetMax: max, targetCenter: center,
                    status: .missing, isStale: true, metricKeys: keys
                )
            }
            let r = (actual * 1000).rounded() / 1000
            let status: BiometricRatioStatus.Status = r < min ? .below : (r > max ? .above : .optimal)
            return BiometricRatioStatus(
                id: id, label: label, formulaLabel: formula,
                actual: r, targetMin: min, targetMax: max, targetCenter: center,
                status: status, isStale: stale, metricKeys: keys
            )
        }

        let whtr = (waistIn != nil && heightIn != nil) ? waistIn! / heightIn! : nil
        let vTaper = (shouldersIn != nil && waistIn != nil) ? shouldersIn! / waistIn! : nil
        let chestWaist = (chestIn != nil && waistIn != nil) ? chestIn! / waistIn! : nil
        let armsWaist = (armsIn != nil && waistIn != nil) ? armsIn! / waistIn! : nil
        let thighsWaist = (thighsIn != nil && waistIn != nil) ? thighsIn! / waistIn! : nil
        let calvesArms = (calvesIn != nil && armsIn != nil) ? calvesIn! / armsIn! : nil
        let neckArms = (neckIn != nil && armsIn != nil) ? neckIn! / armsIn! : nil

        let ffmiMin = targets.sex == "female" ? 18.0 : 22.0
        let ffmiMax = targets.sex == "female" ? 19.5 : 23.5
        let ffmiCenter = targets.sex == "female" ? 18.8 : 22.8
        let ffmiKeys: [BiometricKey] = bfSource == "direct" ? [.weight, .height, .body_fat_pct] : [.weight, .height, .waist]

        let ratios: [BiometricRatioStatus] = [
            makeRatio(id: "whtr", label: "Waist-to-Height", formula: "waist / height", actual: whtr, min: 0.43, max: targets.maxWhtr > 0 ? targets.maxWhtr : 0.47, center: 0.45, keys: [.waist, .height]),
            makeRatio(id: "ffmi", label: "Lean Density (FFMI)", formula: "LBM / height² (norm)", actual: ffmi, min: ffmiMin, max: ffmiMax, center: ffmiCenter, keys: ffmiKeys),
            makeRatio(id: "v_taper", label: "Shoulder-to-Waist (φ)", formula: "shoulders / waist", actual: vTaper, min: vTaperMin, max: vTaperMax, center: vTaperCenter, keys: [.shoulders, .waist]),
            makeRatio(id: "chest_waist", label: "Chest-to-Waist", formula: "chest / waist", actual: chestWaist, min: 1.35, max: 1.42, center: 1.38, keys: [.chest, .waist]),
            makeRatio(id: "arms_waist", label: "Arms-to-Waist", formula: "arms / waist", actual: armsWaist, min: 0.48, max: 0.52, center: 0.50, keys: [.arms, .waist]),
            makeRatio(id: "thighs_waist", label: "Thighs-to-Waist", formula: "thighs / waist", actual: thighsWaist, min: 0.72, max: 0.78, center: 0.75, keys: [.thighs, .waist]),
            makeRatio(id: "calves_arms", label: "Calves-to-Arms", formula: "calves / arms", actual: calvesArms, min: 0.95, max: 1.00, center: 0.98, keys: [.calves, .arms]),
            makeRatio(id: "neck_arms", label: "Neck-to-Arms", formula: "neck / arms", actual: neckArms, min: 0.95, max: 1.00, center: 0.98, keys: [.neck, .arms]),
        ]

        let weeklySets = weeklySetsByMuscle(sessions: sessions, exercises: exercises, windowDays: 14, now: now)
        var directives: [BiometricDirective] = []

        func confidenceFor(_ keys: [BiometricKey]) -> BiometricDirective.Confidence {
            let staleCount = keys.filter { isStale(latestByKey[$0], key: $0, now: now) }.count
            if staleCount == 0 { return .high }
            if staleCount == keys.count { return .low }
            return .medium
        }

        // 1. Nutrition / Phase Directives
        let highBfCutoff = targets.sex == "female" ? 24.0 : 16.0
        let leanBfCutoff = targets.sex == "female" ? 21.5 : 14.5
        let maxWhtrCutoff = targets.maxWhtr > 0 ? targets.maxWhtr : 0.47
        let waistOverTarget = waistIn != nil && targets.targetWaistIn != nil && waistIn! > targets.targetWaistIn! + 1.5
        let highWhtr = whtr != nil && whtr! > maxWhtrCutoff
        let highBf = estimatedBf != nil && estimatedBf! > highBfCutoff
        let needsLeanMassDensity = ffmi != nil && ffmi! < ffmiMin
        let isLeanBase = whtr != nil && whtr! <= 0.46 && (estimatedBf == nil || estimatedBf! <= leanBfCutoff)
        let weightNotGainingEnough = (weightVel != nil && weightVel!.ratePerWeek <= 0.05) || (needsLeanMassDensity && (weightVel == nil || weightVel!.ratePerWeek < 0.25))

        if highWhtr || waistOverTarget || highBf {
            var reasons: [String] = []
            if highWhtr, let whtr { reasons.append(String(format: "WHtR %.2f (>%.2f)", whtr, maxWhtrCutoff)) }
            if waistOverTarget, let waistIn, let tw = targets.targetWaistIn {
                reasons.append(String(format: "waist %.1f\" vs %.1f\" target", waistIn, tw))
            }
            if highBf, let estimatedBf {
                reasons.append(String(format: "est. BF %.1f%% (>%.0f%%)", estimatedBf, highBfCutoff))
            }
            directives.append(BiometricDirective(
                id: "dir-nutrition-cut",
                domain: .nutrition,
                priority: .high,
                title: "Prioritize Fat Loss (Mini-Cut Phase)",
                action: "Run a -400 to -500 kcal/day deficit with protein at 1.0–1.1 g/lb and maintain heavy compound lifts until WHtR returns ≤ 0.45.",
                rationale: "Body composition signal: \(reasons.joined(separator: " · ")).",
                targetMuscleGroups: [],
                suggestedGoalMode: "cut",
                metricKeysUsed: [.waist, .height, .neck].filter { latestByKey[$0] != nil },
                confidence: confidenceFor([.waist])
            ))
        } else if let waistVel, waistVel.ratePerMonth > 0.25, let weightVel, weightVel.ratePerWeek > 0.4 {
            directives.append(BiometricDirective(
                id: "dir-nutrition-tighten",
                domain: .nutrition,
                priority: .medium,
                title: "Tighten Calorie Surplus",
                action: "Trim 150–200 kcal/day to slow fat accumulation while keeping progressive overload moving.",
                rationale: String(format: "Waist rising +%.2f\"/mo alongside +%.2f lb/wk weight gain.", waistVel.ratePerMonth, weightVel.ratePerWeek),
                targetMuscleGroups: [],
                suggestedGoalMode: "lean_bulk",
                metricKeysUsed: [.waist, .weight],
                confidence: confidenceFor([.waist, .weight])
            ))
        } else if isLeanBase && weightNotGainingEnough, let whtr {
            var signals: [String] = [String(format: "WHtR %.2f", whtr)]
            if let estimatedBf { signals.append(String(format: "BF %.1f%%", estimatedBf)) }
            if let ffmi { signals.append(String(format: "FFMI %.1f vs %.1f–%.1f", ffmi, ffmiMin, ffmiMax)) }
            let trendNote = weightVel.map { String(format: " with 14-day weight trend (%+.2f lb/wk)", $0.ratePerWeek) } ?? " — tissue accretion is the primary bottleneck"
            directives.append(BiometricDirective(
                id: "dir-nutrition-lean-bulk",
                domain: .nutrition,
                priority: .medium,
                title: "Prioritize Lean Mass (Lean Bulk)",
                action: "Run a controlled +200 to +300 kcal/day surplus (+0.3–0.5 lb/wk) with 0.95–1.0 g/lb protein to build lean density.",
                rationale: "Lean base confirmed (\(signals.joined(separator: ", ")))\(trendNote).",
                targetMuscleGroups: [],
                suggestedGoalMode: "lean_bulk",
                metricKeysUsed: [.weight, .waist, .height],
                confidence: confidenceFor([.weight, .waist])
            ))
        } else if let weightVel, weightVel.ratePerWeek >= 0.25, weightVel.ratePerWeek <= 0.65, let waistVel, abs(waistVel.ratePerMonth) <= 0.15 {
            directives.append(BiometricDirective(
                id: "dir-nutrition-optimal",
                domain: .nutrition,
                priority: .positive,
                title: "Optimal Lean Mass Gain",
                action: "Stay the course—current fueling and training stimulus are dialed in.",
                rationale: String(format: "Weight up +%.2f lb/wk while waist held steady (%+.2f\"/mo).", weightVel.ratePerWeek, waistVel.ratePerMonth),
                targetMuscleGroups: [],
                suggestedGoalMode: "lean_bulk",
                metricKeysUsed: [.weight, .waist],
                confidence: confidenceFor([.weight, .waist])
            ))
        }

        // 2. Training / Lagging Muscle Directives
        func volumeNote(_ groups: [MuscleGroup]) -> String {
            guard !sessions.isEmpty else { return "" }
            let total = groups.reduce(0.0) { $0 + (weeklySets[$1] ?? 0) }
            if total < 8 {
                return String(format: " Recent 14-day volume is only %.1f sets/wk — clear volume deficit.", total)
            }
            return String(format: " Recent 14-day volume: %.1f sets/wk.", total)
        }

        // Tier 1 (primary structural mass) always outranks Tier 2 (finishing symmetry).
        // Within each tier, gaps are weighted by visual silhouette impact (shoulders > chest > thighs > arms; neck > calves).
        let weightShoulders = 1.50
        let weightChest = 1.25
        let weightThighs = 1.10
        let weightArms = 1.00
        let weightNeck = 0.65
        let weightCalves = 0.45

        var trainingCandidates: [(tier: Int, score: Double, directive: BiometricDirective)] = []

        // Frame-anchored reference waist (height * 0.445) keeps structural inch targets honest to
        // your skeleton so a narrow waist does not under-call needed mass and waist bloat does not
        // artificially inflate upper-body targets. Falls back to actual waist when height is missing.
        let referenceWaist = heightIn.map { $0 * 0.445 } ?? waistIn

        let targetShoulders = targets.targetShouldersIn ?? referenceWaist.map { round1($0 * vTaperCenter) }
        if (vTaper != nil && vTaper! < 1.50) || (shouldersIn != nil && targetShoulders != nil && shouldersIn! < targetShoulders! - 1.0) {
            let gap = max(
                (shouldersIn != nil && targetShoulders != nil) ? (targetShoulders! - shouldersIn!) / targetShoulders! : 0,
                vTaper != nil ? (vTaperCenter - vTaper!) / vTaperCenter : 0
            )
            let vText = vTaper.map { String(format: " (V-taper %.2f vs φ %.2f–%.2f)", $0, vTaperMin, vTaperMax) } ?? ""
            trainingCandidates.append((1, gap * weightShoulders, BiometricDirective(
                id: "dir-train-shoulders",
                domain: .training,
                priority: .high,
                title: "Prioritize Shoulder & Upper-Back Width",
                action: "Add +4–6 weekly sets of lateral/rear delts and wide pulling (Lateral Raises, OHP, Pull-Ups). Place shoulder work early in sessions.",
                rationale: String(format: "Shoulders %.1f\" vs %.1f\" target%@.%@", shouldersIn ?? 0, targetShoulders ?? 0, vText, volumeNote([.shoulders, .back])),
                targetMuscleGroups: [.shoulders, .back],
                suggestedGoalMode: nil,
                metricKeysUsed: [.shoulders, .waist],
                confidence: confidenceFor([.shoulders, .waist])
            )))
        }

        let targetChest = targets.targetChestIn ?? referenceWaist.map { round1($0 * 1.38) }
        if (chestWaist != nil && chestWaist! < 1.30) || (chestIn != nil && targetChest != nil && chestIn! < targetChest! - 1.0) {
            let gap = max(
                (chestIn != nil && targetChest != nil) ? (targetChest! - chestIn!) / targetChest! : 0,
                chestWaist != nil ? (1.38 - chestWaist!) / 1.38 : 0
            )
            trainingCandidates.append((1, gap * weightChest, BiometricDirective(
                id: "dir-train-chest",
                domain: .training,
                priority: .medium,
                title: "Prioritize Chest Thickness",
                action: "Target 12–16 weekly working sets of incline & flat pressing, leading Push sessions with upper-chest work.",
                rationale: String(format: "Chest %.1f\" vs %.1f\" target.%@", chestIn ?? 0, targetChest ?? 0, volumeNote([.chest])),
                targetMuscleGroups: [.chest],
                suggestedGoalMode: nil,
                metricKeysUsed: [.chest, .waist],
                confidence: confidenceFor([.chest, .waist])
            )))
        }

        let targetArms = targets.targetArmsIn ?? wristIn.map { round1($0 * 2.5) } ?? referenceWaist.map { round1($0 * 0.5) }
        if (armsWaist != nil && armsWaist! < 0.46) || (armsIn != nil && targetArms != nil && armsIn! < targetArms! - 0.5) {
            let gap = max(
                (armsIn != nil && targetArms != nil) ? (targetArms! - armsIn!) / targetArms! : 0,
                armsWaist != nil ? (0.50 - armsWaist!) / 0.50 : 0
            )
            trainingCandidates.append((1, gap * weightArms, BiometricDirective(
                id: "dir-train-arms",
                domain: .training,
                priority: .medium,
                title: "Prioritize Direct Arm Volume",
                action: "Add +4–6 direct weekly sets for biceps & triceps (long-head overhead extensions + incline/hammer curls).",
                rationale: String(format: "Arms %.1f\" vs %.1f\" target.%@", armsIn ?? 0, targetArms ?? 0, volumeNote([.biceps, .triceps])),
                targetMuscleGroups: [.biceps, .triceps],
                suggestedGoalMode: nil,
                metricKeysUsed: [.arms, .waist],
                confidence: confidenceFor([.arms, .waist])
            )))
        }

        let targetThighs = targets.targetThighsIn ?? referenceWaist.map { round1($0 * 0.75) }
        if (thighsWaist != nil && thighsWaist! < 0.70) || (thighsIn != nil && targetThighs != nil && thighsIn! < targetThighs! - 1.0) {
            let gap = max(
                (thighsIn != nil && targetThighs != nil) ? (targetThighs! - thighsIn!) / targetThighs! : 0,
                thighsWaist != nil ? (0.75 - thighsWaist!) / 0.75 : 0
            )
            trainingCandidates.append((1, gap * weightThighs, BiometricDirective(
                id: "dir-train-legs",
                domain: .training,
                priority: .medium,
                title: "Prioritize Lower-Body Mass",
                action: "Drive progressive overload on squats & hinges with 12–16 weekly sets across quads, hamstrings, and glutes.",
                rationale: String(format: "Thighs %.1f\" vs %.1f\" target.%@", thighsIn ?? 0, targetThighs ?? 0, volumeNote([.quads, .hamstrings, .glutes])),
                targetMuscleGroups: [.quads, .hamstrings, .glutes],
                suggestedGoalMode: nil,
                metricKeysUsed: [.thighs, .waist],
                confidence: confidenceFor([.thighs, .waist])
            )))
        }

        let targetCalves = armsIn.map { round1($0 * 0.98) } ?? wristIn.map { round1($0 * 2.5) } ?? referenceWaist.map { round1($0 * 0.5) }
        if (calvesArms != nil && calvesArms! < 0.92) || (calvesIn != nil && targetCalves != nil && calvesIn! < targetCalves! - 0.5) {
            let gap = max(
                (calvesIn != nil && targetCalves != nil) ? (targetCalves! - calvesIn!) / targetCalves! : 0,
                calvesArms != nil ? (0.98 - calvesArms!) / 0.98 : 0
            )
            let calfKeys: [BiometricKey] = armsIn != nil ? [.calves, .arms] : [.calves]
            let ratioText = calvesArms.map { String(format: " (Calves/Arms %.2f vs 0.95–1.00)", $0) } ?? ""
            trainingCandidates.append((2, gap * weightCalves, BiometricDirective(
                id: "dir-train-calves",
                domain: .training,
                priority: .medium,
                title: "Prioritize Calf Development",
                action: "Add +6–8 weekly sets of standing & seated calf raises with a full stretch pause at the bottom.",
                rationale: String(format: "Calves %.1f\" vs %.1f\" target%@.%@", calvesIn ?? 0, targetCalves ?? 0, ratioText, volumeNote([.calves])),
                targetMuscleGroups: [.calves],
                suggestedGoalMode: nil,
                metricKeysUsed: calfKeys,
                confidence: confidenceFor(calfKeys)
            )))
        }

        let targetNeck = armsIn.map { round1($0 * 0.98) } ?? wristIn.map { round1($0 * 2.45) }
        if (neckArms != nil && neckArms! < 0.92) || (neckIn != nil && targetNeck != nil && neckIn! < targetNeck! - 0.5) {
            let gap = max(
                (neckIn != nil && targetNeck != nil) ? (targetNeck! - neckIn!) / targetNeck! : 0,
                neckArms != nil ? (0.98 - neckArms!) / 0.98 : 0
            )
            let neckKeys: [BiometricKey] = armsIn != nil ? [.neck, .arms] : [.neck]
            let ratioText = neckArms.map { String(format: " (Neck/Arms %.2f vs 0.95–1.00)", $0) } ?? ""
            trainingCandidates.append((2, gap * weightNeck, BiometricDirective(
                id: "dir-train-neck",
                domain: .training,
                priority: .medium,
                title: "Prioritize Neck Thickness",
                action: "Add +4–6 weekly sets of controlled neck flexion, neck extension, and heavy trap work.",
                rationale: String(format: "Neck %.1f\" vs %.1f\" target%@.%@", neckIn ?? 0, targetNeck ?? 0, ratioText, volumeNote([.neck])),
                targetMuscleGroups: [.neck],
                suggestedGoalMode: nil,
                metricKeysUsed: neckKeys,
                confidence: confidenceFor(neckKeys)
            )))
        }

        trainingCandidates
            .sorted { $0.tier != $1.tier ? $0.tier < $1.tier : $0.score > $1.score }
            .prefix(2)
            .forEach { directives.append($0.directive) }

        // 3. Measurement Hygiene Prompts
        if latestByKey[.height] == nil {
            directives.append(BiometricDirective(
                id: "dir-measure-height", domain: .measurement, priority: .info,
                title: "Log Your Height Anchor",
                action: "Record your height once to unlock Waist-to-Height Ratio, U.S. Navy Body Fat %, and FFMI.",
                rationale: "Height is missing from your biometric profile.",
                targetMuscleGroups: [], suggestedGoalMode: nil, metricKeysUsed: [.height], confidence: .high
            ))
        }
        if latestByKey[.neck] == nil && latestByKey[.waist] != nil && latestByKey[.height] != nil {
            directives.append(BiometricDirective(
                id: "dir-measure-neck", domain: .measurement, priority: .info,
                title: "Add Neck Measure for Auto BF%",
                action: "Log a quick neck circumference measurement to automatically calculate U.S. Navy Body Fat % and Lean Body Mass.",
                rationale: "Waist and height are present; neck completes the Navy BF% formula.",
                targetMuscleGroups: [], suggestedGoalMode: nil, metricKeysUsed: [.neck], confidence: .high
            ))
        }
        if isStale(latestByKey[.weight], key: .weight, now: now) {
            let days = latestByKey[.weight].map { daysSince($0.parsedDate, now: now) }
            directives.append(BiometricDirective(
                id: "dir-measure-weight", domain: .measurement, priority: .info,
                title: "Fresh Weigh-In Due",
                action: "Log a morning fasted weight reading to keep rolling TDEE and mass-gain velocity accurate.",
                rationale: days.map { "Last weight reading was \($0) days ago (recommended ≤ 7 days)." } ?? "No weight readings logged yet.",
                targetMuscleGroups: [], suggestedGoalMode: nil, metricKeysUsed: [.weight], confidence: .high
            ))
        }
        if isStale(latestByKey[.waist], key: .waist, now: now) {
            let days = latestByKey[.waist].map { daysSince($0.parsedDate, now: now) }
            directives.append(BiometricDirective(
                id: "dir-measure-waist", domain: .measurement, priority: .info,
                title: "Waist Tape Check-In Due",
                action: "Log a relaxed morning waist measurement at the navel to keep fat-loss/recomp rules accurate.",
                rationale: days.map { "Last waist reading was \($0) days ago (recommended ≤ 14 days)." } ?? "No waist readings logged yet.",
                targetMuscleGroups: [], suggestedGoalMode: nil, metricKeysUsed: [.waist], confidence: .high
            ))
        }

        return BiometricSummary(
            latestByKey: latestByKey,
            staleKeys: staleKeys,
            rollingWeightLbs: rollingWeight,
            weightVelocity: weightVel,
            waistVelocity: waistVel,
            estimatedBodyFatPct: estimatedBf,
            bodyFatSource: bfSource,
            leanBodyMassLbs: lbm,
            ffmi: ffmi,
            ratios: ratios,
            weeklySetsByMuscle: weeklySets,
            directives: directives
        )
    }

    static func trainingPrescriptions(
        summary: BiometricSummary,
        templates: [WorkoutTemplate],
        exercises: [Exercise]
    ) -> [TrainingPrescription] {
        let trainingDirs = summary.directives.filter { $0.domain == .training && !$0.targetMuscleGroups.isEmpty }

        func eqRank(_ eq: String) -> Int {
            if eq == "barbell" { return 3 }
            if eq == "dumbbell" { return 2 }
            if eq == "cable" || eq == "bodyweight" { return 1 }
            return 0
        }

        return trainingDirs.map { dir in
            let groupSet = Set(dir.targetMuscleGroups.map(\.rawValue))
            let metricKey = dir.metricKeysUsed.first ?? .shoulders

            let matching = exercises
                .filter { ex in
                    groupSet.contains(ex.muscleGroup)
                        || (ex.secondaryMuscles ?? []).contains(where: { groupSet.contains($0) })
                }
                .sorted { a, b in
                    let aPri = groupSet.contains(a.muscleGroup) ? 1 : 0
                    let bPri = groupSet.contains(b.muscleGroup) ? 1 : 0
                    if bPri != aPri { return bPri < aPri }
                    let aLev = a.resolvedLeverageTier.rank
                    let bLev = b.resolvedLeverageTier.rank
                    if aLev != bLev { return aLev > bLev }
                    return eqRank(a.equipment) > eqRank(b.equipment)
                }
                .prefix(4)

            let primaryIds = Set(exercises.filter { groupSet.contains($0.muscleGroup) }.map(\.id))
            let matchingTemplateIds = templates
                .filter { tpl in tpl.exercises.contains(where: { primaryIds.contains($0.exerciseId) }) }
                .map(\.id)

            let currentSets = round1(
                dir.targetMuscleGroups.reduce(0.0) { $0 + (summary.weeklySetsByMuscle[$1] ?? 0) }
            )

            let topNames = matching.prefix(2).map(\.name)
            let actionLine = topNames.isEmpty
                ? dir.action
                : "Increase \(topNames.joined(separator: " & ")) volume (+3–5 sets/wk) or frequency."

            return TrainingPrescription(
                directiveId: dir.id,
                metricKey: metricKey,
                title: dir.title,
                rationale: dir.rationale,
                targetMuscleGroups: dir.targetMuscleGroups,
                currentWeeklySets: currentSets,
                recommendedExercises: Array(matching),
                matchingTemplateIds: matchingTemplateIds,
                exerciseActionLine: actionLine
            )
        }
    }

    private static func round1(_ v: Double) -> Double { (v * 10).rounded() / 10 }
    private static func round2(_ v: Double) -> Double { (v * 100).rounded() / 100 }
}
