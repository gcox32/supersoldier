import React, { useMemo, useState } from 'react';
import {
  Compass,
  Flame,
  Gauge,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';
import { computeRecentSetsByExerciseId } from '../lib/taxonomyPrototype';
import {
  CONDITIONING_CATALOG,
  CORE_CATALOG,
  ENERGY_SYSTEM_META,
  IMPACT_LOAD_META,
  matchCatalogArmory,
  TRACKING_MODE_META,
  TRUNK_FUNCTION_META,
  type ConditioningItem,
  type CoreItem,
  type EnergySystem,
  type ImpactLoad,
  type TrunkFunction,
} from '../lib/conditioningCorePrototype';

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

type CondCoreSubView = 'conditioning' | 'core';

const SUB_VIEW_OPTIONS: SegmentedOption<CondCoreSubView>[] = [
  { value: 'conditioning', label: 'Conditioning Matrix' },
  { value: 'core', label: 'Core Armor Compass' },
];

export function ConditioningCoreExplorer() {
  const { data } = useStore();

  const [subView, setSubView] = useState<CondCoreSubView>('conditioning');
  const [selectedCondId, setSelectedCondId] = useState<string>('cond-sprint-intervals');
  const [selectedCoreId, setSelectedCoreId] = useState<string>('core-hanging-leg-raise');

  const recentSetsByExId = useMemo(
    () => computeRecentSetsByExerciseId(data.sessions, 14),
    [data.sessions]
  );

  // Match Armory exercises for Conditioning & Core
  const condArmoryMap = useMemo(() => {
    const map = new Map<string, { exerciseId: string; recentSets: number }>();
    for (const item of CONDITIONING_CATALOG) {
      const m = matchCatalogArmory(item, data.exercises);
      if (m) map.set(item.id, { exerciseId: m.id, recentSets: recentSetsByExId.get(m.id) ?? 0 });
    }
    return map;
  }, [data.exercises, recentSetsByExId]);

  const coreArmoryMap = useMemo(() => {
    const map = new Map<string, { exerciseId: string; recentSets: number }>();
    for (const item of CORE_CATALOG) {
      const m = matchCatalogArmory(item, data.exercises);
      if (m) map.set(item.id, { exerciseId: m.id, recentSets: recentSetsByExId.get(m.id) ?? 0 });
    }
    return map;
  }, [data.exercises, recentSetsByExId]);

  const selectedCond = useMemo(
    () => CONDITIONING_CATALOG.find((c) => c.id === selectedCondId) ?? CONDITIONING_CATALOG[0],
    [selectedCondId]
  );

  const selectedCore = useMemo(
    () => CORE_CATALOG.find((c) => c.id === selectedCoreId) ?? CORE_CATALOG[0],
    [selectedCoreId]
  );

  // Recovery-safe swaps: same energySystem, lower impactLoad
  const recoverySafeSwaps = useMemo(() => {
    const curRank = IMPACT_LOAD_META[selectedCond.impactLoad].rank;
    return CONDITIONING_CATALOG.filter(
      (c) =>
        c.id !== selectedCond.id &&
        c.energySystem === selectedCond.energySystem &&
        IMPACT_LOAD_META[c.impactLoad].rank < curRank
    );
  }, [selectedCond]);

  const recoverySafeIds = useMemo(
    () => new Set(recoverySafeSwaps.map((s) => s.id)),
    [recoverySafeSwaps]
  );

  // Complementary conditioning zones (same or lower impact, different energySystem)
  const zoneShiftOptions = useMemo(() => {
    return CONDITIONING_CATALOG.filter(
      (c) =>
        c.id !== selectedCond.id &&
        c.energySystem !== selectedCond.energySystem &&
        c.impactLoad === selectedCond.impactLoad
    );
  }, [selectedCond]);

  // Core spoke Armory coverage
  const coreCoverageByQuadrant = useMemo(() => {
    const res: Record<TrunkFunction, number> = {
      flexion: 0,
      anti_extension: 0,
      extension: 0,
      rotation_control: 0,
      lateral_carry: 0,
    };
    for (const item of CORE_CATALOG) {
      if (coreArmoryMap.has(item.id)) {
        res[item.trunkFunction] += 1;
      }
    }
    return res;
  }, [coreArmoryMap]);

  const coveredEnergyZones = useMemo(() => {
    const set = new Set<EnergySystem>();
    for (const item of CONDITIONING_CATALOG) {
      if (condArmoryMap.has(item.id)) set.add(item.energySystem);
    }
    return set;
  }, [condArmoryMap]);

  const coveredCoreQuadrants = useMemo(
    () => TRUNK_ORDER.filter((q) => coreCoverageByQuadrant[q] > 0).length,
    [coreCoverageByQuadrant]
  );

  return (
    <div className="space-y-4">
      {/* Top Control Bar (matches 62px height of 3D views for zero layout shift) */}
      <div className="ssr-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5">
        <SegmentedControl
          options={SUB_VIEW_OPTIONS}
          value={subView}
          onChange={setSubView}
          surface="inset"
          aria-label="Conditioning and core view"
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
              <span className="text-[#67E8F9]">{coveredCoreQuadrants}/5</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Viewport + Right Tactical Dossier (584px matched height) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {subView === 'conditioning' ? (
          <>
            {/* Conditioning 4 x 3 Energy-System x Impact Matrix */}
            <div className="ssr-card flex h-[584px] min-w-0 flex-col overflow-hidden rounded-xl lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E382E] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="rounded border border-[#38BDF8]/35 bg-[#0E110E] px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-[#67E8F9]">
                    SECTOR // ENERGY SYSTEM × IMPACT
                  </span>
                  <span className="font-mono text-[10px] text-[#7A7566]">
                    CLICK ANY MODALITY TO INSPECT TRACKING MODE & RECOVERY SWAPS
                  </span>
                </div>
              </div>

              {/* Matrix Grid */}
              <div className="flex-1 overflow-auto p-4">
                <div className="grid min-w-[600px] grid-cols-[96px_repeat(4,minmax(0,1fr))] gap-2">
                  {/* Top-left corner */}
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

                  {/* Matrix Rows */}
                  {IMPACT_ORDER.map((impact) => {
                    const impMeta = IMPACT_LOAD_META[impact];
                    return (
                      <React.Fragment key={impact}>
                        {/* Row Header */}
                        <div className="flex flex-col justify-center rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-2">
                          <span
                            className={`inline-block w-fit rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${impMeta.badgeClass}`}
                          >
                            {impMeta.short}
                          </span>
                          <span className="mt-1 font-mono text-[9px] text-[#7A7566]">Impact</span>
                        </div>

                        {/* 4 Cells */}
                        {ENERGY_ORDER.map((zone) => {
                          const cellItems = CONDITIONING_CATALOG.filter(
                            (c) => c.energySystem === zone && c.impactLoad === impact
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
                                cellItems.map((item: ConditioningItem) => {
                                  const isSelected = item.id === selectedCond.id;
                                  const isSafeSwap = recoverySafeIds.has(item.id);
                                  const inArmory = condArmoryMap.has(item.id);
                                  const tm = TRACKING_MODE_META[item.trackingMode];

                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      onClick={() => setSelectedCondId(item.id)}
                                      className={`flex flex-1 flex-col justify-between rounded-lg border p-2 text-left transition cursor-pointer ${
                                        isSelected
                                          ? 'border-[#38BDF8] bg-[#0E3A4D]/65 shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                                          : isSafeSwap
                                            ? 'border-[#4ADE80]/60 bg-[#143322]/55 hover:bg-[#143322]/80'
                                            : inArmory
                                              ? 'border-[#38BDF8]/35 bg-[#121815] hover:border-[#38BDF8]/70'
                                              : 'border-[#2E382E] bg-[#121612] hover:border-[#3F4D3F] hover:bg-[#1C221C]'
                                      }`}
                                    >
                                      <div>
                                        <div className="flex items-start justify-between gap-1">
                                          <span className="text-xs font-semibold leading-tight text-[#EDE4CE]">
                                            {item.shortLabel}
                                          </span>
                                          {inArmory && (
                                            <Sparkles className="h-3 w-3 shrink-0 text-[#67E8F9]" />
                                          )}
                                        </div>
                                        {item.alsoCompound && (
                                          <span className="mt-1 inline-block rounded border border-[#C5A059]/45 bg-[#3D3118]/60 px-1 py-0.2 font-mono text-[8px] uppercase text-[#E2C07A]">
                                            + Compound Hinge
                                          </span>
                                        )}
                                        {isSafeSwap && (
                                          <span className="mt-1 inline-block rounded border border-[#4ADE80]/45 bg-[#143322]/80 px-1 py-0.2 font-mono text-[8px] uppercase text-[#86EFAC]">
                                            Recovery Swap
                                          </span>
                                        )}
                                      </div>

                                      <span className="mt-2 truncate font-mono text-[9px] text-[#7A7566]">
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

              {/* Bottom Legend */}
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
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-3 w-3 text-[#67E8F9]" />
                    In Armory
                  </span>
                </div>
                <span className="text-[#7A7566]">
                  {CONDITIONING_CATALOG.length} modalities ({condArmoryMap.size} in Armory)
                </span>
              </div>
            </div>

            {/* Conditioning Right Dossier */}
            <div className="ssr-card flex h-[584px] min-w-0 flex-col rounded-xl p-4 lg:col-span-4">
              <div className="border-b border-[#2E382E] pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#67E8F9]">
                    {ENERGY_SYSTEM_META[selectedCond.energySystem].label}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                      IMPACT_LOAD_META[selectedCond.impactLoad].badgeClass
                    }`}
                  >
                    {IMPACT_LOAD_META[selectedCond.impactLoad].label}
                  </span>
                  {selectedCond.alsoCompound && (
                    <span className="rounded border border-[#C5A059]/45 bg-[#3D3118]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                      Multi-Domain: Compound
                    </span>
                  )}
                </div>

                <h2 className="mt-1.5 font-[Oswald] text-xl font-bold uppercase tracking-wide text-[#EDE4CE]">
                  {selectedCond.name}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#B3AA95]">{selectedCond.notes}</p>

                {/* Tracking Mode / Logger Input Preview */}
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
                    Target: {selectedCond.samplePrescription}
                  </p>
                </div>
              </div>

              {/* Swaps & Polarization */}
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
                          key={swap.id}
                          type="button"
                          onClick={() => setSelectedCondId(swap.id)}
                          className="relative flex w-full flex-col rounded-lg border border-[#4ADE80]/35 bg-[#0E110E] px-2.5 py-2 text-left transition cursor-pointer hover:bg-[#143322]/45 not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.375rem+1px)]"
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="truncate text-xs font-medium text-[#EDE4CE]">
                              {swap.name}
                            </span>
                            <span className="shrink-0 rounded border border-[#4ADE80]/40 bg-[#143322]/60 px-1.5 py-0.5 font-mono text-[9px] text-[#86EFAC]">
                              {IMPACT_LOAD_META[swap.impactLoad].short} Impact
                            </span>
                          </div>
                          <span className="mt-0.5 font-mono text-[10px] text-[#7A7566]">
                            {TRACKING_MODE_META[swap.trackingMode].label} · {swap.samplePrescription}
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
                          key={alt.id}
                          type="button"
                          onClick={() => setSelectedCondId(alt.id)}
                          className="relative flex w-full flex-col rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-2 text-left transition cursor-pointer hover:border-[#3F4D3F] hover:bg-[#1C221C] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.375rem+1px)]"
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="truncate text-xs font-medium text-[#EDE4CE]">
                              {alt.name}
                            </span>
                            <span className="shrink-0 rounded border border-[#38BDF8]/35 bg-[#0E3A4D]/50 px-1.5 py-0.5 font-mono text-[9px] text-[#67E8F9]">
                              {ENERGY_SYSTEM_META[alt.energySystem].short}
                            </span>
                          </div>
                          <span className="mt-0.5 text-[11px] text-[#7A7566]">
                            {alt.samplePrescription}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Core 360° Trunk Armor Compass */}
            <div className="ssr-card flex h-[584px] min-w-0 flex-col overflow-hidden rounded-xl lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E382E] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="rounded border border-[#38BDF8]/35 bg-[#0E110E] px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-[#67E8F9]">
                    SECTOR // 360° TRUNK ARMOR COMPASS
                  </span>
                  <span className="font-mono text-[10px] text-[#7A7566]">
                    INNER RING: ISOMETRIC // OUTER RING: DYNAMIC
                  </span>
                </div>
              </div>

              {/* SVG Radar Compass */}
              <div className="relative flex flex-1 items-center justify-center bg-[#0B0E0B] p-4">
                <svg
                  viewBox="-260 -230 520 460"
                  className="h-full max-h-[470px] w-full max-w-[540px]"
                  role="img"
                  aria-label="360-degree Trunk Armor Compass"
                >
                  {/* Concentric radar rings */}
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

                  {/* 5 Radial spoke axes */}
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

                  {/* Ring labels */}
                  <text
                    x={8}
                    y={-105}
                    fill="#7A7566"
                    fontSize={9}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    ISOMETRIC
                  </text>
                  <text
                    x={8}
                    y={-165}
                    fill="#7A7566"
                    fontSize={9}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    DYNAMIC
                  </text>

                  {/* Live Armory Coverage Polygon */}
                  {(() => {
                    const pts = TRUNK_ORDER.map((q) => {
                      const rad = (TRUNK_FUNCTION_META[q].angleDeg * Math.PI) / 180;
                      const dist = coreCoverageByQuadrant[q] > 0 ? 145 : 32;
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

                  {/* Cardinal Quadrant Headers */}
                  {TRUNK_ORDER.map((q) => {
                    const meta = TRUNK_FUNCTION_META[q];
                    const rad = (meta.angleDeg * Math.PI) / 180;
                    const lx = Math.cos(rad) * 204;
                    const ly = Math.sin(rad) * 204;
                    const activeQuad = selectedCore.trunkFunction === q;
                    const covered = coreCoverageByQuadrant[q] > 0;
                    return (
                      <g key={q}>
                        <text
                          x={lx}
                          y={ly}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill={activeQuad ? '#67E8F9' : covered ? '#EDE4CE' : '#C5A059'}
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
                          fill={covered ? '#4ADE80' : '#7A7566'}
                          fontSize={8.5}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {covered ? 'ARMORY ✓' : 'GAP'}
                        </text>
                      </g>
                    );
                  })}

                  {/* Plotted Core Exercise Nodes */}
                  {TRUNK_ORDER.flatMap((q) => {
                    const items = CORE_CATALOG.filter((c) => c.trunkFunction === q);
                    const baseAngle = TRUNK_FUNCTION_META[q].angleDeg;
                    return items.map((item, idx) => {
                      const spread = items.length === 1 ? 0 : (idx - (items.length - 1) / 2) * 20;
                      const rad = ((baseAngle + spread) * Math.PI) / 180;
                      const r = item.loadType === 'dynamic' ? 148 : 88;
                      const x = Math.cos(rad) * r;
                      const y = Math.sin(rad) * r;
                      const isSelected = item.id === selectedCore.id;
                      const inArmory = coreArmoryMap.has(item.id);

                      return (
                        <g
                          key={item.id}
                          onClick={() => setSelectedCoreId(item.id)}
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
                            r={isSelected ? 7.5 : inArmory ? 6.5 : 5.5}
                            fill={isSelected ? '#67E8F9' : inArmory ? '#38BDF8' : '#C5A059'}
                            stroke="#0E110E"
                            strokeWidth={1.5}
                          />
                          <text
                            x={x}
                            y={y + (y >= 0 ? 18 : -13)}
                            textAnchor="middle"
                            fill={isSelected ? '#67E8F9' : '#EDE4CE'}
                            fontSize={9.5}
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

              {/* Bottom Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2E382E] bg-[#0E110E]/90 px-4 py-2.5 font-mono text-[10px] text-[#B3AA95]">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
                    In Armory
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#C5A059]" />
                    Catalog Recommendation
                  </span>
                </div>
                <span className="text-[#7A7566]">
                  {CORE_CATALOG.length} movements ({coreArmoryMap.size} in Armory)
                </span>
              </div>
            </div>

            {/* Core Right Dossier */}
            <div className="ssr-card flex h-[584px] min-w-0 flex-col rounded-xl p-4 lg:col-span-4">
              <div className="border-b border-[#2E382E] pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#67E8F9]">
                    {TRUNK_FUNCTION_META[selectedCore.trunkFunction].label}
                  </span>
                  <span className="rounded border border-[#C5A059]/45 bg-[#3D3118]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                    {selectedCore.loadType}
                  </span>
                  {coreArmoryMap.has(selectedCore.id) && (
                    <span className="inline-flex items-center gap-1 font-mono text-[9px] text-[#4ADE80]">
                      <Sparkles className="h-2.5 w-2.5" /> In Armory
                    </span>
                  )}
                </div>

                <h2 className="mt-1.5 font-[Oswald] text-xl font-bold uppercase tracking-wide text-[#EDE4CE]">
                  {selectedCore.name}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#B3AA95]">{selectedCore.notes}</p>

                {/* Tracking Mode / Logger Preview */}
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
                  <p className="mt-1.5 font-mono text-[10px] text-[#7A7566]">
                    Target: {selectedCore.samplePrescription}
                  </p>
                </div>
              </div>

              {/* All Core Quadrants Quick-Jump (Zero Hover Deadspace per DESIGN.md) */}
              <div className="mt-3 flex-1 overflow-y-auto pr-1">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B3AA95]">
                    Balance Uncovered Quadrants
                  </span>
                  <Flame className="h-3.5 w-3.5 text-[#C5A059]" />
                </div>
                <div className="space-y-1.5">
                  {CORE_CATALOG.map((item: CoreItem) => {
                    const active = item.id === selectedCore.id;
                    const inArmory = coreArmoryMap.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedCoreId(item.id)}
                        className={`relative flex w-full flex-col rounded-lg border px-2.5 py-2 text-left transition cursor-pointer not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.375rem+1px)] ${
                          active
                            ? 'border-[#38BDF8]/60 bg-[#0E3A4D]/45'
                            : 'border-[#2E382E] bg-[#0E110E] hover:border-[#3F4D3F] hover:bg-[#1C221C]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="truncate text-xs font-medium text-[#EDE4CE]">
                            {item.name}
                          </span>
                          <span className="shrink-0 rounded border border-[#2E382E] bg-[#151A15] px-1.5 py-0.5 font-mono text-[9px] text-[#B3AA95]">
                            {TRUNK_FUNCTION_META[item.trunkFunction].short}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between font-mono text-[9px] text-[#7A7566]">
                          <span>{TRACKING_MODE_META[item.trackingMode].label}</span>
                          {inArmory && <span className="text-[#67E8F9]">ARMORY ✓</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
