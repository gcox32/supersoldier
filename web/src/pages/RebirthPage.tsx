import React, { useState } from 'react';
import { CheckCircle2, Plus, Trash2, Upload } from 'lucide-react';
import { REBIRTH_RANKS, getRankProgress, type BodyMetricLog } from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { uploadMediaFile } from '../lib/supabase';
import { MediaFrame } from '../components/MediaFrame';

export function RebirthPage() {
  const { data, addBodyMetric, deleteBodyMetric } = useStore();
  const rankInfo = getRankProgress(data.sessions);

  const beforeAsset = data.mediaAssets.find((m) => m.slotKey === 'transformation_before');
  const afterAsset = data.mediaAssets.find((m) => m.slotKey === 'transformation_after');

  const [weightLbs, setWeightLbs] = useState('');
  const [chestIn, setChestIn] = useState('');
  const [armsIn, setArmsIn] = useState('');
  const [waistIn, setWaistIn] = useState('');
  const [shouldersIn, setShouldersIn] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handlePhotoUpload(file: File) {
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, 'progress_photos');
      setPhotoUrl(url);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const w = parseFloat(weightLbs);
    if (Number.isNaN(w) || w <= 0) return;

    const entry: BodyMetricLog = {
      id: `bm-${Date.now()}`,
      loggedAt: new Date().toISOString(),
      weightLbs: w,
      chestIn: chestIn ? parseFloat(chestIn) : null,
      armsIn: armsIn ? parseFloat(armsIn) : null,
      waistIn: waistIn ? parseFloat(waistIn) : null,
      shouldersIn: shouldersIn ? parseFloat(shouldersIn) : null,
      photoUrl,
      notes: notes.trim() || null,
    };
    await addBodyMetric(entry);
    setWeightLbs('');
    setChestIn('');
    setArmsIn('');
    setWaistIn('');
    setShouldersIn('');
    setNotes('');
    setPhotoUrl(null);
  }

  // Simple SVG line chart for weight trend
  const weights = data.bodyMetrics.map((m) => m.weightLbs);
  const minW = weights.length ? Math.min(...weights) - 2 : 150;
  const maxW = weights.length ? Math.max(...weights) + 2 : 180;
  const chartPoints = data.bodyMetrics
    .map((m, idx) => {
      const x =
        data.bodyMetrics.length === 1
          ? 200
          : 24 + (idx / (data.bodyMetrics.length - 1)) * 352;
      const y = 115 - ((m.weightLbs - minW) / Math.max(1, maxW - minW)) * 90;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[11px] uppercase tracking-widest text-[#38BDF8]">
          PROJECT: REBIRTH // PHYSICAL TRANSFORMATION DOSSIER
        </span>
        <h1 className="font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE]">
          Subject 01 Transformation Log
        </h1>
      </div>

      {/* Before / After Movie Reference Frames */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="ssr-card rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase text-[#7A7566]">
              PHASE 0 // PRE-SERUM BASELINE
            </span>
            <span className="ssr-stamp rounded px-2 py-0.5 text-[10px]">4-F</span>
          </div>
          <MediaFrame asset={beforeAsset} aspectClass="aspect-[16/10]" />
        </div>
        <div className="ssr-card rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase text-[#67E8F9]">
              PHASE FINAL // SUPER SOLDIER TARGET
            </span>
            <span className="rounded border border-[#38BDF8]/40 bg-[#0E3A4D] px-2 py-0.5 font-mono text-[10px] text-[#67E8F9]">
              VITA-RAY 100%
            </span>
          </div>
          <MediaFrame asset={afterAsset} aspectClass="aspect-[16/10]" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Log Entry Form */}
        <form onSubmit={handleSubmit} className="ssr-card rounded-xl p-5 space-y-4 lg:col-span-5">
          <h2 className="font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
            Log New Biometrics
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block font-mono text-[11px] uppercase text-[#7A7566]">
                Bodyweight (lb) *
              </label>
              <input
                type="number"
                step="0.1"
                required
                value={weightLbs}
                onChange={(e) => setWeightLbs(e.target.value)}
                placeholder="168.5"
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
                placeholder="40.0"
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
                Shoulders (in)
              </label>
              <input
                type="number"
                step="0.1"
                value={shouldersIn}
                onChange={(e) => setShouldersIn(e.target.value)}
                placeholder="47.0"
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
            <Plus className="h-4 w-4" /> Record Biometric Entry
          </button>
        </form>

        {/* Chart & History */}
        <div className="space-y-5 lg:col-span-7">
          <div className="ssr-card rounded-xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-[Oswald] text-lg uppercase tracking-wider text-[#EDE4CE]">
                Bodyweight Trajectory
              </h2>
              <span className="font-mono text-xs text-[#67E8F9]">
                {data.bodyMetrics.length} ENTRIES
              </span>
            </div>
            <div className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-3">
              <svg viewBox="0 0 400 135" className="h-36 w-full">
                <line x1="20" y1="25" x2="380" y2="25" stroke="#212720" strokeDasharray="4" />
                <line x1="20" y1="70" x2="380" y2="70" stroke="#212720" strokeDasharray="4" />
                <line x1="20" y1="115" x2="380" y2="115" stroke="#212720" strokeDasharray="4" />
                {data.bodyMetrics.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2.5"
                    points={chartPoints}
                  />
                )}
                {data.bodyMetrics.map((m, idx) => {
                  const x =
                    data.bodyMetrics.length === 1
                      ? 200
                      : 24 + (idx / (data.bodyMetrics.length - 1)) * 352;
                  const y = 115 - ((m.weightLbs - minW) / Math.max(1, maxW - minW)) * 90;
                  return (
                    <g key={m.id}>
                      <circle cx={x} cy={y} r="4.5" fill="#67E8F9" stroke="#0E110E" strokeWidth="2" />
                      <text
                        x={x}
                        y={y - 9}
                        textAnchor="middle"
                        fill="#EDE4CE"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {m.weightLbs}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-4 max-h-64 overflow-y-auto divide-y divide-[#2E382E]">
              {[...data.bodyMetrics].reverse().map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3">
                    {m.photoUrl && (
                      <img
                        src={m.photoUrl}
                        alt="Progress"
                        className="h-11 w-11 rounded object-cover border border-[#2E382E]"
                      />
                    )}
                    <div>
                      <p className="font-mono text-sm font-semibold text-[#EDE4CE]">
                        {m.weightLbs} lb
                        <span className="ml-2 text-xs font-normal text-[#7A7566]">
                          {new Date(m.loggedAt).toLocaleDateString()}
                        </span>
                      </p>
                      <p className="font-mono text-[11px] text-[#B3AA95]">
                        {[
                          m.chestIn ? `Chest ${m.chestIn}"` : null,
                          m.armsIn ? `Arms ${m.armsIn}"` : null,
                          m.shouldersIn ? `Shoulders ${m.shouldersIn}"` : null,
                          m.waistIn ? `Waist ${m.waistIn}"` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Weight check-in'}
                      </p>
                      {m.notes && <p className="text-xs text-[#7A7566]">{m.notes}</p>}
                    </div>
                  </div>
                  <button
                    onClick={() => void deleteBodyMetric(m.id)}
                    className="rounded p-1.5 text-[#7A7566] hover:text-[#EF4444] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Rank Progression Milestones */}
      <div className="ssr-card rounded-xl p-5">
        <h2 className="mb-4 font-[Oswald] text-xl uppercase tracking-wider text-[#EDE4CE]">
          Project: Rebirth Clearance Ladder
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
                <p className="mt-0.5 text-xs text-[#B3AA95]">{rank.subtitle}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
