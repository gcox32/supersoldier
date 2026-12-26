import Foundation

enum NutritionSeed {
    private static let ts = "2026-01-01T00:00:00Z"

    private static func food(
        _ id: String, _ name: String, _ cat: FoodCategory, _ prep: String,
        _ kcal: Double, _ p: Double, _ c: Double, _ f: Double, _ fib: Double = 0,
        servings: [(String, Double, Bool)],
        aliases: [String] = [],
        fav: Bool = false
    ) -> FoodItem {
        FoodItem(
            id: id, name: name, aliases: aliases, brand: nil, category: cat.rawValue,
            prepState: prep, barcode: nil, photoUrl: nil, source: "seed", externalId: nil,
            kcalPer100g: kcal, proteinPer100g: p, carbsPer100g: c, fatPer100g: f, fiberPer100g: fib,
            isFavorite: fav, useCount: 0, lastUsedAt: nil,
            servings: servings.enumerated().map { idx, s in
                FoodServing(id: "\(id)-srv-\(idx + 1)", foodId: id, label: s.0, gramWeight: s.1, isDefault: s.2)
            },
            createdAt: ts, updatedAt: ts
        )
    }

    static let foods: [FoodItem] = [
        food("food-chicken-breast-cooked", "Chicken Breast (Cooked)", .protein, "cooked", 165, 31.0, 0, 3.6, servings: [("4 oz cooked", 113.4, false), ("6 oz cooked", 170.1, true), ("1 medium breast", 150, false)], aliases: ["chicken", "chx"], fav: true),
        food("food-chicken-breast-raw", "Chicken Breast (Raw)", .protein, "raw", 120, 22.5, 0, 2.6, servings: [("6 oz raw", 170.1, true)], aliases: ["raw chicken"]),
        food("food-ground-beef-93", "Ground Beef 93/7 (Cooked)", .protein, "cooked", 193, 26.0, 0, 9.0, servings: [("4 oz cooked", 113.4, true), ("6 oz cooked", 170.1, false)], aliases: ["beef", "93/7"], fav: true),
        food("food-sirloin-steak", "Top Sirloin Steak (Cooked)", .protein, "cooked", 201, 29.8, 0, 8.2, servings: [("6 oz cooked", 170.1, true), ("8 oz cooked", 226.8, false)], aliases: ["steak", "sirloin"]),
        food("food-salmon-cooked", "Atlantic Salmon (Cooked)", .protein, "cooked", 206, 22.1, 0, 12.4, servings: [("6 oz fillet", 170.1, true)], aliases: ["salmon", "fish"]),
        food("food-eggs-whole", "Whole Eggs", .protein, "prepared", 143, 12.6, 0.7, 9.5, servings: [("1 large egg", 50, true), ("1 jumbo egg", 63, false)], aliases: ["egg", "eggs"], fav: true),
        food("food-egg-whites", "Liquid Egg Whites", .protein, "prepared", 52, 10.9, 0.7, 0.2, servings: [("3 tbsp (46g)", 46, true), ("1 cup (243g)", 243, false)], aliases: ["egg whites", "whites"]),
        food("food-turkey-93", "Ground Turkey 93/7 (Cooked)", .protein, "cooked", 176, 24.0, 0, 8.5, servings: [("4 oz cooked", 113.4, true)], aliases: ["turkey"]),
        food("food-whey-isolate", "Whey Protein Isolate", .supplement, "prepared", 375, 81.2, 6.2, 1.6, servings: [("1 scoop (32g)", 32, true), ("2 scoops (64g)", 64, false)], aliases: ["whey", "protein", "shake"], fav: true),
        food("food-greek-yogurt-0", "Greek Yogurt (0% Nonfat)", .dairy, "prepared", 59, 10.2, 3.6, 0.4, servings: [("3/4 cup (170g)", 170, true), ("1 cup (227g)", 227, false)], aliases: ["yogurt", "greek yogurt"], fav: true),
        food("food-cottage-cheese-2", "Cottage Cheese (2% Low-Fat)", .dairy, "prepared", 81, 10.5, 4.8, 2.3, servings: [("1/2 cup (113g)", 113, true), ("1 cup (226g)", 226, false)], aliases: ["cottage cheese"]),
        food("food-milk-2pct", "Milk (2% Reduced Fat)", .dairy, "prepared", 50, 3.3, 4.8, 2.0, servings: [("1 cup (244g)", 244, true)], aliases: ["milk"]),
        food("food-white-rice-cooked", "White Rice (Cooked)", .carb, "cooked", 130, 2.7, 28.2, 0.3, 0.4, servings: [("1 cup cooked (158g)", 158, true), ("200g cooked", 200, false)], aliases: ["rice", "white rice"], fav: true),
        food("food-rolled-oats", "Rolled Oats (Dry)", .carb, "raw", 379, 13.2, 67.7, 6.5, 10.1, servings: [("1/2 cup dry (40g)", 40, true), ("1 cup dry (80g)", 80, false)], aliases: ["oats", "oatmeal"], fav: true),
        food("food-sweet-potato", "Sweet Potato (Baked)", .carb, "cooked", 90, 2.0, 20.7, 0.2, 3.3, servings: [("1 medium (150g)", 150, true)], aliases: ["sweet potato"]),
        food("food-sourdough-bread", "Sourdough Bread", .carb, "prepared", 260, 9.0, 51.0, 1.5, 2.4, servings: [("1 slice (45g)", 45, true), ("2 slices (90g)", 90, false)], aliases: ["bread", "toast"]),
        food("food-pasta-cooked", "Pasta (Cooked)", .carb, "cooked", 158, 5.8, 30.9, 0.9, 1.8, servings: [("1 cup cooked (140g)", 140, true)], aliases: ["pasta"]),
        food("food-banana", "Banana", .fruit, "prepared", 89, 1.1, 22.8, 0.3, 2.6, servings: [("1 medium (118g)", 118, true)], aliases: ["banana"], fav: true),
        food("food-blueberries", "Blueberries", .fruit, "prepared", 57, 0.7, 14.5, 0.3, 2.4, servings: [("1 cup (148g)", 148, true), ("1/2 cup (74g)", 74, false)], aliases: ["berries"]),
        food("food-broccoli", "Broccoli (Steamed)", .vegetable, "cooked", 35, 2.4, 7.2, 0.4, 3.3, servings: [("1 cup (156g)", 156, true)], aliases: ["broccoli"]),
        food("food-peanut-butter", "Peanut Butter", .fat, "prepared", 588, 25.0, 20.0, 50.0, 6.0, servings: [("1 tbsp (16g)", 16, true), ("2 tbsp (32g)", 32, false)], aliases: ["pb", "peanut butter"], fav: true),
        food("food-olive-oil", "Extra Virgin Olive Oil", .fat, "prepared", 884, 0, 0, 100.0, servings: [("1 tbsp (14g)", 14, true), ("1 tsp (4.5g)", 4.5, false)], aliases: ["evoo", "oil"]),
        food("food-avocado", "Avocado", .fat, "prepared", 160, 2.0, 8.5, 14.7, 6.7, servings: [("1/2 medium (75g)", 75, true)], aliases: ["avocado"]),
        food("food-almonds", "Almonds", .fat, "prepared", 579, 21.2, 21.6, 49.9, 12.5, servings: [("1 oz (28g)", 28.35, true)], aliases: ["almonds", "nuts"]),
    ]

