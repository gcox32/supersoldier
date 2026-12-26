import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  backfillReadingsFromBodyMetrics,
  DEFAULT_BIOMETRIC_TARGETS,
  SEED_DATASET,
  type AppDataset,
  type BiometricReading,
  type BiometricTargets,
  type BodyMetricLog,
  type Exercise,
  type MediaAsset,
  type SceneSlotKey,
  type ScheduledWorkout,
  type WorkoutSession,
  type WorkoutTemplate,
} from '@supersoldier/shared';
import { isSupabaseConfigured, supabase } from './supabase';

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
  // Body Metrics & Timestamped Biometrics
  addBodyMetric: (log: BodyMetricLog) => Promise<void>;
  deleteBodyMetric: (id: string) => Promise<void>;
  addBiometricReadings: (readings: BiometricReading[]) => Promise<void>;
  deleteBiometricReading: (id: string) => Promise<void>;
  upsertBiometricTargets: (targets: BiometricTargets) => Promise<void>;
  // Sessions
  addSession: (session: WorkoutSession) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  // Scheduled Workouts (Calendar)
  upsertScheduledWorkout: (item: ScheduledWorkout) => Promise<void>;
  deleteScheduledWorkout: (id: string) => Promise<void>;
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
      mediaAssets: SEED_DATASET.mediaAssets.map((slot) => mediaMap.get(slot.slotKey) ?? slot),
      scheduledWorkouts: parsed.scheduledWorkouts ?? SEED_DATASET.scheduledWorkouts,
      biometricReadings:
        parsed.biometricReadings ??
        (parsed.bodyMetrics?.length
          ? backfillReadingsFromBodyMetrics(parsed.bodyMetrics)
          : SEED_DATASET.biometricReadings),
      biometricTargets: parsed.biometricTargets ?? DEFAULT_BIOMETRIC_TARGETS,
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
      const [exRes, tplRes, teRes, sessRes, setRes, bmRes, mediaRes, schedRes, brRes, btRes] =
        await Promise.all([
          supabase.from('exercises').select('*').order('name'),
          supabase.from('workout_templates').select('*').order('created_at'),
          supabase.from('template_exercises').select('*').order('order_index'),
          supabase.from('workout_sessions').select('*').order('started_at', { ascending: false }),
          supabase.from('workout_sets').select('*').order('set_number'),
          supabase.from('body_metrics').select('*').order('logged_at', { ascending: true }),
          supabase.from('media_assets').select('*'),
          supabase.from('scheduled_workouts').select('*').order('scheduled_date', { ascending: true }),
          supabase.from('biometric_readings').select('*').order('measured_at', { ascending: true }),
          supabase.from('biometric_targets').select('*').eq('id', 'default').maybeSingle(),
        ]);

      const exercises: Exercise[] = (exRes.data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        muscleGroup: r.muscle_group,
        secondaryMuscles: r.secondary_muscles ?? [],
        equipment: r.equipment,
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

      setData((prev) => ({
        exercises,
        templates,
        sessions,
        bodyMetrics,
        biometricReadings,
        biometricTargets,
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
          muscle_group: e.muscleGroup,
          secondary_muscles: e.secondaryMuscles ?? [],
          equipment: e.equipment,
          cues: e.cues,
          video_url: e.videoUrl ?? null,
          thumbnail_url: e.thumbnailUrl ?? null,
          movie_ref_quote: e.movieRefQuote ?? null,
          created_at: e.createdAt,
          updated_at: e.updatedAt,
        }))
      );
      await supabase.from('workout_templates').upsert(
        SEED_DATASET.templates.map((t) => ({
          id: t.id,
          name: t.name,
          codename: t.codename,
          description: t.description,
          focus: t.focus,
          created_at: t.createdAt,
        }))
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
            notes: te.notes ?? null,
          }))
        )
      );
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
        }))
      );
      await fetchFromSupabase();
      flashStatus('Starter data seeded to Supabase.');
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
          muscle_group: exercise.muscleGroup,
          secondary_muscles: exercise.secondaryMuscles ?? [],
          equipment: exercise.equipment,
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
            muscle_group: e.muscleGroup,
            secondary_muscles: e.secondaryMuscles ?? [],
            equipment: e.equipment,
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
      setData((prev) => ({
        ...prev,
        sessions: [session, ...prev.sessions],
      }));
      if (supabase) {
        await supabase.from('workout_sessions').upsert({
          id: session.id,
          template_id: session.templateId ?? null,
          name: session.name,
          started_at: session.startedAt,
          ended_at: session.endedAt ?? null,
          notes: session.notes ?? null,
        });
        if (session.sets.length > 0) {
          await supabase.from('workout_sets').upsert(
            session.sets.map((s) => ({
              id: s.id,
              session_id: session.id,
              exercise_id: s.exerciseId,
              set_number: s.setNumber,
              weight_lbs: s.weightLbs,
              reps: s.reps,
              rpe: s.rpe ?? null,
              is_warmup: s.isWarmup ?? false,
              is_pr: s.isPr ?? false,
              completed: s.completed,
              completed_at: s.completedAt ?? null,
            }))
          );
        }
      }
      flashStatus(`Logged workout "${session.name}"`);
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
        addBodyMetric,
        deleteBodyMetric,
        addBiometricReadings,
        deleteBiometricReading,
        upsertBiometricTargets,
        addSession,
        deleteSession,
        upsertScheduledWorkout,
        deleteScheduledWorkout,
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
