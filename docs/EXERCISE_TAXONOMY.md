# Project: Rebirth — Exercise Taxonomy Specification (v1)

This document defines the biomechanical taxonomy for **Project: Rebirth**'s exercise library (the Armory). Its purpose is to give the recommendation engine—and future visual exploration tools—a rigorous model of **how exercises relate to one another**, moving beyond naive *"swap chest exercise for chest exercise"* matching.

This specification complements [TRAINING_DIRECTION_LOGIC.md](./TRAINING_DIRECTION_LOGIC.md), which determines **which muscle groups and proportions need priority**; this taxonomy determines **which specific movement patterns, swaps, and progressions best serve those priorities**.

---

## 1. Core Architecture: Domain Separation + Multi-Classification

Not every exercise solves the same training problem, so **Project: Rebirth** intentionally avoids shoehorning all movements into a single universal grid:

| Domain | Problem It Solves | Primary Taxonomy / Visualization |
| :--- | :--- | :--- |
| **`compound`** | Multi-joint force production, structural mass, systemic strength | **3-Plane Biomechanical Grid + Canonical Anchors** *(defined in this v1 spec)* |
| **`isolation`** | Targeted hypertrophy, weak-point symmetry, joint-specific tension | **Anatomical / Muscle-Group Map** *(v2 — leverages body regions & length-tension profiles rather than compound force vectors)* |
| **`conditioning`** | Energy systems, work capacity, speed, metabolic output | **Energy-System / Modality Matrix** *(v2 — aerobic vs. anaerobic, cyclic vs. ballistic)* |
| **`core`** | Trunk flexion, anti-extension, anti-rotation, spinal armor | **Trunk Function Matrix** *(v2)* |

### Multi-Domain Exercises (No False Binaries)

Exercises can belong to **more than one domain** when they genuinely bridge categories:

- **Kettlebell Swing** → `['conditioning', 'compound']`
  - Lives in the Conditioning taxonomy (ballistic anaerobic/metabolic work) **and** carries a valid coordinate on the Lower Body compound grid (`Y: -2` Hip-Dominant, `X1` Bilateral Coupled, `Z1` Free-Standing, modifier: `ballistic`).
- **Weighted Pull-Up / Push-Up** → `['compound']` *(with secondary trunk/core integration captured by Plane Z)*.

---

## 2. The 3-Plane Compound Model (Hybrid Anchor + Coordinate Space)

Compound exercises live in a **hybrid model**:

1. **3D Coordinate Space `(Y, X, Z)`** within a **Movement Family** (`upper_push`, `upper_pull`, `lower_body`)—enabling distance-based similarity and directional recommendation rules.
2. **Canonical Anchors ("Parents")** at key `Y` slots (typically the highest-loadability bilateral compound for that vector, e.g., *Flat Barbell Bench Press*, *Back Squat*, *Romanian Deadlift*)—giving users intuitive parent-child grouping while preserving exact biomechanical relationships.

```text
                      ▲  Plane Y: Force Vector / Joint-Dominance Continuum
                      │  (e.g. Dip -75° ◄── Flat 0° ──► Incline +30° ──► OHP +90°)
                      │
                      │         ╱  Plane Z: Stabilization & Kinetic Structure
                      │       ╱    (Z0 Braced ──► Z1 Free-Standing ──► Z2 Free-Body/CKC)
                      │     ╱
                      │   ╱
                      └──┴──────────────────────────────────────────►
                         Plane X: Path & Limb Freedom
                         (X0 Fixed ──► X1 Bilateral Coupled ──► X2 Bilateral Indep. ──► X3 Unilateral)
```

---

### Plane Y — Force Vector / Joint-Dominance Continuum *(Up / Down)*

Moving along **Plane Y** changes the **line of pull/push and regional muscle bias** while staying inside the same movement family.

