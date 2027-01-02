import type {
  CompositeMeal,
  FoodCaptureResponse,
  FoodItem,
  FoodLogEntry,
  MealIngredient,
  MealSlot,
  ResolvedFoodCandidate,
} from './types';
import {
  MEAL_SLOT_META,
  computeMacrosForGrams,
  computeMealMacros,
  GRAMS_PER_LB,
  GRAMS_PER_OZ,
} from './nutrition';

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  half: 0.5,
  quarter: 0.25,
};

const UNIT_WORDS = new Set([
  'oz',
  'ounce',
  'ounces',
  'g',
  'gram',
  'grams',
  'lb',
  'lbs',
  'pound',
  'pounds',
  'scoop',
  'scoops',
  'cup',
  'cups',
  'tbsp',
  'tablespoon',
  'tablespoons',
  'tsp',
  'teaspoon',
  'teaspoons',
  'slice',
  'slices',
  'can',
  'cans',
  'fillet',
  'fillets',
  'medium',
  'large',
  'small',
  'serving',
  'servings',
  'egg',
  'eggs',
]);

function parseQuantityAndUnit(rawClause: string): {
  qty: number;
  unitHint: string | null;
  foodPhrase: string;
} {
  const cleaned = rawClause
    .trim()
    .replace(/^(i had|i ate|ate|had|my|some|about|around)\s+/i, '');
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { qty: 1, unitHint: null, foodPhrase: '' };

  let qty = 1;
  let idx = 0;
  const first = tokens[0].toLowerCase();

  if (/^\d+(\.\d+)?$/.test(first)) {
    qty = parseFloat(first);
    idx = 1;
  } else if (/^\d+\/\d+$/.test(first)) {
    const [n, d] = first.split('/').map(Number);
    qty = d > 0 ? n / d : 1;
    idx = 1;
  } else if (NUMBER_WORDS[first] != null) {
    qty = NUMBER_WORDS[first];
    idx = 1;
  }

  // Handle "1 1/2" or "one and a half"
  if (idx < tokens.length && /^\d+\/\d+$/.test(tokens[idx])) {
    const [n, d] = tokens[idx].split('/').map(Number);
    if (d > 0) qty += n / d;
    idx += 1;
  }

  let unitHint: string | null = null;
  if (idx < tokens.length && UNIT_WORDS.has(tokens[idx].toLowerCase())) {
    const u = tokens[idx].toLowerCase();
    // If the word is "egg"/"eggs" and there are no more words, keep it as foodPhrase!
    if ((u === 'egg' || u === 'eggs') && idx === tokens.length - 1) {
      unitHint = 'egg';
    } else {
      unitHint = u;
      idx += 1;
      if (idx < tokens.length && tokens[idx].toLowerCase() === 'of') {
        idx += 1;
      }
    }
  }

  const foodPhrase = tokens.slice(idx).join(' ').trim() || cleaned;
  return { qty, unitHint, foodPhrase };
}

function resolveServingGrams(
  food: FoodItem,
  qty: number,
  unitHint: string | null
): { gramWeight: number; unitLabel: string } {
  if (unitHint === 'g' || unitHint === 'gram' || unitHint === 'grams') {
    return { gramWeight: qty, unitLabel: 'g' };
  }
  if (unitHint === 'oz' || unitHint === 'ounce' || unitHint === 'ounces') {
    return { gramWeight: qty * GRAMS_PER_OZ, unitLabel: 'oz' };
  }
  if (unitHint === 'lb' || unitHint === 'lbs' || unitHint === 'pound' || unitHint === 'pounds') {
    return { gramWeight: qty * GRAMS_PER_LB, unitLabel: 'lb' };
  }

  if (unitHint) {
    const singular = unitHint.replace(/s$/, '');
    const matched = food.servings.find((s) => s.label.toLowerCase().includes(singular));
    if (matched) {
      return { gramWeight: qty * matched.gramWeight, unitLabel: matched.label };
    }
  }

  const def = food.servings.find((s) => s.isDefault) ?? food.servings[0];
  if (def) {
    return { gramWeight: qty * def.gramWeight, unitLabel: def.label };
  }
  return { gramWeight: qty * 100, unitLabel: '100g' };
}

const MATCH_STOPWORDS = new Set(['of', 'the', 'a', 'an', 'in', 'from', 'my', 'some', 'with', 'and']);

function normalizeMatchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, ' ')
    .trim();
}

function stripParentheticals(text: string): string {
  return text.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
}

function singularizeToken(token: string): string {
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  return token;
}

function tokenizeForMatch(text: string): string[] {
  const norm = normalizeMatchText(text);
  if (!norm) return [];
  const raw = norm.split(/\s+/).filter((t) => t.length >= 2 && !MATCH_STOPWORDS.has(t));
  return Array.from(new Set(raw.map(singularizeToken)));
}

