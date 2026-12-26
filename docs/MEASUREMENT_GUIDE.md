# Project: Rebirth — Biometric Measurement Guide

This guide defines the standardized protocol for performing every biometric measurement tracked in **Project: Rebirth**.

Because the diagnostic engine uses your measurements to compute **7-day rolling weight**, **U.S. Navy Body Fat %**, **Lean Body Mass**, **FFMI**, **proportion ratios** (such as V-Taper and Waist-to-Height), and **Nutrition/Training directives**, **repeatability matters more than perfection**. Using the same landmarks, posture, and time of day ensures that week-to-week changes reflect real body composition shifts rather than measurement noise.

![Biometric Measurement Landmarks Overview](./images/measurements/overview-landmarks.jpg)

---

## 1. Equipment & Universal Rules

### Recommended Tools
- **Digital bathroom scale:** Placed on a flat, hard surface (tile or hardwood—never carpet). Keep it in the same spot.
- **Flexible, non-stretchable body tape:** A soft tailor's tape or self-tensioning retractable body tape (e.g., MyoTape). Avoid rigid metal construction tapes.
- **Mirror:** Essential for checking that the tape is completely level around your torso, shoulders, and neck.

### Golden Rules for Every Check-In
1. **Measure cold, morning fasted:** Take all measurements first thing in the morning after using the restroom, before eating, drinking, or training. Never measure with a gym pump.
2. **Bare skin, snug—not tight:** Place the tape directly on skin (or minimal underwear for hips/thighs). Pull it snug so it makes full contact without indenting or compressing the skin.
3. **Keep the tape level:** Use a mirror to verify the tape sits parallel to the floor in both front and back. A tilted tape artificially inflates circumference readings.
4. **Normal breath:** Unless noted otherwise, measure at the end of a **relaxed, normal exhale**—do not suck in your stomach or flare/puff out your chest.
5. **Bilateral limbs (Arms, Thighs, Calves):** Either measure both sides and log the average, or consistently measure the same side (e.g., dominant side) every time. Stick to one convention.
6. **Double-check:** Take two readings for tape measures. If they differ by more than `0.2"`, take a third and log the average. Record to the nearest `0.1` (`0.25"` for height).

---

## 2. Quick-Reference Schedule

| Metric | Key | Unit | Recommended Cadence | Stale After | What It Drives in Project: Rebirth |
| --- | --- | --- | --- | --- | --- |
| **Height** | `height` | `in` | Once (static) | 10 yr | Waist-to-Height Ratio, U.S. Navy BF%, FFMI |
| **Wrist** | `wrist` | `in` | Once (static) | 10 yr | Frame-size anchor (auto-scales arm target via `wrist × 2.5`) |
| **Bodyweight** | `weight` | `lb` | Daily (or 3–7×/wk) | 7 days | 7-day rolling median, 14-day velocity, LBM, BMR/TDEE |
| **Waist** | `waist` | `in` | Weekly | 14 days | WHtR, Navy BF%, V-Taper, all waist-anchored ratios, Cut/Bulk directives |
| **Neck** | `neck` | `in` | Every 2–4 weeks | 30 days | U.S. Navy BF%, Neck-to-Arms (`0.95–1.00`), neck training priority |
| **Hips** | `hips` | `in` | Every 2–4 weeks *(optional)* | 30 days | Female U.S. Navy BF%, general lower-body tracking |
| **Body Fat %** | `body_fat_pct` | `%` | Monthly / per scan | 30 days | Overrides U.S. Navy BF% when fresher; drives LBM, FFMI, Cut/Bulk directives |
| **Shoulders** | `shoulders` | `in` | Every 2–4 weeks | 30 days | Shoulder-to-Waist V-Taper ratio (target `φ ≈ 1.618`, band `1.60–1.64`) |
| **Chest** | `chest` | `in` | Every 2–4 weeks | 30 days | Chest-to-Waist ratio (`1.35–1.42`), chest training priority |
| **Arms** | `arms` | `in` | Every 2–4 weeks | 30 days | Arms-to-Waist (`0.48–0.52`), Neck-to-Arms (`0.95–1.00`), arm training priority |
| **Thighs** | `thighs` | `in` | Every 2–4 weeks | 30 days | Thighs-to-Waist (`0.72–0.78`), lower-body training priority |
| **Calves** | `calves` | `in` | Monthly | 45 days | Calves-to-Arms (`0.95–1.00`), calf training priority |

---

## 3. Frame Anchors (Measure Once)

Log these once during initial setup. They anchor your structural targets and body-composition formulas.

