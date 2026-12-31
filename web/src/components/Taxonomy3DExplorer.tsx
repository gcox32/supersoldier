import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  Compass,
  Crosshair,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  computeCompoundRelations,
  computeRecentSetsByExerciseId,
  FAMILY_META,
  makeShortExerciseLabel,
  RELATION_STYLE,
  resolveExerciseTaxonomy,
  TRACKING_MODE_META,
  X_AXIS_LABELS,
  Z_AXIS_LABELS,
  type CompoundNodeEntry,
  type MovementFamily,
  type PathFreedomX,
  type RelatedCompoundNode,
  type StabilizationZ,
  type VectorY,
} from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';

type CameraPreset = 'iso' | 'xy' | 'yz' | 'xz';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { label: string; subtitle: string; pos: [number, number, number] }
> = {
  iso: { label: '3D Iso', subtitle: 'Full lattice', pos: [7.8, 5.4, 8.6] },
  xy: { label: 'XY Plane', subtitle: 'Vector × Freedom', pos: [0, 0.2, 11.4] },
  yz: { label: 'YZ Plane', subtitle: 'Vector × Chain', pos: [11.6, 0.2, 0] },
  xz: { label: 'XZ Plane', subtitle: 'Swaps × Deloads', pos: [0.01, 11.8, 0.2] },
};

const FAMILY_ORDER: MovementFamily[] = ['upper_push', 'upper_pull', 'lower_body'];

const FAMILY_OPTIONS: SegmentedOption<MovementFamily>[] = FAMILY_ORDER.map((fam) => ({
  value: fam,
  label: FAMILY_META[fam].label,
}));

const CAMERA_PRESET_OPTIONS: SegmentedOption<CameraPreset>[] = (
  Object.keys(CAMERA_PRESETS) as CameraPreset[]
).map((preset) => ({
  value: preset,
  label: CAMERA_PRESETS[preset].label,
  title: CAMERA_PRESETS[preset].subtitle,
}));

function entryToWorldPos(
  entry: CompoundNodeEntry,
  allInFamily: CompoundNodeEntry[]
): THREE.Vector3 {
  const c = entry.compound;
  const baseX = (c.freedomX - 1.5) * 2.05;
  const baseY = c.vectorY * 1.55;
  const baseZ = (c.stabilizationZ - 1) * 2.25;

  // Fan out co-located exercises cleanly in a small local ring so every node is individually clickable
  const sameCoord = allInFamily.filter(
    (n) =>
      n.compound.vectorY === c.vectorY &&
      n.compound.freedomX === c.freedomX &&
      n.compound.stabilizationZ === c.stabilizationZ
  );
  if (sameCoord.length > 1) {
    const idx = sameCoord.findIndex((n) => n.exercise.id === entry.exercise.id);
    if (idx > 0) {
      const angle = ((idx - 1) / Math.max(1, sameCoord.length - 1)) * Math.PI * 1.35 + 0.35;
      const r = 0.56;
      return new THREE.Vector3(
        baseX + Math.cos(angle) * r,
        baseY - 0.16 * (idx % 2 === 1 ? 1 : -1),
        baseZ + Math.sin(angle) * r
      );
    }
  }
  return new THREE.Vector3(baseX, baseY, baseZ);
}

