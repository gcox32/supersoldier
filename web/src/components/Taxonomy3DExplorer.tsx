import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  Compass,
  Crosshair,
  Eye,
  Layers,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';
import {
  computeNodeRelations,
  computeRecentSetsByExerciseId,
  FAMILY_META,
  matchArmoryExercise,
  RELATION_STYLE,
  TAXONOMY_CATALOG,
  X_AXIS_LABELS,
  Z_AXIS_LABELS,
  type MovementFamily,
  type PathFreedomX,
  type RelatedNode,
  type StabilizationZ,
  type TaxonomyNode,
  type VectorY,
} from '../lib/taxonomyPrototype';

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

function nodeToWorldPos(node: TaxonomyNode, allInFamily: TaxonomyNode[]): THREE.Vector3 {
  const baseX = (node.freedomX - 1.5) * 2.05; // X0..-3.075, X1..-1.025, X2..+1.025, X3..+3.075
  const baseY = node.vectorY * 1.55; // -3.1 .. +3.1
  const baseZ = (node.stabilizationZ - 1) * 2.25; // -2.25, 0, +2.25

  // Offset co-located modifier variants slightly so both nodes remain individually clickable
  const sameCoord = allInFamily.filter(
    (n) =>
      n.vectorY === node.vectorY &&
      n.freedomX === node.freedomX &&
      n.stabilizationZ === node.stabilizationZ
  );
  if (sameCoord.length > 1) {
    const idx = sameCoord.findIndex((n) => n.id === node.id);
    if (idx > 0) {
      return new THREE.Vector3(baseX + 0.55 * idx, baseY - 0.24 * idx, baseZ + 0.48 * idx);
    }
  }
  return new THREE.Vector3(baseX, baseY, baseZ);
}

