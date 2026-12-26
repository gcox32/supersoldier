import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  Dumbbell,
  Flame,
  Info,
  Plus,
  SlidersHorizontal,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BIOMETRIC_KEY_ORDER,
  BIOMETRIC_META,
  REBIRTH_RANKS,
  computeBiometricSummary,
  getDaysSince,
  getRankProgress,
  getReadingHistory,
  toCanonicalValue,
  type BiometricDirective,
  type BiometricKey,
  type BiometricReading,
  type BiometricSex,
  type BiometricTargetPreset,
  type BiometricTargets,
  type BodyMetricLog,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { uploadMediaFile } from '../lib/supabase';
import { MediaFrame } from '../components/MediaFrame';
import { Dropdown, type DropdownOption } from '../components/Dropdown';

function toLocalDateTimeInput(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const METRIC_OPTIONS: DropdownOption<BiometricKey>[] = BIOMETRIC_KEY_ORDER.map((key) => ({
  value: key,
  label: `${BIOMETRIC_META[key].label} (${BIOMETRIC_META[key].unitLabel})`,
  description: BIOMETRIC_META[key].category,
}));

const SEX_OPTIONS: DropdownOption<BiometricSex>[] = [
  { value: 'male', label: 'Male', description: 'Navy BF% formula' },
  { value: 'female', label: 'Female', description: 'Navy BF% formula' },
];

const PRESET_OPTIONS: DropdownOption<BiometricTargetPreset>[] = [
  { value: 'supersoldier', label: 'Super-Soldier (φ 1.618)', description: 'Classic V-taper' },
  { value: 'athletic', label: 'Athletic Lean', description: 'Balanced frame' },
  { value: 'custom', label: 'Custom Targets', description: 'Manual overrides' },
];

export function RebirthPage() {
  const {
    data,
    addBodyMetric,
    addBiometricReadings,
    deleteBiometricReading,
    upsertBiometricTargets,
  } = useStore();

  const rankInfo = getRankProgress(data.sessions);
  const summary = useMemo(
    () =>
      computeBiometricSummary(
        data.biometricReadings,
        data.biometricTargets,
        data.sessions,
        data.exercises
      ),
    [data.biometricReadings, data.biometricTargets, data.sessions, data.exercises]
  );

  const beforeAsset = data.mediaAssets.find((m) => m.slotKey === 'transformation_before');
  const afterAsset = data.mediaAssets.find((m) => m.slotKey === 'transformation_after');

  // Logger mode: single timestamped reading vs. multi-measure check-in
  const [logMode, setLogMode] = useState<'quick' | 'checkin'>('quick');
  const [quickMetric, setQuickMetric] = useState<BiometricKey>('weight');
  const [quickValue, setQuickValue] = useState('');
  const [quickTimestamp, setQuickTimestamp] = useState(() => toLocalDateTimeInput());
  const [quickNotes, setQuickNotes] = useState('');

  // Multi-measure check-in state
  const [checkinTimestamp, setCheckinTimestamp] = useState(() => toLocalDateTimeInput());
  const [weightLbs, setWeightLbs] = useState('');
  const [waistIn, setWaistIn] = useState('');
  const [shouldersIn, setShouldersIn] = useState('');
  const [chestIn, setChestIn] = useState('');
  const [armsIn, setArmsIn] = useState('');
  const [thighsIn, setThighsIn] = useState('');
  const [neckIn, setNeckIn] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Trajectory chart metric selection
  const [chartMetric, setChartMetric] = useState<BiometricKey>('weight');
  const [showTargetEditor, setShowTargetEditor] = useState(false);

  // Target editor local draft
  const [targetDraft, setTargetDraft] = useState<BiometricTargets>(data.biometricTargets);

  async function handlePhotoUpload(file: File) {
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, 'progress_photos');
      setPhotoUrl(url);
    } finally {
      setUploading(false);
    }
  }

  async function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = parseFloat(quickValue);
    if (Number.isNaN(num) || num <= 0) return;

    const meta = BIOMETRIC_META[quickMetric];
    const measuredAt = quickTimestamp ? new Date(quickTimestamp).toISOString() : new Date().toISOString();
    const reading: BiometricReading = {
      id: `br-${quickMetric}-${Date.now()}`,
      metricKey: quickMetric,
      value: num,
      unit: meta.defaultUnit,
      measuredAt,
      notes: quickNotes.trim() || null,
      createdAt: new Date().toISOString(),
    };
    await addBiometricReadings([reading]);
    setQuickValue('');
    setQuickNotes('');
    setQuickTimestamp(toLocalDateTimeInput());
    setChartMetric(quickMetric);
  }

  async function handleCheckinSubmit(e: React.FormEvent) {
    e.preventDefault();
    const measuredAt = checkinTimestamp
      ? new Date(checkinTimestamp).toISOString()
      : new Date().toISOString();
    const checkinId = `bm-${Date.now()}`;
    const noteText = notes.trim() || null;

    const w = weightLbs ? parseFloat(weightLbs) : NaN;
    if (!Number.isNaN(w) && w > 0) {
      const entry: BodyMetricLog = {
        id: checkinId,
        loggedAt: measuredAt,
        weightLbs: w,
        chestIn: chestIn ? parseFloat(chestIn) : null,
        armsIn: armsIn ? parseFloat(armsIn) : null,
        waistIn: waistIn ? parseFloat(waistIn) : null,
        shouldersIn: shouldersIn ? parseFloat(shouldersIn) : null,
        thighsIn: thighsIn ? parseFloat(thighsIn) : null,
        photoUrl,
        notes: noteText,
      };
      await addBodyMetric(entry);

      // Add extra fields not in legacy BodyMetricLog (e.g. neck)
      const extras: BiometricReading[] = [];
      if (neckIn && !Number.isNaN(parseFloat(neckIn))) {
        extras.push({
          id: `${checkinId}-neck`,
          metricKey: 'neck',
          value: parseFloat(neckIn),
          unit: 'in',
          measuredAt,
          checkinId,
          notes: noteText,
        });
      }
      if (extras.length > 0) {
        await addBiometricReadings(extras);
      }
    } else {
      // Tape-only check-in (no weight required!)
      const pairs: Array<[BiometricKey, string]> = [
        ['waist', waistIn],
        ['shoulders', shouldersIn],
        ['chest', chestIn],
        ['arms', armsIn],
        ['thighs', thighsIn],
        ['neck', neckIn],
      ];
      const readings: BiometricReading[] = [];
      for (const [key, raw] of pairs) {
        const val = parseFloat(raw);
        if (!Number.isNaN(val) && val > 0) {
          readings.push({
            id: `${checkinId}-${key}`,
            metricKey: key,
            value: val,
            unit: BIOMETRIC_META[key].defaultUnit,
            measuredAt,
            checkinId,
            notes: noteText,
          });
        }
      }
      if (readings.length === 0) return;
      await addBiometricReadings(readings);
    }

    setWeightLbs('');
    setWaistIn('');
    setShouldersIn('');
    setChestIn('');
    setArmsIn('');
    setThighsIn('');
    setNeckIn('');
    setNotes('');
    setPhotoUrl(null);
    setCheckinTimestamp(toLocalDateTimeInput());
  }

  async function handleSaveTargets(e: React.FormEvent) {
    e.preventDefault();
    await upsertBiometricTargets(targetDraft);
    setShowTargetEditor(false);
  }

  // Chart calculations for selected metric
  const chartHistory = useMemo(
    () => getReadingHistory(data.biometricReadings, chartMetric),
    [data.biometricReadings, chartMetric]
  );
  const chartMeta = BIOMETRIC_META[chartMetric];
  const chartValues = chartHistory.map((r) => toCanonicalValue(r));

  const targetForChartMetric = useMemo((): number | null => {
    const t = data.biometricTargets;
    switch (chartMetric) {
      case 'weight':
        return t.targetWeightLbs ?? null;
      case 'waist':
        return t.targetWaistIn ?? null;
      case 'shoulders':
        return t.targetShouldersIn ?? null;
      case 'chest':
        return t.targetChestIn ?? null;
      case 'arms':
        return t.targetArmsIn ?? null;
      case 'thighs':
        return t.targetThighsIn ?? null;
      case 'body_fat_pct':
        return t.targetBodyFatPct ?? null;
      default:
        return null;
    }
  }, [chartMetric, data.biometricTargets]);

  const allYValues = [
    ...chartValues,
    ...(targetForChartMetric != null ? [targetForChartMetric] : []),
  ];
  const minVal = allYValues.length ? Math.min(...allYValues) - 1 : 0;
  const maxVal = allYValues.length ? Math.max(...allYValues) + 1 : 100;
  const rangeY = Math.max(0.5, maxVal - minVal);

  const chartPoints = chartHistory
    .map((r, idx) => {
      const x =
        chartHistory.length === 1
          ? 200
          : 28 + (idx / (chartHistory.length - 1)) * 344;
      const y = 115 - ((toCanonicalValue(r) - minVal) / rangeY) * 90;
      return `${x},${y}`;
    })
    .join(' ');

  const targetLineY =
    targetForChartMetric != null
      ? 115 - ((targetForChartMetric - minVal) / rangeY) * 90
      : null;

  const vTaperRatio = summary.ratios.find((r) => r.id === 'v_taper');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#38BDF8]">
            PROJECT: REBIRTH // BIOMETRICS & DIAGNOSTICS
          </span>
          <h1 className="font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE]">
            Biometrics & Transformation
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setTargetDraft(data.biometricTargets);
            setShowTargetEditor((v) => !v);
          }}
          className="flex items-center gap-2 rounded-lg border border-[#C5A059]/40 bg-[#3D3118]/30 px-3.5 py-2 font-mono text-xs uppercase tracking-wider text-[#E2C07A] hover:bg-[#3D3118]/50 transition cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {showTargetEditor ? 'Close Targets' : 'Configure Targets'}
        </button>
      </div>

      {/* Collapsible Target Configuration */}
      {showTargetEditor && (
        <form onSubmit={handleSaveTargets} className="ssr-card rounded-xl p-5 space-y-4 border-[#C5A059]/40">
          <div className="flex items-center justify-between">
            <h2 className="font-[Oswald] text-lg uppercase tracking-wider text-[#E2C07A]">
              Target Profile & Proportion Model
            </h2>
            <span className="font-mono text-[11px] text-[#7A7566]">
              Blank inch targets auto-scale from waist & Golden Ratio φ
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase text-[#7A7566]">
                Target Model
              </label>
              <Dropdown
                value={targetDraft.modelPreset}
                onChange={(val) =>
                  setTargetDraft((prev) => ({
                    ...prev,
                    modelPreset: val,
                    targetVTaperRatio: val === 'supersoldier' ? 1.618 : val === 'athletic' ? 1.55 : prev.targetVTaperRatio,
                  }))
                }
                options={PRESET_OPTIONS}
                aria-label="Target proportion model"
                className="w-full"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase text-[#7A7566]">
                Biological Sex
              </label>
              <Dropdown
                value={targetDraft.sex}
                onChange={(val) => setTargetDraft((prev) => ({ ...prev, sex: val }))}
                options={SEX_OPTIONS}
                aria-label="Biological sex"
                className="w-full"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                V-Taper Target (φ)
              </label>
              <input
                type="number"
                step="0.001"
                value={targetDraft.targetVTaperRatio}
                onChange={(e) =>
                  setTargetDraft((prev) => ({
                    ...prev,
                    targetVTaperRatio: parseFloat(e.target.value) || 1.618,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                Max Waist/Height
              </label>
              <input
                type="number"
                step="0.01"
                value={targetDraft.maxWhtr}
                onChange={(e) =>
                  setTargetDraft((prev) => ({
                    ...prev,
                    maxWhtr: parseFloat(e.target.value) || 0.47,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                Target Weight (lb)
              </label>
              <input
                type="number"
                step="0.5"
                placeholder="Auto"
                value={targetDraft.targetWeightLbs ?? ''}
                onChange={(e) =>
                  setTargetDraft((prev) => ({
                    ...prev,
                    targetWeightLbs: e.target.value ? parseFloat(e.target.value) : null,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                Target Waist (in)
              </label>
              <input
                type="number"
                step="0.1"
                placeholder="Auto from WHtR"
                value={targetDraft.targetWaistIn ?? ''}
                onChange={(e) =>
                  setTargetDraft((prev) => ({
                    ...prev,
                    targetWaistIn: e.target.value ? parseFloat(e.target.value) : null,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                Target Shoulders (in)
              </label>
              <input
                type="number"
                step="0.1"
                placeholder="Auto (Waist × φ)"
                value={targetDraft.targetShouldersIn ?? ''}
                onChange={(e) =>
                  setTargetDraft((prev) => ({
                    ...prev,
                    targetShouldersIn: e.target.value ? parseFloat(e.target.value) : null,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                Target Chest (in)
              </label>
              <input
                type="number"
                step="0.1"
                placeholder="Auto (Waist × 1.38)"
                value={targetDraft.targetChestIn ?? ''}
                onChange={(e) =>
                  setTargetDraft((prev) => ({
                    ...prev,
                    targetChestIn: e.target.value ? parseFloat(e.target.value) : null,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowTargetEditor(false)}
              className="rounded-lg border border-[#2E382E] px-4 py-2 font-mono text-xs text-[#B3AA95] hover:text-[#EDE4CE] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#38BDF8] px-4 py-2 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer"
            >
              Save Targets
            </button>
          </div>
        </form>
      )}

      {/* Top Derived Body Composition KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="ssr-card rounded-xl p-4">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
            7-Day Median Weight
          </span>
          <p className="mt-1 font-[Oswald] text-2xl font-bold text-[#EDE4CE]">
            {summary.rollingWeightLbs != null ? `${summary.rollingWeightLbs} lb` : '—'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#67E8F9]">
            {summary.weightVelocity
              ? `${summary.weightVelocity.ratePerWeek >= 0 ? '+' : ''}${summary.weightVelocity.ratePerWeek} lb/wk`
              : 'Log 2+ weigh-ins for trend'}
          </p>
        </div>

        <div className="ssr-card rounded-xl p-4">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
            Est. Body Fat {summary.bodyFatSource === 'navy' ? '(Navy)' : summary.bodyFatSource === 'direct' ? '(Direct)' : ''}
          </span>
          <p className="mt-1 font-[Oswald] text-2xl font-bold text-[#EDE4CE]">
            {summary.estimatedBodyFatPct != null ? `${summary.estimatedBodyFatPct}%` : '—'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#B3AA95]">
            {summary.leanBodyMassLbs != null
              ? `LBM: ${summary.leanBodyMassLbs} lb${summary.ffmi ? ` · FFMI ${summary.ffmi}` : ''}`
              : 'Log height, waist & neck'}
          </p>
        </div>

        <div className="ssr-card rounded-xl p-4">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
            V-Taper (Shoulders / Waist)
          </span>
          <p className="mt-1 font-[Oswald] text-2xl font-bold text-[#EDE4CE]">
            {vTaperRatio?.actual != null ? vTaperRatio.actual.toFixed(2) : '—'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#C5A059]">
            Target φ: {vTaperRatio?.targetMin.toFixed(2)} – {vTaperRatio?.targetMax.toFixed(2)}
          </p>
        </div>

        <div className="ssr-card rounded-xl p-4">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
            Waist Trajectory
          </span>
          <p className="mt-1 font-[Oswald] text-2xl font-bold text-[#EDE4CE]">
            {summary.latestByKey.waist
              ? `${toCanonicalValue(summary.latestByKey.waist).toFixed(1)}"`
              : '—'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#B3AA95]">
            {summary.waistVelocity
              ? `${summary.waistVelocity.ratePerMonth >= 0 ? '+' : ''}${summary.waistVelocity.ratePerMonth}"/mo`
              : summary.latestByKey.waist
                ? `${getDaysSince(summary.latestByKey.waist.measuredAt)}d ago`
                : 'No waist reading yet'}
          </p>
        </div>
      </div>

      {/* Diagnostic Directives ("Mission Priorities") */}
      <div className="ssr-card rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
            <Compass className="h-5 w-5 text-[#38BDF8]" /> Mission Priorities (What To Do Next)
          </h2>
          <span className="font-mono text-[11px] uppercase text-[#7A7566]">
            {summary.directives.length} ACTIVE DIRECTIVE{summary.directives.length === 1 ? '' : 'S'}
          </span>
        </div>

        {summary.directives.length === 0 ? (
          <p className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-4 font-mono text-xs text-[#4ADE80]">
            All tracked biometrics are fresh and within target ranges. Keep pushing progressive overload.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {summary.directives.map((dir) => (
              <DirectiveCard
                key={dir.id}
                directive={dir}
                onSelectMetric={(k) => {
                  setLogMode('quick');
                  setQuickMetric(k);
                  setChartMetric(k);
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Main Biometric Logging + Per-Metric Trajectory */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Logger */}
        <div className="ssr-card rounded-xl p-5 space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
              Log Biometric
            </h2>
            <div className="flex rounded-lg border border-[#2E382E] bg-[#0E110E] p-0.5">
              <button
                type="button"
                onClick={() => setLogMode('quick')}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] uppercase transition cursor-pointer ${
                  logMode === 'quick'
                    ? 'bg-[#0E3A4D] text-[#67E8F9]'
                    : 'text-[#7A7566] hover:text-[#EDE4CE]'
                }`}
              >
                Quick Measure
              </button>
              <button
                type="button"
                onClick={() => setLogMode('checkin')}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] uppercase transition cursor-pointer ${
                  logMode === 'checkin'
                    ? 'bg-[#0E3A4D] text-[#67E8F9]'
                    : 'text-[#7A7566] hover:text-[#EDE4CE]'
                }`}
              >
                Full Check-In
              </button>
            </div>
          </div>

          {logMode === 'quick' ? (
            <form onSubmit={handleQuickSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase text-[#7A7566]">
                  Metric
                </label>
                <Dropdown
                  value={quickMetric}
                  onChange={setQuickMetric}
                  options={METRIC_OPTIONS}
                  aria-label="Biometric metric"
                  className="w-full"
                />
                <p className="mt-1.5 font-mono text-[11px] text-[#7A7566]">
                  Protocol: {BIOMETRIC_META[quickMetric].protocolHint}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Value ({BIOMETRIC_META[quickMetric].unitLabel}) *
                  </label>
                  <input
                    type="number"
                    step={BIOMETRIC_META[quickMetric].step}
                    required
                    value={quickValue}
                    onChange={(e) => setQuickValue(e.target.value)}
                    placeholder={BIOMETRIC_META[quickMetric].placeholder}
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Measured At
                  </label>
                  <input
                    type="datetime-local"
                    value={quickTimestamp}
                    onChange={(e) => setQuickTimestamp(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-2 font-mono text-xs text-[#EDE4CE]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={quickNotes}
                  onChange={(e) => setQuickNotes(e.target.value)}
                  placeholder="Morning fasted, post-deload, etc."
                  className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#38BDF8] py-2.5 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Record {BIOMETRIC_META[quickMetric].shortLabel} Reading
              </button>
            </form>
          ) : (
            <form onSubmit={handleCheckinSubmit} className="space-y-3.5">
              <div>
                <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                  Check-In Timestamp
                </label>
                <input
                  type="datetime-local"
                  value={checkinTimestamp}
                  onChange={(e) => setCheckinTimestamp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-xs text-[#EDE4CE]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Weight (lb)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={weightLbs}
                    onChange={(e) => setWeightLbs(e.target.value)}
                    placeholder="168.5"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Waist (in)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={waistIn}
                    onChange={(e) => setWaistIn(e.target.value)}
                    placeholder="31.5"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Shoulders (in)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={shouldersIn}
                    onChange={(e) => setShouldersIn(e.target.value)}
                    placeholder="48.0"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Chest (in)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={chestIn}
                    onChange={(e) => setChestIn(e.target.value)}
                    placeholder="41.0"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Arms (in)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={armsIn}
                    onChange={(e) => setArmsIn(e.target.value)}
                    placeholder="15.0"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Thighs (in)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={thighsIn}
                    onChange={(e) => setThighsIn(e.target.value)}
                    placeholder="23.0"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                    Neck (in — for Navy BF%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={neckIn}
                    onChange={(e) => setNeckIn(e.target.value)}
                    placeholder="15.5"
                    className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-sm text-[#EDE4CE]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                  Field Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Energy, pump, visual changes..."
                  className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE]"
                />
              </div>

              <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#C5A059]/40 bg-[#3D3118]/20 py-2.5 font-mono text-xs text-[#E2C07A] hover:bg-[#3D3118]/40 cursor-pointer">
                <Upload className="h-4 w-4" />
                {uploading
                  ? 'Uploading Photo...'
                  : photoUrl
                    ? 'Progress Photo Attached ✓'
                    : 'Attach Progress Photo (Optional)'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handlePhotoUpload(f);
                  }}
                />
              </label>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#38BDF8] py-2.5 font-[Oswald] text-sm font-semibold uppercase tracking-wider text-[#0E110E] hover:bg-[#67E8F9] cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Record Full Check-In
              </button>
            </form>
          )}
        </div>

        {/* Right: Per-Metric Trajectory & Timestamped Log */}
        <div className="ssr-card rounded-xl p-5 lg:col-span-7 flex flex-col justify-between space-y-4">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-[Oswald] text-lg uppercase tracking-wider text-[#EDE4CE]">
                  {chartMeta.label} Trajectory
                </h2>
                <span className="font-mono text-[11px] text-[#7A7566]">
                  {chartHistory.length} TIMESTAMPED READING{chartHistory.length === 1 ? '' : 'S'}
                  {targetForChartMetric != null
                    ? ` · TARGET ${targetForChartMetric} ${chartMeta.unitLabel}`
                    : ''}
                </span>
              </div>
              <div className="w-56">
                <Dropdown
                  value={chartMetric}
                  onChange={setChartMetric}
                  options={METRIC_OPTIONS}
                  aria-label="Chart metric"
                  className="w-full"
                />
              </div>
            </div>

            <div className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-3">
              {chartHistory.length === 0 ? (
                <div className="flex h-36 items-center justify-center font-mono text-xs text-[#7A7566]">
                  No {chartMeta.label.toLowerCase()} readings logged yet.
                </div>
              ) : (
                <svg viewBox="0 0 400 135" className="h-36 w-full">
                  <line x1="20" y1="25" x2="380" y2="25" stroke="#212720" strokeDasharray="4" />
                  <line x1="20" y1="70" x2="380" y2="70" stroke="#212720" strokeDasharray="4" />
                  <line x1="20" y1="115" x2="380" y2="115" stroke="#212720" strokeDasharray="4" />
                  {targetLineY != null && (
                    <>
                      <line
                        x1="20"
                        y1={targetLineY}
                        x2="380"
                        y2={targetLineY}
                        stroke="#C5A059"
                        strokeWidth="1.2"
                        strokeDasharray="5 4"
                      />
                      <text
                        x="376"
                        y={targetLineY - 4}
                        textAnchor="end"
                        fill="#C5A059"
                        fontSize="8.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        TARGET {targetForChartMetric}
                      </text>
                    </>
                  )}
                  {chartHistory.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="2.5"
                      points={chartPoints}
                    />
                  )}
                  {chartHistory.map((r, idx) => {
                    const x =
                      chartHistory.length === 1
                        ? 200
                        : 28 + (idx / (chartHistory.length - 1)) * 344;
                    const v = toCanonicalValue(r);
                    const y = 115 - ((v - minVal) / rangeY) * 90;
                    return (
                      <g key={r.id}>
                        <circle cx={x} cy={y} r="4.5" fill="#67E8F9" stroke="#0E110E" strokeWidth="2" />
                        <text
                          x={x}
                          y={y - 9}
                          textAnchor="middle"
                          fill="#EDE4CE"
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {v.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>
          </div>

          {/* Timestamped Reading History for Selected Metric */}
          <div className="max-h-60 overflow-y-auto space-y-1">
            {[...chartHistory].reverse().map((r) => (
              <div
                key={r.id}
                className="relative flex items-center justify-between gap-3 rounded-lg border border-transparent bg-[#121612] px-3 py-2 hover:border-[#2E382E] hover:bg-[#1C221C] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.25rem+1px)]"
              >
                <div>
                  <p className="font-mono text-sm font-semibold text-[#EDE4CE]">
                    {r.value} {r.unit}
                    <span className="ml-2 text-[11px] font-normal text-[#7A7566]">
                      {new Date(r.measuredAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </p>
                  {r.notes && <p className="text-xs text-[#7A7566]">{r.notes}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => void deleteBiometricReading(r.id)}
                  title="Delete reading"
                  className="rounded p-1.5 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Proportion & Ratio Matrix */}
      <div className="ssr-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
            <Target className="h-5 w-5 text-[#C5A059]" /> Proportion & Symmetry Matrix
          </h2>
          <span className="font-mono text-[11px] text-[#7A7566]">
            GOLDEN RATIO φ = 1.618 (BAND 1.60 – 1.64)
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {summary.ratios.map((ratio) => {
            const pct =
              ratio.actual != null
                ? Math.max(8, Math.min(100, Math.round((ratio.actual / ratio.targetCenter) * 100)))
                : 0;
            const statusColor =
              ratio.status === 'optimal'
                ? 'text-[#4ADE80] border-[#4ADE80]/40 bg-[#4ADE80]/10'
                : ratio.status === 'missing'
                  ? 'text-[#7A7566] border-[#2E382E] bg-[#0E110E]'
                  : ratio.id === 'whtr' && ratio.status === 'above'
                    ? 'text-[#EF4444] border-[#C83232]/40 bg-[#471515]/40'
                    : 'text-[#E2C07A] border-[#C5A059]/40 bg-[#3D3118]/30';

            return (
              <div
                key={ratio.id}
                className="rounded-lg border border-[#2E382E] bg-[#111511] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-[Oswald] text-base uppercase tracking-wide text-[#EDE4CE]">
                      {ratio.label}
                    </p>
                    <p className="font-mono text-[10px] text-[#7A7566]">{ratio.formulaLabel}</p>
                  </div>
                  <span className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${statusColor}`}>
                    {ratio.status}
                  </span>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-bold text-[#EDE4CE]">
                    {ratio.actual != null ? ratio.actual.toFixed(2) : '—'}
                  </span>
                  <span className="font-mono text-[11px] text-[#B3AA95]">
                    Target {ratio.targetMin.toFixed(2)} – {ratio.targetMax.toFixed(2)}
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-[#1C241C]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      ratio.status === 'optimal'
                        ? 'bg-[#4ADE80]'
                        : ratio.id === 'whtr' && ratio.status === 'above'
                          ? 'bg-[#EF4444]'
                          : 'bg-[#38BDF8]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {ratio.isStale && ratio.status !== 'missing' && (
                  <p className="flex items-center gap-1 font-mono text-[10px] text-[#C5A059]">
                    <Clock className="h-3 w-3" /> Underlying tape measure is stale
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Before / After Reference Frames */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="ssr-card rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase text-[#7A7566]">BASELINE</span>
          </div>
          <MediaFrame asset={beforeAsset} aspectClass="aspect-[16/10]" />
        </div>
        <div className="ssr-card rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase text-[#67E8F9]">GOAL PHYSIQUE</span>
          </div>
          <MediaFrame asset={afterAsset} aspectClass="aspect-[16/10]" />
        </div>
      </div>

      {/* Rank Progression Milestones */}
      <div className="ssr-card rounded-xl p-5">
        <h2 className="mb-4 font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
          Progression Tiers
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {REBIRTH_RANKS.map((rank) => {
            const unlocked = rankInfo.score >= rank.minScore;
            return (
              <div
                key={rank.id}
                className={`rounded-lg border p-4 ${
                  unlocked
                    ? 'border-[#C5A059]/60 bg-[#3D3118]/25'
                    : 'border-[#2E382E] bg-[#111511] opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-[#C5A059]">
                    {rank.code}
                  </span>
                  {unlocked ? (
                    <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
                  ) : (
                    <span className="font-mono text-[10px] text-[#7A7566]">
                      {rank.minScore} PTS
                    </span>
                  )}
                </div>
                <p className="mt-1 font-[Oswald] text-base uppercase tracking-wide text-[#EDE4CE]">
                  {rank.title}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DirectiveCard({
  directive,
  onSelectMetric,
}: {
  directive: BiometricDirective;
  onSelectMetric: (key: BiometricKey) => void;
}) {
  const styles =
    directive.priority === 'high'
      ? 'border-[#C83232]/50 bg-[#471515]/25'
      : directive.priority === 'medium'
        ? 'border-[#C5A059]/50 bg-[#3D3118]/25'
        : directive.priority === 'positive'
          ? 'border-[#4ADE80]/40 bg-[#4ADE80]/10'
          : 'border-[#38BDF8]/40 bg-[#0E3A4D]/25';

  const badgeStyles =
    directive.priority === 'high'
      ? 'bg-[#471515] text-[#EF4444]'
      : directive.priority === 'medium'
        ? 'bg-[#3D3118] text-[#E2C07A]'
        : directive.priority === 'positive'
          ? 'bg-[#143320] text-[#4ADE80]'
          : 'bg-[#0E3A4D] text-[#67E8F9]';

  const Icon =
    directive.domain === 'nutrition'
      ? Flame
      : directive.domain === 'training'
        ? Dumbbell
        : directive.priority === 'high'
          ? AlertTriangle
          : Info;

  return (
    <div className={`rounded-xl border p-4 space-y-2 ${styles}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-[#EDE4CE]" />
          <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${badgeStyles}`}>
            {directive.domain}
          </span>
        </div>
        {directive.confidence !== 'high' && (
          <span className="font-mono text-[10px] uppercase text-[#C5A059]">
            {directive.confidence === 'low' ? 'STALE DATA' : 'PARTIAL FRESHNESS'}
          </span>
        )}
      </div>

      <h3 className="font-[Oswald] text-lg uppercase tracking-wide text-[#EDE4CE]">
        {directive.title}
      </h3>
      <p className="text-sm text-[#EDE4CE]/90">{directive.action}</p>
      <p className="font-mono text-[11px] text-[#B3AA95]">{directive.rationale}</p>

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {directive.targetMuscleGroups?.map((mg) => (
          <span
            key={mg}
            className="rounded border border-[#2E382E] bg-[#0E110E] px-2 py-0.5 font-mono text-[10px] uppercase text-[#67E8F9]"
          >
            {mg}
          </span>
        ))}
        {directive.domain === 'measurement' && directive.metricKeysUsed[0] && (
          <button
            type="button"
            onClick={() => onSelectMetric(directive.metricKeysUsed[0])}
            className="rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/60 px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#67E8F9] hover:bg-[#0E3A4D] cursor-pointer"
          >
            Log {BIOMETRIC_META[directive.metricKeysUsed[0]].shortLabel} →
          </button>
        )}
      </div>
    </div>
  );
}