export function Taxonomy3DExplorer() {
  const { data } = useStore();

  const [family, setFamily] = useState<MovementFamily>('upper_push');
  const [showAllLabels, setShowAllLabels] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [selectedId, setSelectedId] = useState<string>('ex-barbell-bench');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  const recentSetsByExId = useMemo(
    () => computeRecentSetsByExerciseId(data.sessions, 14),
    [data.sessions]
  );

  // Live Armory exercises classified into the 3-plane compound lattice
  const familyEntries = useMemo<CompoundNodeEntry[]>(() => {
    const list: CompoundNodeEntry[] = [];
    for (const ex of data.exercises) {
      const resolved = resolveExerciseTaxonomy(ex);
      if (resolved.domains.includes('compound') && resolved.compound?.family === family) {
        list.push({
          exercise: ex,
          shortLabel: makeShortExerciseLabel(ex.name),
          domains: resolved.domains,
          compound: resolved.compound,
          taxonomySource: resolved.taxonomySource,
          trackingMode: resolved.trackingMode,
        });
      }
    }
    // Anchors first so anchor always sits at the exact coordinate center
    return list.sort((a, b) => Number(Boolean(b.compound.isAnchor)) - Number(Boolean(a.compound.isAnchor)));
  }, [data.exercises, family]);

  const selectedEntry = useMemo(() => {
    const found = familyEntries.find((n) => n.exercise.id === selectedId);
    if (found) return found;
    return familyEntries.find((n) => n.compound.isAnchor) ?? familyEntries[0] ?? null;
  }, [familyEntries, selectedId]);

  useEffect(() => {
    if (selectedEntry && selectedEntry.exercise.id !== selectedId) {
      setSelectedId(selectedEntry.exercise.id);
    }
  }, [selectedEntry, selectedId]);

  const relations = useMemo<RelatedCompoundNode[]>(() => {
    if (!selectedEntry) return [];
    return computeCompoundRelations(selectedEntry, familyEntries);
  }, [selectedEntry, familyEntries]);

  const relationById = useMemo(() => {
    const map = new Map<string, RelatedCompoundNode>();
    for (const rel of relations) map.set(rel.entry.exercise.id, rel);
    return map;
  }, [relations]);

  function triggerPreset(preset: CameraPreset) {
    setCameraPreset(preset);
    const [x, y, z] = CAMERA_PRESETS[preset].pos;
    cameraGoalRef.current = {
      pos: new THREE.Vector3(x, y, z),
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  const selectedIdRef = useRef<string | null>(selectedEntry?.exercise.id ?? null);
  const hoveredIdRef = useRef<string | null>(hoveredId);
  const showAllLabelsRef = useRef<boolean>(showAllLabels);
  selectedIdRef.current = selectedEntry?.exercise.id ?? null;
  hoveredIdRef.current = hoveredId;
  showAllLabelsRef.current = showAllLabels;

  useEffect(() => {
    const container = mountRef.current;
    const labelLayer = labelLayerRef.current;
    if (!container || !labelLayer) return;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B0E0B');
    scene.fog = new THREE.FogExp2('#0B0E0B', 0.022);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    const [px, py, pz] = CAMERA_PRESETS[cameraPreset].pos;
    camera.position.set(px, py, pz);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.5;
    controls.maxDistance = 20;
    controls.target.set(0, 0, 0);

    const onControlStart = () => {
      cameraGoalRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    scene.add(new THREE.AmbientLight('#EDE4CE', 0.85));
    const keyLight = new THREE.DirectionalLight('#67E8F9', 1.1);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#C5A059', 0.75);
    rimLight.position.set(-10, -4, -8);
    scene.add(rimLight);

    // 3D Lattice & Axis Rails
    const xCoords = [-3.075, -1.025, 1.025, 3.075];
    const yCoords = [-3.1, -1.55, 0, 1.55, 3.1];
    const zCoords = [-2.25, 0, 2.25];

    const gridMat = new THREE.LineBasicMaterial({ color: '#2A362A', transparent: true, opacity: 0.45 });
    const zeroPlaneMat = new THREE.LineBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.22 });

    const buildGridPlane = (yVal: number, mat: THREE.LineBasicMaterial) => {
      const pts: THREE.Vector3[] = [];
      for (const x of xCoords) {
        pts.push(new THREE.Vector3(x, yVal, zCoords[0]), new THREE.Vector3(x, yVal, zCoords[2]));
      }
      for (const z of zCoords) {
        pts.push(new THREE.Vector3(xCoords[0], yVal, z), new THREE.Vector3(xCoords[3], yVal, z));
      }
      scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), mat));
    };

    buildGridPlane(-3.1, gridMat);
    buildGridPlane(0, zeroPlaneMat);
    buildGridPlane(3.1, gridMat);

    const pillarPts: THREE.Vector3[] = [];
    for (const x of [xCoords[0], xCoords[3]]) {
      for (const z of [zCoords[0], zCoords[2]]) {
        pillarPts.push(new THREE.Vector3(x, yCoords[0], z), new THREE.Vector3(x, yCoords[4], z));
      }
    }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pillarPts), gridMat));

    const addAxisRail = (from: THREE.Vector3, to: THREE.Vector3, hex: string) => {
      scene.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([from, to]),
          new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: 0.85 })
        )
      );
    };
    addAxisRail(
      new THREE.Vector3(xCoords[0] - 0.35, yCoords[0], zCoords[0] - 0.35),
      new THREE.Vector3(xCoords[0] - 0.35, yCoords[4] + 0.3, zCoords[0] - 0.35),
      '#4ADE80'
    );
    addAxisRail(
      new THREE.Vector3(xCoords[0], yCoords[0] - 0.25, zCoords[2] + 0.35),
      new THREE.Vector3(xCoords[3] + 0.35, yCoords[0] - 0.25, zCoords[2] + 0.35),
      '#38BDF8'
    );
    addAxisRail(
      new THREE.Vector3(xCoords[3] + 0.35, yCoords[0] - 0.25, zCoords[0]),
      new THREE.Vector3(xCoords[3] + 0.35, yCoords[0] - 0.25, zCoords[2] + 0.35),
      '#C5A059'
    );

    // Live Armory Compound Nodes
    const nodePositions = new Map<string, THREE.Vector3>();
    const pickableMeshes: THREE.Mesh[] = [];
    let pulseAura: THREE.Mesh | null = null;

    for (const entry of familyEntries) {
      const id = entry.exercise.id;
      const pos = entryToWorldPos(entry, familyEntries);
      nodePositions.set(id, pos);

      const isSelected = id === selectedEntry?.exercise.id;
      const relation = relationById.get(id);
      const recentSets = recentSetsByExId.get(id) ?? 0;

      const radius = isSelected ? 0.26 : entry.compound.isAnchor ? 0.21 : 0.16;
      const geom = entry.compound.isAnchor
        ? new THREE.OctahedronGeometry(radius * 1.15, 0)
        : new THREE.SphereGeometry(radius, 20, 20);

      let color = recentSets > 0 ? '#38BDF8' : '#7C8E7E';
      let emissive = recentSets > 0 ? '#0E3A4D' : '#182018';
      let emissiveIntensity = recentSets > 0 ? 0.6 : 0.35;

      if (isSelected) {
        color = '#67E8F9';
        emissive = '#38BDF8';
        emissiveIntensity = 0.9;
      } else if (relation) {
        color = RELATION_STYLE[relation.kind].colorHex;
        emissive = color;
        emissiveIntensity = 0.55;
      } else if (entry.compound.isAnchor) {
        color = '#C5A059';
        emissive = '#3D3118';
        emissiveIntensity = 0.5;
      }

      const mesh = new THREE.Mesh(
        geom,
        new THREE.MeshStandardMaterial({
          color,
          emissive,
          emissiveIntensity,
          roughness: 0.3,
          metalness: 0.25,
        })
      );
      mesh.position.copy(pos);
      mesh.userData = { nodeId: id };
      scene.add(mesh);
      pickableMeshes.push(mesh);

      // Vertical drop-line to Y=0 plane
      scene.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([pos, new THREE.Vector3(pos.x, 0, pos.z)]),
          new THREE.LineBasicMaterial({
            color: isSelected ? '#38BDF8' : '#2E382E',
            transparent: true,
            opacity: isSelected ? 0.55 : 0.22,
          })
        )
      );

      if (entry.compound.isAnchor) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(radius * 1.65, 0.018, 10, 32),
          new THREE.MeshBasicMaterial({
            color: isSelected ? '#67E8F9' : '#C5A059',
            transparent: true,
            opacity: isSelected ? 0.9 : 0.6,
          })
        );
        ring.position.copy(pos);
        ring.rotation.x = Math.PI / 2;
        scene.add(ring);
      }

      if (isSelected) {
        pulseAura = new THREE.Mesh(
          new THREE.SphereGeometry(radius * 1.85, 20, 20),
          new THREE.MeshBasicMaterial({
            color: '#38BDF8',
            transparent: true,
            opacity: 0.16,
            wireframe: true,
          })
        );
        pulseAura.position.copy(pos);
        scene.add(pulseAura);
      }
    }

    if (selectedEntry) {
      const origin = nodePositions.get(selectedEntry.exercise.id);
      if (origin) {
        for (const rel of relations) {
          const dest = nodePositions.get(rel.entry.exercise.id);
          if (!dest) continue;
          scene.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([origin, dest]),
              new THREE.LineBasicMaterial({
                color: RELATION_STYLE[rel.kind].colorHex,
                transparent: true,
                opacity: rel.kind === 'direct_swap' || rel.kind === 'stabilization_swap' ? 0.9 : 0.65,
              })
            )
          );
        }
      }
    }

    // Projected HTML Labels
    labelLayer.innerHTML = '';
    const projectedItems: Array<{
      el: HTMLElement;
      worldPos: THREE.Vector3;
      alwaysVisible: boolean;
      nodeId?: string;
    }> = [];

    const axisLabels: Array<{ text: string; pos: THREE.Vector3; colorClass: string }> = [
      {
        text: `▲ Y: ${FAMILY_META[family].yAxisTitle}`,
        pos: new THREE.Vector3(xCoords[0] - 0.35, yCoords[4] + 0.55, zCoords[0] - 0.35),
        colorClass: 'text-[#4ADE80]',
      },
      {
        text: 'X: Path Freedom ▶',
        pos: new THREE.Vector3(xCoords[3] + 0.5, yCoords[0] - 0.35, zCoords[2] + 0.45),
        colorClass: 'text-[#38BDF8]',
      },
      {
        text: 'Z: Stabilization ▶',
        pos: new THREE.Vector3(xCoords[3] + 0.45, yCoords[0] - 0.35, zCoords[2] + 0.55),
        colorClass: 'text-[#C5A059]',
      },
    ];

    for (const ax of axisLabels) {
      const el = document.createElement('div');
      el.className = `pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-mono text-[10px] font-semibold uppercase tracking-wider ${ax.colorClass} opacity-85`;
      el.textContent = ax.text;
      labelLayer.appendChild(el);
      projectedItems.push({ el, worldPos: ax.pos, alwaysVisible: true });
    }

    ([-2, -1, 0, 1, 2] as VectorY[]).forEach((yVal) => {
      const info = FAMILY_META[family].yLabels[yVal];
      const el = document.createElement('div');
      el.className =
        'pointer-events-none absolute -translate-x-full -translate-y-1/2 pr-2 whitespace-nowrap font-mono text-[9px] text-[#7A7566]';
      el.textContent = `${info.angle} ${info.short}`;
      labelLayer.appendChild(el);
      projectedItems.push({
        el,
        worldPos: new THREE.Vector3(xCoords[0] - 0.45, yVal * 1.55, zCoords[0] - 0.35),
        alwaysVisible: true,
      });
    });

    ([0, 1, 2, 3] as PathFreedomX[]).forEach((xVal) => {
      const el = document.createElement('div');
      el.className =
        'pointer-events-none absolute -translate-x-1/2 translate-y-1 whitespace-nowrap font-mono text-[9px] text-[#7A7566]';
      el.textContent = X_AXIS_LABELS[xVal].short;
      labelLayer.appendChild(el);
      projectedItems.push({
        el,
        worldPos: new THREE.Vector3(xCoords[xVal], yCoords[0] - 0.3, zCoords[2] + 0.38),
        alwaysVisible: true,
      });
    });

    ([0, 1, 2] as StabilizationZ[]).forEach((zVal) => {
      const el = document.createElement('div');
      el.className =
        'pointer-events-none absolute translate-x-2 -translate-y-1/2 whitespace-nowrap font-mono text-[9px] text-[#7A7566]';
      el.textContent = Z_AXIS_LABELS[zVal].short;
      labelLayer.appendChild(el);
      projectedItems.push({
        el,
        worldPos: new THREE.Vector3(xCoords[3] + 0.38, yCoords[0] - 0.25, zCoords[zVal]),
        alwaysVisible: true,
      });
    });

    for (const entry of familyEntries) {
      const id = entry.exercise.id;
      const pos = nodePositions.get(id);
      if (!pos) continue;
      const isSelected = id === selectedEntry?.exercise.id;
      const rel = relationById.get(id);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `absolute -translate-x-1/2 -translate-y-[145%] whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[10px] transition cursor-pointer ${
        isSelected
          ? 'z-20 border border-[#38BDF8] bg-[#0E3A4D]/95 font-semibold text-[#67E8F9] shadow-lg'
          : rel
            ? 'z-10 border border-[#2E382E] bg-[#121612]/90 text-[#EDE4CE] hover:border-[#38BDF8]/60'
            : 'border border-[#2E382E]/60 bg-[#0E110E]/75 text-[#B3AA95] hover:text-[#EDE4CE]'
      }`;
      btn.textContent = entry.shortLabel;
      btn.onclick = (e) => {
        e.stopPropagation();
        setSelectedId(id);
      };
      btn.onmouseenter = () => setHoveredId(id);
      btn.onmouseleave = () => setHoveredId((prev) => (prev === id ? null : prev));

      labelLayer.appendChild(btn);
      projectedItems.push({
        el: btn,
        worldPos: pos.clone(),
        alwaysVisible: isSelected || Boolean(rel),
        nodeId: id,
      });
    }

    // Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerMove = (ev: PointerEvent) => {
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as string;
        renderer.domElement.style.cursor = 'pointer';
        if (hoveredIdRef.current !== hitId) setHoveredId(hitId);
      } else {
        renderer.domElement.style.cursor = 'grab';
        if (hoveredIdRef.current !== null) setHoveredId(null);
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moved > 6) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length > 0) {
        setSelectedId(hits[0].object.userData.nodeId as string);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const tempVec = new THREE.Vector3();

    const animate = (timeMs: number) => {
      rafId = requestAnimationFrame(animate);

      if (cameraGoalRef.current) {
        camera.position.lerp(cameraGoalRef.current.pos, 0.1);
        controls.target.lerp(cameraGoalRef.current.target, 0.1);
        if (camera.position.distanceTo(cameraGoalRef.current.pos) < 0.05) {
          camera.position.copy(cameraGoalRef.current.pos);
          controls.target.copy(cameraGoalRef.current.target);
          cameraGoalRef.current = null;
        }
      }

      if (pulseAura) {
        const s = 1 + Math.sin(timeMs * 0.0035) * 0.08;
        pulseAura.scale.set(s, s, s);
        pulseAura.rotation.y += 0.006;
      }

      controls.update();
      renderer.render(scene, camera);

      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;
      for (const item of projectedItems) {
        tempVec.copy(item.worldPos).project(camera);
        const behindCamera = tempVec.z > 1;
        const shouldShow =
          !behindCamera &&
          (item.alwaysVisible ||
            showAllLabelsRef.current ||
            item.nodeId === hoveredIdRef.current ||
            item.nodeId === selectedIdRef.current);

        if (!shouldShow) {
          item.el.style.display = 'none';
          continue;
        }

        const x = (tempVec.x * 0.5 + 0.5) * w;
        const y = (-tempVec.y * 0.5 + 0.5) * h;
        item.el.style.display = 'block';
        item.el.style.left = `${x}px`;
        item.el.style.top = `${y}px`;
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
    };
  }, [family, familyEntries, selectedEntry, relations, relationById, recentSetsByExId]);

  const groupedRelations = useMemo(() => {
    return {
      direct_swap: relations.filter((r) => r.kind === 'direct_swap'),
      stabilization_swap: relations.filter((r) => r.kind === 'stabilization_swap'),
      vector_neighbor: relations.filter((r) => r.kind === 'vector_neighbor'),
      modifier_variant: relations.filter((r) => r.kind === 'modifier_variant'),
    };
  }, [relations]);

  const selectedRecentSets = selectedEntry ? (recentSetsByExId.get(selectedEntry.exercise.id) ?? 0) : 0;

  return (
    <div className="space-y-4">
      {/* Top Control Bar */}
      <div className="ssr-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5">
        <SegmentedControl
          options={FAMILY_OPTIONS}
          value={family}
          onChange={setFamily}
          size="md"
          surface="inset"
          aria-label="Movement family"
        />

        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            options={CAMERA_PRESET_OPTIONS}
            value={cameraPreset}
            onChange={triggerPreset}
            size="sm"
            surface="inset"
            aria-label="3D camera plane preset"
          />

          <button
            type="button"
            role="switch"
            aria-checked={showAllLabels}
            onClick={() => setShowAllLabels((v) => !v)}
            className="flex items-center gap-2 pl-1 cursor-pointer group"
          >
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#B3AA95] transition group-hover:text-[#EDE4CE]">
              Labels
            </span>
            <span
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors ${
                showAllLabels
                  ? 'border-[#38BDF8]/60 bg-[#0E3A4D]'
                  : 'border-[#2E382E] bg-[#0E110E]'
              }`}
            >
              <span
                className={`inline-block h-2.5 w-2.5 rounded-full transition-transform ${
                  showAllLabels
                    ? 'translate-x-3.5 bg-[#67E8F9]'
                    : 'translate-x-0.5 bg-[#7A7566]'
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Main 3D Viewport + Tactical Dossier Inspector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="ssr-card relative min-w-0 overflow-hidden rounded-xl lg:col-span-8">
          <button
            type="button"
            onClick={() => triggerPreset('iso')}
            title="Reset 3D camera"
            className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-lg border border-[#2E382E] bg-[#0E110E]/85 px-2.5 py-1 font-mono text-[10px] uppercase text-[#B3AA95] transition hover:border-[#38BDF8]/50 hover:text-[#67E8F9] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>

          <div className="relative h-[540px] w-full select-none">
            <div ref={mountRef} className="h-full w-full" />
            <div
              ref={labelLayerRef}
              className="pointer-events-none absolute inset-0 overflow-hidden [&>button]:pointer-events-auto"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2E382E] bg-[#0E110E]/90 px-4 py-2.5 font-mono text-[10px] text-[#B3AA95]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rotate-45 border border-[#C5A059] bg-[#C5A059]/60" />
                Canonical Anchor
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
                Direct Swap (ΔX)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#C5A059]" />
                Stabilization / Chain (ΔZ)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#4ADE80]" />
                Vector Neighbor (ΔY)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#F472B6]" />
                Modifier Variant
              </span>
            </div>
            <span className="text-[#7A7566]">
              Drag to orbit · Scroll to zoom · Click node · {familyEntries.length} lifts
            </span>
          </div>
        </div>

        {/* Right Dossier Inspector */}
        <div className="ssr-card flex h-[584px] min-w-0 flex-col rounded-xl p-4 lg:col-span-4">
          {selectedEntry ? (
            <>
              <div className="border-b border-[#2E382E] pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedEntry.compound.isAnchor && (
                    <span className="inline-flex items-center gap-1 rounded border border-[#C5A059]/50 bg-[#3D3118]/70 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                      <Compass className="h-2.5 w-2.5" /> Canonical Anchor
                    </span>
                  )}
                  <span className="rounded border border-[#2E382E] bg-[#0E110E] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#B3AA95]">
                    {selectedEntry.taxonomySource}
                  </span>
                  {selectedRecentSets > 0 && (
                    <span className="inline-flex items-center gap-1 rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#67E8F9]">
                      <Sparkles className="h-2.5 w-2.5" /> {selectedRecentSets} sets / 14d
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 font-[Oswald] text-xl font-bold uppercase tracking-wide text-[#EDE4CE]">
                  {selectedEntry.exercise.name}
                </h2>

                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  <div className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-2">
                    <p className="font-mono text-[9px] uppercase text-[#4ADE80]">Plane Y</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#EDE4CE]">
                      {FAMILY_META[family].yLabels[selectedEntry.compound.vectorY].angle}
                    </p>
                    <p className="truncate font-mono text-[9px] text-[#7A7566]">
                      {FAMILY_META[family].yLabels[selectedEntry.compound.vectorY].short}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-2">
                    <p className="font-mono text-[9px] uppercase text-[#38BDF8]">Plane X</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#EDE4CE]">
                      {X_AXIS_LABELS[selectedEntry.compound.freedomX].short}
                    </p>
                    <p className="truncate font-mono text-[9px] text-[#7A7566]">
                      {selectedEntry.exercise.equipment}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-2">
                    <p className="font-mono text-[9px] uppercase text-[#C5A059]">Plane Z</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#EDE4CE]">
                      {Z_AXIS_LABELS[selectedEntry.compound.stabilizationZ].short}
                    </p>
                    <p className="truncate font-mono text-[9px] text-[#7A7566]">
                      {selectedEntry.compound.anchorName}
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {selectedEntry.domains.map((dom) => (
                    <span
                      key={dom}
                      className="rounded border border-[#2E382E] bg-[#121612] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#B3AA95]"
                    >
                      domain:{dom}
                    </span>
                  ))}
                  <span className="rounded border border-[#38BDF8]/30 bg-[#0E3A4D]/35 px-1.5 py-0.5 font-mono text-[9px] text-[#67E8F9]">
                    {TRACKING_MODE_META[selectedEntry.trackingMode].label}
                  </span>
                  {selectedEntry.compound.modifiers?.map((mod) => (
                    <span
                      key={mod}
                      className="rounded border border-[#F472B6]/40 bg-[#3B182C]/50 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#F9A8D4]"
                    >
                      mod:{mod}
                    </span>
                  ))}
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#B3AA95]">
                  {selectedEntry.exercise.movieRefQuote || selectedEntry.exercise.cues}
                </p>
              </div>

              <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1">
                {(
                  [
                    'direct_swap',
                    'stabilization_swap',
                    'vector_neighbor',
                    'modifier_variant',
                  ] as const
                ).map((kind) => {
                  const items = groupedRelations[kind];
                  if (items.length === 0) return null;
                  const style = RELATION_STYLE[kind];
                  return (
                    <div key={kind}>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B3AA95]">
                          {style.label}
                        </span>
                        <span className="font-mono text-[10px] text-[#7A7566]">{items.length}</span>
                      </div>
                      <div className="space-y-1.5">
                        {items.map((rel) => (
                          <button
                            key={rel.entry.exercise.id}
                            type="button"
                            onClick={() => setSelectedId(rel.entry.exercise.id)}
                            className="relative flex w-full flex-col rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-2 text-left transition cursor-pointer hover:border-[#3F4D3F] hover:bg-[#1C221C] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.375rem+1px)]"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="truncate text-xs font-medium text-[#EDE4CE]">
                                {rel.entry.exercise.name}
                              </span>
                              <span
                                className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] ${style.badgeClass}`}
                              >
                                {rel.deltaLabel}
                              </span>
                            </div>
                            <span className="mt-0.5 text-[11px] text-[#7A7566]">
                              {rel.rationale}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}

                {relations.length === 0 && (
                  <div className="rounded-lg border border-dashed border-[#2E382E] p-4 text-center">
                    <Crosshair className="mx-auto h-5 w-5 text-[#7A7566]" />
                    <p className="mt-1.5 font-mono text-[11px] text-[#7A7566]">
                      No adjacent Armory lifts in this coordinate neighborhood yet.
                    </p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <Box className="h-8 w-8 text-[#7A7566]" />
              <p className="mt-2 font-mono text-xs text-[#7A7566]">
                No compound exercises in this movement family yet.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
