# Project: Rebirth — Biometrics & Diagnostic Prescription Plan

> **Status:** Future Plan (Architecture & Roadmap)  
> **Scope:** `shared/`, `supabase/`, `web/` (`RebirthPage`, `DashboardPage`), `ios/` (`RebirthView`, `HQView`)  
> **Related:** [Nutrition & Fueling System Plan](./NUTRITION_PLAN.md)

---

## 1. Why Biometrics Needs to Be First-Class

Currently, `body_metrics` stores a single flat check-in row where `weight_lbs` is required and tape measurements (`chest_in`, `arms_in`, `waist_in`, `shoulders_in`, `thighs_in`) are optional piggyback fields. That works for a simple weight chart, but breaks down once biometrics need to drive **Nutrition targets** and **Training priorities**:

1. **Different metrics have different cadences:** Weight is logged daily or several times a week; waist weekly; shoulders, chest, arms, thighs, and neck every 2–4 weeks. Every measure needs its own **timestamp** so each one can be logged independently, charted accurately over time, and checked for staleness.
2. **Numbers without interpretation are just a logbook:** Knowing your waist is `34.5 in` and shoulders are `46.0 in` is only half the value. The system should apply explicit, transparent logic to tell you **what needs to be done**—both nutritionally (cut vs. lean bulk vs. maintain) and in the gym (which muscle groups or movement patterns to prioritize).

```text
[ Timestamped Readings ] ──► Derived Metrics & Ratios ──► Diagnostic Engine
 (weight, waist, neck,       (rolling trends, Navy BF%,    ("What Needs to Be Done")
  shoulders, chest, etc.)     LBM, V-taper, WHtR)               │
                                                        ┌───────┴───────┐
                                                        ▼               ▼
                                               Nutrition Directive   Training Directive
                                               (cut / bulk / kcal)   (prioritize delts,
                                                                      chest, arms, etc.)
```

---

## 2. Layer 1: Timestamped Biometric Tracking

### 2.1 First-Class Metric Types

Each measurement is recorded as an independent, timestamped observation (`biometric_readings`), optionally grouped under a single check-in (`checkin_id`) when multiple measurements are taken together (e.g., Sunday morning check-in + progress photo).

| Metric Key | Unit | Typical Cadence | Role in System |
| --- | --- | --- | --- |
| `weight` | `lb` | Daily / 3–7x wk | Rolling 7-day median drives BMR/TDEE & rate-of-change calibration. |
| `waist` | `in` | Weekly | Primary fat-gain/fat-loss signal (at navel, relaxed, morning); drives WHtR & Navy BF%. |
| `neck` | `in` | Biweekly / Monthly | Required alongside `waist` + `height` for automatic U.S. Navy Body Fat % estimation. |
| `shoulders` | `in` | Biweekly / Monthly | Upper-frame width; drives Shoulder-to-Waist (V-taper) ratio. |
| `chest` | `in` | Biweekly / Monthly | Upper-torso mass; drives Chest-to-Waist proportion. |
| `arms` | `in` | Biweekly / Monthly | Flexed peak circumference (optional L/R asymmetry tracking later). |
| `thighs` | `in` | Biweekly / Monthly | Lower-body mass & symmetry vs. waist/upper body. |
| `calves` | `in` | Monthly | Lower-leg symmetry (classic proportion vs. arms/neck). |
| `hips` | `in` | Biweekly *(optional)* | Required for female U.S. Navy Body Fat %; useful for waist-to-hip tracking. |
| `body_fat_pct` | `%` | Biweekly / Monthly | Direct entry (DEXA, calipers, smart scale) overrides Navy estimate when fresher. |
| `wrist` / `height` | `in` | Static / Rare | Frame-size anchors for realistic genetic/structural targets (Casey Butt / Greek Ideal scaling). |

### 2.2 Measurement Context & Quality Controls

- **Explicit Timestamp (`measured_at`):** Defaults to `now()`, editable so past tape measures can be backfilled accurately.
- **Standardized Protocol Hints:** Subtle inline cues on each field (e.g., *"Relaxed at navel, morning fasted"*, *"Widest point around deltoids, arms relaxed"*) so readings stay comparable across months.
- **Staleness Tracking:** Each metric tracks `days_since_last_reading` so the UI knows when a ratio is based on fresh data vs. stale data (e.g., > 21 days old).