#### Upper Push (`upper_push`)
| Y Coordinate | Vector Label | Canonical Anchor | Regional Emphasis |
| :---: | :--- | :--- | :--- |
| **`+2`** | Overhead (`+90°`) | Overhead Press | Anterior/medial delts, triceps, upper traps |
| **`+1`** | Incline (`+30°–45°`) | Incline Press | Clavicular (upper) pec, anterior delt, triceps |
| **`0`** | Horizontal (`0°`) | Flat Bench Press | Sternal (mid) pec, triceps, anterior delt |
| **`-1`** | Decline (`-15°–30°`) | Decline Press | Costal (lower) pec, triceps |
| **`-2`** | Downward (`-60°–90°`) | Parallel Bar Dip | Lower pec, triceps, anterior delt |

#### Upper Pull (`upper_pull`)
| Y Coordinate | Vector Label | Canonical Anchor | Regional Emphasis |
| :---: | :--- | :--- | :--- |
| **`+2`** | Vertical Pull (`+90°`) | Vertical Pull (Pull-Up / Pulldown) | Lats (width), teres major, elbow flexors |
| **`+1`** | High-to-Low Pull (`+45°`) | High-Angle Row / Pullover-Row | Lats, lower traps, rhomboids |
| **`0`** | Horizontal Pull (`0°`) | Horizontal Row | Mid-back thickness (rhomboids, mid-traps), rear delts, lats |
| **`-1`** | Low-to-High Pull (`-45°`) | Upright / High-Pull Row | Upper traps, rear/lateral delts |

#### Lower Body (`lower_body`) — *Knee-to-Hip Dominance Continuum*
| Y Coordinate | Vector Label | Canonical Anchor | Regional Emphasis |
| :---: | :--- | :--- | :--- |
| **`+2`** | Pure Knee-Dominant | Front Squat / Hack Squat | Quads (deep knee flexion, upright torso) |
| **`+1`** | Knee-Biased Compound | Back Squat | Quads + glutes + adductors |
| **`0`** | Balanced Knee / Hip | Trap Bar Deadlift / Lunge | Balanced quads, glutes, hamstrings |
| **`-1`** | Hip-Biased Compound | Conventional Deadlift | Posterior chain + moderate knee drive |
| **`-2`** | Pure Hip-Dominant (Hinge) | Romanian Deadlift (RDL) | Hamstrings, glutes, spinal erectors |

> **Where Lunge & Split-Squat Patterns Fit:** Lunges and split squats do not require a separate family. They occupy the **Unilateral (`X3`)** column along the Lower Body `Y` continuum—shifting along `Y` based on torso/shin angle (e.g., upright knee-over-toe Split Squat at `+1`, standard Walking Lunge / Bulgarian Split Squat at `0`, hip-hinged Reverse Lunge / Single-Leg RDL at `-1` to `-2`).

---

### Plane X — Path & Limb Freedom *(Lateral / Direct Variants)*

Moving along **Plane X** preserves the force vector (`Y`) while changing **implement constraint, stability demand, and loadability**. Raw `equipment` (`barbell`, `dumbbell`, `cable`, `machine`, `bodyweight`, `kettlebell`) remains its own independent field so X and Z never collide.

| Level | Label | Biomechanical Meaning | Examples |
| :---: | :--- | :--- | :--- |
| **`X0`** | **Fixed Path** | Machine/rail constrains bar path; lowest stability tax, highest local muscle isolation | Machine Chest Press, Smith Incline, Hack Squat, Leg Press |
| **`X1`** | **Bilateral Coupled** | Both limbs act on one rigid implement; highest absolute overload ceiling *(most Canonical Anchors)* | Barbell Bench, Standing BB OHP, Bent-Over BB Row, Back Squat, RDL, Trap Bar DL |
| **`X2`** | **Bilateral Independent** | Both limbs work simultaneously without rigid coupling; greater ROM, joint-friendly path, higher stabilizer demand | DB Bench, Incline DB Press, Chest-Supported DB Row, Push-Up, Pull-Up, Dip |
| **`X3`** | **Unilateral / Split** | Single primary working limb; exposes side-to-side asymmetries and adds anti-rotation / pelvic stability | Single-Arm DB Press, Single-Arm Row, Bulgarian Split Squat, Walking Lunge, Single-Leg RDL |

---

### Plane Z — Stabilization & Kinetic Structure *(Depth / Motor Recruitment)*

