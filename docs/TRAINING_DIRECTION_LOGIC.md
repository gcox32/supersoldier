# Project: Rebirth — Biometric Training Direction & Leverage Logic

This document summarizes how **Project: Rebirth** translates body measurements into ranked training priorities, matches them against recent workout volume, and selects the highest-leverage exercises from the Armory—serving the north-star standard defined in [`PHILOSOPHY.md`](./PHILOSOPHY.md).

All logic runs identically in TypeScript ([`shared/src/biometrics.ts`](../shared/src/biometrics.ts)) and Swift ([`ios/ProjectRebirth/Models/BiometricsEngine.swift`](../ios/ProjectRebirth/Models/BiometricsEngine.swift)).

---

## 1. End-to-End Pipeline

```text
Timestamped Readings ──► Ratios & Target Gaps ──► Tiered Visual-Impact Ranking (Top 2)
                                                               │
14-Day Workout Sets  ──► Weekly Volume Check  ─────────────────┤
                                                               ▼
Armory Exercises     ──► Leverage-Ranked Matching ──► Training Prescriptions & Priority Templates
```

---

## 2. Proportion & Density Gauges Tracked

| Ratio / Gauge | Formula | Optimal Band | Center Target | Notes |
| --- | --- | --- | --- | --- |
| **Waist-to-Height (WHtR)** | `waist / height` | `0.43 – 0.47` *(or `maxWhtr`)* | `0.45` | Primary leanness gauge (`> maxWhtr` / `0.47` or `BF% > 16%` triggers mini-cut) |
| **Lean Density (FFMI)** | `LBM / height²` *(norm 1.80m)* | `22.0 – 23.5` *(male)*<br>`18.0 – 19.5` *(female)* | `22.8` *(M)*<br>`18.8` *(F)* | Prevents the "skinny-proportional" blind spot; low FFMI on a lean waist (`WHtR ≤ 0.46`, `BF% ≤ 14.5%`) triggers `lean_bulk` |
| **Shoulder-to-Waist (φ)** | `shoulders / waist` | `1.60 – 1.64` | `1.618` | Heroic V-taper anchor |
| **Chest-to-Waist** | `chest / waist` | `1.35 – 1.42` | `1.38` | Upper-torso fullness |
| **Arms-to-Waist** | `arms / waist` | `0.48 – 0.52` | `0.50` | Upper-arm balance |
| **Thighs-to-Waist** | `thighs / waist` | `0.72 – 0.78` | `0.75` | Lower-body athletic base |
| **Calves-to-Arms** | `calves / arms` | `0.95 – 1.00` | `0.98` | Lower-leg symmetry check |
| **Neck-to-Arms** | `neck / arms` | `0.95 – 1.00` | `0.98` | Upper-frame / collar symmetry check |

---

## 3. Muscle Group Priority Logic (Tiered + Visual-Impact Weighting)

Not all lagging measurements carry equal visual leverage for a superhero silhouette. Training directives are ranked in two steps:

1. **Tier precedence:** **Tier 1 (Primary Structural Silhouette)** always takes precedence over **Tier 2 (Finishing Symmetry)**. Tier 2 areas (`neck`, `calves`) only enter the top 2 focus slots when fewer than 2 Tier 1 areas are lagging.
2. **Weighted gap score:** Within each tier, candidates are ordered by:
   ```text
   weightedScore = max(targetGapPct, ratioGapPct) × visualWeight
   ```
   The **top 2** lagging directives are surfaced.

### Directive Rules & Weights

Fallback structural inch targets anchor to your **frame's reference waist** (`referenceWaist = height × 0.445`, falling back to current `waist` only if height is missing). This prevents a very slim waist from under-calling needed muscle mass on a taller frame, and prevents temporary waist bloat from inflating upper-body targets, while live proportion ratios still divide by your actual waist.

| Tier | Biometric | Visual Weight | Target Fallback (if no custom target) | Trigger Condition | Mapped `MuscleGroup`s |
| --- | --- | --- | --- | --- | --- |
| **Tier 1** | **Shoulders** | `1.50×` | `referenceWaist × 1.618` | `shoulders / waist < 1.50` OR `> 1.0"` below target | `shoulders`, `back` |
| **Tier 1** | **Chest** | `1.25×` | `referenceWaist × 1.38` | `chest / waist < 1.30` OR `> 1.0"` below target | `chest` |
| **Tier 1** | **Thighs** | `1.10×` | `referenceWaist × 0.75` | `thighs / waist < 0.70` OR `> 1.0"` below target | `quads`, `hamstrings`, `glutes` |
| **Tier 1** | **Arms** | `1.00×` | `wrist × 2.5` → `referenceWaist × 0.50` | `arms / waist < 0.46` OR `> 0.5"` below target | `biceps`, `triceps` |
| **Tier 2** | **Neck** | `0.65×` | `arms × 0.98` → `wrist × 2.45` | `neck / arms < 0.92` OR `> 0.5"` below target | `neck` |
| **Tier 2** | **Calves** | `0.45×` | `arms × 0.98` → `wrist × 2.5` → `referenceWaist × 0.50` | `calves / arms < 0.92` OR `> 0.5"` below target | `calves` |

