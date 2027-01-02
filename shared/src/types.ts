export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'neck'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core'
  | 'full_body';

export type EquipmentType =
  | 'barbell'
  | 'dumbbell'
  | 'cable'
  | 'machine'
  | 'bodyweight'
  | 'kettlebell'
  | 'bands'
  | 'other';

export type ExerciseLeverageTier = 'apex' | 'high' | 'standard';

export type ExerciseDomain = 'compound' | 'isolation' | 'core' | 'conditioning';
export type TaxonomySource = 'auto' | 'verified';
export type TrackingMode =
  | 'weight_reps'
  | 'bodyweight_reps'
  | 'time_distance'
  | 'time_only'
  | 'load_carry';

export type MovementFamily = 'upper_push' | 'upper_pull' | 'lower_body';
export type VectorY = -2 | -1 | 0 | 1 | 2;
export type PathFreedomX = 0 | 1 | 2 | 3; // X0 Fixed .. X3 Unilateral
export type StabilizationZ = 0 | 1 | 2;   // Z0 Braced, Z1 Free-Standing, Z2 Free-Body

export interface CompoundCoordinates {
  family: MovementFamily;
  anchorName: string;
  isAnchor?: boolean;
  vectorY: VectorY;
  freedomX: PathFreedomX;
  stabilizationZ: StabilizationZ;
  modifiers?: string[];
}

export type AnatomicalRegionId =
  | 'neck_anterior'
  | 'neck_posterior'
  | 'neck_lateral'
  | 'upper_traps'
  | 'mid_lower_traps'
  | 'front_delt'
  | 'side_delt'
  | 'rear_delt'
  | 'upper_pec'
  | 'mid_lower_pec'
  | 'serratus_anterior'
  | 'rectus_abdominis'
  | 'obliques'
  | 'lats'
  | 'biceps_long_head'
  | 'biceps_short_head'
  | 'brachialis_forearms'
  | 'triceps_long_head'
  | 'triceps_lateral_medial'
  | 'quads_rectus_femoris'
  | 'hamstrings_knee_flexion'
  | 'adductors'
  | 'glute_medius'
  | 'calves_gastrocnemius'
  | 'calves_soleus'
  | 'anterior_tibialis';

export type ResistanceProfile = 'lengthened' | 'mid_range' | 'shortened';

export interface IsolationMetadata {
  primaryRegion: AnatomicalRegionId;
  secondaryRegions?: AnatomicalRegionId[];
  resistanceProfile: ResistanceProfile;
}

export type EnergySystem =
  | 'aerobic_base'
  | 'threshold'
  | 'anaerobic_glycolytic'
  | 'anaerobic_alactic';
export type ImpactLoad = 'low_impact' | 'moderate_impact' | 'high_impact';

export interface ConditioningMetadata {
  energySystem: EnergySystem;
  impactLoad: ImpactLoad;
}

export type TrunkFunction =
  | 'flexion'
  | 'anti_extension'
  | 'extension'
  | 'rotation_control'
  | 'lateral_carry';
export type CoreLoadType = 'dynamic' | 'isometric';

export interface CoreMetadata {
  trunkFunction: TrunkFunction;
  loadType: CoreLoadType;
}

