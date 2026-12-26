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

    private static func matchScore(phrase: String, name: String, aliases: [String] = []) -> Double {
        let p = phrase.lowercased().trimmingCharacters(in: .whitespaces)
        let n = name.lowercased()
        let al = aliases.map { $0.lowercased() }
        guard !p.isEmpty else { return 0 }
        if n == p || al.contains(p) { return 1.0 }
        if n.hasPrefix(p) || al.contains(where: { $0.hasPrefix(p) }) { return 0.9 }
        if n.contains(p) || p.contains(n) || al.contains(where: { $0.count >= 2 && p.contains($0) }) { return 0.8 }
        return 0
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
                let s = matchScore(phrase: phrase, name: meal.name)
                if s >= 0.72 && (bestMeal == nil || s > bestMeal!.1) {
                    bestMeal = (meal, s)
                }
            }

            var bestFood: (FoodItem, Double)? = nil
            for food in foods {
                let s = matchScore(phrase: phrase, name: food.name, aliases: food.aliases)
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

        return FoodCaptureResponse(
            source: "dictate", transcriptOrHint: cleaned, candidates: candidates,
            usedLlm: false, visualMatchScore: nil, photoUrl: nil
        )
    }
}
