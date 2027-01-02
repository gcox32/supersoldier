import type {
  ActivityLevel,
  BiometricSex,
  CompositeMeal,
  DailyNutritionTarget,
  FoodCategory,
  FoodItem,
  FoodLogEntry,
  FoodServing,
  MacroPreset,
  MealSlot,
  NutritionGoalMode,
  NutritionProfile,
  ScheduledWorkout,
  WorkoutSession,
} from './types';
import type { BiometricSummary } from './biometrics';
import { getReadingHistory, toCanonicalValue } from './biometrics';
import type { BiometricReading } from './types';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, { multiplier: number; label: string; description: string }> = {
  sedentary: { multiplier: 1.2, label: 'Sedentary', description: 'Desk job, minimal walking' },
  light: { multiplier: 1.375, label: 'Lightly Active', description: 'Light daily movement + 2–3 workouts/wk' },
  moderate: { multiplier: 1.55, label: 'Moderately Active', description: 'Active lifestyle + 4–5 hard sessions/wk' },
  very_active: { multiplier: 1.725, label: 'Very Active', description: 'Physical job or high-volume training' },
};

export const GOAL_MODE_META: Record<
  NutritionGoalMode,
  { label: string; description: string; defaultWeeklyRateLbs: number; defaultProteinGPerLb: number }
> = {
  cut: {
    label: 'Cut (Fat Loss)',
    description: 'Calorie deficit with elevated protein to preserve lean mass',
    defaultWeeklyRateLbs: -0.75,
    defaultProteinGPerLb: 1.05,
  },
  maintain: {
    label: 'Maintain / Recomp',
    description: 'Hold bodyweight steady while improving body composition',
    defaultWeeklyRateLbs: 0,
    defaultProteinGPerLb: 1.0,
  },
  lean_bulk: {
    label: 'Lean Bulk',
    description: 'Controlled surplus for steady lean mass gain',
    defaultWeeklyRateLbs: 0.5,
    defaultProteinGPerLb: 0.95,
  },
  bulk: {
    label: 'Aggressive Bulk',
    description: 'Larger surplus for rapid strength & mass gain',
    defaultWeeklyRateLbs: 0.9,
    defaultProteinGPerLb: 0.9,
  },
};

export const MACRO_PRESET_META: Record<
  MacroPreset,
  { label: string; description: string; proteinGPerLb: number; fatGPerLb: number }
> = {
  balanced: {
    label: 'Balanced Strength',
    description: '1.0 g/lb protein · 0.32 g/lb fat · carbs fill',
    proteinGPerLb: 1.0,
    fatGPerLb: 0.32,
  },
  high_carb: {
    label: 'High-Carb Training',
    description: '0.95 g/lb protein · 0.27 g/lb fat · max glycogen',
    proteinGPerLb: 0.95,
    fatGPerLb: 0.27,
  },
  lower_carb: {
    label: 'Lower-Carb',
    description: '1.05 g/lb protein · 0.42 g/lb fat · moderate carbs',
    proteinGPerLb: 1.05,
    fatGPerLb: 0.42,
  },
  custom: {
    label: 'Custom Overrides',
    description: 'Use manual g/lb or exact gram overrides',
    proteinGPerLb: 1.0,
    fatGPerLb: 0.32,
  },
};

export const MEAL_SLOT_META: Record<MealSlot, { label: string; shortLabel: string; order: number }> = {
  breakfast: { label: 'Breakfast', shortLabel: 'Breakfast', order: 0 },
  lunch: { label: 'Lunch', shortLabel: 'Lunch', order: 1 },
  dinner: { label: 'Dinner', shortLabel: 'Dinner', order: 2 },
  peri_workout: { label: 'Pre / Post Workout', shortLabel: 'Peri-Workout', order: 3 },
  snack: { label: 'Snacks', shortLabel: 'Snack', order: 4 },
};

export const MEAL_SLOT_ORDER: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'peri_workout', 'snack'];