---

## 4. 14-Day Volume Cross-Check

`computeWeeklySetsByMuscle()` inspects all completed, non-warmup sets logged in the last **14 days**:
- Primary `muscleGroup` receives **`+1.0` set**.
- Each `secondaryMuscles` entry receives **`+0.5` set**.
- Totals are divided by `2` weeks to produce `sets/wk`.
- When a lagging directive's mapped muscle groups total **`< 8.0 sets/wk`**, its rationale flags a **clear volume deficit**.

---

## 5. Exercise Leverage Ranking Logic

For each active training directive, `computeTrainingPrescriptions()` matches exercises in the Armory whose primary or secondary muscle overlaps `targetMuscleGroups` and sorts them in this exact order:

1. **Primary vs. Secondary Match:** Exercises where the lagging muscle is the **primary** `muscleGroup` always rank ahead of secondary-only matches.
2. **Silhouette Leverage Tier (`leverageTier`):**
   - `apex` (**Apex Leverage**, score `3`) — Highest-leverage builders for silhouette proportions & hypertrophy.
   - `high` (**High Leverage**, score `2`) — Strong foundational or secondary builders.
   - `standard` (**Standard**, score `1`, default if unset) — General accessories, conditioning, or unrated movements.
3. **Equipment Tie-Breaker:** `barbell (3)` → `dumbbell (2)` → `cable / bodyweight (1)` → `machine / other (0)`.

The **top 4** ranked exercises are attached to each prescription (with one-click `+ Add` buttons on Web `TemplatesPage`), and any workout template containing a primary-muscle match is flagged as a **Priority Template** (highlighted on Web `TemplatesPage` and badged `PRIORITY` on iOS `TrainView`).

---

## 6. Current App Exercise Assignments (Seed Armory)

Defined in [`shared/src/seed.ts`](../shared/src/seed.ts), [`ios/ProjectRebirth/Models/SeedData.swift`](../ios/ProjectRebirth/Models/SeedData.swift), and backfilled via [`supabase/migrations/005_exercise_leverage_tier.sql`](../supabase/migrations/005_exercise_leverage_tier.sql).

| Exercise | Primary Muscle | Secondary Muscles | Equipment | Leverage Tier | Prescription Priority Served |
| --- | --- | --- | --- | --- | --- |
| **Cable Lateral Raise** | `shoulders` | — | `cable` | **Apex** | Shoulders / V-Taper (#1) |
| **Weighted Pull-Up** | `back` | `biceps`, `core` | `bodyweight` | **Apex** | Shoulders / V-Taper (#2) |
| **Standing Overhead Press** | `shoulders` | `triceps`, `core` | `barbell` | **High** | Shoulders / V-Taper (#3) |
| **Chest-Supported Dumbbell Row** | `back` | `biceps` | `dumbbell` | **High** | Shoulders / V-Taper (#4) |
| **Incline Dumbbell Press** | `chest` | `shoulders`, `triceps` | `dumbbell` | **Apex** | Chest Thickness (#1) |
| **Barbell Bench Press** | `chest` | `triceps`, `shoulders` | `barbell` | **High** | Chest Thickness (#2) |
| **Back Squat** | `quads` | `glutes`, `core` | `barbell` | **Apex** | Lower-Body Mass (#1) |
| **Romanian Deadlift** | `hamstrings` | `glutes`, `back` | `barbell` | **Apex** | Lower-Body Mass (#2) |
| **Incline Dumbbell Curl** | `biceps` | — | `dumbbell` | **Apex** | Direct Arm Volume (#1) |
| **Cable Rope Triceps Pushdown** | `triceps` | — | `cable` | **High** | Direct Arm Volume (#2) |
| **Plate Neck Curl** | `neck` | — | `other` | **Apex** | Neck Thickness (#1) |
| **Neck Harness Extension** | `neck` | — | `other` | **High** | Neck Thickness (#2) |
| **Standing Calf Raise** | `calves` | — | `machine` | **Apex** | Calf Development (#1) |
| **Seated Calf Raise** | `calves` | — | `machine` | **High** | Calf Development (#2) |
| **Hanging Leg Raise** | `core` | — | `bodyweight` | **High** | Core / Midsection |
| **Sprint Intervals** | `full_body` | `quads`, `hamstrings`, `calves` | `bodyweight` | **Standard** | Conditioning *(secondary lower-body credit)* |
| **Tempo / Zone 2 Run** | `full_body` | `quads`, `hamstrings`, `calves` | `bodyweight` | **Standard** | Conditioning *(secondary lower-body credit)* |
| **Kettlebell Swing** | `full_body` | `glutes`, `hamstrings`, `core` | `kettlebell` | **Standard** | Conditioning *(secondary hinge credit)* |
