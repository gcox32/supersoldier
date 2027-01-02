import Foundation

enum NutritionGoalMode: String, Codable, CaseIterable, Identifiable {
    case cut, maintain, lean_bulk, bulk
    var id: String { rawValue }

    var label: String {
        switch self {
        case .cut: return "Cut (Fat Loss)"
        case .maintain: return "Maintain / Recomp"
        case .lean_bulk: return "Lean Bulk"
        case .bulk: return "Aggressive Bulk"
        }
    }

    var defaultWeeklyRateLbs: Double {
        switch self {
        case .cut: return -0.75
        case .maintain: return 0
        case .lean_bulk: return 0.5
        case .bulk: return 0.9
        }
    }

    var defaultProteinGPerLb: Double {
        switch self {
        case .cut: return 1.05
        case .maintain: return 1.0
        case .lean_bulk: return 0.95
        case .bulk: return 0.9
        }
    }
}

enum ActivityLevel: String, Codable, CaseIterable, Identifiable {
    case sedentary, light, moderate, very_active
    var id: String { rawValue }

    var label: String {
        switch self {
        case .sedentary: return "Sedentary (×1.2)"
        case .light: return "Lightly Active (×1.375)"
        case .moderate: return "Moderately Active (×1.55)"
        case .very_active: return "Very Active (×1.725)"
        }
    }

    var multiplier: Double {
        switch self {
        case .sedentary: return 1.2
        case .light: return 1.375
        case .moderate: return 1.55
        case .very_active: return 1.725
        }
    }
}

enum MacroPreset: String, Codable, CaseIterable, Identifiable {
    case balanced, high_carb, lower_carb, custom
    var id: String { rawValue }

    var label: String {
        switch self {
        case .balanced: return "Balanced Strength"
        case .high_carb: return "High-Carb Training"
        case .lower_carb: return "Lower-Carb"
        case .custom: return "Custom"
        }
    }

    var proteinGPerLb: Double {
        switch self {
        case .balanced: return 1.0
        case .high_carb: return 0.95
        case .lower_carb: return 1.05
        case .custom: return 1.0
        }
    }

    var fatGPerLb: Double {
        switch self {
        case .balanced: return 0.32
        case .high_carb: return 0.27
        case .lower_carb: return 0.42
        case .custom: return 0.32
        }
    }
}

enum MealSlot: String, Codable, CaseIterable, Identifiable {
    case breakfast, lunch, dinner, peri_workout, snack
    var id: String { rawValue }

    var label: String {
        switch self {
        case .breakfast: return "Breakfast"
        case .lunch: return "Lunch"
        case .dinner: return "Dinner"
        case .peri_workout: return "Pre / Post Workout"
        case .snack: return "Snacks"
        }
    }

    static func defaultForTimeOfDay(_ date: Date = Date(), calendar: Calendar = .current) -> MealSlot {
        let hour = calendar.component(.hour, from: date)
        switch hour {
        case 4..<11: return .breakfast
        case 11..<16: return .lunch
        case 16..<21: return .dinner
        default: return .snack
        }
    }
}

enum FoodCategory: String, Codable, CaseIterable, Identifiable {
    case protein, carb, fat, dairy, fruit, vegetable, supplement, beverage, other
    var id: String { rawValue }

    var label: String {
        switch self {
        case .protein: return "Protein"
        case .carb: return "Carbs & Grains"
        case .fat: return "Healthy Fats"
        case .dairy: return "Dairy"
        case .fruit: return "Fruit"
        case .vegetable: return "Vegetables"
        case .supplement: return "Supplements"
        case .beverage: return "Beverages"
        case .other: return "Other"
        }
    }
}

struct NutritionProfile: Identifiable, Codable, Hashable {
    var id: String
    var birthDate: String
    var activityLevel: String
    var goalMode: String
    var weeklyRateLbs: Double
    var macroPreset: String
    var proteinGPerLb: Double
    var fatGPerLb: Double
    var trainingDayKcalDelta: Int
    var customKcalOverride: Int?
    var customProteinOverride: Int?
    var customCarbsOverride: Int?
    var customFatOverride: Int?
    var updatedAt: String