function scoreSingleTarget(
  phraseNorm: string,
  phraseTokens: string[],
  targetRaw: string,
  isMeal: boolean
): number {
  const targetNorm = normalizeMatchText(targetRaw);
  if (!phraseNorm || !targetNorm) return 0;

  if (phraseNorm === targetNorm) return 1.0;

  const targetTokens = tokenizeForMatch(targetRaw);
  if (phraseTokens.length === 0 || targetTokens.length === 0) return 0;

  const targetSet = new Set(targetTokens);
  const hits = phraseTokens.filter((t) => targetSet.has(t)).length;
  if (hits === 0) return 0;

  const precision = hits / phraseTokens.length;
  const recall = hits / targetTokens.length;
  const f1 = (2 * precision * recall) / (precision + recall);

  if (precision === 1 && recall === 1) return 0.96;

  if (isMeal) {
    // Meals must cover both most of the spoken phrase and most of the saved meal's own name
    return precision >= 0.75 && recall >= 0.6 && f1 >= 0.75 ? f1 * 0.9 : 0;
  }

  // Foods must account for most of the spoken phrase (prevents "Qdoba chicken burrito bowl" -> "chicken")
  return precision >= 0.66 && f1 >= 0.72 ? f1 * 0.9 : 0;
}

function scoreNameMatch(
  phrase: string,
  name: string,
  aliases: string[] = [],
  isMeal = false
): number {
  const phraseNorm = normalizeMatchText(phrase);
  const phraseTokens = tokenizeForMatch(phrase);
  if (!phraseNorm || phraseTokens.length === 0) return 0;

  const baseName = stripParentheticals(name);
  const targets = baseName && baseName !== name ? [name, baseName, ...aliases] : [name, ...aliases];

  let best = 0;
  for (const target of targets) {
    const score = scoreSingleTarget(phraseNorm, phraseTokens, target, isMeal);
    if (score > best) best = score;
  }
  return best;
}

/**
 * Deterministic DB-first dictation parser:
 * Splits natural speech into clauses, matches personal meals & foods first,
 * and flags anything unrecognized as `unmatched` for LLM fallback or manual edit.
 */
