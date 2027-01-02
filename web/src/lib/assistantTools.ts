import {
  ANATOMICAL_REGIONS,
  BIOMETRIC_META,
  classifyExerciseTaxonomy,
  getTemplateTargetMeta,
  resolveExerciseTaxonomy,
  toLocalDateKey,
  type ActivityLevel,
  type AnatomicalRegionId,
  type AppDataset,
  type BiometricKey,
  type BiometricReading,
  type BiometricUnit,
  type CompositeMeal,
  type CompoundCoordinates,
  type ConditioningMetadata,
  type CoreLoadType,
  type CoreMetadata,
  type EnergySystem,
  type EquipmentType,
  type Exercise,
  type ExerciseDomain,
  type ExerciseLeverageTier,
  type FoodCategory,
  type FoodItem,
  type FoodLogEntry,
  type FoodPrepState,
  type ImpactLoad,
  type IsolationMetadata,
  type MacroPreset,
  type MealIngredient,
  type MealSlot,
  type MovementFamily,
  type MuscleGroup,
  type NutritionGoalMode,
  type NutritionProfile,
  type PathFreedomX,
  type ResistanceProfile,
  type ScheduledWorkout,
  type StabilizationZ,
  type TrackingMode,
  type TrunkFunction,
  type VectorY,
  type WorkoutTemplate,
} from '@supersoldier/shared';
import { searchOpenFoodFacts } from './externalFoods';

export interface StoreMutations {
  upsertExercise: (exercise: Exercise) => Promise<void>;
  upsertFood: (food: FoodItem) => Promise<void>;
  upsertMeal: (meal: CompositeMeal) => Promise<void>;
  addFoodLogEntries: (entries: FoodLogEntry[]) => Promise<void>;
  upsertTemplate: (template: WorkoutTemplate) => Promise<void>;
  upsertScheduledWorkout: (item: ScheduledWorkout) => Promise<void>;
  addBiometricReadings: (readings: BiometricReading[]) => Promise<void>;
  upsertNutritionProfile: (profile: NutritionProfile) => Promise<void>;
}

export type AppNavTab =
  | 'dashboard'
  | 'calendar'
  | 'nutrition'
  | 'exercises'
  | 'templates'
  | 'media'
  | 'rebirth'
  | 'history';

export interface ToolActivity {
  id: string;
  toolName: string;
  kind: 'read' | 'write';
  label: string;
  detail: string;
  status: 'ok' | 'error';
  navTab?: AppNavTab;
}

export interface ToolExecutionContext {
  workingData: AppDataset;
  store: StoreMutations;
}

export interface ToolExecutionResult {
  response: Record<string, unknown>;
  activity: ToolActivity;
}

const MUSCLE_GROUPS: MuscleGroup[] = [
  'chest',
  'back',
  'shoulders',
  'neck',
  'biceps',
  'triceps',
  'forearms',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
  'full_body',
];

const EQUIPMENT_TYPES: EquipmentType[] = [
  'barbell',
  'dumbbell',
  'cable',
  'machine',
  'bodyweight',
  'kettlebell',
  'bands',
  'other',
];

const LEVERAGE_TIERS: ExerciseLeverageTier[] = ['apex', 'high', 'standard'];
const TRACKING_MODES: TrackingMode[] = [
  'weight_reps',
  'bodyweight_reps',
  'time_distance',
  'time_only',
  'load_carry',
];
const EXERCISE_DOMAINS: ExerciseDomain[] = ['compound', 'isolation', 'core', 'conditioning'];
const MOVEMENT_FAMILIES: MovementFamily[] = ['upper_push', 'upper_pull', 'lower_body'];
const ANATOMICAL_REGION_IDS = Object.keys(ANATOMICAL_REGIONS) as AnatomicalRegionId[];
const RESISTANCE_PROFILES: ResistanceProfile[] = ['lengthened', 'mid_range', 'shortened'];
const ENERGY_SYSTEMS: EnergySystem[] = [
  'aerobic_base',
  'threshold',
  'anaerobic_glycolytic',
  'anaerobic_alactic',
];
const IMPACT_LOADS: ImpactLoad[] = ['low_impact', 'moderate_impact', 'high_impact'];
const TRUNK_FUNCTIONS: TrunkFunction[] = [
  'flexion',
  'anti_extension',
  'extension',
  'rotation_control',
  'lateral_carry',
];
const CORE_LOAD_TYPES: CoreLoadType[] = ['dynamic', 'isometric'];

const FOOD_CATEGORIES: FoodCategory[] = [
  'protein',
  'carb',
  'fat',
  'dairy',
  'fruit',
  'vegetable',
  'supplement',
  'beverage',
  'other',
];

const FOOD_PREP_STATES: FoodPrepState[] = ['raw', 'cooked', 'prepared'];
const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'peri_workout', 'snack'];
const BIOMETRIC_KEYS: BiometricKey[] = [
  'weight',
  'waist',
  'neck',
  'shoulders',
  'chest',
  'arms',
  'thighs',
  'calves',
  'hips',
  'body_fat_pct',
  'height',
  'wrist',
];
const GOAL_MODES: NutritionGoalMode[] = ['cut', 'maintain', 'lean_bulk', 'bulk'];
const ACTIVITY_LEVELS: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'very_active'];
const MACRO_PRESETS: MacroPreset[] = ['balanced', 'high_carb', 'lower_carb', 'custom'];

