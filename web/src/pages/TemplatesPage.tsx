import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import {
  MUSCLE_GROUP_LABELS,
  type TemplateExercise,
  type WorkoutTemplate,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { Dropdown, type DropdownOption } from '../components/Dropdown';

export function TemplatesPage() {
  const { data, upsertTemplate, deleteTemplate } = useStore();
  const [selectedId, setSelectedId] = useState<string | null>(data.templates[0]?.id ?? null);
  const [addExerciseId, setAddExerciseId] = useState<string>(data.exercises[0]?.id ?? '');

  const selected = data.templates.find((t) => t.id === selectedId) ?? null;
  const exerciseMap = Object.fromEntries(data.exercises.map((e) => [e.id, e]));
  const exerciseOptions = useMemo<DropdownOption<string>[]>(
    () =>
      data.exercises.map((ex) => ({
        value: ex.id,
        label: ex.name,
        description: MUSCLE_GROUP_LABELS[ex.muscleGroup] ?? ex.muscleGroup,
      })),
    [data.exercises]
  );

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

  async function addExerciseToTemplate() {
    if (!selected || !addExerciseId) return;
    const nextItem: TemplateExercise = {
      id: `te-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      templateId: selected.id,
      exerciseId: addExerciseId,
      orderIndex: selected.exercises.length,
      targetSets: 3,
      targetReps: '8-12',
      restSeconds: 90,
    };
    await upsertTemplate({
      ...selected,
      exercises: [...selected.exercises, nextItem],
    });
  }

  async function updateTemplateExercise(teId: string, patch: Partial<TemplateExercise>) {
    if (!selected) return;
    await upsertTemplate({
      ...selected,
      exercises: selected.exercises.map((te) => (te.id === teId ? { ...te, ...patch } : te)),
    });
  }

  async function moveExercise(index: number, delta: -1 | 1) {
    if (!selected) return;
    const next = [...selected.exercises];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    await upsertTemplate({
      ...selected,
      exercises: next.map((te, i) => ({ ...te, orderIndex: i })),
    });
  }

  async function removeTemplateExercise(teId: string) {
    if (!selected) return;
    await upsertTemplate({
      ...selected,
      exercises: selected.exercises
        .filter((te) => te.id !== teId)
        .map((te, i) => ({ ...te, orderIndex: i })),
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE]">
            Workout Blueprints
          </h1>
          <p className="font-mono text-xs text-[#7A7566]">
            BUILD ROUTINES ON DESKTOP — INSTANTLY READY ON MOBILE GYM FLOOR
          </p>
        </div>
        <button
          onClick={createNewBlueprint}
          className="flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-4 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Blueprint
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left list */}
        <div className="space-y-3 lg:col-span-4">
          {data.templates.map((tpl) => {
            const active = tpl.id === selectedId;
            return (
              <div
                key={tpl.id}
                onClick={() => setSelectedId(tpl.id)}
                className={`ssr-card relative cursor-pointer rounded-xl p-4 transition not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.75rem+1px)] ${
                  active ? 'border-[#38BDF8] bg-[#0E3A4D]/25' : 'hover:border-[#C5A059]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-[#C5A059]">
                      {tpl.codename || 'OPERATION'}
                    </p>
                    <h3 className="font-[Oswald] text-lg uppercase tracking-wide text-[#EDE4CE]">
                      {tpl.name}
                    </h3>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Delete blueprint "${tpl.name}"?`)) {
                        void deleteTemplate(tpl.id);
                        if (selectedId === tpl.id) setSelectedId(null);
                      }
                    }}
                    className="rounded p-1 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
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
          {selected ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Blueprint Name
                  </label>
                  <input
                    type="text"
                    value={selected.name}
                    onChange={(e) => void upsertTemplate({ ...selected, name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    SSR Codename
                  </label>
                  <input
                    type="text"
                    value={selected.codename}
                    onChange={(e) =>
                      void upsertTemplate({ ...selected, codename: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#C5A059]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                  Focus / Description
                </label>
                <input
                  type="text"
                  value={selected.description}
                  onChange={(e) =>
                    void upsertTemplate({ ...selected, description: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                />
              </div>

              {/* Add exercise selector */}
              <div className="flex flex-wrap gap-2 rounded-lg border border-[#2E382E] bg-[#111511] p-3">
                <Dropdown
                  value={addExerciseId}
                  onChange={setAddExerciseId}
                  options={exerciseOptions}
                  placeholder="Select an exercise..."
                  aria-label="Exercise to add to blueprint"
                  className="min-w-[220px] flex-1"
                />
                <button
                  onClick={addExerciseToTemplate}
                  className="flex items-center gap-1 rounded-lg bg-[#C5A059] px-4 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#E2C07A] cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Add Exercise
                </button>
              </div>

              {/* Exercises list */}
              <div className="space-y-2.5">
                {selected.exercises.map((te, idx) => {
                  const ex = exerciseMap[te.exerciseId];
                  return (
                    <div
                      key={te.id}
                      className="relative grid grid-cols-1 items-center gap-3 rounded-lg border border-[#2E382E] bg-[#121612] p-3 transition hover:border-[#3F4D3F] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.625rem+1px)] sm:grid-cols-12"
                    >
                      <div className="flex items-center gap-2 sm:col-span-5">
                        <div className="flex flex-col">
                          <button
                            onClick={() => void moveExercise(idx, -1)}
                            className="text-[#7A7566] hover:text-[#EDE4CE] cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => void moveExercise(idx, 1)}
                            className="text-[#7A7566] hover:text-[#EDE4CE] cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#EDE4CE]">
                            {idx + 1}. {ex?.name ?? te.exerciseId}
                          </p>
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
                          max={12}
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
                          min={15}
                          value={te.restSeconds}
                          onChange={(e) =>
                            void updateTemplateExercise(te.id, {
                              restSeconds: Number(e.target.value) || 60,
                            })
                          }
                          className="w-full rounded border border-[#2E382E] bg-[#0E110E] px-2 py-1 font-mono text-xs text-[#EDE4CE]"
                        />
                      </div>

                      <div className="flex justify-end sm:col-span-1">
                        <button
                          onClick={() => void removeTemplateExercise(te.id)}
                          className="rounded p-1.5 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {selected.exercises.length === 0 && (
                  <p className="py-8 text-center font-mono text-xs text-[#7A7566]">
                    Add exercises above to assemble this workout blueprint.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="py-12 text-center font-mono text-xs text-[#7A7566]">
              Select or create a blueprint.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