export function defaultMealSlotForTimeOfDay(date: Date = new Date()): MealSlot {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 21) return 'dinner';
  return 'snack';
}

export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  protein: 'Protein',
  carb: 'Carbs & Grains',
  fat: 'Healthy Fats',
  dairy: 'Dairy',
  fruit: 'Fruit',
  vegetable: 'Vegetables',
  supplement: 'Supplements',
  beverage: 'Beverages',
  other: 'Other',
};

export const DEFAULT_NUTRITION_PROFILE: NutritionProfile = {
  id: 'default',
  birthDate: '1995-01-01',
  activityLevel: 'moderate',
  goalMode: 'lean_bulk',
  weeklyRateLbs: 0.5,
  macroPreset: 'balanced',
  proteinGPerLb: 1.0,
  fatGPerLb: 0.32,
  trainingDayKcalDelta: 0,
  customKcalOverride: null,
  customProteinOverride: null,
  customCarbsOverride: null,
  customFatOverride: null,
  updatedAt: new Date(0).toISOString(),
};

export const GRAMS_PER_OZ = 28.349523125;
export const GRAMS_PER_LB = 453.59237;

export function toLocalDateKey(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return toLocalDateKey(dt);
}

export function calculateAgeYears(birthDate: string, now: Date = new Date()): number {
  const parts = birthDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 30;
  const [y, m, d] = parts;
  let age = now.getFullYear() - y;
  const monthDiff = now.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < d)) {
    age -= 1;
  }
  return Math.max(14, Math.min(100, age));
}

export interface ComputedNutritionTargets {
  formulaUsed: 'katch_mcardle' | 'mifflin_st_jeor';
  weightLbsUsed: number;
  heightInUsed: number;
  ageYears: number;
  sex: BiometricSex;
  bodyFatPctUsed: number | null;
  leanBodyMassLbs: number | null;
  bmr: number;
  activityMultiplier: number;
  tdee: number;
  goalDeltaKcal: number;
  trainingDayDeltaKcal: number;
  isTrainingDay: boolean;
  targetKcal: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  usedFallbackBiometrics: boolean;
}

/**
 * Layer 1 Math Engine:
 * Biometrics (weight, height, optional BF%/LBM) + Profile (age, sex, NEAT, goal) -> Daily kcal & P/C/F targets.
 */
