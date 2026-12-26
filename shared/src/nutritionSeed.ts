import type { CompositeMeal, FoodCategory, FoodItem, FoodPrepState } from './types';

const SEED_TS = '2026-01-01T00:00:00.000Z';

function makeFood(
  id: string,
  name: string,
  category: FoodCategory,
  prepState: FoodPrepState,
  macros: [number, number, number, number, number?], // [kcal, P, C, F, fiber?]
  servings: Array<[string, number, boolean?]>,
  aliases: string[] = [],
  isFavorite = false
): FoodItem {
  return {
    id,
    name,
    aliases,
    brand: null,
    category,
    prepState,
    barcode: null,
    photoUrl: null,
    source: 'seed',
    externalId: null,
    kcalPer100g: macros[0],
    proteinPer100g: macros[1],
    carbsPer100g: macros[2],
    fatPer100g: macros[3],
    fiberPer100g: macros[4] ?? 0,
    isFavorite,
    useCount: 0,
    lastUsedAt: null,
    servings: servings.map(([label, gramWeight, isDefault], idx) => ({
      id: `${id}-srv-${idx + 1}`,
      foodId: id,
      label,
      gramWeight,
      isDefault: isDefault ?? idx === 0,
    })),
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  };
}

export const SEED_FOODS: FoodItem[] = [
  // Proteins
  makeFood('food-chicken-breast-cooked', 'Chicken Breast (Cooked)', 'protein', 'cooked', [165, 31.0, 0, 3.6, 0], [
    ['1 oz cooked', 28.35, false],
    ['4 oz cooked', 113.4, false],
    ['6 oz cooked', 170.1, true],
    ['1 medium breast (150g)', 150, false],
  ], ['chicken', 'chx', 'chicken breast'], true),
  makeFood('food-chicken-breast-raw', 'Chicken Breast (Raw)', 'protein', 'raw', [120, 22.5, 0, 2.6, 0], [
    ['4 oz raw', 113.4, false],
    ['6 oz raw', 170.1, true],
  ], ['raw chicken']),
  makeFood('food-chicken-thigh-cooked', 'Chicken Thigh, Skinless (Cooked)', 'protein', 'cooked', [179, 24.8, 0, 8.2, 0], [
    ['4 oz cooked', 113.4, true],
    ['1 thigh (85g)', 85, false],
  ], ['thigh', 'chicken thigh']),
  makeFood('food-ground-beef-93', 'Ground Beef 93/7 (Cooked)', 'protein', 'cooked', [193, 26.0, 0, 9.0, 0], [
    ['4 oz cooked', 113.4, true],
    ['6 oz cooked', 170.1, false],
  ], ['beef', 'lean beef', '93/7'], true),
  makeFood('food-ground-beef-85', 'Ground Beef 85/15 (Cooked)', 'protein', 'cooked', [250, 26.0, 0, 15.5, 0], [
    ['4 oz cooked', 113.4, true],
    ['1 patty (113g)', 113.4, false],
  ], ['85/15', 'burger']),
  makeFood('food-sirloin-steak', 'Top Sirloin Steak (Cooked)', 'protein', 'cooked', [201, 29.8, 0, 8.2, 0], [
    ['6 oz cooked', 170.1, true],
    ['8 oz cooked', 226.8, false],
  ], ['steak', 'sirloin']),
  makeFood('food-salmon-cooked', 'Atlantic Salmon (Cooked)', 'protein', 'cooked', [206, 22.1, 0, 12.4, 0], [
    ['4 oz cooked', 113.4, false],
    ['6 oz fillet', 170.1, true],
  ], ['salmon', 'fish']),
  makeFood('food-eggs-whole', 'Whole Eggs', 'protein', 'prepared', [143, 12.6, 0.7, 9.5, 0], [
    ['1 large egg', 50, true],
    ['1 jumbo egg', 63, false],
  ], ['egg', 'eggs'], true),
  makeFood('food-egg-whites', 'Liquid Egg Whites', 'protein', 'prepared', [52, 10.9, 0.7, 0.2, 0], [
    ['3 tbsp (46g)', 46, true],
    ['1 cup (243g)', 243, false],
  ], ['egg whites', 'whites']),
  makeFood('food-turkey-93', 'Ground Turkey 93/7 (Cooked)', 'protein', 'cooked', [176, 24.0, 0, 8.5, 0], [
    ['4 oz cooked', 113.4, true],
    ['6 oz cooked', 170.1, false],
  ], ['turkey', 'ground turkey']),
  makeFood('food-tuna-canned', 'Tuna in Water (Drained)', 'protein', 'prepared', [116, 25.5, 0, 0.8, 0], [
    ['1 can drained (113g)', 113, true],
    ['1 pouch (74g)', 74, false],
  ], ['tuna']),

  // Supplements & Dairy
  makeFood('food-whey-isolate', 'Whey Protein Isolate', 'supplement', 'prepared', [375, 81.2, 6.2, 1.6, 0], [
    ['1 scoop (32g)', 32, true],
    ['2 scoops (64g)', 64, false],
  ], ['whey', 'protein', 'protein powder', 'shake'], true),
  makeFood('food-greek-yogurt-0', 'Greek Yogurt (0% Nonfat)', 'dairy', 'prepared', [59, 10.2, 3.6, 0.4, 0], [
    ['3/4 cup (170g)', 170, true],
    ['1 cup (227g)', 227, false],
  ], ['yogurt', 'greek yogurt', 'fage'], true),
  makeFood('food-greek-yogurt-2', 'Greek Yogurt (2% Reduced Fat)', 'dairy', 'prepared', [73, 9.9, 3.9, 1.9, 0], [
    ['3/4 cup (170g)', 170, true],
    ['1 cup (227g)', 227, false],
  ], ['2% yogurt']),
  makeFood('food-cottage-cheese-2', 'Cottage Cheese (2% Low-Fat)', 'dairy', 'prepared', [81, 10.5, 4.8, 2.3, 0], [
    ['1/2 cup (113g)', 113, true],
    ['1 cup (226g)', 226, false],
  ], ['cottage cheese']),
  makeFood('food-milk-2pct', 'Milk (2% Reduced Fat)', 'dairy', 'prepared', [50, 3.3, 4.8, 2.0, 0], [
    ['1 cup (244g)', 244, true],
    ['1/2 cup (122g)', 122, false],
  ], ['milk']),
  makeFood('food-fairlife-milk', 'Ultra-Filtered Milk (2%)', 'dairy', 'prepared', [50, 5.4, 2.5, 1.9, 0], [
    ['1 cup (240g)', 240, true],
  ], ['fairlife']),

  // Carbs & Grains
  makeFood('food-white-rice-cooked', 'White Rice (Cooked)', 'carb', 'cooked', [130, 2.7, 28.2, 0.3, 0.4], [
    ['1 cup cooked (158g)', 158, true],
    ['1/2 cup cooked (79g)', 79, false],
    ['200g cooked', 200, false],
  ], ['rice', 'white rice', 'jasmine rice'], true),
  makeFood('food-white-rice-raw', 'White Rice (Dry / Uncooked)', 'carb', 'raw', [365, 7.1, 80.0, 0.7, 1.3], [
    ['1/2 cup dry (92g)', 92, true],
    ['1 cup dry (185g)', 185, false],
  ], ['dry rice', 'uncooked rice']),
  makeFood('food-rolled-oats', 'Rolled Oats (Dry)', 'carb', 'raw', [379, 13.2, 67.7, 6.5, 10.1], [
    ['1/2 cup dry (40g)', 40, true],
    ['1 cup dry (80g)', 80, false],
  ], ['oats', 'oatmeal'], true),
  makeFood('food-sweet-potato', 'Sweet Potato (Baked)', 'carb', 'cooked', [90, 2.0, 20.7, 0.2, 3.3], [
    ['1 medium (150g)', 150, true],
    ['1 large (225g)', 225, false],
  ], ['sweet potato', 'yam']),
  makeFood('food-russet-potato', 'White / Russet Potato (Baked)', 'carb', 'cooked', [93, 2.5, 21.2, 0.1, 2.2], [
    ['1 medium (173g)', 173, true],
    ['1 large (299g)', 299, false],
  ], ['potato', 'potatoes']),
  makeFood('food-sourdough-bread', 'Sourdough Bread', 'carb', 'prepared', [260, 9.0, 51.0, 1.5, 2.4], [
    ['1 slice (45g)', 45, true],
    ['2 slices (90g)', 90, false],
  ], ['bread', 'toast', 'sourdough']),
  makeFood('food-pasta-cooked', 'Pasta (Cooked)', 'carb', 'cooked', [158, 5.8, 30.9, 0.9, 1.8], [
    ['1 cup cooked (140g)', 140, true],
    ['2 cups cooked (280g)', 280, false],
  ], ['pasta', 'spaghetti']),
  makeFood('food-bagel', 'Plain Bagel', 'carb', 'prepared', [270, 10.5, 53.0, 1.5, 2.3], [
    ['1 bagel (105g)', 105, true],
    ['1/2 bagel (52g)', 52.5, false],
  ], ['bagel']),
  makeFood('food-honey', 'Honey', 'carb', 'prepared', [304, 0.3, 82.4, 0, 0.2], [
    ['1 tbsp (21g)', 21, true],
    ['1 tsp (7g)', 7, false],
  ], ['honey']),

  // Fruits & Vegetables
  makeFood('food-banana', 'Banana', 'fruit', 'prepared', [89, 1.1, 22.8, 0.3, 2.6], [
    ['1 medium banana (118g)', 118, true],
    ['1 large banana (136g)', 136, false],
  ], ['banana'], true),
  makeFood('food-blueberries', 'Blueberries', 'fruit', 'prepared', [57, 0.7, 14.5, 0.3, 2.4], [
    ['1 cup (148g)', 148, true],
    ['1/2 cup (74g)', 74, false],
  ], ['berries', 'blueberries']),
  makeFood('food-apple', 'Apple', 'fruit', 'prepared', [52, 0.3, 13.8, 0.2, 2.4], [
    ['1 medium apple (182g)', 182, true],
  ], ['apple']),
  makeFood('food-broccoli', 'Broccoli (Steamed)', 'vegetable', 'cooked', [35, 2.4, 7.2, 0.4, 3.3], [
    ['1 cup (156g)', 156, true],
  ], ['broccoli']),
  makeFood('food-spinach', 'Spinach (Raw)', 'vegetable', 'raw', [23, 2.9, 3.6, 0.4, 2.2], [
    ['2 cups raw (60g)', 60, true],
    ['1 handful (30g)', 30, false],
  ], ['spinach']),

  // Fats
  makeFood('food-peanut-butter', 'Peanut Butter', 'fat', 'prepared', [588, 25.0, 20.0, 50.0, 6.0], [
    ['1 tbsp (16g)', 16, true],
    ['2 tbsp (32g)', 32, false],
  ], ['pb', 'peanut butter'], true),
  makeFood('food-olive-oil', 'Extra Virgin Olive Oil', 'fat', 'prepared', [884, 0, 0, 100.0, 0], [
    ['1 tbsp (14g)', 14, true],
    ['1 tsp (4.5g)', 4.5, false],
  ], ['evoo', 'olive oil', 'oil']),
  makeFood('food-butter', 'Butter (Salted / Unsalted)', 'fat', 'prepared', [717, 0.9, 0.1, 81.1, 0], [
    ['1 tbsp (14g)', 14, true],
    ['1 tsp (5g)', 5, false],
  ], ['butter']),
  makeFood('food-avocado', 'Avocado', 'fat', 'prepared', [160, 2.0, 8.5, 14.7, 6.7], [
    ['1/2 medium avocado (75g)', 75, true],
    ['1 whole avocado (150g)', 150, false],
  ], ['avocado', 'guac']),
  makeFood('food-almonds', 'Almonds', 'fat', 'prepared', [579, 21.2, 21.6, 49.9, 12.5], [
    ['1 oz / 23 almonds (28g)', 28.35, true],
  ], ['almonds', 'nuts']),
];

