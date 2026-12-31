import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Flame,
  Gauge,
  Sparkles,
} from 'lucide-react';
import {
  computeRecentSetsByExerciseId,
  ENERGY_SYSTEM_META,
  IMPACT_LOAD_META,
  makeShortExerciseLabel,
  resolveExerciseTaxonomy,
  TRACKING_MODE_META,
  TRUNK_FUNCTION_META,
  type ConditioningMetadata,
  type CoreMetadata,
  type EnergySystem,
  type Exercise,
  type ImpactLoad,
  type TrackingMode,
  type TrunkFunction,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';

const SUB_VIEW_OPTIONS: SegmentedOption<'conditioning' | 'core'>[] = [
  { value: 'conditioning', label: 'Conditioning Matrix' },
  { value: 'core', label: 'Core Armor Compass' },
];

const ENERGY_ORDER: EnergySystem[] = [
  'aerobic_base',
  'threshold',
  'anaerobic_glycolytic',
  'anaerobic_alactic',
];

const IMPACT_ORDER: ImpactLoad[] = ['high_impact', 'moderate_impact', 'low_impact'];

const TRUNK_ORDER: TrunkFunction[] = [
  'flexion',
  'anti_extension',
  'extension',
  'rotation_control',
  'lateral_carry',
];

interface LiveConditioningEntry {
  exercise: Exercise;
  shortLabel: string;
  conditioning: ConditioningMetadata;
  trackingMode: TrackingMode;
  alsoCompound: boolean;
  recentSets: number;
}

interface LiveCoreEntry {
  exercise: Exercise;
  shortLabel: string;
  core: CoreMetadata;
  trackingMode: TrackingMode;
  recentSets: number;
}

export function ConditioningCoreExplorer() {
  const { data } = useStore();

  const [subView, setSubView] = useState<'conditioning' | 'core'>('conditioning');
  const [selectedCondId, setSelectedCondId] = useState<string>('ex-sprint-intervals');
  const [selectedCoreId, setSelectedCoreId] = useState<string>('ex-hanging-leg-raise');

  const recentSetsByExId = useMemo(
    () => computeRecentSetsByExerciseId(data.sessions, 14),
    [data.sessions]
  );

  // Live Armory Conditioning & Core lists
  const liveConditioning = useMemo<LiveConditioningEntry[]>(() => {
    const list: LiveConditioningEntry[] = [];
    for (const ex of data.exercises) {
      const resolved = resolveExerciseTaxonomy(ex);
      if (resolved.domains.includes('conditioning') && resolved.conditioning) {
        list.push({
          exercise: ex,
          shortLabel: makeShortExerciseLabel(ex.name),
          conditioning: resolved.conditioning,
          trackingMode: resolved.trackingMode,
          alsoCompound: resolved.domains.includes('compound'),
          recentSets: recentSetsByExId.get(ex.id) ?? 0,
        });
      }
    }
    return list;
  }, [data.exercises, recentSetsByExId]);

  const liveCore = useMemo<LiveCoreEntry[]>(() => {
    const list: LiveCoreEntry[] = [];
    for (const ex of data.exercises) {
      const resolved = resolveExerciseTaxonomy(ex);
      if (resolved.domains.includes('core') && resolved.core) {
        list.push({
          exercise: ex,
          shortLabel: makeShortExerciseLabel(ex.name),
          core: resolved.core,
          trackingMode: resolved.trackingMode,
          recentSets: recentSetsByExId.get(ex.id) ?? 0,
        });
      }
    }
    return list;
  }, [data.exercises, recentSetsByExId]);

  const selectedCond = useMemo(
    () => liveConditioning.find((c) => c.exercise.id === selectedCondId) ?? liveConditioning[0] ?? null,
    [liveConditioning, selectedCondId]
  );

  const selectedCore = useMemo(
    () => liveCore.find((c) => c.exercise.id === selectedCoreId) ?? liveCore[0] ?? null,
    [liveCore, selectedCoreId]
  );

  useEffect(() => {
    if (selectedCond && selectedCond.exercise.id !== selectedCondId) {
      setSelectedCondId(selectedCond.exercise.id);
    }
  }, [selectedCond, selectedCondId]);

  useEffect(() => {
    if (selectedCore && selectedCore.exercise.id !== selectedCoreId) {
      setSelectedCoreId(selectedCore.exercise.id);
    }
  }, [selectedCore, selectedCoreId]);

  const recoverySafeSwaps = useMemo(() => {
    if (!selectedCond) return [];
    const curRank = IMPACT_LOAD_META[selectedCond.conditioning.impactLoad].rank;
    return liveConditioning.filter(
      (c) =>
        c.exercise.id !== selectedCond.exercise.id &&
        c.conditioning.energySystem === selectedCond.conditioning.energySystem &&
        IMPACT_LOAD_META[c.conditioning.impactLoad].rank < curRank
    );
  }, [liveConditioning, selectedCond]);

  const recoverySafeIds = useMemo(
    () => new Set(recoverySafeSwaps.map((s) => s.exercise.id)),
    [recoverySafeSwaps]
  );

  const zoneShiftOptions = useMemo(() => {
    if (!selectedCond) return [];
    return liveConditioning.filter(
      (c) =>
        c.exercise.id !== selectedCond.exercise.id &&
        c.conditioning.energySystem !== selectedCond.conditioning.energySystem &&
        c.conditioning.impactLoad === selectedCond.conditioning.impactLoad
    );
  }, [liveConditioning, selectedCond]);

  const coreCoverageBySpoke = useMemo(() => {
    const res: Record<TrunkFunction, number> = {
      flexion: 0,
      anti_extension: 0,
      extension: 0,
      rotation_control: 0,
      lateral_carry: 0,
    };
    for (const item of liveCore) {
      res[item.core.trunkFunction] += 1;
    }
    return res;
  }, [liveCore]);

  const coveredEnergyZones = useMemo(() => {
    const set = new Set<EnergySystem>();
    for (const item of liveConditioning) set.add(item.conditioning.energySystem);
    return set;
  }, [liveConditioning]);

  const coveredCoreSpokes = useMemo(
    () => TRUNK_ORDER.filter((q) => coreCoverageBySpoke[q] > 0).length,
    [coreCoverageBySpoke]
  );

  return (
    <div className="space-y-4">
      <div className="ssr-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5">
        <SegmentedControl
          options={SUB_VIEW_OPTIONS}
          value={subView}
          onChange={setSubView}
          size="md"
          surface="inset"
          aria-label="Conditioning or Core view"
        />

        <div className="flex items-center gap-2 font-mono text-[10px] uppercase text-[#B3AA95]">
          {subView === 'conditioning' ? (
            <span className="rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-1.5">
              Energy Zones Covered:{' '}
              <span className="text-[#67E8F9]">{coveredEnergyZones.size}/4</span>
            </span>
          ) : (
            <span className="rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-1.5">
              Trunk Vectors Covered:{' '}
              <span className="text-[#67E8F9]">{coveredCoreSpokes}/5</span>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {subView === 'conditioning' ? (
          <>
            <div className="ssr-card flex h-[584px] min-w-0 flex-col overflow-hidden rounded-xl lg:col-span-8">
              <div className="flex-1 overflow-auto p-4">
                <div className="grid min-w-[600px] grid-cols-[96px_repeat(4,minmax(0,1fr))] gap-2">
                  <div className="flex items-end pb-1 font-mono text-[9px] uppercase tracking-wider text-[#7A7566]">
                    Impact ↓ / Zone →
                  </div>
                  {ENERGY_ORDER.map((zone) => {
                    const meta = ENERGY_SYSTEM_META[zone];
                    const covered = coveredEnergyZones.has(zone);
                    return (
                      <div
                        key={zone}
                        className={`rounded-lg border px-2.5 py-2 ${
                          covered
                            ? 'border-[#38BDF8]/35 bg-[#0E3A4D]/25'
                            : 'border-[#2E382E] bg-[#0E110E]'
                        }`}
                      >
                        <p className="font-[Oswald] text-xs font-semibold uppercase tracking-wide text-[#EDE4CE]">
                          {meta.short}
                        </p>
                        <p className="font-mono text-[9px] text-[#7A7566]">{meta.zone}</p>
                      </div>
                    );
                  })}

                  {IMPACT_ORDER.map((impact) => {
                    const impMeta = IMPACT_LOAD_META[impact];
                    return (
                      <React.Fragment key={impact}>
                        <div className="flex flex-col justify-center rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-2">
                          <span
                            className={`inline-block w-fit rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${impMeta.badgeClass}`}
                          >
                            {impMeta.short}
                          </span>
                          <span className="mt-1 font-mono text-[9px] text-[#7A7566]">Impact</span>
                        </div>

                        {ENERGY_ORDER.map((zone) => {
                          const cellItems = liveConditioning.filter(
                            (c) =>
                              c.conditioning.energySystem === zone &&
                              c.conditioning.impactLoad === impact
                          );
                          return (
                            <div
                              key={`${impact}-${zone}`}
                              className="flex min-h-[126px] flex-col gap-1.5 rounded-lg border border-[#2E382E]/80 bg-[#0B0E0B] p-2"
                            >
                              {cellItems.length === 0 ? (
                                <div className="flex flex-1 items-center justify-center rounded border border-dashed border-[#2E382E]/60 font-mono text-[9px] uppercase text-[#7A7566]/60">
                                  Open Slot
                                </div>
                              ) : (
                                cellItems.map((item) => {
                                  const isSelected = selectedCond?.exercise.id === item.exercise.id;
                                  const isSafeSwap = recoverySafeIds.has(item.exercise.id);
                                  const tm = TRACKING_MODE_META[item.trackingMode];

                                  return (
                                    <button
                                      key={item.exercise.id}
                                      type="button"
                                      onClick={() => setSelectedCondId(item.exercise.id)}
                                      className={`flex flex-1 flex-col justify-between rounded-lg border p-2 text-left transition cursor-pointer ${
                                        isSelected
                                          ? 'border-[#38BDF8] bg-[#0E3A4D]/65 shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                                          : isSafeSwap
                                            ? 'border-[#4ADE80]/60 bg-[#143322]/55 hover:bg-[#143322]/80'
                                            : 'border-[#2E382E] bg-[#121612] hover:border-[#3F4D3F] hover:bg-[#1C221C]'
                                      }`}
                                    >
                                      <div>
                                        <span className="text-xs font-semibold leading-tight text-[#EDE4CE]">
                                          {item.shortLabel}
                                        </span>
                                        {item.alsoCompound && (
                                          <span className="mt-1 inline-block rounded border border-[#C5A059]/45 bg-[#3D3118]/60 px-1 font-mono text-[8px] uppercase text-[#E2C07A]">
                                            + Compound Hinge
                                          </span>
                                        )}
                                        {isSafeSwap && (
                                          <span className="mt-1 inline-block rounded border border-[#4ADE80]/45 bg-[#143322]/80 px-1 font-mono text-[8px] uppercase text-[#86EFAC]">
                                            Recovery Swap
                                          </span>
                                        )}
                                      </div>

                                      <span className="mt-1.5 truncate font-mono text-[9px] text-[#7A7566]">
                                        {tm.label}
                                      </span>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          );
                        })}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2E382E] bg-[#0E110E]/90 px-4 py-2.5 font-mono text-[10px] text-[#B3AA95]">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
                    Selected
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#4ADE80]" />
                    Recovery-Safe Swap (Lower Impact)
                  </span>
                </div>
                <span className="text-[#7A7566]">
                  Click any modality for tracking mode & swaps · {liveConditioning.length} modalities
                </span>
              </div>
            </div>

            <div className="ssr-card flex h-[584px] min-w-0 flex-col rounded-xl p-4 lg:col-span-4">
              {selectedCond ? (
                <>
                  <div className="border-b border-[#2E382E] pb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#67E8F9]">
                        {ENERGY_SYSTEM_META[selectedCond.conditioning.energySystem].label}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                          IMPACT_LOAD_META[selectedCond.conditioning.impactLoad].badgeClass
                        }`}
                      >
                        {IMPACT_LOAD_META[selectedCond.conditioning.impactLoad].label}
                      </span>
                      {selectedCond.alsoCompound && (
                        <span className="rounded border border-[#C5A059]/45 bg-[#3D3118]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                          Multi-Domain: Compound
                        </span>
                      )}
                    </div>

                    <h2 className="mt-1.5 font-[Oswald] text-xl font-bold uppercase tracking-wide text-[#EDE4CE]">
                      {selectedCond.exercise.name}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#B3AA95]">
                      {selectedCond.exercise.movieRefQuote || selectedCond.exercise.cues}
                    </p>

                    <div className="mt-3 rounded-lg border border-[#38BDF8]/30 bg-[#0E110E] p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-[#67E8F9]">
                          <Gauge className="h-3 w-3" /> Logger Tracking Mode
                        </span>
                        <span className="font-mono text-[9px] text-[#B3AA95]">
                          {TRACKING_MODE_META[selectedCond.trackingMode].label}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {TRACKING_MODE_META[selectedCond.trackingMode].inputs.map((inp) => (
                          <span
                            key={inp}
                            className="rounded border border-[#2E382E] bg-[#151A15] px-2 py-0.5 font-mono text-[10px] text-[#EDE4CE]"
                          >
                            {inp}
                          </span>
                        ))}
                      </div>
                      <p className="mt-1.5 font-mono text-[10px] text-[#7A7566]">
                        {IMPACT_LOAD_META[selectedCond.conditioning.impactLoad].recoveryNote}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1">
                    {recoverySafeSwaps.length > 0 && (
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#86EFAC]">
                            Recovery-Safe Swaps (Same Zone)
                          </span>
                          <span className="font-mono text-[10px] text-[#7A7566]">
                            {recoverySafeSwaps.length}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {recoverySafeSwaps.map((swap) => (
                            <button
                              key={swap.exercise.id}
                              type="button"
                              onClick={() => setSelectedCondId(swap.exercise.id)}
                              className="relative flex w-full flex-col rounded-lg border border-[#4ADE80]/35 bg-[#0E110E] px-2.5 py-2 text-left transition cursor-pointer hover:bg-[#143322]/45 not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.375rem+1px)]"
                            >
                              <div className="flex w-full items-center justify-between gap-2">
                                <span className="truncate text-xs font-medium text-[#EDE4CE]">
                                  {swap.exercise.name}
                                </span>
                                <span className="shrink-0 rounded border border-[#4ADE80]/40 bg-[#143322]/60 px-1.5 py-0.5 font-mono text-[9px] text-[#86EFAC]">
                                  {IMPACT_LOAD_META[swap.conditioning.impactLoad].short} Impact
                                </span>
                              </div>
                              <span className="mt-0.5 font-mono text-[10px] text-[#7A7566]">
                                {TRACKING_MODE_META[swap.trackingMode].label}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {zoneShiftOptions.length > 0 && (
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B3AA95]">
                            Other Energy Zones (Same Impact)
                          </span>
                          <span className="font-mono text-[10px] text-[#7A7566]">
                            {zoneShiftOptions.length}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {zoneShiftOptions.map((alt) => (
                            <button
                              key={alt.exercise.id}
                              type="button"
                              onClick={() => setSelectedCondId(alt.exercise.id)}
                              className="relative flex w-full flex-col rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-2 text-left transition cursor-pointer hover:border-[#3F4D3F] hover:bg-[#1C221C] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.375rem+1px)]"
                            >
                              <div className="flex w-full items-center justify-between gap-2">
                                <span className="truncate text-xs font-medium text-[#EDE4CE]">
                                  {alt.exercise.name}
                                </span>
                                <span className="shrink-0 rounded border border-[#38BDF8]/35 bg-[#0E3A4D]/50 px-1.5 py-0.5 font-mono text-[9px] text-[#67E8F9]">
                                  {ENERGY_SYSTEM_META[alt.conditioning.energySystem].short}
                                </span>
                              </div>
                              <span className="mt-0.5 font-mono text-[10px] text-[#7A7566]">
                                {TRACKING_MODE_META[alt.trackingMode].label}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center font-mono text-xs text-[#7A7566]">
                  No conditioning exercises in Armory yet.
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="ssr-card flex h-[584px] min-w-0 flex-col overflow-hidden rounded-xl lg:col-span-8">
              <div className="relative flex flex-1 items-center justify-center bg-[#0B0E0B] p-4">
                <svg
                  viewBox="-260 -230 520 460"
                  className="h-full max-h-[470px] w-full max-w-[540px]"
                  role="img"
                  aria-label="360-degree Trunk Armor Compass"
                >
                  <circle cx={0} cy={0} r={175} fill="none" stroke="#263026" strokeWidth={1} />
                  <circle
                    cx={0}
                    cy={0}
                    r={115}
                    fill="none"
                    stroke="#2E382E"
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                  <circle cx={0} cy={0} r={55} fill="none" stroke="#222B22" strokeWidth={1} />

                  {TRUNK_ORDER.map((q) => {
                    const rad = (TRUNK_FUNCTION_META[q].angleDeg * Math.PI) / 180;
                    return (
                      <line
                        key={`axis-${q}`}
                        x1={0}
                        y1={0}
                        x2={Math.cos(rad) * 185}
                        y2={Math.sin(rad) * 185}
                        stroke="#2E382E"
                        strokeWidth={1}
                      />
                    );
                  })}

                  <text x={8} y={-105} fill="#7A7566" fontSize={9} fontFamily="JetBrains Mono, monospace">
                    ISOMETRIC
                  </text>
                  <text x={8} y={-165} fill="#7A7566" fontSize={9} fontFamily="JetBrains Mono, monospace">
                    DYNAMIC
                  </text>

                  {(() => {
                    const pts = TRUNK_ORDER.map((q) => {
                      const rad = (TRUNK_FUNCTION_META[q].angleDeg * Math.PI) / 180;
                      const dist = coreCoverageBySpoke[q] > 0 ? 145 : 32;
                      return `${Math.cos(rad) * dist},${Math.sin(rad) * dist}`;
                    }).join(' ');
                    return (
                      <polygon
                        points={pts}
                        fill="rgba(56, 189, 248, 0.16)"
                        stroke="#38BDF8"
                        strokeWidth={1.75}
                      />
                    );
                  })()}

                  {TRUNK_ORDER.map((q) => {
                    const meta = TRUNK_FUNCTION_META[q];
                    const rad = (meta.angleDeg * Math.PI) / 180;
                    const lx = Math.cos(rad) * 204;
                    const ly = Math.sin(rad) * 204;
                    const activeSpoke = selectedCore?.core.trunkFunction === q;
                    const count = coreCoverageBySpoke[q];
                    return (
                      <g key={q}>
                        <text
                          x={lx}
                          y={ly}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill={activeSpoke ? '#67E8F9' : count > 0 ? '#EDE4CE' : '#C5A059'}
                          fontSize={11}
                          fontWeight={700}
                          fontFamily="Oswald, sans-serif"
                          letterSpacing="0.08em"
                        >
                          {meta.short.toUpperCase()}
                        </text>
                        <text
                          x={lx}
                          y={ly + 14}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill={count > 0 ? '#4ADE80' : '#7A7566'}
                          fontSize={8.5}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {count > 0 ? `${count} IN ARMORY` : 'GAP'}
                        </text>
                      </g>
                    );
                  })}

                  {TRUNK_ORDER.flatMap((q) => {
                    const items = liveCore.filter((c) => c.core.trunkFunction === q);
                    const baseAngle = TRUNK_FUNCTION_META[q].angleDeg;
                    return items.map((item, idx) => {
                      const spread = items.length === 1 ? 0 : (idx - (items.length - 1) / 2) * 18;
                      const rad = ((baseAngle + spread) * Math.PI) / 180;
                      const r = item.core.loadType === 'dynamic' ? 148 : 88;
                      const x = Math.cos(rad) * r;
                      const y = Math.sin(rad) * r;
                      const isSelected = selectedCore?.exercise.id === item.exercise.id;

                      return (
                        <g
                          key={item.exercise.id}
                          onClick={() => setSelectedCoreId(item.exercise.id)}
                          className="cursor-pointer"
                        >
                          {isSelected && (
                            <circle
                              cx={x}
                              cy={y}
                              r={14}
                              fill="rgba(56, 189, 248, 0.22)"
                              stroke="#38BDF8"
                              strokeWidth={1.25}
                            />
                          )}
                          <circle
                            cx={x}
                            cy={y}
                            r={isSelected ? 7.5 : 6}
                            fill={isSelected ? '#67E8F9' : '#38BDF8'}
                            stroke="#0E110E"
                            strokeWidth={1.5}
                          />
                          <text
                            x={x}
                            y={y + (y >= 0 ? 18 : -13)}
                            textAnchor="middle"
                            fill={isSelected ? '#67E8F9' : '#EDE4CE'}
                            fontSize={9}
                            fontWeight={isSelected ? 700 : 500}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {item.shortLabel}
                          </text>
                        </g>
                      );
                    });
                  })}
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2E382E] bg-[#0E110E]/90 px-4 py-2.5 font-mono text-[10px] text-[#B3AA95]">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-[#67E8F9]" />
                  Live Armory Trunk Coverage
                </span>
                <span className="text-[#7A7566]">
                  Inner: Isometric · Outer: Dynamic · Click node · {liveCore.length} movements
                </span>
              </div>
            </div>

            <div className="ssr-card flex h-[584px] min-w-0 flex-col rounded-xl p-4 lg:col-span-4">
              {selectedCore ? (
                <>
                  <div className="border-b border-[#2E382E] pb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#67E8F9]">
                        {TRUNK_FUNCTION_META[selectedCore.core.trunkFunction].label}
                      </span>
                      <span className="rounded border border-[#C5A059]/45 bg-[#3D3118]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                        {selectedCore.core.loadType}
                      </span>
                    </div>

                    <h2 className="mt-1.5 font-[Oswald] text-xl font-bold uppercase tracking-wide text-[#EDE4CE]">
                      {selectedCore.exercise.name}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#B3AA95]">
                      {selectedCore.exercise.movieRefQuote || selectedCore.exercise.cues}
                    </p>

                    <div className="mt-3 rounded-lg border border-[#38BDF8]/30 bg-[#0E110E] p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-[#67E8F9]">
                          <Compass className="h-3 w-3" /> Logger Tracking Mode
                        </span>
                        <span className="font-mono text-[9px] text-[#B3AA95]">
                          {TRACKING_MODE_META[selectedCore.trackingMode].label}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {TRACKING_MODE_META[selectedCore.trackingMode].inputs.map((inp) => (
                          <span
                            key={inp}
                            className="rounded border border-[#2E382E] bg-[#151A15] px-2 py-0.5 font-mono text-[10px] text-[#EDE4CE]"
                          >
                            {inp}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex-1 overflow-y-auto pr-1">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B3AA95]">
                        Armory Core Movements
                      </span>
                      <Flame className="h-3.5 w-3.5 text-[#C5A059]" />
                    </div>
                    <div className="space-y-1.5">
                      {liveCore.map((item) => {
                        const active = item.exercise.id === selectedCore.exercise.id;
                        return (
                          <button
                            key={item.exercise.id}
                            type="button"
                            onClick={() => setSelectedCoreId(item.exercise.id)}
                            className={`relative flex w-full flex-col rounded-lg border px-2.5 py-2 text-left transition cursor-pointer not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.375rem+1px)] ${
                              active
                                ? 'border-[#38BDF8]/60 bg-[#0E3A4D]/45'
                                : 'border-[#2E382E] bg-[#0E110E] hover:border-[#3F4D3F] hover:bg-[#1C221C]'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="truncate text-xs font-medium text-[#EDE4CE]">
                                {item.exercise.name}
                              </span>
                              <span className="shrink-0 rounded border border-[#2E382E] bg-[#151A15] px-1.5 py-0.5 font-mono text-[9px] text-[#B3AA95]">
                                {TRUNK_FUNCTION_META[item.core.trunkFunction].short}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between font-mono text-[9px] text-[#7A7566]">
                              <span>{TRACKING_MODE_META[item.trackingMode].label}</span>
                              {item.recentSets > 0 && (
                                <span className="text-[#67E8F9]">{item.recentSets} sets / 14d</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center font-mono text-xs text-[#7A7566]">
                  No core exercises in Armory yet.
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
