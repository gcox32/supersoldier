import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileJson,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  MUSCLE_GROUP_LABELS,
  computeBiometricSummary,
  computeTrainingPrescriptions,
  type Exercise,
  type TemplateExercise,
  type WorkoutTemplate,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { Dropdown, type DropdownOption } from '../components/Dropdown';
import { ModalDialog } from '../components/ModalDialog';
import {
  parseWorkoutJsonPayload,
  SAMPLE_WORKOUT_JSON,
  type ParsedWorkoutDraft,
} from '../lib/workoutJson';

const DRAFT_SELECTION_KEY = '__unsaved_draft__';

export function TemplatesPage() {
  const { data, upsertTemplate, deleteTemplate, bulkAddExercises } = useStore();
  const [selectedId, setSelectedId] = useState<string | null>(data.templates[0]?.id ?? null);
  const [addExerciseId, setAddExerciseId] = useState<string>(data.exercises[0]?.id ?? '');

  // Unsaved draft created from JSON (only persisted on explicit Save Workout click)
  const [draft, setDraft] = useState<ParsedWorkoutDraft | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [pendingDeleteTemplate, setPendingDeleteTemplate] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  // JSON import modal state
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isViewingDraft = selectedId === DRAFT_SELECTION_KEY && draft !== null;
  const activeTemplate: WorkoutTemplate | null = isViewingDraft
    ? draft.template
    : data.templates.find((t) => t.id === selectedId) ?? null;

  const exerciseMap = useMemo(() => {
    const entries: Array<[string, Exercise]> = data.exercises.map((e) => [e.id, e]);
    if (draft) {
      for (const ex of draft.newExercises) {
        entries.push([ex.id, ex]);
      }
    }
    return Object.fromEntries(entries) as Record<string, Exercise>;
  }, [data.exercises, draft]);

  const draftNewExerciseIds = useMemo(
    () => new Set(draft?.newExercises.map((e) => e.id) ?? []),
    [draft]
  );

  const referencedNewExercises = useMemo(() => {
    if (!draft) return [];
    const usedIds = new Set(draft.template.exercises.map((te) => te.exerciseId));
    return draft.newExercises.filter((ex) => usedIds.has(ex.id));
  }, [draft]);

  const exerciseOptions = useMemo<DropdownOption<string>[]>(
    () =>
      data.exercises.map((ex) => ({
        value: ex.id,
        label: ex.name,
        description: MUSCLE_GROUP_LABELS[ex.muscleGroup] ?? ex.muscleGroup,
      })),
    [data.exercises]
  );

  const jsonPreview = useMemo(() => {
    if (!jsonInput.trim()) return null;
    return parseWorkoutJsonPayload(jsonInput, data.exercises);
  }, [jsonInput, data.exercises]);

  const trainingPrescriptions = useMemo(() => {
    const summary = computeBiometricSummary(
      data.biometricReadings,
      data.biometricTargets,
      data.sessions,
      data.exercises
    );
    return computeTrainingPrescriptions(summary, data.templates, data.exercises);
  }, [data.biometricReadings, data.biometricTargets, data.sessions, data.exercises, data.templates]);

  const priorityTemplateIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of trainingPrescriptions) {
      for (const id of p.matchingTemplateIds) set.add(id);
    }
    return set;
  }, [trainingPrescriptions]);

  async function addSpecificExerciseToActive(exerciseId: string) {
    if (!activeTemplate) return;
    const newTe: TemplateExercise = {
      id: `te-${Date.now()}`,
      templateId: activeTemplate.id,
      exerciseId,
      orderIndex: activeTemplate.exercises.length,
      targetSets: 3,
      targetReps: '8-12',
      restSeconds: 90,
    };
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: [...activeTemplate.exercises, newTe],
    });
  }

  async function applyTemplateUpdate(updated: WorkoutTemplate) {
    if (isViewingDraft) {
      setDraft((prev) => (prev ? { ...prev, template: updated } : null));
      return;
    }
    await upsertTemplate(updated);
  }

  async function createNewBlueprint() {
    const id = `tpl-${Date.now()}`;
    const tpl: WorkoutTemplate = {
      id,
      name: 'New Operation',
      codename: 'OP-REBIRTH // CUSTOM',
      description: 'Custom training split.',
      focus: 'Full Body',
      exercises: [],
      createdAt: new Date().toISOString(),
    };
    await upsertTemplate(tpl);
    setSelectedId(id);
  }

  function handleStageFromJson() {
    if (!jsonPreview || !jsonPreview.ok) return;
    setDraft(jsonPreview.draft);
    setSelectedId(DRAFT_SELECTION_KEY);
    setShowJsonModal(false);
    setJsonInput('');
    setFileError(null);
  }

  async function handleSaveDraft() {
    if (!draft || savingDraft) return;
    if (!draft.template.name.trim()) {
      setNoticeMessage('Workout name cannot be empty.');
      return;
    }
    setSavingDraft(true);
    try {
      if (referencedNewExercises.length > 0) {
        await bulkAddExercises(referencedNewExercises);
      }
      const normalizedTemplate: WorkoutTemplate = {
        ...draft.template,
        name: draft.template.name.trim(),
        exercises: draft.template.exercises.map((te, idx) => ({
          ...te,
          templateId: draft.template.id,
          orderIndex: idx,
        })),
      };
      await upsertTemplate(normalizedTemplate);
      setDraft(null);
      setSelectedId(normalizedTemplate.id);
    } finally {
      setSavingDraft(false);
    }
  }

  function handleDiscardDraft() {
    if (!draft) return;
    setDraft(null);
    if (selectedId === DRAFT_SELECTION_KEY) {
      setSelectedId(data.templates[0]?.id ?? null);
    }
  }

  async function handleJsonFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setJsonInput(text);
      setFileError(null);
    } catch {
      setFileError('Could not read the selected file.');
    }
  }

  async function addExerciseToTemplate() {
    if (!activeTemplate || !addExerciseId) return;
    const nextItem: TemplateExercise = {
      id: `te-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      templateId: activeTemplate.id,
      exerciseId: addExerciseId,
      orderIndex: activeTemplate.exercises.length,
      targetSets: 3,
      targetReps: '8-12',
      restSeconds: 90,
    };
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: [...activeTemplate.exercises, nextItem],
    });
  }

  async function updateTemplateExercise(teId: string, patch: Partial<TemplateExercise>) {
    if (!activeTemplate) return;
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: activeTemplate.exercises.map((te) => (te.id === teId ? { ...te, ...patch } : te)),
    });
  }

  async function moveExercise(index: number, delta: -1 | 1) {
    if (!activeTemplate) return;
    const next = [...activeTemplate.exercises];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: next.map((te, i) => ({ ...te, orderIndex: i })),
    });
  }

  async function removeTemplateExercise(teId: string) {
    if (!activeTemplate) return;
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: activeTemplate.exercises
        .filter((te) => te.id !== teId)
        .map((te, i) => ({ ...te, orderIndex: i })),
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE]">
            Workout Templates
          </h1>
          <p className="font-mono text-xs text-[#7A7566]">
            BUILD ROUTINES ON DESKTOP — INSTANTLY READY ON MOBILE GYM FLOOR
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setFileError(null);
              setShowJsonModal(true);
            }}
            className="flex items-center gap-2 rounded-lg border border-[#C5A059]/50 bg-[#3D3118]/60 px-4 py-2 font-[Oswald] text-sm uppercase tracking-wider text-[#E2C07A] hover:bg-[#3D3118] transition cursor-pointer"
          >
            <FileJson className="h-4 w-4" /> Import JSON
          </button>
          <button
            type="button"
            onClick={createNewBlueprint}
            className="flex items-center gap-1 rounded-lg bg-[#38BDF8] px-4 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer"
          >
            <Plus className="-ml-1 h-4 w-4" /> New Workout
          </button>
        </div>
      </div>

      {/* Biometric-to-Exercise Training Prescriptions */}
      {trainingPrescriptions.length > 0 && (
        <div className="ssr-card rounded-xl border border-[#38BDF8]/35 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#67E8F9]">
              <Sparkles className="h-3.5 w-3.5" /> Biometric Training Direction
            </span>
            <span className="font-mono text-[10px] text-[#7A7566]">
              TIED TO LATEST MEASUREMENTS &amp; 14D VOLUME
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {trainingPrescriptions.map((rx) => {
              const activeExIds = new Set(activeTemplate?.exercises.map((e) => e.exerciseId) ?? []);
              return (
                <div
                  key={rx.directiveId}
                  className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-[Oswald] text-base uppercase tracking-wide text-[#EDE4CE]">
                      {rx.title}
                    </h3>
                    <span className="rounded bg-[#0E3A4D] px-2 py-0.5 font-mono text-[10px] text-[#67E8F9]">
                      {rx.currentWeeklySets} SETS/WK
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#E2C07A]">{rx.exerciseActionLine}</p>
                  <p className="font-mono text-[10px] text-[#7A7566]">{rx.rationale}</p>
                  {rx.recommendedExercises.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {rx.recommendedExercises.map((ex) => {
                        const alreadyIn = activeExIds.has(ex.id);
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            disabled={!activeTemplate || alreadyIn}
                            onClick={() => void addSpecificExerciseToActive(ex.id)}
                            title={
                              alreadyIn
                                ? `Already in ${activeTemplate?.name}`
                                : `Add ${ex.name} to ${activeTemplate?.name ?? 'workout'}`
                            }
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] transition ${
                              alreadyIn
                                ? 'border-[#4ADE80]/40 bg-[#143320]/40 text-[#4ADE80] cursor-default'
                                : 'border-[#38BDF8]/40 bg-[#0E3A4D]/40 text-[#67E8F9] hover:bg-[#0E3A4D] cursor-pointer'
                            }`}
                          >
                            {alreadyIn ? `✓ ${ex.name}` : `+ ${ex.name}`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left list */}
        <div className="space-y-3 lg:col-span-4">
          {draft && (
            <div
              onClick={() => setSelectedId(DRAFT_SELECTION_KEY)}
              className={`ssr-card relative cursor-pointer rounded-xl p-4 transition ${
                isViewingDraft
                  ? 'border-[#C5A059] bg-[#3D3118]/35'
                  : 'border-[#C5A059]/60 bg-[#3D3118]/15 hover:border-[#E2C07A]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#C5A059]/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-widest text-[#E2C07A]">
                      Unsaved Draft
                    </span>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-[#C5A059]">
                      {draft.template.codename || 'JSON IMPORT'}
                    </p>
                  </div>
                  <h3 className="mt-1 font-[Oswald] text-lg uppercase tracking-wide text-[#EDE4CE]">
                    {draft.template.name || 'Untitled Workout'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDiscardDraft();
                  }}
                  title="Discard unsaved draft"
                  className="rounded p-1 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-[#B3AA95]">{draft.template.focus}</p>
              <p className="mt-2 font-mono text-[11px] text-[#E2C07A]">
                {draft.template.exercises.length} exercises — click Save Workout to persist
              </p>
            </div>
          )}

          {data.templates.map((tpl) => {
            const active = tpl.id === selectedId;
            const isPriority = priorityTemplateIds.has(tpl.id);
            return (
              <div
                key={tpl.id}
                onClick={() => setSelectedId(tpl.id)}
                className={`ssr-card relative cursor-pointer rounded-xl p-4 transition ${
                  active ? 'border-[#38BDF8] bg-[#0E3A4D]/25' : 'hover:border-[#C5A059]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-mono text-[10px] uppercase tracking-widest text-[#C5A059]">
                        {tpl.codename || 'OPERATION'}
                      </p>
                      {isPriority && (
                        <span className="rounded bg-[#0E3A4D] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#67E8F9]">
                          PRIORITY
                        </span>
                      )}
                    </div>
                    <h3 className="font-[Oswald] text-lg uppercase tracking-wide text-[#EDE4CE]">
                      {tpl.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingDeleteTemplate({ id: tpl.id, name: tpl.name });
                    }}
                    className="rounded p-1 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                    title="Delete workout"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1 text-xs text-[#B3AA95]">{tpl.focus}</p>
                <p className="mt-2 font-mono text-[11px] text-[#7A7566]">
                  {tpl.exercises.length} exercises
                </p>
              </div>
            );
          })}
        </div>

        {/* Right editor */}
        <div className="ssr-card rounded-xl p-5 lg:col-span-8">
          {activeTemplate ? (
            <div className="space-y-5">
              {isViewingDraft && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#C5A059]/60 bg-[#3D3118]/35 px-4 py-3">
                  <div>
                    <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#E2C07A]">
                      Unsaved Draft — Not Written Yet
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#B3AA95]">
                      Review or tweak this JSON-created workout, then click Save Workout to write
                      it.
                      {referencedNewExercises.length > 0
                        ? ` (${referencedNewExercises.length} new exercise${referencedNewExercises.length === 1 ? '' : 's'} will also be added to Exercises.)`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDiscardDraft}
                      disabled={savingDraft}
                      className="rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-1.5 font-mono text-xs text-[#B3AA95] hover:border-[#EF4444]/50 hover:text-[#EF4444] disabled:opacity-50 cursor-pointer"
                    >
                      Discard
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveDraft()}
                      disabled={savingDraft || !activeTemplate.name.trim()}
                      className="flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-4 py-1.5 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-4 w-4" />
                      {savingDraft ? 'Saving...' : 'Save Workout'}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Workout Name
                  </label>
                  <input
                    type="text"
                    value={activeTemplate.name}
                    onChange={(e) =>
                      void applyTemplateUpdate({ ...activeTemplate, name: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Tag / Label
                  </label>
                  <input
                    type="text"
                    value={activeTemplate.codename}
                    onChange={(e) =>
                      void applyTemplateUpdate({ ...activeTemplate, codename: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#C5A059]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Focus
                  </label>
                  <input
                    type="text"
                    value={activeTemplate.focus}
                    onChange={(e) =>
                      void applyTemplateUpdate({ ...activeTemplate, focus: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Description
                  </label>
                  <input
                    type="text"
                    value={activeTemplate.description}
                    onChange={(e) =>
                      void applyTemplateUpdate({ ...activeTemplate, description: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>
              </div>

              {/* Add exercise selector */}
              <div className="flex flex-wrap gap-2 rounded-lg border border-[#2E382E] bg-[#111511] p-3">
                <Dropdown
                  value={addExerciseId}
                  onChange={setAddExerciseId}
                  options={exerciseOptions}
                  placeholder="Select an exercise..."
                  aria-label="Exercise to add to workout"
                  className="min-w-55 flex-1"
                />
                <button
                  type="button"
                  onClick={addExerciseToTemplate}
                  className="flex items-center gap-1 rounded-lg bg-[#C5A059] px-4 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#E2C07A] cursor-pointer"
                >
                  <Plus className="-ml-1 h-4 w-4" /> Add Exercise
                </button>
              </div>

              {/* Exercises list */}
              <div className="space-y-2.5">
                {activeTemplate.exercises.map((te, idx) => {
                  const ex = exerciseMap[te.exerciseId];
                  const isNewExercise = isViewingDraft && draftNewExerciseIds.has(te.exerciseId);
                  return (
                    <div
                      key={te.id}
                      className="relative grid grid-cols-1 items-center gap-3 rounded-lg border border-[#2E382E] bg-[#121612] p-3 transition hover:border-[#3F4D3F] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-2.75 sm:grid-cols-12"
                    >
                      <div className="flex items-center gap-2 sm:col-span-5">
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={() => void moveExercise(idx, -1)}
                            className="text-[#7A7566] hover:text-[#EDE4CE] cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void moveExercise(idx, 1)}
                            className="text-[#7A7566] hover:text-[#EDE4CE] cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-medium text-[#EDE4CE]">
                              {idx + 1}. {ex?.name ?? te.exerciseId}
                            </p>
                            {isNewExercise && (
                              <span className="shrink-0 rounded bg-[#3D3118] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                                New
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-[10px] uppercase text-[#7A7566]">
                            {ex?.muscleGroup ?? ''}
                          </p>
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block font-mono text-[10px] text-[#7A7566]">SETS</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={te.targetSets}
                          onChange={(e) =>
                            void updateTemplateExercise(te.id, {
                              targetSets: Number(e.target.value) || 1,
                            })
                          }
                          className="w-full rounded border border-[#2E382E] bg-[#0E110E] px-2 py-1 font-mono text-xs text-[#EDE4CE]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block font-mono text-[10px] text-[#7A7566]">REPS</label>
                        <input
                          type="text"
                          value={te.targetReps}
                          onChange={(e) =>
                            void updateTemplateExercise(te.id, { targetReps: e.target.value })
                          }
                          className="w-full rounded border border-[#2E382E] bg-[#0E110E] px-2 py-1 font-mono text-xs text-[#EDE4CE]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block font-mono text-[10px] text-[#7A7566]">
                          REST (S)
                        </label>
                        <input
                          type="number"
                          step={15}
                          min={0}
                          value={te.restSeconds}
                          onChange={(e) =>
                            void updateTemplateExercise(te.id, {
                              restSeconds: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full rounded border border-[#2E382E] bg-[#0E110E] px-2 py-1 font-mono text-xs text-[#EDE4CE]"
                        />
                      </div>

                      <div className="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() => void removeTemplateExercise(te.id)}
                          className="rounded p-1.5 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {activeTemplate.exercises.length === 0 && (
                  <p className="py-8 text-center font-mono text-xs text-[#7A7566]">
                    Add exercises above to build this workout.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="py-12 text-center font-mono text-xs text-[#7A7566]">
              Select or create a workout template.
            </p>
          )}
        </div>
      </div>

      {/* Create Workout from JSON Modal */}
      {showJsonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="ssr-card w-full max-w-2xl rounded-xl p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
                  Create Workout from JSON
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-[#7A7566]">
                  STAGE A WORKOUT FROM A JSON PAYLOAD — NOTHING IS SAVED UNTIL YOU CLICK SAVE
                  WORKOUT
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowJsonModal(false)}
                className="text-[#7A7566] hover:text-[#EDE4CE] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-xs text-[#B3AA95]">
                Accepts <code className="text-[#67E8F9]">name</code>,{' '}
                <code className="text-[#67E8F9]">codename</code>,{' '}
                <code className="text-[#67E8F9]">focus</code>,{' '}
                <code className="text-[#67E8F9]">description</code>, and{' '}
                <code className="text-[#67E8F9]">exercises[]</code> (matched by{' '}
                <code className="text-[#67E8F9]">exerciseId</code> or{' '}
                <code className="text-[#67E8F9]">name</code>).
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setJsonInput(SAMPLE_WORKOUT_JSON);
                    setFileError(null);
                  }}
                  className="flex items-center gap-1 rounded border border-[#2E382E] bg-[#121612] px-2.5 py-1 font-mono text-[11px] text-[#E2C07A] hover:border-[#C5A059]/60 cursor-pointer"
                >
                  <Sparkles className="h-3 w-3" /> Load Sample
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1 rounded border border-[#2E382E] bg-[#121612] px-2.5 py-1 font-mono text-[11px] text-[#B3AA95] hover:border-[#38BDF8]/50 hover:text-[#EDE4CE] cursor-pointer"
                >
                  <Upload className="h-3 w-3" /> Upload .json
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleJsonFileChange(e)}
                  className="hidden"
                />
              </div>
            </div>

            <textarea
              rows={11}
              value={jsonInput}
              onChange={(e) => {
                setJsonInput(e.target.value);
                setFileError(null);
              }}
              placeholder={SAMPLE_WORKOUT_JSON}
              spellCheck={false}
              className="mt-3 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] p-3 font-mono text-xs text-[#EDE4CE] placeholder:text-[#4F594F] focus:border-[#38BDF8] focus:outline-none"
            />

            {fileError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#C83232]/60 bg-[#471515]/40 p-3 font-mono text-xs text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                <span>{fileError}</span>
              </div>
            )}

            {jsonPreview && !jsonPreview.ok && (
              <div className="mt-3 rounded-lg border border-[#C83232]/60 bg-[#471515]/40 p-3">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#FCA5A5]">
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                  <span>Payload validation failed</span>
                </div>
                <ul className="mt-1.5 list-disc space-y-1 pl-6 font-mono text-[11px] text-[#FCA5A5]">
                  {jsonPreview.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {jsonPreview && jsonPreview.ok && (
              <div className="mt-3 rounded-lg border border-[#38BDF8]/40 bg-[#0E3A4D]/25 p-3">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#67E8F9]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                  <span>
                    Ready to stage: {jsonPreview.draft.template.name} (
                    {jsonPreview.draft.template.exercises.length} exercise
                    {jsonPreview.draft.template.exercises.length === 1 ? '' : 's'})
                  </span>
                </div>
                {jsonPreview.draft.newExercises.length > 0 && (
                  <p className="mt-1 font-mono text-[11px] text-[#E2C07A]">
                    {jsonPreview.draft.newExercises.length} new exercise
                    {jsonPreview.draft.newExercises.length === 1 ? '' : 's'} will be created on
                    save: {jsonPreview.draft.newExercises.map((e) => e.name).join(', ')}
                  </p>
                )}
              </div>
            )}

            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowJsonModal(false)}
                className="rounded-lg border border-[#2E382E] px-4 py-2 text-sm text-[#B3AA95] hover:text-[#EDE4CE] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStageFromJson}
                disabled={!jsonPreview || !jsonPreview.ok}
                className="rounded-lg bg-[#38BDF8] px-5 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Create Workout Draft
              </button>
            </div>
          </div>
        </div>
      )}

      <ModalDialog
        open={pendingDeleteTemplate !== null}
        onClose={() => setPendingDeleteTemplate(null)}
        onConfirm={() => {
          if (!pendingDeleteTemplate) return;
          const id = pendingDeleteTemplate.id;
          setPendingDeleteTemplate(null);
          void deleteTemplate(id);
          if (selectedId === id) setSelectedId(null);
        }}
        title="Delete Workout"
        tone="danger"
        confirmLabel="Delete Workout"
        description={
          pendingDeleteTemplate ? (
            <>
              Permanently delete workout template{' '}
              <span className="font-semibold text-[#EDE4CE]">"{pendingDeleteTemplate.name}"</span>?
            </>
          ) : null
        }
      />

      <ModalDialog
        open={noticeMessage !== null}
        onClose={() => setNoticeMessage(null)}
        title="Missing Workout Name"
        tone="warning"
        confirmLabel="OK"
        description={noticeMessage}
      />
    </div>
  );
}