### Height (`height`)
- **App cue:** *Barefoot standing tall (e.g. 71 = 5'11")*
- **Unit / step:** `in` (nearest `0.25"`)
- **How to measure:**
  1. Stand barefoot with heels, glutes, upper back, and back of head lightly touching a flat wall.
  2. Look straight ahead so your eyes and ear canals are level (don't tilt your chin up).
  3. Place a flat rigid object (like a hardcover book or clipboard) squarely against the wall and slide it straight down until it rests firmly on the crown of your head.
  4. Mark the wall lightly with a pencil at the bottom edge of the object, then measure from the floor to the mark in total inches (e.g., `5'10"` = `70.0"`, `5'11"` = `71.0"`, `6'0"` = `72.0"`).
- **Avoid:** Wearing shoes, standing on carpet, or tilting the book downward.

### Wrist (`wrist`)
- **App cue:** *Just above wrist bone (frame-size anchor)*
- **Unit / step:** `in` (nearest `0.1"`)
- **How to measure:**
  1. Hold your dominant arm out relaxed with your palm facing up and fingers open (don't make a fist).
  2. Locate the prominent wrist bone on the pinky side (ulnar styloid).
  3. Wrap the tape snugly around the narrowest point **just above the wrist bone** (between the bone and your hand, or immediately proximal to the bony bump—pick the narrowest spot and keep it consistent).
- **Avoid:** Measuring over the widest part of the wrist bone or flexing the forearm.

---

## 4. Body Composition Metrics

These measurements power your estimated body fat percentage, Lean Body Mass, FFMI, and nutrition phase directives (`cut` vs. `lean_bulk` vs. `maintain`).

![Upper Body and Composition Tape Placement](./images/measurements/torso-composition.jpg)

### Bodyweight (`weight`)
- **App cue:** *Morning fasted, after restroom*
- **Unit / step:** `lb` (nearest `0.1 lb`)
- **How to measure:**
  1. Weigh yourself first thing in the morning after using the restroom and before eating or drinking anything.
  2. Weigh nude or in the exact same lightweight underwear every day.
  3. Step onto the center of the scale, stand still with weight evenly distributed, and log the reading.
- **Note:** Daily weight naturally fluctuates ±1–3 lb from sodium, carbs, and hydration. **Project: Rebirth** uses your **7-day rolling median** to filter out noise, so frequent weigh-ins (3–7× per week) produce the cleanest trend.

### Waist (`waist`)
- **App cue:** *Relaxed at navel, morning fasted*
- **Unit / step:** `in` (nearest `0.1"`)
- **How to measure:**
  1. Stand tall with feet together and arms relaxed at your sides (or slightly raised just enough to position the tape).
  2. Wrap the tape horizontally around your midsection directly **across the center of your navel (belly button)**.
  3. Check in a mirror that the tape is level all the way around your lower back.
  4. Take a normal breath in, let it out completely into a relaxed exhale, and read the tape.
- **Avoid:** Sucking your stomach in, flexing your abs, or measuring at your pants waistband (which sits below the navel).
- **Why this landmark:** The U.S. Navy Body Fat % formula (for males) specifically expects the waist measurement at the navel.

### Neck (`neck`)
- **App cue:** *Just below larynx, looking straight ahead*
- **Unit / step:** `in` (nearest `0.1"`)
- **How to measure:**
  1. Stand upright looking straight ahead with your shoulders relaxed and down (do not shrug or flare your traps).
  2. Place the tape horizontally around your neck **just below the larynx (Adam's apple)**—typically the narrowest or mid-neck point.
  3. Pull snug against the skin without choking or compressing soft tissue.
- **Avoid:** Tilting your head up/down, tensing your neck/jaw, or letting the tape slope down onto your upper traps in the back.

### Hips (`hips`)
- **App cue:** *Widest point around glutes*
- **Unit / step:** `in` (nearest `0.1"`)
- **How to measure:**
  1. Stand with feet together and glutes relaxed (do not clench).
  2. Wrap the tape horizontally around the **widest point of your glutes/hips** (viewed from the side in a mirror).
  3. Ensure the tape stays level around the front and back.
- **Note:** Required for the female U.S. Navy Body Fat % formula; optional for males.

### Body Fat % (`body_fat_pct`)
- **App cue:** *Direct DEXA, caliper, or BIA reading*
- **Unit / step:** `%` (nearest `0.1%`)
- **How to measure:**
  - Only log this if you have a direct reading from a **DEXA scan**, **skinfold calipers** (e.g., 3-site or 7-site Jackson-Pollock), or a **bioelectrical impedance (BIA)** smart scale.
  - If using a BIA smart scale, always measure under identical hydration conditions (morning fasted, after restroom) since hydration swings BIA readings heavily.
- **How the app uses it:** When a direct `body_fat_pct` reading is logged and fresh (≤ 30 days old), **Project: Rebirth** uses it directly. Otherwise, it automatically calculates your **U.S. Navy Body Fat %** from `height`, `waist`, `neck` (and `hips` for female).

---

## 5. Proportion Metrics

These measurements track muscular development and feed your silhouette ratios and lagging-muscle training directives.

![Limb and Frame Measurements](./images/measurements/limbs-frame.jpg)

### Shoulders (`shoulders`)
- **App cue:** *Widest point around deltoids, arms relaxed*
- **Unit / step:** `in` (nearest `0.1"`)
- **How to measure:**
  1. Stand tall with arms hanging naturally at your sides and shoulders relaxed (do not hunch forward or flare your lats).
  2. Wrap the tape horizontally around the **widest point of your outer deltoids** (usually about 1.5–2 inches below the bony top of each shoulder).
  3. Read the tape at the end of a normal exhale.
- **Tip:** This is the trickiest solo measurement because your hands must hold the tape in front. Keep your elbows/upper arms close to your sides as you bring your forearms gently in front of your chest to pinch the tape—or have a partner measure you with your arms completely hanging down.
- **Avoid:** Shrugging, flaring your lats, or letting the tape slip down your back.

### Chest (`chest`)
- **App cue:** *Nipple line, relaxed normal exhale*
- **Unit / step:** `in` (nearest `0.1"`)
- **How to measure:**
  1. Stand tall with arms hanging relaxed at your sides.
  2. Wrap the tape horizontally around your torso directly **across the nipple line** (for females, across the fullest part of the chest or consistently at the same landmark).
  3. Check in a mirror that the tape passes smoothly under your armpits and stays flat and horizontal across your shoulder blades.
  4. Take a normal breath, relax on a normal exhale, and read the tape.
- **Avoid:** Taking a deep breath to expand the ribcage, flaring your lats, or dropping the tape in the back.

### Arms (`arms`)
- **App cue:** *Flexed peak biceps circumference*
- **Unit / step:** `in` (nearest `0.1"`)
- **How to measure:**
  1. Raise your arm so your upper arm is parallel to the floor, bend your elbow to **90°**, and flex your biceps as hard as you can (classic front double-biceps position, cold—no pump).
  2. Wrap the tape perpendicularly around the **highest peak of your flexed biceps** (and the belly of the triceps underneath).
  3. Pull snug against the skin without compressing the muscle and record the reading.
- **Avoid:** Measuring right after an arm or upper-body workout, or measuring unflexed (the app's `Arms-to-Waist` `0.48–0.52` and `wrist × 2.5` targets assume a **flexed** arm measurement).

### Thighs (`thighs`)
- **App cue:** *Mid-to-upper thigh, standing relaxed*
- **Unit / step:** `in` (nearest `0.1"`)
- **How to measure:**
  1. Stand upright with feet slightly apart (about shoulder-width) and weight distributed evenly on both legs. Keep your quads **relaxed**.
  2. Wrap the tape horizontally around the **widest part of your upper-to-mid thigh**—typically ~1 inch below the gluteal fold (or pick a fixed distance above the top of your kneecap, e.g., `8"` above the patella, if you want an exact repeatable landmark).
  3. Verify the tape is level and snug without indenting the skin.
- **Avoid:** Shifting all your weight onto one leg, sitting down, or flexing the quad.

### Calves (`calves`)
- **App cue:** *Widest point standing evenly*
- **Unit / step:** `in` (nearest `0.1"`)
- **How to measure:**
  1. Stand upright with feet flat on the floor, shoulder-width apart, and weight evenly distributed between both legs.
  2. Wrap the tape horizontally around the **widest point of the calf** (gastrocnemius belly).
  3. Keep the calf relaxed (don't rise onto your toes) and read the tape.
- **Avoid:** Sitting down, shifting weight onto the measured leg, or flexing up onto your toes.

---

## 6. Suggested Check-In Routine

To keep every **Project: Rebirth** directive at **High Confidence** without spending much time measuring:

- **One-Time Setup (2 min):** Log `height` and `wrist`.
- **Daily / 3–7× per Week (10 sec):** Log morning fasted `weight` via the Quick-Log strip.
- **Weekly — e.g., Sunday Morning (30 sec):** Log `waist` after your weigh-in.
- **Every 2–4 Weeks — Full Check-In (3–4 min):** Log `shoulders`, `chest`, `arms`, `thighs`, `neck` (plus `hips` if used, `calves` monthly), and optionally attach a progress photo under the same morning lighting.