export function parseAndMatchDictationLocally(
  transcript: string,
  foods: FoodItem[],
  meals: CompositeMeal[]
): FoodCaptureResponse {
  const cleaned = transcript.trim();
  const foodsById = new Map(foods.map((f) => [f.id, f]));
  const clauses = cleaned
    .split(/\s*(?:,|;|\+|\n|\band\b|\bwith\b)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const candidates: ResolvedFoodCandidate[] = [];
  const baseTs = Date.now();

  for (const [idx, clause] of clauses.entries()) {
    const { qty, unitHint, foodPhrase } = parseQuantityAndUnit(clause);

    // 1. Score saved meals
    let bestMeal: { meal: CompositeMeal; score: number } | null = null;
    for (const meal of meals) {
      const s = scoreNameMatch(foodPhrase, meal.name, [], true);
      if (s >= 0.72 && (!bestMeal || s > bestMeal.score)) {
        bestMeal = { meal, score: s };
      }
    }

    // 2. Score foods
    let bestFood: { food: FoodItem; score: number } | null = null;
    for (const food of foods) {
      const s = scoreNameMatch(foodPhrase, food.name, food.aliases, false);
      if (s >= 0.65 && (!bestFood || s > bestFood.score)) {
        bestFood = { food, score: s };
      }
    }

    if (bestMeal && (!bestFood || bestMeal.score >= bestFood.score)) {
      const m = computeMealMacros(bestMeal.meal, foodsById, qty);
      candidates.push({
        id: `cand-meal-${baseTs}-${idx}`,
        rawPhrase: clause,
        matchType: 'db_meal',
        confidence: bestMeal.score,
        mealId: bestMeal.meal.id,
        displayName: bestMeal.meal.name,
        quantity: qty,
        unitLabel: qty === 1 ? 'serving' : 'servings',
        gramWeight: m.gramWeight,
        kcal: m.kcal,
        proteinG: m.proteinG,
        carbsG: m.carbsG,
        fatG: m.fatG,
        fiberG: m.fiberG,
        saveToLibrary: false,
      });
    } else if (bestFood) {
      const { gramWeight, unitLabel } = resolveServingGrams(bestFood.food, qty, unitHint);
      const m = computeMacrosForGrams(bestFood.food, gramWeight);
      candidates.push({
        id: `cand-food-${baseTs}-${idx}`,
        rawPhrase: clause,
        matchType: 'db_food',
        confidence: bestFood.score,
        foodId: bestFood.food.id,
        displayName: bestFood.food.name,
        quantity: qty,
        unitLabel,
        gramWeight: m.gramWeight,
        kcal: m.kcal,
        proteinG: m.proteinG,
        carbsG: m.carbsG,
        fatG: m.fatG,
        fiberG: m.fiberG,
        saveToLibrary: false,
      });
    } else {
      candidates.push({
        id: `cand-unmatched-${baseTs}-${idx}`,
        rawPhrase: clause,
        matchType: 'unmatched',
        confidence: 0,
        displayName: foodPhrase || clause,
        quantity: qty,
        unitLabel: unitHint ?? 'serving',
        gramWeight: 100,
        kcal: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
        saveToLibrary: true,
      });
    }
  }

  return {
    source: 'dictate',
    transcriptOrHint: cleaned,
    candidates,
    usedLlm: false,
    suggestedMealName: candidates.length >= 2 ? suggestMealNameFromCandidates(candidates) : null,
  };
}

function cleanShortFoodLabel(name: string): string {
  return name
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Generates a concise default CompositeMeal name from resolved candidates (e.g. "Eggs, Chicken Breast & White Rice").
 */
export function suggestMealNameFromCandidates(
  candidates: ResolvedFoodCandidate[],
  mealSlot?: MealSlot
): string {
  const labels = candidates
    .map((c) => cleanShortFoodLabel(c.displayName || c.rawPhrase))
    .filter(Boolean);
  const unique = Array.from(new Set(labels));

  if (unique.length === 0) {
    return mealSlot ? `${MEAL_SLOT_META[mealSlot].label} Meal` : 'Dictated Meal';
  }
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} & ${unique[1]}`;
  if (unique.length === 3) return `${unique[0]}, ${unique[1]} & ${unique[2]}`;
  return `${unique[0]}, ${unique[1]} + ${unique.length - 2} more`;
}

function buildCapturedFoodItem(params: {
  candidate: ResolvedFoodCandidate;
  foodId: string;
  nowIso: string;
}): FoodItem {
  const { candidate, foodId, nowIso } = params;
  const grams = Math.max(1, candidate.gramWeight || 100);
  const scaleTo100 = 100 / grams;
  return {
    id: foodId,
    name: candidate.displayName.trim() || 'Captured Food',
    aliases: [],
    brand: null,
    category: 'other',
    prepState: 'prepared',
    barcode: null,
    photoUrl: candidate.photoUrl ?? null,
    source: candidate.matchType === 'llm_estimate' ? 'llm' : 'user',
    externalId: null,
    kcalPer100g: Math.round(candidate.kcal * scaleTo100),
    proteinPer100g: Number((candidate.proteinG * scaleTo100).toFixed(1)),
    carbsPer100g: Number((candidate.carbsG * scaleTo100).toFixed(1)),
    fatPer100g: Number((candidate.fatG * scaleTo100).toFixed(1)),
    fiberPer100g: Number((candidate.fiberG * scaleTo100).toFixed(1)),
    isFavorite: false,
    useCount: 1,
    lastUsedAt: nowIso,
    servings: [
      {
        id: `${foodId}-srv-1`,
        foodId,
        label: candidate.unitLabel || '1 serving',
        gramWeight: grams,
        isDefault: true,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Converts a confirmed ResolvedFoodCandidate into a FoodLogEntry (and optionally a new FoodItem to save to the library).
 */
export function candidateToLogAndFood(params: {
  candidate: ResolvedFoodCandidate;
  loggedDate: string;
  mealSlot: MealSlot;
  index: number;
}): { logEntry: FoodLogEntry; newFood: FoodItem | null } {
  const { candidate, loggedDate, mealSlot, index } = params;
  const nowIso = new Date().toISOString();
  const ts = Date.now();

  let foodId = candidate.foodId ?? null;
  let newFood: FoodItem | null = null;

  if (candidate.saveToLibrary && !foodId && !candidate.mealId) {
    foodId = `food-captured-${ts}-${index}`;
    newFood = buildCapturedFoodItem({ candidate, foodId, nowIso });
  }

  const logEntry: FoodLogEntry = {
    id: `fl-cap-${ts}-${index}`,
    loggedDate,
    loggedAt: nowIso,
    mealSlot,
    foodId,
    mealId: candidate.mealId ?? null,
    displayName: candidate.displayName.trim() || 'Logged Food',
    quantity: candidate.quantity || 1,
    unitLabel: candidate.unitLabel || 'serving',
    gramWeight: candidate.gramWeight || null,
    kcal: Math.round(candidate.kcal),
    proteinG: Number(candidate.proteinG.toFixed(1)),
    carbsG: Number(candidate.carbsG.toFixed(1)),
    fatG: Number(candidate.fatG.toFixed(1)),
    fiberG: Number(candidate.fiberG.toFixed(1)),
    isEstimated: candidate.matchType === 'llm_estimate' || candidate.matchType === 'unmatched',
    notes: candidate.rawPhrase ? `Captured: ${candidate.rawPhrase}` : null,
  };

  return { logEntry, newFood };
}

/**
 * Bundles confirmed candidates into a saved CompositeMeal (auto-creating any missing FoodItem entries
 * required for meal_ingredients) and a single FoodLogEntry referencing that meal.
 */
export function candidatesToMealAndEntries(params: {
  candidates: ResolvedFoodCandidate[];
  mealName: string;
  loggedDate: string;
  mealSlot: MealSlot;
  existingMeals: CompositeMeal[];
  transcriptOrHint?: string;
}): {
  newFoods: FoodItem[];
  meal: CompositeMeal;
  logEntry: FoodLogEntry;
} {
  const { candidates, mealName, loggedDate, mealSlot, existingMeals, transcriptOrHint } = params;
  const nowIso = new Date().toISOString();
  const ts = Date.now();
  const mealId = `meal-cap-${ts}`;
  const cleanName = mealName.trim() || suggestMealNameFromCandidates(candidates, mealSlot);

  const newFoods: FoodItem[] = [];
  const ingredients: MealIngredient[] = [];

  for (const [idx, cand] of candidates.entries()) {
    const qty = cand.quantity || 1;
    const grams = Math.max(1, cand.gramWeight || 100);

    if (cand.foodId) {
      ingredients.push({
        id: `${mealId}-ing-${ingredients.length + 1}`,
        mealId,
        foodId: cand.foodId,
        servingId: null,
        quantity: qty,
        gramWeight: grams,
      });
    } else if (cand.mealId) {
      const existingMeal = existingMeals.find((m) => m.id === cand.mealId);
      if (existingMeal && existingMeal.ingredients.length > 0) {
        const scale = qty / Math.max(0.1, existingMeal.servingsYield || 1);
        for (const ing of existingMeal.ingredients) {
          ingredients.push({
            id: `${mealId}-ing-${ingredients.length + 1}`,
            mealId,
            foodId: ing.foodId,
            servingId: ing.servingId ?? null,
            quantity: Number((ing.quantity * scale).toFixed(2)),
            gramWeight: Math.max(1, Number((ing.gramWeight * scale).toFixed(1))),
          });
        }
      } else {
        const newFoodId = `food-captured-${ts}-${idx}`;
        newFoods.push(buildCapturedFoodItem({ candidate: cand, foodId: newFoodId, nowIso }));
        ingredients.push({
          id: `${mealId}-ing-${ingredients.length + 1}`,
          mealId,
          foodId: newFoodId,
          servingId: null,
          quantity: qty,
          gramWeight: grams,
        });
      }
    } else {
      const newFoodId = `food-captured-${ts}-${idx}`;
      newFoods.push(buildCapturedFoodItem({ candidate: cand, foodId: newFoodId, nowIso }));
      ingredients.push({
        id: `${mealId}-ing-${ingredients.length + 1}`,
        mealId,
        foodId: newFoodId,
        servingId: null,
        quantity: qty,
        gramWeight: grams,
      });
    }
  }

  const totalKcal = Math.round(candidates.reduce((sum, c) => sum + (c.kcal || 0), 0));
  const totalProtein = Number(
    candidates.reduce((sum, c) => sum + (c.proteinG || 0), 0).toFixed(1)
  );
  const totalCarbs = Number(
    candidates.reduce((sum, c) => sum + (c.carbsG || 0), 0).toFixed(1)
  );
  const totalFat = Number(candidates.reduce((sum, c) => sum + (c.fatG || 0), 0).toFixed(1));
  const totalFiber = Number(
    candidates.reduce((sum, c) => sum + (c.fiberG || 0), 0).toFixed(1)
  );
  const totalGrams = Math.round(candidates.reduce((sum, c) => sum + (c.gramWeight || 0), 0));
  const isEstimated = candidates.some(
    (c) => c.matchType === 'llm_estimate' || c.matchType === 'unmatched'
  );
  const noteText = transcriptOrHint?.trim() ? `Captured: ${transcriptOrHint.trim()}` : null;

  const meal: CompositeMeal = {
    id: mealId,
    name: cleanName,
    notes: noteText,
    servingsYield: 1,
    isFavorite: false,
    useCount: 0,
    lastUsedAt: null,
    ingredients,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const logEntry: FoodLogEntry = {
    id: `fl-cap-meal-${ts}`,
    loggedDate,
    loggedAt: nowIso,
    mealSlot,
    foodId: null,
    mealId: meal.id,
    displayName: meal.name,
    quantity: 1,
    unitLabel: 'serving',
    gramWeight: totalGrams > 0 ? totalGrams : null,
    kcal: totalKcal,
    proteinG: totalProtein,
    carbsG: totalCarbs,
    fatG: totalFat,
    fiberG: totalFiber,
    isEstimated,
    notes: noteText,
  };

  return { newFoods, meal, logEntry };
}
