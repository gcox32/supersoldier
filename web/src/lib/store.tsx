import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  backfillReadingsFromBodyMetrics,
  calculateNutritionTargets,
  computeBiometricSummary,
  DEFAULT_BIOMETRIC_TARGETS,
  DEFAULT_NUTRITION_PROFILE,
  isDateTrainingDay,
  resolveBodyweightAtDate,
  SEED_DATASET,
  SEED_FOODS,
  SEED_MEALS,
  type AppDataset,
  type BiometricReading,
  type BiometricTargets,
  type BodyMetricLog,
  type CompositeMeal,
  type DailyNutritionTarget,
  type Exercise,
  type FoodItem,
  type FoodLogEntry,
  type MediaAsset,
  type NutritionProfile,
  type SceneSlotKey,
  type ScheduledWorkout,
  type TrainingBlock,
  type WorkoutSession,
  type WorkoutTemplate,
} from '@supersoldier/shared';
import { isSupabaseConfigured, STORAGE_BUCKET, supabase } from './supabase';

const STORAGE_KEY = 'supersoldier_ssr_dataset_v1';

interface StoreContextValue {
  data: AppDataset;
  loading: boolean;
  syncMode: 'supabase' | 'local';
  statusMessage: string | null;
  refresh: () => Promise<void>;
  seedSupabase: () => Promise<void>;
  // Exercises
  upsertExercise: (exercise: Exercise) => Promise<void>;
  bulkAddExercises: (exercises: Exercise[]) => Promise<void>;
  deleteExercise: (id: string) => Promise<void>;
  // Templates
  upsertTemplate: (template: WorkoutTemplate) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  // Media Vault
  updateMediaAsset: (slotKey: SceneSlotKey, patch: Partial<MediaAsset>) => Promise<void>;
  restoreMediaFromStorage: () => Promise<number>;
  // Body Metrics & Timestamped Biometrics
  addBodyMetric: (log: BodyMetricLog) => Promise<void>;
  deleteBodyMetric: (id: string) => Promise<void>;
  addBiometricReadings: (readings: BiometricReading[]) => Promise<void>;
  deleteBiometricReading: (id: string) => Promise<void>;
  upsertBiometricTargets: (targets: BiometricTargets) => Promise<void>;
  // Sessions
  addSession: (session: WorkoutSession) => Promise<void>;
  updateSessionBodyweight: (sessionId: string, bodyweightLbs: number | null) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  // Scheduled Workouts (Calendar)
  upsertScheduledWorkout: (item: ScheduledWorkout) => Promise<void>;
  deleteScheduledWorkout: (id: string) => Promise<void>;
  // Nutrition
  upsertNutritionProfile: (profile: NutritionProfile) => Promise<void>;
  upsertFood: (food: FoodItem) => Promise<void>;
  deleteFood: (id: string) => Promise<void>;
  upsertMeal: (meal: CompositeMeal) => Promise<void>;
  deleteMeal: (id: string) => Promise<void>;
  addFoodLogEntries: (entries: FoodLogEntry[]) => Promise<void>;
  deleteFoodLogEntry: (id: string) => Promise<void>;
  copyFoodLogFromDate: (sourceDate: string, targetDate: string) => Promise<number>;
  // Import/Export
  importDataset: (dataset: AppDataset) => void;
  resetLocalDemo: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadLocalDataset(): AppDataset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_DATASET;
    const parsed = JSON.parse(raw) as AppDataset;
    if (!parsed.exercises || !parsed.mediaAssets) return SEED_DATASET;
    const mediaMap = new Map(parsed.mediaAssets.map((m) => [m.slotKey, m]));
    return {
      ...parsed,
      trainingBlocks:
        parsed.trainingBlocks && parsed.trainingBlocks.length > 0
          ? parsed.trainingBlocks
          : SEED_DATASET.trainingBlocks ?? [],
      mediaAssets: SEED_DATASET.mediaAssets.map((slot) => mediaMap.get(slot.slotKey) ?? slot),
      scheduledWorkouts: parsed.scheduledWorkouts ?? SEED_DATASET.scheduledWorkouts,
      biometricReadings:
        parsed.biometricReadings ??
        (parsed.bodyMetrics?.length
          ? backfillReadingsFromBodyMetrics(parsed.bodyMetrics)
          : SEED_DATASET.biometricReadings),
      biometricTargets: parsed.biometricTargets ?? DEFAULT_BIOMETRIC_TARGETS,
      nutritionProfile: parsed.nutritionProfile ?? DEFAULT_NUTRITION_PROFILE,
      foods: parsed.foods && parsed.foods.length > 0 ? parsed.foods : SEED_FOODS,
      meals: parsed.meals ?? SEED_MEALS,
      foodLog: parsed.foodLog ?? [],
      dailyNutritionTargets: parsed.dailyNutritionTargets ?? [],
    };
  } catch {
    return SEED_DATASET;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppDataset>(() => loadLocalDataset());
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const flashStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage((curr) => (curr === msg ? null : curr)), 3500);
  }, []);

  // Persist locally whenever data changes in local mode
  useEffect(() => {
    if (!isSupabaseConfigured) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage quota issues for large data URLs
      }
    }
  }, [data]);

  const fetchFromSupabase = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [
        exRes,
        tplRes,
        teRes,
        tbRes,
        tbeRes,
        sessRes,
        setRes,
        bmRes,
        mediaRes,
        schedRes,
        brRes,
        btRes,
        npRes,
        foodRes,
        fsRes,
        mealRes,
        miRes,
        logRes,
        dtRes,
      ] = await Promise.all([
        supabase.from('exercises').select('*').order('name'),
        supabase.from('workout_templates').select('*').order('created_at'),
        supabase.from('template_exercises').select('*').order('order_index'),
        supabase.from('training_blocks').select('*').order('created_at'),
        supabase.from('training_block_exercises').select('*').order('order_index'),
        supabase.from('workout_sessions').select('*').order('started_at', { ascending: false }),
        supabase.from('workout_sets').select('*').order('set_number'),
        supabase.from('body_metrics').select('*').order('logged_at', { ascending: true }),
        supabase.from('media_assets').select('*'),
        supabase.from('scheduled_workouts').select('*').order('scheduled_date', { ascending: true }),
        supabase.from('biometric_readings').select('*').order('measured_at', { ascending: true }),
        supabase.from('biometric_targets').select('*').eq('id', 'default').maybeSingle(),
        supabase.from('nutrition_profiles').select('*').eq('id', 'default').maybeSingle(),
        supabase.from('foods').select('*').order('name'),
        supabase.from('food_servings').select('*'),
        supabase.from('meals').select('*').order('name'),
        supabase.from('meal_ingredients').select('*'),
        supabase.from('food_log_entries').select('*').order('logged_at', { ascending: true }),
        supabase.from('daily_nutrition_targets').select('*').order('target_date', { ascending: false }),
      ]);

      const exercises: Exercise[] = (exRes.data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        aliases: r.aliases ?? [],
        muscleGroup: r.muscle_group,
        secondaryMuscles: r.secondary_muscles ?? [],
        equipment: r.equipment,
        leverageTier: r.leverage_tier ?? 'standard',
        trackingMode: r.tracking_mode ?? undefined,
        domains: Array.isArray(r.domains) && r.domains.length > 0 ? r.domains : undefined,
        taxonomySource: r.taxonomy_source ?? undefined,
        compound: r.compound ?? undefined,
        isolation: r.isolation ?? undefined,
        conditioning: r.conditioning ?? undefined,
        core: r.core ?? undefined,
        cues: r.cues ?? '',
        videoUrl: r.video_url,
        thumbnailUrl: r.thumbnail_url,
        movieRefQuote: r.movie_ref_quote,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));

      const templateExercisesByTpl = new Map<string, WorkoutTemplate['exercises']>();
      for (const r of teRes.data ?? []) {
        const list = templateExercisesByTpl.get(r.template_id) ?? [];
        list.push({
          id: r.id,
          templateId: r.template_id,
          exerciseId: r.exercise_id,
          orderIndex: r.order_index,
          targetSets: r.target_sets,
          targetReps: r.target_reps,
          restSeconds: r.rest_seconds,
          circuitGroup: r.circuit_group ?? null,
          notes: r.notes,
        });
        templateExercisesByTpl.set(r.template_id, list);
      }

      const templates: WorkoutTemplate[] = (tplRes.data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        codename: r.codename ?? '',
        description: r.description ?? '',
        focus: r.focus ?? '',
        createdAt: r.created_at,
        exercises: templateExercisesByTpl.get(r.id) ?? [],
      }));

      const blockExercisesByBlock = new Map<string, TrainingBlock['exercises']>();
      for (const r of tbeRes.data ?? []) {
        const list = blockExercisesByBlock.get(r.block_id) ?? [];
        list.push({
          id: r.id,
          blockId: r.block_id,
          exerciseId: r.exercise_id,
          orderIndex: r.order_index,
          targetSets: r.target_sets,
          targetReps: r.target_reps,
          restSeconds: r.rest_seconds,
          circuitGroup: r.circuit_group ?? null,
          notes: r.notes,
        });
        blockExercisesByBlock.set(r.block_id, list);
      }

      const dbTrainingBlocks: TrainingBlock[] | null = tbRes.error
        ? null
        : (tbRes.data ?? []).map((r) => ({
            id: r.id,
            name: r.name,
            category: (r.category ?? 'emphasis') as TrainingBlock['category'],
            focusLabel: r.focus_label ?? '',
            targetMuscleGroups: r.target_muscle_groups ?? [],
            description: r.description ?? '',
            estimatedMinutes: Number(r.estimated_minutes ?? 10),
            createdAt: r.created_at,
            exercises: blockExercisesByBlock.get(r.id) ?? [],
          }));

      const setsBySess = new Map<string, WorkoutSession['sets']>();
      for (const r of setRes.data ?? []) {
        const list = setsBySess.get(r.session_id) ?? [];
        list.push({
          id: r.id,
          sessionId: r.session_id,
          exerciseId: r.exercise_id,
          setNumber: r.set_number,
          weightLbs: Number(r.weight_lbs),
          reps: r.reps,
          durationSeconds: r.duration_seconds != null ? Number(r.duration_seconds) : null,
          distanceMeters: r.distance_meters != null ? Number(r.distance_meters) : null,
          rpe: r.rpe != null ? Number(r.rpe) : null,
          isWarmup: r.is_warmup,
          isPr: r.is_pr,
          completed: r.completed,
          completedAt: r.completed_at,
        });
        setsBySess.set(r.session_id, list);
      }

      const sessions: WorkoutSession[] = (sessRes.data ?? []).map((r) => ({
        id: r.id,
        templateId: r.template_id,
        name: r.name,
        startedAt: r.started_at,
        endedAt: r.ended_at,
        bodyweightLbs: r.bodyweight_lbs != null ? Number(r.bodyweight_lbs) : null,
        notes: r.notes,
        sets: setsBySess.get(r.id) ?? [],
      }));

      const bodyMetrics: BodyMetricLog[] = (bmRes.data ?? []).map((r) => ({
        id: r.id,
        loggedAt: r.logged_at,
        weightLbs: Number(r.weight_lbs),
        chestIn: r.chest_in != null ? Number(r.chest_in) : null,
        armsIn: r.arms_in != null ? Number(r.arms_in) : null,
        waistIn: r.waist_in != null ? Number(r.waist_in) : null,
        shouldersIn: r.shoulders_in != null ? Number(r.shoulders_in) : null,
        thighsIn: r.thighs_in != null ? Number(r.thighs_in) : null,
        photoUrl: r.photo_url,
        notes: r.notes,
      }));

      const dbMedia: MediaAsset[] = (mediaRes.data ?? []).map((r) => ({
        id: r.id,
        slotKey: r.slot_key,
        title: r.title,
        caption: r.caption ?? '',
        sceneQuote: r.scene_quote ?? '',
        mediaType: r.media_type,
        url: r.url,
        loop: r.loop,
        muted: r.muted,
        updatedAt: r.updated_at,
      }));

      // Merge default scene slots so every slot is always present
      const mediaMap = new Map(dbMedia.map((m) => [m.slotKey, m]));
      const mediaAssets = SEED_DATASET.mediaAssets.map((slot) => mediaMap.get(slot.slotKey) ?? slot);

      const scheduledWorkouts: ScheduledWorkout[] | null = schedRes.error
        ? null
        : (schedRes.data ?? []).map((r) => ({
            id: r.id,
            scheduledDate: r.scheduled_date,
            templateId: r.template_id,
            title: r.title,
            notes: r.notes,
            createdAt: r.created_at,
          }));

      const biometricReadings: BiometricReading[] = brRes.error
        ? backfillReadingsFromBodyMetrics(bodyMetrics)
        : (brRes.data ?? []).map((r) => ({
            id: r.id,
            metricKey: r.metric_key,
            value: Number(r.value),
            unit: r.unit,
            measuredAt: r.measured_at,
            checkinId: r.checkin_id,
            notes: r.notes,
            createdAt: r.created_at,
          }));

      const bt = !btRes.error ? btRes.data : null;
      const biometricTargets: BiometricTargets = bt
        ? {
            id: bt.id,
            modelPreset: bt.model_preset ?? 'supersoldier',
            sex: bt.sex ?? 'male',
            targetWeightLbs: bt.target_weight_lbs != null ? Number(bt.target_weight_lbs) : null,
            targetBodyFatPct: bt.target_body_fat_pct != null ? Number(bt.target_body_fat_pct) : null,
            targetWaistIn: bt.target_waist_in != null ? Number(bt.target_waist_in) : null,
            targetShouldersIn: bt.target_shoulders_in != null ? Number(bt.target_shoulders_in) : null,
            targetChestIn: bt.target_chest_in != null ? Number(bt.target_chest_in) : null,
            targetArmsIn: bt.target_arms_in != null ? Number(bt.target_arms_in) : null,
            targetThighsIn: bt.target_thighs_in != null ? Number(bt.target_thighs_in) : null,
            targetVTaperRatio: bt.target_v_taper_ratio != null ? Number(bt.target_v_taper_ratio) : 1.618,
            maxWhtr: bt.max_whtr != null ? Number(bt.max_whtr) : 0.47,
            updatedAt: bt.updated_at ?? new Date().toISOString(),
          }
        : DEFAULT_BIOMETRIC_TARGETS;

      const np = !npRes.error ? npRes.data : null;
      const nutritionProfile: NutritionProfile = np
        ? {
            id: np.id,
            birthDate: np.birth_date ?? '1995-01-01',
            activityLevel: np.activity_level ?? 'moderate',
            goalMode: np.goal_mode ?? 'lean_bulk',
            weeklyRateLbs: Number(np.weekly_rate_lbs ?? 0.5),
            macroPreset: np.macro_preset ?? 'balanced',
            proteinGPerLb: Number(np.protein_g_per_lb ?? 1.0),
            fatGPerLb: Number(np.fat_g_per_lb ?? 0.32),
            trainingDayKcalDelta: Number(np.training_day_kcal_delta ?? 0),
            customKcalOverride: np.custom_kcal_override != null ? Number(np.custom_kcal_override) : null,
            customProteinOverride: np.custom_protein_override != null ? Number(np.custom_protein_override) : null,
            customCarbsOverride: np.custom_carbs_override != null ? Number(np.custom_carbs_override) : null,
            customFatOverride: np.custom_fat_override != null ? Number(np.custom_fat_override) : null,
            updatedAt: np.updated_at ?? new Date().toISOString(),
          }
        : DEFAULT_NUTRITION_PROFILE;

      const servingsByFood = new Map<string, FoodItem['servings']>();
      if (!fsRes.error) {
        for (const s of fsRes.data ?? []) {
          const list = servingsByFood.get(s.food_id) ?? [];
          list.push({
            id: s.id,
            foodId: s.food_id,
            label: s.label,
            gramWeight: Number(s.gram_weight),
            isDefault: Boolean(s.is_default),
          });
          servingsByFood.set(s.food_id, list);
        }
      }

      const dbFoods: FoodItem[] | null = foodRes.error
        ? null
        : (foodRes.data ?? []).map((r) => ({
            id: r.id,
            name: r.name,
            aliases: r.aliases ?? [],
            brand: r.brand,
            category: r.category ?? 'other',
            prepState: r.prep_state ?? 'prepared',
            barcode: r.barcode,
            photoUrl: r.photo_url,
            source: r.source ?? 'user',
            externalId: r.external_id,
            kcalPer100g: Number(r.kcal_per_100g),
            proteinPer100g: Number(r.protein_per_100g),
            carbsPer100g: Number(r.carbs_per_100g),
            fatPer100g: Number(r.fat_per_100g),
            fiberPer100g: r.fiber_per_100g != null ? Number(r.fiber_per_100g) : null,
            isFavorite: Boolean(r.is_favorite),
            useCount: Number(r.use_count ?? 0),
            lastUsedAt: r.last_used_at,
            servings: servingsByFood.get(r.id) ?? [],
            createdAt: r.created_at,
            updatedAt: r.updated_at,
          }));

      const ingByMeal = new Map<string, CompositeMeal['ingredients']>();
      if (!miRes.error) {
        for (const i of miRes.data ?? []) {
          const list = ingByMeal.get(i.meal_id) ?? [];
          list.push({
            id: i.id,
            mealId: i.meal_id,
            foodId: i.food_id,
            servingId: i.serving_id,
            quantity: Number(i.quantity),
            gramWeight: Number(i.gram_weight),
          });
          ingByMeal.set(i.meal_id, list);
        }
      }

      const dbMeals: CompositeMeal[] | null = mealRes.error
        ? null
        : (mealRes.data ?? []).map((r) => ({
            id: r.id,
            name: r.name,
            notes: r.notes,
            servingsYield: Number(r.servings_yield ?? 1),
            isFavorite: Boolean(r.is_favorite),
            useCount: Number(r.use_count ?? 0),
            lastUsedAt: r.last_used_at,
            ingredients: ingByMeal.get(r.id) ?? [],
            createdAt: r.created_at,
            updatedAt: r.updated_at,
          }));

      const dbFoodLog: FoodLogEntry[] | null = logRes.error
        ? null
        : (logRes.data ?? []).map((r) => ({
            id: r.id,
            loggedDate: r.logged_date,
            loggedAt: r.logged_at,
            mealSlot: r.meal_slot ?? 'snack',
            foodId: r.food_id,
            mealId: r.meal_id,
            displayName: r.display_name,
            quantity: Number(r.quantity),
            unitLabel: r.unit_label ?? 'serving',
            gramWeight: r.gram_weight != null ? Number(r.gram_weight) : null,
            kcal: Number(r.kcal),
            proteinG: Number(r.protein_g),
            carbsG: Number(r.carbs_g),
            fatG: Number(r.fat_g),
            fiberG: r.fiber_g != null ? Number(r.fiber_g) : null,
            isEstimated: Boolean(r.is_estimated),
            notes: r.notes,
          }));

      const dbDailyTargets: DailyNutritionTarget[] | null = dtRes.error
        ? null
        : (dtRes.data ?? []).map((r) => ({
            targetDate: r.target_date,
            weightLbsUsed: Number(r.weight_lbs_used),
            bmr: Number(r.bmr),
            tdee: Number(r.tdee),
            targetKcal: Number(r.target_kcal),
            targetProteinG: Number(r.target_protein_g),
            targetCarbsG: Number(r.target_carbs_g),
            targetFatG: Number(r.target_fat_g),
            goalMode: r.goal_mode ?? 'lean_bulk',
            isTrainingDay: Boolean(r.is_training_day),
            updatedAt: r.updated_at ?? new Date().toISOString(),
          }));

      setData((prev) => ({
        exercises,
        templates,
        trainingBlocks:
          dbTrainingBlocks && dbTrainingBlocks.length > 0
            ? dbTrainingBlocks
            : prev.trainingBlocks && prev.trainingBlocks.length > 0
              ? prev.trainingBlocks
              : SEED_DATASET.trainingBlocks ?? [],
        sessions,
        bodyMetrics,
        biometricReadings,
        biometricTargets,
        nutritionProfile,
        foods: dbFoods && dbFoods.length > 0 ? dbFoods : prev.foods.length > 0 ? prev.foods : SEED_FOODS,
        meals: dbMeals && dbMeals.length > 0 ? dbMeals : prev.meals.length > 0 ? prev.meals : SEED_MEALS,
        foodLog: dbFoodLog ?? prev.foodLog,
        dailyNutritionTargets: dbDailyTargets ?? prev.dailyNutritionTargets,
        mediaAssets,
        scheduledWorkouts: scheduledWorkouts ?? prev.scheduledWorkouts,
      }));
    } catch (err) {
      console.error(err);
      flashStatus('Supabase fetch failed — check credentials & schema.');
    } finally {
      setLoading(false);
    }
  }, [flashStatus]);

  useEffect(() => {
    if (isSupabaseConfigured) {
      void fetchFromSupabase();
    }
  }, [fetchFromSupabase]);

  const seedSupabase = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      await supabase.from('exercises').upsert(
        SEED_DATASET.exercises.map((e) => ({
          id: e.id,
          name: e.name,
          aliases: e.aliases ?? [],
          muscle_group: e.muscleGroup,
          secondary_muscles: e.secondaryMuscles ?? [],
          equipment: e.equipment,
          leverage_tier: e.leverageTier ?? 'standard',
          ...(e.trackingMode ? { tracking_mode: e.trackingMode } : {}),
          ...(e.domains ? { domains: e.domains } : {}),
          ...(e.taxonomySource ? { taxonomy_source: e.taxonomySource } : {}),
          ...(e.compound !== undefined ? { compound: e.compound } : {}),
          ...(e.isolation !== undefined ? { isolation: e.isolation } : {}),
          ...(e.conditioning !== undefined ? { conditioning: e.conditioning } : {}),
          ...(e.core !== undefined ? { core: e.core } : {}),
          cues: e.cues,
          video_url: e.videoUrl ?? null,
          thumbnail_url: e.thumbnailUrl ?? null,
          movie_ref_quote: e.movieRefQuote ?? null,
          created_at: e.createdAt,
          updated_at: e.updatedAt,
        })),
        { onConflict: 'id', ignoreDuplicates: true }
      );
      await supabase.from('workout_templates').upsert(
        SEED_DATASET.templates.map((t) => ({
          id: t.id,
          name: t.name,
          codename: t.codename,
          description: t.description,
          focus: t.focus,
          created_at: t.createdAt,
        })),
        { onConflict: 'id', ignoreDuplicates: true }
      );
      await supabase.from('template_exercises').upsert(
        SEED_DATASET.templates.flatMap((t) =>
          t.exercises.map((te) => ({
            id: te.id,
            template_id: t.id,
            exercise_id: te.exerciseId,
            order_index: te.orderIndex,
            target_sets: te.targetSets,
            target_reps: te.targetReps,
            rest_seconds: te.restSeconds,
            circuit_group: te.circuitGroup ?? null,
            notes: te.notes ?? null,
          }))
        ),
        { onConflict: 'id', ignoreDuplicates: true }
      );
      if ((SEED_DATASET.trainingBlocks ?? []).length > 0) {
        await supabase.from('training_blocks').upsert(
          (SEED_DATASET.trainingBlocks ?? []).map((b) => ({
            id: b.id,
            name: b.name,
            category: b.category,
            focus_label: b.focusLabel,
            target_muscle_groups: b.targetMuscleGroups,
            description: b.description,
            estimated_minutes: b.estimatedMinutes,
            created_at: b.createdAt,
          })),
          { onConflict: 'id', ignoreDuplicates: true }
        );
        await supabase.from('training_block_exercises').upsert(
          (SEED_DATASET.trainingBlocks ?? []).flatMap((b) =>
            b.exercises.map((tbe) => ({
              id: tbe.id,
              block_id: b.id,
              exercise_id: tbe.exerciseId,
              order_index: tbe.orderIndex,
              target_sets: tbe.targetSets,
              target_reps: tbe.targetReps,
              rest_seconds: tbe.restSeconds,
              circuit_group: tbe.circuitGroup ?? null,
              notes: tbe.notes ?? null,
            }))
          ),
          { onConflict: 'id', ignoreDuplicates: true }
        );
      }
      await supabase.from('media_assets').upsert(
        SEED_DATASET.mediaAssets.map((m) => ({
          id: m.id,
          slot_key: m.slotKey,
          title: m.title,
          caption: m.caption,
          scene_quote: m.sceneQuote,
          media_type: m.mediaType,
          url: m.url ?? null,
          loop: m.loop ?? true,
          muted: m.muted ?? true,
          updated_at: m.updatedAt,
        })),
        { onConflict: 'slot_key', ignoreDuplicates: true }
      );
      await supabase.from('foods').upsert(
        SEED_FOODS.map((f) => ({
          id: f.id,
          name: f.name,
          aliases: f.aliases,
          brand: f.brand ?? null,
          category: f.category,
          prep_state: f.prepState,
          barcode: f.barcode ?? null,
          photo_url: f.photoUrl ?? null,
          source: f.source,
          external_id: f.externalId ?? null,
          kcal_per_100g: f.kcalPer100g,
          protein_per_100g: f.proteinPer100g,
          carbs_per_100g: f.carbsPer100g,
          fat_per_100g: f.fatPer100g,
          fiber_per_100g: f.fiberPer100g ?? null,
          is_favorite: Boolean(f.isFavorite),
          use_count: f.useCount,
          last_used_at: f.lastUsedAt ?? null,
          created_at: f.createdAt,
          updated_at: f.updatedAt,
        })),
        { onConflict: 'id', ignoreDuplicates: true }
      );
      await supabase.from('food_servings').upsert(
        SEED_FOODS.flatMap((f) =>
          f.servings.map((s) => ({
            id: s.id,
            food_id: f.id,
            label: s.label,
            gram_weight: s.gramWeight,
            is_default: Boolean(s.isDefault),
          }))
        ),
        { onConflict: 'id', ignoreDuplicates: true }
      );
      if ((SEED_DATASET.trainingBlocks ?? []).length > 0) {
        await supabase.from('training_blocks').upsert(
          (SEED_DATASET.trainingBlocks ?? []).map((b) => ({
            id: b.id,
            name: b.name,
            category: b.category,
            focus_label: b.focusLabel,
            target_muscle_groups: b.targetMuscleGroups,
            description: b.description,
            estimated_minutes: b.estimatedMinutes,
            created_at: b.createdAt,
          })),
          { onConflict: 'id', ignoreDuplicates: true }
        );
        await supabase.from('training_block_exercises').upsert(
          (SEED_DATASET.trainingBlocks ?? []).flatMap((b) =>
            b.exercises.map((tbe) => ({
              id: tbe.id,
              block_id: b.id,
              exercise_id: tbe.exerciseId,
              order_index: tbe.orderIndex,
              target_sets: tbe.targetSets,
              target_reps: tbe.targetReps,
              rest_seconds: tbe.restSeconds,
              circuit_group: tbe.circuitGroup ?? null,
              notes: tbe.notes ?? null,
            }))
          ),
          { onConflict: 'id', ignoreDuplicates: true }
        );
      }
      await supabase.from('meals').upsert(
        SEED_MEALS.map((m) => ({
          id: m.id,
          name: m.name,
          notes: m.notes ?? null,
          servings_yield: m.servingsYield,
          is_favorite: Boolean(m.isFavorite),
          use_count: m.useCount,
          last_used_at: m.lastUsedAt ?? null,
          created_at: m.createdAt,
          updated_at: m.updatedAt,
        })),
        { onConflict: 'id', ignoreDuplicates: true }
      );
      await supabase.from('meal_ingredients').upsert(
        SEED_MEALS.flatMap((m) =>
          m.ingredients.map((i) => ({
            id: i.id,
            meal_id: m.id,
            food_id: i.foodId,
            serving_id: i.servingId ?? null,
            quantity: i.quantity,
            gram_weight: i.gramWeight,
          }))
        ),
        { onConflict: 'id', ignoreDuplicates: true }
      );
      if ((SEED_DATASET.trainingBlocks ?? []).length > 0) {
        await supabase.from('training_blocks').upsert(
          (SEED_DATASET.trainingBlocks ?? []).map((b) => ({
            id: b.id,
            name: b.name,
            category: b.category,
            focus_label: b.focusLabel,
            target_muscle_groups: b.targetMuscleGroups,
            description: b.description,
            estimated_minutes: b.estimatedMinutes,
            created_at: b.createdAt,
          })),
          { onConflict: 'id', ignoreDuplicates: true }
        );
        await supabase.from('training_block_exercises').upsert(
          (SEED_DATASET.trainingBlocks ?? []).flatMap((b) =>
            b.exercises.map((tbe) => ({
              id: tbe.id,
              block_id: b.id,
              exercise_id: tbe.exerciseId,
              order_index: tbe.orderIndex,
              target_sets: tbe.targetSets,
              target_reps: tbe.targetReps,
              rest_seconds: tbe.restSeconds,
              circuit_group: tbe.circuitGroup ?? null,
              notes: tbe.notes ?? null,
            }))
          ),
          { onConflict: 'id', ignoreDuplicates: true }
        );
      }
      await fetchFromSupabase();
      flashStatus('Starter exercises, templates, media & food staples seeded to Supabase.');
    } finally {
      setLoading(false);
    }
  }, [fetchFromSupabase, flashStatus]);

  const upsertExercise = useCallback(
    async (exercise: Exercise) => {
      setData((prev) => {
        const exists = prev.exercises.some((e) => e.id === exercise.id);
        return {
          ...prev,
          exercises: exists
            ? prev.exercises.map((e) => (e.id === exercise.id ? exercise : e))
            : [exercise, ...prev.exercises],
        };
      });
      if (supabase) {
        await supabase.from('exercises').upsert({
          id: exercise.id,
          name: exercise.name,
          aliases: exercise.aliases ?? [],
          muscle_group: exercise.muscleGroup,
          secondary_muscles: exercise.secondaryMuscles ?? [],
          equipment: exercise.equipment,
          leverage_tier: exercise.leverageTier ?? 'standard',
          ...(exercise.trackingMode ? { tracking_mode: exercise.trackingMode } : {}),
          ...(exercise.domains ? { domains: exercise.domains } : {}),
          ...(exercise.taxonomySource ? { taxonomy_source: exercise.taxonomySource } : {}),
          ...(exercise.compound !== undefined ? { compound: exercise.compound } : {}),
          ...(exercise.isolation !== undefined ? { isolation: exercise.isolation } : {}),
          ...(exercise.conditioning !== undefined ? { conditioning: exercise.conditioning } : {}),
          ...(exercise.core !== undefined ? { core: exercise.core } : {}),
          cues: exercise.cues,
          video_url: exercise.videoUrl ?? null,
          thumbnail_url: exercise.thumbnailUrl ?? null,
          movie_ref_quote: exercise.movieRefQuote ?? null,
          created_at: exercise.createdAt,
          updated_at: exercise.updatedAt,
        });
      }
      flashStatus(`Saved "${exercise.name}"`);
    },
    [flashStatus]
  );

  const bulkAddExercises = useCallback(
    async (exercises: Exercise[]) => {
      if (exercises.length === 0) return;
      setData((prev) => ({
        ...prev,
        exercises: [...exercises, ...prev.exercises],
      }));
      if (supabase) {
        await supabase.from('exercises').upsert(
          exercises.map((e) => ({
            id: e.id,
            name: e.name,
            aliases: e.aliases ?? [],
            muscle_group: e.muscleGroup,
            secondary_muscles: e.secondaryMuscles ?? [],
            equipment: e.equipment,
            leverage_tier: e.leverageTier ?? 'standard',
            cues: e.cues,
            video_url: e.videoUrl ?? null,
            thumbnail_url: e.thumbnailUrl ?? null,
            movie_ref_quote: e.movieRefQuote ?? null,
            created_at: e.createdAt,
            updated_at: e.updatedAt,
          }))
        );
      }
      flashStatus(`Imported ${exercises.length} exercises.`);
    },
    [flashStatus]
  );

  const deleteExercise = useCallback(
    async (id: string) => {
      setData((prev) => ({
        ...prev,
        exercises: prev.exercises.filter((e) => e.id !== id),
      }));
      if (supabase) {
        await supabase.from('exercises').delete().eq('id', id);
      }
      flashStatus('Exercise removed.');
    },
    [flashStatus]
  );

  const upsertTemplate = useCallback(
    async (template: WorkoutTemplate) => {
      setData((prev) => {
        const exists = prev.templates.some((t) => t.id === template.id);
        return {
          ...prev,
          templates: exists
            ? prev.templates.map((t) => (t.id === template.id ? template : t))
            : [...prev.templates, template],
        };
      });
      if (supabase) {
        await supabase.from('workout_templates').upsert({
          id: template.id,
          name: template.name,
          codename: template.codename,
          description: template.description,
          focus: template.focus,
          created_at: template.createdAt,
        });
        await supabase.from('template_exercises').delete().eq('template_id', template.id);
        if (template.exercises.length > 0) {
          await supabase.from('template_exercises').insert(
            template.exercises.map((te, idx) => ({
              id: te.id,
              template_id: template.id,
              exercise_id: te.exerciseId,
              order_index: idx,
              target_sets: te.targetSets,
              target_reps: te.targetReps,
              rest_seconds: te.restSeconds,
              circuit_group: te.circuitGroup ?? null,
              notes: te.notes ?? null,
            }))
          );
        }
      }
      flashStatus(`Saved workout "${template.name}"`);
    },
    [flashStatus]
  );

  const deleteTemplate = useCallback(
    async (id: string) => {
      setData((prev) => ({
        ...prev,
        templates: prev.templates.filter((t) => t.id !== id),
      }));
      if (supabase) {
        await supabase.from('workout_templates').delete().eq('id', id);
      }
      flashStatus('Workout deleted.');
    },
    [flashStatus]
  );

  const restoreMediaFromStorage = useCallback(async (): Promise<number> => {
    if (!supabase) return 0;
    setLoading(true);
    let restoredCount = 0;
    try {
      const videoExts = ['.mp4', '.mov', '.m4v', '.webm'];
      const validExts = [...videoExts, '.jpg', '.jpeg', '.png', '.webp'];

      for (const slot of SEED_DATASET.mediaAssets) {
        const folder = `scenes/${slot.slotKey}`;
        const { data: files, error } = await supabase.storage.from(STORAGE_BUCKET).list(folder, {
          limit: 20,
          sortBy: { column: 'updated_at', order: 'desc' },
        });
        if (error || !files || files.length === 0) continue;

        const match = files.find((f) => {
          const lower = f.name.toLowerCase();
          return validExts.some((ext) => lower.endsWith(ext));
        });
        if (!match) continue;

        const path = `${folder}/${match.name}`;
        const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
        const lower = match.name.toLowerCase();
        const mediaType: 'video' | 'image' = videoExts.some((ext) => lower.endsWith(ext))
          ? 'video'
          : 'image';

        const { error: upErr } = await supabase.from('media_assets').upsert(
          {
            id: slot.id,
            slot_key: slot.slotKey,
            title: slot.title,
            caption: slot.caption,
            scene_quote: slot.sceneQuote,
            media_type: mediaType,
            url: pub.publicUrl,
            loop: slot.loop ?? true,
            muted: slot.muted ?? true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'slot_key' }
        );
        if (!upErr) restoredCount += 1;
      }

      await fetchFromSupabase();
      flashStatus(
        restoredCount > 0
          ? `Restored ${restoredCount} clip/still slot${restoredCount === 1 ? '' : 's'} from Storage.`
          : 'No uploaded files found in ssr-media/scenes/.'
      );
      return restoredCount;
    } finally {
      setLoading(false);
    }
  }, [fetchFromSupabase, flashStatus]);

  const updateMediaAsset = useCallback(
    async (slotKey: SceneSlotKey, patch: Partial<MediaAsset>) => {
      let updatedAsset: MediaAsset | null = null;
      setData((prev) => ({
        ...prev,
        mediaAssets: prev.mediaAssets.map((m) => {
          if (m.slotKey !== slotKey) return m;
          updatedAsset = { ...m, ...patch, updatedAt: new Date().toISOString() };
          return updatedAsset;
        }),
      }));
      if (supabase && updatedAsset) {
        const a = updatedAsset as MediaAsset;
        await supabase.from('media_assets').upsert({
          id: a.id,
          slot_key: a.slotKey,
          title: a.title,
          caption: a.caption,
          scene_quote: a.sceneQuote,
          media_type: a.mediaType,
          url: a.url ?? null,
          loop: a.loop ?? true,
          muted: a.muted ?? true,
          updated_at: a.updatedAt,
        });
      }
      flashStatus(`Updated reel slot: ${slotKey}`);
    },
    [flashStatus]
  );

  const addBiometricReadings = useCallback(
    async (readings: BiometricReading[]) => {
      if (readings.length === 0) return;
      setData((prev) => {
        const incomingIds = new Set(readings.map((r) => r.id));
        const merged = [
          ...prev.biometricReadings.filter((r) => !incomingIds.has(r.id)),
          ...readings,
        ].sort((a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime());
        return { ...prev, biometricReadings: merged };
      });
      if (supabase) {
        await supabase.from('biometric_readings').upsert(
          readings.map((r) => ({
            id: r.id,
            metric_key: r.metricKey,
            value: r.value,
            unit: r.unit,
            measured_at: r.measuredAt,
            checkin_id: r.checkinId ?? null,
            notes: r.notes ?? null,
          }))
        );
      }
      flashStatus(
        readings.length === 1
          ? `Logged ${readings[0].metricKey.replace('_', ' ')} reading.`
          : `Logged ${readings.length} biometric readings.`
      );
    },
    [flashStatus]
  );

  const deleteBiometricReading = useCallback(async (id: string) => {
    setData((prev) => ({
      ...prev,
      biometricReadings: prev.biometricReadings.filter((r) => r.id !== id),
    }));
    if (supabase) {
      await supabase.from('biometric_readings').delete().eq('id', id);
    }
  }, []);

  const upsertBiometricTargets = useCallback(
    async (targets: BiometricTargets) => {
      const updated: BiometricTargets = { ...targets, updatedAt: new Date().toISOString() };
      setData((prev) => ({ ...prev, biometricTargets: updated }));
      if (supabase) {
        await supabase.from('biometric_targets').upsert({
          id: updated.id,
          model_preset: updated.modelPreset,
          sex: updated.sex,
          target_weight_lbs: updated.targetWeightLbs ?? null,
          target_body_fat_pct: updated.targetBodyFatPct ?? null,
          target_waist_in: updated.targetWaistIn ?? null,
          target_shoulders_in: updated.targetShouldersIn ?? null,
          target_chest_in: updated.targetChestIn ?? null,
          target_arms_in: updated.targetArmsIn ?? null,
          target_thighs_in: updated.targetThighsIn ?? null,
          target_v_taper_ratio: updated.targetVTaperRatio,
          max_whtr: updated.maxWhtr,
          updated_at: updated.updatedAt,
        });
      }
      flashStatus('Updated biometric targets.');
    },
    [flashStatus]
  );

  const addBodyMetric = useCallback(
    async (log: BodyMetricLog) => {
      const mirroredReadings = backfillReadingsFromBodyMetrics([log]);
      setData((prev) => ({
        ...prev,
        bodyMetrics: [...prev.bodyMetrics, log].sort(
          (a, b) => new Date(a.loggedAt).getTime() - new Date(b.loggedAt).getTime()
        ),
        biometricReadings: [...prev.biometricReadings, ...mirroredReadings].sort(
          (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime()
        ),
      }));
      if (supabase) {
        await supabase.from('body_metrics').upsert({
          id: log.id,
          logged_at: log.loggedAt,
          weight_lbs: log.weightLbs,
          chest_in: log.chestIn ?? null,
          arms_in: log.armsIn ?? null,
          waist_in: log.waistIn ?? null,
          shoulders_in: log.shouldersIn ?? null,
          thighs_in: log.thighsIn ?? null,
          photo_url: log.photoUrl ?? null,
          notes: log.notes ?? null,
        });
        if (mirroredReadings.length > 0) {
          await supabase.from('biometric_readings').upsert(
            mirroredReadings.map((r) => ({
              id: r.id,
              metric_key: r.metricKey,
              value: r.value,
              unit: r.unit,
              measured_at: r.measuredAt,
              checkin_id: r.checkinId ?? null,
              notes: r.notes ?? null,
            }))
          );
        }
      }
      flashStatus('Logged Project: Rebirth measurement.');
    },
    [flashStatus]
  );

  const deleteBodyMetric = useCallback(
    async (id: string) => {
      setData((prev) => ({
        ...prev,
        bodyMetrics: prev.bodyMetrics.filter((b) => b.id !== id),
      }));
      if (supabase) {
        await supabase.from('body_metrics').delete().eq('id', id);
      }
    },
    []
  );

  const addSession = useCallback(
    async (session: WorkoutSession) => {
      const resolvedBw =
        session.bodyweightLbs != null && session.bodyweightLbs > 0
          ? session.bodyweightLbs
          : resolveBodyweightAtDate(session.startedAt, data.biometricReadings, data.bodyMetrics);
      const sessionWithBw: WorkoutSession = {
        ...session,
        bodyweightLbs: resolvedBw,
      };
      setData((prev) => ({
        ...prev,
        sessions: [sessionWithBw, ...prev.sessions],
      }));
      if (supabase) {
        await supabase.from('workout_sessions').upsert({
          id: sessionWithBw.id,
          template_id: sessionWithBw.templateId ?? null,
          name: sessionWithBw.name,
          started_at: sessionWithBw.startedAt,
          ended_at: sessionWithBw.endedAt ?? null,
          bodyweight_lbs: sessionWithBw.bodyweightLbs ?? null,
          notes: sessionWithBw.notes ?? null,
        });
        if (sessionWithBw.sets.length > 0) {
          await supabase.from('workout_sets').upsert(
            sessionWithBw.sets.map((s) => ({
              id: s.id,
              session_id: sessionWithBw.id,
              exercise_id: s.exerciseId,
              set_number: s.setNumber,
              weight_lbs: s.weightLbs,
              reps: s.reps,
              duration_seconds: s.durationSeconds ?? null,
              distance_meters: s.distanceMeters ?? null,
              rpe: s.rpe ?? null,
              is_warmup: s.isWarmup ?? false,
              is_pr: s.isPr ?? false,
              completed: s.completed,
              completed_at: s.completedAt ?? null,
            }))
          );
        }
      }
      flashStatus(`Logged workout "${sessionWithBw.name}"`);
    },
    [data.biometricReadings, data.bodyMetrics, flashStatus]
  );

  const updateSessionBodyweight = useCallback(
    async (sessionId: string, bodyweightLbs: number | null) => {
      const normalized =
        bodyweightLbs != null && Number.isFinite(bodyweightLbs) && bodyweightLbs > 0
          ? Math.round(bodyweightLbs * 10) / 10
          : null;
      setData((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId ? { ...s, bodyweightLbs: normalized } : s
        ),
      }));
      if (supabase) {
        await supabase
          .from('workout_sessions')
          .update({ bodyweight_lbs: normalized })
          .eq('id', sessionId);
      }
      flashStatus(
        normalized != null
          ? `Session bodyweight set to ${normalized} lb`
          : 'Cleared session bodyweight snapshot'
      );
    },
    [flashStatus]
  );

  const deleteSession = useCallback(async (id: string) => {
    setData((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== id),
    }));
    if (supabase) {
      await supabase.from('workout_sessions').delete().eq('id', id);
    }
  }, []);

  const upsertScheduledWorkout = useCallback(
    async (item: ScheduledWorkout) => {
      setData((prev) => {
        const exists = prev.scheduledWorkouts.some((w) => w.id === item.id);
        const next = exists
          ? prev.scheduledWorkouts.map((w) => (w.id === item.id ? item : w))
          : [...prev.scheduledWorkouts, item];
        return {
          ...prev,
          scheduledWorkouts: next.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate)),
        };
      });
      if (supabase) {
        await supabase.from('scheduled_workouts').upsert({
          id: item.id,
          scheduled_date: item.scheduledDate,
          template_id: item.templateId ?? null,
          title: item.title,
          notes: item.notes ?? null,
          created_at: item.createdAt,
        });
      }
      flashStatus(`Scheduled "${item.title}" for ${item.scheduledDate}`);
    },
    [flashStatus]
  );

  const deleteScheduledWorkout = useCallback(
    async (id: string) => {
      setData((prev) => ({
        ...prev,
        scheduledWorkouts: prev.scheduledWorkouts.filter((w) => w.id !== id),
      }));
      if (supabase) {
        await supabase.from('scheduled_workouts').delete().eq('id', id);
      }
      flashStatus('Removed planned workout.');
    },
    [flashStatus]
  );

  // --- Nutrition Mutations ---

  const upsertNutritionProfile = useCallback(
    async (profile: NutritionProfile) => {
      const updated: NutritionProfile = { ...profile, updatedAt: new Date().toISOString() };
      setData((prev) => ({ ...prev, nutritionProfile: updated }));
      if (supabase) {
        await supabase.from('nutrition_profiles').upsert({
          id: updated.id,
          birth_date: updated.birthDate,
          activity_level: updated.activityLevel,
          goal_mode: updated.goalMode,
          weekly_rate_lbs: updated.weeklyRateLbs,
          macro_preset: updated.macroPreset,
          protein_g_per_lb: updated.proteinGPerLb,
          fat_g_per_lb: updated.fatGPerLb,
          training_day_kcal_delta: updated.trainingDayKcalDelta,
          custom_kcal_override: updated.customKcalOverride ?? null,
          custom_protein_override: updated.customProteinOverride ?? null,
          custom_carbs_override: updated.customCarbsOverride ?? null,
          custom_fat_override: updated.customFatOverride ?? null,
          updated_at: updated.updatedAt,
        });
      }
      flashStatus('Updated nutrition targets & profile.');
    },
    [flashStatus]
  );

  const upsertFood = useCallback(
    async (food: FoodItem) => {
      const updated: FoodItem = { ...food, updatedAt: new Date().toISOString() };
      setData((prev) => {
        const exists = prev.foods.some((f) => f.id === updated.id);
        return {
          ...prev,
          foods: exists
            ? prev.foods.map((f) => (f.id === updated.id ? updated : f))
            : [updated, ...prev.foods],
        };
      });
      if (supabase) {
        await supabase.from('foods').upsert({
          id: updated.id,
          name: updated.name,
          aliases: updated.aliases,
          brand: updated.brand ?? null,
          category: updated.category,
          prep_state: updated.prepState,
          barcode: updated.barcode ?? null,
          photo_url: updated.photoUrl ?? null,
          source: updated.source,
          external_id: updated.externalId ?? null,
          kcal_per_100g: updated.kcalPer100g,
          protein_per_100g: updated.proteinPer100g,
          carbs_per_100g: updated.carbsPer100g,
          fat_per_100g: updated.fatPer100g,
          fiber_per_100g: updated.fiberPer100g ?? null,
          is_favorite: Boolean(updated.isFavorite),
          use_count: updated.useCount,
          last_used_at: updated.lastUsedAt ?? null,
          created_at: updated.createdAt,
          updated_at: updated.updatedAt,
        });
        await supabase.from('food_servings').delete().eq('food_id', updated.id);
        if (updated.servings.length > 0) {
          await supabase.from('food_servings').insert(
            updated.servings.map((s) => ({
              id: s.id,
              food_id: updated.id,
              label: s.label,
              gram_weight: s.gramWeight,
              is_default: Boolean(s.isDefault),
            }))
          );
        }
      }
      flashStatus(`Saved food "${updated.name}"`);
    },
    [flashStatus]
  );

  const deleteFood = useCallback(
    async (id: string) => {
      setData((prev) => ({
        ...prev,
        foods: prev.foods.filter((f) => f.id !== id),
      }));
      if (supabase) {
        await supabase.from('foods').delete().eq('id', id);
      }
      flashStatus('Food removed.');
    },
    [flashStatus]
  );

  const upsertMeal = useCallback(
    async (meal: CompositeMeal) => {
      const updated: CompositeMeal = { ...meal, updatedAt: new Date().toISOString() };
      setData((prev) => {
        const exists = prev.meals.some((m) => m.id === updated.id);
        return {
          ...prev,
          meals: exists
            ? prev.meals.map((m) => (m.id === updated.id ? updated : m))
            : [updated, ...prev.meals],
        };
      });
      if (supabase) {
        await supabase.from('meals').upsert({
          id: updated.id,
          name: updated.name,
          notes: updated.notes ?? null,
          servings_yield: updated.servingsYield,
          is_favorite: Boolean(updated.isFavorite),
          use_count: updated.useCount,
          last_used_at: updated.lastUsedAt ?? null,
          created_at: updated.createdAt,
          updated_at: updated.updatedAt,
        });
        await supabase.from('meal_ingredients').delete().eq('meal_id', updated.id);
        if (updated.ingredients.length > 0) {
          await supabase.from('meal_ingredients').insert(
            updated.ingredients.map((i) => ({
              id: i.id,
              meal_id: updated.id,
              food_id: i.foodId,
              serving_id: i.servingId ?? null,
              quantity: i.quantity,
              gram_weight: i.gramWeight,
            }))
          );
        }
      }
      flashStatus(`Saved meal "${updated.name}"`);
    },
    [flashStatus]
  );

  const deleteMeal = useCallback(
    async (id: string) => {
      setData((prev) => ({
        ...prev,
        meals: prev.meals.filter((m) => m.id !== id),
      }));
      if (supabase) {
        await supabase.from('meals').delete().eq('id', id);
      }
      flashStatus('Saved meal removed.');
    },
    [flashStatus]
  );

  const addFoodLogEntries = useCallback(
    async (entries: FoodLogEntry[]) => {
      if (entries.length === 0) return;
      const nowIso = new Date().toISOString();
      const usedFoodIds = new Set(entries.map((e) => e.foodId).filter(Boolean) as string[]);
      const usedMealIds = new Set(entries.map((e) => e.mealId).filter(Boolean) as string[]);
      const loggedDates = Array.from(new Set(entries.map((e) => e.loggedDate)));

      // Snapshot daily nutrition target for each logged date so historical targets stay accurate
      const bio = computeBiometricSummary(
        data.biometricReadings,
        data.biometricTargets,
        data.sessions,
        data.exercises
      );
      const snapshots: DailyNutritionTarget[] = loggedDates.map((dateKey) => {
        const isTrain = isDateTrainingDay(dateKey, data.scheduledWorkouts, data.sessions);
        const t = calculateNutritionTargets({
          profile: data.nutritionProfile,
          biometricSummary: bio,
          sex: data.biometricTargets.sex,
          isTrainingDay: isTrain,
        });
        return {
          targetDate: dateKey,
          weightLbsUsed: t.weightLbsUsed,
          bmr: t.bmr,
          tdee: t.tdee,
          targetKcal: t.targetKcal,
          targetProteinG: t.targetProteinG,
          targetCarbsG: t.targetCarbsG,
          targetFatG: t.targetFatG,
          goalMode: data.nutritionProfile.goalMode,
          isTrainingDay: isTrain,
          updatedAt: nowIso,
        };
      });
      const snapDates = new Set(snapshots.map((s) => s.targetDate));

      setData((prev) => ({
        ...prev,
        foodLog: [...prev.foodLog, ...entries],
        dailyNutritionTargets: [
          ...prev.dailyNutritionTargets.filter((s) => !snapDates.has(s.targetDate)),
          ...snapshots,
        ],
        foods: prev.foods.map((f) =>
          usedFoodIds.has(f.id) ? { ...f, useCount: f.useCount + 1, lastUsedAt: nowIso } : f
        ),
        meals: prev.meals.map((m) =>
          usedMealIds.has(m.id) ? { ...m, useCount: m.useCount + 1, lastUsedAt: nowIso } : m
        ),
      }));

      if (supabase) {
        await supabase.from('food_log_entries').upsert(
          entries.map((e) => ({
            id: e.id,
            logged_date: e.loggedDate,
            logged_at: e.loggedAt,
            meal_slot: e.mealSlot,
            food_id: e.foodId ?? null,
            meal_id: e.mealId ?? null,
            display_name: e.displayName,
            quantity: e.quantity,
            unit_label: e.unitLabel,
            gram_weight: e.gramWeight ?? null,
            kcal: e.kcal,
            protein_g: e.proteinG,
            carbs_g: e.carbsG,
            fat_g: e.fatG,
            fiber_g: e.fiberG ?? null,
            is_estimated: Boolean(e.isEstimated),
            notes: e.notes ?? null,
          }))
        );
        await supabase.from('daily_nutrition_targets').upsert(
          snapshots.map((s) => ({
            target_date: s.targetDate,
            weight_lbs_used: s.weightLbsUsed,
            bmr: s.bmr,
            tdee: s.tdee,
            target_kcal: s.targetKcal,
            target_protein_g: s.targetProteinG,
            target_carbs_g: s.targetCarbsG,
            target_fat_g: s.targetFatG,
            goal_mode: s.goalMode,
            is_training_day: s.isTrainingDay,
            updated_at: s.updatedAt,
          }))
        );
      }
      flashStatus(
        entries.length === 1
          ? `Logged "${entries[0].displayName}"`
          : `Logged ${entries.length} food items.`
      );
    },
    [
      data.biometricReadings,
      data.biometricTargets,
      data.sessions,
      data.exercises,
      data.scheduledWorkouts,
      data.nutritionProfile,
      flashStatus,
    ]
  );

  const deleteFoodLogEntry = useCallback(async (id: string) => {
    setData((prev) => ({
      ...prev,
      foodLog: prev.foodLog.filter((e) => e.id !== id),
    }));
    if (supabase) {
      await supabase.from('food_log_entries').delete().eq('id', id);
    }
  }, []);

  const copyFoodLogFromDate = useCallback(
    async (sourceDate: string, targetDate: string): Promise<number> => {
      const sourceEntries = data.foodLog.filter((e) => e.loggedDate === sourceDate);
      if (sourceEntries.length === 0) {
        flashStatus(`No entries found on ${sourceDate}.`);
        return 0;
      }
      const nowIso = new Date().toISOString();
      const baseTs = Date.now();
      const cloned: FoodLogEntry[] = sourceEntries.map((e, idx) => ({
        ...e,
        id: `fl-${baseTs}-${idx}`,
        loggedDate: targetDate,
        loggedAt: nowIso,
      }));
      await addFoodLogEntries(cloned);
      return cloned.length;
    },
    [data.foodLog, addFoodLogEntries, flashStatus]
  );

  const importDataset = useCallback(
    (dataset: AppDataset) => {
      setData(dataset);
      flashStatus('Imported JSON dataset.');
    },
    [flashStatus]
  );

  const resetLocalDemo = useCallback(() => {
    setData(SEED_DATASET);
    localStorage.removeItem(STORAGE_KEY);
    flashStatus('Reset to starter data.');
  }, [flashStatus]);

  return (
    <StoreContext.Provider
      value={{
        data,
        loading,
        syncMode: isSupabaseConfigured ? 'supabase' : 'local',
        statusMessage,
        refresh: fetchFromSupabase,
        seedSupabase,
        upsertExercise,
        bulkAddExercises,
        deleteExercise,
        upsertTemplate,
        deleteTemplate,
        updateMediaAsset,
        restoreMediaFromStorage,
        addBodyMetric,
        deleteBodyMetric,
        addBiometricReadings,
        deleteBiometricReading,
        upsertBiometricTargets,
        addSession,
        updateSessionBodyweight,
        deleteSession,
        upsertScheduledWorkout,
        deleteScheduledWorkout,
        upsertNutritionProfile,
        upsertFood,
        deleteFood,
        upsertMeal,
        deleteMeal,
        addFoodLogEntries,
        deleteFoodLogEntry,
        copyFoodLogFromDate,
        importDataset,
        resetLocalDemo,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
