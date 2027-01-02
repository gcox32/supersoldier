import React, { useMemo, useRef } from 'react';
import {
  ArrowRight,
  Award,
  CalendarClock,
  CheckCircle2,
  Dumbbell,
  Repeat,
  Utensils,
} from 'lucide-react';
import {
  EQUIPMENT_LABELS,
  MEAL_SLOT_META,
  MEAL_SLOT_ORDER,
  MUSCLE_GROUP_LABELS,
  calculateEstimated1RM,
  calculateNutritionTargets,
  calculateSessionVolumeLbs,
  computeBiometricSummary,
  countTemplateCircuits,
  formatSetWeightLabel,
  getEffectiveSetWeightLbs,
  getNutritionAdherence,
  groupTemplateExercises,
  isBodyweightExercise,
  isDateTrainingDay,
  resolveSessionBodyweightLbs,
  resolveTargetsForDate,
  resolveTrackingMode,
  sumDailyMacros,
  type Exercise,
  type FoodLogEntry,
  type MealSlot,
  type ScheduledWorkout,
  type TemplateExercise,
  type WorkoutSession,
  type WorkoutSet,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import type { NavigateFn } from '../lib/navigation';
import { SlideOverDrawer } from './SlideOverDrawer';

export type CalendarDetailSelection =
  | { kind: 'nutrition'; dateKey: string }
  | { kind: 'session'; sessionId: string }
  | { kind: 'planned'; scheduledId: string };

interface CalendarDetailSidebarProps {
  selection: CalendarDetailSelection | null;
  onClose: () => void;
  onNavigate?: NavigateFn;
}

function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function formatDayLabel(key: string): string {
  return parseDayKey(key).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDurationMinutes(startedAt: string, endedAt?: string | null): string | null {
  if (!endedAt) return null;
  const ms = new Date(endedAt).getTime() - new Date(startedAt).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

function clampPct(value: number, target: number): number {
  if (target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / target) * 100)));
}