export interface Exercise {
  id: string;
  name: string;
  aliases?: string[];
  muscleGroup: MuscleGroup;
  secondaryMuscles?: MuscleGroup[];
  equipment: EquipmentType;
  leverageTier?: ExerciseLeverageTier | null;
  trackingMode?: TrackingMode;
  domains?: ExerciseDomain[];
  compound?: CompoundCoordinates | null;
  isolation?: IsolationMetadata | null;
  conditioning?: ConditioningMetadata | null;
  core?: CoreMetadata | null;
  taxonomySource?: TaxonomySource | null;
  cues: string;
  videoUrl?: string | null;
  thumbnailUrl?: string | null;
  movieRefQuote?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateExercise {
  id: string;
  templateId: string;
  exerciseId: string;
  orderIndex: number;
  targetSets: number;
  targetReps: string; // e.g. "8-10" or "5"
  restSeconds: number;
  circuitGroup?: string | null;
  notes?: string | null;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  codename: string; // e.g. "OPERATION LEHIGH // PUSH"
  description: string;
  focus: string;
  exercises: TemplateExercise[];
  createdAt: string;
}

export type TrainingBlockCategory = 'conditioning' | 'core' | 'emphasis';

export interface TrainingBlockExercise {
  id: string;
  blockId: string;
  exerciseId: string;
  orderIndex: number;
  targetSets: number;
  targetReps: string;
  restSeconds: number;
  circuitGroup?: string | null;
  notes?: string | null;
}

export interface TrainingBlock {
  id: string;
  name: string;
  category: TrainingBlockCategory;
  focusLabel: string; // e.g. "Shoulders", "Forearms", "Core", "Conditioning"
  targetMuscleGroups: MuscleGroup[];
  description: string;
  estimatedMinutes: number;
  exercises: TrainingBlockExercise[];
  createdAt: string;
}

export interface WorkoutSet {
  id: string;
  sessionId: string;
  exerciseId: string;
  setNumber: number;
  weightLbs: number;
  reps: number;
  durationSeconds?: number | null;
  distanceMeters?: number | null;
  rpe?: number | null;
  isWarmup?: boolean;
  isPr?: boolean;
  completed: boolean;
  completedAt?: string | null;
}

export interface WorkoutSession {
  id: string;
  templateId?: string | null;
  name: string;
  startedAt: string;
  endedAt?: string | null;
  bodyweightLbs?: number | null;
  notes?: string | null;
  sets: WorkoutSet[];
}

export interface BodyMetricLog {
  id: string;
  loggedAt: string;
  weightLbs: number;
  chestIn?: number | null;
  armsIn?: number | null;
  waistIn?: number | null;
  shouldersIn?: number | null;
  thighsIn?: number | null;
  photoUrl?: string | null;
  notes?: string | null;
}

export type SceneSlotKey =
  | 'hero_banner'
  | 'workout_start'
  | 'workout_complete'
  | 'pr_celebration'
  | 'rest_timer_bg'
  | 'exercise_complete'
  | 'transformation_before'
  | 'transformation_after'
  | 'camp_lehigh_reel';

export interface MediaAsset {
  id: string;
  slotKey: SceneSlotKey;
  title: string;
  caption: string;
  sceneQuote: string;
  mediaType: 'video' | 'image';
  url?: string | null;
  loop?: boolean;
  muted?: boolean;
  updatedAt: string;
}

export interface PersonalRecord {
  exerciseId: string;
  exerciseName: string;
  bestWeightLbs: number;
  bestReps: number;
  estimated1RM: number;
  achievedAt: string;
  isBodyweight?: boolean;
  bodyweightLbs?: number | null;
  effectiveWeightLbs?: number;
}

export interface RankTier {
  id: string;
  code: string;
  title: string;
  minScore: number;
  badgeColor: string;
}

export interface ScheduledWorkout {
  id: string;
  scheduledDate: string; // YYYY-MM-DD (local date)
  templateId?: string | null;
  title: string;
  notes?: string | null;
  createdAt: string;
}

export type BiometricKey =
  | 'weight'
  | 'waist'
  | 'neck'
  | 'shoulders'
  | 'chest'
  | 'arms'
  | 'thighs'
  | 'calves'
  | 'hips'
  | 'body_fat_pct'
  | 'height'
  | 'wrist';

export type BiometricUnit = 'lb' | 'in' | 'pct' | 'kg' | 'cm';
export type BiometricSex = 'male' | 'female';
export type BiometricTargetPreset = 'supersoldier' | 'athletic' | 'custom';
export type NutritionGoalMode = 'cut' | 'maintain' | 'lean_bulk' | 'bulk';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very_active';
export type MacroPreset = 'balanced' | 'high_carb' | 'lower_carb' | 'custom';
export type FoodPrepState = 'raw' | 'cooked' | 'prepared';
export type FoodSource = 'seed' | 'user' | 'usda' | 'open_food_facts' | 'llm';
export type FoodCategory =
  | 'protein'
  | 'carb'
  | 'fat'
  | 'dairy'
  | 'fruit'
  | 'vegetable'
  | 'supplement'
  | 'beverage'
  | 'other';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'peri_workout' | 'snack';

export interface NutritionProfile {
  id: string;
  birthDate: string; // YYYY-MM-DD
  activityLevel: ActivityLevel;
  goalMode: NutritionGoalMode;
  weeklyRateLbs: number;
  macroPreset: MacroPreset;
  proteinGPerLb: number;
  fatGPerLb: number;
  trainingDayKcalDelta: number;
  customKcalOverride?: number | null;
  customProteinOverride?: number | null;
  customCarbsOverride?: number | null;
  customFatOverride?: number | null;
  updatedAt: string;
}

export interface FoodServing {
  id: string;
  foodId: string;
  label: string; // e.g. '1 large egg', '1 scoop', '1 cup cooked'
  gramWeight: number;
  isDefault?: boolean;
}

export interface FoodItem {
  id: string;
  name: string;
  aliases: string[];
  brand?: string | null;
  category: FoodCategory;
  prepState: FoodPrepState;
  barcode?: string | null;
  photoUrl?: string | null;
  source: FoodSource;
  externalId?: string | null;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g?: number | null;
  isFavorite?: boolean;
  useCount: number;
  lastUsedAt?: string | null;
  servings: FoodServing[];
  createdAt: string;
  updatedAt: string;
}

export interface MealIngredient {
  id: string;
  mealId: string;
  foodId: string;
  servingId?: string | null;
  quantity: number;
  gramWeight: number;
}

export interface CompositeMeal {
  id: string;
  name: string;
  notes?: string | null;
  servingsYield: number;
  isFavorite?: boolean;
  useCount: number;
  lastUsedAt?: string | null;
  ingredients: MealIngredient[];
  createdAt: string;
  updatedAt: string;
}

export interface FoodLogEntry {
  id: string;
  loggedDate: string; // YYYY-MM-DD local date
  loggedAt: string; // ISO timestamp
  mealSlot: MealSlot;
  foodId?: string | null;
  mealId?: string | null;
  displayName: string;
  quantity: number;
  unitLabel: string;
  gramWeight?: number | null;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number | null;
  isEstimated?: boolean;
  notes?: string | null;
}

export interface DailyNutritionTarget {
  targetDate: string; // YYYY-MM-DD
  weightLbsUsed: number;
  bmr: number;
  tdee: number;
  targetKcal: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  goalMode: NutritionGoalMode;
  isTrainingDay: boolean;
  updatedAt: string;
}

export type FoodCaptureSource = 'dictate' | 'photo';
export type FoodMatchType = 'db_food' | 'db_meal' | 'visual_match' | 'llm_estimate' | 'unmatched';

export interface ResolvedFoodCandidate {
  id: string;
  rawPhrase: string;
  matchType: FoodMatchType;
  confidence: number;
  foodId?: string | null;
  mealId?: string | null;
  displayName: string;
  quantity: number;
  unitLabel: string;
  gramWeight: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  saveToLibrary: boolean;
  photoUrl?: string | null;
}

export interface FoodCaptureResponse {
  source: FoodCaptureSource;
  transcriptOrHint: string;
  candidates: ResolvedFoodCandidate[];
  usedLlm: boolean;
  suggestedMealName?: string | null;
  visualMatchScore?: number | null;
  photoUrl?: string | null;
  embedding?: number[] | null;
}

export interface BiometricReading {
  id: string;
  metricKey: BiometricKey;
  value: number;
  unit: BiometricUnit;
  measuredAt: string; // ISO timestamp
  checkinId?: string | null;
  notes?: string | null;
  createdAt?: string;
}

export interface BiometricTargets {
  id: string;
  modelPreset: BiometricTargetPreset;
  sex: BiometricSex;
  targetWeightLbs?: number | null;
  targetBodyFatPct?: number | null;
  targetWaistIn?: number | null;
  targetShouldersIn?: number | null;
  targetChestIn?: number | null;
  targetArmsIn?: number | null;
  targetThighsIn?: number | null;
  targetVTaperRatio: number; // default 1.618 (band 1.60 - 1.64)
  maxWhtr: number; // default 0.47
  updatedAt: string;
}

export interface BiometricDirective {
  id: string;
  domain: 'nutrition' | 'training' | 'measurement';
  priority: 'high' | 'medium' | 'positive' | 'info';
  title: string;
  action: string;
  rationale: string;
  targetMuscleGroups?: MuscleGroup[];
  suggestedGoalMode?: NutritionGoalMode;
  metricKeysUsed: BiometricKey[];
  confidence: 'high' | 'medium' | 'low';
}

export interface AppDataset {
  exercises: Exercise[];
  templates: WorkoutTemplate[];
  trainingBlocks?: TrainingBlock[];
  sessions: WorkoutSession[];
  bodyMetrics: BodyMetricLog[];
  biometricReadings: BiometricReading[];
  biometricTargets: BiometricTargets;
  nutritionProfile: NutritionProfile;
  foods: FoodItem[];
  meals: CompositeMeal[];
  foodLog: FoodLogEntry[];
  dailyNutritionTargets: DailyNutritionTarget[];
  mediaAssets: MediaAsset[];
  scheduledWorkouts: ScheduledWorkout[];
}
