# Project: Rebirth — Nutrition & Fueling System Plan

> **Status:** Future Plan (Architecture & Roadmap)  
> **Scope:** `shared/`, `supabase/`, `web/` (Desktop SSR Command Center), `ios/` (Native SwiftUI Field App)  
> **Prerequisite / Upstream:** [Biometrics & Diagnostic Prescription Plan](./BIOMETRICS_PLAN.md)

---

## 1. Overview & Architecture

Training provides the stimulus; nutrition provides the building blocks. The **Project: Rebirth** nutrition system is designed around two core layers connected by a daily intake ledger and a biometric feedback loop:

1. **Layer 1 — Biometric & Goal Engine ("The Math"):** Computes daily calorie, protein, fat, and carbohydrate targets dynamically from current biometrics (`body_metrics` + user profile), activity level, training schedule, and transformation goal.
2. **Layer 2 — Frictionless Food Logging & Translation Engine ("The Growing DB"):** Lets you log real foods, portions, and repeatable meals—and automatically translates them into grams of protein, carbs, fat, and calories without manually entering macro numbers. The database compounds in usefulness as you log.
3. **Layer 3 — Daily Ledger, Surfaces & Adaptive Calibration:** Ties intake to your training calendar, surfaces daily progress on both Desktop and iOS, and calibrates estimated TDEE against real weight trends over time.

```text
[ Biometrics & Goal ] ──► Layer 1: Math Engine ──► Daily Targets (kcal / P / C / F)
 (body_metrics + profile)                                       │
                                                                ▼
[ Real Food / Meals ] ──► Layer 2: Translation DB ──► Layer 3: Daily Log & HUD
 (search, barcode, recipes)  (per-100g + servings)              │
                                                                ▼
                                                    Adaptive TDEE Calibration
                                                    (intake vs. weight trend)
```

---

## 2. Layer 1: Biometric & Goal Engine ("The Math")

### 2.1 Inputs

| Input | Source | Notes |
| --- | --- | --- |
| Current Weight | Latest timestamped `weight` in `biometric_readings` (7-day rolling median) | Rolling median prevents daily water-weight noise from whipsawing targets. See [Biometrics Plan](./BIOMETRICS_PLAN.md). |
| Height, Birth Date / Age, Biological Sex | `nutrition_profiles` + `biometric_readings` (`height`) | Semi-static profile attributes required for BMR calculation. |
| Body Fat % *(optional)* | Direct `body_fat_pct` reading or auto-computed U.S. Navy BF% (`waist` + `neck` + `height`) | When present, enables lean-body-mass (Katch-McArdle) BMR and lean-mass protein anchoring. |
| Baseline Activity Level (NEAT) | `nutrition_profiles` | Multiplier for non-gym daily movement (`sedentary`, `light`, `moderate`, `very_active`). |
| Goal Mode & Weekly Rate | `nutrition_profiles` (can be guided by Biometrics Diagnostic Engine) | `cut`, `maintain`, `lean_bulk`, `bulk`, with target rate (lbs/week or % BW/week). Biometric flags (e.g., high WHtR/waist) can recommend switching phases. |
| Training vs. Rest Day *(optional)* | `scheduled_workouts` / `workout_sessions` | Optional carb/calorie bump on lift days. |

### 2.2 Calculation Pipeline

All calculations live as pure, unit-tested functions in `shared/src/nutrition.ts` with 1:1 Swift parity in `ios/ProjectRebirth/Models/NutritionEngine.swift`.

1. **Basal Metabolic Rate (BMR)**
   - **Default (Mifflin-St Jeor):**
     - Male: `10 * weight_kg + 6.25 * height_cm - 5 * age + 5`
     - Female: `10 * weight_kg + 6.25 * height_cm - 5 * age - 161`
   - **Optional (Katch-McArdle, when body fat % is provided):**
     - `370 + 21.6 * lean_body_mass_kg`
2. **Total Daily Energy Expenditure (TDEE)**
   - `TDEE = BMR * activity_multiplier`
   - Once ≥ 14 days of consistent intake + `body_metrics` weigh-ins exist, an optional **Adaptive TDEE** adjustment can nudge TDEE based on actual vs. expected weight change (`~3,500 kcal ≈ 1 lb`).