Moving along **Plane Z** changes **how the body supports the load and recruits stabilizers/trunk musculature**, even when the external force vector (`Y`) is identical.

| Level | Label | Biomechanical Meaning | Upper Push | Upper Pull | Lower Body |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **`Z0`** | **Externally Braced** | Torso/pelvis fixed against bench, pad, or seat; lowest spinal/systemic fatigue | Flat/Incline Bench, Seated OHP, Machine Press | Chest-Supported Row, Lat Pulldown | Leg Press, Hack Squat, Belt Squat |
| **`Z1`** | **Free-Standing Axial** | Body self-stabilizes against gravity under external load; high trunk bracing & axial CNS tax | Standing OHP, Push Press | Bent-Over Row, Pendlay Row | Back Squat, Front Squat, RDL, Deadlift, Split Squat, Lunge |
| **`Z2`** | **Free-Body / Calisthenic** | Body moves through space on fixed hands/feet; free-gliding scapulae & relative-strength motor pattern | Push-Up, Ring Push-Up, Dip, HSPU | Pull-Up, Chin-Up, Inverted Row | Pistol Squat, Nordic Curl, Sissy Squat |

---

### Modifiers & Bias Tags *(Micro-Variants Without Bending the 3 Planes)*

Variations that keep the exact same `(Y, X, Z)` coordinate—changing only grip, stance, or tempo—are represented via lightweight **modifier tags** rather than distorting the 3 planes:

- **Grip:** `close_grip` *(e.g., Close-Grip Bench → triceps bias)*, `wide_grip`, `supinated` *(Chin-Up → biceps/lower-lat bias)*, `neutral_grip`, `pronated`
- **Stance / Bar Position:** `sumo`, `high_bar`, `low_bar`, `heel_elevated`, `deficit`
- **Execution / Tempo:** `ballistic` *(e.g., Kettlebell Swing, Push Press)*, `paused`, `tempo_eccentric`

---

## 3. Concrete Walkthrough: The Pressing Cluster

Using the original design example anchored on **Flat Barbell Bench Press `(upper_push, Y:0, X1, Z0)`**:

| Exercise | Coordinates `(Y, X, Z)` | Delta from Flat BB Bench | Relationship |
| :--- | :--- | :--- | :--- |
| **Flat Barbell Bench Press** | `(0, X1, Z0)` | `(0, 0, 0)` | **Canonical Anchor** for Horizontal Push |
| **Flat Dumbbell Bench Press** | `(0, X2, Z0)` | `(0, +1, 0)` | **Lateral child** — identical vector & bracing, independent limb path |
| **Machine Chest Press** | `(0, X0, Z0)` | `(0, -1, 0)` | **Lateral child** — identical vector & bracing, fixed path for pure hypertrophy |
| **Push-Up** | `(0, X2, Z2)` | `(0, +1, +2)` | **Depth child** — same `0°` vector, shifts to free-scapula closed-chain & anterior-core bracing |
| **Incline Barbell Bench Press** | `(+1, X1, Z0)` | `(+1, 0, 0)` | **Vertical neighbor (+1)** — shifts vector up to `+30°–45°` upper-chest/delt bias |
| **Seated Barbell OHP** | `(+2, X1, Z0)` | `(+2, 0, 0)` | **Vertical neighbor (+2)** — pure vector shift to `+90°` vertical push |
| **Standing Barbell OHP** | `(+2, X1, Z1)` | `(+2, 0, +1)` | **Vertical + Depth shift** — `+90°` vector *plus* standing axial bracing |
| **Parallel Bar Dip** | `(-2, X2, Z2)` | `(-2, +1, +2)` | **Downward + Depth** — `-75°` downward vector in free-body closed chain |

---

## 4. Seed Armory Mapping (`shared/src/seed.ts`)

Mapping all 18 current seed exercises in [`shared/src/seed.ts`](../shared/src/seed.ts) to validate coverage:

### Compound Grid Assignments
| Exercise | Domains | Family | Anchor | Y | X | Z | Modifiers |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **Standing Overhead Press** | `compound` | `upper_push` | Overhead Press | `+2` | `X1` | `Z1` | — |
| **Incline Dumbbell Press** | `compound` | `upper_push` | Incline Press | `+1` | `X2` | `Z0` | — |
| **Barbell Bench Press** | `compound` | `upper_push` | Flat Bench Press | `0` | `X1` | `Z0` | — |
| **Weighted Pull-Up** | `compound` | `upper_pull` | Vertical Pull | `+2` | `X2` | `Z2` | `pronated` |
| **Chest-Supported Dumbbell Row** | `compound` | `upper_pull` | Horizontal Row | `0` | `X2` | `Z0` | — |
| **Back Squat** | `compound` | `lower_body` | Back Squat | `+1` | `X1` | `Z1` | — |
| **Romanian Deadlift** | `compound` | `lower_body` | Romanian Deadlift | `-2` | `X1` | `Z1` | — |
| **Kettlebell Swing** | `conditioning`, `compound` | `lower_body` | Romanian Deadlift | `-2` | `X1` | `Z1` | `ballistic` |

### Non-Compound Seed Exercises *(Deferred to v2 Domain Taxonomies)*
| Exercise | Domains | v2 Taxonomy Track |
| :--- | :--- | :--- |
| **Cable Lateral Raise** | `isolation` | Anatomical Map — Lateral Deltoid |
| **Incline Dumbbell Curl** | `isolation` | Anatomical Map — Biceps (lengthened bias) |
| **Cable Rope Triceps Pushdown** | `isolation` | Anatomical Map — Triceps (neutral/shortened bias) |
| **Standing Calf Raise** | `isolation` | Anatomical Map — Gastrocnemius (straight-knee) |
| **Seated Calf Raise** | `isolation` | Anatomical Map — Soleus (bent-knee) |
| **Plate Neck Curl** | `isolation` | Anatomical Map — Anterior Neck Flexors |
| **Neck Harness Extension** | `isolation` | Anatomical Map — Posterior Neck Extensors |
| **Hanging Leg Raise** | `core` | Trunk Function — Dynamic Spinal Flexion |
| **Sprint Intervals** | `conditioning` | Energy System — Anaerobic Alactic / Glycolytic |
| **Tempo / Zone 2 Run** | `conditioning` | Energy System — Aerobic Base / Threshold |

---

## 5. Recommendation Engine Operations

Because every compound exercise has `(family, Y, X, Z)`, future recommendation rules become explicit **vector operations** rather than ad-hoc muscle-group lookups:

| Recommendation Intent | Rule in `(Y, X, Z)` Space | Example |
| :--- | :--- | :--- |
| **1. Direct 1:1 Swap** *(equipment busy, joint irritation)* | Same `family`, `ΔY = 0`, `ΔZ = 0`, `|ΔX| = 1` | `Flat BB Bench (0, X1, Z0)` → `Flat DB Bench (0, X2, Z0)` or `Machine Press (0, X0, Z0)` |
| **2. Axial / Fatigue Deload** *(lower back or CNS cooked)* | Same `family`, `ΔY = 0`, step `Z1 → Z0` | `Bent-Over BB Row (0, X1, Z1)` → `Chest-Supported DB Row (0, X2, Z0)`<br>`Back Squat (+1, X1, Z1)` → `Hack Squat (+1, X0, Z0)` |
| **3. Travel / Bodyweight / Scapular-Health Swap** | Same `family`, `ΔY = 0`, step `Z → Z2` | `Flat BB Bench (0, X1, Z0)` → `Push-Up (0, X2, Z2)`<br>`Lat Pulldown (+2, X1, Z0)` → `Pull-Up (+2, X2, Z2)` |
| **4. Asymmetry / Stability Prescription** | Same `family`, `ΔY = 0`, step `X1/X2 → X3` | `Back Squat (+1, X1, Z1)` → `Bulgarian Split Squat (+1, X3, Z1)` |
| **5. Vector Gap Detection** *(paired with Biometric Directives)* | Inspect 14-day logged `Y` distribution per `family`; surface missing `Y` anchors | Chest lagging & 100% of logged pressing is `Y = 0` → recommend `Y = +1` (*Incline Press*) instead of another flat press |