    enum CodingKeys: String, CodingKey {
        case id
        case birthDate = "birth_date"
        case activityLevel = "activity_level"
        case goalMode = "goal_mode"
        case weeklyRateLbs = "weekly_rate_lbs"
        case macroPreset = "macro_preset"
        case proteinGPerLb = "protein_g_per_lb"
        case fatGPerLb = "fat_g_per_lb"
        case trainingDayKcalDelta = "training_day_kcal_delta"
        case customKcalOverride = "custom_kcal_override"
        case customProteinOverride = "custom_protein_override"
        case customCarbsOverride = "custom_carbs_override"
        case customFatOverride = "custom_fat_override"
        case updatedAt = "updated_at"
    }

    static let `default` = NutritionProfile(
        id: "default",
        birthDate: "1995-01-01",
        activityLevel: ActivityLevel.moderate.rawValue,
        goalMode: NutritionGoalMode.lean_bulk.rawValue,
        weeklyRateLbs: 0.5,
        macroPreset: MacroPreset.balanced.rawValue,
        proteinGPerLb: 1.0,
        fatGPerLb: 0.32,
        trainingDayKcalDelta: 0,
        customKcalOverride: nil,
        customProteinOverride: nil,
        customCarbsOverride: nil,
        customFatOverride: nil,
        updatedAt: nowISO()
    )
}

struct FoodServing: Identifiable, Codable, Hashable {
    var id: String
    var foodId: String
    var label: String
    var gramWeight: Double
    var isDefault: Bool

    enum CodingKeys: String, CodingKey {
        case id, label
        case foodId = "food_id"
        case gramWeight = "gram_weight"
        case isDefault = "is_default"
    }
}

struct FoodItemRow: Codable {
    var id: String
    var name: String
    var aliases: [String]?
    var brand: String?
    var category: String?
    var prepState: String?
    var barcode: String?
    var photoUrl: String?
    var source: String?
    var externalId: String?
    var kcalPer100g: Double
    var proteinPer100g: Double
    var carbsPer100g: Double
    var fatPer100g: Double
    var fiberPer100g: Double?
    var isFavorite: Bool?
    var useCount: Int?
    var lastUsedAt: String?
    var createdAt: String
    var updatedAt: String

    enum CodingKeys: String, CodingKey {
        case id, name, aliases, brand, category, barcode, source
        case prepState = "prep_state"
        case photoUrl = "photo_url"
        case externalId = "external_id"
        case kcalPer100g = "kcal_per_100g"
        case proteinPer100g = "protein_per_100g"
        case carbsPer100g = "carbs_per_100g"
        case fatPer100g = "fat_per_100g"
        case fiberPer100g = "fiber_per_100g"
        case isFavorite = "is_favorite"
        case useCount = "use_count"
        case lastUsedAt = "last_used_at"
        case createdAt = "created_at"
        case updatedAt = "updated_at"
    }
}

struct FoodItem: Identifiable, Codable, Hashable {
    var id: String
    var name: String
    var aliases: [String]
    var brand: String?
    var category: String
    var prepState: String
    var barcode: String?
    var photoUrl: String?
    var source: String
    var externalId: String?
    var kcalPer100g: Double
    var proteinPer100g: Double
    var carbsPer100g: Double
    var fatPer100g: Double
    var fiberPer100g: Double?
    var isFavorite: Bool
    var useCount: Int
    var lastUsedAt: String?
    var servings: [FoodServing]
    var createdAt: String
    var updatedAt: String