    static let meals: [CompositeMeal] = [
        CompositeMeal(
            id: "meal-post-workout-shake",
            name: "Post-Workout Whey & Banana Shake",
            notes: "Fast protein + carbs right after training.",
            servingsYield: 1, isFavorite: true, useCount: 5, lastUsedAt: ts,
            ingredients: [
                MealIngredient(id: "mi-1", mealId: "meal-post-workout-shake", foodId: "food-whey-isolate", servingId: "food-whey-isolate-srv-1", quantity: 2, gramWeight: 64),
                MealIngredient(id: "mi-2", mealId: "meal-post-workout-shake", foodId: "food-banana", servingId: "food-banana-srv-1", quantity: 1, gramWeight: 118),
                MealIngredient(id: "mi-3", mealId: "meal-post-workout-shake", foodId: "food-milk-2pct", servingId: "food-milk-2pct-srv-1", quantity: 1, gramWeight: 244),
            ],
            createdAt: ts, updatedAt: ts
        ),
        CompositeMeal(
            id: "meal-morning-oats",
            name: "Morning Protein Oats",
            notes: "Oats, whey, peanut butter, and blueberries.",
            servingsYield: 1, isFavorite: true, useCount: 4, lastUsedAt: ts,
            ingredients: [
                MealIngredient(id: "mi-4", mealId: "meal-morning-oats", foodId: "food-rolled-oats", servingId: "food-rolled-oats-srv-2", quantity: 1, gramWeight: 80),
                MealIngredient(id: "mi-5", mealId: "meal-morning-oats", foodId: "food-whey-isolate", servingId: "food-whey-isolate-srv-1", quantity: 1, gramWeight: 32),
                MealIngredient(id: "mi-6", mealId: "meal-morning-oats", foodId: "food-peanut-butter", servingId: "food-peanut-butter-srv-1", quantity: 1, gramWeight: 16),
                MealIngredient(id: "mi-7", mealId: "meal-morning-oats", foodId: "food-blueberries", servingId: "food-blueberries-srv-2", quantity: 1, gramWeight: 74),
            ],
            createdAt: ts, updatedAt: ts
        ),
        CompositeMeal(
            id: "meal-chicken-rice-bowl",
            name: "Camp Lehigh Chicken & Rice Bowl",
            notes: "6 oz cooked chicken breast, 1.5 cups rice, broccoli, and olive oil.",
            servingsYield: 1, isFavorite: true, useCount: 6, lastUsedAt: ts,
            ingredients: [
                MealIngredient(id: "mi-8", mealId: "meal-chicken-rice-bowl", foodId: "food-chicken-breast-cooked", servingId: "food-chicken-breast-cooked-srv-2", quantity: 1, gramWeight: 170.1),
                MealIngredient(id: "mi-9", mealId: "meal-chicken-rice-bowl", foodId: "food-white-rice-cooked", servingId: "food-white-rice-cooked-srv-1", quantity: 1.5, gramWeight: 237),
                MealIngredient(id: "mi-10", mealId: "meal-chicken-rice-bowl", foodId: "food-broccoli", servingId: "food-broccoli-srv-1", quantity: 1, gramWeight: 156),
                MealIngredient(id: "mi-11", mealId: "meal-chicken-rice-bowl", foodId: "food-olive-oil", servingId: "food-olive-oil-srv-2", quantity: 1, gramWeight: 4.5),
            ],
            createdAt: ts, updatedAt: ts
        ),
    ]
}
