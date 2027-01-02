import Foundation

struct ResolvedFoodCandidate: Identifiable, Codable, Hashable {
    var id: String
    var rawPhrase: String
    var matchType: String // "db_food" | "db_meal" | "visual_match" | "llm_estimate" | "unmatched"
    var confidence: Double
    var foodId: String?
    var mealId: String?
    var displayName: String
    var quantity: Double
    var unitLabel: String
    var gramWeight: Double
    var kcal: Double
    var proteinG: Double
    var carbsG: Double
    var fatG: Double
    var fiberG: Double
    var saveToLibrary: Bool
    var photoUrl: String?
}

struct FoodCaptureResponse: Codable {
    var source: String
    var transcriptOrHint: String
    var candidates: [ResolvedFoodCandidate]
    var usedLlm: Bool
    var suggestedMealName: String? = nil
    var visualMatchScore: Double?
    var photoUrl: String?
    var embedding: [Double]?
}

enum FoodCaptureEngine {
    private static let numberWords: [String: Double] = [
        "a": 1, "an": 1, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6,
        "seven": 7, "eight": 8, "nine": 9, "ten": 10, "half": 0.5, "quarter": 0.25,
    ]

    private static let unitWords: Set<String> = [
        "oz", "ounce", "ounces", "g", "gram", "grams", "lb", "lbs",
        "scoop", "scoops", "cup", "cups", "tbsp", "tablespoon", "tablespoons",
        "tsp", "slice", "slices", "can", "fillet", "medium", "large", "serving", "servings", "egg", "eggs",
    ]

    private static func parseQtyAndUnit(_ raw: String) -> (qty: Double, unitHint: String?, phrase: String) {
        let stripped = raw
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: #"^(i had|i ate|ate|had|my|some|about)\s+"#, with: "", options: [.regularExpression, .caseInsensitive])
        let tokens = stripped.split(whereSeparator: \.isWhitespace).map(String.init)
        guard !tokens.isEmpty else { return (1, nil, "") }

        var qty = 1.0
        var idx = 0
        let first = tokens[0].lowercased()
        if let num = Double(first) {
            qty = num
            idx = 1
        } else if first.contains("/"), let n = Double(first.split(separator: "/").first ?? ""), let d = Double(first.split(separator: "/").last ?? ""), d > 0 {
            qty = n / d
            idx = 1
        } else if let w = numberWords[first] {
            qty = w
            idx = 1
        }

        var unitHint: String? = nil
        if idx < tokens.count && unitWords.contains(tokens[idx].lowercased()) {
            let u = tokens[idx].lowercased()
            if (u == "egg" || u == "eggs") && idx == tokens.count - 1 {
                unitHint = "egg"
            } else {
                unitHint = u
                idx += 1
                if idx < tokens.count && tokens[idx].lowercased() == "of" {
                    idx += 1
                }
            }
        }

        let phrase = tokens[idx...].joined(separator: " ").trimmingCharacters(in: .whitespaces)
        return (qty, unitHint, phrase.isEmpty ? stripped : phrase)
    }

    private static func resolveGrams(food: FoodItem, qty: Double, unitHint: String?) -> (Double, String) {
        if let u = unitHint {
            if u == "g" || u == "gram" || u == "grams" { return (qty, "g") }
            if u == "oz" || u == "ounce" || u == "ounces" { return (qty * NutritionEngine.gramsPerOz, "oz") }
            if u == "lb" || u == "lbs" { return (qty * 453.59237, "lb") }
            let singular = u.hasSuffix("s") ? String(u.dropLast()) : u
            if let matched = food.servings.first(where: { $0.label.lowercased().contains(singular) }) {
                return (qty * matched.gramWeight, matched.label)
            }
        }
        if let def = food.servings.first(where: \.isDefault) ?? food.servings.first {
            return (qty * def.gramWeight, def.label)
        }
        return (qty * 100, "100g")
    }

    private static let matchStopwords: Set<String> = ["of", "the", "a", "an", "in", "from", "my", "some", "with", "and"]