---

## 6. Ongoing Classification & Ingestion Pipeline

Adding new exercises to the Armory should stay fast—never turning into a 10-field biomechanics form—while keeping the 3D coordinate space accurate as the library grows. **Project: Rebirth** uses a **4-layer classification pipeline**:

### Layer 1 — Deterministic Rule-Based Auto-Classifier *(Instant, Offline)*
A pure function in `shared/` (mirrored in Swift) infers first-pass coordinates the moment an exercise is created via Quick-Add or Bulk CSV Import:
- **Domains:** Single-joint keywords (`curl`, `extension`, `raise`, `fly`, `calf`, `neck`) → `isolation`; energy-system keywords (`sprint`, `run`, `bike`, `erg`, `swing`) → `conditioning` *(with `swing` multi-tagged `['conditioning', 'compound']`)*.
- **Family & Plane Y:** `overhead` / `ohp` → `upper_push (+2)`, `incline` → `+1`, `bench` / `push-up` → `0`, `decline` / `dip` → `-1` / `-2`; `pull-up` / `pulldown` → `upper_pull (+2)`, `row` → `0`; `front squat` / `hack` → `lower_body (+2)`, `squat` / `leg press` → `+1`, `lunge` / `trap bar` → `0`, `rdl` / `hinge` / `swing` → `-2`.
- **Plane X:** `single-arm` / `single-leg` / `split` / `lunge` / `bulgarian` → `X3`; `machine` / `smith` → `X0`; `barbell` / `trap bar` → `X1`; `dumbbell` / `kettlebell` / `rings` → `X2`.
- **Plane Z:** `seated` / `bench` / `chest-supported` / `machine` / `pulldown` / `leg press` → `Z0`; `standing` / `bent-over` / `squat` / `deadlift` / `rdl` / `lunge` → `Z1`; `push-up` / `pull-up` / `chin-up` / `dip` / `inverted` / `pistol` / `nordic` → `Z2`.
- **Modifiers:** `close-grip` / `narrow` → `close_grip`; `supinated` / `chin-up` → `supinated`; `sumo` → `sumo`; `paused` → `paused`; `swing` / `push press` / `clean` → `ballistic`.

### Layer 2 — AI Resolution Fallback *(Novel / Unusual Lift Names)*
For lifts that deterministic rules cannot classify cleanly (e.g., *Meadows Row*, *Z-Press*, *Zercher Squat*, *Landmine Viking Press*), a lightweight Supabase Edge Function (mirroring `resolve-food-text`) or Shield Assistant tool receives `{ name, equipment, cues }` plus this v1 rubric and returns strict JSON `{ domains, family, vectorY, freedomX, stabilizationZ, modifiers, rationale }` on demand or when local confidence is low.

### Layer 3 — Anchor-Relative & Spatial Authoring
Leveraging the hybrid model directly in the UI:
- **"Add Variant of [Anchor]":** Clone an existing Canonical Anchor (e.g., *Flat Barbell Bench*) and flip a single axis (`X1 → X2`, `Z0 → Z2`, or attach a modifier tag).
- **Spatial Lattice Creation:** Clicking an unoccupied `(Y, X, Z)` intersection in the 3D Taxonomy view pre-fills `family`, `Y`, `X`, and `Z` in Quick-Add.

### Layer 4 — Lightweight Human-in-the-Loop Verification
Each exercise carries a `taxonomySource: 'auto' | 'verified'` flag:
- Auto-classified exercises immediately appear in the 3D lattice with a subtle `AUTO` indicator.
- Editing any `(Y, X, Z)` coordinate or clicking **Confirm** in the Exercise detail editor promotes it to `verified`.

---

## 7. Isolation Taxonomy — Anatomical Sub-Region × Resistance Profile

While compound exercises strengthen a **movement pattern**, isolation exercises target a **specific muscle region**. Isolations are modeled by **2 core dimensions** (plus `equipment`) and visualized on a rotatable **3D Male Anatomy Figure**:

### Dimension 1 — Anatomical Target Region (`primaryRegion` + `secondaryRegions`)
Maps 1:1 to selectable muscle regions on the 3D male anatomy figure:
- **Shoulders:** `front_delt`, `side_delt`, `rear_delt`
- **Chest:** `upper_pec`, `mid_lower_pec`
- **Upper Back:** `upper_traps`, `mid_lower_traps`, `lats`
- **Biceps / Forearms:** `biceps_long_head`, `biceps_short_head`, `brachialis_forearms`
- **Triceps:** `triceps_long_head`, `triceps_lateral_medial`
- **Neck:** `neck_anterior`, `neck_posterior`, `neck_lateral`
- **Thighs:** `quads_rectus_femoris`, `hamstrings_knee_flexion`, `adductors`, `glute_medius`
- **Calves:** `calves_gastrocnemius` *(straight-knee)*, `calves_soleus` *(bent-knee)*

### Dimension 2 — Resistance Profile (`resistanceProfile`)
- **`lengthened`** — Peak tension in the deep stretch (*Incline DB Curl*, *Overhead Triceps Extension*, *Seated Leg Curl*, *Cable Lateral Raise*). Highest hypertrophy stimulus per set.
- **`mid_range`** — Peak tension near mid-ROM (*Barbell Curl*, *DB Lateral Raise*, *Lying Leg Curl*).
- **`shortened`** — Peak tension at peak contraction/lockout (*Cable Rope Pushdown*, *Concentration Curl*, *Pec Deck*). Lowest local fatigue, strong finisher.

---

## 8. Conditioning & Core Taxonomies

### Conditioning — Energy-System Spectrum × Joint Impact
Visualized as a **4 × 3 Energy-System × Impact Matrix** so aerobic/anaerobic polarization and lower-body recovery compatibility are immediately visible:
- **`energySystem`:** `aerobic_base` (Zone 2), `threshold` (Zone 3–4), `anaerobic_glycolytic` (30s–2m hard intervals / metcon), `anaerobic_alactic` (5–20s peak speed/power).
- **`impactLoad`:** `low_impact` *(bike, rower, sled)*, `moderate_impact` *(KB swing, rucking)*, `high_impact` *(sprints, outdoor running, plyos)*.