export const SEED_MEALS: CompositeMeal[] = [
  {
    id: 'meal-post-workout-shake',
    name: 'Post-Workout Whey & Banana Shake',
    notes: 'Fast protein + carbs right after training.',
    servingsYield: 1,
    isFavorite: true,
    useCount: 5,
    lastUsedAt: SEED_TS,
    ingredients: [
      { id: 'mi-1', mealId: 'meal-post-workout-shake', foodId: 'food-whey-isolate', servingId: 'food-whey-isolate-srv-1', quantity: 2, gramWeight: 64 },
      { id: 'mi-2', mealId: 'meal-post-workout-shake', foodId: 'food-banana', servingId: 'food-banana-srv-1', quantity: 1, gramWeight: 118 },
      { id: 'mi-3', mealId: 'meal-post-workout-shake', foodId: 'food-milk-2pct', servingId: 'food-milk-2pct-srv-1', quantity: 1, gramWeight: 244 },
    ],
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    id: 'meal-morning-oats',
    name: 'Morning Protein Oats',
    notes: 'Oats, whey, peanut butter, and blueberries.',
    servingsYield: 1,
    isFavorite: true,
    useCount: 4,
    lastUsedAt: SEED_TS,
    ingredients: [
      { id: 'mi-4', mealId: 'meal-morning-oats', foodId: 'food-rolled-oats', servingId: 'food-rolled-oats-srv-2', quantity: 1, gramWeight: 80 },
      { id: 'mi-5', mealId: 'meal-morning-oats', foodId: 'food-whey-isolate', servingId: 'food-whey-isolate-srv-1', quantity: 1, gramWeight: 32 },
      { id: 'mi-6', mealId: 'meal-morning-oats', foodId: 'food-peanut-butter', servingId: 'food-peanut-butter-srv-1', quantity: 1, gramWeight: 16 },
      { id: 'mi-7', mealId: 'meal-morning-oats', foodId: 'food-blueberries', servingId: 'food-blueberries-srv-2', quantity: 1, gramWeight: 74 },
    ],
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    id: 'meal-chicken-rice-bowl',
    name: 'Camp Lehigh Chicken & Rice Bowl',
    notes: '6 oz cooked chicken breast, 1.5 cups rice, broccoli, and olive oil.',
    servingsYield: 1,
    isFavorite: true,
    useCount: 6,
    lastUsedAt: SEED_TS,
    ingredients: [
      { id: 'mi-8', mealId: 'meal-chicken-rice-bowl', foodId: 'food-chicken-breast-cooked', servingId: 'food-chicken-breast-cooked-srv-3', quantity: 1, gramWeight: 170.1 },
      { id: 'mi-9', mealId: 'meal-chicken-rice-bowl', foodId: 'food-white-rice-cooked', servingId: 'food-white-rice-cooked-srv-1', quantity: 1.5, gramWeight: 237 },
      { id: 'mi-10', mealId: 'meal-chicken-rice-bowl', foodId: 'food-broccoli', servingId: 'food-broccoli-srv-1', quantity: 1, gramWeight: 156 },
      { id: 'mi-11', mealId: 'meal-chicken-rice-bowl', foodId: 'food-olive-oil', servingId: 'food-olive-oil-srv-2', quantity: 1, gramWeight: 4.5 },
    ],
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
];