3. **Target Daily Calories**
   - `target_kcal = TDEE + daily_goal_delta`
   - Typical defaults:
     - **Cut:** `-300` to `-500 kcal/day` (`-0.6` to `-1.0 lb/week`, clamped to `-1% BW/week`)
     - **Maintain / Recomp:** `0 kcal/day`
     - **Lean Bulk:** `+200` to `+350 kcal/day` (`+0.4` to `+0.7 lb/week`)
     - **Bulk:** `+400` to `+500 kcal/day`
   - Safety guardrail: floor target calories (e.g., never below `max(1200, BMR * 0.9)` unless explicitly overridden).
4. **Macro Allocation (Strength / Hypertrophy Priority Order)**
   - **Protein first (`4 kcal/g`):** Anchored to body weight (or lean mass if BF% is high).
     - Default: `0.9–1.0 g/lb` (slightly higher on a cut, e.g. `1.0–1.1 g/lb`, to preserve lean mass).
   - **Fat second (`9 kcal/g`):** Anchored to hormonal floor + preference.
     - Default: `0.30–0.35 g/lb` (or `25–30%` of calories), with a minimum floor of `0.25 g/lb`.
   - **Carbohydrates fill the remainder (`4 kcal/g`):**
     - `carbs_g = max(0, (target_kcal - protein_g * 4 - fat_g * 9) / 4)`
   - **Strategy Presets & Manual Overrides:** Support presets (`Balanced`, `High-Carb Training`, `Lower-Carb`) plus direct manual overrides for any macro or total calories.
5. **Historical Target Snapshots**
   - Store the computed target per date (`daily_nutrition_targets`) so past logs preserve what the target *was* at that body weight and goal phase.

### 2.3 Components Required (Layer 1)

- **Math Engine (`shared/src/nutrition.ts` + `NutritionEngine.swift`):** Unit conversions, BMR/TDEE formulas, macro solver, safety clamps, adaptive TDEE estimator.
- **Biometrics & Goal Configurator (Web + iOS):** Form to set profile fields, pick goal mode/rate, and choose macro preset or custom overrides.
- **"Show the Math" Breakdown Card:** Transparent display of `Weight → BMR → TDEE → Goal Delta → Target kcal → P / C / F` so the numbers are never a black box.
- **Adaptive Calibration Banner *(Phase 4)*:** Compares expected vs. actual 14-day weight trend from `body_metrics` and offers one-click TDEE adjustment.

---

## 3. Layer 2: Food Logging & Translation Engine ("The Growing DB")

### 3.1 The Core Design Principle

Users think in **foods, kitchen portions, and repeatable meals** (*"6 oz cooked chicken breast"*, *"2 large eggs"*, *"1 scoop whey"*, *"my usual oats"*), not raw macro numbers. The translation layer converts natural food entries into `kcal / P / C / F` automatically and gets faster over time as the user's personal catalog grows.

### 3.2 Canonical Food & Unit Translation Model

1. **Per-100g Canonical Anchor (`foods`)**
   - Every food stores normalized macros **per 100g** (or per 100ml for liquids): `kcal_per_100g`, `protein_per_100g`, `carbs_per_100g`, `fat_per_100g`, and optional `fiber_per_100g`.
   - Explicitly tracks preparation state (`raw`, `cooked`, `prepared`) to avoid the classic raw-vs-cooked meat and rice errors.
2. **Serving & Unit Translations (`food_servings`)**
   - Universal weight units (`g`, `oz = 28.3495g`, `lb = 453.592g`) work on every food automatically.
   - Food-specific natural units map directly to gram equivalents:
     - `Egg, Whole` → `1 large egg = 50g`
     - `Whey Protein Isolate` → `1 scoop = 32g`
     - `Peanut Butter` → `1 tbsp = 16g`, `1 tsp = 5.3g`
     - `Banana` → `1 medium = 118g`, `1 large = 136g`
     - `Sourdough Bread` → `1 slice = 40g`
   - Any logged quantity computes `gram_weight = quantity * serving.gram_weight`, then scales the per-100g anchor cleanly.
3. **Composite Meals & Recipes (`meals` + `meal_ingredients`)**
   - Group multiple foods + portions into a named, reusable meal (e.g., *"Post-Workout Shake"*, *"Camp Lehigh Chicken Bowl"*), with a `servings_yield` for batch cooking.
   - Logging a meal supports two modes:
     - **Single entry:** Logs as one clean line item scaled by servings eaten.
     - **Explode into ingredients:** Copies ingredients into the day's log so you can tweak one component (e.g., double scoop today) without editing the template.