### Core / Trunk — 360° Trunk Armor Compass
Visualized as a **5-Spoke Trunk Armor Radar** to prevent flexion-only core work and cover posterior spinal armor:
- **`trunkFunction`:** `flexion` *(Hanging Leg Raise, Cable Crunch)*, `anti_extension` *(Ab Wheel, Hollow Hold)*, `extension` *(45° Back Extension, Jefferson Curl)*, `rotation_control` *(Pallof Press, Cable Woodchop)*, `lateral_carry` *(Suitcase Carry, Farmer's Walk, Side Plank)*.
- **`coreLoadType`:** `dynamic` vs. `isometric`.

---

## 9. Tracking Modes & Set Metrics *(Decoupling Load from Conditioning/Core)*

Forcing every exercise into `weightLbs × reps` breaks on runs, sprint intervals, isometric holds, and loaded carries. **Project: Rebirth** decouples **what an exercise is** (its domain taxonomy) from **how a set is logged** using a `trackingMode` field on `Exercise` backed by 4 optional measurement columns on `WorkoutSet` (`weightLbs`, `reps`, `durationSeconds`, `distanceMeters`):

| `trackingMode` | Logger Inputs | Progression / PR Metric | Examples |
| :--- | :--- | :--- | :--- |
| **`weight_reps`** *(default)* | `Weight (lbs)` · `Reps` | e1RM / Tonnage | Bench Press, Back Squat, RDL, Kettlebell Swing, Curls |
| **`bodyweight_reps`** | `Reps` · `+Added Wt (opt)` | Total Reps / Added Load | Push-Up, Weighted Pull-Up, Dip, Hanging Leg Raise |
| **`time_distance`** | `Duration` · `Distance (opt)` | Pace / Distance / Total Time | Tempo / Zone 2 Run, Sprint Intervals, Rower, Swim |
| **`time_only`** | `Duration` | Longest Hold / Work Time | Plank, Hollow Hold, Dead Hang, Bike Repeats |
| **`load_carry`** | `Weight (lbs)` · `Distance` or `Duration` | Load × Distance (or Time) | Farmer's Walk, Suitcase Carry, Heavy Sled Push, Ruck |

---

## 10. Interactive Visualizations (`web/`)

- **Compound 3D Lattice** ([`Taxonomy3DExplorer.tsx`](../web/src/components/Taxonomy3DExplorer.tsx)): Free 3D orbit + plane snaps (`3D Iso`, `XY`, `YZ`, `XZ`), Canonical Anchor octahedra, and color-coded `(ΔY, ΔX, ΔZ)` relationship edges.
- **Isolation 3D Male Anatomy Figure** ([`IsolationAnatomy3D.tsx`](../web/src/components/IsolationAnatomy3D.tsx)): Rotatable, zoomable Z-Anatomy / BodyParts3D ecorché mesh with 21 clickable muscle-head regions, camera presets, `Armory Heat` overlay, and resistance-profile gap detection.
- **Conditioning Matrix & Core Armor Compass** ([`ConditioningCoreExplorer.tsx`](../web/src/components/ConditioningCoreExplorer.tsx)): Interactive 4 × 3 Energy-System × Impact Matrix (with recovery-safe swaps and `trackingMode` previews) and 360° 4-Quadrant Trunk Armor Radar.

---

## 11. Unified Schema Sketch *(Draft — Not Yet Implemented)*

When we are ready to wire this into [`shared/src/types.ts`](../shared/src/types.ts), Swift models, and Supabase, all 4 domains and tracking modes attach cleanly as optional structured metadata:

```ts
export type ExerciseDomain = 'compound' | 'isolation' | 'core' | 'conditioning';
export type TaxonomySource = 'auto' | 'verified';
export type TrackingMode =
  | 'weight_reps'
  | 'bodyweight_reps'
  | 'time_distance'
  | 'time_only'
  | 'load_carry';

export type MovementFamily = 'upper_push' | 'upper_pull' | 'lower_body';
export type PathFreedomAxis = 0 | 1 | 2 | 3; // X0 Fixed .. X3 Unilateral
export type StabilizationAxis = 0 | 1 | 2;   // Z0 Braced, Z1 Free-Standing, Z2 Free-Body

export interface CompoundCoordinates {
  family: MovementFamily;
  anchorId: string;
  vectorY: -2 | -1 | 0 | 1 | 2;
  freedomX: PathFreedomAxis;
  stabilizationZ: StabilizationAxis;
  modifiers?: string[];
}

export type ResistanceProfile = 'lengthened' | 'mid_range' | 'shortened';

export interface IsolationMetadata {
  primaryRegion: string;       // e.g. 'side_delt', 'biceps_long_head', 'calves_soleus'
  secondaryRegions?: string[];
  resistanceProfile: ResistanceProfile;
}

export type EnergySystem = 'aerobic_base' | 'threshold' | 'anaerobic_glycolytic' | 'anaerobic_alactic';
export type ImpactLoad = 'low_impact' | 'moderate_impact' | 'high_impact';

export interface ConditioningMetadata {
  energySystem: EnergySystem;
  impactLoad: ImpactLoad;
}

export type TrunkFunction =
  | 'flexion'
  | 'anti_extension'
  | 'extension'
  | 'rotation_control'
  | 'lateral_carry';
export type CoreLoadType = 'dynamic' | 'isometric';

export interface CoreMetadata {
  trunkFunction: TrunkFunction;
  loadType: CoreLoadType;
}

// Added to Exercise:
// aliases?: string[];          // Lookup & import-dedup synonyms (e.g. ['OHP', 'Military Press'])
// trackingMode?: TrackingMode; // defaults to 'weight_reps'
// domains?: ExerciseDomain[];
// compound?: CompoundCoordinates | null;
// isolation?: IsolationMetadata | null;
// conditioning?: ConditioningMetadata | null;
// core?: CoreMetadata | null;
// taxonomySource?: TaxonomySource | null;

// Added to WorkoutSet (nullable alongside weightLbs & reps):
// durationSeconds?: number | null;
// distanceMeters?: number | null;
```
