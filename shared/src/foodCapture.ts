import type {
  CompositeMeal,
  FoodCaptureResponse,
  FoodItem,
  FoodLogEntry,
  MealSlot,
  ResolvedFoodCandidate,
} from './types';
import { computeMacrosForGrams, computeMealMacros, GRAMS_PER_LB, GRAMS_PER_OZ } from './nutrition';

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

function scoreNameMatch(phrase: string, name: string, aliases: string[] = []): number {
  const p = phrase.toLowerCase().trim();
  const n = name.toLowerCase();
  const al = aliases.map((a) => a.toLowerCase());

  if (!p) return 0;
  if (n === p || al.includes(p)) return 1.0;
  if (n.startsWith(p) || al.some((a) => a.startsWith(p))) return 0.9;
  if (n.includes(p) || p.includes(n) || al.some((a) => a.length >= 2 && p.includes(a))) return 0.8;

  // Token overlap score
  const pTokens = p.split(/\s+/).filter((t) => t.length >= 2);
  const nTokens = new Set([...n.split(/[\s,()/]+/), ...al.flatMap((a) => a.split(/\s+/))]);
  if (pTokens.length === 0) return 0;
  const hits = pTokens.filter((t) => nTokens.has(t) || nTokens.has(t.replace(/s$/, ''))).length;
  const ratio = hits / pTokens.length;
  return ratio >= 0.6 ? ratio * 0.78 : 0;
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
      const s = scoreNameMatch(foodPhrase, meal.name);
      if (s >= 0.72 && (!bestMeal || s > bestMeal.score)) {
        bestMeal = { meal, score: s };
      }
    }

    // 2. Score foods
    let bestFood: { food: FoodItem; score: number } | null = null;
    for (const food of foods) {
      const s = scoreNameMatch(foodPhrase, food.name, food.aliases);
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
    const grams = Math.max(1, candidate.gramWeight || 100);
    const scaleTo100 = 100 / grams;
    foodId = `food-captured-${ts}-${index}`;
    newFood = {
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
