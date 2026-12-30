import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { Flame, RotateCcw, Sparkles, Target } from 'lucide-react';
import { useStore } from '../lib/store';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';
import { computeRecentSetsByExerciseId } from '../lib/taxonomyPrototype';
import {
  ANATOMICAL_REGIONS,
  ISOLATION_CATALOG,
  matchIsolationArmoryExercise,
  RESISTANCE_PROFILE_META,
  type AnatomicalRegionId,
  type AnatomyCameraFocus,
  type IsolationCatalogItem,
  type ResistanceProfile,
} from '../lib/isolationPrototype';

type AnatomyViewPreset = 'hero' | 'front' | 'back' | 'upper' | 'lower';

const VIEW_PRESETS: Record<
  AnatomyViewPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: { label: '3/4 Hero', pos: [2.2, 0.55, 4.3], target: [0, 0.1, 0] },
  front: { label: 'Front', pos: [0, 0.25, 4.9], target: [0, 0.1, 0] },
  back: { label: 'Back', pos: [0, 0.25, -4.9], target: [0, 0.1, 0] },
  upper: { label: 'Upper', pos: [1.2, 1.2, 2.7], target: [0, 0.95, 0] },
  lower: { label: 'Lower', pos: [1.3, -0.85, 3.0], target: [0, -1.0, 0] },
};

const VIEW_PRESET_OPTIONS: SegmentedOption<AnatomyViewPreset>[] = (
  Object.keys(VIEW_PRESETS) as AnatomyViewPreset[]
).map((preset) => ({
  value: preset,
  label: VIEW_PRESETS[preset].label,
}));

const FOCUS_TO_CAMERA: Record<
  AnatomyCameraFocus,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: VIEW_PRESETS.hero,
  front_upper: { pos: [0.85, 1.15, 2.85], target: [0, 0.95, 0] },
  back_upper: { pos: [-0.85, 1.15, -2.85], target: [0, 0.95, 0] },
  front_lower: { pos: [0.85, -0.85, 3.0], target: [0, -1.0, 0] },
  back_lower: { pos: [-0.85, -0.85, -3.0], target: [0, -1.0, 0] },
};

/**
 * Maps Z-Anatomy / BodyParts3D mesh names to our 21 isolation anatomical regions.
 */
function classifyZAnatomyMeshName(rawName: string): AnatomicalRegionId | null {
  const n = rawName.toLowerCase();

  // Exclude non-muscle connective overlays (bursae, fascia, sheaths)
  if (n.includes('bursa') || n.includes('fascia') || n.includes('sheath') || n.includes('retinaculum')) {
    return null;
  }

  // Deltoids (3 distinct heads)
  if (n.includes('clavicular part of deltoid')) return 'front_delt';
  if (n.includes('acromial part of deltoid')) return 'side_delt';
  if (n.includes('scapular spinal part of deltoid')) return 'rear_delt';

  // Pectoralis Major (clavicular vs sternocostal/abdominal)
  if (n.includes('clavicular head of pectoralis major')) return 'upper_pec';
  if (
    n.includes('sternocostal head of pectoralis major') ||
    n.includes('abdominal part of pectoralis major')
  ) {
    return 'mid_lower_pec';
  }

  // Upper Back & Lats
  if (n.includes('descending part of trapezius')) return 'upper_traps';
  if (
    n.includes('transverse part of trapezius') ||
    n.includes('ascending part of trapezius') ||
    n.includes('rhomboid')
  ) {
    return 'mid_lower_traps';
  }
  if (n.includes('latissimus dorsi') || n.includes('teres major')) return 'lats';

  // Neck
  if (n.includes('sternocleidomastoid')) return 'neck_anterior';
  if (n.includes('splenius') || n.includes('semispinalis capitis')) return 'neck_posterior';

  // Biceps & Forearms
  if (n.includes('long head of biceps brachii')) return 'biceps_long_head';
  if (n.includes('short head of biceps brachii')) return 'biceps_short_head';
  if (
    n.includes('brachialis') ||
    n.includes('brachioradialis') ||
    n.includes('flexor carpi') ||
    n.includes('extensor carpi') ||
    n.includes('pronator teres')
  ) {
    return 'brachialis_forearms';
  }

  // Triceps
  if (n.includes('long head of triceps brachii')) return 'triceps_long_head';
  if (
    n.includes('lateral head of triceps brachii') ||
    n.includes('medial head of triceps brachii')
  ) {
    return 'triceps_lateral_medial';
  }

  // Thighs & Glutes
  if (n.includes('rectus femoris') || n.includes('vastus ')) return 'quads_rectus_femoris';
  if (
    n.includes('biceps femoris') ||
    n.includes('semitendinosus') ||
    n.includes('semimembranosus')
  ) {
    return 'hamstrings_knee_flexion';
  }
  if (
    n.includes('adductor magnus') ||
    n.includes('adductor longus') ||
    n.includes('adductor brevis') ||
    n.includes('gracilis') ||
    n.includes('pectineus')
  ) {
    return 'adductors';
  }
  if (n.includes('gluteus medius') || n.includes('gluteus maximus') || n.includes('gluteus minimus')) {
    return 'glute_medius';
  }

  // Calves (Gastrocnemius vs Soleus)
  if (n.includes('gastrocnemius')) return 'calves_gastrocnemius';
  if (n.includes('soleus')) return 'calves_soleus';

  return null;
}