    var row: FoodItemRow {
        FoodItemRow(
            id: id, name: name, aliases: aliases, brand: brand, category: category,
            prepState: prepState, barcode: barcode, photoUrl: photoUrl, source: source,
            externalId: externalId, kcalPer100g: kcalPer100g, proteinPer100g: proteinPer100g,
            carbsPer100g: carbsPer100g, fatPer100g: fatPer100g, fiberPer100g: fiberPer100g,
            isFavorite: isFavorite, useCount: useCount, lastUsedAt: lastUsedAt,
            createdAt: createdAt, updatedAt: updatedAt
        )
    }
}

struct MealIngredient: Identifiable, Codable, Hashable {
    var id: String
    var mealId: String
    var foodId: String
    var servingId: String?
    var quantity: Double
    var gramWeight: Double

    enum CodingKeys: String, CodingKey {
        case id, quantity
        case mealId = "meal_id"
        case foodId = "food_id"
        case servingId = "serving_id"
        case gramWeight = "gram_weight"
    }
}

struct CompositeMealRow: Codable {
    var id: String
    var name: String
    var notes: String?
    var servingsYield: Double?
    var isFavorite: Bool?
    var useCount: Int?
    var lastUsedAt: String?
    var createdAt: String
    var updatedAt: String

    enum CodingKeys: String, CodingKey {
        case id, name, notes
        case servingsYield = "servings_yield"
        case isFavorite = "is_favorite"
        case useCount = "use_count"
        case lastUsedAt = "last_used_at"
        case createdAt = "created_at"
        case updatedAt = "updated_at"
    }
}

struct CompositeMeal: Identifiable, Codable, Hashable {
    var id: String
    var name: String
    var notes: String?
    var servingsYield: Double
    var isFavorite: Bool
    var useCount: Int
    var lastUsedAt: String?
    var ingredients: [MealIngredient]
    var createdAt: String
    var updatedAt: String

    var row: CompositeMealRow {
        CompositeMealRow(
            id: id, name: name, notes: notes, servingsYield: servingsYield,
            isFavorite: isFavorite, useCount: useCount, lastUsedAt: lastUsedAt,
            createdAt: createdAt, updatedAt: updatedAt
        )
    }
}

struct FoodLogEntry: Identifiable, Codable, Hashable {
    var id: String
    var loggedDate: String // YYYY-MM-DD
    var loggedAt: String
    var mealSlot: String
    var foodId: String?
    var mealId: String?
    var displayName: String
    var quantity: Double
    var unitLabel: String
    var gramWeight: Double?
    var kcal: Double
    var proteinG: Double
    var carbsG: Double
    var fatG: Double
    var fiberG: Double?
    var isEstimated: Bool
    var notes: String?

    enum CodingKeys: String, CodingKey {
        case id, quantity, kcal, notes
        case loggedDate = "logged_date"
        case loggedAt = "logged_at"
        case mealSlot = "meal_slot"
        case foodId = "food_id"
        case mealId = "meal_id"
        case displayName = "display_name"
        case unitLabel = "unit_label"
        case gramWeight = "gram_weight"
        case proteinG = "protein_g"
        case carbsG = "carbs_g"
        case fatG = "fat_g"
        case fiberG = "fiber_g"
        case isEstimated = "is_estimated"
    }
}

struct DailyNutritionTarget: Identifiable, Codable, Hashable {
    var id: String { targetDate }
    var targetDate: String
    var weightLbsUsed: Double
    var bmr: Int
    var tdee: Int
    var targetKcal: Int
    var targetProteinG: Int
    var targetCarbsG: Int
    var targetFatG: Int
    var goalMode: String
    var isTrainingDay: Bool
    var updatedAt: String

    enum CodingKeys: String, CodingKey {
        case bmr, tdee
        case targetDate = "target_date"
        case weightLbsUsed = "weight_lbs_used"
        case targetKcal = "target_kcal"
        case targetProteinG = "target_protein_g"
        case targetCarbsG = "target_carbs_g"
        case targetFatG = "target_fat_g"
        case goalMode = "goal_mode"
        case isTrainingDay = "is_training_day"
        case updatedAt = "updated_at"
    }
}