export function calculateNutritionTargets(params: {
  profile: NutritionProfile;
  biometricSummary: BiometricSummary;
  sex: BiometricSex;
  isTrainingDay?: boolean;
  now?: Date;
}): ComputedNutritionTargets {
  const { profile, biometricSummary, sex, isTrainingDay = false, now = new Date() } = params;

  const weightFromBio = biometricSummary.rollingWeightLbs;
  const heightReading = biometricSummary.latestByKey.height;
  const heightFromBio = heightReading ? toCanonicalValue(heightReading) : null;

  const usedFallbackBiometrics = weightFromBio == null || heightFromBio == null;
  const weightLbsUsed = weightFromBio ?? 175;
  const heightInUsed = heightFromBio ?? 70;
  const ageYears = calculateAgeYears(profile.birthDate, now);

  const bodyFatPctUsed = biometricSummary.estimatedBodyFatPct;
  const leanBodyMassLbs = biometricSummary.leanBodyMassLbs;

  const weightKg = weightLbsUsed * 0.45359237;
  const heightCm = heightInUsed * 2.54;

  // Prefer Katch-McArdle when LBM is known; otherwise Mifflin-St Jeor
  let bmrRaw: number;
  let formulaUsed: 'katch_mcardle' | 'mifflin_st_jeor';
  if (leanBodyMassLbs != null && leanBodyMassLbs > 60) {
    const lbmKg = leanBodyMassLbs * 0.45359237;
    bmrRaw = 370 + 21.6 * lbmKg;
    formulaUsed = 'katch_mcardle';
  } else {
    bmrRaw =
      sex === 'female'
        ? 10 * weightKg + 6.25 * heightCm - 5 * ageYears - 161
        : 10 * weightKg + 6.25 * heightCm - 5 * ageYears + 5;
    formulaUsed = 'mifflin_st_jeor';
  }

  const bmr = Math.round(bmrRaw);
  const activityMultiplier = ACTIVITY_MULTIPLIERS[profile.activityLevel]?.multiplier ?? 1.55;
  const tdee = Math.round(bmr * activityMultiplier);

  // Weekly rate -> daily kcal delta (~3500 kcal / lb -> 500 kcal/day per lb/wk)
  const rawGoalDelta =
    profile.goalMode === 'maintain' ? 0 : Math.round((profile.weeklyRateLbs * 3500) / 7);
  // Clamp aggressive deficits/surpluses safely
  const maxSafeDeficit = -Math.round((weightLbsUsed * 0.01 * 3500) / 7); // max -1% BW/wk
  const goalDeltaKcal =
    profile.goalMode === 'cut'
      ? Math.max(maxSafeDeficit, Math.min(-150, rawGoalDelta))
      : profile.goalMode === 'maintain'
        ? 0
        : Math.max(100, Math.min(700, rawGoalDelta));

  const trainingDayDeltaKcal = isTrainingDay ? profile.trainingDayKcalDelta : 0;

  const safeFloor = Math.max(1200, Math.round(bmr * 0.9));
  const computedKcal = Math.max(safeFloor, tdee + goalDeltaKcal + trainingDayDeltaKcal);
  const targetKcal =
    profile.customKcalOverride != null && profile.customKcalOverride > 0
      ? Math.round(profile.customKcalOverride)
      : computedKcal;

  // Priority-ordered Macro Allocation: Protein -> Fat (with 0.25 g/lb floor) -> Carbs fill remainder
  const proteinAnchorLbs =
    bodyFatPctUsed != null && bodyFatPctUsed > 24 && leanBodyMassLbs != null
      ? leanBodyMassLbs * 1.15
      : weightLbsUsed;
  const computedProteinG = Math.round(proteinAnchorLbs * Math.max(0.6, profile.proteinGPerLb));
  const targetProteinG =
    profile.customProteinOverride != null && profile.customProteinOverride >= 0
      ? Math.round(profile.customProteinOverride)
      : computedProteinG;

  const minFatFloorG = Math.round(weightLbsUsed * 0.25);
  const computedFatG = Math.max(minFatFloorG, Math.round(weightLbsUsed * Math.max(0.2, profile.fatGPerLb)));
  const targetFatG =
    profile.customFatOverride != null && profile.customFatOverride >= 0
      ? Math.round(profile.customFatOverride)
      : computedFatG;

  const remainingKcalForCarbs = targetKcal - targetProteinG * 4 - targetFatG * 9;
  const computedCarbsG = Math.max(0, Math.round(remainingKcalForCarbs / 4));
  const targetCarbsG =
    profile.customCarbsOverride != null && profile.customCarbsOverride >= 0
      ? Math.round(profile.customCarbsOverride)
      : computedCarbsG;

  const totalMacroKcal = Math.max(1, targetProteinG * 4 + targetCarbsG * 4 + targetFatG * 9);

  return {
    formulaUsed,
    weightLbsUsed: Number(weightLbsUsed.toFixed(1)),
    heightInUsed: Number(heightInUsed.toFixed(1)),
    ageYears,
    sex,
    bodyFatPctUsed,
    leanBodyMassLbs,
    bmr,
    activityMultiplier,
    tdee,
    goalDeltaKcal,
    trainingDayDeltaKcal,
    isTrainingDay,
    targetKcal,
    targetProteinG,
    targetCarbsG,
    targetFatG,
    proteinPct: Math.round(((targetProteinG * 4) / totalMacroKcal) * 100),
    carbsPct: Math.round(((targetCarbsG * 4) / totalMacroKcal) * 100),
    fatPct: Math.round(((targetFatG * 9) / totalMacroKcal) * 100),
    usedFallbackBiometrics,
  };
}

