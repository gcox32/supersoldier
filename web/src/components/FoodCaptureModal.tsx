import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  MEAL_SLOT_META,
  MEAL_SLOT_ORDER,
  candidateToLogAndFood,
  candidatesToMealAndEntries,
  suggestMealNameFromCandidates,
  type FoodCaptureSource,
  type MealSlot,
  type ResolvedFoodCandidate,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { resolveFoodPhoto, resolveFoodText, saveFoodMediaEmbedding } from '../lib/foodCaptureClient';
import { Dropdown, type DropdownOption } from './Dropdown';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';

type CaptureLogMode = 'meal' | 'individual';

const CAPTURE_MODE_OPTIONS: SegmentedOption<'dictate' | 'photo'>[] = [
  { value: 'dictate', label: 'Dictate', icon: <Mic className="h-3 w-3" /> },
  { value: 'photo', label: 'Photo', icon: <Camera className="h-3 w-3" /> },
];

const LOG_MODE_OPTIONS: SegmentedOption<CaptureLogMode>[] = [
  { value: 'meal', label: 'Log as Meal' },
  { value: 'individual', label: 'Individual Items' },
];

const SLOT_OPTIONS: DropdownOption<MealSlot>[] = MEAL_SLOT_ORDER.map((s) => ({
  value: s,
  label: MEAL_SLOT_META[s].label,
}));

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function FoodCaptureModal({
  initialMode,
  selectedDate,
  defaultSlot,
  onClose,
}: {
  initialMode: FoodCaptureSource;
  selectedDate: string;
  defaultSlot: MealSlot;
  onClose: () => void;
}) {
  const { data, addFoodLogEntries, upsertFood, upsertMeal } = useStore();

  const [mode, setMode] = useState<FoodCaptureSource>(initialMode);
  const [mealSlot, setMealSlot] = useState<MealSlot>(defaultSlot);
  const [logMode, setLogMode] = useState<CaptureLogMode>('meal');
  const [mealName, setMealName] = useState('');

  // Dictate state
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Photo state
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoHint, setPhotoHint] = useState('');

  // Resolution & Confirmation state
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [usedLlm, setUsedLlm] = useState(false);
  const [candidates, setCandidates] = useState<ResolvedFoodCandidate[]>([]);
  const [resolvedPhotoUrl, setResolvedPhotoUrl] = useState<string | null>(null);
  const [resolvedEmbedding, setResolvedEmbedding] = useState<number[] | null>(null);
  const [rememberPhoto, setRememberPhoto] = useState(true);
  const [saving, setSaving] = useState(false);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as Record<string, new () => SpeechRecognitionLike>;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      let full = '';
      for (let i = 0; i < event.results.length; i += 1) {
        full += event.results[i][0]?.transcript ?? '';
      }
      setTranscript(full.trim());
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function handleResolveText() {
    if (!transcript.trim()) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
    setResolving(true);
    setResolveError(null);
    try {
      const res = await resolveFoodText({
        transcript: transcript.trim(),
        foods: data.foods,
        meals: data.meals,
      });
      setCandidates(res.candidates);
      setUsedLlm(res.usedLlm);
      setLogMode(res.candidates.length >= 2 ? 'meal' : 'individual');
      setMealName(
        res.suggestedMealName?.trim() || suggestMealNameFromCandidates(res.candidates, mealSlot)
      );
      if (res.candidates.length === 0) {
        setResolveError('No foods could be parsed from that text. Try separating items with commas.');
      }
    } catch (err) {
      setResolveError(err instanceof Error ? err.message : 'Failed to resolve foods.');
    } finally {
      setResolving(false);
    }
  }

  async function handleResolvePhoto() {
    if (!photoFile) return;
    setResolving(true);
    setResolveError(null);
    try {
      const res = await resolveFoodPhoto({
        file: photoFile,
        hint: photoHint,
        foods: data.foods,
        meals: data.meals,
      });
      setCandidates(res.candidates);
      setUsedLlm(res.usedLlm);
      setResolvedPhotoUrl(res.photoUrl ?? null);
      setResolvedEmbedding(res.embedding ?? null);
      setLogMode(res.candidates.length >= 2 ? 'meal' : 'individual');
      setMealName(
        res.suggestedMealName?.trim() || suggestMealNameFromCandidates(res.candidates, mealSlot)
      );
      if (res.candidates.length === 0) {
        setResolveError('No foods were detected in that photo. Try adding a text hint.');
      }
    } catch (err) {
      setResolveError(err instanceof Error ? err.message : 'Failed to analyze photo.');
    } finally {
      setResolving(false);
    }
  }

  function updateCandidate(id: string, patch: Partial<ResolvedFoodCandidate>) {
    setCandidates((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  const combinedTotals = useMemo(() => {
    const kcal = Math.round(candidates.reduce((sum, c) => sum + (c.kcal || 0), 0));
    const proteinG = Number(candidates.reduce((sum, c) => sum + (c.proteinG || 0), 0).toFixed(1));
    const carbsG = Number(candidates.reduce((sum, c) => sum + (c.carbsG || 0), 0).toFixed(1));
    const fatG = Number(candidates.reduce((sum, c) => sum + (c.fatG || 0), 0).toFixed(1));
    const gramWeight = Math.round(candidates.reduce((sum, c) => sum + (c.gramWeight || 0), 0));
    const newFoodCount = candidates.filter((c) => !c.foodId && !c.mealId).length;
    return { kcal, proteinG, carbsG, fatG, gramWeight, newFoodCount };
  }, [candidates]);

  async function handleConfirmAndLog() {
    if (candidates.length === 0) return;
    if (logMode === 'meal' && !mealName.trim()) return;
    setSaving(true);
    try {
      let primaryEntry: { foodId?: string | null; mealId?: string | null; displayName: string } | null = null;

      if (logMode === 'meal') {
        const { newFoods, meal, logEntry } = candidatesToMealAndEntries({
          candidates,
          mealName: mealName.trim(),
          loggedDate: selectedDate,
          mealSlot,
          existingMeals: data.meals,
          transcriptOrHint: mode === 'dictate' ? transcript.trim() : photoHint.trim(),
        });

        // Persist in FK order: new foods -> composite meal -> food log entry
        for (const newFood of newFoods) {
          await upsertFood(newFood);
        }
        await upsertMeal(meal);
        await addFoodLogEntries([logEntry]);
        primaryEntry = logEntry;
      } else {
        const entries = [];
        for (const [idx, cand] of candidates.entries()) {
          const { logEntry, newFood } = candidateToLogAndFood({
            candidate: cand,
            loggedDate: selectedDate,
            mealSlot,
            index: idx,
          });
          if (newFood) {
            await upsertFood(newFood);
          }
          entries.push(logEntry);
        }
        await addFoodLogEntries(entries);
        primaryEntry = entries[0] ?? null;
      }

      // Persist visual embedding for the primary resolved item/meal so future photos match via pgvector
      if (
        rememberPhoto &&
        resolvedEmbedding &&
        resolvedEmbedding.length === 768 &&
        resolvedPhotoUrl &&
        primaryEntry
      ) {
        await saveFoodMediaEmbedding({
          foodId: primaryEntry.foodId ?? null,
          mealId: primaryEntry.mealId ?? null,
          displayName: primaryEntry.displayName,
          photoUrl: resolvedPhotoUrl,
          embedding: resolvedEmbedding,
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="ssr-card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#38BDF8]/40 bg-[#151A15]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2E382E] px-5 py-4">
          <div className="flex items-center gap-3">
            <h2 className="font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
              {mode === 'dictate' ? 'Dictate Meal' : 'Snap / Upload Meal Photo'}
            </h2>
            <SegmentedControl
              options={CAPTURE_MODE_OPTIONS}
              value={mode}
              onChange={setMode}
              size="sm"
              surface="inset"
              aria-label="Food capture mode"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#7A7566] hover:text-[#EDE4CE] cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {mode === 'dictate' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase text-[#7A7566]">
                  DB-First Resolution → LLM Fallback
                </span>
                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleListening}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs uppercase transition cursor-pointer ${
                      listening
                        ? 'bg-[#C83232] text-white'
                        : 'border border-[#38BDF8]/40 bg-[#0E3A4D]/60 text-[#67E8F9] hover:bg-[#0E3A4D]'
                    }`}
                  >
                    {listening ? (
                      <>
                        <MicOff className="h-3.5 w-3.5" /> Stop Listening
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5" /> Start Voice Dictation
                      </>
                    )}
                  </button>
                )}
              </div>

              <textarea
                rows={3}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder='Speak or type naturally: "3 eggs, 6 oz cooked chicken breast, 1 cup white rice, and 1 tbsp pb"'
                className="w-full rounded-lg border border-[#2E382E] bg-[#0E110E] p-3 text-sm text-[#EDE4CE] placeholder:text-[#7A7566] focus:border-[#38BDF8] focus:outline-none"
              />

              <button
                type="button"
                disabled={resolving || !transcript.trim()}
                onClick={() => void handleResolveText()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#38BDF8] py-2.5 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] disabled:opacity-40 cursor-pointer"
              >
                {resolving ? (
                  <>
                    <Loader2 className="-ml-1 h-4 w-4 animate-spin" /> Matching DB & Resolving...
                  </>
                ) : (
                  <>
                    <Sparkles className="-ml-1 h-4 w-4" /> Match DB & Resolve Foods
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#C5A059]/50 bg-[#0E110E] p-5 text-center hover:bg-[#121612] cursor-pointer">
                {photoPreviewUrl ? (
                  <img
                    src={photoPreviewUrl}
                    alt="Meal preview"
                    className="max-h-48 rounded-lg object-contain"
                  />
                ) : (
                  <>
                    <Camera className="h-7 w-7 text-[#C5A059]" />
                    <span className="font-mono text-xs text-[#E2C07A]">
                      Select or Snap a Food / Meal Photo
                    </span>
                    <span className="font-mono text-[10px] text-[#7A7566]">
                      Checks previous meal photos first, then falls back to Vision LLM
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setPhotoFile(f);
                      setPhotoPreviewUrl(URL.createObjectURL(f));
                    }
                  }}
                />
              </label>

              <input
                type="text"
                value={photoHint}
                onChange={(e) => setPhotoHint(e.target.value)}
                placeholder='Optional hint (e.g. "2 scoops whey", "6 oz sirloin + rice")'
                className="w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
              />

              <button
                type="button"
                disabled={resolving || !photoFile}
                onClick={() => void handleResolvePhoto()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C5A059] py-2.5 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#E2C07A] disabled:opacity-40 cursor-pointer"
              >
                {resolving ? (
                  <>
                    <Loader2 className="-ml-1 h-4 w-4 animate-spin" /> Checking Visual DB & Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="-ml-1 h-4 w-4" /> Analyze Meal Photo
                  </>
                )}
              </button>
            </div>
          )}

          {resolveError && (
            <div className="rounded-lg border border-[#EF4444]/40 bg-[#471515]/50 px-3.5 py-2.5 font-mono text-xs text-[#FCA5A5]">
              {resolveError}
            </div>
          )}

          {/* Confirmation Sheet */}
          {candidates.length > 0 && (
            <div className="space-y-3 border-t border-[#2E382E] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-[Oswald] text-base uppercase tracking-wider text-[#EDE4CE]">
                  Confirm Resolved Items ({candidates.length})
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <SegmentedControl
                    options={LOG_MODE_OPTIONS}
                    value={logMode}
                    onChange={(next) => {
                      setLogMode(next);
                      if (next === 'meal' && !mealName.trim()) {
                        setMealName(suggestMealNameFromCandidates(candidates, mealSlot));
                      }
                    }}
                    size="sm"
                    surface="inset"
                    aria-label="Log mode"
                  />
                  <div className="w-44">
                    <Dropdown
                      value={mealSlot}
                      onChange={setMealSlot}
                      options={SLOT_OPTIONS}
                      aria-label="Meal slot"
                      className="w-full"
                    />
                  </div>
                </div>
              </div>

              {logMode === 'meal' && (
                <div className="rounded-lg border border-[#C5A059]/40 bg-[#0E110E] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="font-mono text-[10px] uppercase tracking-wider text-[#E2C07A]">
                      Saved Meal Name *
                    </label>
                    <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                      <span className="font-bold text-[#EDE4CE]">{combinedTotals.kcal} kcal</span>
                      <span className="text-[#38BDF8]">P {combinedTotals.proteinG}g</span>
                      <span className="text-[#E2C07A]">C {combinedTotals.carbsG}g</span>
                      <span className="text-[#4ADE80]">F {combinedTotals.fatG}g</span>
                      {combinedTotals.gramWeight > 0 && (
                        <span className="text-[#7A7566]">({combinedTotals.gramWeight}g)</span>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={mealName}
                    onChange={(e) => setMealName(e.target.value)}
                    placeholder="e.g. Post-Workout Chicken & Rice Bowl"
                    className="w-full rounded-lg border border-[#2E382E] bg-[#151A15] px-3 py-2 text-sm text-[#EDE4CE] placeholder:text-[#7A7566] focus:border-[#C5A059] focus:outline-none"
                  />
                  <p className="font-mono text-[10px] text-[#7A7566]">
                    Saves this combination to your Saved Meals library and logs 1 meal entry.
                    {combinedTotals.newFoodCount > 0
                      ? ` ${combinedTotals.newFoodCount} new food ${
                          combinedTotals.newFoodCount === 1 ? 'item' : 'items'
                        } will be added to your Food DB as meal ingredients.`
                      : ''}
                  </p>
                </div>
              )}

              {usedLlm && (
                <p className="font-mono text-[11px] text-[#C5A059]">
                  {logMode === 'meal'
                    ? 'Unmatched items were estimated via LLM — review their macros below before saving the meal.'
                    : 'Unmatched items were estimated via LLM — review & check "Save to Food Library" so next time they hit your local DB directly.'}
                </p>
              )}

              {mode === 'photo' && resolvedEmbedding && resolvedEmbedding.length === 768 && (
                <label className="flex items-center gap-2 font-mono text-[11px] text-[#67E8F9] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberPhoto}
                    onChange={(e) => setRememberPhoto(e.target.checked)}
                    className="accent-[#38BDF8]"
                  />
                  Remember this photo in visual DB (pgvector) for instant future matches
                </label>
              )}

              <div className="space-y-2.5">
                {candidates.map((c) => {
                  const badge =
                    c.matchType === 'db_food' || c.matchType === 'db_meal'
                      ? { text: 'DB MATCH', cls: 'bg-[#143320] text-[#4ADE80]' }
                      : c.matchType === 'visual_match'
                        ? { text: 'VISUAL MATCH', cls: 'bg-[#0E3A4D] text-[#67E8F9]' }
                        : c.matchType === 'llm_estimate'
                          ? { text: 'LLM ESTIMATE', cls: 'bg-[#3D3118] text-[#E2C07A]' }
                          : { text: 'NEEDS INPUT', cls: 'bg-[#471515] text-[#EF4444]' };

                  return (
                    <div
                      key={c.id}
                      className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`rounded px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${badge.cls}`}>
                          {badge.text}
                        </span>
                        <span className="truncate font-mono text-[10px] text-[#7A7566]">
                          {c.rawPhrase}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCandidates((prev) => prev.filter((x) => x.id !== c.id))}
                          className="text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={c.displayName}
                          onChange={(e) => updateCandidate(c.id, { displayName: e.target.value })}
                          className="col-span-6 rounded border border-[#2E382E] bg-[#151A15] px-2.5 py-1.5 text-xs text-[#EDE4CE]"
                        />
                        <input
                          type="number"
                          step="1"
                          value={c.kcal}
                          onChange={(e) =>
                            updateCandidate(c.id, { kcal: parseFloat(e.target.value) || 0 })
                          }
                          placeholder="kcal"
                          className="col-span-2 rounded border border-[#2E382E] bg-[#151A15] px-2 py-1.5 font-mono text-xs text-[#EDE4CE]"
                        />
                        <input
                          type="number"
                          step="0.5"
                          value={c.proteinG}
                          onChange={(e) =>
                            updateCandidate(c.id, { proteinG: parseFloat(e.target.value) || 0 })
                          }
                          placeholder="P"
                          className="col-span-1 rounded border border-[#2E382E] bg-[#151A15] px-1.5 py-1.5 font-mono text-xs text-[#38BDF8]"
                        />
                        <input
                          type="number"
                          step="0.5"
                          value={c.carbsG}
                          onChange={(e) =>
                            updateCandidate(c.id, { carbsG: parseFloat(e.target.value) || 0 })
                          }
                          placeholder="C"
                          className="col-span-1 rounded border border-[#2E382E] bg-[#151A15] px-1.5 py-1.5 font-mono text-xs text-[#E2C07A]"
                        />
                        <input
                          type="number"
                          step="0.5"
                          value={c.fatG}
                          onChange={(e) =>
                            updateCandidate(c.id, { fatG: parseFloat(e.target.value) || 0 })
                          }
                          placeholder="F"
                          className="col-span-2 rounded border border-[#2E382E] bg-[#151A15] px-1.5 py-1.5 font-mono text-xs text-[#4ADE80]"
                        />
                      </div>

                      {!c.foodId && !c.mealId && (
                        logMode === 'meal' ? (
                          <p className="font-mono text-[11px] text-[#67E8F9]">
                            Will be saved to Food Library automatically as an ingredient of this meal
                          </p>
                        ) : (
                          <label className="flex items-center gap-2 font-mono text-[11px] text-[#B3AA95] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={c.saveToLibrary}
                              onChange={(e) =>
                                updateCandidate(c.id, { saveToLibrary: e.target.checked })
                              }
                              className="accent-[#38BDF8]"
                            />
                            Save &quot;{c.displayName}&quot; to Food Library for instant future matches
                          </label>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {candidates.length > 0 && (
          <div className="flex items-center justify-end gap-2 border-t border-[#2E382E] px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#2E382E] px-4 py-2 font-mono text-xs text-[#B3AA95] hover:text-[#EDE4CE] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || (logMode === 'meal' && !mealName.trim())}
              onClick={() => void handleConfirmAndLog()}
              className="flex items-center gap-1.5 rounded-lg bg-[#4ADE80] px-5 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#86EFAC] disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-4 w-4" />{' '}
              {saving
                ? 'Logging...'
                : logMode === 'meal'
                  ? 'Save & Log Meal'
                  : `Confirm & Log (${candidates.length})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