function shouldHideOverlayMesh(rawName: string): boolean {
  const n = rawName.toLowerCase();
  return (
    n.includes('fascia') ||
    n.includes('bursa') ||
    n.includes('sheath') ||
    n.includes('aponeurosis') ||
    n.includes('retinaculum')
  );
}

function formatCleanMuscleName(rawName: string): string {
  return rawName
    .replace(/\.[lr]\.\d+$/i, '')
    .replace(/\.\d+$/i, '')
    .replace(/[()]/g, '')
    .trim();
}

export function IsolationAnatomy3D() {
  const { data } = useStore();

  const [selectedRegion, setSelectedRegion] = useState<AnatomicalRegionId>('side_delt');
  const [selectedIsoId, setSelectedIsoId] = useState<string | null>('iso-cable-lat-raise');
  const [heatMode, setHeatMode] = useState<boolean>(false);
  const [viewPreset, setViewPreset] = useState<AnatomyViewPreset>('hero');
  const [hoveredInfo, setHoveredInfo] = useState<{
    regionId: AnatomicalRegionId;
    meshLabel: string;
  } | null>(null);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadProgress, setLoadProgress] = useState<number>(0);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const hoveredRegionRef = useRef<AnatomicalRegionId | null>(null);
  hoveredRegionRef.current = hoveredInfo?.regionId ?? null;

  const meshesByRegionRef = useRef<Map<AnatomicalRegionId, THREE.Mesh[]>>(new Map());
  const [modelLoadedTick, setModelLoadedTick] = useState(0);

  const recentSetsByExId = useMemo(
    () => computeRecentSetsByExerciseId(data.sessions, 14),
    [data.sessions]
  );

  const armoryByIsoId = useMemo(() => {
    const map = new Map<string, { exerciseId: string; recentSets: number }>();
    for (const item of ISOLATION_CATALOG) {
      const matched = matchIsolationArmoryExercise(item, data.exercises);
      if (matched) {
        map.set(item.id, {
          exerciseId: matched.id,
          recentSets: recentSetsByExId.get(matched.id) ?? 0,
        });
      }
    }
    return map;
  }, [data.exercises, recentSetsByExId]);

  const armoryCoveredRegions = useMemo(() => {
    const set = new Set<AnatomicalRegionId>();
    for (const item of ISOLATION_CATALOG) {
      if (armoryByIsoId.has(item.id)) {
        set.add(item.primaryRegion);
      }
    }
    return set;
  }, [armoryByIsoId]);

  const selectedIso = useMemo(
    () => ISOLATION_CATALOG.find((i) => i.id === selectedIsoId) ?? null,
    [selectedIsoId]
  );

  const secondaryHighlightRegions = useMemo(() => {
    if (!selectedIso?.secondaryRegions) return new Set<AnatomicalRegionId>();
    return new Set<AnatomicalRegionId>(selectedIso.secondaryRegions);
  }, [selectedIso]);

  const regionExercises = useMemo(() => {
    return ISOLATION_CATALOG.filter(
      (i) => i.primaryRegion === selectedRegion || i.secondaryRegions?.includes(selectedRegion)
    );
  }, [selectedRegion]);

  const regionMeta = ANATOMICAL_REGIONS[selectedRegion];

  const coveredProfilesForRegion = useMemo(() => {
    const covered = new Set<ResistanceProfile>();
    for (const item of regionExercises) {
      if (item.primaryRegion === selectedRegion && armoryByIsoId.has(item.id)) {
        covered.add(item.resistanceProfile);
      }
    }
    return covered;
  }, [regionExercises, selectedRegion, armoryByIsoId]);

  function flyToPreset(preset: AnatomyViewPreset) {
    setViewPreset(preset);
    const p = VIEW_PRESETS[preset];
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
  }

  function selectRegionAndFocus(regionId: AnatomicalRegionId, isoId?: string | null) {
    setSelectedRegion(regionId);
    if (isoId !== undefined) {
      setSelectedIsoId(isoId);
    } else {
      const firstPrimary = ISOLATION_CATALOG.find((i) => i.primaryRegion === regionId);
      setSelectedIsoId(firstPrimary?.id ?? null);
    }
    const focus = FOCUS_TO_CAMERA[ANATOMICAL_REGIONS[regionId].cameraFocus];
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...focus.pos),
      target: new THREE.Vector3(...focus.target),
    };
  }

  // Three.js Scene + Z-Anatomy GLB Loader
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B0E0B');
    scene.fog = new THREE.FogExp2('#0B0E0B', 0.04);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(...VIEW_PRESETS.hero.pos);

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
    controls.minDistance = 1.6;
    controls.maxDistance = 9.0;
    controls.target.set(...VIEW_PRESETS.hero.target);

    const onControlStart = () => {
      cameraGoalRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Tactical SSR Studio Lighting (reveals anatomical fiber contours cleanly)
    scene.add(new THREE.AmbientLight('#EDE4CE', 0.65));
    const keyLight = new THREE.DirectionalLight('#E6F9FF', 1.35);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);
    const backRim = new THREE.DirectionalLight('#38BDF8', 0.95);
    backRim.position.set(-4, 4, -5);
    scene.add(backRim);
    const warmFill = new THREE.DirectionalLight('#C5A059', 0.55);
    warmFill.position.set(-5, -1, 3);
    scene.add(warmFill);

    // Pedestal rings under feet
    const pedestalMat = new THREE.LineBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.24,
    });
    for (const r of [0.85, 1.35, 1.85]) {
      const ringPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(Math.cos(a) * r, -2.18, Math.sin(a) * r));
      }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), pedestalMat));
    }

    // Load Z-Anatomy muscular.glb with local Draco decoder
    const pickableMeshes: THREE.Mesh[] = [];
    const regionMap = new Map<AnatomicalRegionId, THREE.Mesh[]>();
    meshesByRegionRef.current = regionMap;

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    const baseUnmappedMat = new THREE.MeshStandardMaterial({
      color: '#1C241E',
      emissive: '#0B100C',
      emissiveIntensity: 0.2,
      roughness: 0.62,
      metalness: 0.15,
    });

    setLoadStatus('loading');
    setLoadProgress(0);

    gltfLoader.load(
      '/models/muscular.glb',
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;

        // Classify meshes & hide outer connective overlays (fascia/bursae/sheaths)
        root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const meshName = obj.name || obj.parent?.name || '';

          if (shouldHideOverlayMesh(meshName)) {
            obj.visible = false;
            return;
          }

          const regionId = classifyZAnatomyMeshName(meshName);
          if (regionId) {
            obj.material = new THREE.MeshStandardMaterial({
              color: '#344237',
              emissive: '#101812',
              emissiveIntensity: 0.3,
              roughness: 0.42,
              metalness: 0.18,
            });
            obj.userData = {
              regionId,
              meshLabel: formatCleanMuscleName(meshName),
            };
            pickableMeshes.push(obj);
            const list = regionMap.get(regionId) ?? [];
            list.push(obj);
            regionMap.set(regionId, list);
          } else {
            obj.material = baseUnmappedMat;
          }
        });

        // Normalize bounding box to fit height ~4.35 units, standing on Y = -2.18
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 4.35 / maxDim;
        root.scale.setScalar(scale);

        // Recompute bounds after scaling and center cleanly on pedestal
        const scaledBox = new THREE.Box3().setFromObject(root);
        const scaledCenter = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        root.position.x -= scaledCenter.x;
        root.position.z -= scaledCenter.z;
        root.position.y -= scaledBox.min.y + 2.18;

        scene.add(root);
        setLoadStatus('ready');
        setModelLoadedTick((t) => t + 1);
      },
      (progress) => {
        if (cancelled) return;
        if (progress.total > 0) {
          setLoadProgress(Math.min(99, Math.round((progress.loaded / progress.total) * 100)));
        }
      },
      (err) => {
        if (cancelled) return;
        console.error('Failed to load muscular.glb:', err);
        setLoadStatus('error');
      }
    );

    // Raycasting Hover & Click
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
      if (pickableMeshes.length === 0) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length > 0) {
        const { regionId, meshLabel } = hits[0].object.userData as {
          regionId: AnatomicalRegionId;
          meshLabel: string;
        };
        renderer.domElement.style.cursor = 'pointer';
        if (hoveredRegionRef.current !== regionId) {
          setHoveredInfo({ regionId, meshLabel });
        }
      } else {
        renderer.domElement.style.cursor = 'grab';
        if (hoveredRegionRef.current !== null) {
          setHoveredInfo(null);
        }
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moved > 6 || pickableMeshes.length === 0) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length > 0) {
        const { regionId } = hits[0].object.userData as { regionId: AnatomicalRegionId };
        selectRegionAndFocus(regionId);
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
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (cameraGoalRef.current) {
        camera.position.lerp(cameraGoalRef.current.pos, 0.09);
        controls.target.lerp(cameraGoalRef.current.target, 0.09);
        if (
          camera.position.distanceTo(cameraGoalRef.current.pos) < 0.03 &&
          controls.target.distanceTo(cameraGoalRef.current.target) < 0.03
        ) {
          camera.position.copy(cameraGoalRef.current.pos);
          controls.target.copy(cameraGoalRef.current.target);
          cameraGoalRef.current = null;
        }
      }
      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      dracoLoader.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // Reactive highlight updates when selected region, hover, or Armory Heat changes
  useEffect(() => {
    const map = meshesByRegionRef.current;
    if (map.size === 0) return;

    const hoveredRegion = hoveredInfo?.regionId ?? null;

    for (const [regionId, meshes] of map.entries()) {
      const isSelected = regionId === selectedRegion;
      const isSecondary = secondaryHighlightRegions.has(regionId);
      const isHovered = regionId === hoveredRegion;
      const inArmoryHeat = heatMode && armoryCoveredRegions.has(regionId);

      let color = '#344237';
      let emissive = '#101812';
      let intensity = 0.28;

      if (isSelected) {
        color = '#67E8F9';
        emissive = '#38BDF8';
        intensity = 0.9;
      } else if (isSecondary) {
        color = '#E2C07A';
        emissive = '#C5A059';
        intensity = 0.65;
      } else if (isHovered) {
        color = '#94D8F8';
        emissive = '#38BDF8';
        intensity = 0.45;
      } else if (inArmoryHeat) {
        color = '#38BDF8';
        emissive = '#0E3A4D';
        intensity = 0.68;
      }

      for (const mesh of meshes) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.color.set(color);
        mat.emissive.set(emissive);
        mat.emissiveIntensity = intensity;
      }
    }
  }, [
    selectedRegion,
    secondaryHighlightRegions,
    hoveredInfo,
    heatMode,
    armoryCoveredRegions,
    modelLoadedTick,
  ]);

  return (
    <div className="space-y-4">
      {/* Top Control Bar */}
      <div className="ssr-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5">
        <SegmentedControl
          options={VIEW_PRESET_OPTIONS}
          value={viewPreset}
          onChange={flyToPreset}
          surface="inset"
          aria-label="Anatomy camera angle"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHeatMode((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[10px] uppercase transition cursor-pointer ${
              heatMode
                ? 'border-[#38BDF8]/50 bg-[#0E3A4D]/75 text-[#67E8F9]'
                : 'border-[#2E382E] bg-[#0E110E] text-[#B3AA95] hover:text-[#EDE4CE]'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Armory Heat ({armoryCoveredRegions.size}/{Object.keys(ANATOMICAL_REGIONS).length})
          </button>
        </div>
      </div>

      {/* 3D Figure + Right Tactical Dossier */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 3D Anatomy Viewport */}
        <div className="ssr-card relative min-w-0 overflow-hidden rounded-xl lg:col-span-8">
          <div className="pointer-events-none absolute left-3.5 top-3 z-20 flex flex-wrap items-center gap-2">
            <span className="rounded border border-[#38BDF8]/35 bg-[#0E110E]/85 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-[#67E8F9]">
              SECTOR // ISOLATION ANATOMY
            </span>
            <span className="rounded border border-[#2E382E] bg-[#0E110E]/80 px-2 py-0.5 font-mono text-[10px] text-[#7A7566]">
              DRAG TO ROTATE // SCROLL TO ZOOM // CLICK MUSCLE HEAD
            </span>
          </div>

          {loadStatus === 'loading' && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0B0E0B]/80">
              <p className="font-mono text-xs uppercase tracking-widest text-[#67E8F9] animate-pulse">
                Loading Anatomical Ecorché Mesh{loadProgress > 0 ? ` (${loadProgress}%)` : '...'}
              </p>
              <p className="mt-1 font-mono text-[10px] text-[#7A7566]">
                Z-Anatomy // Draco-compressed 3D muscular atlas
              </p>
            </div>
          )}

          {loadStatus === 'error' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0B0E0B]/90 px-6 text-center">
              <p className="font-mono text-xs uppercase text-[#FCA5A5]">
                Failed to load /models/muscular.glb
              </p>
              <p className="mt-1 font-mono text-[10px] text-[#7A7566]">
                Verify web/public/models/muscular.glb and web/public/draco/ are present.
              </p>
            </div>
          )}

          {hoveredInfo && (
            <div className="pointer-events-none absolute bottom-14 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-[#38BDF8]/50 bg-[#0E110E]/92 px-3 py-1 text-center shadow-lg">
              <p className="font-mono text-[11px] font-semibold text-[#67E8F9]">
                {ANATOMICAL_REGIONS[hoveredInfo.regionId].label}
              </p>
              <p className="font-mono text-[9px] text-[#B3AA95]">{hoveredInfo.meshLabel}</p>
            </div>
          )}

          <button
            type="button"
            onClick={() => flyToPreset('hero')}
            className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-lg border border-[#2E382E] bg-[#0E110E]/85 px-2.5 py-1 font-mono text-[10px] uppercase text-[#B3AA95] transition hover:border-[#38BDF8]/50 hover:text-[#67E8F9] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>

          <div className="relative h-[540px] w-full select-none">
            <div ref={mountRef} className="h-full w-full" />
          </div>

          {/* Bottom Legend + CC BY-SA Attribution */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2E382E] bg-[#0E110E]/90 px-4 py-2.5 font-mono text-[10px] text-[#B3AA95]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
                Primary Target
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#C5A059]" />
                Secondary Synergy
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#344237] border border-[#526355]" />
                Selectable Muscle
              </span>
            </div>
            <span className="text-[9px] text-[#7A7566]">
              3D Mesh: Z-Anatomy / BodyParts3D (CC BY-SA 4.0)
            </span>
          </div>
        </div>

        {/* Right Inspector Dossier */}
        <div className="ssr-card flex h-[584px] min-w-0 flex-col rounded-xl p-4 lg:col-span-4">
          <div className="border-b border-[#2E382E] pb-3">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded border border-[#38BDF8]/40 bg-[#0E3A4D]/60 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#67E8F9]">
                {regionMeta.group} · {regionMeta.side}
              </span>
              {armoryCoveredRegions.has(selectedRegion) ? (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#4ADE80]">
                  <Sparkles className="h-3 w-3" /> Covered in Armory
                </span>
              ) : (
                <span className="font-mono text-[10px] text-[#C5A059]">Uncovered Region</span>
              )}
            </div>

            <h2 className="mt-1.5 font-[Oswald] text-xl font-bold uppercase tracking-wide text-[#EDE4CE]">
              {regionMeta.label}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#B3AA95]">
              {regionMeta.silhouetteNote}
            </p>

            {/* Resistance Profile Coverage Strip */}
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {(['lengthened', 'mid_range', 'shortened'] as ResistanceProfile[]).map((prof) => {
                const meta = RESISTANCE_PROFILE_META[prof];
                const isCovered = coveredProfilesForRegion.has(prof);
                return (
                  <div
                    key={prof}
                    className={`rounded-lg border p-2 ${
                      isCovered
                        ? meta.badgeClass
                        : 'border-[#2E382E] bg-[#0E110E] text-[#7A7566]'
                    }`}
                  >
                    <p className="font-mono text-[9px] uppercase">{meta.short}</p>
                    <p className="mt-0.5 font-mono text-[10px] font-semibold">
                      {isCovered ? 'ARMORY ✓' : 'OPEN'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Isolations Targeting This Region (Zero Hover Deadspace per DESIGN.md) */}
          <div className="mt-3 flex-1 overflow-y-auto pr-1">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B3AA95]">
                Targeted Isolations
              </span>
              <span className="font-mono text-[10px] text-[#7A7566]">
                {regionExercises.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {regionExercises.map((item: IsolationCatalogItem) => {
                const active = selectedIsoId === item.id;
                const isPrimary = item.primaryRegion === selectedRegion;
                const profMeta = RESISTANCE_PROFILE_META[item.resistanceProfile];
                const armoryInfo = armoryByIsoId.get(item.id);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectRegionAndFocus(item.primaryRegion, item.id)}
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
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] ${profMeta.badgeClass}`}
                      >
                        {profMeta.short}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
                      <span className="text-[#7A7566] uppercase">{item.equipment}</span>
                      {!isPrimary && (
                        <span className="rounded border border-[#C5A059]/40 bg-[#3D3118]/50 px-1 text-[#E2C07A]">
                          secondary
                        </span>
                      )}
                      {armoryInfo && (
                        <span className="text-[#67E8F9]">
                          · IN ARMORY
                          {armoryInfo.recentSets > 0 ? ` (${armoryInfo.recentSets} sets/14d)` : ''}
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-[11px] leading-snug text-[#7A7566]">{item.notes}</p>
                  </button>
                );
              })}

              {regionExercises.length === 0 && (
                <div className="rounded-lg border border-dashed border-[#2E382E] p-4 text-center">
                  <Target className="mx-auto h-5 w-5 text-[#7A7566]" />
                  <p className="mt-1.5 font-mono text-[11px] text-[#7A7566]">
                    No catalog isolations mapped to this region yet.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