export function resolveTargetsForDate(params: {
  dateKey: string;
  snapshots: DailyNutritionTarget[];
  liveTargets: ComputedNutritionTargets;
  todayKey?: string;
}): { targets: ComputedNutritionTargets; isSnapshot: boolean } {
  const { dateKey, snapshots, liveTargets, todayKey = toLocalDateKey() } = params;
  // Always use live targets for today and future dates so profile/weight updates take effect immediately
  if (dateKey >= todayKey) {
    return { targets: liveTargets, isSnapshot: false };
  }
  const snap = snapshots.find((s) => s.targetDate === dateKey);
  if (!snap) {
    return { targets: liveTargets, isSnapshot: false };
  }
  const totalKcal = Math.max(
    1,
    snap.targetProteinG * 4 + snap.targetCarbsG * 4 + snap.targetFatG * 9
  );
  return {
    isSnapshot: true,
    targets: {
      ...liveTargets,
      weightLbsUsed: snap.weightLbsUsed,
      bmr: snap.bmr,
      tdee: snap.tdee,
      isTrainingDay: snap.isTrainingDay,
      targetKcal: snap.targetKcal,
      targetProteinG: snap.targetProteinG,
      targetCarbsG: snap.targetCarbsG,
      targetFatG: snap.targetFatG,
      proteinPct: Math.round(((snap.targetProteinG * 4) / totalKcal) * 100),
      carbsPct: Math.round(((snap.targetCarbsG * 4) / totalKcal) * 100),
      fatPct: Math.round(((snap.targetFatG * 9) / totalKcal) * 100),
    },
  };
}

export function isDateTrainingDay(
  dateKey: string,
  scheduledWorkouts: ScheduledWorkout[],
  sessions: WorkoutSession[]
): boolean {
  if (scheduledWorkouts.some((w) => w.scheduledDate === dateKey)) return true;
  return sessions.some((s) => toLocalDateKey(new Date(s.startedAt)) === dateKey);
}

// ============================================================================
// Layer 2: Unit Translation, Meal Macro Resolution & Frecency Autocomplete
// ============================================================================

export interface ResolvedMacros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  gramWeight: number;
}

export function computeMacrosForGrams(food: FoodItem, gramWeight: number): ResolvedMacros {
  const factor = Math.max(0, gramWeight) / 100;
  return {
    kcal: Math.round(food.kcalPer100g * factor),
    proteinG: Number((food.proteinPer100g * factor).toFixed(1)),
    carbsG: Number((food.carbsPer100g * factor).toFixed(1)),
    fatG: Number((food.fatPer100g * factor).toFixed(1)),
    fiberG: Number(((food.fiberPer100g ?? 0) * factor).toFixed(1)),
    gramWeight: Number(Math.max(0, gramWeight).toFixed(1)),
  };
}

export interface ServingOption {
  id: string; // serving.id or '__g' | '__oz'
  label: string;
  gramWeight: number;
  isDefault: boolean;
}

export function getServingOptionsForFood(food: FoodItem): ServingOption[] {
  const custom: ServingOption[] = food.servings.map((s: FoodServing) => ({
    id: s.id,
    label: s.label,
    gramWeight: s.gramWeight,
    isDefault: Boolean(s.isDefault),
  }));
  const hasDefault = custom.some((s) => s.isDefault);
  return [
    ...custom,
    { id: '__oz', label: 'oz (28.3g)', gramWeight: GRAMS_PER_OZ, isDefault: !hasDefault && food.category === 'protein' },
    { id: '__g', label: 'g (grams)', gramWeight: 1, isDefault: !hasDefault && food.category !== 'protein' },
  ];
}

