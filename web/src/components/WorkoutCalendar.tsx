import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  calculateNutritionTargets,
  calculateSessionVolumeLbs,
  computeBiometricSummary,
  getNutritionAdherence,
  isDateTrainingDay,
  resolveSessionBodyweightLbs,
  resolveTargetsForDate,
  sumDailyMacros,
  type ScheduledWorkout,
  type WorkoutSession,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import type { NavigateFn } from '../lib/navigation';
import { Dropdown, type DropdownOption } from './Dropdown';
import {
  CalendarDetailSidebar,
  type CalendarDetailSelection,
} from './CalendarDetailSidebar';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

interface WorkoutCalendarProps {
  onNavigate?: NavigateFn;
}

export function WorkoutCalendar({ onNavigate }: WorkoutCalendarProps = {}) {
  const { data, upsertScheduledWorkout, deleteScheduledWorkout } = useStore();
  const todayKey = toLocalDayKey(new Date());

  const [monthCursor, setMonthCursor] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string>(todayKey);
  const [detailSelection, setDetailSelection] = useState<CalendarDetailSelection | null>(null);

  // Plan form state
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    () => data.templates[0]?.id ?? '__custom__'
  );
  const [customTitle, setCustomTitle] = useState('');
  const [notes, setNotes] = useState('');

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, WorkoutSession[]>();
    for (const s of data.sessions) {
      const key = toLocalDayKey(new Date(s.startedAt));
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    return map;
  }, [data.sessions]);

  const plannedByDay = useMemo(() => {
    const map = new Map<string, ScheduledWorkout[]>();
    for (const w of data.scheduledWorkouts) {
      const list = map.get(w.scheduledDate) ?? [];
      list.push(w);
      map.set(w.scheduledDate, list);
    }
    return map;
  }, [data.scheduledWorkouts]);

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

  const kcalByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of data.foodLog) {
      map.set(entry.loggedDate, (map.get(entry.loggedDate) ?? 0) + entry.kcal);
    }
    return map;
  }, [data.foodLog]);

  const selectedDayMacros = useMemo(
    () => sumDailyMacros(data.foodLog, selectedDayKey),
    [data.foodLog, selectedDayKey]
  );

  const selectedDayTarget = useMemo(() => {
    const live = calculateNutritionTargets({
      profile: data.nutritionProfile,
      biometricSummary,
      sex: data.biometricTargets.sex,
      isTrainingDay: isDateTrainingDay(selectedDayKey, data.scheduledWorkouts, data.sessions),
    });
    return resolveTargetsForDate({
      dateKey: selectedDayKey,
      snapshots: data.dailyNutritionTargets,
      liveTargets: live,
    }).targets;
  }, [
    data.nutritionProfile,
    data.dailyNutritionTargets,
    biometricSummary,
    data.biometricTargets.sex,
    selectedDayKey,
    data.scheduledWorkouts,
    data.sessions,
  ]);

  const monthCells = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (Date | null)[] = Array(firstWeekday).fill(null);
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(new Date(year, month, day));
    }
    return cells;
  }, [monthCursor]);

  const templateOptions: DropdownOption<string>[] = useMemo(
    () => [
      ...data.templates.map((t) => ({
        value: t.id,
        label: t.name,
        description: t.focus,
      })),
      { value: '__custom__', label: 'Custom Workout', description: 'Enter any title below' },
    ],
    [data.templates]
  );

  const selectedSessions = sessionsByDay.get(selectedDayKey) ?? [];
  const selectedPlanned = plannedByDay.get(selectedDayKey) ?? [];
  const selectedDateObj = parseDayKey(selectedDayKey);

  const monthLabel = monthCursor.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const selectedDateLabel = selectedDateObj.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const isCurrentMonth =
    monthCursor.getFullYear() === new Date().getFullYear() &&
    monthCursor.getMonth() === new Date().getMonth();

  function shiftMonth(delta: number) {
    setMonthCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  function jumpToToday() {
    const now = new Date();
    setMonthCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDayKey(toLocalDayKey(now));
  }

  async function handlePlanSubmit(e: React.FormEvent) {
    e.preventDefault();
    const isCustom = selectedTemplateId === '__custom__';
    const tpl = isCustom ? undefined : data.templates.find((t) => t.id === selectedTemplateId);
    const title = isCustom ? customTitle.trim() : (tpl?.name ?? '');
    if (!title) return;

    const item: ScheduledWorkout = {
      id: `sched-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      scheduledDate: selectedDayKey,
      templateId: tpl?.id ?? null,
      title,
      notes: notes.trim() || null,
      createdAt: new Date().toISOString(),
    };

    await upsertScheduledWorkout(item);
    setCustomTitle('');
    setNotes('');
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Month Grid */}
      <div className="ssr-card rounded-xl p-5 lg:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2E382E] bg-[#111511] text-[#B3AA95] hover:border-[#3F4D3F] hover:text-[#EDE4CE] transition cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h2 className="min-w-40 text-center font-[Oswald] text-lg font-bold uppercase tracking-wider text-[#EDE4CE]">
              {monthLabel}
            </h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2E382E] bg-[#111511] text-[#B3AA95] hover:border-[#3F4D3F] hover:text-[#EDE4CE] transition cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 font-mono text-[11px] text-[#7A7566]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#4ADE80]" /> Done
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#E2C07A]" /> Planned
              </span>
            </div>
            {!isCurrentMonth && (
              <button
                type="button"
                onClick={jumpToToday}
                className="rounded-md border border-[#38BDF8]/40 bg-[#0E3A4D]/60 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#67E8F9] hover:bg-[#0E3A4D] transition cursor-pointer"
              >
                Today
              </button>
            )}
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="mb-2 grid grid-cols-7 gap-1.5 text-center font-mono text-[11px] uppercase tracking-wider text-[#7A7566]">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-1">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Cells */}
        <div className="grid grid-cols-7 gap-1.5">
          {monthCells.map((date, idx) => {
            if (!date) {
              return <div key={`blank-${idx}`} className="h-16 rounded-lg bg-transparent" />;
            }
            const key = toLocalDayKey(date);
            const daySessions = sessionsByDay.get(key) ?? [];
            const dayPlanned = plannedByDay.get(key) ?? [];
            const dayKcal = Math.round(kcalByDay.get(key) ?? 0);
            const adherence = getNutritionAdherence(dayKcal, selectedDayTarget.targetKcal);
            const isSelected = key === selectedDayKey;
            const isToday = key === todayKey;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDayKey(key)}
                className={`flex h-16 flex-col items-start justify-between rounded-lg border p-2 text-left transition cursor-pointer ${
                  isSelected
                    ? 'border-[#38BDF8] bg-[#0E3A4D]/60'
                    : isToday
                    ? 'border-[#C5A059]/60 bg-[#1B221B] hover:border-[#C5A059]'
                    : 'border-[#2E382E] bg-[#111511] hover:border-[#3F4D3F] hover:bg-[#171D17]'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`font-mono text-xs font-bold ${
                      isSelected
                        ? 'text-[#67E8F9]'
                        : isToday
                        ? 'text-[#E2C07A]'
                        : 'text-[#B3AA95]'
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  {adherence !== 'none' && (
                    <span
                      title={`${dayKcal} kcal logged (${adherence.replace('_', ' ')})`}
                      className={`h-2 w-2 rounded-full ${
                        adherence === 'on_target'
                          ? 'bg-[#38BDF8]'
                          : adherence === 'over'
                          ? 'bg-[#EF4444]'
                          : 'bg-[#C5A059]'
                      }`}
                    />
                  )}
                </div>

                <div className="flex w-full flex-col gap-0.5 overflow-hidden">
                  {daySessions.length > 0 && (
                    <span className="flex items-center gap-1 truncate font-mono text-[10px] text-[#4ADE80]">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#4ADE80]" />
                      <span className="truncate">{daySessions[0].name}</span>
                    </span>
                  )}
                  {dayPlanned.length > 0 && (
                    <span className="flex items-center gap-1 truncate font-mono text-[10px] text-[#E2C07A]">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E2C07A]" />
                      <span className="truncate">{dayPlanned[0].title}</span>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda & Planner */}
      <div className="space-y-5 lg:col-span-5">
        <div className="ssr-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#C5A059]">
                SELECTED DAY
              </span>
              <h3 className="font-[Oswald] text-xl font-bold uppercase tracking-wider text-[#EDE4CE]">
                {selectedDateLabel}
              </h3>
            </div>
            {selectedDayKey === todayKey && (
              <span className="rounded bg-[#0E3A4D] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#67E8F9] border border-[#38BDF8]/30">
                TODAY
              </span>
            )}
          </div>

          {selectedDayMacros.entryCount > 0 && (
            <button
              type="button"
              onClick={() => setDetailSelection({ kind: 'nutrition', dateKey: selectedDayKey })}
              className={`group flex w-full items-center justify-between gap-2 rounded-lg border p-3 text-left transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                detailSelection?.kind === 'nutrition' && detailSelection.dateKey === selectedDayKey
                  ? 'border-[#38BDF8] bg-[#0E3A4D]/45'
                  : 'border-[#38BDF8]/30 bg-[#0E3A4D]/20 hover:border-[#38BDF8]/60 hover:bg-[#0E3A4D]/35'
              }`}
            >
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <Utensils className="h-4 w-4 shrink-0 text-[#67E8F9]" />
                  <span className="font-mono text-xs font-bold text-[#EDE4CE]">
                    {selectedDayMacros.kcal} / {selectedDayTarget.targetKcal} kcal
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#B3AA95]">
                  P {selectedDayMacros.proteinG}g · C {selectedDayMacros.carbsG}g · F{' '}
                  {selectedDayMacros.fatG}g
                </span>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#67E8F9]/70 transition-transform group-hover:translate-x-0.5 group-hover:text-[#67E8F9]" />
            </button>
          )}

          {selectedSessions.length === 0 && selectedPlanned.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#2E382E] bg-[#111511]/60 p-4 text-center font-mono text-xs text-[#7A7566]">
              No workouts logged or planned for this day.
            </p>
          ) : (
            <div className="space-y-2.5">
              {selectedSessions.map((session) => {
                const completedSets = session.sets.filter((s) => s.completed);
                const volume = calculateSessionVolumeLbs(
                  session,
                  data.exercises,
                  data.biometricReadings,
                  data.bodyMetrics
                );
                const sessionBw = resolveSessionBodyweightLbs(
                  session,
                  data.biometricReadings,
                  data.bodyMetrics
                );
                const prCount = completedSets.filter((s) => s.isPr).length;
                const isInspecting =
                  detailSelection?.kind === 'session' && detailSelection.sessionId === session.id;
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => setDetailSelection({ kind: 'session', sessionId: session.id })}
                    className={`group relative flex w-full items-center justify-between gap-2 rounded-lg border p-3.5 text-left transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.625rem+1px)] ${
                      isInspecting
                        ? 'border-[#4ADE80] bg-[#162218]'
                        : 'border-[#4ADE80]/35 bg-[#111511] hover:border-[#4ADE80]/70 hover:bg-[#171E17]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ADE80]" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#EDE4CE]">
                          {session.name}
                        </p>
                        <p className="font-mono text-[11px] text-[#7A7566]">
                          {completedSets.length} sets · {volume.toLocaleString()} lb
                          {sessionBw != null ? ` · BW ${sessionBw} lb` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {prCount > 0 && (
                        <span className="rounded bg-[#471515] px-2 py-0.5 font-mono text-[10px] font-bold text-[#EF4444]">
                          {prCount} PR
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 text-[#7A7566] transition-transform group-hover:translate-x-0.5 group-hover:text-[#4ADE80]" />
                    </div>
                  </button>
                );
              })}

              {selectedPlanned.map((item) => {
                const tpl = item.templateId
                  ? data.templates.find((t) => t.id === item.templateId)
                  : undefined;
                const isInspecting =
                  detailSelection?.kind === 'planned' && detailSelection.scheduledId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`group relative flex items-stretch rounded-lg border transition not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.625rem+1px)] ${
                      isInspecting
                        ? 'border-[#E2C07A] bg-[#211E14]'
                        : 'border-[#C5A059]/40 bg-[#111511] hover:border-[#E2C07A]/75 hover:bg-[#191A14]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setDetailSelection({ kind: 'planned', scheduledId: item.id })}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-l-lg p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#38BDF8] cursor-pointer"
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[#E2C07A]" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#EDE4CE]">
                            {item.title}
                          </p>
                          {item.notes ? (
                            <p className="mt-0.5 truncate text-xs text-[#B3AA95]">{item.notes}</p>
                          ) : tpl ? (
                            <p className="font-mono text-[11px] text-[#7A7566]">
                              {tpl.focus} · {tpl.exercises.length} exercises
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#7A7566] transition-transform group-hover:translate-x-0.5 group-hover:text-[#E2C07A]" />
                    </button>
                    <div className="flex items-center pr-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            detailSelection?.kind === 'planned' &&
                            detailSelection.scheduledId === item.id
                          ) {
                            setDetailSelection(null);
                          }
                          void deleteScheduledWorkout(item.id);
                        }}
                        aria-label={`Remove ${item.title}`}
                        className="rounded p-1.5 text-[#7A7566] hover:bg-[#471515]/50 hover:text-[#EF4444] transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Plan Workout Form */}
        <form onSubmit={handlePlanSubmit} className="ssr-card rounded-xl p-5 space-y-4">
          <h3 className="font-[Oswald] text-base font-bold uppercase tracking-wider text-[#EDE4CE]">
            Plan Workout for {selectedDateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </h3>

          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] uppercase tracking-wider text-[#7A7566]">
              Workout Template
            </label>
            <Dropdown
              options={templateOptions}
              value={selectedTemplateId}
              onChange={setSelectedTemplateId}
              aria-label="Workout template to schedule"
            />
          </div>

          {selectedTemplateId === '__custom__' && (
            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-[#7A7566]">
                Workout Title
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g., 5K Run, Mobility, Arms"
                className="w-full rounded-lg border border-[#2E382E] bg-[#111511] px-3 py-2 text-sm text-[#EDE4CE] placeholder:text-[#7A7566] focus:border-[#38BDF8] focus:outline-none"
                required
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] uppercase tracking-wider text-[#7A7566]">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Target weights, focus, etc."
              className="w-full rounded-lg border border-[#2E382E] bg-[#111511] px-3 py-2 text-sm text-[#EDE4CE] placeholder:text-[#7A7566] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#38BDF8] py-2.5 font-[Oswald] text-sm font-bold uppercase tracking-widest text-[#0E110E] hover:bg-[#67E8F9] transition cursor-pointer"
          >
            <Plus className="-ml-1 h-4 w-4" /> Schedule Workout
          </button>
        </form>
      </div>

      <CalendarDetailSidebar
        selection={detailSelection}
        onClose={() => setDetailSelection(null)}
        onNavigate={onNavigate}
      />
    </div>
  );
}
