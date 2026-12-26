import React from 'react';
import {
  Activity,
  Award,
  Compass,
  Dumbbell,
  Film,
  Flame,
  Scale,
  Utensils,
  Zap,
} from 'lucide-react';
import {
  calculateNutritionTargets,
  computeBiometricSummary,
  computePersonalRecords,
  getRankProgress,
  isDateTrainingDay,
  sumDailyMacros,
  toLocalDateKey,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { MediaFrame } from '../components/MediaFrame';

export function DashboardPage({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { data } = useStore();

  const rankInfo = getRankProgress(data.sessions);
  const exerciseNames = Object.fromEntries(data.exercises.map((e) => [e.id, e.name]));
  const prs = computePersonalRecords(data.sessions, exerciseNames);
  const biometricSummary = computeBiometricSummary(
    data.biometricReadings,
    data.biometricTargets,
    data.sessions,
    data.exercises
  );
  const todayKey = toLocalDateKey();
  const todayNutritionTargets = calculateNutritionTargets({
    profile: data.nutritionProfile,
    biometricSummary,
    sex: data.biometricTargets.sex,
    isTrainingDay: isDateTrainingDay(todayKey, data.scheduledWorkouts, data.sessions),
  });
  const todayMacros = sumDailyMacros(data.foodLog, todayKey);
  const heroAsset = data.mediaAssets.find((m) => m.slotKey === 'hero_banner');
  const prClipAsset = data.mediaAssets.find((m) => m.slotKey === 'pr_celebration');
  const latestWeight = data.bodyMetrics[data.bodyMetrics.length - 1];
  const firstWeight = data.bodyMetrics[0];
  const weightDelta =
    latestWeight && firstWeight
      ? (latestWeight.weightLbs - firstWeight.weightLbs).toFixed(1)
      : null;

  const filledClips = data.mediaAssets.filter((m) => Boolean(m.url)).length;

  return (
    <div className="space-y-6">
      {/* Hero Banner with Movie Still / Clip */}
      <div className="ssr-card overflow-hidden rounded-xl p-5">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded bg-[#0E3A4D] px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#67E8F9] border border-[#38BDF8]/30">
                  {rankInfo.currentRank.code}
                </span>
              </div>
              <h1 className="mt-3 font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE] sm:text-4xl">
                {rankInfo.currentRank.title}
              </h1>
            </div>

            {/* Vita-Ray Saturation Progress Bar */}
            <div className="mt-6 rounded-lg border border-[#2E382E] bg-[#111511] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-mono uppercase tracking-wider text-[#67E8F9]">
                  <Zap className="h-3.5 w-3.5" /> Progression
                </span>
                <span className="font-mono text-[#EDE4CE]">
                  {rankInfo.score} PTS
                  {rankInfo.nextRank ? ` / ${rankInfo.nextRank.minScore} PTS` : ' // MAX'}
                </span>
              </div>
              <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-[#1C241C] p-0.5">
                <div
                  className="vita-glow h-full rounded-full bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#67E8F9] transition-all duration-500"
                  style={{ width: `${Math.max(6, rankInfo.progressPct)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[#7A7566]">
                <span>{rankInfo.progressPct}% TO NEXT TIER</span>
                {rankInfo.nextRank && (
                  <span>
                    NEXT: <strong className="text-[#C5A059]">{rankInfo.nextRank.title}</strong> (
                    {rankInfo.pointsToNext} pts)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-2">
            <MediaFrame asset={heroAsset} aspectClass="aspect-video" />
            <div className="flex items-center justify-between text-xs text-[#7A7566]">
              <span className="font-mono">
                MEDIA VAULT: {filledClips}/{data.mediaAssets.length} SLOTS LOADED
              </span>
              <button
                onClick={() => onNavigate('media')}
                className="font-mono text-[#38BDF8] hover:text-[#67E8F9] underline underline-offset-4 cursor-pointer"
              >
                Manage Clips →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Dumbbell className="h-5 w-5 text-[#C5A059]" />}
          label="Exercises"
          value={String(data.exercises.length)}
          sub={`${data.exercises.filter((e) => Boolean(e.videoUrl)).length} with video demos`}
          onClick={() => onNavigate('exercises')}
        />
        <StatCard
          icon={<Activity className="h-5 w-5 text-[#38BDF8]" />}
          label="Workouts Completed"
          value={String(data.sessions.length)}
          sub={`${data.templates.length} active templates`}
          onClick={() => onNavigate('templates')}
        />
        <StatCard
          icon={<Award className="h-5 w-5 text-[#EF4444]" />}
          label="Tracked PRs"
          value={String(prs.length)}
          sub={prs[0] ? `Top e1RM: ${prs[0].estimated1RM} lb (${prs[0].exerciseName})` : 'Log sets to track'}
          onClick={() => onNavigate('history')}
        />
        <StatCard
          icon={<Scale className="h-5 w-5 text-[#4ADE80]" />}
          label="7-Day Median Weight"
          value={
            biometricSummary.rollingWeightLbs != null
              ? `${biometricSummary.rollingWeightLbs} lb`
              : latestWeight
                ? `${latestWeight.weightLbs} lb`
                : '—'
          }
          sub={
            biometricSummary.estimatedBodyFatPct != null
              ? `Est. BF ${biometricSummary.estimatedBodyFatPct}%${weightDelta ? ` · ${Number(weightDelta) >= 0 ? '+' : ''}${weightDelta} lb` : ''}`
              : weightDelta
                ? `${Number(weightDelta) >= 0 ? '+' : ''}${weightDelta} lb since Day 1`
                : 'Log baseline in Project: Rebirth'
          }
          onClick={() => onNavigate('rebirth')}
        />
      </div>

      {/* Daily Fueling Summary */}
      <div className="ssr-card rounded-xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-[Oswald] text-lg uppercase tracking-wider text-[#EDE4CE]">
            <Utensils className="h-5 w-5 text-[#C5A059]" /> Today&apos;s Fueling
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('nutrition')}
            className="font-mono text-xs text-[#38BDF8] hover:text-[#67E8F9] underline underline-offset-4 cursor-pointer"
          >
            Log Food →
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono text-xs">
          <div className="rounded-lg border border-[#2E382E] bg-[#111511] p-3">
            <span className="text-[10px] uppercase text-[#7A7566]">Calories</span>
            <p className="mt-1 text-base font-bold text-[#EDE4CE]">
              {todayMacros.kcal}{' '}
              <span className="text-[11px] font-normal text-[#7A7566]">
                / {todayNutritionTargets.targetKcal}
              </span>
            </p>
          </div>
          <div className="rounded-lg border border-[#2E382E] bg-[#111511] p-3">
            <span className="text-[10px] uppercase text-[#38BDF8]">Protein</span>
            <p className="mt-1 text-base font-bold text-[#EDE4CE]">
              {todayMacros.proteinG}g{' '}
              <span className="text-[11px] font-normal text-[#7A7566]">
                / {todayNutritionTargets.targetProteinG}g
              </span>
            </p>
          </div>
          <div className="rounded-lg border border-[#2E382E] bg-[#111511] p-3">
            <span className="text-[10px] uppercase text-[#E2C07A]">Carbs</span>
            <p className="mt-1 text-base font-bold text-[#EDE4CE]">
              {todayMacros.carbsG}g{' '}
              <span className="text-[11px] font-normal text-[#7A7566]">
                / {todayNutritionTargets.targetCarbsG}g
              </span>
            </p>
          </div>
          <div className="rounded-lg border border-[#2E382E] bg-[#111511] p-3">
            <span className="text-[10px] uppercase text-[#4ADE80]">Fat</span>
            <p className="mt-1 text-base font-bold text-[#EDE4CE]">
              {todayMacros.fatG}g{' '}
              <span className="text-[11px] font-normal text-[#7A7566]">
                / {todayNutritionTargets.targetFatG}g
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Mission Priorities (Biometric Diagnostics) */}
      {biometricSummary.directives.length > 0 && (
        <div className="ssr-card rounded-xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-[Oswald] text-lg uppercase tracking-wider text-[#EDE4CE]">
              <Compass className="h-5 w-5 text-[#38BDF8]" /> Mission Priorities
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('rebirth')}
              className="font-mono text-xs text-[#38BDF8] hover:text-[#67E8F9] underline underline-offset-4 cursor-pointer"
            >
              Open Biometrics →
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {biometricSummary.directives.slice(0, 3).map((dir) => (
              <div
                key={dir.id}
                className="rounded-lg border border-[#2E382E] bg-[#111511] p-3.5 space-y-1.5"
              >
                <span
                  className={`inline-block rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    dir.priority === 'high'
                      ? 'bg-[#471515] text-[#EF4444]'
                      : dir.priority === 'medium'
                        ? 'bg-[#3D3118] text-[#E2C07A]'
                        : dir.priority === 'positive'
                          ? 'bg-[#143320] text-[#4ADE80]'
                          : 'bg-[#0E3A4D] text-[#67E8F9]'
                  }`}
                >
                  {dir.domain}
                </span>
                <p className="font-[Oswald] text-base uppercase tracking-wide text-[#EDE4CE]">
                  {dir.title}
                </p>
                <p className="text-xs text-[#B3AA95]">{dir.action}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Top Personal Records */}
        <div className="ssr-card rounded-xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-[Oswald] text-lg uppercase tracking-wider text-[#EDE4CE]">
              <Flame className="h-5 w-5 text-[#C83232]" /> Personal Record Ledger
            </h2>
            <span className="font-mono text-xs text-[#7A7566]">ESTIMATED 1RM (EPLEY)</span>
          </div>
          {prs.length === 0 ? (
            <p className="py-8 text-center font-mono text-xs text-[#7A7566]">
              No completed sets recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-[#2E382E]">
              {prs.slice(0, 6).map((pr) => (
                <div key={pr.exerciseId} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-[#EDE4CE]">{pr.exerciseName}</p>
                    <p className="font-mono text-xs text-[#7A7566]">
                      Best Set: {pr.bestWeightLbs} lb × {pr.bestReps} reps
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded border border-[#C5A059]/40 bg-[#3D3118]/50 px-2.5 py-1 font-mono text-sm font-bold text-[#E2C07A]">
                      {pr.estimated1RM} lb
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* PR Celebration Clip Preview */}
        <div className="ssr-card rounded-xl p-5 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-[Oswald] text-lg uppercase tracking-wider text-[#EDE4CE]">
                <Film className="h-5 w-5 text-[#38BDF8]" /> PR Celebration Clip
              </h2>
              <span className="rounded bg-[#471515] px-2 py-0.5 font-mono text-[10px] text-[#EF4444]">
                AUTO-TRIGGERS ON PR
              </span>
            </div>
            <MediaFrame asset={prClipAsset} aspectClass="aspect-video" />
            <p className="mt-3 text-xs text-[#B3AA95]">
              Upload a short motivational clip (`.mp4`/`.webm`) in the Media Vault. Whenever you hit
              a new PR on mobile, it plays fullscreen automatically.
            </p>
          </div>
          <button
            onClick={() => onNavigate('media')}
            className="mt-4 w-full rounded-lg border border-[#38BDF8]/40 bg-[#0E3A4D]/60 py-2 font-[Oswald] text-sm uppercase tracking-widest text-[#67E8F9] hover:bg-[#0E3A4D] transition cursor-pointer"
          >
            Open Media Vault
          </button>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="ssr-card group rounded-xl p-4 text-left transition hover:border-[#C5A059]/60 cursor-pointer"
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#7A7566]">
          {label}
        </span>
        {icon}
      </div>
      <p className="mt-2 font-[Oswald] text-3xl font-bold tracking-wide text-[#EDE4CE] group-hover:text-[#E2C07A] transition">
        {value}
      </p>
      <p className="mt-1 truncate font-mono text-[11px] text-[#B3AA95]">{sub}</p>
    </button>
  );
}