export function computeMealMacros(
  meal: CompositeMeal,
  foodsById: Map<string, FoodItem>,
  servingsEaten = 1
): ResolvedMacros {
  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let fiberG = 0;
  let gramWeight = 0;

  const scale = servingsEaten / Math.max(0.1, meal.servingsYield || 1);
  for (const ing of meal.ingredients) {
    const food = foodsById.get(ing.foodId);
    if (!food) continue;
    const m = computeMacrosForGrams(food, ing.gramWeight * scale);
    kcal += m.kcal;
    proteinG += m.proteinG;
    carbsG += m.carbsG;
    fatG += m.fatG;
    fiberG += m.fiberG;
    gramWeight += m.gramWeight;
  }

  return {
    kcal: Math.round(kcal),
    proteinG: Number(proteinG.toFixed(1)),
    carbsG: Number(carbsG.toFixed(1)),
    fatG: Number(fatG.toFixed(1)),
    fiberG: Number(fiberG.toFixed(1)),
    gramWeight: Number(gramWeight.toFixed(1)),
  };
}

export interface AutocompleteCandidate {
  kind: 'food' | 'meal';
  id: string;
  name: string;
  subtitle: string;
  previewKcal: number;
  previewProteinG: number;
  previewCarbsG: number;
  previewFatG: number;
  score: number;
  food?: FoodItem;
  meal?: CompositeMeal;
}

function frecencyScore(useCount: number, lastUsedAt?: string | null, isFavorite?: boolean, now: Date = new Date()): number {
  let score = Math.min(40, useCount * 3);
  if (isFavorite) score += 25;
  if (lastUsedAt) {
    const days = Math.max(0, (now.getTime() - new Date(lastUsedAt).getTime()) / 86_400_000);
    if (days <= 1) score += 30;
    else if (days <= 7) score += 18;
    else if (days <= 30) score += 8;
  }
  return score;
}

/**
 * Autocomplete across personal Foods and Composite Meals, ranked by match quality + frecency.
 */