---

## 3. Layer 2: Derived Metrics, Trends & Target Proportions

All calculations live as pure functions in `shared/src/biometrics.ts` (with Swift parity in `ios/ProjectRebirth/Models/BiometricsEngine.swift`).

### 3.1 Trend Smoothing
- **7-Day Rolling Median Weight** & **14-Day Weight Velocity (`lbs/week`)**: Filters out daily sodium/glycogen/hydration swings.
- **30-Day Tape Deltas (`in/month`)**: Tracks whether waist is shrinking while shoulders/chest/arms hold or grow.

### 3.2 Automatic Body Composition Estimates
- **U.S. Navy Body Fat %** (when `height`, `waist`, `neck` [and `hips` for female] are present):
  - Male: `86.010 * log10(waist_in - neck_in) - 70.041 * log10(height_in) + 36.76`
  - Female: `163.205 * log10(waist_in + hips_in - neck_in) - 97.684 * log10(height_in) - 78.387`
- **Lean Body Mass (LBM):** `weight_lbs * (1 - body_fat_pct / 100)` — feeds directly into the Nutrition Engine's Katch-McArdle BMR and lean-mass protein targets.
- **FFMI (Fat-Free Mass Index):** Tracks true muscularity independent of body fat.

### 3.3 Proportion & Target Framework

Users can pick a preset target model (default: **Super-Soldier / Classic V-Taper**) or enter explicit personal inch/weight targets (`biometric_targets`):

| Ratio / Metric | Formula | Default Athletic Target | Signal Meaning |
| --- | --- | --- | --- |
| **Waist-to-Height (WHtR)** | `waist / height` | `0.43 – 0.46` | Primary leanness gauge. `> 0.48` signals excess body fat; `< 0.42` signals very lean. |
| **Shoulder-to-Waist (V-Taper)** | `shoulders / waist` | `1.6 – 1.64` | Classic heroic silhouette. Low ratio flags waist reduction and/or delt & lat width priority. Margin on either side of the "Golden Ratio", φ (phi), of 1.618 |
| **Chest-to-Waist** | `chest / waist` | `1.35 – 1.42` | Upper-torso fullness relative to midsection. |
| **Arms-to-Waist** | `arms / waist` | `0.48 – 0.52` | Arm development relative to waist (or frame-scaled via `wrist * 2.5` if wrist is logged). |
| **Thighs-to-Waist** | `thighs / waist` | `0.72 – 0.78` | Lower-body balance so legs keep pace with upper body. |
| **Neck-to-Arms** | `neck / arms` | `~0.95 – 1.00` | Classic symmetry check. |

---

## 4. Layer 3: Diagnostic & Prescription Engine ("What Needs to Be Done")

The rule engine `evaluateBiometricPriorities(readings, targets, sessions)` evaluates the latest timestamped measurements and recent trends, then produces a **ranked list of transparent, actionable directives** split into three categories.

### 4.1 Nutrition / Phase Directives (Feeds [Nutrition Plan](./NUTRITION_PLAN.md))

| Trigger Condition | Severity | Prescribed Action |
| --- | --- | --- |
| `WHtR > 0.48` OR `waist > target_waist + 1.5"` OR `BF% > 18%` *(male)* | **High** | **Prioritize Fat Loss (`cut`):** Set calorie deficit (`-400 to -500 kcal/day`), elevate protein (`1.0–1.1 g/lb`), preserve heavy compound strength. |
| `waist` rising faster than `+0.25"/mo` during a bulk while upper-body tape is flat | **Medium** | **Tighten Surplus:** Trim daily calories by `150–200 kcal/day` to shift from aggressive bulk to lean bulk. |
| `WHtR <= 0.45` AND `BF% <= 13%` AND `weight` flat/dropping for 14+ days | **Medium** | **Prioritize Lean Mass (`lean_bulk`):** Shift to `+200 to +300 kcal/day` surplus to fuel hypertrophy. |
| `weight` rising `+0.3–0.6 lb/wk` while `waist` stays flat (`±0.15"`) | **Positive** | **Optimal Recomp / Lean Gain:** Stay the course—current calories and training stimulus are dialed in. |