### 3.3 How the Database Grows (Tiered Resolution)

| Tier | Source | Behavior |
| --- | --- | --- |
| **Tier 1 — Personal Library** | User's Supabase `foods` & `meals` | Searched first, offline-capable. Ranked by **frecency** (recency + frequency) and optional meal-slot affinity. |
| **Tier 2 — Curated Staple Seed** | `shared/src/nutritionSeed.ts` | ~60–100 high-signal whole foods & gym staples (chicken raw/cooked, eggs, oats, rice raw/cooked, Greek yogurt, beef, salmon, whey, oils, fruits) pre-loaded with natural servings so Day 1 is immediately frictionless. |
| **Tier 3 — External Lookup + Auto-Cache** | **USDA FoodData Central** (whole foods) & **Open Food Facts** (packaged / barcodes) | Searching or scanning an item not in the personal DB queries the external API, normalizes it to per-100g + default serving, and **caches it into `foods`** on log so it becomes instant and editable forever after. |
| **Tier 4 — Quick Capture & Escape Hatches** | Barcode, Copy Yesterday, Quick Macro, Optional AI Parse | Covers edge cases (eating out, packaged snacks, rapid logging) without breaking the flow. |

### 3.4 Primary Food & Meal Capture Methods (DB-First, LLM Fallback)

Every logging method follows the same core principle: **resolve against the user's personal DB first** for speed, consistency, and zero hallucination—then **fall back to an LLM** for unknowns, and optionally **promote confirmed results back into the DB** so the database gets smarter every week.

#### 1. Select from Previous (Autocomplete)
- **UX:** Type a few letters into the Quick-Add bar (Web & iOS) to filter previous `foods` and `meals` via instant autocomplete.
- **Ranking:** Frecency-weighted (recency + frequency) with meal-slot affinity (morning foods surface at breakfast; shakes surface post-workout) and alias matching (e.g. `"pb"` → *Peanut Butter*).
- **Completion:** Pick a match → adjust quantity & serving unit (`oz`, `g`, `scoop`, `egg`, `serving`) → log in 1–2 taps. Includes one-tap **"Copy Yesterday"** and **Quick Macro Entry** as escape hatches.

#### 2. Dictate (Voice → Transcribe → DB Match → LLM Fallback)
- **Capture & Transcribe:**
  - **iOS:** Native `Speech` (`SFSpeechRecognizer`) for low-latency on-device transcription (or audio upload to backend Whisper/transcription endpoint).
  - **Web:** Browser Speech Recognition / audio recorder sent to backend.
- **Backend Resolution Pipeline (Supabase Edge Function — `resolve-food-text`):**
  1. **Parse & Segment:** Extract structured candidate items `{ raw_phrase, quantity, unit }` from the transcript (e.g. *"two eggs, 6 oz cooked chicken breast, and my usual shake"*).
  2. **DB Match First:** Match each candidate against the user's `meals` and `foods` (exact name, aliases, fuzzy trigram / semantic text match). Matched items immediately resolve using the user's trusted DB macros and `food_servings`.
  3. **LLM Fallback for Unknowns:** Any item not found in the DB is sent to an LLM to estimate canonical per-100g macros + a sensible default serving, tagged `source: 'llm'` and `is_estimated: true`.
  4. **Confirm & Graduate:** The client shows a fast **Confirmation Sheet** listing DB-matched items (green/verified) alongside LLM-estimated items (editable, with a toggle to *"Save to Food Library"* so future dictations hit the DB directly).