export const GEMINI_TOOL_DECLARATIONS = [
  {
    functionDeclarations: [
      {
        name: 'search_database',
        description:
          'Search existing records across Project: Rebirth database tables to check for exact or similar entries before creating/updating, or to look up IDs for foods, exercises, meals, or templates.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: {
              type: 'STRING',
              description: 'Name or keywords to search for (e.g. "incline dumbbell fly", "chicken", "push").',
            },
            tables: {
              type: 'ARRAY',
              items: {
                type: 'STRING',
                enum: [
                  'exercises',
                  'foods',
                  'meals',
                  'templates',
                  'scheduled_workouts',
                  'food_log',
                  'biometric_readings',
                ],
              },
              description:
                'Which tables to search. Omit to search exercises, foods, meals, and templates.',
            },
            limit: {
              type: 'INTEGER',
              description: 'Max matches per table (default 8).',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'get_table_overview',
        description:
          'Get a summary of records currently stored in a specific database table (counts and names/recent entries).',
        parameters: {
          type: 'OBJECT',
          properties: {
            table: {
              type: 'STRING',
              enum: [
                'exercises',
                'foods',
                'meals',
                'templates',
                'scheduled_workouts',
                'food_log',
                'biometric_readings',
                'nutrition_profile',
              ],
              description: 'The database table to inspect.',
            },
            limit: {
              type: 'INTEGER',
              description: 'Maximum items to return (default 25).',
            },
          },
          required: ['table'],
        },
      },
      {
        name: 'lookup_food_nutrition',
        description:
          'Look up real per-100g nutrition facts and serving sizes from Open Food Facts by food name or UPC/EAN barcode. Use this before creating a new food or meal ingredient when exact macros are not already in the personal database.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: {
              type: 'STRING',
              description: 'Food name, brand + product, or 8–14 digit barcode (e.g. "caesar dressing", "romaine lettuce", "parmesan cheese").',
            },
            limit: {
              type: 'INTEGER',
              description: 'Maximum results to return (default 5).',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'upsert_exercise',
        description:
          'Create a new exercise (POST) or update an existing exercise (PATCH/PUT when id is provided) in the `exercises` table. Automatically blocks creation and returns `needsConfirmation: true` if a closely similar exercise already exists unless `confirmNew: true` is passed after user confirmation.',
        parameters: {
          type: 'OBJECT',
          properties: {
            id: {
              type: 'STRING',
              description: 'Existing exercise ID to update. Omit to create a new exercise.',
            },
            confirmNew: {
              type: 'BOOLEAN',
              description: 'Set true ONLY after the user explicitly confirms creating a distinct new entry despite similar existing matches.',
            },
            name: {
              type: 'STRING',
              description: 'Canonical standardized exercise name (e.g. "Incline Dumbbell Fly").',
            },
            aliases: {
              type: 'ARRAY',
              items: { type: 'STRING' },
              description:
                'Optional lookup synonyms/abbreviations (e.g. ["OHP", "Military Press"]). Do NOT put distinct biomechanical variants here.',
            },
            muscleGroup: {
              type: 'STRING',
              enum: MUSCLE_GROUPS,
              description: 'Primary muscle group targeted.',
            },
            secondaryMuscles: {
              type: 'ARRAY',
              items: { type: 'STRING', enum: MUSCLE_GROUPS },
              description: 'Optional secondary muscle groups.',
            },
            equipment: {
              type: 'STRING',
              enum: EQUIPMENT_TYPES,
              description: 'Primary equipment used.',
            },
            leverageTier: {
              type: 'STRING',
              enum: LEVERAGE_TIERS,
              description:
                'Silhouette/hypertrophy leverage tier: "apex" (highest-leverage builder), "high" (foundational), or "standard".',
            },
            trackingMode: {
              type: 'STRING',
              enum: TRACKING_MODES,
              description:
                'How sets are logged: weight_reps (default), bodyweight_reps, time_distance (runs/sprints/erg), time_only (planks/holds), or load_carry (carries/sleds/rucks). Auto-inferred if omitted.',
            },
            domains: {
              type: 'ARRAY',
              items: { type: 'STRING', enum: EXERCISE_DOMAINS },
              description:
                'Taxonomy domain(s). May include multiple (e.g. ["conditioning","compound"] for KB Swing, ["core","isolation"] for Cable Crunch). Auto-inferred if omitted.',
            },
            compound: {
              type: 'OBJECT',
              description:
                'Optional 3-plane coordinates for compound lifts (auto-inferred if omitted; supply explicitly for unusual lifts like Z-Press or Zercher Squat).',
              properties: {
                family: { type: 'STRING', enum: MOVEMENT_FAMILIES },
                anchorName: { type: 'STRING', description: 'Canonical parent anchor name (e.g. "Flat Bench Press", "Back Squat").' },
                isAnchor: { type: 'BOOLEAN' },
                vectorY: { type: 'INTEGER', description: 'Force vector / knee-hip continuum from -2 to +2.' },
                freedomX: { type: 'INTEGER', description: 'Path freedom: 0=Fixed machine, 1=Bilateral coupled (BB), 2=Bilateral independent (DB/BW), 3=Unilateral/split.' },
                stabilizationZ: { type: 'INTEGER', description: 'Stabilization: 0=Externally braced, 1=Free-standing axial, 2=Free-body closed-chain.' },
                modifiers: { type: 'ARRAY', items: { type: 'STRING' }, description: 'e.g. ["close_grip"], ["supinated"], ["ballistic"].' },
              },
            },
            isolation: {
              type: 'OBJECT',
              description: 'Optional anatomical target & resistance profile for isolation lifts (auto-inferred if omitted).',
              properties: {
                primaryRegion: { type: 'STRING', enum: ANATOMICAL_REGION_IDS },
                secondaryRegions: { type: 'ARRAY', items: { type: 'STRING', enum: ANATOMICAL_REGION_IDS } },
                resistanceProfile: { type: 'STRING', enum: RESISTANCE_PROFILES },
              },
            },
            conditioning: {
              type: 'OBJECT',
              description: 'Optional energy system & impact load for conditioning modalities (auto-inferred if omitted).',
              properties: {
                energySystem: { type: 'STRING', enum: ENERGY_SYSTEMS },
                impactLoad: { type: 'STRING', enum: IMPACT_LOADS },
              },
            },
            core: {
              type: 'OBJECT',
              description: 'Optional trunk function & load type for core movements (auto-inferred if omitted).',
              properties: {
                trunkFunction: { type: 'STRING', enum: TRUNK_FUNCTIONS },
                loadType: { type: 'STRING', enum: CORE_LOAD_TYPES },
              },
            },
            cues: {
              type: 'STRING',
              description: 'Concise form and execution cues.',
            },
            movieRefQuote: {
              type: 'STRING',
              description: 'Optional thematic quote or training note.',
            },
          },
          required: ['name', 'muscleGroup', 'equipment', 'cues'],
        },
      },
      {
        name: 'upsert_food',
        description:
          'Create a new single food item (POST) or update an existing food (PATCH/PUT when id is provided) in the `foods` and `food_servings` tables. Automatically blocks creation and returns `needsConfirmation: true` if a closely similar food or meal already exists unless `confirmNew: true` is passed after user confirmation.',
        parameters: {
          type: 'OBJECT',
          properties: {
            id: {
              type: 'STRING',
              description: 'Existing food ID to update. Omit to create a new food.',
            },
            confirmNew: {
              type: 'BOOLEAN',
              description: 'Set true ONLY after the user explicitly confirms creating a distinct new entry despite similar existing matches.',
            },
            name: {
              type: 'STRING',
              description: 'Food name (e.g. "Romaine Lettuce", "Caesar Dressing").',
            },
            aliases: {
              type: 'ARRAY',
              items: { type: 'STRING' },
              description: 'Optional alternate search names or shorthand aliases.',
            },
            brand: {
              type: 'STRING',
              description: 'Optional brand name.',
            },
            category: {
              type: 'STRING',
              enum: FOOD_CATEGORIES,
              description: 'Food category.',
            },
            prepState: {
              type: 'STRING',
              enum: FOOD_PREP_STATES,
              description: 'Preparation state (raw, cooked, or prepared).',
            },
            kcalPer100g: { type: 'NUMBER', description: 'Calories per 100g.' },
            proteinPer100g: { type: 'NUMBER', description: 'Protein grams per 100g.' },
            carbsPer100g: { type: 'NUMBER', description: 'Carbohydrate grams per 100g.' },
            fatPer100g: { type: 'NUMBER', description: 'Fat grams per 100g.' },
            fiberPer100g: { type: 'NUMBER', description: 'Optional fiber grams per 100g.' },
            isFavorite: { type: 'BOOLEAN', description: 'Whether to mark as favorite.' },
            servings: {
              type: 'ARRAY',
              description: 'Common serving sizes for this food (at least one recommended).',
              items: {
                type: 'OBJECT',
                properties: {
                  label: { type: 'STRING', description: 'Serving label, e.g. "1 cup", "1 tbsp", "4 oz".' },
                  gramWeight: { type: 'NUMBER', description: 'Weight in grams for 1 of this serving.' },
                  isDefault: { type: 'BOOLEAN', description: 'Whether this is the default serving.' },
                },
                required: ['label', 'gramWeight'],
              },
            },
          },
          required: ['name', 'category', 'prepState', 'kcalPer100g', 'proteinPer100g', 'carbsPer100g', 'fatPer100g'],
        },
      },
      {
        name: 'upsert_meal',
        description:
          'Create a new reusable composite meal/recipe (POST) or update an existing meal (PATCH/PUT when id is provided) in `meals` and `meal_ingredients`. Each ingredient can reference an existing `foodId` OR provide `newFood` to automatically create the ingredient food in `foods` first. Automatically blocks creation and returns `needsConfirmation: true` if a closely similar meal or food already exists unless `confirmNew: true` is passed after user confirmation.',
        parameters: {
          type: 'OBJECT',
          properties: {
            id: {
              type: 'STRING',
              description: 'Existing meal ID to update. Omit to create a new meal.',
            },
            confirmNew: {
              type: 'BOOLEAN',
              description: 'Set true ONLY after the user explicitly confirms creating a distinct new entry despite similar existing matches.',
            },
            name: {
              type: 'STRING',
              description: 'Meal name (e.g. "Chicken Caesar Salad").',
            },
            notes: {
              type: 'STRING',
              description: 'Optional recipe or prep notes.',
            },
            servingsYield: {
              type: 'NUMBER',
              description: 'How many servings the recipe yields (default 1).',
            },
            isFavorite: {
              type: 'BOOLEAN',
              description: 'Whether to mark as favorite.',
            },
            ingredients: {
              type: 'ARRAY',
              description: 'List of ingredients in the meal.',
              items: {
                type: 'OBJECT',
                properties: {
                  foodId: {
                    type: 'STRING',
                    description: 'ID of an existing food from `search_database`. Omit if providing `newFood`.',
                  },
                  newFood: {
                    type: 'OBJECT',
                    description:
                      'If the ingredient is not yet in `foods`, supply this object to create it automatically.',
                    properties: {
                      name: { type: 'STRING' },
                      category: { type: 'STRING', enum: FOOD_CATEGORIES },
                      prepState: { type: 'STRING', enum: FOOD_PREP_STATES },
                      kcalPer100g: { type: 'NUMBER' },
                      proteinPer100g: { type: 'NUMBER' },
                      carbsPer100g: { type: 'NUMBER' },
                      fatPer100g: { type: 'NUMBER' },
                      fiberPer100g: { type: 'NUMBER' },
                      servingLabel: { type: 'STRING' },
                      servingGramWeight: { type: 'NUMBER' },
                    },
                    required: ['name', 'category', 'kcalPer100g', 'proteinPer100g', 'carbsPer100g', 'fatPer100g'],
                  },
                  quantity: {
                    type: 'NUMBER',
                    description: 'Serving count (e.g. 1, 2, 0.5).',
                  },
                  gramWeight: {
                    type: 'NUMBER',
                    description: 'Total grams of this ingredient in the meal.',
                  },
                },
                required: ['quantity', 'gramWeight'],
              },
            },
          },
          required: ['name', 'ingredients'],
        },
      },
      {
        name: 'log_food_entry',
        description:
          'Log a consumed food or meal entry into `food_log_entries` for a specific date (defaults to today).',
        parameters: {
          type: 'OBJECT',
          properties: {
            loggedDate: {
              type: 'STRING',
              description: 'Local date in YYYY-MM-DD format. Defaults to today.',
            },
            mealSlot: {
              type: 'STRING',
              enum: MEAL_SLOTS,
              description: 'Meal slot: breakfast, lunch, dinner, peri_workout, or snack.',
            },
            foodId: { type: 'STRING', description: 'Optional linked food ID.' },
            mealId: { type: 'STRING', description: 'Optional linked meal ID.' },
            displayName: { type: 'STRING', description: 'Display name for the log entry.' },
            quantity: { type: 'NUMBER', description: 'Quantity logged (default 1).' },
            unitLabel: { type: 'STRING', description: 'Unit label (e.g. "serving", "oz", "cup").' },
            gramWeight: { type: 'NUMBER', description: 'Optional gram weight.' },
            kcal: { type: 'NUMBER', description: 'Total calories for this entry.' },
            proteinG: { type: 'NUMBER', description: 'Total protein grams.' },
            carbsG: { type: 'NUMBER', description: 'Total carbs grams.' },
            fatG: { type: 'NUMBER', description: 'Total fat grams.' },
            fiberG: { type: 'NUMBER', description: 'Optional fiber grams.' },
            isEstimated: { type: 'BOOLEAN', description: 'True if macros are estimated.' },
            notes: { type: 'STRING', description: 'Optional notes.' },
          },
          required: ['mealSlot', 'displayName', 'kcal', 'proteinG', 'carbsG', 'fatG'],
        },
      },
      {
        name: 'upsert_workout_template',
        description:
          'Create a new workout blueprint/template (POST) or update an existing one (PATCH/PUT when id is provided) in `workout_templates` and `template_exercises`. Automatically blocks creation and returns `needsConfirmation: true` if a closely similar template already exists unless `confirmNew: true` is passed after user confirmation.',
        parameters: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING', description: 'Existing template ID to update. Omit to create new.' },
            confirmNew: {
              type: 'BOOLEAN',
              description: 'Set true ONLY after the user explicitly confirms creating a distinct new entry despite similar existing matches.',
            },
            name: { type: 'STRING', description: 'Template name (e.g. "Upper Hypertrophy").' },
            codename: { type: 'STRING', description: 'Optional SSR codename (e.g. "OPERATION LEHIGH // UPPER").' },
            description: { type: 'STRING', description: 'Brief workout description.' },
            focus: { type: 'STRING', description: 'Primary focus (e.g. "Chest, Back & Shoulders").' },
            exercises: {
              type: 'ARRAY',
              description: 'Ordered exercises in this workout template.',
              items: {
                type: 'OBJECT',
                properties: {
                  exerciseId: { type: 'STRING', description: 'ID of an existing exercise in `exercises`.' },
                  targetSets: { type: 'INTEGER', description: 'Number of working sets (e.g. 3 or 4).' },
                  targetReps: {
                    type: 'STRING',
                    description:
                      'Target per set matching the exercise trackingMode: rep range (e.g. "8-12", "5"), distance for sleds/carries (e.g. "20m", "40m"), or duration for holds/conditioning (e.g. "30s", "25 min").',
                  },
                  restSeconds: { type: 'INTEGER', description: 'Rest duration in seconds (default 90; use 0 for back-to-back superset/circuit transitions).' },
                  circuitGroup: {
                    type: 'STRING',
                    description:
                      'Optional group key (e.g. "A", "B") shared by 2 contiguous exercises for a Superset or 3+ contiguous exercises for a Circuit. Omit or null for straight sets.',
                  },
                  notes: { type: 'STRING', description: 'Optional coaching or tempo notes.' },
                },
                required: ['exerciseId', 'targetSets', 'targetReps'],
              },
            },
          },
          required: ['name', 'exercises'],
        },
      },
      {
        name: 'upsert_scheduled_workout',
        description:
          'Schedule a workout on the calendar (POST) or update an existing scheduled workout (PATCH/PUT when id is provided) in `scheduled_workouts`.',
        parameters: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING', description: 'Existing scheduled workout ID to update.' },
            scheduledDate: { type: 'STRING', description: 'Date in YYYY-MM-DD format.' },
            templateId: { type: 'STRING', description: 'Optional linked workout template ID.' },
            title: { type: 'STRING', description: 'Title shown on the calendar.' },
            notes: { type: 'STRING', description: 'Optional notes.' },
          },
          required: ['scheduledDate', 'title'],
        },
      },
      {
        name: 'log_biometric_readings',
        description:
          'Log one or more timestamped body measurements or weight/body-fat readings into `biometric_readings`.',
        parameters: {
          type: 'OBJECT',
          properties: {
            readings: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  metricKey: { type: 'STRING', enum: BIOMETRIC_KEYS },
                  value: { type: 'NUMBER' },
                  unit: { type: 'STRING', enum: ['lb', 'in', 'pct', 'kg', 'cm'] },
                  measuredAt: { type: 'STRING', description: 'Optional ISO timestamp; defaults to now.' },
                  notes: { type: 'STRING' },
                },
                required: ['metricKey', 'value'],
              },
            },
          },
          required: ['readings'],
        },
      },
      {
        name: 'update_nutrition_profile',
        description:
          'Patch the user nutrition profile settings in `nutrition_profiles` (goal mode, activity level, weekly rate, macro targets, overrides).',
        parameters: {
          type: 'OBJECT',
          properties: {
            goalMode: { type: 'STRING', enum: GOAL_MODES },
            activityLevel: { type: 'STRING', enum: ACTIVITY_LEVELS },
            weeklyRateLbs: { type: 'NUMBER' },
            macroPreset: { type: 'STRING', enum: MACRO_PRESETS },
            proteinGPerLb: { type: 'NUMBER' },
            fatGPerLb: { type: 'NUMBER' },
            trainingDayKcalDelta: { type: 'INTEGER' },
            customKcalOverride: { type: 'INTEGER' },
            customProteinOverride: { type: 'INTEGER' },
            customCarbsOverride: { type: 'INTEGER' },
            customFatOverride: { type: 'INTEGER' },
          },
        },
      },
    ],
  },
];

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${rand}`;
}

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(s: string): string[] {
  return normalizeText(s)
    .split(' ')
    .filter((t) => t.length > 1);
}

/**
 * Returns similarity score in [0, 1] combining exact, substring, and token overlap.
 */
function similarityScore(query: string, candidate: string, aliases: string[] = []): number {
  const qNorm = normalizeText(query);
  if (!qNorm) return 0;
  const qTokens = tokenize(qNorm);

  const targets = [candidate, ...aliases].map(normalizeText).filter(Boolean);
  let best = 0;

  for (const t of targets) {
    if (t === qNorm) return 1.0;
    if (t.includes(qNorm) || qNorm.includes(t)) {
      best = Math.max(best, 0.85);
      continue;
    }
    const tTokens = tokenize(t);
    if (qTokens.length === 0 || tTokens.length === 0) continue;

    let overlap = 0;
    for (const qt of qTokens) {
      if (tTokens.some((tt) => tt === qt || tt.startsWith(qt) || qt.startsWith(tt))) {
        overlap += 1;
      }
    }
    const union = new Set([...qTokens, ...tTokens]).size;
    const jaccard = union > 0 ? overlap / union : 0;
    const coverage = overlap / qTokens.length;
    const score = Math.max(jaccard, coverage * 0.78);
    if (score > best) best = score;
  }

  return Number(best.toFixed(2));
}

function computeMealMacros(meal: CompositeMeal, foods: FoodItem[]) {
  const foodMap = new Map(foods.map((f) => [f.id, f]));
  const yieldCount = Math.max(0.1, meal.servingsYield || 1);
  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let fiberG = 0;

  for (const ing of meal.ingredients) {
    const food = foodMap.get(ing.foodId);
    if (!food) continue;
    const factor = ing.gramWeight / 100;
    kcal += food.kcalPer100g * factor;
    proteinG += food.proteinPer100g * factor;
    carbsG += food.carbsPer100g * factor;
    fatG += food.fatPer100g * factor;
    fiberG += (food.fiberPer100g ?? 0) * factor;
  }

  return {
    perServing: {
      kcal: Math.round(kcal / yieldCount),
      proteinG: Number((proteinG / yieldCount).toFixed(1)),
      carbsG: Number((carbsG / yieldCount).toFixed(1)),
      fatG: Number((fatG / yieldCount).toFixed(1)),
      fiberG: Number((fiberG / yieldCount).toFixed(1)),
    },
  };
}

const DUPLICATE_GUARD_THRESHOLD = 0.65;

interface DuplicateCandidate {
  table: string;
  id: string;
  name: string;
  score: number;
  summary?: string;
}

function makeConflictResult(
  toolName: string,
  incomingName: string,
  matches: DuplicateCandidate[]
): ToolExecutionResult {
  const topNames = matches
    .slice(0, 3)
    .map((m) => `"${m.name}" (${m.table})`)
    .join(', ');
  return {
    response: {
      ok: false,
      needsConfirmation: true,
      incomingName,
      reason:
        'Found existing similar record(s). Ask the user whether to (1) add as a distinct new entry (then retry with confirmNew: true), (2) update an existing entry (pass its id), or (3) cancel. Do NOT retry with confirmNew: true without user confirmation.',
      existingMatches: matches.slice(0, 5),
    },
    activity: {
      id: makeId('act'),
      toolName,
      kind: 'read',
      label: `Paused to clarify "${incomingName}"`,
      detail: `Similar: ${topNames}`,
      status: 'ok',
    },
  };
}

function findSimilarMatches(
  name: string,
  candidates: Array<{ table: string; id: string; name: string; aliases?: string[]; summary?: string }>
): DuplicateCandidate[] {
  return candidates
    .map((c) => ({
      table: c.table,
      id: c.id,
      name: c.name,
      score: similarityScore(name, c.name, c.aliases ?? []),
      summary: c.summary,
    }))
    .filter((c) => c.score >= DUPLICATE_GUARD_THRESHOLD)
    .sort((a, b) => b.score - a.score);
}

export async function executeAssistantTool(
  toolName: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<ToolExecutionResult> {
  const { workingData, store } = ctx;
  const nowIso = new Date().toISOString();

  try {
    switch (toolName) {
      case 'search_database': {
        const query = String(args.query ?? '').trim();
        const tables = Array.isArray(args.tables) && args.tables.length > 0
          ? (args.tables as string[])
          : ['exercises', 'foods', 'meals', 'templates'];
        const limit = Math.min(20, Math.max(1, Number(args.limit ?? 8)));
        const results: Record<string, unknown[]> = {};

        if (tables.includes('exercises')) {
          results.exercises = workingData.exercises
            .map((e) => {
              const resolved = resolveExerciseTaxonomy(e);
              return {
                score: similarityScore(query, e.name, [
                  ...(e.aliases ?? []),
                  e.muscleGroup,
                  e.equipment,
                ]),
                id: e.id,
                name: e.name,
                aliases: e.aliases ?? [],
                muscleGroup: e.muscleGroup,
                secondaryMuscles: e.secondaryMuscles ?? [],
                equipment: e.equipment,
                leverageTier: e.leverageTier ?? 'standard',
                trackingMode: resolved.trackingMode,
                domains: resolved.domains,
                cues: e.cues,
              };
            })
            .filter((x) => x.score >= 0.3)
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);
        }

        if (tables.includes('foods')) {
          results.foods = workingData.foods
            .map((f) => ({
              score: similarityScore(query, f.name, f.aliases ?? []),
              id: f.id,
              name: f.name,
              brand: f.brand ?? null,
              category: f.category,
              prepState: f.prepState,
              kcalPer100g: f.kcalPer100g,
              proteinPer100g: f.proteinPer100g,
              carbsPer100g: f.carbsPer100g,
              fatPer100g: f.fatPer100g,
              servings: f.servings.map((s) => ({
                id: s.id,
                label: s.label,
                gramWeight: s.gramWeight,
                isDefault: Boolean(s.isDefault),
              })),
            }))
            .filter((x) => x.score >= 0.3)
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);
        }

        if (tables.includes('meals')) {
          results.meals = workingData.meals
            .map((m) => ({
              score: similarityScore(query, m.name, m.notes ? [m.notes] : []),
              id: m.id,
              name: m.name,
              servingsYield: m.servingsYield,
              ingredientCount: m.ingredients.length,
              macros: computeMealMacros(m, workingData.foods).perServing,
            }))
            .filter((x) => x.score >= 0.3)
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);
        }

        if (tables.includes('templates')) {
          results.templates = workingData.templates
            .map((t) => ({
              score: similarityScore(query, t.name, [t.codename, t.focus]),
              id: t.id,
              name: t.name,
              codename: t.codename,
              focus: t.focus,
              exerciseCount: t.exercises.length,
            }))
            .filter((x) => x.score >= 0.3)
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);
        }

        if (tables.includes('scheduled_workouts')) {
          results.scheduled_workouts = workingData.scheduledWorkouts
            .map((s) => ({
              score: similarityScore(query, `${s.title} ${s.scheduledDate}`),
              id: s.id,
              scheduledDate: s.scheduledDate,
              title: s.title,
              templateId: s.templateId ?? null,
            }))
            .filter((x) => x.score >= 0.3)
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);
        }

        if (tables.includes('food_log')) {
          results.food_log = workingData.foodLog
            .map((entry) => ({
              score: similarityScore(query, `${entry.displayName} ${entry.loggedDate}`),
              id: entry.id,
              loggedDate: entry.loggedDate,
              mealSlot: entry.mealSlot,
              displayName: entry.displayName,
              kcal: entry.kcal,
              proteinG: entry.proteinG,
            }))
            .filter((x) => x.score >= 0.3)
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);
        }

        if (tables.includes('biometric_readings')) {
          results.biometric_readings = workingData.biometricReadings
            .filter((r) => similarityScore(query, r.metricKey) >= 0.3)
            .slice(-limit)
            .reverse()
            .map((r) => ({
              id: r.id,
              metricKey: r.metricKey,
              value: r.value,
              unit: r.unit,
              measuredAt: r.measuredAt,
            }));
        }

        const totalHits = Object.values(results).reduce((sum, arr) => sum + arr.length, 0);
        return {
          response: { query, totalHits, results },
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'read',
            label: `Searched DB for "${query}"`,
            detail: `${totalHits} match${totalHits === 1 ? '' : 'es'} across ${tables.join(', ')}`,
            status: 'ok',
          },
        };
      }

      case 'get_table_overview': {
        const table = String(args.table ?? '');
        const limit = Math.min(50, Math.max(1, Number(args.limit ?? 25)));
        let payload: Record<string, unknown> = {};

        switch (table) {
          case 'exercises':
            payload = {
              table,
              count: workingData.exercises.length,
              items: workingData.exercises.slice(0, limit).map((e) => {
                const resolved = resolveExerciseTaxonomy(e);
                return {
                  id: e.id,
                  name: e.name,
                  aliases: e.aliases ?? [],
                  muscleGroup: e.muscleGroup,
                  equipment: e.equipment,
                  leverageTier: e.leverageTier ?? 'standard',
                  trackingMode: resolved.trackingMode,
                  domains: resolved.domains,
                };
              }),
            };
            break;
          case 'foods':
            payload = {
              table,
              count: workingData.foods.length,
              items: workingData.foods.slice(0, limit).map((f) => ({
                id: f.id,
                name: f.name,
                category: f.category,
                kcalPer100g: f.kcalPer100g,
                proteinPer100g: f.proteinPer100g,
              })),
            };
            break;
          case 'meals':
            payload = {
              table,
              count: workingData.meals.length,
              items: workingData.meals.slice(0, limit).map((m) => ({
                id: m.id,
                name: m.name,
                servingsYield: m.servingsYield,
                macros: computeMealMacros(m, workingData.foods).perServing,
              })),
            };
            break;
          case 'templates':
            payload = {
              table,
              count: workingData.templates.length,
              items: workingData.templates.slice(0, limit).map((t) => ({
                id: t.id,
                name: t.name,
                codename: t.codename,
                exerciseCount: t.exercises.length,
              })),
            };
            break;
          case 'scheduled_workouts':
            payload = {
              table,
              count: workingData.scheduledWorkouts.length,
              items: workingData.scheduledWorkouts.slice(-limit).map((s) => ({
                id: s.id,
                scheduledDate: s.scheduledDate,
                title: s.title,
                templateId: s.templateId ?? null,
              })),
            };
            break;
          case 'food_log':
            payload = {
              table,
              count: workingData.foodLog.length,
              today: toLocalDateKey(),
              recent: workingData.foodLog.slice(0, limit).map((l) => ({
                id: l.id,
                loggedDate: l.loggedDate,
                mealSlot: l.mealSlot,
                displayName: l.displayName,
                kcal: l.kcal,
                proteinG: l.proteinG,
              })),
            };
            break;
          case 'biometric_readings':
            payload = {
              table,
              count: workingData.biometricReadings.length,
              recent: workingData.biometricReadings.slice(-limit).reverse().map((r) => ({
                id: r.id,
                metricKey: r.metricKey,
                value: r.value,
                unit: r.unit,
                measuredAt: r.measuredAt,
              })),
            };
            break;
          case 'nutrition_profile':
            payload = { table, profile: workingData.nutritionProfile };
            break;
          default:
            throw new Error(`Unknown table "${table}"`);
        }

        return {
          response: payload,
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'read',
            label: `Inspected ${table}`,
            detail:
              typeof payload.count === 'number'
                ? `${payload.count} record${payload.count === 1 ? '' : 's'}`
                : 'Loaded profile',
            status: 'ok',
          },
        };
      }

      case 'lookup_food_nutrition': {
        const query = String(args.query ?? '').trim();
        const limit = Math.min(10, Math.max(1, Number(args.limit ?? 5)));
        if (!query) {
          throw new Error('query is required for lookup_food_nutrition.');
        }

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Open Food Facts lookup timed out after 6s')), 6000)
        );
        const matches = await Promise.race([
          searchOpenFoodFacts(query, workingData.foods, limit),
          timeoutPromise,
        ]);

        const results = matches.map((f) => ({
          name: f.name,
          brand: f.brand ?? null,
          barcode: f.barcode ?? null,
          kcalPer100g: f.kcalPer100g,
          proteinPer100g: f.proteinPer100g,
          carbsPer100g: f.carbsPer100g,
          fatPer100g: f.fatPer100g,
          fiberPer100g: f.fiberPer100g ?? 0,
          servings: f.servings.map((s) => ({
            label: s.label,
            gramWeight: s.gramWeight,
            isDefault: Boolean(s.isDefault),
          })),
        }));

        return {
          response: { query, count: results.length, source: 'open_food_facts', results },
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'read',
            label: `Looked up nutrition: "${query}"`,
            detail: `${results.length} Open Food Facts hit${results.length === 1 ? '' : 's'}`,
            status: 'ok',
          },
        };
      }

      case 'upsert_exercise': {
        const existingId = typeof args.id === 'string' && args.id.trim() ? args.id.trim() : null;
        const existing = existingId
          ? workingData.exercises.find((e) => e.id === existingId)
          : null;
        const incomingName = String(args.name ?? existing?.name ?? 'Untitled Exercise').trim();

        if (!existing && !Boolean(args.confirmNew)) {
          const similar = findSimilarMatches(
            incomingName,
            workingData.exercises.map((e) => ({
              table: 'exercises',
              id: e.id,
              name: e.name,
              aliases: e.aliases ?? [],
              summary: `${e.muscleGroup} · ${e.equipment}`,
            }))
          );
          if (similar.length > 0) {
            return makeConflictResult(toolName, incomingName, similar);
          }
        }

        const muscleGroup = MUSCLE_GROUPS.includes(args.muscleGroup as MuscleGroup)
          ? (args.muscleGroup as MuscleGroup)
          : existing?.muscleGroup ?? 'full_body';
        const equipment = EQUIPMENT_TYPES.includes(args.equipment as EquipmentType)
          ? (args.equipment as EquipmentType)
          : existing?.equipment ?? 'other';
        const secondaryMuscles = Array.isArray(args.secondaryMuscles)
          ? (args.secondaryMuscles as string[]).filter((m): m is MuscleGroup =>
              MUSCLE_GROUPS.includes(m as MuscleGroup)
            )
          : existing?.secondaryMuscles ?? [];
        const aliases = Array.isArray(args.aliases)
          ? (args.aliases as unknown[])
              .map((a) => String(a).trim())
              .filter(Boolean)
          : existing?.aliases ?? [];
        const leverageTier = LEVERAGE_TIERS.includes(args.leverageTier as ExerciseLeverageTier)
          ? (args.leverageTier as ExerciseLeverageTier)
          : existing?.leverageTier ?? 'standard';

        // Compute deterministic baseline and layer any explicit taxonomy overrides on top
        const baseline = classifyExerciseTaxonomy({
          name: incomingName,
          muscleGroup,
          secondaryMuscles,
          equipment,
        });

        const hasExplicitTaxonomy =
          args.domains !== undefined ||
          args.compound !== undefined ||
          args.isolation !== undefined ||
          args.conditioning !== undefined ||
          args.core !== undefined ||
          args.trackingMode !== undefined;

        const trackingMode = TRACKING_MODES.includes(args.trackingMode as TrackingMode)
          ? (args.trackingMode as TrackingMode)
          : existing?.trackingMode ?? baseline.trackingMode;

        const domains = Array.isArray(args.domains)
          ? (args.domains as string[]).filter((d): d is ExerciseDomain =>
              EXERCISE_DOMAINS.includes(d as ExerciseDomain)
            )
          : existing?.domains && existing.domains.length > 0
            ? existing.domains
            : baseline.domains;

        let compound: CompoundCoordinates | null =
          existing?.compound !== undefined ? existing.compound : baseline.compound;
        if (args.compound && typeof args.compound === 'object') {
          const c = args.compound as Record<string, unknown>;
          const fam = MOVEMENT_FAMILIES.includes(c.family as MovementFamily)
            ? (c.family as MovementFamily)
            : baseline.compound?.family ?? 'upper_push';
          const vecY = Math.max(-2, Math.min(2, Math.round(Number(c.vectorY ?? baseline.compound?.vectorY ?? 0)))) as VectorY;
          const freeX = Math.max(0, Math.min(3, Math.round(Number(c.freedomX ?? baseline.compound?.freedomX ?? 1)))) as PathFreedomX;
          const stabZ = Math.max(0, Math.min(2, Math.round(Number(c.stabilizationZ ?? baseline.compound?.stabilizationZ ?? 0)))) as StabilizationZ;
          compound = {
            family: fam,
            anchorName: String(c.anchorName ?? baseline.compound?.anchorName ?? incomingName),
            ...(c.isAnchor ? { isAnchor: true } : {}),
            vectorY: vecY,
            freedomX: freeX,
            stabilizationZ: stabZ,
            ...(Array.isArray(c.modifiers)
              ? { modifiers: (c.modifiers as unknown[]).map((m) => String(m).trim()).filter(Boolean) }
              : {}),
          };
        }

        let isolation: IsolationMetadata | null =
          existing?.isolation !== undefined ? existing.isolation : baseline.isolation;
        if (args.isolation && typeof args.isolation === 'object') {
          const iso = args.isolation as Record<string, unknown>;
          if (ANATOMICAL_REGION_IDS.includes(iso.primaryRegion as AnatomicalRegionId)) {
            const sec = Array.isArray(iso.secondaryRegions)
              ? (iso.secondaryRegions as string[]).filter((r): r is AnatomicalRegionId =>
                  ANATOMICAL_REGION_IDS.includes(r as AnatomicalRegionId)
                )
              : undefined;
            const prof = RESISTANCE_PROFILES.includes(iso.resistanceProfile as ResistanceProfile)
              ? (iso.resistanceProfile as ResistanceProfile)
              : 'mid_range';
            isolation = {
              primaryRegion: iso.primaryRegion as AnatomicalRegionId,
              ...(sec && sec.length > 0 ? { secondaryRegions: sec } : {}),
              resistanceProfile: prof,
            };
          }
        }

        let conditioning: ConditioningMetadata | null =
          existing?.conditioning !== undefined ? existing.conditioning : baseline.conditioning;
        if (args.conditioning && typeof args.conditioning === 'object') {
          const cond = args.conditioning as Record<string, unknown>;
          if (
            ENERGY_SYSTEMS.includes(cond.energySystem as EnergySystem) &&
            IMPACT_LOADS.includes(cond.impactLoad as ImpactLoad)
          ) {
            conditioning = {
              energySystem: cond.energySystem as EnergySystem,
              impactLoad: cond.impactLoad as ImpactLoad,
            };
          }
        }

        let core: CoreMetadata | null =
          existing?.core !== undefined ? existing.core : baseline.core;
        if (args.core && typeof args.core === 'object') {
          const cr = args.core as Record<string, unknown>;
          if (
            TRUNK_FUNCTIONS.includes(cr.trunkFunction as TrunkFunction) &&
            CORE_LOAD_TYPES.includes(cr.loadType as CoreLoadType)
          ) {
            core = {
              trunkFunction: cr.trunkFunction as TrunkFunction,
              loadType: cr.loadType as CoreLoadType,
            };
          }
        }

        const exercise: Exercise = {
          id: existing?.id ?? makeId('ex'),
          name: incomingName,
          aliases,
          muscleGroup,
          secondaryMuscles,
          equipment,
          leverageTier,
          trackingMode,
          domains: domains.length > 0 ? domains : baseline.domains,
          compound,
          isolation,
          conditioning,
          core,
          taxonomySource: hasExplicitTaxonomy
            ? 'verified'
            : existing?.taxonomySource ?? 'auto',
          cues: String(args.cues ?? existing?.cues ?? '').trim(),
          videoUrl: existing?.videoUrl ?? null,
          thumbnailUrl: existing?.thumbnailUrl ?? null,
          movieRefQuote:
            args.movieRefQuote !== undefined
              ? String(args.movieRefQuote)
              : existing?.movieRefQuote ?? null,
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };

        await store.upsertExercise(exercise);
        workingData.exercises = existing
          ? workingData.exercises.map((e) => (e.id === exercise.id ? exercise : e))
          : [exercise, ...workingData.exercises];

        const action = existing ? 'updated' : 'created';
        return {
          response: { ok: true, action, table: 'exercises', record: exercise },
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'write',
            label: `${existing ? 'Updated' : 'Added'} exercise: ${exercise.name}`,
            detail: `${exercise.muscleGroup} · ${exercise.equipment} · ${(exercise.domains ?? []).join('+')}`,
            status: 'ok',
            navTab: 'exercises',
          },
        };
      }

      case 'upsert_food': {
        const existingId = typeof args.id === 'string' && args.id.trim() ? args.id.trim() : null;
        const existing = existingId
          ? workingData.foods.find((f) => f.id === existingId)
          : null;
        const incomingName = String(args.name ?? existing?.name ?? 'Untitled Food').trim();

        if (!existing && !Boolean(args.confirmNew)) {
          const similar = findSimilarMatches(incomingName, [
            ...workingData.foods.map((f) => ({
              table: 'foods',
              id: f.id,
              name: f.name,
              aliases: f.aliases,
              summary: `${Math.round(f.kcalPer100g)} kcal/100g · ${f.proteinPer100g}g P`,
            })),
            ...workingData.meals.map((m) => ({
              table: 'meals',
              id: m.id,
              name: m.name,
              summary: `Composite meal (${m.ingredients.length} ingredients)`,
            })),
          ]);
          if (similar.length > 0) {
            return makeConflictResult(toolName, incomingName, similar);
          }
        }

        const foodId = existing?.id ?? makeId('food');
        const category = FOOD_CATEGORIES.includes(args.category as FoodCategory)
          ? (args.category as FoodCategory)
          : 'other';
        const prepState = FOOD_PREP_STATES.includes(args.prepState as FoodPrepState)
          ? (args.prepState as FoodPrepState)
          : 'prepared';

        const rawServings = Array.isArray(args.servings)
          ? (args.servings as Array<Record<string, unknown>>)
          : [];
        const servings =
          rawServings.length > 0
            ? rawServings.map((s, idx) => ({
                id: makeId('srv'),
                foodId,
                label: String(s.label ?? '1 serving').trim(),
                gramWeight: Math.max(1, Number(s.gramWeight ?? 100)),
                isDefault: s.isDefault !== undefined ? Boolean(s.isDefault) : idx === 0,
              }))
            : existing?.servings ?? [
                { id: makeId('srv'), foodId, label: '100g', gramWeight: 100, isDefault: true },
              ];

        const food: FoodItem = {
          id: foodId,
          name: String(args.name ?? existing?.name ?? 'Untitled Food').trim(),
          aliases: Array.isArray(args.aliases)
            ? (args.aliases as unknown[]).map((a) => String(a).trim()).filter(Boolean)
            : existing?.aliases ?? [],
          brand: args.brand !== undefined ? String(args.brand) : existing?.brand ?? null,
          category,
          prepState,
          barcode: existing?.barcode ?? null,
          photoUrl: existing?.photoUrl ?? null,
          source: existing?.source ?? 'llm',
          externalId: existing?.externalId ?? null,
          kcalPer100g: Math.max(0, Number(args.kcalPer100g ?? existing?.kcalPer100g ?? 0)),
          proteinPer100g: Math.max(0, Number(args.proteinPer100g ?? existing?.proteinPer100g ?? 0)),
          carbsPer100g: Math.max(0, Number(args.carbsPer100g ?? existing?.carbsPer100g ?? 0)),
          fatPer100g: Math.max(0, Number(args.fatPer100g ?? existing?.fatPer100g ?? 0)),
          fiberPer100g:
            args.fiberPer100g !== undefined
              ? Math.max(0, Number(args.fiberPer100g))
              : existing?.fiberPer100g ?? null,
          isFavorite:
            args.isFavorite !== undefined ? Boolean(args.isFavorite) : existing?.isFavorite ?? false,
          useCount: existing?.useCount ?? 0,
          lastUsedAt: existing?.lastUsedAt ?? null,
          servings,
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };

        await store.upsertFood(food);
        workingData.foods = existing
          ? workingData.foods.map((f) => (f.id === food.id ? food : f))
          : [food, ...workingData.foods];

        return {
          response: { ok: true, action: existing ? 'updated' : 'created', table: 'foods', record: food },
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'write',
            label: `${existing ? 'Updated' : 'Added'} food: ${food.name}`,
            detail: `${Math.round(food.kcalPer100g)} kcal · ${food.proteinPer100g}g P per 100g`,
            status: 'ok',
            navTab: 'nutrition',
          },
        };
      }

      case 'upsert_meal': {
        const existingId = typeof args.id === 'string' && args.id.trim() ? args.id.trim() : null;
        const existing = existingId
          ? workingData.meals.find((m) => m.id === existingId)
          : null;
        const incomingName = String(args.name ?? existing?.name ?? 'Untitled Meal').trim();

        if (!existing && !Boolean(args.confirmNew)) {
          const similar = findSimilarMatches(incomingName, [
            ...workingData.meals.map((m) => ({
              table: 'meals',
              id: m.id,
              name: m.name,
              summary: `Composite meal (${m.ingredients.length} ingredients)`,
            })),
            ...workingData.foods.map((f) => ({
              table: 'foods',
              id: f.id,
              name: f.name,
              aliases: f.aliases,
              summary: `Single food (${Math.round(f.kcalPer100g)} kcal/100g)`,
            })),
          ]);
          if (similar.length > 0) {
            return makeConflictResult(toolName, incomingName, similar);
          }
        }

        const mealId = existing?.id ?? makeId('meal');
        const rawIngredients = Array.isArray(args.ingredients)
          ? (args.ingredients as Array<Record<string, unknown>>)
          : [];

        const createdFoods: string[] = [];
        const mealIngredients: MealIngredient[] = [];

        for (const ing of rawIngredients) {
          let resolvedFoodId = typeof ing.foodId === 'string' && ing.foodId.trim() ? ing.foodId.trim() : null;
          let resolvedFood = resolvedFoodId
            ? workingData.foods.find((f) => f.id === resolvedFoodId)
            : null;

          if (!resolvedFood && ing.newFood && typeof ing.newFood === 'object') {
            const nf = ing.newFood as Record<string, unknown>;
            const nfName = String(nf.name ?? '').trim();
            // Check exact name match in workingData.foods before creating a duplicate ingredient
            const exact = workingData.foods.find(
              (f) => normalizeText(f.name) === normalizeText(nfName)
            );
            if (exact) {
              resolvedFood = exact;
              resolvedFoodId = exact.id;
            } else if (nfName) {
              const newFoodId = makeId('food');
              const servingGramWeight = Math.max(
                1,
                Number(nf.servingGramWeight ?? ing.gramWeight ?? 100)
              );
              const servingLabel = String(nf.servingLabel ?? '1 serving').trim();
              const newFood: FoodItem = {
                id: newFoodId,
                name: nfName,
                aliases: [],
                brand: null,
                category: FOOD_CATEGORIES.includes(nf.category as FoodCategory)
                  ? (nf.category as FoodCategory)
                  : 'other',
                prepState: FOOD_PREP_STATES.includes(nf.prepState as FoodPrepState)
                  ? (nf.prepState as FoodPrepState)
                  : 'prepared',
                barcode: null,
                photoUrl: null,
                source: 'llm',
                externalId: null,
                kcalPer100g: Math.max(0, Number(nf.kcalPer100g ?? 0)),
                proteinPer100g: Math.max(0, Number(nf.proteinPer100g ?? 0)),
                carbsPer100g: Math.max(0, Number(nf.carbsPer100g ?? 0)),
                fatPer100g: Math.max(0, Number(nf.fatPer100g ?? 0)),
                fiberPer100g: nf.fiberPer100g !== undefined ? Math.max(0, Number(nf.fiberPer100g)) : null,
                isFavorite: false,
                useCount: 0,
                lastUsedAt: null,
                servings: [
                  {
                    id: makeId('srv'),
                    foodId: newFoodId,
                    label: servingLabel,
                    gramWeight: servingGramWeight,
                    isDefault: true,
                  },
                ],
                createdAt: nowIso,
                updatedAt: nowIso,
              };
              await store.upsertFood(newFood);
              workingData.foods = [newFood, ...workingData.foods];
              resolvedFood = newFood;
              resolvedFoodId = newFoodId;
              createdFoods.push(newFood.name);
            }
          }

          if (!resolvedFood || !resolvedFoodId) continue;

          const defaultServing = resolvedFood.servings.find((s) => s.isDefault) ?? resolvedFood.servings[0];
          mealIngredients.push({
            id: makeId('mi'),
            mealId,
            foodId: resolvedFoodId,
            servingId: defaultServing?.id ?? null,
            quantity: Math.max(0.01, Number(ing.quantity ?? 1)),
            gramWeight: Math.max(1, Number(ing.gramWeight ?? defaultServing?.gramWeight ?? 100)),
          });
        }

        if (mealIngredients.length === 0) {
          throw new Error('A meal requires at least one valid ingredient with an existing foodId or newFood.');
        }

        const meal: CompositeMeal = {
          id: mealId,
          name: String(args.name ?? existing?.name ?? 'Untitled Meal').trim(),
          notes: args.notes !== undefined ? String(args.notes) : existing?.notes ?? null,
          servingsYield: Math.max(0.5, Number(args.servingsYield ?? existing?.servingsYield ?? 1)),
          isFavorite:
            args.isFavorite !== undefined ? Boolean(args.isFavorite) : existing?.isFavorite ?? false,
          useCount: existing?.useCount ?? 0,
          lastUsedAt: existing?.lastUsedAt ?? null,
          ingredients: mealIngredients,
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };

        await store.upsertMeal(meal);
        workingData.meals = existing
          ? workingData.meals.map((m) => (m.id === meal.id ? meal : m))
          : [meal, ...workingData.meals];

        const macros = computeMealMacros(meal, workingData.foods).perServing;
        return {
          response: {
            ok: true,
            action: existing ? 'updated' : 'created',
            table: 'meals',
            record: meal,
            createdIngredientFoods: createdFoods,
            perServingMacros: macros,
          },
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'write',
            label: `${existing ? 'Updated' : 'Added'} meal: ${meal.name}`,
            detail: `${macros.kcal} kcal · ${macros.proteinG}g P · ${macros.carbsG}g C · ${macros.fatG}g F`,
            status: 'ok',
            navTab: 'nutrition',
          },
        };
      }

      case 'log_food_entry': {
        const mealSlot = MEAL_SLOTS.includes(args.mealSlot as MealSlot)
          ? (args.mealSlot as MealSlot)
          : 'snack';
        const loggedDate =
          typeof args.loggedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.loggedDate)
            ? args.loggedDate
            : toLocalDateKey();

        const entry: FoodLogEntry = {
          id: makeId('log'),
          loggedDate,
          loggedAt: nowIso,
          mealSlot,
          foodId: typeof args.foodId === 'string' && args.foodId.trim() ? args.foodId.trim() : null,
          mealId: typeof args.mealId === 'string' && args.mealId.trim() ? args.mealId.trim() : null,
          displayName: String(args.displayName ?? 'Logged Food').trim(),
          quantity: Math.max(0.01, Number(args.quantity ?? 1)),
          unitLabel: String(args.unitLabel ?? 'serving').trim(),
          gramWeight: args.gramWeight !== undefined ? Number(args.gramWeight) : null,
          kcal: Math.round(Math.max(0, Number(args.kcal ?? 0))),
          proteinG: Number(Math.max(0, Number(args.proteinG ?? 0)).toFixed(1)),
          carbsG: Number(Math.max(0, Number(args.carbsG ?? 0)).toFixed(1)),
          fatG: Number(Math.max(0, Number(args.fatG ?? 0)).toFixed(1)),
          fiberG: args.fiberG !== undefined ? Number(Math.max(0, Number(args.fiberG)).toFixed(1)) : null,
          isEstimated: Boolean(args.isEstimated),
          notes: args.notes !== undefined ? String(args.notes) : null,
        };

        await store.addFoodLogEntries([entry]);
        workingData.foodLog = [entry, ...workingData.foodLog];

        return {
          response: { ok: true, action: 'created', table: 'food_log_entries', record: entry },
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'write',
            label: `Logged ${entry.displayName}`,
            detail: `${entry.mealSlot} · ${entry.kcal} kcal · ${entry.proteinG}g P (${entry.loggedDate})`,
            status: 'ok',
            navTab: 'nutrition',
          },
        };
      }

      case 'upsert_workout_template': {
        const existingId = typeof args.id === 'string' && args.id.trim() ? args.id.trim() : null;
        const existing = existingId
          ? workingData.templates.find((t) => t.id === existingId)
          : null;
        const incomingName = String(args.name ?? existing?.name ?? 'Untitled Workout').trim();

        if (!existing && !Boolean(args.confirmNew)) {
          const similar = findSimilarMatches(
            incomingName,
            workingData.templates.map((t) => ({
              table: 'templates',
              id: t.id,
              name: t.name,
              aliases: t.codename ? [t.codename] : [],
              summary: `${t.exercises.length} exercises`,
            }))
          );
          if (similar.length > 0) {
            return makeConflictResult(toolName, incomingName, similar);
          }
        }

        const templateId = existing?.id ?? makeId('tpl');
        const rawExercises = Array.isArray(args.exercises)
          ? (args.exercises as Array<Record<string, unknown>>)
          : [];

        const exerciseById = new Map(workingData.exercises.map((e) => [e.id, e]));
        const templateExercises = rawExercises
          .filter((item) => typeof item.exerciseId === 'string' && exerciseById.has(item.exerciseId))
          .map((item, idx) => {
            const ex = exerciseById.get(String(item.exerciseId));
            const fallbackTarget = getTemplateTargetMeta(ex).defaultTarget;
            const rawTarget = item.targetReps ?? item.targetDistance ?? item.targetDuration;
            return {
              id: makeId('te'),
              templateId,
              exerciseId: String(item.exerciseId),
              orderIndex: idx,
              targetSets: Math.max(1, Math.round(Number(item.targetSets ?? 3))),
              targetReps:
                rawTarget !== undefined && String(rawTarget).trim() !== ''
                  ? String(rawTarget).trim()
                  : fallbackTarget,
              restSeconds: Math.max(0, Math.round(Number(item.restSeconds ?? 90))),
              circuitGroup:
                typeof item.circuitGroup === 'string' && item.circuitGroup.trim()
                  ? item.circuitGroup.trim()
                  : null,
              notes: item.notes !== undefined ? String(item.notes) : null,
            };
          });

        if (templateExercises.length === 0) {
          throw new Error(
            'Workout template requires at least one exercise referencing a valid existing exerciseId.'
          );
        }

        const template: WorkoutTemplate = {
          id: templateId,
          name: String(args.name ?? existing?.name ?? 'Untitled Workout').trim(),
          codename: String(args.codename ?? existing?.codename ?? '').trim(),
          description: String(args.description ?? existing?.description ?? '').trim(),
          focus: String(args.focus ?? existing?.focus ?? '').trim(),
          exercises: templateExercises,
          createdAt: existing?.createdAt ?? nowIso,
        };

        await store.upsertTemplate(template);
        workingData.templates = existing
          ? workingData.templates.map((t) => (t.id === template.id ? template : t))
          : [...workingData.templates, template];

        return {
          response: { ok: true, action: existing ? 'updated' : 'created', table: 'workout_templates', record: template },
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'write',
            label: `${existing ? 'Updated' : 'Added'} workout: ${template.name}`,
            detail: `${template.exercises.length} exercise${template.exercises.length === 1 ? '' : 's'}`,
            status: 'ok',
            navTab: 'templates',
          },
        };
      }

      case 'upsert_scheduled_workout': {
        const existingId = typeof args.id === 'string' && args.id.trim() ? args.id.trim() : null;
        const existing = existingId
          ? workingData.scheduledWorkouts.find((w) => w.id === existingId)
          : null;

        const scheduledDate = String(args.scheduledDate ?? '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
          throw new Error('scheduledDate must be in YYYY-MM-DD format.');
        }

        const item: ScheduledWorkout = {
          id: existing?.id ?? makeId('sched'),
          scheduledDate,
          templateId:
            typeof args.templateId === 'string' && args.templateId.trim()
              ? args.templateId.trim()
              : existing?.templateId ?? null,
          title: String(args.title ?? existing?.title ?? 'Scheduled Workout').trim(),
          notes: args.notes !== undefined ? String(args.notes) : existing?.notes ?? null,
          createdAt: existing?.createdAt ?? nowIso,
        };

        await store.upsertScheduledWorkout(item);
        workingData.scheduledWorkouts = existing
          ? workingData.scheduledWorkouts.map((w) => (w.id === item.id ? item : w))
          : [...workingData.scheduledWorkouts, item];

        return {
          response: { ok: true, action: existing ? 'updated' : 'created', table: 'scheduled_workouts', record: item },
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'write',
            label: `Scheduled: ${item.title}`,
            detail: item.scheduledDate,
            status: 'ok',
            navTab: 'calendar',
          },
        };
      }

      case 'log_biometric_readings': {
        const rawReadings = Array.isArray(args.readings)
          ? (args.readings as Array<Record<string, unknown>>)
          : [];
        const readings: BiometricReading[] = [];

        for (const r of rawReadings) {
          const metricKey = r.metricKey as BiometricKey;
          if (!BIOMETRIC_KEYS.includes(metricKey)) continue;
          const value = Number(r.value);
          if (!Number.isFinite(value) || value <= 0) continue;
          const unit = (r.unit as BiometricUnit) || BIOMETRIC_META[metricKey].defaultUnit;
          readings.push({
            id: makeId('bio'),
            metricKey,
            value,
            unit,
            measuredAt: typeof r.measuredAt === 'string' && r.measuredAt ? r.measuredAt : nowIso,
            notes: r.notes !== undefined ? String(r.notes) : null,
            createdAt: nowIso,
          });
        }

        if (readings.length === 0) {
          throw new Error('No valid biometric readings provided.');
        }

        await store.addBiometricReadings(readings);
        workingData.biometricReadings = [...workingData.biometricReadings, ...readings];

        const summary = readings.map((r) => `${r.metricKey}: ${r.value} ${r.unit}`).join(', ');
        return {
          response: { ok: true, action: 'created', table: 'biometric_readings', records: readings },
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'write',
            label: `Logged ${readings.length} biometric reading${readings.length === 1 ? '' : 's'}`,
            detail: summary,
            status: 'ok',
            navTab: 'rebirth',
          },
        };
      }

      case 'update_nutrition_profile': {
        const curr = workingData.nutritionProfile;
        const next: NutritionProfile = {
          ...curr,
          goalMode: GOAL_MODES.includes(args.goalMode as NutritionGoalMode)
            ? (args.goalMode as NutritionGoalMode)
            : curr.goalMode,
          activityLevel: ACTIVITY_LEVELS.includes(args.activityLevel as ActivityLevel)
            ? (args.activityLevel as ActivityLevel)
            : curr.activityLevel,
          weeklyRateLbs:
            args.weeklyRateLbs !== undefined ? Number(args.weeklyRateLbs) : curr.weeklyRateLbs,
          macroPreset: MACRO_PRESETS.includes(args.macroPreset as MacroPreset)
            ? (args.macroPreset as MacroPreset)
            : curr.macroPreset,
          proteinGPerLb:
            args.proteinGPerLb !== undefined ? Number(args.proteinGPerLb) : curr.proteinGPerLb,
          fatGPerLb: args.fatGPerLb !== undefined ? Number(args.fatGPerLb) : curr.fatGPerLb,
          trainingDayKcalDelta:
            args.trainingDayKcalDelta !== undefined
              ? Math.round(Number(args.trainingDayKcalDelta))
              : curr.trainingDayKcalDelta,
          customKcalOverride:
            args.customKcalOverride !== undefined
              ? Math.round(Number(args.customKcalOverride))
              : curr.customKcalOverride,
          customProteinOverride:
            args.customProteinOverride !== undefined
              ? Math.round(Number(args.customProteinOverride))
              : curr.customProteinOverride,
          customCarbsOverride:
            args.customCarbsOverride !== undefined
              ? Math.round(Number(args.customCarbsOverride))
              : curr.customCarbsOverride,
          customFatOverride:
            args.customFatOverride !== undefined
              ? Math.round(Number(args.customFatOverride))
              : curr.customFatOverride,
          updatedAt: nowIso,
        };

        await store.upsertNutritionProfile(next);
        workingData.nutritionProfile = next;

        return {
          response: { ok: true, action: 'updated', table: 'nutrition_profiles', record: next },
          activity: {
            id: makeId('act'),
            toolName,
            kind: 'write',
            label: 'Updated nutrition profile',
            detail: `${next.goalMode} · ${next.activityLevel}`,
            status: 'ok',
            navTab: 'nutrition',
          },
        };
      }

      default:
        throw new Error(`Unknown tool "${toolName}"`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      response: { ok: false, error: message },
      activity: {
        id: makeId('act'),
        toolName,
        kind: toolName.startsWith('search') || toolName.startsWith('get_') ? 'read' : 'write',
        label: `Failed: ${toolName}`,
        detail: message,
        status: 'error',
      },
    };
  }
}