### 4.2 Training / Muscle Priority Directives (Feeds Workouts & Templates)

Each body-part proportion gap is scored as `gap_pct = (target - actual) / target`. The top 1–2 lagging areas generate specific training prescriptions mapped directly to existing `MuscleGroup` values in `shared/src/types.ts`:

| Trigger Condition | Target Muscle Groups | Prescribed Action |
| --- | --- | --- |
| `shoulders / waist < 1.50` OR `shoulders < target - 1.0"` | `shoulders`, `back` | **Prioritize Frame Width:** Add `+4–6 weekly sets` of lateral/rear delts and upper-back width (Lateral Raises, Overhead Press, Pull-Ups/Lat Pulldowns). Place shoulder work early in sessions. |
| `chest / waist < 1.30` OR `chest < target - 1.0"` | `chest` | **Prioritize Chest Thickness:** Emphasize incline & flat pressing (`12–16 weekly sets`), prioritize upper-chest work first in Push days. |
| `arms < target - 0.5"` OR `arms / waist < 0.46` | `biceps`, `triceps` | **Prioritize Arm Volume:** Add dedicated arm finishers or an extra `4–6 direct sets/week` for biceps & triceps (long-head triceps + incline/hammer curls). |
| `thighs / waist < 0.70` OR `thighs < target - 1.0"` | `quads`, `hamstrings`, `glutes` | **Prioritize Lower-Body Mass:** Increase squat/hinge progression and weekly leg volume (`12–16 sets/week`). |
| **Cross-check with `workout_sessions`:** Lagging muscle group has `< 8 working sets/wk` over last 14 days | *(matched group)* | **Volume Deficit Confirmed:** Explicitly flag *"Shoulders are 1.8" below target and only received 5 direct sets/wk recently — add a lateral-raise block to your Push/Upper template."* |

### 4.3 Measurement Hygiene & Staleness Prompts

- If `weight` hasn't been logged in **> 7 days** → prompt for a fresh weigh-in so TDEE stays accurate.
- If `waist` hasn't been logged in **> 14 days** → prompt for a tape check-in.
- If key proportion measures (`shoulders`, `chest`, `arms`, `thighs`) haven't been logged in **> 30 days** → mark their directives as *Low Confidence (Stale Data)* with a one-click "Log Fresh Measurement" button.

### 4.4 Output Shape (Explainable by Default)

Every directive returned by the engine carries full provenance so the UI can show *why* it is recommending an action:

```ts
export interface BiometricDirective {
  id: string;
  domain: 'nutrition' | 'training' | 'measurement';
  priority: 'high' | 'medium' | 'positive' | 'info';
  title: string;                  // e.g. "Prioritize Shoulder Width"
  action: string;                 // e.g. "Add +4-6 weekly sets of lateral delts & pull-ups"
  rationale: string;              // e.g. "Shoulders 45.5\" vs 48.0\" target (V-taper 1.42 vs 1.60)"
  targetMuscleGroups?: MuscleGroup[];
  suggestedGoalMode?: 'cut' | 'maintain' | 'lean_bulk' | 'bulk';
  metricKeysUsed: BiometricKey[];
  confidence: 'high' | 'medium' | 'low'; // degraded if underlying readings are stale
}
```

---

## 5. Proposed Database Schema (`supabase/migrations/002_biometrics.sql`)

Uses a clean time-series table for individual timestamped measurements while keeping backward compatibility (and a one-time backfill) with existing `body_metrics` check-ins and progress photos.

