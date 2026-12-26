export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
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

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles?: MuscleGroup[];
  equipment: EquipmentType;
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

export interface WorkoutSet {
  id: string;
  sessionId: string;
  exerciseId: string;
  setNumber: number;
  weightLbs: number;
  reps: number;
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
  sessions: WorkoutSession[];
  bodyMetrics: BodyMetricLog[];
  biometricReadings: BiometricReading[];
  biometricTargets: BiometricTargets;
  mediaAssets: MediaAsset[];
  scheduledWorkouts: ScheduledWorkout[];
}
