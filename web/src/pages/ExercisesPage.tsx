import React, { lazy, Suspense, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Film,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  EQUIPMENT_LABELS,
  LEVERAGE_TIER_LABELS,
  MUSCLE_GROUP_LABELS,
  TRACKING_MODE_META,
  resolveTrackingMode,
  type EquipmentType,
  type Exercise,
  type ExerciseLeverageTier,
  type MuscleGroup,
  type TrackingMode,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { uploadMediaFile } from '../lib/supabase';
import { Dropdown, type DropdownOption } from '../components/Dropdown';
import { MediaFrame } from '../components/MediaFrame';
import { ModalDialog } from '../components/ModalDialog';
import { SegmentedControl, type SegmentedOption } from '../components/SegmentedControl';

const Taxonomy3DExplorer = lazy(() =>
  import('../components/Taxonomy3DExplorer').then((m) => ({ default: m.Taxonomy3DExplorer }))
);

const IsolationAnatomy3D = lazy(() =>
  import('../components/IsolationAnatomy3D').then((m) => ({ default: m.IsolationAnatomy3D }))
);

const ConditioningCoreExplorer = lazy(() =>
  import('../components/ConditioningCoreExplorer').then((m) => ({
    default: m.ConditioningCoreExplorer,
  }))
);

const MUSCLE_GROUPS = Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[];
const EQUIPMENT_TYPES = Object.keys(EQUIPMENT_LABELS) as EquipmentType[];

const MUSCLE_OPTIONS: DropdownOption<MuscleGroup>[] = MUSCLE_GROUPS.map((m) => ({
  value: m,
  label: MUSCLE_GROUP_LABELS[m],
}));

const EQUIPMENT_OPTIONS: DropdownOption<EquipmentType>[] = EQUIPMENT_TYPES.map((eq) => ({
  value: eq,
  label: EQUIPMENT_LABELS[eq],
}));

const LEVERAGE_TIER_OPTIONS: DropdownOption<ExerciseLeverageTier>[] = [
  { value: 'apex', label: LEVERAGE_TIER_LABELS.apex },
  { value: 'high', label: LEVERAGE_TIER_LABELS.high },
  { value: 'standard', label: LEVERAGE_TIER_LABELS.standard },
];

const TRACKING_MODE_OPTIONS: DropdownOption<TrackingMode>[] = (
  ['weight_reps', 'bodyweight_reps', 'load_carry', 'time_distance', 'time_only'] as TrackingMode[]
).map((mode) => ({
  value: mode,
  label: TRACKING_MODE_META[mode].label,
  description: TRACKING_MODE_META[mode].inputs.join(' · '),
}));

type ExerciseViewMode = 'library' | 'compound3d' | 'isolation3d' | 'condcore';

const VIEW_MODE_OPTIONS: SegmentedOption<ExerciseViewMode>[] = [
  { value: 'library', label: 'Library' },
  { value: 'compound3d', label: 'Compound 3D' },
  { value: 'isolation3d', label: 'Anatomy 3D' },
  { value: 'condcore', label: 'Cond. & Core' },
];

export function ExercisesPage() {
  const { data, upsertExercise, bulkAddExercises, deleteExercise } = useStore();

  const [viewMode, setViewMode] = useState<ExerciseViewMode>('library');
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showBulkModal, setShowBulkModal] = useState(false);

  // Quick-add bar state
  const [quickName, setQuickName] = useState('');
  const [quickMuscle, setQuickMuscle] = useState<MuscleGroup>('chest');
  const [quickEquipment, setQuickEquipment] = useState<EquipmentType>('barbell');

  // Bulk import text
  const [bulkText, setBulkText] = useState(
    `Dumbbell Bulgarian Split Squat, quads, dumbbell, Keep torso slightly forward and drive through front heel\nFace Pull, shoulders, cable, Pull rope to forehead and externally rotate\nBarbell Curl, biceps, barbell, Strict form with elbows pinned`
  );

  const [uploadingField, setUploadingField] = useState<'video' | 'thumb' | null>(null);
  const [pendingDeleteExercise, setPendingDeleteExercise] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [noticeDialog, setNoticeDialog] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const muscleFilterOptions = useMemo<DropdownOption<string>[]>(
    () => [
      { value: 'all', label: `All Muscles (${data.exercises.length})` },
      ...MUSCLE_OPTIONS,
    ],
    [data.exercises.length]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.exercises.filter((ex) => {
      if (muscleFilter !== 'all' && ex.muscleGroup !== muscleFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        (ex.aliases ?? []).some((a) => a.toLowerCase().includes(q)) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.cues.toLowerCase().includes(q)
      );
    });
  }, [data.exercises, search, muscleFilter]);

  const selectedExercise = useMemo(
    () => data.exercises.find((e) => e.id === selectedId) ?? null,
    [data.exercises, selectedId]
  );

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!quickName.trim()) return;
    const now = new Date().toISOString();
    const ex: Exercise = {
      id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: quickName.trim(),
      muscleGroup: quickMuscle,
      equipment: quickEquipment,
      cues: '',
      createdAt: now,
      updatedAt: now,
    };
    await upsertExercise(ex);
    setQuickName('');
    setSelectedId(ex.id);
  }

  async function handleBulkImport() {
    const now = new Date().toISOString();
    const trimmed = bulkText.trim();
    if (!trimmed) return;

    let parsed: Exercise[] = [];
    if (trimmed.startsWith('[')) {
      try {
        const arr = JSON.parse(trimmed) as Array<Partial<Exercise>>;
        parsed = arr
          .filter((item) => Boolean(item.name))
          .map((item, idx) => ({
            id: `ex-${Date.now()}-${idx}`,
            name: String(item.name).trim(),
            muscleGroup: (MUSCLE_GROUPS.includes(item.muscleGroup as MuscleGroup)
              ? item.muscleGroup
              : 'full_body') as MuscleGroup,
            equipment: (EQUIPMENT_TYPES.includes(item.equipment as EquipmentType)
              ? item.equipment
              : 'other') as EquipmentType,
            cues: item.cues ?? '',
            videoUrl: item.videoUrl ?? null,
            thumbnailUrl: item.thumbnailUrl ?? null,
            movieRefQuote: item.movieRefQuote ?? null,
            createdAt: now,
            updatedAt: now,
          }));
      } catch {
        setNoticeDialog({
          title: 'Invalid JSON Array',
          message: 'Check your JSON syntax and ensure the input is a valid JSON array of exercises.',
        });
        return;
      }
    } else {
      const lines = trimmed
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      parsed = lines.map((line, idx) => {
        const parts = line.split(',').map((p) => p.trim());
        const name = parts[0] || `Exercise ${idx + 1}`;
        const rawMuscle = (parts[1] || 'full_body').toLowerCase() as MuscleGroup;
        const rawEquip = (parts[2] || 'barbell').toLowerCase() as EquipmentType;
        const cues = parts.slice(3).join(', ');
        return {
          id: `ex-${Date.now()}-${idx}`,
          name,
          muscleGroup: MUSCLE_GROUPS.includes(rawMuscle) ? rawMuscle : 'full_body',
          equipment: EQUIPMENT_TYPES.includes(rawEquip) ? rawEquip : 'barbell',
          cues,
          createdAt: now,
          updatedAt: now,
        };
      });
    }

    if (parsed.length > 0) {
      await bulkAddExercises(parsed);
      setShowBulkModal(false);
    }
  }

  async function handleFileUpload(file: File, kind: 'video' | 'thumb') {
    if (!selectedExercise) return;
    setUploadingField(kind);
    try {
      const url = await uploadMediaFile(file, `exercises/${selectedExercise.id}`);
      await upsertExercise({
        ...selectedExercise,
        videoUrl: kind === 'video' ? url : selectedExercise.videoUrl,
        thumbnailUrl: kind === 'thumb' ? url : selectedExercise.thumbnailUrl,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setNoticeDialog({
        title: 'Upload Failed',
        message: err instanceof Error ? err.message : 'Upload failed',
      });
    } finally {
      setUploadingField(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE]">
            Exercises
          </h1>
          <p className="font-mono text-xs text-[#7A7566]">
            RAPID DESKTOP DATABASE EDITOR // ADD EXERCISES, CUES & DEMO VIDEOS
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowBulkModal(true)}
            tabIndex={viewMode === 'library' ? 0 : -1}
            aria-hidden={viewMode !== 'library'}
            className={`flex items-center gap-2 rounded-lg border border-[#C5A059]/50 bg-[#3D3118]/60 px-4 py-2 font-[Oswald] text-sm uppercase tracking-wider text-[#E2C07A] transition ${
              viewMode === 'library'
                ? 'hover:bg-[#3D3118] cursor-pointer'
                : 'invisible pointer-events-none select-none'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" /> Bulk Import (CSV / JSON)
          </button>

          {/* View Toggle: Library | Compound 3D | Anatomy 3D | Cond. & Core (pinned on far right so it never shifts) */}
          <SegmentedControl
            options={VIEW_MODE_OPTIONS}
            value={viewMode}
            onChange={setViewMode}
            aria-label="Exercise view mode"
          />
        </div>
      </div>

      {viewMode !== 'library' ? (
        <Suspense
          fallback={
            <div className="space-y-4">
              <div className="ssr-card h-15.5 rounded-xl" />
              <div className="ssr-card flex h-146 items-center justify-center rounded-xl">
                <p className="font-mono text-xs uppercase tracking-widest text-[#67E8F9] animate-pulse">
                  {viewMode === 'compound3d'
                    ? 'Initializing 3D Biomechanical Lattice...'
                    : viewMode === 'isolation3d'
                      ? 'Initializing 3D Anatomical Telemetry...'
                      : 'Initializing Conditioning & Trunk Matrix...'}
                </p>
              </div>
            </div>
          }
        >
          {viewMode === 'compound3d' ? (
            <Taxonomy3DExplorer />
          ) : viewMode === 'isolation3d' ? (
            <IsolationAnatomy3D />
          ) : (
            <ConditioningCoreExplorer />
          )}
        </Suspense>
      ) : (
        <>
      {/* Inline Quick-Add Bar */}
      <form
        onSubmit={handleQuickAdd}
        className="ssr-card grid grid-cols-1 gap-3 rounded-xl p-4 md:grid-cols-12"
      >
        <input
          type="text"
          value={quickName}
          onChange={(e) => setQuickName(e.target.value)}
          placeholder="Quick-add exercise name (e.g., Weighted Dip)..."
          className="rounded-lg border border-[#2E382E] bg-[#0E110E] px-3.5 py-2 text-sm text-[#EDE4CE] placeholder-[#7A7566] focus:border-[#38BDF8] focus:outline-none md:col-span-5"
        />
        <Dropdown
          value={quickMuscle}
          onChange={setQuickMuscle}
          options={MUSCLE_OPTIONS}
          aria-label="Primary muscle group"
          className="md:col-span-3"
        />
        <Dropdown
          value={quickEquipment}
          onChange={setQuickEquipment}
          options={EQUIPMENT_OPTIONS}
          aria-label="Equipment type"
          className="md:col-span-2"
        />
        <button
          type="submit"
          className="flex items-center justify-center gap-1 rounded-lg bg-[#38BDF8] px-4 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] transition md:col-span-2 cursor-pointer"
        >
          <Plus className="-ml-1.5 h-4 w-4" /> Add
        </button>
      </form>

      {/* Main Split View: Table + Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Table */}
        <div className="ssr-card rounded-xl p-4 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-50">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#7A7566]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search exercises..."
                className="w-full rounded-lg border border-[#2E382E] bg-[#0E110E] py-2 pl-9 pr-3 text-sm text-[#EDE4CE] placeholder-[#7A7566] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
            <Dropdown
              value={muscleFilter}
              onChange={setMuscleFilter}
              options={muscleFilterOptions}
              aria-label="Filter by muscle group"
              align="right"
              className="min-w-45"
            />
          </div>

          <div className="max-h-145 overflow-y-auto space-y-1">
            {filtered.map((ex) => {
              const active = ex.id === selectedId;
              return (
                <div
                  key={ex.id}
                  onClick={() => setSelectedId(ex.id)}
                  className={`relative flex items-center justify-between gap-3 rounded-lg border px-3 py-3 cursor-pointer transition not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-1.25 ${
                    active
                      ? 'bg-[#0E3A4D]/50 border-[#38BDF8]/40'
                      : 'border-transparent hover:bg-[#222922]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-medium text-[#EDE4CE]">{ex.name}</p>
                      {ex.leverageTier === 'apex' && (
                        <span className="rounded bg-[#3D3118] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#E2C07A]">
                          APEX
                        </span>
                      )}
                      {ex.leverageTier === 'high' && (
                        <span className="rounded bg-[#0E3A4D]/70 px-1.5 py-0.5 font-mono text-[10px] text-[#67E8F9]">
                          HIGH
                        </span>
                      )}
                      {ex.videoUrl && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#0E3A4D] px-1.5 py-0.5 font-mono text-[10px] text-[#67E8F9]">
                          <Film className="h-3 w-3" /> CLIP
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] uppercase text-[#7A7566]">
                      {MUSCLE_GROUP_LABELS[ex.muscleGroup]} · {EQUIPMENT_LABELS[ex.equipment]}
                      {resolveTrackingMode(ex) !== 'weight_reps' && (
                        <span className="text-[#67E8F9]">
                          {' · '}
                          {TRACKING_MODE_META[resolveTrackingMode(ex)].label}
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setPendingDeleteExercise({ id: ex.id, name: ex.name });
                    }}
                    className="rounded p-1.5 text-[#7A7566] hover:bg-[#471515] hover:text-[#EF4444] transition cursor-pointer"
                    title="Delete exercise"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <p className="py-10 text-center font-mono text-xs text-[#7A7566]">
                No matching exercises.
              </p>
            )}
          </div>
        </div>

        {/* Right Inspector */}
        <div className="ssr-card rounded-xl p-5 lg:col-span-5">
          {selectedExercise ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#2E382E] pb-3">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#C5A059]">
                    EXERCISE DETAILS
                  </span>
                  <h2 className="font-[Oswald] text-xl uppercase tracking-wide text-[#EDE4CE]">
                    {selectedExercise.name}
                  </h2>
                </div>
                <button
                  onClick={() => setSelectedId(null)}
                  className="rounded p-1 text-[#7A7566] hover:text-[#EDE4CE] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <MediaFrame
                url={selectedExercise.videoUrl || selectedExercise.thumbnailUrl}
                mediaType={selectedExercise.videoUrl ? 'video' : 'image'}
                label={selectedExercise.name}
                quote={selectedExercise.movieRefQuote ?? undefined}
                aspectClass="aspect-video"
              />

              {/* Video & Thumbnail Uploaders */}
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#38BDF8]/40 bg-[#0E3A4D]/20 p-3 text-center hover:bg-[#0E3A4D]/40 transition cursor-pointer">
                  <Upload className="h-4 w-4 text-[#67E8F9]" />
                  <span className="mt-1 font-mono text-[11px] text-[#67E8F9]">
                    {uploadingField === 'video' ? 'Uploading...' : 'Upload Demo Clip'}
                  </span>
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileUpload(f, 'video');
                    }}
                  />
                </label>

                <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#C5A059]/40 bg-[#3D3118]/20 p-3 text-center hover:bg-[#3D3118]/40 transition cursor-pointer">
                  <Upload className="h-4 w-4 text-[#E2C07A]" />
                  <span className="mt-1 font-mono text-[11px] text-[#E2C07A]">
                    {uploadingField === 'thumb' ? 'Uploading...' : 'Upload Still / Thumb'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileUpload(f, 'thumb');
                    }}
                  />
                </label>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Exercise Name
                  </label>
                  <input
                    type="text"
                    value={selectedExercise.name}
                    onChange={(e) =>
                      void upsertExercise({
                        ...selectedExercise,
                        name: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Lookup Aliases (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={(selectedExercise.aliases ?? []).join(', ')}
                    placeholder="e.g. OHP, Military Press, Strict Press"
                    onChange={(e) => {
                      const parsed = e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      void upsertExercise({
                        ...selectedExercise,
                        aliases: parsed,
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-xs text-[#EDE4CE] placeholder-[#7A7566]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                      Primary Muscle
                    </label>
                    <Dropdown
                      value={selectedExercise.muscleGroup}
                      onChange={(muscleGroup) =>
                        void upsertExercise({
                          ...selectedExercise,
                          muscleGroup,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      options={MUSCLE_OPTIONS}
                      aria-label="Primary muscle"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                      Equipment
                    </label>
                    <Dropdown
                      value={selectedExercise.equipment}
                      onChange={(equipment) =>
                        void upsertExercise({
                          ...selectedExercise,
                          equipment,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      options={EQUIPMENT_OPTIONS}
                      aria-label="Equipment"
                      align="right"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Silhouette Leverage Tier
                  </label>
                  <Dropdown
                    value={(selectedExercise.leverageTier ?? 'standard') as ExerciseLeverageTier}
                    onChange={(leverageTier) =>
                      void upsertExercise({
                        ...selectedExercise,
                        leverageTier,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    options={LEVERAGE_TIER_OPTIONS}
                    aria-label="Silhouette leverage tier"
                    className="mt-1"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Measurement / Tracking Mode
                  </label>
                  <Dropdown
                    value={resolveTrackingMode(selectedExercise)}
                    onChange={(trackingMode) =>
                      void upsertExercise({
                        ...selectedExercise,
                        trackingMode,
                        taxonomySource: 'verified',
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    options={TRACKING_MODE_OPTIONS}
                    aria-label="Measurement / tracking mode"
                    className="mt-1"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Demo Video URL (Direct MP4 / Supabase URL)
                  </label>
                  <input
                    type="url"
                    value={selectedExercise.videoUrl ?? ''}
                    placeholder="https://..."
                    onChange={(e) =>
                      void upsertExercise({
                        ...selectedExercise,
                        videoUrl: e.target.value || null,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-xs text-[#EDE4CE]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Coaching Cues
                  </label>
                  <textarea
                    rows={3}
                    value={selectedExercise.cues}
                    onChange={(e) =>
                      void upsertExercise({
                        ...selectedExercise,
                        cues: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Motivation Note
                  </label>
                  <input
                    type="text"
                    value={selectedExercise.movieRefQuote ?? ''}
                    placeholder="e.g., Heavy pressing strength."
                    onChange={(e) =>
                      void upsertExercise({
                        ...selectedExercise,
                        movieRefQuote: e.target.value || null,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-90 flex-col items-center justify-center text-center">
              <p className="font-[Oswald] text-lg uppercase tracking-wider text-[#C5A059]">
                Select an Exercise
              </p>
              <p className="mt-1 max-w-xs font-mono text-xs text-[#7A7566]">
                Click any exercise on the left to edit cues, attach video demos, or upload a movie
                still.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bulk Import Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="ssr-card w-full max-w-2xl rounded-xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
                Bulk Exercise Import (CSV or JSON)
              </h2>
              <button
                onClick={() => setShowBulkModal(false)}
                className="text-[#7A7566] hover:text-[#EDE4CE] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 font-mono text-xs text-[#B3AA95]">
              Paste one exercise per line as: <code className="text-[#67E8F9]">Name, muscle_group, equipment, coaching cues</code> — or paste a JSON array.
            </p>
            <textarea
              rows={9}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              className="mt-3 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] p-3 font-mono text-xs text-[#EDE4CE] focus:border-[#38BDF8] focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-3">
              <button
                onClick={() => setShowBulkModal(false)}
                className="rounded-lg border border-[#2E382E] px-4 py-2 text-sm text-[#B3AA95] hover:text-[#EDE4CE] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkImport}
                className="rounded-lg bg-[#38BDF8] px-5 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer"
              >
                Import Exercises
              </button>
            </div>
          </div>
        </div>
      )}

      <ModalDialog
        open={pendingDeleteExercise !== null}
        onClose={() => setPendingDeleteExercise(null)}
        onConfirm={() => {
          if (!pendingDeleteExercise) return;
          const id = pendingDeleteExercise.id;
          setPendingDeleteExercise(null);
          void deleteExercise(id);
          if (selectedId === id) setSelectedId(null);
        }}
        title="Delete Exercise"
        tone="danger"
        confirmLabel="Delete Exercise"
        description={
          pendingDeleteExercise ? (
            <>
              Permanently delete{' '}
              <span className="font-semibold text-[#EDE4CE]">"{pendingDeleteExercise.name}"</span>{' '}
              from your exercise database?
            </>
          ) : null
        }
      />

      <ModalDialog
        open={noticeDialog !== null}
        onClose={() => setNoticeDialog(null)}
        title={noticeDialog?.title ?? 'Notice'}
        tone="warning"
        confirmLabel="OK"
        description={noticeDialog?.message}
      />
        </>
      )}
    </div>
  );
}