    private static func normalizeMatchText(_ text: String) -> String {
        text.lowercased()
            .replacingOccurrences(of: #"[^a-z0-9/]+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private static func stripParentheticals(_ text: String) -> String {
        text.replacingOccurrences(of: #"\s*\([^)]*\)\s*"#, with: " ", options: .regularExpression)
            .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private static func singularizeToken(_ token: String) -> String {
        if token.count > 3 && token.hasSuffix("s") && !token.hasSuffix("ss") {
            return String(token.dropLast())
        }
        return token
    }

    private static func tokenizeForMatch(_ text: String) -> [String] {
        let norm = normalizeMatchText(text)
        guard !norm.isEmpty else { return [] }
        var seen: Set<String> = []
        var result: [String] = []
        for raw in norm.split(whereSeparator: \.isWhitespace).map(String.init) {
            guard raw.count >= 2, !matchStopwords.contains(raw) else { continue }
            let tok = singularizeToken(raw)
            if !seen.contains(tok) {
                seen.insert(tok)
                result.append(tok)
            }
        }
        return result
    }

    private static func scoreSingleTarget(
        phraseNorm: String,
        phraseTokens: [String],
        targetRaw: String,
        isMeal: Bool
    ) -> Double {
        let targetNorm = normalizeMatchText(targetRaw)
        guard !phraseNorm.isEmpty, !targetNorm.isEmpty else { return 0 }
        if phraseNorm == targetNorm { return 1.0 }

        let targetTokens = tokenizeForMatch(targetRaw)
        guard !phraseTokens.isEmpty, !targetTokens.isEmpty else { return 0 }

        let targetSet = Set(targetTokens)
        let hits = phraseTokens.filter { targetSet.contains($0) }.count
        guard hits > 0 else { return 0 }

        let precision = Double(hits) / Double(phraseTokens.count)
        let recall = Double(hits) / Double(targetTokens.count)
        let f1 = (2.0 * precision * recall) / (precision + recall)

        if precision == 1.0 && recall == 1.0 { return 0.96 }

        if isMeal {
            return (precision >= 0.75 && recall >= 0.6 && f1 >= 0.75) ? f1 * 0.9 : 0
        }
        return (precision >= 0.66 && f1 >= 0.72) ? f1 * 0.9 : 0
    }

    private static func matchScore(phrase: String, name: String, aliases: [String] = [], isMeal: Bool = false) -> Double {
        let phraseNorm = normalizeMatchText(phrase)
        let phraseTokens = tokenizeForMatch(phrase)
        guard !phraseNorm.isEmpty, !phraseTokens.isEmpty else { return 0 }

        let baseName = stripParentheticals(name)
        var targets: [String] = [name]
        if !baseName.isEmpty && baseName != name {
            targets.append(baseName)
        }
        targets.append(contentsOf: aliases)

        var best = 0.0
        for target in targets {
            let s = scoreSingleTarget(phraseNorm: phraseNorm, phraseTokens: phraseTokens, targetRaw: target, isMeal: isMeal)
            if s > best { best = s }
        }
        return best
    }

    static func parseAndMatchLocally(transcript: String, foods: [FoodItem], meals: [CompositeMeal]) -> FoodCaptureResponse {
        let cleaned = transcript.trimmingCharacters(in: .whitespacesAndNewlines)
        let foodsById = Dictionary(uniqueKeysWithValues: foods.map { ($0.id, $0) })
        let normalized = cleaned
            .replacingOccurrences(of: #"\s+(and|with)\s+"#, with: ",", options: [.regularExpression, .caseInsensitive])
            .replacingOccurrences(of: ";", with: ",")
            .replacingOccurrences(of: "+", with: ",")
            .replacingOccurrences(of: "\n", with: ",")
        let clauses = normalized.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }

        var candidates: [ResolvedFoodCandidate] = []
        let ts = Int(Date().timeIntervalSince1970)

        for (idx, clause) in clauses.enumerated() {
            let (qty, unitHint, phrase) = parseQtyAndUnit(clause)

            var bestMeal: (CompositeMeal, Double)? = nil
            for meal in meals {
                let s = matchScore(phrase: phrase, name: meal.name, isMeal: true)
                if s >= 0.72 && (bestMeal == nil || s > bestMeal!.1) {
                    bestMeal = (meal, s)
                }
            }

            var bestFood: (FoodItem, Double)? = nil
            for food in foods {
                let s = matchScore(phrase: phrase, name: food.name, aliases: food.aliases, isMeal: false)
                if s >= 0.65 && (bestFood == nil || s > bestFood!.1) {
                    bestFood = (food, s)
                }
            }

            if let bm = bestMeal, (bestFood == nil || bm.1 >= bestFood!.1) {
                let m = NutritionEngine.macros(for: bm.0, foodsById: foodsById, servingsEaten: qty)
                candidates.append(ResolvedFoodCandidate(
                    id: "cand-meal-\(ts)-\(idx)", rawPhrase: clause, matchType: "db_meal",
                    confidence: bm.1, foodId: nil, mealId: bm.0.id, displayName: bm.0.name,
                    quantity: qty, unitLabel: qty == 1 ? "serving" : "servings",
                    gramWeight: m.gramWeight, kcal: Double(m.kcal), proteinG: m.proteinG,
                    carbsG: m.carbsG, fatG: m.fatG, fiberG: m.fiberG, saveToLibrary: false, photoUrl: nil
                ))
            } else if let bf = bestFood {
                let (grams, unitLabel) = resolveGrams(food: bf.0, qty: qty, unitHint: unitHint)
                let m = NutritionEngine.macros(for: bf.0, gramWeight: grams)
                candidates.append(ResolvedFoodCandidate(
                    id: "cand-food-\(ts)-\(idx)", rawPhrase: clause, matchType: "db_food",
                    confidence: bf.1, foodId: bf.0.id, mealId: nil, displayName: bf.0.name,
                    quantity: qty, unitLabel: unitLabel, gramWeight: m.gramWeight,
                    kcal: Double(m.kcal), proteinG: m.proteinG, carbsG: m.carbsG,
                    fatG: m.fatG, fiberG: m.fiberG, saveToLibrary: false, photoUrl: nil
                ))
            } else {
                candidates.append(ResolvedFoodCandidate(
                    id: "cand-unmatched-\(ts)-\(idx)", rawPhrase: clause, matchType: "unmatched",
                    confidence: 0, foodId: nil, mealId: nil, displayName: phrase,
                    quantity: qty, unitLabel: unitHint ?? "serving", gramWeight: 100,
                    kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, saveToLibrary: true, photoUrl: nil
                ))
            }
        }

        let suggestedName: String? = candidates.count >= 2
            ? suggestMealName(candidates: candidates, slot: nil)
            : nil

        return FoodCaptureResponse(
            source: "dictate", transcriptOrHint: cleaned, candidates: candidates,
            usedLlm: false, suggestedMealName: suggestedName, visualMatchScore: nil, photoUrl: nil
        )
    }

    static func suggestMealName(candidates: [ResolvedFoodCandidate], slot: MealSlot?) -> String {
        var unique: [String] = []
        var seen: Set<String> = []
        for cand in candidates {
            let raw = cand.displayName.isEmpty ? cand.rawPhrase : cand.displayName
            let cleaned = raw
                .replacingOccurrences(of: #"\s*\([^)]*\)\s*"#, with: " ", options: .regularExpression)
                .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
                .trimmingCharacters(in: .whitespacesAndNewlines)
            if !cleaned.isEmpty && !seen.contains(cleaned) {
                seen.insert(cleaned)
                unique.append(cleaned)
            }
        }
        switch unique.count {
        case 0:
            return slot.map { "\($0.label) Meal" } ?? "Dictated Meal"
        case 1:
            return unique[0]
        case 2:
            return "\(unique[0]) & \(unique[1])"
        case 3:
            return "\(unique[0]), \(unique[1]) & \(unique[2])"
        default:
            return "\(unique[0]), \(unique[1]) + \(unique.count - 2) more"
        }
    }

    static func buildCapturedFood(candidate: ResolvedFoodCandidate, foodId: String, iso: String) -> FoodItem {
        let grams = max(1, candidate.gramWeight)
        let scale = 100.0 / grams
        return FoodItem(
            id: foodId,
            name: candidate.displayName.isEmpty ? "Captured Food" : candidate.displayName,
            aliases: [], brand: nil, category: "other", prepState: "prepared",
            barcode: nil, photoUrl: candidate.photoUrl,
            source: candidate.matchType == "llm_estimate" ? "llm" : "user",
            externalId: nil,
            kcalPer100g: (candidate.kcal * scale).rounded(),
            proteinPer100g: ((candidate.proteinG * scale) * 10).rounded() / 10,
            carbsPer100g: ((candidate.carbsG * scale) * 10).rounded() / 10,
            fatPer100g: ((candidate.fatG * scale) * 10).rounded() / 10,
            fiberPer100g: ((candidate.fiberG * scale) * 10).rounded() / 10,
            isFavorite: false, useCount: 1, lastUsedAt: iso,
            servings: [
                FoodServing(
                    id: "\(foodId)-srv-1",
                    foodId: foodId,
                    label: candidate.unitLabel.isEmpty ? "1 serving" : candidate.unitLabel,
                    gramWeight: grams,
                    isDefault: true
                ),
            ],
            createdAt: iso, updatedAt: iso
        )
    }

    static func buildMealBundle(
        candidates: [ResolvedFoodCandidate],
        mealName: String,
        dateKey: String,
        slot: MealSlot,
        existingMeals: [CompositeMeal],
        transcriptOrHint: String
    ) -> (newFoods: [FoodItem], meal: CompositeMeal, logEntry: FoodLogEntry) {
        let ts = Int(Date().timeIntervalSince1970)
        let iso = nowISO()
        let mealId = "meal-cap-\(ts)"
        let trimmedName = mealName.trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanName = trimmedName.isEmpty ? suggestMealName(candidates: candidates, slot: slot) : trimmedName
        let trimmedNote = transcriptOrHint.trimmingCharacters(in: .whitespacesAndNewlines)
        let noteText: String? = trimmedNote.isEmpty ? nil : "Captured: \(trimmedNote)"

        var newFoods: [FoodItem] = []
        var ingredients: [MealIngredient] = []

        for (idx, cand) in candidates.enumerated() {
            let qty = cand.quantity > 0 ? cand.quantity : 1
            let grams = max(1, cand.gramWeight > 0 ? cand.gramWeight : 100)

            if let foodId = cand.foodId {
                ingredients.append(MealIngredient(
                    id: "\(mealId)-ing-\(ingredients.count + 1)",
                    mealId: mealId,
                    foodId: foodId,
                    servingId: nil,
                    quantity: qty,
                    gramWeight: grams
                ))
            } else if let existingMealId = cand.mealId,
                      let existingMeal = existingMeals.first(where: { $0.id == existingMealId }),
                      !existingMeal.ingredients.isEmpty {
                let scale = qty / max(0.1, existingMeal.servingsYield)
                for ing in existingMeal.ingredients {
                    ingredients.append(MealIngredient(
                        id: "\(mealId)-ing-\(ingredients.count + 1)",
                        mealId: mealId,
                        foodId: ing.foodId,
                        servingId: ing.servingId,
                        quantity: ((ing.quantity * scale) * 100).rounded() / 100,
                        gramWeight: max(1, ((ing.gramWeight * scale) * 10).rounded() / 10)
                    ))
                }
            } else {
                let newFoodId = "food-captured-\(ts)-\(idx)"
                newFoods.append(buildCapturedFood(candidate: cand, foodId: newFoodId, iso: iso))
                ingredients.append(MealIngredient(
                    id: "\(mealId)-ing-\(ingredients.count + 1)",
                    mealId: mealId,
                    foodId: newFoodId,
                    servingId: nil,
                    quantity: qty,
                    gramWeight: grams
                ))
            }
        }

        let totalKcal = candidates.reduce(0.0) { $0 + $1.kcal }.rounded()
        let totalP = (candidates.reduce(0.0) { $0 + $1.proteinG } * 10).rounded() / 10
        let totalC = (candidates.reduce(0.0) { $0 + $1.carbsG } * 10).rounded() / 10
        let totalF = (candidates.reduce(0.0) { $0 + $1.fatG } * 10).rounded() / 10
        let totalFib = (candidates.reduce(0.0) { $0 + $1.fiberG } * 10).rounded() / 10
        let totalGrams = candidates.reduce(0.0) { $0 + $1.gramWeight }.rounded()
        let isEstimated = candidates.contains { $0.matchType == "llm_estimate" || $0.matchType == "unmatched" }

        let meal = CompositeMeal(
            id: mealId,
            name: cleanName,
            notes: noteText,
            servingsYield: 1,
            isFavorite: false,
            useCount: 0,
            lastUsedAt: nil,
            ingredients: ingredients,
            createdAt: iso,
            updatedAt: iso
        )

        let logEntry = FoodLogEntry(
            id: "fl-cap-meal-\(ts)",
            loggedDate: dateKey,
            loggedAt: iso,
            mealSlot: slot.rawValue,
            foodId: nil,
            mealId: meal.id,
            displayName: meal.name,
            quantity: 1,
            unitLabel: "serving",
            gramWeight: totalGrams > 0 ? totalGrams : nil,
            kcal: totalKcal,
            proteinG: totalP,
            carbsG: totalC,
            fatG: totalF,
            fiberG: totalFib,
            isEstimated: isEstimated,
            notes: noteText
        )

        return (newFoods, meal, logEntry)
    }
}
