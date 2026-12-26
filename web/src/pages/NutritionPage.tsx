import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Camera,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Flame,
  Globe,
  Loader2,
  Mic,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Utensils,
  Zap,
} from 'lucide-react';
import {
  ACTIVITY_MULTIPLIERS,
  FOOD_CATEGORY_LABELS,
  GOAL_MODE_META,
  MACRO_PRESET_META,
  MEAL_SLOT_META,
  MEAL_SLOT_ORDER,
  calculateNutritionTargets,
  computeAdaptiveTdeeCalibration,
  computeBiometricSummary,
  computeMacrosForGrams,
  computeMealMacros,
  getServingOptionsForFood,
  isDateTrainingDay,
  resolveTargetsForDate,
  searchFoodsAndMeals,
  shiftDateKey,
  sumDailyMacros,
  toLocalDateKey,
  type ActivityLevel,
  type AutocompleteCandidate,
  type CompositeMeal,
  type FoodCategory,
  type FoodItem,
  type FoodLogEntry,
  type FoodPrepState,
  type MacroPreset,
  type MealIngredient,
  type MealSlot,
  type NutritionGoalMode,
  type NutritionProfile,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { Dropdown, type DropdownOption } from '../components/Dropdown';
import { FoodCaptureModal } from '../components/FoodCaptureModal';
import { searchOpenFoodFacts } from '../lib/externalFoods';

type SubTab = 'log' | 'library' | 'targets';

const MEAL_SLOT_OPTIONS: DropdownOption<MealSlot>[] = MEAL_SLOT_ORDER.map((slot) => ({
  value: slot,
  label: MEAL_SLOT_META[slot].label,
}));

const ACTIVITY_OPTIONS: DropdownOption<ActivityLevel>[] = (
  Object.keys(ACTIVITY_MULTIPLIERS) as ActivityLevel[]
).map((key) => ({
  value: key,
  label: `${ACTIVITY_MULTIPLIERS[key].label} (×${ACTIVITY_MULTIPLIERS[key].multiplier})`,
  description: ACTIVITY_MULTIPLIERS[key].description,
}));

const GOAL_OPTIONS: DropdownOption<NutritionGoalMode>[] = (
  Object.keys(GOAL_MODE_META) as NutritionGoalMode[]
).map((key) => ({
  value: key,
  label: GOAL_MODE_META[key].label,
  description: GOAL_MODE_META[key].description,
}));

const PRESET_OPTIONS: DropdownOption<MacroPreset>[] = (
  Object.keys(MACRO_PRESET_META) as MacroPreset[]
).map((key) => ({
  value: key,
  label: MACRO_PRESET_META[key].label,
  description: MACRO_PRESET_META[key].description,
}));

const CATEGORY_OPTIONS: DropdownOption<FoodCategory | 'all'>[] = [
  { value: 'all', label: 'All Categories' },
  ...(Object.keys(FOOD_CATEGORY_LABELS) as FoodCategory[]).map((c) => ({
    value: c,
    label: FOOD_CATEGORY_LABELS[c],
  })),
];

const FOOD_CATEGORY_ONLY_OPTIONS: DropdownOption<FoodCategory>[] = (
  Object.keys(FOOD_CATEGORY_LABELS) as FoodCategory[]
).map((c) => ({
  value: c,
  label: FOOD_CATEGORY_LABELS[c],
}));

const PREP_STATE_OPTIONS: DropdownOption<FoodPrepState>[] = [
  { value: 'cooked', label: 'Cooked' },
  { value: 'raw', label: 'Raw / Dry' },
  { value: 'prepared', label: 'Prepared / Packaged' },
];

export function NutritionPage() {
  const {
    data,
    upsertNutritionProfile,
    upsertFood,
    deleteFood,
    upsertMeal,
    deleteMeal,
    addFoodLogEntries,
    deleteFoodLogEntry,
    copyFoodLogFromDate,
  } = useStore();

  const [subTab, setSubTab] = useState<SubTab>('log');
  const [selectedDate, setSelectedDate] = useState<string>(() => toLocalDateKey());

  const foodsById = useMemo(() => new Map(data.foods.map((f) => [f.id, f])), [data.foods]);

  const biometricSummary = useMemo(
    () =>
      computeBiometricSummary(
        data.biometricReadings,
        data.biometricTargets,
        data.sessions,
        data.exercises
      ),
    [data.biometricReadings, data.biometricTargets, data.sessions, data.exercises]
  );

  const trainingDay = useMemo(
    () => isDateTrainingDay(selectedDate, data.scheduledWorkouts, data.sessions),
    [selectedDate, data.scheduledWorkouts, data.sessions]
  );

  const { targets: computedTargets, isSnapshot: isHistoricalSnapshot } = useMemo(() => {
    const live = calculateNutritionTargets({
      profile: data.nutritionProfile,
      biometricSummary,
      sex: data.biometricTargets.sex,
      isTrainingDay: trainingDay,
    });
    return resolveTargetsForDate({
      dateKey: selectedDate,
      snapshots: data.dailyNutritionTargets,
      liveTargets: live,
    });
  }, [
    data.nutritionProfile,
    data.dailyNutritionTargets,
    biometricSummary,
    data.biometricTargets.sex,
    trainingDay,
    selectedDate,
  ]);

  const dayEntries = useMemo(
    () => data.foodLog.filter((e) => e.loggedDate === selectedDate),
    [data.foodLog, selectedDate]
  );
  const dayTotals = useMemo(() => sumDailyMacros(dayEntries), [dayEntries]);

  // --- Quick-Add Autocomplete State ---
  const [query, setQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<AutocompleteCandidate | null>(null);
  const [portionQty, setPortionQty] = useState('1');
  const [selectedServingId, setSelectedServingId] = useState<string>('');
  const [mealSlot, setMealSlot] = useState<MealSlot>('lunch');
  const [explodeMeal, setExplodeMeal] = useState(false);

  // Quick Macro Escape Hatch & Capture Modal
  const [showQuickMacro, setShowQuickMacro] = useState(false);
  const [captureModalMode, setCaptureModalMode] = useState<'dictate' | 'photo' | null>(null);
  const [qmLabel, setQmLabel] = useState('');
  const [qmProtein, setQmProtein] = useState('');
  const [qmCarbs, setQmCarbs] = useState('');
  const [qmFat, setQmFat] = useState('');
  const [qmKcal, setQmKcal] = useState('');

  const suggestions = useMemo(
    () => searchFoodsAndMeals(query, data.foods, data.meals, 10),
    [query, data.foods, data.meals]
  );

  function selectCandidate(c: AutocompleteCandidate) {
    setSelectedCandidate(c);
    setQuery(c.name);
    setShowSuggestions(false);
    setPortionQty('1');
    if (c.kind === 'food' && c.food) {
      const opts = getServingOptionsForFood(c.food);
      const def = opts.find((o) => o.isDefault) ?? opts[0];
      setSelectedServingId(def.id);
    } else {
      setSelectedServingId('__meal_serving');
    }
  }

  const activeServingOptions = useMemo(() => {
    if (!selectedCandidate || selectedCandidate.kind !== 'food' || !selectedCandidate.food) return [];
    return getServingOptionsForFood(selectedCandidate.food);
  }, [selectedCandidate]);

  const livePreview = useMemo(() => {
    const qty = Math.max(0, parseFloat(portionQty) || 0);
    if (!selectedCandidate || qty <= 0) return null;

    if (selectedCandidate.kind === 'food' && selectedCandidate.food) {
      const opt =
        activeServingOptions.find((o) => o.id === selectedServingId) ?? activeServingOptions[0];
      if (!opt) return null;
      const grams = qty * opt.gramWeight;
      return {
        ...computeMacrosForGrams(selectedCandidate.food, grams),
        unitLabel: opt.label,
      };
    }

    if (selectedCandidate.kind === 'meal' && selectedCandidate.meal) {
      return {
        ...computeMealMacros(selectedCandidate.meal, foodsById, qty),
        unitLabel: qty === 1 ? 'serving' : 'servings',
      };
    }
    return null;
  }, [selectedCandidate, portionQty, selectedServingId, activeServingOptions, foodsById]);

  async function handleLogSelected(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCandidate || !livePreview) return;
    const qty = Math.max(0.01, parseFloat(portionQty) || 1);
    const nowIso = new Date().toISOString();
    const ts = Date.now();

    if (selectedCandidate.kind === 'food' && selectedCandidate.food) {
      const entry: FoodLogEntry = {
        id: `fl-${ts}`,
        loggedDate: selectedDate,
        loggedAt: nowIso,
        mealSlot,
        foodId: selectedCandidate.food.id,
        mealId: null,
        displayName: selectedCandidate.food.name,
        quantity: qty,
        unitLabel: livePreview.unitLabel,
        gramWeight: livePreview.gramWeight,
        kcal: livePreview.kcal,
        proteinG: livePreview.proteinG,
        carbsG: livePreview.carbsG,
        fatG: livePreview.fatG,
        fiberG: livePreview.fiberG,
        isEstimated: false,
      };
      await addFoodLogEntries([entry]);
    } else if (selectedCandidate.kind === 'meal' && selectedCandidate.meal) {
      const meal = selectedCandidate.meal;
      if (explodeMeal) {
        const scale = qty / Math.max(0.1, meal.servingsYield || 1);
        const entries: FoodLogEntry[] = meal.ingredients
          .map((ing, idx): FoodLogEntry | null => {
            const food = foodsById.get(ing.foodId);
            if (!food) return null;
            const resolved = computeMacrosForGrams(food, ing.gramWeight * scale);
            return {
              id: `fl-${ts}-${idx}`,
              loggedDate: selectedDate,
              loggedAt: nowIso,
              mealSlot,
              foodId: food.id,
              mealId: meal.id,
              displayName: food.name,
              quantity: Number((ing.quantity * scale).toFixed(2)),
              unitLabel: `${resolved.gramWeight}g`,
              gramWeight: resolved.gramWeight,
              kcal: resolved.kcal,
              proteinG: resolved.proteinG,
              carbsG: resolved.carbsG,
              fatG: resolved.fatG,
              fiberG: resolved.fiberG,
              isEstimated: false,
              notes: `From ${meal.name}`,
            };
          })
          .filter((x): x is FoodLogEntry => x !== null);
        await addFoodLogEntries(entries);
      } else {
        const entry: FoodLogEntry = {
          id: `fl-${ts}`,
          loggedDate: selectedDate,
          loggedAt: nowIso,
          mealSlot,
          foodId: null,
          mealId: meal.id,
          displayName: meal.name,
          quantity: qty,
          unitLabel: livePreview.unitLabel,
          gramWeight: livePreview.gramWeight,
          kcal: livePreview.kcal,
          proteinG: livePreview.proteinG,
          carbsG: livePreview.carbsG,
          fatG: livePreview.fatG,
          fiberG: livePreview.fiberG,
          isEstimated: false,
        };
        await addFoodLogEntries([entry]);
      }
    }

    setSelectedCandidate(null);
    setQuery('');
    setPortionQty('1');
  }

  async function handleLogQuickMacro(e: React.FormEvent) {
    e.preventDefault();
    const p = Math.max(0, parseFloat(qmProtein) || 0);
    const c = Math.max(0, parseFloat(qmCarbs) || 0);
    const f = Math.max(0, parseFloat(qmFat) || 0);
    const computed = Math.round(p * 4 + c * 4 + f * 9);
    const kcal = qmKcal ? Math.max(0, Math.round(parseFloat(qmKcal) || 0)) : computed;
    if (kcal <= 0 && p + c + f <= 0) return;

    const entry: FoodLogEntry = {
      id: `fl-qm-${Date.now()}`,
      loggedDate: selectedDate,
      loggedAt: new Date().toISOString(),
      mealSlot,
      foodId: null,
      mealId: null,
      displayName: qmLabel.trim() || 'Quick Macro Entry',
      quantity: 1,
      unitLabel: 'entry',
      gramWeight: null,
      kcal,
      proteinG: Number(p.toFixed(1)),
      carbsG: Number(c.toFixed(1)),
      fatG: Number(f.toFixed(1)),
      fiberG: null,
      isEstimated: true,
    };
    await addFoodLogEntries([entry]);
    setQmLabel('');
    setQmProtein('');
    setQmCarbs('');
    setQmFat('');
    setQmKcal('');
    setShowQuickMacro(false);
  }

  // --- Food Library & Meal Builder State ---
  const [libSearch, setLibSearch] = useState('');
  const [libCategory, setLibCategory] = useState<FoodCategory | 'all'>('all');
  const [extQuery, setExtQuery] = useState('');
  const [extSearching, setExtSearching] = useState(false);
  const [extResults, setExtResults] = useState<FoodItem[]>([]);
  const [extError, setExtError] = useState<string | null>(null);
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodCategory, setNewFoodCategory] = useState<FoodCategory>('protein');
  const [newFoodPrep, setNewFoodPrep] = useState<FoodPrepState>('cooked');
  const [newFoodAliases, setNewFoodAliases] = useState('');
  const [newFoodKcal, setNewFoodKcal] = useState('');
  const [newFoodProtein, setNewFoodProtein] = useState('');
  const [newFoodCarbs, setNewFoodCarbs] = useState('');
  const [newFoodFat, setNewFoodFat] = useState('');
  const [newServingLabel, setNewServingLabel] = useState('1 serving');
  const [newServingGrams, setNewServingGrams] = useState('100');

  // Meal Builder state
  const [mealName, setMealName] = useState('');
  const [mealYield, setMealYield] = useState('1');
  const [mealIngFoodId, setMealIngFoodId] = useState<string>(() => data.foods[0]?.id ?? '');
  const [mealIngGrams, setMealIngGrams] = useState('100');
  const [mealDraftIngredients, setMealDraftIngredients] = useState<MealIngredient[]>([]);

  const filteredFoods = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    return data.foods.filter((f) => {
      if (libCategory !== 'all' && f.category !== libCategory) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.aliases.some((a) => a.toLowerCase().includes(q)) ||
        (f.brand ?? '').toLowerCase().includes(q)
      );
    });
  }, [data.foods, libSearch, libCategory]);

  const foodDropdownOptions: DropdownOption<string>[] = useMemo(
    () =>
      data.foods.map((f) => ({
        value: f.id,
        label: f.name,
        description: `${f.kcalPer100g} kcal/100g`,
      })),
    [data.foods]
  );

  async function handleSearchExternal(e: React.FormEvent) {
    e.preventDefault();
    if (!extQuery.trim()) return;
    setExtSearching(true);
    setExtError(null);
    try {
      const hits = await searchOpenFoodFacts(extQuery, data.foods, 8);
      setExtResults(hits);
      if (hits.length === 0) {
        setExtError('No packaged foods matched that query or barcode.');
      }
    } catch {
      setExtError('Open Food Facts lookup failed — check network connection.');
    } finally {
      setExtSearching(false);
    }
  }

  async function handleCreateFood(e: React.FormEvent) {
    e.preventDefault();
    if (!newFoodName.trim()) return;
    const kcal = parseFloat(newFoodKcal) || 0;
    const protein = parseFloat(newFoodProtein) || 0;
    const carbs = parseFloat(newFoodCarbs) || 0;
    const fat = parseFloat(newFoodFat) || 0;
    const srvGrams = Math.max(1, parseFloat(newServingGrams) || 100);
    const id = `food-user-${Date.now()}`;
    const nowIso = new Date().toISOString();

    const food: FoodItem = {
      id,
      name: newFoodName.trim(),
      aliases: newFoodAliases
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      brand: null,
      category: newFoodCategory,
      prepState: newFoodPrep,
      barcode: null,
      photoUrl: null,
      source: 'user',
      externalId: null,
      kcalPer100g: kcal,
      proteinPer100g: protein,
      carbsPer100g: carbs,
      fatPer100g: fat,
      fiberPer100g: 0,
      isFavorite: false,
      useCount: 0,
      lastUsedAt: null,
      servings: [
        {
          id: `${id}-srv-1`,
          foodId: id,
          label: newServingLabel.trim() || `${srvGrams}g serving`,
          gramWeight: srvGrams,
          isDefault: true,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await upsertFood(food);
    setNewFoodName('');
    setNewFoodAliases('');
    setNewFoodKcal('');
    setNewFoodProtein('');
    setNewFoodCarbs('');
    setNewFoodFat('');
    setNewServingLabel('1 serving');
    setNewServingGrams('100');
  }

  function handleAddMealIngredient() {
    const food = foodsById.get(mealIngFoodId);
    const grams = parseFloat(mealIngGrams);
    if (!food || Number.isNaN(grams) || grams <= 0) return;
    setMealDraftIngredients((prev) => [
      ...prev,
      {
        id: `mi-draft-${Date.now()}-${prev.length}`,
        mealId: 'draft',
        foodId: food.id,
        servingId: null,
        quantity: 1,
        gramWeight: grams,
      },
    ]);
  }

  async function handleSaveMeal(e: React.FormEvent) {
    e.preventDefault();
    if (!mealName.trim() || mealDraftIngredients.length === 0) return;
    const id = `meal-user-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const meal: CompositeMeal = {
      id,
      name: mealName.trim(),
      notes: null,
      servingsYield: Math.max(0.5, parseFloat(mealYield) || 1),
      isFavorite: true,
      useCount: 0,
      lastUsedAt: null,
      ingredients: mealDraftIngredients.map((ing, idx) => ({
        ...ing,
        id: `${id}-ing-${idx + 1}`,
        mealId: id,
      })),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await upsertMeal(meal);
    setMealName('');
    setMealYield('1');
    setMealDraftIngredients([]);
  }

  // --- Targets & Profile Draft ---
  const [profileDraft, setProfileDraft] = useState<NutritionProfile>(data.nutritionProfile);

  const liveDraftTargets = useMemo(
    () =>
      calculateNutritionTargets({
        profile: profileDraft,
        biometricSummary,
        sex: data.biometricTargets.sex,
        isTrainingDay: trainingDay,
      }),
    [profileDraft, biometricSummary, data.biometricTargets.sex, trainingDay]
  );

  const adaptiveCalibration = useMemo(
    () =>
      computeAdaptiveTdeeCalibration({
        foodLog: data.foodLog,
        biometricReadings: data.biometricReadings,
        estimatedTdee: liveDraftTargets.tdee,
      }),
    [data.foodLog, data.biometricReadings, liveDraftTargets.tdee]
  );

  const biometricNutritionDirective = biometricSummary.directives.find(
    (d) => d.domain === 'nutrition' && d.suggestedGoalMode
  );

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    await upsertNutritionProfile(profileDraft);
  }

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tab Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#38BDF8]">
            PROJECT: REBIRTH // NUTRITION & FUELING
          </span>
          <h1 className="font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE]">
            Daily Fueling & Macros
          </h1>
        </div>

        <div className="flex rounded-lg border border-[#2E382E] bg-[#121612] p-1">
          {[
            { id: 'log' as const, label: 'Daily Log', icon: Utensils },
            { id: 'library' as const, label: 'Food DB & Meals', icon: Database },
            { id: 'targets' as const, label: 'Targets & Math', icon: Calculator },
          ].map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'targets') setProfileDraft(data.nutritionProfile);
                  setSubTab(item.id);
                }}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-xs uppercase transition cursor-pointer ${
                  active
                    ? 'bg-[#0E3A4D] text-[#67E8F9]'
                    : 'text-[#B3AA95] hover:text-[#EDE4CE]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ======================== TAB 1: DAILY LOG ======================== */}
      {subTab === 'log' && (
        <div className="space-y-6">
          {/* Date Bar + Training Day Status + Copy Yesterday */}
          <div className="ssr-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
                className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-1.5 text-[#B3AA95] hover:text-[#EDE4CE] cursor-pointer"
                aria-label="Previous day"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[140px] text-center font-mono text-sm font-semibold text-[#EDE4CE]">
                {selectedDate === toLocalDateKey() ? `Today · ${selectedDate}` : selectedDate}
              </span>
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
                className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-1.5 text-[#B3AA95] hover:text-[#EDE4CE] cursor-pointer"
                aria-label="Next day"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {selectedDate !== toLocalDateKey() && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(toLocalDateKey())}
                  className="ml-1 rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/50 px-2 py-1 font-mono text-[10px] uppercase text-[#67E8F9] cursor-pointer"
                >
                  Today
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isHistoricalSnapshot && (
                <span className="rounded border border-[#C5A059]/40 bg-[#3D3118]/30 px-2.5 py-1 font-mono text-[10px] uppercase text-[#E2C07A]">
                  Historical Snapshot ({computedTargets.weightLbsUsed} lb)
                </span>
              )}
              {trainingDay && (
                <span className="flex items-center gap-1 rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/50 px-2.5 py-1 font-mono text-[10px] uppercase text-[#67E8F9]">
                  <Zap className="h-3 w-3" /> Training Day
                  {computedTargets.trainingDayDeltaKcal > 0
                    ? ` (+${computedTargets.trainingDayDeltaKcal} kcal)`
                    : ''}
                </span>
              )}
              <button
                type="button"
                onClick={() => void copyFoodLogFromDate(shiftDateKey(selectedDate, -1), selectedDate)}
                className="flex items-center gap-1.5 rounded-lg border border-[#C5A059]/40 bg-[#3D3118]/30 px-3 py-1.5 font-mono text-[11px] uppercase text-[#E2C07A] hover:bg-[#3D3118]/50 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Copy Yesterday
              </button>
            </div>
          </div>

          {/* Macro HUD */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MacroProgressCard
              label="Calories"
              consumed={dayTotals.kcal}
              target={computedTargets.targetKcal}
              unit="kcal"
              barClass="bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#67E8F9]"
              accentText="text-[#67E8F9]"
            />
            <MacroProgressCard
              label="Protein"
              consumed={dayTotals.proteinG}
              target={computedTargets.targetProteinG}
              unit="g"
              barClass="bg-[#38BDF8]"
              accentText="text-[#38BDF8]"
            />
            <MacroProgressCard
              label="Carbs"
              consumed={dayTotals.carbsG}
              target={computedTargets.targetCarbsG}
              unit="g"
              barClass="bg-[#C5A059]"
              accentText="text-[#E2C07A]"
            />
            <MacroProgressCard
              label="Fat"
              consumed={dayTotals.fatG}
              target={computedTargets.targetFatG}
              unit="g"
              barClass="bg-[#4ADE80]"
              accentText="text-[#4ADE80]"
            />
          </div>

          {/* Autocomplete Quick-Add Bar */}
          <div className="ssr-card rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-[Oswald] text-lg uppercase tracking-wider text-[#EDE4CE]">
                <Search className="h-4 w-4 text-[#38BDF8]" /> Log Food or Saved Meal
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCaptureModalMode('dictate')}
                  className="flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#0E3A4D]/50 px-2.5 py-1 font-mono text-[11px] uppercase text-[#67E8F9] hover:bg-[#0E3A4D] cursor-pointer"
                >
                  <Mic className="h-3.5 w-3.5" /> Dictate
                </button>
                <button
                  type="button"
                  onClick={() => setCaptureModalMode('photo')}
                  className="flex items-center gap-1.5 rounded-lg border border-[#C5A059]/40 bg-[#3D3118]/40 px-2.5 py-1 font-mono text-[11px] uppercase text-[#E2C07A] hover:bg-[#3D3118]/70 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" /> Photo
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickMacro((v) => !v)}
                  className="font-mono text-[11px] uppercase text-[#B3AA95] hover:text-[#EDE4CE] underline underline-offset-4 cursor-pointer"
                >
                  {showQuickMacro ? 'Food Search' : 'Quick Macros'}
                </button>
              </div>
            </div>

            {!showQuickMacro ? (
              <form onSubmit={handleLogSelected} className="space-y-4">
                <div className="relative">
                  <input
                    type="text"
                    value={query}
                    onFocus={() => setShowSuggestions(true)}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSelectedCandidate(null);
                      setShowSuggestions(true);
                    }}
                    placeholder='Search foods, aliases ("pb", "whey", "chicken") or saved meals...'
                    className="w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3.5 py-2.5 text-sm text-[#EDE4CE] placeholder:text-[#7A7566] focus:border-[#38BDF8] focus:outline-none"
                  />

                  {showSuggestions && suggestions.length > 0 && (
                    <div className="mt-1.5 max-h-72 overflow-y-auto rounded-lg border border-[#2E382E] bg-[#151A15] p-1.5 space-y-1 shadow-xl">
                      {suggestions.map((c) => (
                        <button
                          key={`${c.kind}-${c.id}`}
                          type="button"
                          onClick={() => selectCandidate(c)}
                          className="relative flex w-full items-center justify-between gap-3 rounded-lg border border-transparent px-3 py-2 text-left transition hover:border-[#38BDF8]/40 hover:bg-[#1C221C] cursor-pointer not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.25rem+1px)]"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm text-[#EDE4CE]">{c.name}</span>
                              {c.kind === 'meal' && (
                                <span className="rounded bg-[#3D3118] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                                  MEAL
                                </span>
                              )}
                            </div>
                            <p className="font-mono text-[11px] text-[#7A7566]">{c.subtitle}</p>
                          </div>
                          <div className="text-right font-mono text-[11px] shrink-0">
                            <p className="font-semibold text-[#EDE4CE]">{c.previewKcal} kcal</p>
                            <p className="text-[#B3AA95]">
                              P {c.previewProteinG} · C {c.previewCarbsG} · F {c.previewFatG}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {selectedCandidate && (
                  <div className="rounded-lg border border-[#38BDF8]/30 bg-[#0E110E] p-4 space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-2">
                        <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                          Qty
                        </label>
                        <input
                          type="number"
                          step="0.25"
                          min="0.1"
                          value={portionQty}
                          onChange={(e) => setPortionQty(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#151A15] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                        />
                      </div>

                      <div className="sm:col-span-5">
                        <label className="mb-1 block font-mono text-[10px] uppercase text-[#7A7566]">
                          Portion / Unit
                        </label>
                        {selectedCandidate.kind === 'food' ? (
                          <Dropdown
                            value={selectedServingId}
                            onChange={setSelectedServingId}
                            options={activeServingOptions.map((o) => ({
                              value: o.id,
                              label: o.label,
                              description: `${Math.round(o.gramWeight)}g`,
                            }))}
                            aria-label="Serving unit"
                            className="w-full"
                          />
                        ) : (
                          <div className="rounded-lg border border-[#2E382E] bg-[#151A15] px-3 py-2 font-mono text-sm text-[#EDE4CE]">
                            Serving ({selectedCandidate.meal?.ingredients.length} ingredients)
                          </div>
                        )}
                      </div>

                      <div className="sm:col-span-5">
                        <label className="mb-1 block font-mono text-[10px] uppercase text-[#7A7566]">
                          Meal Slot
                        </label>
                        <Dropdown
                          value={mealSlot}
                          onChange={setMealSlot}
                          options={MEAL_SLOT_OPTIONS}
                          aria-label="Meal slot"
                          className="w-full"
                        />
                      </div>
                    </div>

                    {selectedCandidate.kind === 'meal' && (
                      <label className="flex items-center gap-2 font-mono text-xs text-[#B3AA95] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={explodeMeal}
                          onChange={(e) => setExplodeMeal(e.target.checked)}
                          className="accent-[#38BDF8]"
                        />
                        Explode into individual ingredients so I can edit items separately
                      </label>
                    )}

                    {livePreview && (
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2E382E] pt-3">
                        <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
                          <span className="font-bold text-[#EDE4CE]">{livePreview.kcal} kcal</span>
                          <span className="text-[#38BDF8]">P {livePreview.proteinG}g</span>
                          <span className="text-[#E2C07A]">C {livePreview.carbsG}g</span>
                          <span className="text-[#4ADE80]">F {livePreview.fatG}g</span>
                          <span className="text-[#7A7566]">({livePreview.gramWeight}g)</span>
                        </div>
                        <button
                          type="submit"
                          className="flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-4 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer"
                        >
                          <Plus className="h-4 w-4" /> Log Item
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </form>
            ) : (
              <form onSubmit={handleLogQuickMacro} className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                <div className="col-span-2 sm:col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                    Label
                  </label>
                  <input
                    type="text"
                    value={qmLabel}
                    onChange={(e) => setQmLabel(e.target.value)}
                    placeholder="Restaurant Burger"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#38BDF8]">
                    Protein (g)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={qmProtein}
                    onChange={(e) => setQmProtein(e.target.value)}
                    placeholder="40"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#E2C07A]">
                    Carbs (g)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={qmCarbs}
                    onChange={(e) => setQmCarbs(e.target.value)}
                    placeholder="55"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#4ADE80]">
                    Fat (g)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={qmFat}
                    onChange={(e) => setQmFat(e.target.value)}
                    placeholder="22"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                    Kcal (Auto)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={qmKcal}
                    onChange={(e) => setQmKcal(e.target.value)}
                    placeholder="Auto"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <Dropdown
                    value={mealSlot}
                    onChange={setMealSlot}
                    options={MEAL_SLOT_OPTIONS}
                    aria-label="Meal slot"
                    className="w-full"
                  />
                </div>
                <div className="col-span-2">
                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#38BDF8] py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" /> Log Quick Macros
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Meal Buckets */}
          <div className="space-y-4">
            {MEAL_SLOT_ORDER.map((slot) => {
              const items = dayEntries.filter((e) => e.mealSlot === slot);
              const sub = sumDailyMacros(items);
              return (
                <div key={slot} className="ssr-card rounded-xl p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E382E] pb-2">
                    <h3 className="font-[Oswald] text-base uppercase tracking-wider text-[#EDE4CE]">
                      {MEAL_SLOT_META[slot].label}
                    </h3>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="font-semibold text-[#EDE4CE]">{sub.kcal} kcal</span>
                      <span className="text-[#38BDF8]">P {sub.proteinG}g</span>
                      <span className="text-[#E2C07A]">C {sub.carbsG}g</span>
                      <span className="text-[#4ADE80]">F {sub.fatG}g</span>
                    </div>
                  </div>

                  {items.length === 0 ? (
                    <p className="py-1 font-mono text-[11px] text-[#7A7566]">
                      No items logged for {MEAL_SLOT_META[slot].shortLabel.toLowerCase()}.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {items.map((entry) => (
                        <div
                          key={entry.id}
                          className="relative flex items-center justify-between gap-3 rounded-lg border border-transparent bg-[#121612] px-3 py-2 hover:border-[#2E382E] hover:bg-[#1C221C] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.25rem+1px)]"
                        >
                          <div>
                            <p className="text-sm font-medium text-[#EDE4CE]">
                              {entry.displayName}
                              {entry.isEstimated && (
                                <span className="ml-2 rounded bg-[#3D3118] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                                  EST
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-[11px] text-[#7A7566]">
                              {entry.quantity} × {entry.unitLabel}
                              {entry.gramWeight ? ` (${entry.gramWeight}g)` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right font-mono text-[11px]">
                              <p className="font-semibold text-[#EDE4CE]">{entry.kcal} kcal</p>
                              <p className="text-[#B3AA95]">
                                P {entry.proteinG} · C {entry.carbsG} · F {entry.fatG}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void deleteFoodLogEntry(entry.id)}
                              className="rounded p-1.5 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                              aria-label="Delete log entry"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================== TAB 2: FOOD DB & MEALS ======================== */}
      {subTab === 'library' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Food Library & Add Custom Food */}
          <div className="space-y-5 lg:col-span-7">
            <div className="ssr-card rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
                  Food Database ({data.foods.length})
                </h2>
                <div className="w-48">
                  <Dropdown
                    value={libCategory}
                    onChange={setLibCategory}
                    options={CATEGORY_OPTIONS}
                    aria-label="Filter food category"
                    className="w-full"
                  />
                </div>
              </div>

              <input
                type="text"
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                placeholder="Filter foods or aliases..."
                className="w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
              />

              <div className="max-h-80 overflow-y-auto space-y-1">
                {filteredFoods.map((food) => (
                  <div
                    key={food.id}
                    className="relative flex items-center justify-between gap-3 rounded-lg border border-transparent bg-[#121612] px-3 py-2 hover:border-[#2E382E] hover:bg-[#1C221C] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.25rem+1px)]"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#EDE4CE]">{food.name}</p>
                      <p className="font-mono text-[10px] text-[#7A7566]">
                        {FOOD_CATEGORY_LABELS[food.category]} · {food.prepState} ·{' '}
                        {food.servings[0]?.label ?? '100g'}
                        {food.aliases.length > 0 ? ` · aliases: ${food.aliases.join(', ')}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right font-mono text-[11px]">
                        <p className="font-semibold text-[#EDE4CE]">{food.kcalPer100g} kcal/100g</p>
                        <p className="text-[#B3AA95]">
                          P {food.proteinPer100g} · C {food.carbsPer100g} · F {food.fatPer100g}
                        </p>
                      </div>
                      {(food.source === 'user' || food.source === 'open_food_facts' || food.source === 'llm') && (
                        <button
                          type="button"
                          onClick={() => void deleteFood(food.id)}
                          className="rounded p-1 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* External Lookup: Open Food Facts (Search / Barcode -> Auto-Cache) */}
            <form onSubmit={handleSearchExternal} className="ssr-card rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-[Oswald] text-lg uppercase tracking-wider text-[#EDE4CE]">
                  <Globe className="h-4 w-4 text-[#C5A059]" /> Import Packaged Food / Barcode
                </h3>
                <span className="font-mono text-[10px] uppercase text-[#7A7566]">
                  OPEN FOOD FACTS
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={extQuery}
                  onChange={(e) => setExtQuery(e.target.value)}
                  placeholder='Search brand/product (e.g. "Fairlife") or enter UPC barcode...'
                  className="flex-1 rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                />
                <button
                  type="submit"
                  disabled={extSearching || !extQuery.trim()}
                  className="flex items-center gap-1.5 rounded-lg border border-[#C5A059]/50 bg-[#3D3118]/50 px-4 py-2 font-mono text-xs uppercase text-[#E2C07A] hover:bg-[#3D3118] disabled:opacity-40 cursor-pointer"
                >
                  {extSearching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                  Search
                </button>
              </div>

              {extError && <p className="font-mono text-[11px] text-[#EF4444]">{extError}</p>}

              {extResults.length > 0 && (
                <div className="max-h-60 overflow-y-auto space-y-1">
                  {extResults.map((item) => {
                    const alreadySaved = data.foods.some((f) => f.id === item.id);
                    return (
                      <div
                        key={item.id}
                        className="relative flex items-center justify-between gap-3 rounded-lg border border-transparent bg-[#121612] px-3 py-2 hover:border-[#2E382E] hover:bg-[#1C221C] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.25rem+1px)]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#EDE4CE]">
                            {item.name}
                            {item.brand ? ` (${item.brand})` : ''}
                          </p>
                          <p className="font-mono text-[10px] text-[#7A7566]">
                            {item.kcalPer100g} kcal/100g · P {item.proteinPer100g} · C {item.carbsPer100g} · F {item.fatPer100g}
                            {item.barcode ? ` · UPC ${item.barcode}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={alreadySaved}
                          onClick={() => void upsertFood(item)}
                          className={`shrink-0 rounded px-2.5 py-1 font-mono text-[10px] uppercase ${
                            alreadySaved
                              ? 'bg-[#143320] text-[#4ADE80] cursor-default'
                              : 'bg-[#38BDF8] font-bold text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer'
                          }`}
                        >
                          {alreadySaved ? 'In DB ✓' : '+ Import'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </form>

            {/* Add Custom Food Form */}
            <form onSubmit={handleCreateFood} className="ssr-card rounded-xl p-5 space-y-3.5">
              <h3 className="font-[Oswald] text-lg uppercase tracking-wider text-[#EDE4CE]">
                Add Custom Food (Per 100g Anchor)
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                    Food Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newFoodName}
                    onChange={(e) => setNewFoodName(e.target.value)}
                    placeholder="Bison 90/10 (Cooked)"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                    Aliases (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={newFoodAliases}
                    onChange={(e) => setNewFoodAliases(e.target.value)}
                    placeholder="bison, buffalo"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#7A7566]">
                    Category
                  </label>
                  <Dropdown
                    value={newFoodCategory}
                    onChange={setNewFoodCategory}
                    options={FOOD_CATEGORY_ONLY_OPTIONS}
                    aria-label="Food category"
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#7A7566]">
                    Prep State
                  </label>
                  <Dropdown
                    value={newFoodPrep}
                    onChange={setNewFoodPrep}
                    options={PREP_STATE_OPTIONS}
                    aria-label="Prep state"
                    className="w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                    Kcal / 100g
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={newFoodKcal}
                    onChange={(e) => setNewFoodKcal(e.target.value)}
                    placeholder="190"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#38BDF8]">
                    Protein / 100g
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={newFoodProtein}
                    onChange={(e) => setNewFoodProtein(e.target.value)}
                    placeholder="25"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#E2C07A]">
                    Carbs / 100g
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={newFoodCarbs}
                    onChange={(e) => setNewFoodCarbs(e.target.value)}
                    placeholder="0"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#4ADE80]">
                    Fat / 100g
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={newFoodFat}
                    onChange={(e) => setNewFoodFat(e.target.value)}
                    placeholder="9"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                    Default Serving Label
                  </label>
                  <input
                    type="text"
                    value={newServingLabel}
                    onChange={(e) => setNewServingLabel(e.target.value)}
                    placeholder="4 oz patty"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                    Serving Gram Weight (g)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={newServingGrams}
                    onChange={(e) => setNewServingGrams(e.target.value)}
                    placeholder="113"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#38BDF8] py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Save Food to Library
              </button>
            </form>
          </div>

          {/* Right: Saved Composite Meals & Builder */}
          <div className="space-y-5 lg:col-span-5">
            <div className="ssr-card rounded-xl p-5 space-y-3">
              <h2 className="font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
                Saved Meals ({data.meals.length})
              </h2>
              <div className="space-y-2">
                {data.meals.map((meal) => {
                  const m = computeMealMacros(meal, foodsById, 1);
                  return (
                    <div
                      key={meal.id}
                      className="rounded-lg border border-[#2E382E] bg-[#111511] p-3 space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-sm text-[#EDE4CE]">{meal.name}</p>
                          <p className="font-mono text-[10px] text-[#7A7566]">
                            {meal.ingredients.length} ingredients · yields {meal.servingsYield} serving
                            {meal.servingsYield === 1 ? '' : 's'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteMeal(meal.id)}
                          className="rounded p-1 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="font-mono text-[11px] text-[#B3AA95]">
                        <strong className="text-[#EDE4CE]">{m.kcal} kcal</strong> · P {m.proteinG}g · C{' '}
                        {m.carbsG}g · F {m.fatG}g
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSaveMeal} className="ssr-card rounded-xl p-5 space-y-3.5">
              <h3 className="font-[Oswald] text-lg uppercase tracking-wider text-[#EDE4CE]">
                Build Repeatable Meal
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                    Meal Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={mealName}
                    onChange={(e) => setMealName(e.target.value)}
                    placeholder="Go-To Steak & Potatoes"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                    Servings
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={mealYield}
                    onChange={(e) => setMealYield(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-7">
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#7A7566]">
                    Ingredient
                  </label>
                  <Dropdown
                    value={mealIngFoodId}
                    onChange={setMealIngFoodId}
                    options={foodDropdownOptions}
                    aria-label="Ingredient food"
                    className="w-full"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                    Grams
                  </label>
                  <input
                    type="number"
                    step="5"
                    value={mealIngGrams}
                    onChange={(e) => setMealIngGrams(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div className="col-span-2">
                  <button
                    type="button"
                    onClick={handleAddMealIngredient}
                    className="w-full rounded-lg border border-[#38BDF8]/40 bg-[#0E3A4D]/60 py-2 font-mono text-xs text-[#67E8F9] hover:bg-[#0E3A4D] cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              </div>

              {mealDraftIngredients.length > 0 && (
                <div className="space-y-1 rounded-lg border border-[#2E382E] bg-[#0E110E] p-2.5">
                  {mealDraftIngredients.map((ing) => {
                    const f = foodsById.get(ing.foodId);
                    if (!f) return null;
                    const m = computeMacrosForGrams(f, ing.gramWeight);
                    return (
                      <div key={ing.id} className="flex items-center justify-between text-xs">
                        <span className="text-[#EDE4CE]">
                          {f.name} ({ing.gramWeight}g)
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[11px] text-[#B3AA95]">
                          <span>{m.kcal} kcal</span>
                          <button
                            type="button"
                            onClick={() =>
                              setMealDraftIngredients((prev) => prev.filter((x) => x.id !== ing.id))
                            }
                            className="text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="submit"
                disabled={mealDraftIngredients.length === 0}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#C5A059] py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#E2C07A] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Save Composite Meal
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ======================== TAB 3: TARGETS & THE MATH ======================== */}
      {subTab === 'targets' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Profile & Goal Configurator */}
          <form onSubmit={handleSaveProfile} className="ssr-card rounded-xl p-5 space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
                Goal & Macro Configuration
              </h2>
              {biometricNutritionDirective?.suggestedGoalMode && (
                <button
                  type="button"
                  onClick={() => {
                    const mode = biometricNutritionDirective.suggestedGoalMode!;
                    const meta = GOAL_MODE_META[mode];
                    setProfileDraft((prev) => ({
                      ...prev,
                      goalMode: mode,
                      weeklyRateLbs: meta.defaultWeeklyRateLbs,
                      proteinGPerLb: meta.defaultProteinGPerLb,
                    }));
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-[#C5A059]/50 bg-[#3D3118]/40 px-2.5 py-1 font-mono text-[10px] uppercase text-[#E2C07A] hover:bg-[#3D3118]/70 cursor-pointer"
                >
                  <Sparkles className="h-3 w-3" /> Apply Biometric Signal (
                  {biometricNutritionDirective.suggestedGoalMode.replace('_', ' ')})
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                  Birth Date (for BMR age)
                </label>
                <input
                  type="date"
                  value={profileDraft.birthDate}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, birthDate: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase text-[#7A7566]">
                  Activity Level (NEAT)
                </label>
                <Dropdown
                  value={profileDraft.activityLevel}
                  onChange={(val) => setProfileDraft((p) => ({ ...p, activityLevel: val }))}
                  options={ACTIVITY_OPTIONS}
                  aria-label="Activity level"
                  className="w-full"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase text-[#7A7566]">
                  Goal Phase
                </label>
                <Dropdown
                  value={profileDraft.goalMode}
                  onChange={(val) =>
                    setProfileDraft((p) => ({
                      ...p,
                      goalMode: val,
                      weeklyRateLbs: GOAL_MODE_META[val].defaultWeeklyRateLbs,
                      proteinGPerLb: GOAL_MODE_META[val].defaultProteinGPerLb,
                    }))
                  }
                  options={GOAL_OPTIONS}
                  aria-label="Goal phase"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                  Target Rate (lb / week)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={profileDraft.weeklyRateLbs}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      weeklyRateLbs: parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase text-[#7A7566]">
                  Macro Preset
                </label>
                <Dropdown
                  value={profileDraft.macroPreset}
                  onChange={(val) =>
                    setProfileDraft((p) => ({
                      ...p,
                      macroPreset: val,
                      proteinGPerLb:
                        val === 'custom' ? p.proteinGPerLb : MACRO_PRESET_META[val].proteinGPerLb,
                      fatGPerLb: val === 'custom' ? p.fatGPerLb : MACRO_PRESET_META[val].fatGPerLb,
                    }))
                  }
                  options={PRESET_OPTIONS}
                  aria-label="Macro preset"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                  Training Day Carb Bump (+kcal)
                </label>
                <input
                  type="number"
                  step="50"
                  min="0"
                  value={profileDraft.trainingDayKcalDelta}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      trainingDayKcalDelta: Math.max(0, parseInt(e.target.value, 10) || 0),
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-[#38BDF8]">
                  Protein Anchor (g / lb)
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={profileDraft.proteinGPerLb}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      macroPreset: 'custom',
                      proteinGPerLb: parseFloat(e.target.value) || 1.0,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-[#4ADE80]">
                  Fat Anchor (g / lb, min 0.25)
                </label>
                <input
                  type="number"
                  step="0.02"
                  value={profileDraft.fatGPerLb}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      macroPreset: 'custom',
                      fatGPerLb: parseFloat(e.target.value) || 0.32,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#38BDF8] py-2.5 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer"
            >
              Save Nutrition Profile
            </button>
          </form>

          {/* Right: "Show the Math" Breakdown */}
          <div className="ssr-card rounded-xl p-5 space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
                <Flame className="h-5 w-5 text-[#C5A059]" /> Show The Math
              </h2>
              <span className="rounded bg-[#0E3A4D] px-2 py-0.5 font-mono text-[10px] uppercase text-[#67E8F9]">
                {liveDraftTargets.formulaUsed === 'katch_mcardle'
                  ? 'KATCH-MCARDLE'
                  : 'MIFFLIN-ST JEOR'}
              </span>
            </div>

            <div className="divide-y divide-[#2E382E] font-mono text-xs">
              <MathRow
                label="Biometrics Used"
                value={`${liveDraftTargets.weightLbsUsed} lb · ${liveDraftTargets.heightInUsed}" · ${liveDraftTargets.ageYears}y`}
              />
              {liveDraftTargets.bodyFatPctUsed != null && (
                <MathRow
                  label="Lean Body Mass"
                  value={`${liveDraftTargets.leanBodyMassLbs} lb (${liveDraftTargets.bodyFatPctUsed}% BF)`}
                />
              )}
              <MathRow label="1. Basal Metabolic Rate (BMR)" value={`${liveDraftTargets.bmr} kcal`} />
              <MathRow
                label={`2. TDEE (BMR × ${liveDraftTargets.activityMultiplier})`}
                value={`${liveDraftTargets.tdee} kcal`}
              />
              <MathRow
                label="3. Goal Offset"
                value={`${liveDraftTargets.goalDeltaKcal >= 0 ? '+' : ''}${liveDraftTargets.goalDeltaKcal} kcal/day`}
              />
              {liveDraftTargets.trainingDayDeltaKcal > 0 && (
                <MathRow
                  label="4. Training Day Bonus"
                  value={`+${liveDraftTargets.trainingDayDeltaKcal} kcal`}
                />
              )}
              <MathRow
                label="Daily Calorie Target"
                value={`${liveDraftTargets.targetKcal} kcal`}
                highlight
              />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2">
              <div className="rounded-lg border border-[#38BDF8]/30 bg-[#0E3A4D]/25 p-3 text-center">
                <p className="font-mono text-[10px] uppercase text-[#38BDF8]">Protein</p>
                <p className="mt-1 font-[Oswald] text-2xl font-bold text-[#EDE4CE]">
                  {liveDraftTargets.targetProteinG}g
                </p>
                <p className="font-mono text-[10px] text-[#B3AA95]">{liveDraftTargets.proteinPct}%</p>
              </div>
              <div className="rounded-lg border border-[#C5A059]/30 bg-[#3D3118]/25 p-3 text-center">
                <p className="font-mono text-[10px] uppercase text-[#E2C07A]">Carbs</p>
                <p className="mt-1 font-[Oswald] text-2xl font-bold text-[#EDE4CE]">
                  {liveDraftTargets.targetCarbsG}g
                </p>
                <p className="font-mono text-[10px] text-[#B3AA95]">{liveDraftTargets.carbsPct}%</p>
              </div>
              <div className="rounded-lg border border-[#4ADE80]/30 bg-[#143320]/25 p-3 text-center">
                <p className="font-mono text-[10px] uppercase text-[#4ADE80]">Fat</p>
                <p className="mt-1 font-[Oswald] text-2xl font-bold text-[#EDE4CE]">
                  {liveDraftTargets.targetFatG}g
                </p>
                <p className="font-mono text-[10px] text-[#B3AA95]">{liveDraftTargets.fatPct}%</p>
              </div>
            </div>

            {/* Adaptive TDEE Calibration */}
            <div className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#67E8F9]">
                  Adaptive TDEE Calibration (14d)
                </span>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                    adaptiveCalibration.status === 'aligned'
                      ? 'bg-[#143320] text-[#4ADE80]'
                      : adaptiveCalibration.status === 'insufficient_data'
                        ? 'bg-[#1C221C] text-[#7A7566]'
                        : 'bg-[#3D3118] text-[#E2C07A]'
                  }`}
                >
                  {adaptiveCalibration.status.replace('_', ' ')}
                </span>
              </div>

              <p className="text-xs text-[#B3AA95]">{adaptiveCalibration.explanation}</p>

              {adaptiveCalibration.ready &&
                adaptiveCalibration.observedTdee != null &&
                (adaptiveCalibration.status === 'nudge_up' ||
                  adaptiveCalibration.status === 'nudge_down') && (
                  <button
                    type="button"
                    onClick={() => {
                      const calibratedTarget = Math.max(
                        1200,
                        adaptiveCalibration.observedTdee! + liveDraftTargets.goalDeltaKcal
                      );
                      const updated: NutritionProfile = {
                        ...profileDraft,
                        customKcalOverride: calibratedTarget,
                      };
                      setProfileDraft(updated);
                      void upsertNutritionProfile(updated);
                    }}
                    className="w-full rounded-lg border border-[#C5A059]/50 bg-[#3D3118]/40 py-2 font-mono text-xs uppercase text-[#E2C07A] hover:bg-[#3D3118]/70 cursor-pointer"
                  >
                    Apply Calibrated Target (
                    {Math.max(
                      1200,
                      adaptiveCalibration.observedTdee + liveDraftTargets.goalDeltaKcal
                    )}{' '}
                    kcal)
                  </button>
                )}

              {profileDraft.customKcalOverride != null && (
                <button
                  type="button"
                  onClick={() => {
                    const updated: NutritionProfile = {
                      ...profileDraft,
                      customKcalOverride: null,
                    };
                    setProfileDraft(updated);
                    void upsertNutritionProfile(updated);
                  }}
                  className="font-mono text-[10px] uppercase text-[#7A7566] hover:text-[#EDE4CE] underline underline-offset-4 cursor-pointer"
                >
                  Clear custom calorie override ({profileDraft.customKcalOverride} kcal)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {captureModalMode && (
        <FoodCaptureModal
          initialMode={captureModalMode}
          selectedDate={selectedDate}
          defaultSlot={mealSlot}
          onClose={() => setCaptureModalMode(null)}
        />
      )}
    </div>
  );
}

function MacroProgressCard({
  label,
  consumed,
  target,
  unit,
  barClass,
  accentText,
}: {
  label: string;
  consumed: number;
  target: number;
  unit: string;
  barClass: string;
  accentText: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((consumed / target) * 100)) : 0;
  const remaining = Math.round((target - consumed) * 10) / 10;
  const over = remaining < 0;

  return (
    <div className="ssr-card rounded-xl p-4 space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#7A7566]">
          {label}
        </span>
        <span className={`font-mono text-[11px] font-semibold ${over ? 'text-[#EF4444]' : accentText}`}>
          {over ? `${Math.abs(remaining)} ${unit} over` : `${remaining} ${unit} left`}
        </span>
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="font-[Oswald] text-2xl font-bold text-[#EDE4CE]">{consumed}</span>
        <span className="font-mono text-xs text-[#7A7566]">
          / {target} {unit}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#1C241C]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${over ? 'bg-[#EF4444]' : barClass}`}
          style={{ width: `${Math.max(consumed > 0 ? 4 : 0, pct)}%` }}
        />
      </div>
    </div>
  );
}

function MathRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-2.5">
      <span className={highlight ? 'font-bold text-[#EDE4CE]' : 'text-[#B3AA95]'}>{label}</span>
      <span className={highlight ? 'font-bold text-[#67E8F9]' : 'text-[#EDE4CE]'}>{value}</span>
    </div>
  );
}