export function CalendarDetailSidebar({
  selection,
  onClose,
  onNavigate,
}: CalendarDetailSidebarProps) {
  const { data } = useStore();

  // Keep the last non-null selection rendered while the drawer animates closed.
  const lastSelectionRef = useRef<CalendarDetailSelection | null>(selection);
  if (selection !== null) {
    lastSelectionRef.current = selection;
  }
  const active = selection ?? lastSelectionRef.current;

  const exerciseById = useMemo(
    () => new Map<string, Exercise>(data.exercises.map((e) => [e.id, e])),
    [data.exercises]
  );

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

  // Resolve target entities from the store
  const session: WorkoutSession | undefined =
    active?.kind === 'session'
      ? data.sessions.find((s) => s.id === active.sessionId)
      : undefined;

  const scheduled: ScheduledWorkout | undefined =
    active?.kind === 'planned'
      ? data.scheduledWorkouts.find((w) => w.id === active.scheduledId)
      : undefined;

  const linkedTemplate =
    scheduled?.templateId
      ? data.templates.find((t) => t.id === scheduled.templateId)
      : undefined;

  const nutritionDateKey = active?.kind === 'nutrition' ? active.dateKey : null;

  const nutritionEntries = useMemo<FoodLogEntry[]>(() => {
    if (!nutritionDateKey) return [];
    return data.foodLog.filter((e) => e.loggedDate === nutritionDateKey);
  }, [data.foodLog, nutritionDateKey]);

  const nutritionMacros = useMemo(
    () => (nutritionDateKey ? sumDailyMacros(data.foodLog, nutritionDateKey) : null),
    [data.foodLog, nutritionDateKey]
  );

  const nutritionTarget = useMemo(() => {
    if (!nutritionDateKey) return null;
    const live = calculateNutritionTargets({
      profile: data.nutritionProfile,
      biometricSummary,
      sex: data.biometricTargets.sex,
      isTrainingDay: isDateTrainingDay(nutritionDateKey, data.scheduledWorkouts, data.sessions),
    });
    return resolveTargetsForDate({
      dateKey: nutritionDateKey,
      snapshots: data.dailyNutritionTargets,
      liveTargets: live,
    }).targets;
  }, [
    nutritionDateKey,
    data.nutritionProfile,
    data.dailyNutritionTargets,
    biometricSummary,
    data.biometricTargets.sex,
    data.scheduledWorkouts,
    data.sessions,
  ]);

  const isOpen =
    selection !== null &&
    ((selection.kind === 'nutrition' && nutritionDateKey !== null) ||
      (selection.kind === 'session' && session !== undefined) ||
      (selection.kind === 'planned' && scheduled !== undefined));

  if (!active) {
    return null;
  }

  // Compute drawer header, body, and footer by selection kind
  let eyebrow = '';
  let title = '';
  let subtitle: string | undefined;
  let accent: 'cyan' | 'green' | 'brass' = 'cyan';
  let body: React.ReactNode = null;
  let footer: React.ReactNode = null;

  if (active.kind === 'nutrition' && nutritionDateKey && nutritionMacros && nutritionTarget) {
    const adherence = getNutritionAdherence(nutritionMacros.kcal, nutritionTarget.targetKcal);
    const kcalDiff = nutritionMacros.kcal - nutritionTarget.targetKcal;
    const kcalPct = clampPct(nutritionMacros.kcal, nutritionTarget.targetKcal);

    const entriesBySlot = new Map<MealSlot, FoodLogEntry[]>();
    for (const entry of nutritionEntries) {
      const list = entriesBySlot.get(entry.mealSlot) ?? [];
      list.push(entry);
      entriesBySlot.set(entry.mealSlot, list);
    }

    eyebrow = nutritionTarget.isTrainingDay ? 'NUTRITION // TRAINING DAY' : 'NUTRITION // REST DAY';
    title = formatDayLabel(nutritionDateKey);
    subtitle = `${nutritionMacros.entryCount} ${nutritionMacros.entryCount === 1 ? 'entry' : 'entries'} logged`;
    accent = 'cyan';

    body = (
      <div className="space-y-6">
        {/* Calorie Progress */}
        <section className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#7A7566]">
                Calories
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold text-[#EDE4CE]">
                {nutritionMacros.kcal.toLocaleString()}
                <span className="text-sm font-normal text-[#7A7566]">
                  {' '}
                  / {nutritionTarget.targetKcal.toLocaleString()} kcal
                </span>
              </p>
            </div>
            <span
              className={`font-mono text-xs font-semibold ${
                adherence === 'on_target'
                  ? 'text-[#67E8F9]'
                  : adherence === 'over'
                    ? 'text-[#FCA5A5]'
                    : 'text-[#E2C07A]'
              }`}
            >
              {kcalDiff === 0
                ? 'On target'
                : kcalDiff > 0
                  ? `+${kcalDiff.toLocaleString()} kcal`
                  : `${Math.abs(kcalDiff).toLocaleString()} left`}
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1D241D]">
            <div
              className={`h-full rounded-full transition-all ${
                adherence === 'over' ? 'bg-[#EF4444]' : 'bg-[#38BDF8]'
              }`}
              style={{ width: `${kcalPct}%` }}
            />
          </div>
        </section>

        {/* Macro Breakdown */}
        <section className="grid grid-cols-3 gap-4 border-t border-[#212720] pt-5">
          {[
            {
              label: 'Protein',
              value: nutritionMacros.proteinG,
              target: nutritionTarget.targetProteinG,
              bar: 'bg-[#38BDF8]',
              text: 'text-[#67E8F9]',
            },
            {
              label: 'Carbs',
              value: nutritionMacros.carbsG,
              target: nutritionTarget.targetCarbsG,
              bar: 'bg-[#E2C07A]',
              text: 'text-[#E2C07A]',
            },
            {
              label: 'Fat',
              value: nutritionMacros.fatG,
              target: nutritionTarget.targetFatG,
              bar: 'bg-[#4ADE80]',
              text: 'text-[#4ADE80]',
            },
          ].map((macro) => (
            <div key={macro.label} className="space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
                {macro.label}
              </p>
              <p className={`font-mono text-base font-bold ${macro.text}`}>
                {macro.value}g
                <span className="text-[11px] font-normal text-[#7A7566]">/{macro.target}g</span>
              </p>
              <div className="h-1 w-full overflow-hidden rounded-full bg-[#1D241D]">
                <div
                  className={`h-full rounded-full ${macro.bar}`}
                  style={{ width: `${clampPct(macro.value, macro.target)}%` }}
                />
              </div>
            </div>
          ))}
        </section>

        {/* Meal-by-Meal Breakdown */}
        <section className="space-y-5 border-t border-[#212720] pt-5">
          <div className="flex items-center justify-between">
            <h3 className="font-[Oswald] text-sm font-bold uppercase tracking-wider text-[#EDE4CE]">
              Logged Meals
            </h3>
            {nutritionMacros.fiberG > 0 && (
              <span className="font-mono text-[11px] text-[#7A7566]">
                Fiber {nutritionMacros.fiberG}g
              </span>
            )}
          </div>

          {MEAL_SLOT_ORDER.map((slot) => {
            const slotEntries = entriesBySlot.get(slot);
            if (!slotEntries || slotEntries.length === 0) return null;
            const slotKcal = Math.round(slotEntries.reduce((sum, e) => sum + e.kcal, 0));

            return (
              <div key={slot} className="space-y-1">
                <div className="flex items-center justify-between border-b border-[#2E382E] pb-1.5">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C5A059]">
                    {MEAL_SLOT_META[slot].label}
                  </span>
                  <span className="font-mono text-[11px] text-[#B3AA95]">
                    {slotKcal.toLocaleString()} kcal
                  </span>
                </div>
                <div className="divide-y divide-[#1D231D]">
                  {slotEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm text-[#EDE4CE]">{entry.displayName}</p>
                        <p className="font-mono text-[11px] text-[#7A7566]">
                          {entry.quantity} {entry.unitLabel}
                          {entry.gramWeight ? ` (${Math.round(entry.gramWeight)}g)` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono">
                        <p className="text-xs font-semibold text-[#EDE4CE]">
                          {Math.round(entry.kcal)} kcal
                        </p>
                        <p className="text-[10px] text-[#7A7566]">
                          P {Math.round(entry.proteinG)} · C {Math.round(entry.carbsG)} · F{' '}
                          {Math.round(entry.fatG)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    );

    if (onNavigate) {
      footer = (
        <button
          type="button"
          onClick={() => {
            onClose();
            onNavigate({ tab: 'nutrition', dateKey: nutritionDateKey });
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 font-[Oswald] text-sm font-bold uppercase tracking-widest text-[#0E110E] transition hover:bg-[#67E8F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9] cursor-pointer"
        >
          <Utensils className="h-4 w-4" />
          Open in Nutrition
          <ArrowRight className="h-4 w-4" />
        </button>
      );
    }
  } else if (active.kind === 'session' && session) {
    const completedSets = session.sets.filter((s) => s.completed);
    const prCount = completedSets.filter((s) => s.isPr).length;
    const volume = calculateSessionVolumeLbs(
      session,
      data.exercises,
      data.biometricReadings,
      data.bodyMetrics
    );
    const resolvedBw = resolveSessionBodyweightLbs(
      session,
      data.biometricReadings,
      data.bodyMetrics
    );
    const duration = formatDurationMinutes(session.startedAt, session.endedAt);

    // Group sets by exercise preserving order of appearance
    const exerciseGroups: Array<{ exerciseId: string; sets: WorkoutSet[] }> = [];
    const groupIndexByExId = new Map<string, number>();
    for (const s of session.sets) {
      const idx = groupIndexByExId.get(s.exerciseId);
      if (idx === undefined) {
        groupIndexByExId.set(s.exerciseId, exerciseGroups.length);
        exerciseGroups.push({ exerciseId: s.exerciseId, sets: [s] });
      } else {
        exerciseGroups[idx].sets.push(s);
      }
    }

    eyebrow = 'COMPLETED WORKOUT';
    title = session.name;
    subtitle = new Date(session.startedAt).toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    accent = 'green';

    body = (
      <div className="space-y-6">
        {/* Session Metrics */}
        <section className="flex flex-wrap items-start gap-x-7 gap-y-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
              Sets Logged
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold text-[#4ADE80]">
              {completedSets.length}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
              Total Volume
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold text-[#EDE4CE]">
              {volume.toLocaleString()}{' '}
              <span className="text-xs font-normal text-[#7A7566]">lb</span>
            </p>
          </div>
          {duration && (
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
                Duration
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-[#67E8F9]">{duration}</p>
            </div>
          )}
          {resolvedBw != null && (
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
                Bodyweight
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-[#E2C07A]">
                {resolvedBw} <span className="text-xs font-normal text-[#7A7566]">lb</span>
              </p>
            </div>
          )}
          {prCount > 0 && (
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
                Records
              </p>
              <p className="mt-0.5 flex items-center gap-1 font-mono text-xl font-bold text-[#EF4444]">
                <Award className="h-4 w-4" /> {prCount} PR
              </p>
            </div>
          )}
        </section>

        {session.notes && (
          <div className="border-l-2 border-[#2E382E] pl-3.5">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#7A7566]">
              Session Notes
            </p>
            <p className="mt-1 text-sm text-[#B3AA95]">{session.notes}</p>
          </div>
        )}

        {/* Exercises & Sets */}
        <section className="space-y-5 border-t border-[#212720] pt-5">
          <h3 className="font-[Oswald] text-sm font-bold uppercase tracking-wider text-[#EDE4CE]">
            Exercises ({exerciseGroups.length})
          </h3>

          {exerciseGroups.map(({ exerciseId, sets }) => {
            const ex = exerciseById.get(exerciseId);
            const mode = resolveTrackingMode(ex);
            const isBw = isBodyweightExercise(ex);
            const muscleLabel = ex ? MUSCLE_GROUP_LABELS[ex.muscleGroup] : null;

            return (
              <div key={exerciseId} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 border-b border-[#2E382E] pb-1.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#EDE4CE]">
                      {ex?.name ?? exerciseId}
                    </p>
                    {muscleLabel && (
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
                        {muscleLabel}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[#7A7566]">
                    {sets.filter((s) => s.completed).length}/{sets.length} sets
                  </span>
                </div>

                <div className="divide-y divide-[#1D231D]">
                  {sets.map((s) => {
                    const effectiveWeight = getEffectiveSetWeightLbs(s, ex, resolvedBw);
                    const e1rm = calculateEstimated1RM(effectiveWeight, s.reps);

                    let loadDisplay = formatSetWeightLabel(s.weightLbs, isBw, resolvedBw);
                    let outputDisplay = `${s.reps} reps`;
                    let metricDisplay = e1rm > 0 ? `${e1rm} lb e1RM` : null;

                    if (mode === 'load_carry') {
                      loadDisplay = formatSetWeightLabel(s.weightLbs, false, null);
                      if (s.distanceMeters != null && s.distanceMeters > 0) {
                        outputDisplay = `${s.distanceMeters}m`;
                        metricDisplay =
                          s.weightLbs > 0
                            ? `${Math.round(s.weightLbs * s.distanceMeters).toLocaleString()} lb·m`
                            : null;
                      } else if (s.durationSeconds != null && s.durationSeconds > 0) {
                        outputDisplay = `${s.durationSeconds}s`;
                        metricDisplay = null;
                      }
                    } else if (mode === 'time_only') {
                      loadDisplay = 'Timed';
                      outputDisplay =
                        s.durationSeconds != null && s.durationSeconds > 0
                          ? `${s.durationSeconds}s`
                          : `${s.reps}`;
                      metricDisplay = null;
                    } else if (mode === 'time_distance') {
                      loadDisplay =
                        s.durationSeconds != null && s.durationSeconds > 0
                          ? `${s.durationSeconds}s`
                          : '—';
                      outputDisplay =
                        s.distanceMeters != null && s.distanceMeters > 0
                          ? `${s.distanceMeters}m`
                          : `${s.reps}`;
                      metricDisplay = null;
                    }

                    return (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 py-2 font-mono text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 text-[#7A7566]">#{s.setNumber}</span>
                          <span className="text-[#EDE4CE]">
                            {loadDisplay} × {outputDisplay}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {metricDisplay && (
                            <span className="text-[11px] text-[#67E8F9]">{metricDisplay}</span>
                          )}
                          {s.isPr && (
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#EF4444]">
                              PR
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    );

    if (onNavigate) {
      footer = (
        <button
          type="button"
          onClick={() => {
            onClose();
            onNavigate({ tab: 'history', sessionId: session.id });
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 font-[Oswald] text-sm font-bold uppercase tracking-widest text-[#0E110E] transition hover:bg-[#67E8F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9] cursor-pointer"
        >
          <CheckCircle2 className="h-4 w-4" />
          Open in Workout History
          <ArrowRight className="h-4 w-4" />
        </button>
      );
    }
  } else if (active.kind === 'planned' && scheduled) {
    const blocks = linkedTemplate ? groupTemplateExercises(linkedTemplate.exercises) : [];
    const circuitStats = linkedTemplate ? countTemplateCircuits(linkedTemplate.exercises) : null;

    eyebrow = 'PLANNED WORKOUT';
    title = scheduled.title;
    subtitle = formatDayLabel(scheduled.scheduledDate);
    accent = 'brass';

    const renderTemplateExerciseRow = (slotLabel: string, te: TemplateExercise) => {
      const ex = exerciseById.get(te.exerciseId);
      const muscle = ex ? MUSCLE_GROUP_LABELS[ex.muscleGroup] : null;
      const equipment = ex ? EQUIPMENT_LABELS[ex.equipment] : null;
      return (
        <div key={te.id} className="flex items-start justify-between gap-3 py-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="mt-0.5 w-6 shrink-0 font-mono text-[11px] font-bold text-[#E2C07A]">
              {slotLabel}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[#EDE4CE]">
                {ex?.name ?? te.exerciseId}
              </p>
              {(muscle || equipment) && (
                <p className="font-mono text-[10px] text-[#7A7566]">
                  {[muscle, equipment].filter(Boolean).join(' · ')}
                </p>
              )}
              {te.notes && <p className="mt-1 text-xs text-[#B3AA95]">{te.notes}</p>}
            </div>
          </div>
          <div className="shrink-0 text-right font-mono">
            <p className="text-xs font-semibold text-[#67E8F9]">
              {te.targetSets} × {te.targetReps}
            </p>
            <p className="text-[10px] text-[#7A7566]">{te.restSeconds}s rest</p>
          </div>
        </div>
      );
    };

    body = (
      <div className="space-y-6">
        {scheduled.notes && (
          <div className="border-l-2 border-[#C5A059]/60 pl-3.5">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#C5A059]">
              Schedule Notes
            </p>
            <p className="mt-1 text-sm text-[#EDE4CE]">{scheduled.notes}</p>
          </div>
        )}

        {linkedTemplate ? (
          <>
            <section className="space-y-2">
              {linkedTemplate.codename && (
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#C5A059]">
                  {linkedTemplate.codename}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-[#B3AA95]">
                <span className="text-[#EDE4CE]">{linkedTemplate.focus}</span>
                <span className="text-[#7A7566]">·</span>
                <span>{linkedTemplate.exercises.length} exercises</span>
                {circuitStats && circuitStats.totalGroups > 0 && (
                  <>
                    <span className="text-[#7A7566]">·</span>
                    <span className="inline-flex items-center gap-1 text-[#67E8F9]">
                      <Repeat className="h-3 w-3" />
                      {circuitStats.totalGroups}{' '}
                      {circuitStats.totalGroups === 1
                        ? circuitStats.supersets === 1
                          ? 'superset'
                          : 'circuit'
                        : 'groups'}
                    </span>
                  </>
                )}
              </div>
              {linkedTemplate.description && (
                <p className="text-xs leading-relaxed text-[#B3AA95]">
                  {linkedTemplate.description}
                </p>
              )}
            </section>

            <section className="space-y-3 border-t border-[#212720] pt-5">
              <h3 className="font-[Oswald] text-sm font-bold uppercase tracking-wider text-[#EDE4CE]">
                Planned Exercises
              </h3>

              <div className="divide-y divide-[#1D231D]">
                {blocks.map((block) =>
                  block.kind === 'circuit' ? (
                    <div key={block.groupId} className="py-2.5">
                      <div className="border-l-2 border-[#38BDF8]/50 pl-3">
                        <div className="flex items-center gap-1.5 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#67E8F9]">
                          <Repeat className="h-3 w-3" />
                          {block.kindLabel}
                        </div>
                        <div className="divide-y divide-[#1D231D]">
                          {block.entries.map((entry) =>
                            renderTemplateExerciseRow(entry.slotLabel, entry.item)
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div key={block.entry.item.id}>
                      {renderTemplateExerciseRow(block.entry.slotLabel, block.entry.item)}
                    </div>
                  )
                )}
              </div>
            </section>
          </>
        ) : (
          <div className="py-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-[#EDE4CE]">
              <CalendarClock className="h-4 w-4 text-[#E2C07A]" />
              Custom Scheduled Session
            </div>
            <p className="font-mono text-xs leading-relaxed text-[#7A7566]">
              This session is not linked to a workout template. Open Workouts below to build or
              assign a template.
            </p>
          </div>
        )}
      </div>
    );

    if (onNavigate) {
      footer = (
        <button
          type="button"
          onClick={() => {
            onClose();
            onNavigate(
              linkedTemplate
                ? { tab: 'templates', templateId: linkedTemplate.id }
                : { tab: 'templates' }
            );
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 font-[Oswald] text-sm font-bold uppercase tracking-widest text-[#0E110E] transition hover:bg-[#67E8F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9] cursor-pointer"
        >
          <Dumbbell className="h-4 w-4" />
          {linkedTemplate ? 'Open Workout Template' : 'Open Workouts'}
          <ArrowRight className="h-4 w-4" />
        </button>
      );
    }
  }

  return (
    <SlideOverDrawer
      open={isOpen}
      onClose={onClose}
      eyebrow={eyebrow}
      title={title}
      subtitle={subtitle}
      accent={accent}
      footer={footer}
    >
      {body}
    </SlideOverDrawer>
  );
}
