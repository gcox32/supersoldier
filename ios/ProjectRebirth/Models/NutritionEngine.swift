import Foundation

struct ComputedNutritionTargets {
    let formulaUsed: String // "katch_mcardle" | "mifflin_st_jeor"
    let weightLbsUsed: Double
    let heightInUsed: Double
    let ageYears: Int
    let sex: String
    let bodyFatPctUsed: Double?
    let leanBodyMassLbs: Double?
    let bmr: Int
    let activityMultiplier: Double
    let tdee: Int
    let goalDeltaKcal: Int
    let trainingDayDeltaKcal: Int
    let isTrainingDay: Bool
    let targetKcal: Int
    let targetProteinG: Int
    let targetCarbsG: Int
    let targetFatG: Int
    let proteinPct: Int
    let carbsPct: Int
    let fatPct: Int
}

struct ResolvedMacros {
    let kcal: Int
    let proteinG: Double
    let carbsG: Double
    let fatG: Double
    let fiberG: Double
    let gramWeight: Double
}

struct ServingOption: Identifiable, Hashable {
    let id: String
    let label: String
    let gramWeight: Double
    let isDefault: Bool
}

struct AutocompleteCandidate: Identifiable {
    enum Kind { case food, meal }
    let kind: Kind
    let id: String
    let name: String
    let subtitle: String
    let previewKcal: Int
    let previewProteinG: Double
    let previewCarbsG: Double
    let previewFatG: Double
    let score: Double
    let food: FoodItem?
    let meal: CompositeMeal?
}

struct DailyMacroTotals {
    let kcal: Int
    let proteinG: Double
    let carbsG: Double
    let fatG: Double
    let fiberG: Double
    let entryCount: Int
}

enum NutritionAdherence: String {
    case none, on_target, under, over
}

struct AdaptiveTdeeCalibration {
    enum Status: String {
        case insufficient_data, aligned, nudge_up, nudge_down
    }
    let ready: Bool
    let loggedDaysCount: Int
    let minDaysRequired: Int
    let weightSpanDays: Int
    let avgDailyIntakeKcal: Int?
    let weightChangeLbsPerWeek: Double?
    let estimatedTdee: Int
    let observedTdee: Int?
    let suggestedDeltaKcal: Int
    let status: Status
    let explanation: String
}

enum NutritionEngine {
    static let gramsPerOz = 28.349523125

