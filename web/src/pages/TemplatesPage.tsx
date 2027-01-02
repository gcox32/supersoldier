import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileJson,
  Link2,
  Plus,
  Repeat,
  Save,
  Sparkles,
  Trash2,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import {
  EQUIPMENT_LABELS,
  MUSCLE_GROUP_LABELS,
  TRACKING_MODE_META,
  computeBiometricSummary,
  computeTrainingPrescriptions,
  countTemplateCircuits,
  createCircuitGroupId,
  getTemplateTargetMeta,
  groupTemplateExercises,
  normalizeTemplateExercises,
  type Exercise,
  type TemplateBlock,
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

export function TemplatesPage({ initialTemplateId }: { initialTemplateId?: string | null } = {}) {
  const { data, upsertTemplate, deleteTemplate, bulkAddExercises } = useStore();
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (initialTemplateId && data.templates.some((t) => t.id === initialTemplateId)) {
      return initialTemplateId;
    }
    return data.templates[0]?.id ?? null;
  });

  useEffect(() => {
    if (initialTemplateId && data.templates.some((t) => t.id === initialTemplateId)) {
      setSelectedId(initialTemplateId);
    }
  }, [initialTemplateId, data.templates]);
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
      data.exercises.map((ex) => {
        const muscle = MUSCLE_GROUP_LABELS[ex.muscleGroup] ?? ex.muscleGroup;
        const equipment = EQUIPMENT_LABELS[ex.equipment] ?? ex.equipment;
        const secondary = (ex.secondaryMuscles ?? []).map(
          (m) => MUSCLE_GROUP_LABELS[m] ?? m
        );
        return {
          value: ex.id,
          label: ex.name,
          description: `${muscle} · ${equipment}`,
          keywords: [...(ex.aliases ?? []), ...secondary, ex.muscleGroup, ex.equipment],
        };
      }),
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
    const targetMeta = getTemplateTargetMeta(exerciseMap[exerciseId]);
    const newTe: TemplateExercise = {
      id: `te-${Date.now()}`,
      templateId: activeTemplate.id,
      exerciseId,
      orderIndex: activeTemplate.exercises.length,
      targetSets: 3,
      targetReps: targetMeta.defaultTarget,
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

  const activeBlocks = useMemo<TemplateBlock[]>(
    () => (activeTemplate ? groupTemplateExercises(activeTemplate.exercises) : []),
    [activeTemplate]
  );

  async function addExerciseToTemplate(linkToPrevious = false) {
    if (!activeTemplate || !addExerciseId) return;
    const prevList = activeTemplate.exercises;
    const prevLast = prevList[prevList.length - 1];
    const targetMeta = getTemplateTargetMeta(exerciseMap[addExerciseId]);

    if (linkToPrevious && prevLast) {
      const groupId = prevLast.circuitGroup?.trim() || createCircuitGroupId();
      const carriedRoundRest = prevLast.restSeconds > 0 ? prevLast.restSeconds : 90;
      const updatedPrev = prevList.map((te, i) =>
        i === prevList.length - 1
          ? { ...te, circuitGroup: groupId, restSeconds: 0 }
          : te
      );
      const nextItem: TemplateExercise = {
        id: `te-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        templateId: activeTemplate.id,
        exerciseId: addExerciseId,
        orderIndex: prevList.length,
        targetSets: prevLast.targetSets,
        targetReps: targetMeta.defaultTarget,
        restSeconds: carriedRoundRest,
        circuitGroup: groupId,
      };
      await applyTemplateUpdate({
        ...activeTemplate,
        exercises: normalizeTemplateExercises([...updatedPrev, nextItem]),
      });
      return;
    }

    const nextItem: TemplateExercise = {
      id: `te-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      templateId: activeTemplate.id,
      exerciseId: addExerciseId,
      orderIndex: prevList.length,
      targetSets: 3,
      targetReps: targetMeta.defaultTarget,
      restSeconds: 90,
      circuitGroup: null,
    };
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: normalizeTemplateExercises([...prevList, nextItem]),
    });
  }

  async function addExerciseToCircuit(groupId: string) {
    if (!activeTemplate || !addExerciseId) return;
    const list = [...activeTemplate.exercises];
    let lastIdx = -1;
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].circuitGroup === groupId) lastIdx = i;
    }
    if (lastIdx === -1) return;

    const anchor = list[lastIdx];
    const carriedRoundRest = anchor.restSeconds > 0 ? anchor.restSeconds : 90;
    list[lastIdx] = { ...anchor, restSeconds: 0 };
    const targetMeta = getTemplateTargetMeta(exerciseMap[addExerciseId]);

    const nextItem: TemplateExercise = {
      id: `te-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      templateId: activeTemplate.id,
      exerciseId: addExerciseId,
      orderIndex: lastIdx + 1,
      targetSets: anchor.targetSets,
      targetReps: targetMeta.defaultTarget,
      restSeconds: carriedRoundRest,
      circuitGroup: groupId,
    };
    list.splice(lastIdx + 1, 0, nextItem);
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: normalizeTemplateExercises(list),
    });
  }

  async function linkWithPrevious(index: number) {
    if (!activeTemplate || index <= 0 || index >= activeTemplate.exercises.length) return;
    const list = [...activeTemplate.exercises];
    const above = list[index - 1];
    const current = list[index];
    const groupId = above.circuitGroup?.trim() || createCircuitGroupId();

    list[index - 1] = {
      ...above,
      circuitGroup: groupId,
      restSeconds: above.restSeconds === 90 ? 0 : above.restSeconds,
    };
    list[index] = {
      ...current,
      circuitGroup: groupId,
    };
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: normalizeTemplateExercises(list),
    });
  }

  async function unlinkExercise(teId: string) {
    if (!activeTemplate) return;
    const list = activeTemplate.exercises.map((te) =>
      te.id === teId ? { ...te, circuitGroup: null } : te
    );
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: normalizeTemplateExercises(list),
    });
  }

  async function ungroupCircuit(groupId: string) {
    if (!activeTemplate) return;
    const list = activeTemplate.exercises.map((te) =>
      te.circuitGroup === groupId ? { ...te, circuitGroup: null } : te
    );
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: normalizeTemplateExercises(list),
    });
  }

  async function setCircuitRounds(groupId: string, rounds: number) {
    if (!activeTemplate) return;
    const clamped = Math.max(1, Math.min(20, Math.round(rounds) || 1));
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: activeTemplate.exercises.map((te) =>
        te.circuitGroup === groupId ? { ...te, targetSets: clamped } : te
      ),
    });
  }

  async function updateTemplateExercise(teId: string, patch: Partial<TemplateExercise>) {
    if (!activeTemplate) return;
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: activeTemplate.exercises.map((te) => (te.id === teId ? { ...te, ...patch } : te)),
    });
  }

  async function moveExerciseWithinRange(index: number, delta: -1 | 1, minIdx: number, maxIdx: number) {
    if (!activeTemplate) return;
    const target = index + delta;
    if (target < minIdx || target > maxIdx) return;
    const next = [...activeTemplate.exercises];
    [next[index], next[target]] = [next[target], next[index]];
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: normalizeTemplateExercises(next),
    });
  }

  async function moveBlock(blockIndex: number, delta: -1 | 1) {
    if (!activeTemplate) return;
    const targetBlockIndex = blockIndex + delta;
    if (targetBlockIndex < 0 || targetBlockIndex >= activeBlocks.length) return;
    const reordered = [...activeBlocks];
    [reordered[blockIndex], reordered[targetBlockIndex]] = [
      reordered[targetBlockIndex],
      reordered[blockIndex],
    ];
    const flattened: TemplateExercise[] = reordered.flatMap((blk) =>
      blk.kind === 'single' ? [blk.entry.item] : blk.entries.map((e) => e.item)
    );
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: normalizeTemplateExercises(flattened),
    });
  }

  async function removeTemplateExercise(teId: string) {
    if (!activeTemplate) return;
    await applyTemplateUpdate({
      ...activeTemplate,
      exercises: normalizeTemplateExercises(
        activeTemplate.exercises.filter((te) => te.id !== teId)
      ),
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
              aria-current={isViewingDraft ? 'true' : undefined}
              className={`ssr-card relative cursor-pointer rounded-xl p-4 transition ${
                isViewingDraft
                  ? 'border-[#C5A059] bg-none bg-[#3D3118]/40 shadow-[inset_0_1px_0_rgba(226,192,122,0.12),0_0_20px_rgba(197,160,89,0.18)]'
                  : 'border-[#C5A059]/60 bg-none bg-[#3D3118]/15 hover:border-[#E2C07A]'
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
                  <h3
                    className={`mt-1 font-[Oswald] text-lg uppercase tracking-wide ${
                      isViewingDraft ? 'text-[#E2C07A]' : 'text-[#EDE4CE]'
                    }`}
                  >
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
            const groupCounts = countTemplateCircuits(tpl.exercises);
            const groupSummaryParts: string[] = [];
            if (groupCounts.supersets > 0) {
              groupSummaryParts.push(
                `${groupCounts.supersets} superset${groupCounts.supersets === 1 ? '' : 's'}`
              );
            }
            if (groupCounts.circuits > 0) {
              groupSummaryParts.push(
                `${groupCounts.circuits} circuit${groupCounts.circuits === 1 ? '' : 's'}`
              );
            }
            return (
              <div
                key={tpl.id}
                onClick={() => setSelectedId(tpl.id)}
                aria-current={active ? 'true' : undefined}
                className={`ssr-card relative cursor-pointer rounded-xl p-4 transition not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.75rem+1px)] ${
                  active
                    ? 'border-[#38BDF8] bg-none bg-[#0E3A4D]/35 shadow-[inset_0_1px_0_rgba(103,232,249,0.12),0_0_20px_rgba(56,189,248,0.18)]'
                    : 'hover:border-[#C5A059]/50'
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
                    <h3
                      className={`font-[Oswald] text-lg uppercase tracking-wide transition-colors ${
                        active ? 'text-[#67E8F9]' : 'text-[#EDE4CE]'
                      }`}
                    >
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
                  {tpl.exercises.length} exercise{tpl.exercises.length === 1 ? '' : 's'}
                  {groupSummaryParts.length > 0 && (
                    <span className="text-[#67E8F9]"> · {groupSummaryParts.join(' · ')}</span>
                  )}
                </p>
              </div>
            );
          })}
        </div>

        {/* Right editor */}
        <div className="ssr-card rounded-xl p-5 lg:col-span-8">
          {activeTemplate ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E382E] pb-3.5">
                <h2 className="min-w-0 truncate font-[Oswald] text-2xl font-bold uppercase tracking-wide text-[#EDE4CE]">
                  {activeTemplate.name || 'Untitled Workout'}
                </h2>
                <span className="rounded border border-[#2E382E] bg-[#0E110E] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#B3AA95]">
                  {activeTemplate.exercises.length} exercise
                  {activeTemplate.exercises.length === 1 ? '' : 's'}
                </span>
              </div>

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
                  searchable
                  placeholder="Search exercises..."
                  searchPlaceholder="Search by name, muscle, or equipment..."
                  emptyMessage="No matching exercises"
                  aria-label="Exercise to add to workout"
                  className="min-w-55 flex-1"
                />
                <button
                  type="button"
                  onClick={() => void addExerciseToTemplate(false)}
                  className="flex items-center gap-1 rounded-lg bg-[#C5A059] px-4 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#E2C07A] cursor-pointer"
                >
                  <Plus className="-ml-1 h-4 w-4" /> Add Exercise
                </button>
                {activeTemplate.exercises.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void addExerciseToTemplate(true)}
                    title="Add selected exercise and link it with the last exercise into a superset or circuit"
                    className="flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#0E3A4D]/60 px-3.5 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#67E8F9] hover:bg-[#0E3A4D] transition cursor-pointer"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {activeTemplate.exercises[activeTemplate.exercises.length - 1]?.circuitGroup
                      ? 'Add to Circuit'
                      : 'Superset w/ Last'}
                  </button>
                )}
              </div>

              {/* Exercises & Circuits list */}
              <div className="space-y-3">
                {activeBlocks.map((block, blockIdx) => {
                  if (block.kind === 'single') {
                    const { item: te, index: idx, slotLabel } = block.entry;
                    const ex = exerciseMap[te.exerciseId];
                    const targetMeta = getTemplateTargetMeta(ex);
                    const isNewExercise = isViewingDraft && draftNewExerciseIds.has(te.exerciseId);
                    const canLinkAbove = idx > 0;
                    const aboveIsCircuit = Boolean(
                      idx > 0 && activeTemplate.exercises[idx - 1]?.circuitGroup
                    );

                    return (
                      <div
                        key={te.id}
                        className="relative grid grid-cols-1 items-center gap-3 rounded-lg border border-[#2E382E] bg-[#121612] p-3 transition hover:border-[#3F4D3F] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.75rem+1px)] sm:grid-cols-12"
                      >
                        <div className="flex items-center gap-2 sm:col-span-5">
                          <div className="flex flex-col">
                            <button
                              type="button"
                              disabled={blockIdx === 0}
                              onClick={() => void moveBlock(blockIdx, -1)}
                              className="text-[#7A7566] hover:text-[#EDE4CE] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                              title="Move up"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={blockIdx === activeBlocks.length - 1}
                              onClick={() => void moveBlock(blockIdx, 1)}
                              className="text-[#7A7566] hover:text-[#EDE4CE] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                              title="Move down"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="flex h-6 w-7 shrink-0 items-center justify-center rounded bg-[#1B211B] font-mono text-[11px] font-bold text-[#B3AA95]">
                            {slotLabel}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate font-medium text-[#EDE4CE]">
                                {ex?.name ?? te.exerciseId}
                              </p>
                              {isNewExercise && (
                                <span className="shrink-0 rounded bg-[#3D3118] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                                  New
                                </span>
                              )}
                            </div>
                            <p className="font-mono text-[10px] uppercase text-[#7A7566]">
                              {ex?.muscleGroup ?? ''}
                              {targetMeta.trackingMode !== 'weight_reps' && (
                                <span className="text-[#67E8F9]">
                                  {' · '}
                                  {TRACKING_MODE_META[targetMeta.trackingMode].label}
                                </span>
                              )}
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
                          <label className="block font-mono text-[10px] text-[#7A7566]">
                            {targetMeta.targetLabel}
                          </label>
                          <input
                            type="text"
                            value={te.targetReps}
                            placeholder={targetMeta.placeholder}
                            onChange={(e) =>
                              void updateTemplateExercise(te.id, { targetReps: e.target.value })
                            }
                            className="w-full rounded border border-[#2E382E] bg-[#0E110E] px-2 py-1 font-mono text-xs text-[#EDE4CE] placeholder:text-[#4F594F]"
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

                        <div className="flex items-center justify-end gap-1 sm:col-span-1">
                          {canLinkAbove && (
                            <button
                              type="button"
                              onClick={() => void linkWithPrevious(idx)}
                              title={
                                aboveIsCircuit
                                  ? 'Join circuit above'
                                  : 'Link with exercise above as a superset'
                              }
                              className="rounded p-1.5 text-[#7A7566] hover:bg-[#0E3A4D]/60 hover:text-[#67E8F9] transition cursor-pointer"
                            >
                              <Link2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void removeTemplateExercise(te.id)}
                            title="Remove exercise"
                            className="rounded p-1.5 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  }

                  // Circuit / Superset grouped block
                  const isSuperset = block.kindLabel === 'Superset';
                  const firstIdx = block.entries[0].index;
                  const lastIdx = block.entries[block.entries.length - 1].index;
                  const allSameSets = block.entries.every(
                    (e) => e.item.targetSets === block.entries[0].item.targetSets
                  );
                  const sharedRounds = block.entries[0].item.targetSets;

                  return (
                    <div
                      key={block.groupId}
                      className={`relative rounded-xl border p-3.5 transition not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.75rem+1px)] ${
                        isSuperset
                          ? 'border-[#38BDF8]/45 bg-[#0E3A4D]/15'
                          : 'border-[#C5A059]/45 bg-[#3D3118]/15'
                      }`}
                    >
                      {/* Circuit header */}
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="flex flex-col">
                            <button
                              type="button"
                              disabled={blockIdx === 0}
                              onClick={() => void moveBlock(blockIdx, -1)}
                              className="text-[#7A7566] hover:text-[#EDE4CE] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                              title={`Move ${block.kindLabel.toLowerCase()} up`}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={blockIdx === activeBlocks.length - 1}
                              onClick={() => void moveBlock(blockIdx, 1)}
                              className="text-[#7A7566] hover:text-[#EDE4CE] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                              title={`Move ${block.kindLabel.toLowerCase()} down`}
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest ${
                              isSuperset
                                ? 'bg-[#0E3A4D] text-[#67E8F9]'
                                : 'bg-[#3D3118] text-[#E2C07A]'
                            }`}
                          >
                            <Repeat className="h-3 w-3" />
                            {block.kindLabel}
                          </span>
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#B3AA95]">
                            {block.entries.length} exercises
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1.5 rounded border border-[#2E382E] bg-[#0E110E] px-2 py-0.5">
                            <span className="font-mono text-[10px] uppercase text-[#7A7566]">
                              Rounds
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={sharedRounds}
                              title={
                                allSameSets
                                  ? 'Sync rounds across all exercises in this group'
                                  : 'Mixed sets — edit to sync rounds across all exercises in this group'
                              }
                              onChange={(e) =>
                                void setCircuitRounds(block.groupId, Number(e.target.value) || 1)
                              }
                              className="w-10 bg-transparent text-center font-mono text-xs font-semibold text-[#EDE4CE] focus:outline-none"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => void addExerciseToCircuit(block.groupId)}
                            disabled={!addExerciseId}
                            title="Add the selected exercise from the dropdown above into this circuit"
                            className={`flex items-center gap-1 rounded border px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition cursor-pointer disabled:opacity-40 ${
                              isSuperset
                                ? 'border-[#38BDF8]/40 bg-[#0E3A4D]/50 text-[#67E8F9] hover:bg-[#0E3A4D]'
                                : 'border-[#C5A059]/40 bg-[#3D3118]/50 text-[#E2C07A] hover:bg-[#3D3118]'
                            }`}
                          >
                            <Plus className="h-3 w-3" /> Add Exercise
                          </button>

                          <button
                            type="button"
                            onClick={() => void ungroupCircuit(block.groupId)}
                            title={`Ungroup ${block.kindLabel.toLowerCase()} into standalone exercises`}
                            className="flex items-center gap-1 rounded border border-[#2E382E] bg-[#121612] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#B3AA95] hover:border-[#EF4444]/50 hover:text-[#EF4444] transition cursor-pointer"
                          >
                            <Unlink className="h-3 w-3" /> Ungroup
                          </button>
                        </div>
                      </div>

                      {/* Circuit exercises with left accent rail */}
                      <div
                        className={`space-y-2 border-l-2 pl-3 ${
                          isSuperset ? 'border-[#38BDF8]/60' : 'border-[#C5A059]/60'
                        }`}
                      >
                        {block.entries.map(({ item: te, index: idx, slotLabel }, posInCircuit) => {
                          const ex = exerciseMap[te.exerciseId];
                          const targetMeta = getTemplateTargetMeta(ex);
                          const isNewExercise =
                            isViewingDraft && draftNewExerciseIds.has(te.exerciseId);
                          const isLastInCircuit = posInCircuit === block.entries.length - 1;

                          return (
                            <div
                              key={te.id}
                              className="relative grid grid-cols-1 items-center gap-3 rounded-lg border border-[#2E382E] bg-[#121612] p-3 transition hover:border-[#3F4D3F] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.5rem+1px)] sm:grid-cols-12"
                            >
                              <div className="flex items-center gap-2 sm:col-span-5">
                                <div className="flex flex-col">
                                  <button
                                    type="button"
                                    disabled={idx === firstIdx}
                                    onClick={() =>
                                      void moveExerciseWithinRange(idx, -1, firstIdx, lastIdx)
                                    }
                                    className="text-[#7A7566] hover:text-[#EDE4CE] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                                    title="Move up in circuit"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === lastIdx}
                                    onClick={() =>
                                      void moveExerciseWithinRange(idx, 1, firstIdx, lastIdx)
                                    }
                                    className="text-[#7A7566] hover:text-[#EDE4CE] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                                    title="Move down in circuit"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <span
                                  className={`flex h-6 min-w-7 shrink-0 items-center justify-center rounded px-1.5 font-mono text-[11px] font-bold ${
                                    isSuperset
                                      ? 'bg-[#0E3A4D] text-[#67E8F9]'
                                      : 'bg-[#3D3118] text-[#E2C07A]'
                                  }`}
                                >
                                  {slotLabel}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="truncate font-medium text-[#EDE4CE]">
                                      {ex?.name ?? te.exerciseId}
                                    </p>
                                    {isNewExercise && (
                                      <span className="shrink-0 rounded bg-[#3D3118] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                                        New
                                      </span>
                                    )}
                                  </div>
                                  <p className="font-mono text-[10px] uppercase text-[#7A7566]">
                                    {ex?.muscleGroup ?? ''}
                                    {targetMeta.trackingMode !== 'weight_reps' && (
                                      <span className="text-[#67E8F9]">
                                        {' · '}
                                        {TRACKING_MODE_META[targetMeta.trackingMode].label}
                                      </span>
                                    )}
                                  </p>
                                </div>
                              </div>

                              <div className="sm:col-span-2">
                                <label className="block font-mono text-[10px] text-[#7A7566]">
                                  SETS
                                </label>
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
                                <label className="block font-mono text-[10px] text-[#7A7566]">
                                  {targetMeta.targetLabel}
                                </label>
                                <input
                                  type="text"
                                  value={te.targetReps}
                                  placeholder={targetMeta.placeholder}
                                  onChange={(e) =>
                                    void updateTemplateExercise(te.id, {
                                      targetReps: e.target.value,
                                    })
                                  }
                                  className="w-full rounded border border-[#2E382E] bg-[#0E110E] px-2 py-1 font-mono text-xs text-[#EDE4CE] placeholder:text-[#4F594F]"
                                />
                              </div>

                              <div className="sm:col-span-2">
                                <label className="block font-mono text-[10px] text-[#7A7566]">
                                  {isLastInCircuit ? 'ROUND REST (S)' : 'TRANSITION (S)'}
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

                              <div className="flex items-center justify-end gap-1 sm:col-span-1">
                                <button
                                  type="button"
                                  onClick={() => void unlinkExercise(te.id)}
                                  title="Split out of circuit"
                                  className="rounded p-1.5 text-[#7A7566] hover:bg-[#1B211B] hover:text-[#E2C07A] transition cursor-pointer"
                                >
                                  <Unlink className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void removeTemplateExercise(te.id)}
                                  title="Remove exercise"
                                  className="rounded p-1.5 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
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
                <code className="text-[#67E8F9]">name</code>; group supersets/circuits via{' '}
                <code className="text-[#67E8F9]">circuitGroup</code> or nested{' '}
                <code className="text-[#67E8F9]">{"{ type: 'superset', exercises: [...] }"}</code>).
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