#### 3. Take a Picture (Photo → Visual DB Match → Multimodal LLM Fallback)
- **Capture:** Snap a meal/food photo on iOS (Camera / `PhotosUI`) or upload on Web, with an optional short text hint (e.g. *"2 scoops whey"* or *"half portion"*).
- **Backend Resolution Pipeline (Supabase Edge Function — `resolve-food-photo`):**
  1. **Visual Match Against Previous Foods & Meals First:** Compute an image embedding for the photo and query stored visual embeddings (`food_media_embeddings` via Postgres `pgvector`) of previously logged foods and meals.
     - If a high-confidence visual match is found (e.g., your recurring oatmeal bowl, meal-prep container, or favorite smoothie), return that exact `meal`/`food` candidate immediately.
  2. **Multimodal LLM Vision Fallback:** If no previous photo clears the similarity threshold, send the image to a multimodal LLM (e.g., Gemini Vision) to identify visible components and estimate portions.
     - Identified component names are still **cross-checked against the user's `foods` DB** before falling back to LLM macro estimates.
  3. **Confirm & Grow Visual DB:** User reviews/adjusts the proposed breakdown on the **Confirmation Sheet**. On confirm, the photo is stored in `ssr-media` (`food_photos/`) and its embedding is linked to the logged `food` or `meal` so future photos of the same dish resolve locally in Step 1.

#### Secondary Capture Helpers
- **Native Barcode Scanner (iOS):** `AVFoundation` / `VisionKit` (`DataScannerViewController`, zero third-party SPM dependencies) → check local `foods.barcode` → fallback to Open Food Facts → auto-cache.
- **Nutrition Label Photo OCR:** Snap a packaged nutrition facts panel to create a verified `foods` + `food_servings` entry directly.

### 3.5 Components Required (Layer 2)

- **Unit & Serving Translator (`shared/src/units.ts`):** Mass/volume conversions, per-100g scaling, macro rounding rules.
- **Autocomplete & Frecency Search Engine:** Instant prefix/fuzzy/alias search across `foods` and `meals` with recency, frequency, and meal-slot weighting.
- **Voice Capture & Transcription Hook (Web + iOS):** Hold-to-dictate mic button on Quick-Add bar feeding `resolve-food-text`.
- **Photo Capture & Upload Hook (Web + iOS):** Camera/picker button on Quick-Add bar feeding `resolve-food-photo`.
- **Backend Resolution Edge Functions (`supabase/functions/`):**
  - `resolve-food-text`: Transcript segmentation → DB lookup (`meals`/`foods`) → LLM fallback for unknowns.
  - `resolve-food-photo`: Image embedding + `pgvector` similarity search against prior food/meal photos → Multimodal LLM Vision fallback → DB name cross-check.
- **Unified Confirmation Sheet (Web + iOS):** Shared review UI for Dictate & Photo results—distinguishes DB-matched vs. LLM-estimated items, allows inline portion/macro tweaks, and offers one-tap *"Save to Library / Remember Photo"*.
- **Food Library & Meal/Recipe Builder (Web + iOS):** CRUD for foods, aliases, custom servings, reference photos, composite meals, and CSV/JSON bulk import.
- **External Food Importers & iOS Barcode Scanner:** USDA FoodData Central / Open Food Facts adapters + native `VisionKit` barcode scanner.

---

## 4. Layer 3: Daily Ledger & UI Integration

### 4.1 Desktop SSR Command Center (`web/`)

All Web UI views follow [`docs/DESIGN.md`](./DESIGN.md): SSR olive-charcoal surfaces, `Oswald` / `Inter` / `JetBrains Mono` typography, **zero hover deadspace** (`not-first:before:` bridging on all stacked interactive lists), and the shared **`Dropdown`** component (no native `<select>` elements).

- **New Sidebar Tab:** `Nutrition` (with sub-tabs: **Daily Log**, **Food Library & Meals**, **Targets & Biometrics**).
- **Daily Log View:**
  - **Macro HUD:** Remaining & consumed bars for Calories, Protein, Carbs, and Fat (using SSR accent tokens: Vita-Ray Cyan `#38BDF8` for Protein/Primary, Tarnished Brass `#C5A059` for Carbs, warm amber/crimson cues for Fat and over-target).
  - **Meal Buckets:** Grouped entries (`Breakfast`, `Lunch`, `Dinner`, `Snacks / Peri-Workout`) with per-bucket subtotals and inline quick-add.
  - **Date Switcher:** Navigate days, "Copy from Yesterday", and view Training vs. Rest day target indicator.
- **Dashboard & Calendar Hooks:**
  - Compact **"Daily Fueling"** summary card on `DashboardPage`.
  - Optional nutrition adherence indicator on `WorkoutCalendar` days.

### 4.2 Native iOS Field App (`ios/ProjectRebirth`)