```sql
-- 1. Individual Timestamped Biometric Readings
create table if not exists public.biometric_readings (
  id text primary key,
  metric_key text not null,        -- 'weight' | 'waist' | 'neck' | 'shoulders' | 'chest' | 'arms' | 'thighs' | 'calves' | 'hips' | 'body_fat_pct' | 'height' | 'wrist'
  value numeric not null,
  unit text not null,              -- 'lb' | 'in' | 'pct' | 'kg' | 'cm'
  measured_at timestamptz not null default now(),
  checkin_id text,                 -- optional grouping ID for multi-measure check-ins / photos
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_biometric_readings_key_time
  on public.biometric_readings (metric_key, measured_at desc);

-- 2. User Biometric Targets & Proportion Model
create table if not exists public.biometric_targets (
  id text primary key,             -- e.g. 'default'
  model_preset text not null default 'supersoldier', -- 'supersoldier' | 'athletic' | 'custom'
  target_weight_lbs numeric,
  target_body_fat_pct numeric,
  target_waist_in numeric,
  target_shoulders_in numeric,
  target_chest_in numeric,
  target_arms_in numeric,
  target_thighs_in numeric,
  target_v_taper_ratio numeric not null default 1.60,
  max_whtr numeric not null default 0.47,
  updated_at timestamptz not null default now()
);
```

> **Migration Path from `body_metrics`:** Existing rows in `body_metrics` can be seamlessly backfilled into `biometric_readings` (one reading per non-null column, sharing `logged_at` as `measured_at` and `body_metrics.id` as `checkin_id`). Progress photos can either remain on `body_metrics` (as check-in headers) or move to a dedicated `progress_photos` table linked by `checkin_id`.

---

## 6. UI Components & Surfaces

All Web UI additions follow [`docs/DESIGN.md`](./DESIGN.md) (SSR visual tokens, `Dropdown` component instead of native `<select>`, and `not-first:before:` zero-hover-deadspace bridges on all stacked interactive lists).

### Desktop SSR Command Center (`web/`)
- **Upgraded `RebirthPage` (Biometrics & Transformation):**
  - **Quick-Log Strip:** Log a single metric in 2 seconds (e.g., just today's weight or just waist) with an editable date/time picker, OR expand the full check-in form for multiple tape measures + progress photo.
  - **Active Directives Panel ("Mission Priorities"):** Ranked cards showing top Nutrition, Training, and Measurement directives with clear "why" metrics and one-click links (e.g., apply recommended goal mode in Nutrition, or jump to Templates filtered by lagging muscle group).
  - **Metric Trajectory Charts:** Dropdown-selectable chart per metric (`Weight`, `Waist`, `Shoulders`, `Chest`, `Arms`, `Thighs`, `Est. BF%`, `V-Taper Ratio`) with target line overlay and 7-day rolling trend.
  - **Proportion Radar / Bar Matrix:** Visual comparison of Current vs. Target for every key measurement and ratio, with staleness badges (`3d ago`, `24d ago — stale`).
- **`DashboardPage` Integration:** Compact **"Top Mission Priorities"** card surfacing the top 2–3 active biometric directives right on the Command Center home screen.

### Native iOS Field App (`ios/ProjectRebirth`)
- **Upgraded `RebirthView`:** Fast per-metric logging (e.g., morning weight tap, weekly waist tap), proportion progress bars, and the active "What to Prioritize" briefing cards.
- **Shared Logic:** `BiometricsEngine.swift` mirrors `shared/src/biometrics.ts` so directives and Navy BF% match identically offline on iPhone and online on Desktop.

---

## 7. Phased Implementation Roadmap

### Phase 1 — Timestamped Readings Schema & Engine
- Add `biometric_readings` + `biometric_targets` migration and backfill existing `body_metrics` rows.
- Implement `shared/src/biometrics.ts` (rolling medians, trend velocities, Navy BF%, LBM, proportion ratios, staleness detection) + unit tests.
- Build quick single-metric logging + per-metric timestamped history & charts on `RebirthPage` (Web) and `RebirthView` (iOS).

### Phase 2 — Diagnostic & Prescription Engine
- Implement `evaluateBiometricPriorities()` combining latest readings, targets, and 14-day `workout_sessions` set volume per `MuscleGroup`.
- Build the **Mission Priorities** directive panel on `RebirthPage` and `DashboardPage` (Web) + `HQView`/`RebirthView` (iOS).

### Phase 3 — Closed-Loop Integration with Nutrition & Training
- Wire Nutrition directives directly into the [Nutrition & Fueling System](./NUTRITION_PLAN.md) (`nutrition_profiles.goal_mode`, rolling weight, LBM for Katch-McArdle BMR).
- Wire Training directives into `TemplatesPage` / workout recommendations (highlighting lagging muscle groups and weekly set volume gaps).