export function Taxonomy3DExplorer() {
  const { data } = useStore();

  const [family, setFamily] = useState<MovementFamily>('upper_push');
  const [armoryOnly, setArmoryOnly] = useState(false);
  const [showAllLabels, setShowAllLabels] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [selectedId, setSelectedId] = useState<string>('up-flat-bb');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  const recentSetsByExId = useMemo(
    () => computeRecentSetsByExerciseId(data.sessions, 14),
    [data.sessions]
  );

  const familyNodes = useMemo(() => {
    const all = TAXONOMY_CATALOG.filter((n) => n.family === family);
    if (!armoryOnly) return all;
    return all.filter((n) => matchArmoryExercise(n, data.exercises) !== null);
  }, [family, armoryOnly, data.exercises]);

  // Keep selectedId valid when switching family or filter
  const selectedNode = useMemo(() => {
    const found = familyNodes.find((n) => n.id === selectedId);
    if (found) return found;
    return familyNodes.find((n) => n.isAnchor) ?? familyNodes[0] ?? null;
  }, [familyNodes, selectedId]);

  useEffect(() => {
    if (selectedNode && selectedNode.id !== selectedId) {
      setSelectedId(selectedNode.id);
    }
  }, [selectedNode, selectedId]);

  const relations = useMemo<RelatedNode[]>(() => {
    if (!selectedNode) return [];
    return computeNodeRelations(selectedNode, familyNodes);
  }, [selectedNode, familyNodes]);

  const relationById = useMemo(() => {
    const map = new Map<string, RelatedNode>();
    for (const rel of relations) map.set(rel.node.id, rel);
    return map;
  }, [relations]);

  const armoryMatchMap = useMemo(() => {
    const map = new Map<string, { exerciseId: string; recentSets: number }>();
    for (const node of familyNodes) {
      const matched = matchArmoryExercise(node, data.exercises);
      if (matched) {
        map.set(node.id, {
          exerciseId: matched.id,
          recentSets: recentSetsByExId.get(matched.id) ?? 0,
        });
      }
    }
    return map;
  }, [familyNodes, data.exercises, recentSetsByExId]);

  function triggerPreset(preset: CameraPreset) {
    setCameraPreset(preset);
    const [x, y, z] = CAMERA_PRESETS[preset].pos;
    cameraGoalRef.current = {
      pos: new THREE.Vector3(x, y, z),
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  // Refs so the Three.js scene loop always reads fresh state without tearing down WebGL on click
  const selectedIdRef = useRef<string | null>(selectedNode?.id ?? null);
  const hoveredIdRef = useRef<string | null>(hoveredId);
  const showAllLabelsRef = useRef<boolean>(showAllLabels);
  selectedIdRef.current = selectedNode?.id ?? null;
  hoveredIdRef.current = hoveredId;
  showAllLabelsRef.current = showAllLabels;

  // Build / rebuild Three.js scene when familyNodes or relations change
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

    // Cancel camera preset animation if user drags manually
    const onControlStart = () => {
      cameraGoalRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Lighting
    const ambient = new THREE.AmbientLight('#EDE4CE', 0.85);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight('#67E8F9', 1.1);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#C5A059', 0.75);
    rimLight.position.set(-10, -4, -8);
    scene.add(rimLight);

    // -----------------------------------------------------------------------
    // 1. Tactical 3D Lattice & Color-Coded Axis Rails
    // -----------------------------------------------------------------------
    const xCoords = [-3.075, -1.025, 1.025, 3.075];
    const yCoords = [-3.1, -1.55, 0, 1.55, 3.1];
    const zCoords = [-2.25, 0, 2.25];

    const gridMat = new THREE.LineBasicMaterial({
      color: '#2A362A',
      transparent: true,
      opacity: 0.45,
    });
    const zeroPlaneMat = new THREE.LineBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.22,
    });

    // Horizontal Y=0 reference plane + floor Y=-3.1 grid
    const buildGridPlane = (yVal: number, mat: THREE.LineBasicMaterial) => {
      const pts: THREE.Vector3[] = [];
      for (const x of xCoords) {
        pts.push(new THREE.Vector3(x, yVal, zCoords[0]), new THREE.Vector3(x, yVal, zCoords[2]));
      }
      for (const z of zCoords) {
        pts.push(new THREE.Vector3(xCoords[0], yVal, z), new THREE.Vector3(xCoords[3], yVal, z));
      }
      const geom = new THREE.BufferGeometry().setFromPoints(pts);
      scene.add(new THREE.LineSegments(geom, mat));
    };

    buildGridPlane(-3.1, gridMat);
    buildGridPlane(0, zeroPlaneMat);
    buildGridPlane(3.1, gridMat);

    // Vertical lattice pillars at corners and center
    const pillarPts: THREE.Vector3[] = [];
    for (const x of [xCoords[0], xCoords[3]]) {
      for (const z of [zCoords[0], zCoords[2]]) {
        pillarPts.push(new THREE.Vector3(x, yCoords[0], z), new THREE.Vector3(x, yCoords[4], z));
      }
    }
    scene.add(
      new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pillarPts), gridMat)
    );

    // Primary color-coded axis edges along the outer corner (-X, -Y, -Z)
    const addAxisRail = (from: THREE.Vector3, to: THREE.Vector3, hex: string) => {
      const geom = new THREE.BufferGeometry().setFromPoints([from, to]);
      const mat = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: 0.85 });
      scene.add(new THREE.Line(geom, mat));
    };
    // Y-axis (Emerald)
    addAxisRail(
      new THREE.Vector3(xCoords[0] - 0.35, yCoords[0], zCoords[0] - 0.35),
      new THREE.Vector3(xCoords[0] - 0.35, yCoords[4] + 0.3, zCoords[0] - 0.35),
      '#4ADE80'
    );
    // X-axis (Vita-Ray Cyan)
    addAxisRail(
      new THREE.Vector3(xCoords[0], yCoords[0] - 0.25, zCoords[2] + 0.35),
      new THREE.Vector3(xCoords[3] + 0.35, yCoords[0] - 0.25, zCoords[2] + 0.35),
      '#38BDF8'
    );
    // Z-axis (Tarnished Brass)
    addAxisRail(
      new THREE.Vector3(xCoords[3] + 0.35, yCoords[0] - 0.25, zCoords[0]),
      new THREE.Vector3(xCoords[3] + 0.35, yCoords[0] - 0.25, zCoords[2] + 0.35),
      '#C5A059'
    );

    // -----------------------------------------------------------------------
    // 2. Exercise Nodes + Canonical Anchor Rings + Relationship Edges
    // -----------------------------------------------------------------------
    const nodePositions = new Map<string, THREE.Vector3>();
    const pickableMeshes: THREE.Mesh[] = [];
    let pulseAura: THREE.Mesh | null = null;

    for (const node of familyNodes) {
      const pos = nodeToWorldPos(node, familyNodes);
      nodePositions.set(node.id, pos);

      const isSelected = node.id === selectedNode?.id;
      const relation = relationById.get(node.id);
      const armoryInfo = armoryMatchMap.get(node.id);
      const inArmory = Boolean(armoryInfo);

      const radius = isSelected ? 0.26 : node.isAnchor ? 0.21 : 0.16;
      const geom = node.isAnchor
        ? new THREE.OctahedronGeometry(radius * 1.15, 0)
        : new THREE.SphereGeometry(radius, 20, 20);

      let color = '#6E7A6E';
      let emissive = '#182018';
      let emissiveIntensity = 0.35;

      if (isSelected) {
        color = '#67E8F9';
        emissive = '#38BDF8';
        emissiveIntensity = 0.9;
      } else if (relation) {
        color = RELATION_STYLE[relation.kind].colorHex;
        emissive = color;
        emissiveIntensity = 0.55;
      } else if (inArmory) {
        color = '#38BDF8';
        emissive = '#0E3A4D';
        emissiveIntensity = 0.65;
      } else if (node.isAnchor) {
        color = '#C5A059';
        emissive = '#3D3118';
        emissiveIntensity = 0.45;
      }

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity,
        roughness: 0.3,
        metalness: 0.25,
      });

      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.copy(pos);
      mesh.userData = { nodeId: node.id };
      scene.add(mesh);
      pickableMeshes.push(mesh);

      // Subtle vertical drop-line to Y=0 plane for spatial depth perception
      const dropGeom = new THREE.BufferGeometry().setFromPoints([
        pos,
        new THREE.Vector3(pos.x, 0, pos.z),
      ]);
      const dropMat = new THREE.LineBasicMaterial({
        color: isSelected ? '#38BDF8' : '#2E382E',
        transparent: true,
        opacity: isSelected ? 0.55 : 0.25,
      });
      scene.add(new THREE.Line(dropGeom, dropMat));

      // Canonical Anchor brass halo ring
      if (node.isAnchor) {
        const ringGeom = new THREE.TorusGeometry(radius * 1.65, 0.018, 10, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: isSelected ? '#67E8F9' : '#C5A059',
          transparent: true,
          opacity: isSelected ? 0.9 : 0.6,
        });
        const ring = new THREE.Mesh(ringGeom, ringMat);
        ring.position.copy(pos);
        ring.rotation.x = Math.PI / 2;
        scene.add(ring);
      }

      // Selected pulsing glow sphere
      if (isSelected) {
        const auraGeom = new THREE.SphereGeometry(radius * 1.85, 20, 20);
        const auraMat = new THREE.MeshBasicMaterial({
          color: '#38BDF8',
          transparent: true,
          opacity: 0.16,
          wireframe: true,
        });
        pulseAura = new THREE.Mesh(auraGeom, auraMat);
        pulseAura.position.copy(pos);
        scene.add(pulseAura);
      }
    }

    // Draw edges from selectedNode to related nodes
    if (selectedNode) {
      const origin = nodePositions.get(selectedNode.id);
      if (origin) {
        for (const rel of relations) {
          const dest = nodePositions.get(rel.node.id);
          if (!dest) continue;
          const edgeGeom = new THREE.BufferGeometry().setFromPoints([origin, dest]);
          const edgeMat = new THREE.LineBasicMaterial({
            color: RELATION_STYLE[rel.kind].colorHex,
            transparent: true,
            opacity: rel.kind === 'direct_swap' || rel.kind === 'stabilization_swap' ? 0.9 : 0.65,
          });
          scene.add(new THREE.Line(edgeGeom, edgeMat));
        }
      }
    }

    // -----------------------------------------------------------------------
    // 3. Projected HTML Labels (Nodes + Axis Ticks)
    // -----------------------------------------------------------------------
    labelLayer.innerHTML = '';
    const projectedItems: Array<{
      el: HTMLElement;
      worldPos: THREE.Vector3;
      alwaysVisible: boolean;
      nodeId?: string;
    }> = [];

    // Axis end labels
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

    // Y-axis tick labels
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

    // X-axis tick labels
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

    // Z-axis tick labels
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

    // Exercise node labels (clickable!)
    for (const node of familyNodes) {
      const pos = nodePositions.get(node.id);
      if (!pos) continue;
      const isSelected = node.id === selectedNode?.id;
      const rel = relationById.get(node.id);
      const inArmory = armoryMatchMap.has(node.id);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `absolute -translate-x-1/2 -translate-y-[145%] whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[10px] transition cursor-pointer ${
        isSelected
          ? 'z-20 border border-[#38BDF8] bg-[#0E3A4D]/95 font-semibold text-[#67E8F9] shadow-lg'
          : rel
            ? 'z-10 border border-[#2E382E] bg-[#121612]/90 text-[#EDE4CE] hover:border-[#38BDF8]/60'
            : inArmory
              ? 'border border-[#38BDF8]/30 bg-[#121612]/80 text-[#B3AA95] hover:text-[#EDE4CE]'
              : 'border border-transparent bg-[#0E110E]/70 text-[#7A7566] hover:text-[#EDE4CE]'
      }`;
      btn.textContent = node.shortLabel;
      btn.onclick = (e) => {
        e.stopPropagation();
        setSelectedId(node.id);
      };
      btn.onmouseenter = () => setHoveredId(node.id);
      btn.onmouseleave = () => setHoveredId((prev) => (prev === node.id ? null : prev));

      labelLayer.appendChild(btn);
      projectedItems.push({
        el: btn,
        worldPos: pos.clone(),
        alwaysVisible: isSelected || Boolean(rel),
        nodeId: node.id,
      });
    }

    // -----------------------------------------------------------------------
    // 4. Raycasting for 3D Mesh Hover & Click
    // -----------------------------------------------------------------------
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
      if (moved > 6) return; // Ignore drag-orbit releases
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as string;
        setSelectedId(hitId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize observer
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // -----------------------------------------------------------------------
    // 5. Render Loop
    // -----------------------------------------------------------------------
    let rafId = 0;
    const tempVec = new THREE.Vector3();

    const animate = (timeMs: number) => {
      rafId = requestAnimationFrame(animate);

      // Smooth camera preset lerp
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

      // Update projected HTML labels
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
  }, [family, familyNodes, selectedNode, relations, relationById, armoryMatchMap]);

  const groupedRelations = useMemo(() => {
    return {
      direct_swap: relations.filter((r) => r.kind === 'direct_swap'),
      stabilization_swap: relations.filter((r) => r.kind === 'stabilization_swap'),
      vector_neighbor: relations.filter((r) => r.kind === 'vector_neighbor'),
      modifier_variant: relations.filter((r) => r.kind === 'modifier_variant'),
    };
  }, [relations]);

  const selectedArmoryInfo = selectedNode ? armoryMatchMap.get(selectedNode.id) : undefined;

  return (
    <div className="space-y-4">
      {/* Top Control Bar */}
      <div className="ssr-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5">
        {/* Movement Family Switcher */}
        <SegmentedControl
          options={FAMILY_OPTIONS}
          value={family}
          onChange={setFamily}
          surface="inset"
          aria-label="Movement family"
        />

        {/* Camera Presets + Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            options={CAMERA_PRESET_OPTIONS}
            value={cameraPreset}
            onChange={triggerPreset}
            size="sm"
            surface="inset"
            aria-label="Camera preset"
          />

          <button
            type="button"
            onClick={() => setArmoryOnly((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[10px] uppercase transition cursor-pointer ${
              armoryOnly
                ? 'border-[#C5A059]/50 bg-[#3D3118]/70 text-[#E2C07A]'
                : 'border-[#2E382E] bg-[#0E110E] text-[#B3AA95] hover:text-[#EDE4CE]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {armoryOnly ? 'Armory Only' : 'Full Catalog'}
          </button>

          <button
            type="button"
            onClick={() => setShowAllLabels((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[10px] uppercase transition cursor-pointer ${
              showAllLabels
                ? 'border-[#38BDF8]/40 bg-[#0E3A4D]/40 text-[#67E8F9]'
                : 'border-[#2E382E] bg-[#0E110E] text-[#7A7566] hover:text-[#EDE4CE]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Labels
          </button>
        </div>
      </div>

      {/* Main 3D Viewport + Tactical Dossier Inspector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 3D Canvas Viewport */}
        <div className="ssr-card relative min-w-0 overflow-hidden rounded-xl lg:col-span-8">
          {/* HUD Top-Left Overlay */}
          <div className="pointer-events-none absolute left-3.5 top-3 z-20 flex items-center gap-2">
            <span className="rounded border border-[#38BDF8]/35 bg-[#0E110E]/85 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-[#67E8F9]">
              {FAMILY_META[family].codename}
            </span>
            <span className="rounded border border-[#2E382E] bg-[#0E110E]/80 px-2 py-0.5 font-mono text-[10px] text-[#7A7566]">
              DRAG TO ORBIT // SCROLL TO ZOOM // CLICK NODE
            </span>
          </div>

          {/* Reset Camera Button */}
          <button
            type="button"
            onClick={() => triggerPreset('iso')}
            title="Reset 3D camera"
            className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-lg border border-[#2E382E] bg-[#0E110E]/85 px-2.5 py-1 font-mono text-[10px] uppercase text-[#B3AA95] transition hover:border-[#38BDF8]/50 hover:text-[#67E8F9] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>

          {/* WebGL Canvas + Projected Label Layer */}
          <div className="relative h-[540px] w-full select-none">
            <div ref={mountRef} className="h-full w-full" />
            <div ref={labelLayerRef} className="pointer-events-none absolute inset-0 overflow-hidden [&>button]:pointer-events-auto" />
          </div>

          {/* Bottom Legend Bar */}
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
              {familyNodes.length} nodes ({armoryMatchMap.size} in Armory)
            </span>
          </div>
        </div>

        {/* Right Dossier Inspector */}
        <div className="ssr-card flex h-[584px] min-w-0 flex-col rounded-xl p-4 lg:col-span-4">
          {selectedNode ? (
            <>
              {/* Selected Header */}
              <div className="border-b border-[#2E382E] pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedNode.isAnchor && (
                        <span className="inline-flex items-center gap-1 rounded border border-[#C5A059]/50 bg-[#3D3118]/70 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E2C07A]">
                          <Compass className="h-2.5 w-2.5" /> Canonical Anchor
                        </span>
                      )}
                      {selectedArmoryInfo ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#67E8F9]">
                          <Sparkles className="h-2.5 w-2.5" /> In Armory
                          {selectedArmoryInfo.recentSets > 0
                            ? ` · ${selectedArmoryInfo.recentSets} sets / 14d`
                            : ''}
                        </span>
                      ) : (
                        <span className="rounded border border-[#2E382E] bg-[#0E110E] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#7A7566]">
                          Catalog Reference
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 font-[Oswald] text-xl font-bold uppercase tracking-wide text-[#EDE4CE]">
                      {selectedNode.name}
                    </h2>
                  </div>
                </div>

                {/* Coordinate Readout */}
                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  <div className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-2">
                    <p className="font-mono text-[9px] uppercase text-[#4ADE80]">Plane Y</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#EDE4CE]">
                      {FAMILY_META[family].yLabels[selectedNode.vectorY].angle}
                    </p>
                    <p className="truncate font-mono text-[9px] text-[#7A7566]">
                      {FAMILY_META[family].yLabels[selectedNode.vectorY].short}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-2">
                    <p className="font-mono text-[9px] uppercase text-[#38BDF8]">Plane X</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#EDE4CE]">
                      {X_AXIS_LABELS[selectedNode.freedomX].short}
                    </p>
                    <p className="truncate font-mono text-[9px] text-[#7A7566]">
                      {selectedNode.equipment}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#2E382E] bg-[#0E110E] p-2">
                    <p className="font-mono text-[9px] uppercase text-[#C5A059]">Plane Z</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#EDE4CE]">
                      {Z_AXIS_LABELS[selectedNode.stabilizationZ].short}
                    </p>
                    <p className="truncate font-mono text-[9px] text-[#7A7566]">
                      {selectedNode.anchorName}
                    </p>
                  </div>
                </div>

                {/* Domains & Modifiers */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {selectedNode.domains.map((dom) => (
                    <span
                      key={dom}
                      className="rounded border border-[#2E382E] bg-[#121612] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#B3AA95]"
                    >
                      domain:{dom}
                    </span>
                  ))}
                  {selectedNode.modifiers?.map((mod) => (
                    <span
                      key={mod}
                      className="rounded border border-[#F472B6]/40 bg-[#3B182C]/50 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#F9A8D4]"
                    >
                      mod:{mod}
                    </span>
                  ))}
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#B3AA95]">{selectedNode.notes}</p>
              </div>

              {/* Related Nodes List (Zero Hover Deadspace per DESIGN.md) */}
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
                            key={rel.node.id}
                            type="button"
                            onClick={() => setSelectedId(rel.node.id)}
                            className="relative flex w-full flex-col rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-2 text-left transition cursor-pointer hover:border-[#3F4D3F] hover:bg-[#1C221C] not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.375rem+1px)]"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="truncate text-xs font-medium text-[#EDE4CE]">
                                {rel.node.name}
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
                      No neighboring nodes in the current filter. Toggle &ldquo;Full Catalog&rdquo;
                      to see all biomechanical swaps.
                    </p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <Box className="h-8 w-8 text-[#7A7566]" />
              <p className="mt-2 font-mono text-xs text-[#7A7566]">
                Select any exercise node in the 3D lattice.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