- **Nutrition Tab (or quick-access view):** Designed for 10-second logging in the kitchen or post-gym.
- **Macro HUD:** Vita-Ray inspired gauges for Calories + P / C / F remaining.
- **Quick-Add Sheet:** Unified entry bar with **Autocomplete** (previous foods & meals), **Dictate** (mic button), **Take Photo** (camera button), plus **Barcode** and **Quick Macros** shortcuts.
- **Offline-First Sync:** Mirrors existing `SupabaseStore` pattern—instant local persistence with background sync to Supabase.

---

## 5. Proposed Database Schema (`supabase/migrations/002_nutrition.sql`)

Follows existing repo conventions: `text primary key`, `timestamptz`, snake_case columns, and single-user authenticated RLS policies (`auth.uid() is not null`).

```sql
-- 1. User Biometric & Nutrition Goal Profile
create table if not exists public.nutrition_profiles (
  id text primary key,                        -- e.g. 'default'
  height_in numeric not null,
  birth_date date not null,
  sex text not null,                          -- 'male' | 'female'
  activity_level text not null default 'moderate',
  body_fat_pct numeric,
  goal_mode text not null default 'lean_bulk', -- 'cut' | 'maintain' | 'lean_bulk' | 'bulk'
  weekly_rate_lbs numeric not null default 0.5,
  macro_preset text not null default 'balanced',
  protein_g_per_lb numeric not null default 1.0,
  fat_g_per_lb numeric not null default 0.32,
  training_day_kcal_delta integer not null default 0,
  custom_kcal_override integer,
  custom_protein_override integer,
  custom_carbs_override integer,
  custom_fat_override integer,
  updated_at timestamptz not null default now()
);

-- 2. Canonical Food Database (per 100g / 100ml anchor)
create table if not exists public.foods (
  id text primary key,
  name text not null,
  aliases text[] not null default '{}',        -- shorthand / dictation synonyms (e.g. 'pb', 'whey')
  brand text,
  category text not null default 'other',
  prep_state text not null default 'prepared', -- 'raw' | 'cooked' | 'prepared'
  barcode text,
  photo_url text,                              -- reference thumbnail in ssr-media
  source text not null default 'user',         -- 'seed' | 'user' | 'usda' | 'open_food_facts' | 'llm'
  external_id text,
  kcal_per_100g numeric not null,
  protein_per_100g numeric not null,
  carbs_per_100g numeric not null,
  fat_per_100g numeric not null,
  fiber_per_100g numeric,
  is_favorite boolean not null default false,
  use_count integer not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Food-Specific Serving / Unit Translations
create table if not exists public.food_servings (
  id text primary key,
  food_id text not null references public.foods(id) on delete cascade,
  label text not null,                         -- e.g. '1 large egg', '1 scoop', '1 cup cooked'
  gram_weight numeric not null,
  is_default boolean not null default false
);

-- 4. Reusable Composite Meals / Recipes
create table if not exists public.meals (
  id text primary key,
  name text not null,
  notes text,
  servings_yield numeric not null default 1,
  is_favorite boolean not null default false,
  use_count integer not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.meal_ingredients (
  id text primary key,
  meal_id text not null references public.meals(id) on delete cascade,
  food_id text not null references public.foods(id) on delete cascade,
  serving_id text references public.food_servings(id) on delete set null,
  quantity numeric not null,
  gram_weight numeric not null
);

-- 5. Daily Food Log Entries (denormalized macros preserve history)
create table if not exists public.food_log_entries (
  id text primary key,
  logged_date date not null,                   -- YYYY-MM-DD local date
  logged_at timestamptz not null default now(),
  meal_slot text not null default 'snack',     -- 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'peri_workout'
  food_id text references public.foods(id) on delete set null,
  meal_id text references public.meals(id) on delete set null,
  display_name text not null,
  quantity numeric not null default 1,
  unit_label text not null default 'serving',
  gram_weight numeric,
  kcal numeric not null,
  protein_g numeric not null,
  carbs_g numeric not null,
  fat_g numeric not null,
  fiber_g numeric,
  is_estimated boolean not null default false,
  notes text
);

-- 6. Daily Target Snapshots (preserves historical targets as weight/goals change)
create table if not exists public.daily_nutrition_targets (
  target_date date primary key,
  weight_lbs_used numeric not null,
  bmr integer not null,
  tdee integer not null,
  target_kcal integer not null,
  target_protein_g integer not null,
  target_carbs_g integer not null,
  target_fat_g integer not null,
  goal_mode text not null,
  is_training_day boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 7. Visual Reference Embeddings (for Photo -> Previous Food/Meal matching)
-- Requires `create extension if not exists vector;` (pgvector in Supabase)
create table if not exists public.food_media_embeddings (
  id text primary key,
  food_id text references public.foods(id) on delete cascade,
  meal_id text references public.meals(id) on delete cascade,
  photo_url text not null,
  embedding vector(768) not null,              -- dimension matches chosen image embedding model
  created_at timestamptz not null default now()
);
```