export function searchFoodsAndMeals(
  query: string,
  foods: FoodItem[],
  meals: CompositeMeal[],
  limit = 12,
  now: Date = new Date()
): AutocompleteCandidate[] {
  const q = query.trim().toLowerCase();
  const foodsById = new Map(foods.map((f) => [f.id, f]));
  const results: AutocompleteCandidate[] = [];

  for (const meal of meals) {
    const nameLower = meal.name.toLowerCase();
    let matchBonus = 0;
    if (!q) {
      matchBonus = 10;
    } else if (nameLower === q) {
      matchBonus = 120;
    } else if (nameLower.startsWith(q)) {
      matchBonus = 90;
    } else if (nameLower.includes(q)) {
      matchBonus = 60;
    } else {
      continue;
    }

    const perServing = computeMealMacros(meal, foodsById, 1);
    results.push({
      kind: 'meal',
      id: meal.id,
      name: meal.name,
      subtitle: `Saved Meal · ${meal.ingredients.length} items`,
      previewKcal: perServing.kcal,
      previewProteinG: perServing.proteinG,
      previewCarbsG: perServing.carbsG,
      previewFatG: perServing.fatG,
      score: matchBonus + frecencyScore(meal.useCount, meal.lastUsedAt, meal.isFavorite, now) + 8,
      meal,
    });
  }

  for (const food of foods) {
    const nameLower = food.name.toLowerCase();
    const brandLower = (food.brand ?? '').toLowerCase();
    const aliasesLower = food.aliases.map((a) => a.toLowerCase());

    let matchBonus = 0;
    if (!q) {
      matchBonus = 5;
    } else if (nameLower === q || aliasesLower.includes(q)) {
      matchBonus = 115;
    } else if (nameLower.startsWith(q) || aliasesLower.some((a) => a.startsWith(q))) {
      matchBonus = 85;
    } else if (nameLower.includes(q) || brandLower.includes(q) || aliasesLower.some((a) => a.includes(q))) {
      matchBonus = 55;
    } else {
      continue;
    }

    const defaultOpt = getServingOptionsForFood(food).find((o) => o.isDefault) ?? getServingOptionsForFood(food)[0];
    const preview = computeMacrosForGrams(food, defaultOpt.gramWeight);
    results.push({
      kind: 'food',
      id: food.id,
      name: food.name,
      subtitle: `${defaultOpt.label}${food.brand ? ` · ${food.brand}` : ''}`,
      previewKcal: preview.kcal,
      previewProteinG: preview.proteinG,
      previewCarbsG: preview.carbsG,
      previewFatG: preview.fatG,
      score: matchBonus + frecencyScore(food.useCount, food.lastUsedAt, food.isFavorite, now),
      food,
    });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

export interface DailyMacroTotals {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  entryCount: number;
}

export function sumDailyMacros(entries: FoodLogEntry[], dateKey?: string): DailyMacroTotals {
  const filtered = dateKey ? entries.filter((e) => e.loggedDate === dateKey) : entries;
  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let fiberG = 0;

  for (const e of filtered) {
    kcal += e.kcal;
    proteinG += e.proteinG;
    carbsG += e.carbsG;
    fatG += e.fatG;
    fiberG += e.fiberG ?? 0;
  }

  return {
    kcal: Math.round(kcal),
    proteinG: Number(proteinG.toFixed(1)),
    carbsG: Number(carbsG.toFixed(1)),
    fatG: Number(fatG.toFixed(1)),
    fiberG: Number(fiberG.toFixed(1)),
    entryCount: filtered.length,
  };
}

export type NutritionAdherence = 'none' | 'on_target' | 'under' | 'over';

export function getNutritionAdherence(consumedKcal: number, targetKcal: number): NutritionAdherence {
  if (consumedKcal <= 0 || targetKcal <= 0) return 'none';
  const ratio = consumedKcal / targetKcal;
  if (ratio >= 0.9 && ratio <= 1.1) return 'on_target';
  return ratio < 0.9 ? 'under' : 'over';
}

export interface AdaptiveTdeeCalibration {
  ready: boolean;
  loggedDaysCount: number;
  minDaysRequired: number;
  weightSpanDays: number;
  avgDailyIntakeKcal: number | null;
  weightChangeLbsPerWeek: number | null;
  estimatedTdee: number;
  observedTdee: number | null;
  suggestedDeltaKcal: number;
  status: 'insufficient_data' | 'aligned' | 'nudge_up' | 'nudge_down';
  explanation: string;
}

/**
 * Adaptive TDEE Calibration:
 * Compares 14-day logged calorie intake against actual weight trend from biometric_readings
 * using ~3,500 kcal/lb energy equivalence to infer true observed TDEE.
 */
export function computeAdaptiveTdeeCalibration(params: {
  foodLog: FoodLogEntry[];
  biometricReadings: BiometricReading[];
  estimatedTdee: number;
  windowDays?: number;
  now?: Date;
}): AdaptiveTdeeCalibration {
  const { foodLog, biometricReadings, estimatedTdee, windowDays = 14, now = new Date() } = params;
  const minDaysRequired = 7;

  const cutoffDateKey = shiftDateKey(toLocalDateKey(now), -(windowDays - 1));
  const dailyKcalMap = new Map<string, number>();
  for (const entry of foodLog) {
    if (entry.loggedDate < cutoffDateKey) continue;
    dailyKcalMap.set(entry.loggedDate, (dailyKcalMap.get(entry.loggedDate) ?? 0) + entry.kcal);
  }

  // Only count days with meaningful logging (>= 800 kcal) so half-logged days don't skew TDEE
  const validDayKcals = Array.from(dailyKcalMap.values()).filter((k) => k >= 800);
  const loggedDaysCount = validDayKcals.length;

  const cutoffMs = now.getTime() - windowDays * 86_400_000;
  const weightHist = getReadingHistory(biometricReadings, 'weight').filter(
    (r) => new Date(r.measuredAt).getTime() >= cutoffMs
  );

  let weightSpanDays = 0;
  let weightChangeLbsPerWeek: number | null = null;
  if (weightHist.length >= 2) {
    const first = weightHist[0];
    const last = weightHist[weightHist.length - 1];
    weightSpanDays = Math.round(
      (new Date(last.measuredAt).getTime() - new Date(first.measuredAt).getTime()) / 86_400_000
    );
    if (weightSpanDays >= 7) {
      // Compare median of first half vs second half to damp water-weight noise
      const mid = Math.max(1, Math.floor(weightHist.length / 2));
      const medianOf = (arr: number[]) => {
        const s = [...arr].sort((a, b) => a - b);
        const m = Math.floor(s.length / 2);
        return s.length % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2;
      };
      const startW = medianOf(weightHist.slice(0, mid).map(toCanonicalValue));
      const endW = medianOf(weightHist.slice(mid).map(toCanonicalValue));
      weightChangeLbsPerWeek = Number((((endW - startW) / weightSpanDays) * 7).toFixed(2));
    }
  }

  const avgDailyIntakeKcal =
    loggedDaysCount > 0
      ? Math.round(validDayKcals.reduce((a, b) => a + b, 0) / loggedDaysCount)
      : null;

  if (loggedDaysCount < minDaysRequired || weightChangeLbsPerWeek == null || avgDailyIntakeKcal == null) {
    return {
      ready: false,
      loggedDaysCount,
      minDaysRequired,
      weightSpanDays,
      avgDailyIntakeKcal,
      weightChangeLbsPerWeek,
      estimatedTdee,
      observedTdee: null,
      suggestedDeltaKcal: 0,
      status: 'insufficient_data',
      explanation: `Log at least ${minDaysRequired} full nutrition days (${loggedDaysCount}/${minDaysRequired}) and weigh-ins spanning 7+ days (${weightSpanDays}/7d) to unlock adaptive TDEE calibration.`,
    };
  }

  // Observed TDEE = avg intake - daily energy stored/lost
  const dailyEnergyBalance = (weightChangeLbsPerWeek * 3500) / 7;
  const observedTdee = Math.round(avgDailyIntakeKcal - dailyEnergyBalance);
  const rawDelta = observedTdee - estimatedTdee;
  const suggestedDeltaKcal = Math.max(-400, Math.min(400, Math.round(rawDelta / 25) * 25));

  if (Math.abs(suggestedDeltaKcal) < 100) {
    return {
      ready: true,
      loggedDaysCount,
      minDaysRequired,
      weightSpanDays,
      avgDailyIntakeKcal,
      weightChangeLbsPerWeek,
      estimatedTdee,
      observedTdee,
      suggestedDeltaKcal,
      status: 'aligned',
      explanation: `Formula TDEE (${estimatedTdee} kcal) closely matches your observed expenditure (${observedTdee} kcal across ${loggedDaysCount} logged days). No adjustment needed.`,
    };
  }

  const direction = suggestedDeltaKcal > 0 ? 'nudge_up' : 'nudge_down';
  return {
    ready: true,
    loggedDaysCount,
    minDaysRequired,
    weightSpanDays,
    avgDailyIntakeKcal,
    weightChangeLbsPerWeek,
    estimatedTdee,
    observedTdee,
    suggestedDeltaKcal,
    status: direction,
    explanation:
      direction === 'nudge_up'
        ? `Observed TDEE (${observedTdee} kcal) is running higher than formula (${estimatedTdee} kcal) based on ${avgDailyIntakeKcal} kcal/day avg intake and ${weightChangeLbsPerWeek >= 0 ? '+' : ''}${weightChangeLbsPerWeek} lb/wk trend. Consider +${suggestedDeltaKcal} kcal/day.`
        : `Observed TDEE (${observedTdee} kcal) is running lower than formula (${estimatedTdee} kcal) based on ${avgDailyIntakeKcal} kcal/day avg intake and ${weightChangeLbsPerWeek >= 0 ? '+' : ''}${weightChangeLbsPerWeek} lb/wk trend. Consider ${suggestedDeltaKcal} kcal/day.`,
  };
}