    static func calculateAgeYears(birthDate: String, now: Date = Date()) -> Int {
        let parts = birthDate.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return 30 }
        let cal = Calendar.current
        let comps = cal.dateComponents([.year, .month, .day], from: now)
        var age = (comps.year ?? 2026) - parts[0]
        if let m = comps.month, let d = comps.day {
            if m < parts[1] || (m == parts[1] && d < parts[2]) {
                age -= 1
            }
        }
        return max(14, min(100, age))
    }

    static func calculateTargets(
        profile: NutritionProfile,
        biometricSummary: BiometricSummary,
        sex: String,
        isTrainingDay: Bool = false,
        now: Date = Date()
    ) -> ComputedNutritionTargets {
        let weightLbs = biometricSummary.rollingWeightLbs ?? 175.0
        let heightIn = biometricSummary.latestByKey[.height]?.canonicalValue ?? 70.0
        let ageYears = calculateAgeYears(birthDate: profile.birthDate, now: now)
        let bfPct = biometricSummary.estimatedBodyFatPct
        let lbmLbs = biometricSummary.leanBodyMassLbs

        let weightKg = weightLbs * 0.45359237
        let heightCm = heightIn * 2.54

        let bmrRaw: Double
        let formulaUsed: String
        if let lbmLbs, lbmLbs > 60 {
            bmrRaw = 370.0 + 21.6 * (lbmLbs * 0.45359237)
            formulaUsed = "katch_mcardle"
        } else if sex == "female" {
            bmrRaw = 10.0 * weightKg + 6.25 * heightCm - 5.0 * Double(ageYears) - 161.0
            formulaUsed = "mifflin_st_jeor"
        } else {
            bmrRaw = 10.0 * weightKg + 6.25 * heightCm - 5.0 * Double(ageYears) + 5.0
            formulaUsed = "mifflin_st_jeor"
        }

        let bmr = Int(bmrRaw.rounded())
        let activityMult = ActivityLevel(rawValue: profile.activityLevel)?.multiplier ?? 1.55
        let tdee = Int((Double(bmr) * activityMult).rounded())

        let mode = NutritionGoalMode(rawValue: profile.goalMode) ?? .lean_bulk
        let rawDelta = mode == .maintain ? 0 : Int(((profile.weeklyRateLbs * 3500.0) / 7.0).rounded())
        let maxSafeDeficit = -Int(((weightLbs * 0.01 * 3500.0) / 7.0).rounded())
        let goalDelta: Int
        switch mode {
        case .cut: goalDelta = max(maxSafeDeficit, min(-150, rawDelta))
        case .maintain: goalDelta = 0
        case .lean_bulk, .bulk: goalDelta = max(100, min(700, rawDelta))
        }

        let trainingDelta = isTrainingDay ? profile.trainingDayKcalDelta : 0
        let safeFloor = max(1200, Int((Double(bmr) * 0.9).rounded()))
        let computedKcal = max(safeFloor, tdee + goalDelta + trainingDelta)
        let targetKcal = (profile.customKcalOverride ?? 0) > 0 ? profile.customKcalOverride! : computedKcal

        let proteinAnchor = (bfPct != nil && bfPct! > 24 && lbmLbs != nil) ? lbmLbs! * 1.15 : weightLbs
        let computedP = Int((proteinAnchor * max(0.6, profile.proteinGPerLb)).rounded())
        let targetP = profile.customProteinOverride ?? computedP

        let minFatFloor = Int((weightLbs * 0.25).rounded())
        let computedF = max(minFatFloor, Int((weightLbs * max(0.2, profile.fatGPerLb)).rounded()))
        let targetF = profile.customFatOverride ?? computedF

        let remainingForCarbs = targetKcal - targetP * 4 - targetF * 9
        let computedC = max(0, Int((Double(remainingForCarbs) / 4.0).rounded()))
        let targetC = profile.customCarbsOverride ?? computedC

        let totalKcal = max(1, targetP * 4 + targetC * 4 + targetF * 9)

        return ComputedNutritionTargets(
            formulaUsed: formulaUsed,
            weightLbsUsed: round1(weightLbs),
            heightInUsed: round1(heightIn),
            ageYears: ageYears,
            sex: sex,
            bodyFatPctUsed: bfPct,
            leanBodyMassLbs: lbmLbs,
            bmr: bmr,
            activityMultiplier: activityMult,
            tdee: tdee,
            goalDeltaKcal: goalDelta,
            trainingDayDeltaKcal: trainingDelta,
            isTrainingDay: isTrainingDay,
            targetKcal: targetKcal,
            targetProteinG: targetP,
            targetCarbsG: targetC,
            targetFatG: targetF,
            proteinPct: Int((Double(targetP * 4) / Double(totalKcal) * 100).rounded()),
            carbsPct: Int((Double(targetC * 4) / Double(totalKcal) * 100).rounded()),
            fatPct: Int((Double(targetF * 9) / Double(totalKcal) * 100).rounded())
        )
    }

    static func resolveTargets(
        for dateKey: String,
        snapshots: [DailyNutritionTarget],
        liveTargets: ComputedNutritionTargets,
        todayKey: String = dayKey(for: Date())
    ) -> (targets: ComputedNutritionTargets, isSnapshot: Bool) {
        if dateKey >= todayKey { return (liveTargets, false) }
        guard let snap = snapshots.first(where: { $0.targetDate == dateKey }) else {
            return (liveTargets, false)
        }
        let totalKcal = max(1, snap.targetProteinG * 4 + snap.targetCarbsG * 4 + snap.targetFatG * 9)
        let resolved = ComputedNutritionTargets(
            formulaUsed: liveTargets.formulaUsed,
            weightLbsUsed: snap.weightLbsUsed,
            heightInUsed: liveTargets.heightInUsed,
            ageYears: liveTargets.ageYears,
            sex: liveTargets.sex,
            bodyFatPctUsed: liveTargets.bodyFatPctUsed,
            leanBodyMassLbs: liveTargets.leanBodyMassLbs,
            bmr: snap.bmr,
            activityMultiplier: liveTargets.activityMultiplier,
            tdee: snap.tdee,
            goalDeltaKcal: liveTargets.goalDeltaKcal,
            trainingDayDeltaKcal: liveTargets.trainingDayDeltaKcal,
            isTrainingDay: snap.isTrainingDay,
            targetKcal: snap.targetKcal,
            targetProteinG: snap.targetProteinG,
            targetCarbsG: snap.targetCarbsG,
            targetFatG: snap.targetFatG,
            proteinPct: Int((Double(snap.targetProteinG * 4) / Double(totalKcal) * 100).rounded()),
            carbsPct: Int((Double(snap.targetCarbsG * 4) / Double(totalKcal) * 100).rounded()),
            fatPct: Int((Double(snap.targetFatG * 9) / Double(totalKcal) * 100).rounded())
        )
        return (resolved, true)
    }

    static func isTrainingDay(dateKey: String, scheduled: [ScheduledWorkout], sessions: [WorkoutSession]) -> Bool {
        if scheduled.contains(where: { $0.scheduledDate == dateKey }) { return true }
        return sessions.contains { dayKey(for: $0.parsedStartDate) == dateKey }
    }

    static func macros(for food: FoodItem, gramWeight: Double) -> ResolvedMacros {
        let f = max(0, gramWeight) / 100.0
        return ResolvedMacros(
            kcal: Int((food.kcalPer100g * f).rounded()),
            proteinG: round1(food.proteinPer100g * f),
            carbsG: round1(food.carbsPer100g * f),
            fatG: round1(food.fatPer100g * f),
            fiberG: round1((food.fiberPer100g ?? 0) * f),
            gramWeight: round1(max(0, gramWeight))
        )
    }

    static func servingOptions(for food: FoodItem) -> [ServingOption] {
        let custom = food.servings.map {
            ServingOption(id: $0.id, label: $0.label, gramWeight: $0.gramWeight, isDefault: $0.isDefault)
        }
        let hasDef = custom.contains(where: \.isDefault)
        return custom + [
            ServingOption(id: "__oz", label: "oz (28.3g)", gramWeight: gramsPerOz, isDefault: !hasDef && food.category == "protein"),
            ServingOption(id: "__g", label: "g (grams)", gramWeight: 1.0, isDefault: !hasDef && food.category != "protein"),
        ]
    }

    static func macros(for meal: CompositeMeal, foodsById: [String: FoodItem], servingsEaten: Double = 1.0) -> ResolvedMacros {
        let scale = servingsEaten / max(0.1, meal.servingsYield)
        var kcal = 0.0, p = 0.0, c = 0.0, fat = 0.0, fib = 0.0, g = 0.0
        for ing in meal.ingredients {
            guard let food = foodsById[ing.foodId] else { continue }
            let m = macros(for: food, gramWeight: ing.gramWeight * scale)
            kcal += Double(m.kcal)
            p += m.proteinG
            c += m.carbsG
            fat += m.fatG
            fib += m.fiberG
            g += m.gramWeight
        }
        return ResolvedMacros(kcal: Int(kcal.rounded()), proteinG: round1(p), carbsG: round1(c), fatG: round1(fat), fiberG: round1(fib), gramWeight: round1(g))
    }

    static func searchFoodsAndMeals(query: String, foods: [FoodItem], meals: [CompositeMeal], limit: Int = 10, now: Date = Date()) -> [AutocompleteCandidate] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let foodsById = Dictionary(uniqueKeysWithValues: foods.map { ($0.id, $0) })
        var results: [AutocompleteCandidate] = []

        func frecency(useCount: Int, lastUsedAt: String?, isFav: Bool) -> Double {
            var s = Double(min(40, useCount * 3))
            if isFav { s += 25 }
            if let lastUsedAt, let dt = ISO8601DateFormatter.flexible.date(from: lastUsedAt) ?? ISO8601DateFormatter.standard.date(from: lastUsedAt) {
                let days = max(0, now.timeIntervalSince(dt) / 86_400)
                if days <= 1 { s += 30 } else if days <= 7 { s += 18 } else if days <= 30 { s += 8 }
            }
            return s
        }

        for meal in meals {
            let nl = meal.name.lowercased()
            let bonus: Double
            if q.isEmpty { bonus = 10 }
            else if nl == q { bonus = 120 }
            else if nl.hasPrefix(q) { bonus = 90 }
            else if nl.contains(q) { bonus = 60 }
            else { continue }

            let m = macros(for: meal, foodsById: foodsById, servingsEaten: 1)
            results.append(AutocompleteCandidate(
                kind: .meal, id: "meal-\(meal.id)", name: meal.name,
                subtitle: "Saved Meal · \(meal.ingredients.count) items",
                previewKcal: m.kcal, previewProteinG: m.proteinG, previewCarbsG: m.carbsG, previewFatG: m.fatG,
                score: bonus + frecency(useCount: meal.useCount, lastUsedAt: meal.lastUsedAt, isFav: meal.isFavorite) + 8,
                food: nil, meal: meal
            ))
        }

        for food in foods {
            let nl = food.name.lowercased()
            let bl = (food.brand ?? "").lowercased()
            let al = food.aliases.map { $0.lowercased() }
            let bonus: Double
            if q.isEmpty { bonus = 5 }
            else if nl == q || al.contains(q) { bonus = 115 }
            else if nl.hasPrefix(q) || al.contains(where: { $0.hasPrefix(q) }) { bonus = 85 }
            else if nl.contains(q) || bl.contains(q) || al.contains(where: { $0.contains(q) }) { bonus = 55 }
            else { continue }

            let opts = servingOptions(for: food)
            let def = opts.first(where: \.isDefault) ?? opts[0]
            let m = macros(for: food, gramWeight: def.gramWeight)
            results.append(AutocompleteCandidate(
                kind: .food, id: "food-\(food.id)", name: food.name,
                subtitle: def.label,
                previewKcal: m.kcal, previewProteinG: m.proteinG, previewCarbsG: m.carbsG, previewFatG: m.fatG,
                score: bonus + frecency(useCount: food.useCount, lastUsedAt: food.lastUsedAt, isFav: food.isFavorite),
                food: food, meal: nil
            ))
        }

        return Array(results.sorted { $0.score > $1.score }.prefix(limit))
    }

    static func sumMacros(_ entries: [FoodLogEntry], dateKey: String? = nil) -> DailyMacroTotals {
        let filtered = dateKey.map { dk in entries.filter { $0.loggedDate == dk } } ?? entries
        var kcal = 0.0, p = 0.0, c = 0.0, f = 0.0, fib = 0.0
        for e in filtered {
            kcal += e.kcal
            p += e.proteinG
            c += e.carbsG
            f += e.fatG
            fib += e.fiberG ?? 0
        }
        return DailyMacroTotals(kcal: Int(kcal.rounded()), proteinG: round1(p), carbsG: round1(c), fatG: round1(f), fiberG: round1(fib), entryCount: filtered.count)
    }

    static func adherence(consumedKcal: Int, targetKcal: Int) -> NutritionAdherence {
        guard consumedKcal > 0, targetKcal > 0 else { return .none }
        let ratio = Double(consumedKcal) / Double(targetKcal)
        if ratio >= 0.9 && ratio <= 1.1 { return .on_target }
        return ratio < 0.9 ? .under : .over
    }

    static func adaptiveCalibration(
        foodLog: [FoodLogEntry],
        biometricReadings: [BiometricReading],
        estimatedTdee: Int,
        windowDays: Int = 14,
        now: Date = Date()
    ) -> AdaptiveTdeeCalibration {
        let minDaysRequired = 7
        let cutoffDate = Calendar.current.date(byAdding: .day, value: -(windowDays - 1), to: now) ?? now
        let cutoffKey = dayKey(for: cutoffDate)

        var dailyKcal: [String: Double] = [:]
        for entry in foodLog where entry.loggedDate >= cutoffKey {
            dailyKcal[entry.loggedDate, default: 0] += entry.kcal
        }
        let validDays = dailyKcal.values.filter { $0 >= 800 }
        let loggedDaysCount = validDays.count

        let cutoffTs = now.addingTimeInterval(-Double(windowDays) * 86_400)
        let weightHist = BiometricsEngine.history(for: .weight, in: biometricReadings).filter { $0.parsedDate >= cutoffTs }

        var weightSpanDays = 0
        var weightRatePerWeek: Double? = nil
        if weightHist.count >= 2, let first = weightHist.first, let last = weightHist.last {
            weightSpanDays = Int((last.parsedDate.timeIntervalSince(first.parsedDate) / 86_400).rounded())
            if weightSpanDays >= 7 {
                let mid = max(1, weightHist.count / 2)
                func median(_ arr: [Double]) -> Double {
                    let s = arr.sorted()
                    let m = s.count / 2
                    return s.count % 2 == 1 ? s[m] : (s[m - 1] + s[m]) / 2.0
                }
                let startW = median(weightHist[..<mid].map(\.canonicalValue))
                let endW = median(weightHist[mid...].map(\.canonicalValue))
                weightRatePerWeek = (((endW - startW) / Double(weightSpanDays)) * 7.0 * 100).rounded() / 100
            }
        }

        let avgIntake: Int? = loggedDaysCount > 0 ? Int((validDays.reduce(0, +) / Double(loggedDaysCount)).rounded()) : nil

        guard loggedDaysCount >= minDaysRequired, let rate = weightRatePerWeek, let avg = avgIntake else {
            return AdaptiveTdeeCalibration(
                ready: false,
                loggedDaysCount: loggedDaysCount,
                minDaysRequired: minDaysRequired,
                weightSpanDays: weightSpanDays,
                avgDailyIntakeKcal: avgIntake,
                weightChangeLbsPerWeek: weightRatePerWeek,
                estimatedTdee: estimatedTdee,
                observedTdee: nil,
                suggestedDeltaKcal: 0,
                status: .insufficient_data,
                explanation: "Log at least \(minDaysRequired) full nutrition days (\(loggedDaysCount)/\(minDaysRequired)) and weigh-ins spanning 7+ days (\(weightSpanDays)/7d) to unlock adaptive TDEE calibration."
            )
        }

        let dailyBalance = (rate * 3500.0) / 7.0
        let observed = Int((Double(avg) - dailyBalance).rounded())
        let rawDelta = observed - estimatedTdee
        let roundedDelta = max(-400, min(400, Int((Double(rawDelta) / 25.0).rounded()) * 25))

        if abs(roundedDelta) < 100 {
            return AdaptiveTdeeCalibration(
                ready: true, loggedDaysCount: loggedDaysCount, minDaysRequired: minDaysRequired,
                weightSpanDays: weightSpanDays, avgDailyIntakeKcal: avg, weightChangeLbsPerWeek: rate,
                estimatedTdee: estimatedTdee, observedTdee: observed, suggestedDeltaKcal: roundedDelta,
                status: .aligned,
                explanation: "Formula TDEE (\(estimatedTdee) kcal) closely matches your observed expenditure (\(observed) kcal across \(loggedDaysCount) logged days)."
            )
        }

        let dir: AdaptiveTdeeCalibration.Status = roundedDelta > 0 ? .nudge_up : .nudge_down
        let sign = roundedDelta > 0 ? "+" : ""
        return AdaptiveTdeeCalibration(
            ready: true, loggedDaysCount: loggedDaysCount, minDaysRequired: minDaysRequired,
            weightSpanDays: weightSpanDays, avgDailyIntakeKcal: avg, weightChangeLbsPerWeek: rate,
            estimatedTdee: estimatedTdee, observedTdee: observed, suggestedDeltaKcal: roundedDelta,
            status: dir,
            explanation: "Observed TDEE (\(observed) kcal) vs formula (\(estimatedTdee) kcal) from \(avg) kcal/day avg intake and \(String(format: "%+.2f", rate)) lb/wk trend. Consider \(sign)\(roundedDelta) kcal/day."
        )
    }

    private static func round1(_ v: Double) -> Double { (v * 10).rounded() / 10 }
}