> **Key Integrity Decision:** `food_log_entries` stores the resolved `kcal`, `protein_g`, `carbs_g`, and `fat_g` at the time of logging. Editing a food or recipe later will never silently rewrite historical days.

---

## 6. Phased Implementation Roadmap

### Phase 1 — Schema, Types & Layer 1 Math Engine
- Add `supabase/migrations/002_nutrition.sql` (plus RLS policies and indexes on `food_log_entries(logged_date)` and `foods(barcode)`).
- Add nutrition interfaces to `shared/src/types.ts` and implement `shared/src/nutrition.ts` (BMR, TDEE, goal delta, macro solver, unit math) with unit tests.
- Build the **Targets & Biometrics** panel on Web and Swift parity (`NutritionEngine.swift`), wired automatically to `body_metrics`.

### Phase 2 — Seeded Food DB, Serving Translations & Daily Logging
- Create `shared/src/nutritionSeed.ts` with ~60–100 staple foods and natural `food_servings`.
- Build **Food Library** CRUD (search, frecency ranking, custom servings, favorites) on Web.
- Build **Daily Food Log** + **Macro HUD** on Web and iOS, including Quick Macro entry and "Copy Yesterday".

### Phase 3 — Composite Meals, Dictate & Photo Capture (DB-First + LLM Fallback)
- Build **Meal / Recipe Builder** (compose ingredients, batch yield, log as single item or explode).
- Build Supabase Edge Function `resolve-food-text` + Web/iOS **Dictate** flow (transcribe → DB match → LLM fallback → Confirmation Sheet → save to DB).
- Enable `pgvector` + `food_media_embeddings`, build `resolve-food-photo` + Web/iOS **Take a Picture** flow (visual similarity search against prior food/meal photos → Multimodal LLM Vision fallback → Confirmation Sheet → remember photo).
- Integrate **USDA FoodData Central** / **Open Food Facts** adapters and native **iOS Barcode Scanner** (`VisionKit` / `AVFoundation`).

### Phase 4 — Adaptive Calibration & Calendar Integration
- Wire **Training Day vs. Rest Day** macro cycling to `scheduled_workouts` and `workout_sessions`.
- Implement **Adaptive TDEE Calibration** comparing 14-day logged intake against `biometric_readings` weight trend.
- Surface nutrition summary on `DashboardPage` and adherence dots on `WorkoutCalendar`.
- Add nutrition-label photo OCR to quickly create verified packaged `foods` + `food_servings`.

---

## 7. Open Decisions to Settle Before Phase 1

1. **Tracking Scope:** Keep v1 strictly focused on `Calories / Protein / Carbs / Fat` (+ optional Fiber), or include Water / Sodium / Micronutrients from day one? *(Recommendation: P/C/F/kcal + optional Fiber in v1 to keep logging ultra-fast.)*
2. **Training-Day Cycling:** Same daily macro targets every day by default, or automatic carb/calorie bump on scheduled workout days? *(Recommendation: Same daily target by default, with an opt-in Training Day `+kcal` carb bump in profile settings.)*
3. **Display Units:** Imperial (`lbs`, `oz`, `in`) with `g` for food weights, or full Metric/Imperial toggle? *(Recommendation: Support `g` and `oz` seamlessly on every food since kitchen scales and nutrition labels mix both.)*
4. **Backend LLM & Embedding Providers (Phase 3):** Choose the model stack behind the Supabase Edge Functions (`resolve-food-text` and `resolve-food-photo`)—e.g., Gemini multimodal for both text/vision fallback + a lightweight image embedding model stored in `pgvector`—and tune the visual-match similarity threshold so near-identical recurring meals auto-match without false positives.
