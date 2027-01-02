import Foundation

enum SeedData {
    private static func daysAgo(_ days: Int) -> String {
        ISO8601DateFormatter.standard.string(from: Date().addingTimeInterval(Double(-days) * 86400))
    }

    private static func dayKeyOffset(_ days: Int) -> String {
        let date = Calendar.current.date(byAdding: .day, value: days, to: Date()) ?? Date()
        return dayKey(for: date)
    }

    static let dataset: AppDataset = AppDataset(
        exercises: [
            Exercise(
                id: "ex-incline-db-press",
                name: "Incline Dumbbell Press",
                muscleGroup: "chest",
                secondaryMuscles: ["shoulders", "triceps"],
                equipment: "dumbbell",
                leverageTier: "apex",
                cues: "30° bench angle. Drive shoulders into pad, lower to upper chest with 2-second eccentric, press smoothly.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Upper-chest thickness and pressing stability.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-barbell-bench",
                name: "Barbell Bench Press",
                muscleGroup: "chest",
                secondaryMuscles: ["triceps", "shoulders"],
                equipment: "barbell",
                leverageTier: "high",
                cues: "Arch upper back, plant feet hard, touch mid-sternum, drive bar slightly back toward rack.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Foundational horizontal pressing strength.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-weighted-pullup",
                name: "Weighted Pull-Up",
                muscleGroup: "back",
                secondaryMuscles: ["biceps", "core"],
                equipment: "bodyweight",
                leverageTier: "apex",
                cues: "Full dead hang at bottom, drive elbows down to ribs, chest to bar. No kipping.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Lat width and relative upper-body strength.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-chest-supported-row",
                name: "Chest-Supported Dumbbell Row",
                muscleGroup: "back",
                secondaryMuscles: ["biceps"],
                equipment: "dumbbell",
                leverageTier: "high",
                cues: "Pull elbows back toward hips, pause 1 second at peak contraction, stretch lats fully.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Strict upper-back thickness and V-taper.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-ohp",
                name: "Standing Overhead Press",
                muscleGroup: "shoulders",
                secondaryMuscles: ["triceps", "core"],
                equipment: "barbell",
                leverageTier: "high",
                cues: "Brace glutes and abs, press bar straight overhead, push head through window at lockout.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Broad, strong shoulders with zero momentum.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-lateral-raise",
                name: "Cable Lateral Raise",
                muscleGroup: "shoulders",
                secondaryMuscles: nil,
                equipment: "cable",
                leverageTier: "apex",
                cues: "Set cable at wrist height, sweep out to 30° scapular plane, control the negative.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Constant-tension side delt width.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-barbell-squat",
                name: "Back Squat",
                muscleGroup: "quads",
                secondaryMuscles: ["glutes", "core"],
                equipment: "barbell",
                leverageTier: "apex",
                cues: "Big belly brace, break hips and knees together, hit parallel or below, drive up explosively.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Explosive lower-body strength and drive.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-rdl",
                name: "Romanian Deadlift",
                muscleGroup: "hamstrings",
                secondaryMuscles: ["glutes", "back"],
                equipment: "barbell",
                leverageTier: "apex",
                cues: "Soft knees, hinge hips straight back keeping bar shaved against legs.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Posterior chain power.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-incline-curl",
                name: "Incline Dumbbell Curl",
                muscleGroup: "biceps",
                secondaryMuscles: nil,
                equipment: "dumbbell",
                leverageTier: "apex",
                cues: "Elbows pinned behind torso on 45° bench, supinate pinky up, zero shoulder swing.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Sleeves optional.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-rope-pushdown",
                name: "Cable Rope Triceps Pushdown",
                muscleGroup: "triceps",
                secondaryMuscles: nil,
                equipment: "cable",
                leverageTier: "high",
                cues: "Lock elbows to ribs, spread rope handles apart at bottom lockout, slow 2-second return.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Triceps lockout strength and definition.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-hanging-leg-raise",
                name: "Hanging Leg Raise",
                muscleGroup: "core",
                secondaryMuscles: nil,
                equipment: "bodyweight",
                leverageTier: "high",
                cues: "Curl pelvis toward ribs rather than just swinging legs. Pause at top.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Strict lower-ab and core control.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-sprint-intervals",
                name: "Sprint Intervals",
                muscleGroup: "full_body",
                secondaryMuscles: ["quads", "hamstrings", "calves"],
                equipment: "bodyweight",
                cues: "All-out 20-30s sprint efforts followed by 60-90s walk/jog recovery. Tall posture, aggressive arm drive.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Top-end speed and anaerobic power.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-tempo-run",
                name: "Tempo / Zone 2 Run",
                muscleGroup: "full_body",
                secondaryMuscles: ["quads", "hamstrings", "calves"],
                equipment: "bodyweight",
                cues: "Steady aerobic pace (conversational or threshold). Relaxed shoulders, quick cadence.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Aerobic base and relentless work capacity.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-kb-swing",
                name: "Kettlebell Swing",
                muscleGroup: "full_body",
                secondaryMuscles: ["glutes", "hamstrings", "core"],
                equipment: "kettlebell",
                cues: "Crisp hip hinge, snap glutes hard at top, let bell float to chest height with arms relaxed.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Explosive conditioning engine.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-standing-calf-raise",
                name: "Standing Calf Raise",
                muscleGroup: "calves",
                secondaryMuscles: nil,
                equipment: "machine",
                leverageTier: "apex",
                cues: "Full stretch at the bottom with a 2-second pause, drive straight up onto big toe, squeeze hard at peak.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Lower-leg power and sprint propulsion.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-seated-calf-raise",
                name: "Seated Calf Raise",
                muscleGroup: "calves",
                secondaryMuscles: nil,
                equipment: "machine",
                leverageTier: "high",
                cues: "Slow eccentric into deep soleus stretch, pause 2 seconds, press smoothly to full plantar flexion.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Soleus thickness and ankle stability.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-plate-neck-curl",
                name: "Plate Neck Curl",
                muscleGroup: "neck",
                secondaryMuscles: nil,
                equipment: "other",
                leverageTier: "apex",
                cues: "Lie supine with head off bench, pad a light plate on forehead, tuck chin smoothly to chest under full control.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Anterior neck density and frame presence.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-neck-extension",
                name: "Neck Harness Extension",
                muscleGroup: "neck",
                secondaryMuscles: nil,
                equipment: "other",
                leverageTier: "high",
                cues: "Seated hinge forward, brace hands on knees, extend neck smoothly through full controlled range without jerking.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Posterior neck armor and posture strength.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-reverse-curl",
                name: "Reverse EZ-Bar Curl",
                muscleGroup: "forearms",
                secondaryMuscles: ["biceps"],
                equipment: "barbell",
                leverageTier: "high",
                cues: "Pronated overhand grip, pin elbows to ribs, curl smoothly keeping wrists neutral to load the brachioradialis.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Forearm thickness and grip density.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            Exercise(
                id: "ex-db-wrist-curl",
                name: "Dumbbell Wrist Curl",
                muscleGroup: "forearms",
                secondaryMuscles: nil,
                equipment: "dumbbell",
                leverageTier: "high",
                cues: "Rest forearms flat on bench with wrists past edge, let dumbbells roll toward fingertips, flex wrists to full peak contraction.",
                videoUrl: nil,
                thumbnailUrl: nil,
                movieRefQuote: "Direct forearm flexor hypertrophy and crushing grip.",
                createdAt: daysAgo(30),
                updatedAt: daysAgo(30)
            ),
            // Expanded Compound: Upper Push
            Exercise(id: "ex-incline-bb-bench", name: "Incline Barbell Bench Press", aliases: ["Incline Bench", "Incline BB Bench"], muscleGroup: "chest", secondaryMuscles: ["shoulders", "triceps"], equipment: "barbell", leverageTier: "apex", cues: "30–45° incline. Retract shoulder blades, lower bar to upper chest below clavicles, drive straight up.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Heavy clavicular pec overload.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-flat-db-bench", name: "Flat Dumbbell Bench Press", aliases: ["DB Bench", "Dumbbell Bench Press"], muscleGroup: "chest", secondaryMuscles: ["triceps", "shoulders"], equipment: "dumbbell", leverageTier: "high", cues: "Deep controlled stretch at chest level, slight arc inward at top without banging bells together.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Joint-friendly horizontal pressing hypertrophy.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-pushup", name: "Push-Up", aliases: ["Pushup", "Push-Ups"], muscleGroup: "chest", secondaryMuscles: ["triceps", "shoulders", "core"], equipment: "bodyweight", leverageTier: "standard", cues: "Rigid hollow-body plank, elbows ~45° from ribs, chest to floor, protract scapulae cleanly at lockout.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Closed-chain pressing and scapular control.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-weighted-dip", name: "Weighted Parallel Bar Dip", aliases: ["Dips", "Weighted Dips", "Chest Dips"], muscleGroup: "chest", secondaryMuscles: ["triceps", "shoulders"], equipment: "bodyweight", leverageTier: "apex", cues: "Slight forward torso lean, descend until shoulders sit just below elbows, drive smoothly to full lockout.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Lower-pec sweep and heavy lockout power.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-seated-db-ohp", name: "Seated Dumbbell Shoulder Press", aliases: ["Seated DB OHP", "DB Shoulder Press"], muscleGroup: "shoulders", secondaryMuscles: ["triceps"], equipment: "dumbbell", leverageTier: "high", cues: "Back pad upright, elbows ~30° forward in scapular plane, press overhead without arching lower back.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Strict overhead hypertrophy with zero lower-back tax.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-close-grip-bench", name: "Close-Grip Bench Press", aliases: ["CGBP", "Close Grip Bench"], muscleGroup: "triceps", secondaryMuscles: ["chest", "shoulders"], equipment: "barbell", leverageTier: "high", cues: "Shoulder-width grip, tuck elbows close to ribs, touch lower sternum, lock out powerfully through triceps.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Compound triceps mass and pressing lockout.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Expanded Compound: Upper Pull
            Exercise(id: "ex-weighted-chinup", name: "Weighted Chin-Up", aliases: ["Chin-Up", "Chinup"], muscleGroup: "back", secondaryMuscles: ["biceps", "core"], equipment: "bodyweight", leverageTier: "apex", cues: "Supinated shoulder-width grip, full dead hang at bottom, pull collarbone to bar under strict control.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Lower-lat sweep and heavy compound biceps builder.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-lat-pulldown", name: "Lat Pulldown", aliases: ["Cable Pulldown", "Wide-Grip Pulldown"], muscleGroup: "back", secondaryMuscles: ["biceps"], equipment: "cable", leverageTier: "high", cues: "Lock knees under pad, depress shoulders first, drive elbows down toward hips to upper chest.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Braced vertical pull for controlled lat volume.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-bb-row", name: "Bent-Over Barbell Row", aliases: ["Barbell Row", "BB Row", "Pendlay Row"], muscleGroup: "back", secondaryMuscles: ["biceps", "core"], equipment: "barbell", leverageTier: "high", cues: "Hinge torso to ~30–45°, brace trunk hard, row bar explosively to lower ribs with zero hip heave.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Raw upper-back thickness and posterior chain bracing.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-single-arm-db-row", name: "Single-Arm Dumbbell Row", aliases: ["1-Arm DB Row", "One-Arm DB Row"], muscleGroup: "back", secondaryMuscles: ["biceps", "core"], equipment: "dumbbell", leverageTier: "high", cues: "Brace hand on bench, let shoulder protract into full lat stretch, sweep elbow back toward hip pocket.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Unilateral back balance and lat stretch.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-inverted-row", name: "Inverted Ring Row", aliases: ["Inverted Row", "Bodyweight Row", "Australian Pull-Up"], muscleGroup: "back", secondaryMuscles: ["biceps", "core"], equipment: "bodyweight", leverageTier: "standard", cues: "Rigid body line from heels to head, pull rings to ribs, squeeze shoulder blades together at top.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Closed-chain horizontal pulling counterpart to the push-up.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Expanded Compound: Lower Body
            Exercise(id: "ex-front-squat", name: "Barbell Front Squat", aliases: ["Front Squat"], muscleGroup: "quads", secondaryMuscles: ["glutes", "core"], equipment: "barbell", leverageTier: "apex", cues: "High elbows in front rack, upright torso, knees track forward over toes into full depth.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Pure quad dominance and upper-back posture under load.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hack-squat", name: "Hack Squat Machine", aliases: ["Hack Squat"], muscleGroup: "quads", secondaryMuscles: ["glutes"], equipment: "machine", leverageTier: "apex", cues: "Feet low-to-mid on sled, slow 3-second descent into deep knee flexion, drive smoothly without locking knees hard.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Maximum quad tension with zero lower-back bottleneck.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-leg-press", name: "45° Leg Press", aliases: ["Leg Press"], muscleGroup: "quads", secondaryMuscles: ["glutes"], equipment: "machine", leverageTier: "high", cues: "Keep lower back glued to pad throughout, lower sled to deep hip/knee bend, press through full foot.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "High-volume lower-body overload without axial fatigue.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-bulgarian-split-squat", name: "Bulgarian Split Squat", aliases: ["RFESS", "Rear-Foot-Elevated Split Squat", "Split Squat"], muscleGroup: "quads", secondaryMuscles: ["glutes", "core"], equipment: "dumbbell", leverageTier: "apex", cues: "Rear laces on bench, slight forward torso lean, drop back knee straight down and drive through front mid-foot.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Unilateral lower-body armor and hip stability.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-walking-lunge", name: "Dumbbell Walking Lunge", aliases: ["Walking Lunges", "DB Lunge"], muscleGroup: "quads", secondaryMuscles: ["glutes", "hamstrings"], equipment: "dumbbell", leverageTier: "high", cues: "Controlled stride length, gently kiss back knee to floor, drive cleanly into next step without wobbling.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Dynamic athletic leg strength and hip locomotion.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-trap-bar-dl", name: "Trap Bar Deadlift", aliases: ["Hex Bar Deadlift", "Trap Bar DL"], muscleGroup: "quads", secondaryMuscles: ["hamstrings", "glutes", "back"], equipment: "barbell", leverageTier: "apex", cues: "Center feet inside handles, pack lats, push floor away with balanced knee and hip extension.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Balanced total-body force production.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-conv-deadlift", name: "Conventional Deadlift", aliases: ["Deadlift", "Barbell Deadlift"], muscleGroup: "hamstrings", secondaryMuscles: ["glutes", "back", "core"], equipment: "barbell", leverageTier: "apex", cues: "Bar over mid-foot, pull slack out of bar before liftoff, wedge hips in and lock out glutes tall.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Foundational floor-pulling strength.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Expanded Isolations
            Exercise(id: "ex-overhead-tri-ext", name: "Overhead Cable Triceps Extension", aliases: ["Overhead Tricep Extension", "Cable French Press"], muscleGroup: "triceps", secondaryMuscles: nil, equipment: "cable", leverageTier: "apex", cues: "Face away from stack, keep elbows fixed high overhead, allow full stretch behind head before extending smoothly.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Lengthened long-head triceps mass.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-rear-delt-fly", name: "Reverse Pec Deck / Rear Delt Fly", aliases: ["Rear Delt Fly", "Reverse Pec Deck"], muscleGroup: "shoulders", secondaryMuscles: ["back"], equipment: "machine", leverageTier: "apex", cues: "Keep chest pressed to pad, sweep handles out wide rather than pinching shoulder blades hard together.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "3D posterior deltoid cap and shoulder balance.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-face-pull", name: "Cable Face Pull", aliases: ["Face Pull", "Rope Face Pull"], muscleGroup: "shoulders", secondaryMuscles: ["back"], equipment: "cable", leverageTier: "high", cues: "Pull rope toward forehead while externally rotating thumbs behind ears; hold 1-second peak contraction.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Rear delts, mid-traps, and rotator-cuff armor.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hammer-curl", name: "Dumbbell Hammer Curl", aliases: ["Hammer Curl", "Hammer Curls"], muscleGroup: "biceps", secondaryMuscles: ["forearms"], equipment: "dumbbell", leverageTier: "high", cues: "Neutral thumbs-up grip, pin elbows to ribs, curl smoothly to target brachialis and brachioradialis.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Upper-arm thickness and forearm tie-in.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-preacher-curl", name: "Preacher Curl", aliases: ["EZ-Bar Preacher Curl"], muscleGroup: "biceps", secondaryMuscles: nil, equipment: "barbell", leverageTier: "high", cues: "Lock backs of upper arms flat on pad, control bottom stretch without hyperextending elbows, curl smoothly.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Strict short-head biceps tension with zero body English.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-leg-extension", name: "Seated Leg Extension", aliases: ["Leg Extension"], muscleGroup: "quads", secondaryMuscles: nil, equipment: "machine", leverageTier: "high", cues: "Pull hips firmly into seat, drive shins to full lockout with a brief pause, lower with 2-second control.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Direct rectus femoris isolation.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-seated-leg-curl", name: "Seated Leg Curl", aliases: ["Seated Hamstring Curl"], muscleGroup: "hamstrings", secondaryMuscles: nil, equipment: "machine", leverageTier: "apex", cues: "Lock lap pad tight over thighs, drive heels back under seat, control full stretched return.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Lengthened knee-flexion hamstring hypertrophy.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-pec-deck", name: "Pec Deck Machine Fly", aliases: ["Pec Deck", "Machine Chest Fly"], muscleGroup: "chest", secondaryMuscles: nil, equipment: "machine", leverageTier: "high", cues: "Chest tall on pad, soft bend in elbows, sweep arms together across sternum with controlled deep stretch.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Constant-tension chest adduction.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Expanded Conditioning
            Exercise(id: "ex-incline-walk", name: "Incline Treadmill Walk", aliases: ["Zone 2 Walk", "Incline Walk"], muscleGroup: "full_body", secondaryMuscles: ["calves", "glutes"], equipment: "machine", leverageTier: "standard", cues: "10–12% incline at brisk conversational pace (Zone 2 HR). Avoid gripping handrails.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Zero-pounding aerobic base and recovery engine.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-assault-bike", name: "Assault Bike 60s Repeats", aliases: ["Air Bike Intervals", "Echo Bike"], muscleGroup: "full_body", secondaryMuscles: ["quads", "shoulders"], equipment: "machine", leverageTier: "standard", cues: "Push and pull arms aggressively in sync with leg drive; sustain hard glycolytic pace for full 60s.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Concentric-only anaerobic conditioning without leg pounding.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-sled-push", name: "Heavy Sled Push Sprint", aliases: ["Prowler Push", "Sled Push"], muscleGroup: "full_body", secondaryMuscles: ["quads", "glutes", "calves"], equipment: "other", leverageTier: "high", cues: "45° forward body lean, arms locked out or bent tight, drive forcefully through balls of feet in crisp bursts.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Explosive horizontal acceleration with minimal soreness.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Expanded Core (All 5 Spokes)
            Exercise(id: "ex-ab-wheel", name: "Ab Wheel Rollout", aliases: ["Ab Wheel", "Ab Rollout"], muscleGroup: "core", secondaryMuscles: nil, equipment: "other", leverageTier: "apex", cues: "Posterior pelvic tilt before rolling out, keep ribs tucked down and glutes squeezed—never let lower back sag.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Anti-extension trunk armor.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-back-extension", name: "45° Back Extension", aliases: ["Back Extension", "Hyperextension"], muscleGroup: "core", secondaryMuscles: ["glutes", "hamstrings"], equipment: "bodyweight", leverageTier: "high", cues: "Set pad at hip crease, hinge cleanly down, extend up to neutral spine without hyperextending lower back.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Posterior spinal erector armor and lower-back durability.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-jefferson-curl", name: "Jefferson Curl", aliases: ["Loaded Jefferson Curl"], muscleGroup: "core", secondaryMuscles: ["hamstrings"], equipment: "barbell", leverageTier: "high", cues: "Light load on elevated platform. Tuck chin and articulate slowly vertebra-by-vertebra down and back up.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Segmental spinal strength through full flexion-extension.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-pallof-press", name: "Cable Pallof Press", aliases: ["Pallof Press", "Anti-Rotation Press"], muscleGroup: "core", secondaryMuscles: nil, equipment: "cable", leverageTier: "high", cues: "Stand sideways to chest-height cable, press handle straight out, hold 2 seconds resisting torso rotation.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Rotational spine stability under asymmetric tension.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-suitcase-carry", name: "Heavy Suitcase Carry", aliases: ["Suitcase Carry", "Single-Arm Farmer Carry"], muscleGroup: "core", secondaryMuscles: ["back", "forearms"], equipment: "dumbbell", leverageTier: "high", cues: "Heavy weight in one hand only. Walk tall with level shoulders and zero lean toward or away from the load.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Lateral trunk bracing and crushing grip endurance.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 2: Compound Upper Push
            Exercise(id: "ex-seated-bb-ohp", name: "Seated Barbell Overhead Press", aliases: ["Seated BB OHP", "Seated Military Press"], muscleGroup: "shoulders", secondaryMuscles: ["triceps"], equipment: "barbell", leverageTier: "high", cues: "Set bench upright, brace upper back against pad, lower bar to upper chest and press straight overhead.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Braced barbell vertical pressing overload.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-machine-ohp", name: "Machine Shoulder Press", aliases: ["Shoulder Press Machine"], muscleGroup: "shoulders", secondaryMuscles: ["triceps"], equipment: "machine", leverageTier: "high", cues: "Adjust seat so handles start at ear level, drive overhead smoothly without shrugging traps.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Fixed-path deltoid hypertrophy with zero systemic bottleneck.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-incline-smith", name: "Smith Machine Incline Press", aliases: ["Smith Incline", "Smith Incline Bench"], muscleGroup: "chest", secondaryMuscles: ["shoulders", "triceps"], equipment: "machine", leverageTier: "high", cues: "30° bench aligned so bar touches upper chest below collarbones; slow eccentric, drive cleanly to lockout.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Locked-in clavicular pec tension close to failure.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-machine-chest-press", name: "Machine Chest Press", aliases: ["Chest Press Machine", "Converging Chest Press"], muscleGroup: "chest", secondaryMuscles: ["triceps", "shoulders"], equipment: "machine", leverageTier: "high", cues: "Keep shoulder blades pinned to pad, pause briefly in the deep stretch, press to full convergence.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "High-stability horizontal chest hypertrophy.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-decline-bb-bench", name: "Decline Barbell Bench Press", aliases: ["Decline Bench", "Decline BB Bench"], muscleGroup: "chest", secondaryMuscles: ["triceps", "shoulders"], equipment: "barbell", leverageTier: "standard", cues: "15–30° decline. Lock legs securely, touch lower sternum, press straight up over lower chest.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Costal lower-pec pressing strength.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-single-arm-cable-press", name: "Single-Arm Standing Cable Press", aliases: ["1-Arm Cable Press", "Single-Arm Cable Press"], muscleGroup: "chest", secondaryMuscles: ["shoulders", "triceps", "core"], equipment: "cable", leverageTier: "standard", cues: "Split stance facing away from stack, brace abs against rotation, press handle straight across midline.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Unilateral pressing fused with anti-rotation core stability.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 2: Compound Upper Pull
            Exercise(id: "ex-single-arm-pulldown", name: "Single-Arm Cable Pulldown", aliases: ["1-Arm Pulldown", "Unilateral Lat Pulldown"], muscleGroup: "back", secondaryMuscles: ["biceps"], equipment: "cable", leverageTier: "high", cues: "Half-kneeling or seated, lean slightly into cable line, drive elbow cleanly down to hip pocket.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Precision unilateral iliac lat alignment.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-high-to-low-row", name: "Machine High-to-Low Row", aliases: ["High-to-Low Row", "Hammer Strength High Row"], muscleGroup: "back", secondaryMuscles: ["biceps"], equipment: "machine", leverageTier: "apex", cues: "Chest glued to pad, pull elbows down and back at a 45° angle, pause 1 second at full lat squeeze.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Bridges vertical width and horizontal mid-back density.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-seated-cable-row", name: "Seated Cable Row", aliases: ["Cable Row", "Low Cable Row"], muscleGroup: "back", secondaryMuscles: ["biceps"], equipment: "cable", leverageTier: "high", cues: "Tall chest with slight forward reach at bottom stretch, pull handle to lower ribs without swinging torso.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Constant-tension horizontal back thickness.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-upright-row", name: "Barbell Upright Row", aliases: ["Upright Row", "Wide-Grip Upright Row"], muscleGroup: "shoulders", secondaryMuscles: ["back"], equipment: "barbell", leverageTier: "standard", cues: "Slightly wider than shoulder-width grip, lead with elbows up to chest height—stop before shoulder pinch.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Lateral delt and upper-trap yoke builder.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 2: Compound Lower Body
            Exercise(id: "ex-single-leg-rdl", name: "Single-Leg Dumbbell RDL", aliases: ["1-Leg DB RDL", "Single-Leg RDL", "B-Stance RDL"], muscleGroup: "hamstrings", secondaryMuscles: ["glutes", "core"], equipment: "dumbbell", leverageTier: "high", cues: "Soft working knee, keep hips square to floor as rear leg reaches straight back, snap glute to stand tall.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Unilateral posterior chain balance and hip control.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-nordic-curl", name: "Nordic Hamstring Curl", aliases: ["Nordic Curl", "Nordic Hamstring"], muscleGroup: "hamstrings", secondaryMuscles: ["glutes", "calves"], equipment: "bodyweight", leverageTier: "apex", cues: "Anchor ankles securely, keep hips extended straight, lower torso as slowly as possible under hamstring control.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Bulletproof eccentric hamstring armor and sprint resilience.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-pistol-squat", name: "Pistol Squat", aliases: ["Single-Leg Squat", "Bodyweight Pistol Squat"], muscleGroup: "quads", secondaryMuscles: ["glutes", "core"], equipment: "bodyweight", leverageTier: "standard", cues: "Extend free leg forward, descend smoothly into full single-leg depth keeping heel planted, drive straight up.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Relative-strength single-leg mastery.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hip-thrust", name: "Barbell Hip Thrust", aliases: ["Hip Thrust", "Glute Bridge"], muscleGroup: "glutes", secondaryMuscles: ["hamstrings"], equipment: "barbell", leverageTier: "apex", cues: "Upper back across bench, shins vertical at top, drive hips to full posterior pelvic tilt with 1-second pause.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Peak-contraction hip extension power.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 2: Isolations
            Exercise(id: "ex-low-high-cable-fly", name: "Low-to-High Cable Fly", aliases: ["Low-to-High Fly", "Incline Cable Fly"], muscleGroup: "chest", secondaryMuscles: ["shoulders"], equipment: "cable", leverageTier: "high", cues: "Set pulleys low, slight bend in elbows, sweep hands upward and together at collarbone height.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Pure clavicular upper-pec isolation.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-straight-arm-pulldown", name: "Straight-Arm Cable Pulldown", aliases: ["Lat Prayer", "Straight-Arm Pulldown"], muscleGroup: "back", secondaryMuscles: ["triceps"], equipment: "cable", leverageTier: "high", cues: "Hinge slightly at hips, keep arms long with soft elbow bend, sweep bar down to thighs through lats.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Direct shoulder-extension lat isolation.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-bb-shrug", name: "Barbell / Dumbbell Shrug", aliases: ["Barbell Shrug", "DB Shrug", "Shrugs"], muscleGroup: "back", secondaryMuscles: ["neck", "forearms"], equipment: "barbell", leverageTier: "high", cues: "Slight forward torso lean, elevate shoulders straight up toward ears without rolling, hold 1 second at top.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Upper-trapezius collar yoke thickness.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-db-lat-raise", name: "Dumbbell Lateral Raise", aliases: ["DB Lateral Raise", "Side Raises"], muscleGroup: "shoulders", secondaryMuscles: nil, equipment: "dumbbell", leverageTier: "high", cues: "Sweep bells out to sides in 30° scapular plane up to shoulder height; control eccentric with zero swing.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Shortened-bias lateral deltoid cap finisher.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-concentration-curl", name: "Concentration / Spider Curl", aliases: ["Spider Curl", "Concentration Curl"], muscleGroup: "biceps", secondaryMuscles: nil, equipment: "dumbbell", leverageTier: "standard", cues: "Brace upper arm vertically against inner thigh or incline bench, supinate pinky up hard at peak squeeze.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Peak-contraction short-head biceps finisher.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-lying-leg-curl", name: "Lying Leg Curl", aliases: ["Prone Leg Curl", "Lying Hamstring Curl"], muscleGroup: "hamstrings", secondaryMuscles: nil, equipment: "machine", leverageTier: "high", cues: "Press hips firmly into pad throughout—never let glutes pop up as heels curl toward glutes.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Shortened-bias knee-flexion hamstring isolation.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hip-adduction", name: "Seated Hip Adduction Machine", aliases: ["Hip Adduction", "Adductor Machine"], muscleGroup: "quads", secondaryMuscles: ["glutes"], equipment: "machine", leverageTier: "standard", cues: "Control a deep inner-thigh stretch at the open position, squeeze smoothly together with brief pause.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Inner-thigh density and groin resilience.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hip-abduction", name: "Cable / Machine Hip Abduction", aliases: ["Hip Abduction", "Abductor Machine"], muscleGroup: "glutes", secondaryMuscles: nil, equipment: "machine", leverageTier: "standard", cues: "Sit tall or lean slightly forward, drive knees outward smoothly through upper-lateral glute medius.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Pelvic stability and upper-glute shelf.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 2: Conditioning
            Exercise(id: "ex-threshold-row", name: "20-Min Threshold Row Erg", aliases: ["Threshold Row", "Rowing Erg", "Concept2 Row"], muscleGroup: "full_body", secondaryMuscles: ["back", "quads"], equipment: "machine", leverageTier: "standard", cues: "Drive legs first, hinge torso, finish handle to lower ribs; hold steady Zone 3–4 split pace for 20 minutes.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Low-impact full-body lactate threshold engine.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-ruck-march", name: "Weighted Ruck March", aliases: ["Ruck", "Rucking", "Weighted Walk"], muscleGroup: "full_body", secondaryMuscles: ["calves", "glutes", "back"], equipment: "other", leverageTier: "standard", cues: "30–45 lb pack strapped high and tight, brisk purposeful stride, maintain upright thoracic posture.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Field-ready aerobic endurance and loaded posture stamina.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-jump-rope", name: "Double-Under / Speed Rope Intervals", aliases: ["Jump Rope", "Speed Rope", "Skipping"], muscleGroup: "full_body", secondaryMuscles: ["calves", "shoulders"], equipment: "other", leverageTier: "standard", cues: "Stay light on balls of feet, elbows tucked to ribs, spin rope from wrists at crisp rhythmic cadence.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Footwork elasticity and compact cardiovascular grit.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-tempo-run-threshold", name: "Lactate Threshold Tempo Run", aliases: ["Threshold Run", "20-Min Tempo Run"], muscleGroup: "full_body", secondaryMuscles: ["quads", "hamstrings", "calves"], equipment: "bodyweight", leverageTier: "standard", cues: "Sustained comfortably-hard pace (Zone 3–4) for 20 minutes after 10-minute easy warmup.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Raises sustainable cruising speed under fatigue.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 2: Core
            Exercise(id: "ex-cable-crunch", name: "Kneeling Cable Crunch", aliases: ["Cable Crunch", "Rope Crunch"], muscleGroup: "core", secondaryMuscles: nil, equipment: "cable", leverageTier: "apex", cues: "Lock hips stationary above knees, hold rope at temples, curl ribs down toward pelvis—do not hinge at hips.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Loadable rectus abdominis hypertrophy.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hollow-hold", name: "Hollow Body Hold", aliases: ["Hollow Hold", "Dead Bug"], muscleGroup: "core", secondaryMuscles: nil, equipment: "bodyweight", leverageTier: "high", cues: "Press lower back flat into floor with zero gap, lift shoulder blades and extended legs, breathe behind brace.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Isometric anti-extension gymnastic core tension.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-cable-woodchop", name: "High-to-Low Cable Woodchop", aliases: ["Cable Woodchop", "Woodchopper"], muscleGroup: "core", secondaryMuscles: nil, equipment: "cable", leverageTier: "high", cues: "Pivot back foot and rotate torso explosively across diagonal plane keeping arms long; control return.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Rotational oblique torque and athletic power transfer.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-farmers-walk", name: "Farmer's Walk", aliases: ["Farmers Carry", "Farmer Carry"], muscleGroup: "core", secondaryMuscles: ["forearms", "back"], equipment: "dumbbell", leverageTier: "apex", cues: "Heavy matched loads in both hands, pack shoulders down and back, take quick controlled steps with rigid trunk.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Total-body loaded locomotion and crushing grip.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-side-plank", name: "Weighted / Copenhagen Side Plank", aliases: ["Side Plank", "Copenhagen Plank"], muscleGroup: "core", secondaryMuscles: nil, equipment: "bodyweight", leverageTier: "high", cues: "Stack elbow under shoulder, drive hips high into a straight line from ankles to head, hold with steady breath.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Lateral trunk and adductor isometric durability.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 3: Compound Upper Push
            Exercise(id: "ex-ring-pushup", name: "Gymnastic Ring Push-Up", aliases: ["Ring Push-Up", "Ring Pushups"], muscleGroup: "chest", secondaryMuscles: ["triceps", "shoulders", "core"], equipment: "bodyweight", leverageTier: "high", cues: "Suspend rings just above floor, descend into deep pec stretch, press and turn rings out (RTO) cleanly at top.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Unstable closed-chain pec hypertrophy and shoulder stability.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-landmine-press", name: "Half-Kneeling Landmine Press", aliases: ["Landmine Press", "Single-Arm Landmine Press"], muscleGroup: "shoulders", secondaryMuscles: ["chest", "triceps", "core"], equipment: "barbell", leverageTier: "high", cues: "Kneel tall with glute squeezed, press barbell sleeve along natural upward arc without leaning back.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Joint-friendly diagonal pressing and anti-rotation control.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-arnold-press", name: "Seated Arnold Press", aliases: ["Arnold Press"], muscleGroup: "shoulders", secondaryMuscles: ["triceps"], equipment: "dumbbell", leverageTier: "high", cues: "Start palms facing chest at bottom, smoothly rotate wrists out as you press overhead to full extension.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Full-ROM anterior and lateral deltoid development.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-push-press", name: "Barbell Push Press", aliases: ["Push Press"], muscleGroup: "shoulders", secondaryMuscles: ["triceps", "quads", "core"], equipment: "barbell", leverageTier: "high", cues: "Crisp shallow vertical knee dip with upright torso, explode through hips and lock bar overhead aggressively.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Ballistic overhead power and total-body force transfer.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hspu", name: "Handstand Push-Up", aliases: ["HSPU", "Wall Handstand Push-Up"], muscleGroup: "shoulders", secondaryMuscles: ["triceps", "core"], equipment: "bodyweight", leverageTier: "high", cues: "Hollow-body line against wall, lower head smoothly to tripod position in front of hands, press cleanly to lockout.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Free-body closed-chain vertical pressing mastery.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 3: Compound Upper Pull
            Exercise(id: "ex-neutral-pullup", name: "Neutral-Grip Pull-Up", aliases: ["Neutral Pull-Up", "Hammer-Grip Pull-Up"], muscleGroup: "back", secondaryMuscles: ["biceps", "forearms", "core"], equipment: "bodyweight", leverageTier: "apex", cues: "Palms facing each other at shoulder width, dead hang at bottom, drive elbows straight down to ribs.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Joint-friendly lat width and brachioradialis tie-in.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-tbar-row", name: "Chest-Supported T-Bar Row", aliases: ["T-Bar Row", "Lever T-Bar Row"], muscleGroup: "back", secondaryMuscles: ["biceps"], equipment: "machine", leverageTier: "apex", cues: "Keep sternum pinned to pad, allow full scapular protraction at bottom, row hard to full mid-back squeeze.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Heavy upper-back thickness with zero spinal fatigue.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-meadows-row", name: "Landmine Meadows Row", aliases: ["Meadows Row", "Single-Arm Landmine Row"], muscleGroup: "back", secondaryMuscles: ["biceps", "forearms", "core"], equipment: "barbell", leverageTier: "high", cues: "Stand perpendicular to barbell sleeve, brace free forearm on thigh, drive elbow high and back through upper lats.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Unilateral upper-back density and grip overload.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-pendlay-row", name: "Pendlay Row", aliases: ["Strict Floor Row", "Dead-Stop Barbell Row"], muscleGroup: "back", secondaryMuscles: ["biceps", "core"], equipment: "barbell", leverageTier: "high", cues: "Torso parallel to floor, pull bar explosively from dead stop to lower chest, return cleanly to floor each rep.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Explosive dead-stop horizontal pulling power.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 3: Compound Lower Body
            Exercise(id: "ex-goblet-squat", name: "Kettlebell / Dumbbell Goblet Squat", aliases: ["Goblet Squat"], muscleGroup: "quads", secondaryMuscles: ["glutes", "core"], equipment: "kettlebell", leverageTier: "standard", cues: "Hold weight tight against sternum, elbows inside knees at bottom depth, keep chest proud throughout.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Clean anterior-loaded squat mechanics and mobility.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-reverse-lunge", name: "Dumbbell Reverse Lunge", aliases: ["Reverse Lunge", "DB Reverse Lunge"], muscleGroup: "glutes", secondaryMuscles: ["quads", "hamstrings"], equipment: "dumbbell", leverageTier: "high", cues: "Step straight back into deep hip flexion with vertical front shin, drive powerfully through front heel.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Knee-friendly unilateral glute and quad builder.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-step-up", name: "Weighted Box Step-Up", aliases: ["Step-Up", "DB Step-Up"], muscleGroup: "quads", secondaryMuscles: ["glutes", "calves"], equipment: "dumbbell", leverageTier: "high", cues: "Plant full foot on knee-height box, drive up strictly through top leg without bouncing off bottom toe.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Single-leg concentric drive and athletic hip stability.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-good-morning", name: "Barbell Good Morning", aliases: ["Good Morning"], muscleGroup: "hamstrings", secondaryMuscles: ["glutes", "back", "core"], equipment: "barbell", leverageTier: "high", cues: "Bar seated securely across upper back, soft knees, push hips straight back until torso nears parallel.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Posterior-chain hinge strength and spinal erector armor.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 3: Isolations
            Exercise(id: "ex-ez-bar-curl", name: "Standing EZ-Bar Curl", aliases: ["EZ-Bar Curl", "Barbell Curl"], muscleGroup: "biceps", secondaryMuscles: ["forearms"], equipment: "barbell", leverageTier: "high", cues: "Pin elbows slightly in front of ribs, curl smoothly to full contraction without swinging lower back.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Classic bilateral biceps overload.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-skullcrusher", name: "EZ-Bar Skullcrusher", aliases: ["Skullcrusher", "Lying Triceps Extension"], muscleGroup: "triceps", secondaryMuscles: nil, equipment: "barbell", leverageTier: "apex", cues: "Angle upper arms slightly behind vertical, lower bar smoothly behind forehead into deep stretch, extend cleanly.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Heavy lengthened-bias triceps mass builder.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-single-arm-cable-pushdown", name: "Single-Arm Cable Triceps Extension", aliases: ["Single-Arm Pushdown", "Cross-Body Triceps Extension"], muscleGroup: "triceps", secondaryMuscles: nil, equipment: "cable", leverageTier: "high", cues: "Grab bare cable ball or cuff, sweep elbow straight down and slightly across hip into full lockout.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Precision unilateral triceps alignment with zero elbow strain.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-lateral-neck-flexion", name: "Lateral Neck Flexion", aliases: ["Side Neck Curl", "Neck Side Flexion"], muscleGroup: "neck", secondaryMuscles: nil, equipment: "other", leverageTier: "high", cues: "Lie sideways on bench with padded plate on temple, lower ear smoothly and flex laterally under full control.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "360-degree lateral neck width and collar armor.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 3: Conditioning
            Exercise(id: "ex-skierg-intervals", name: "SkiErg 500m Repeats", aliases: ["SkiErg", "Ski Erg Intervals"], muscleGroup: "full_body", secondaryMuscles: ["back", "triceps", "core"], equipment: "machine", leverageTier: "standard", cues: "Reach tall on toes, hinge hips hard while pulling handles past thighs; crisp rhythm with zero lower-body impact.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Upper-body and trunk glycolytic engine.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hill-sprints", name: "Hill Sprints", aliases: ["Incline Sprints", "Uphill Sprints"], muscleGroup: "full_body", secondaryMuscles: ["glutes", "hamstrings", "quads", "calves"], equipment: "bodyweight", leverageTier: "high", cues: "8–12% grade, 10–15 second all-out efforts driving knees high and punching arms; walk down for full recovery.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Explosive sprint mechanics with reduced hamstring-strain risk.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 3: Core
            Exercise(id: "ex-dead-hang", name: "Active / Weighted Dead Hang", aliases: ["Dead Hang", "Bar Hang"], muscleGroup: "core", secondaryMuscles: ["forearms", "back"], equipment: "bodyweight", leverageTier: "high", cues: "Full grip on pull-up bar, breathe steadily while decompressing spine and bracing ribs lightly.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Shoulder decompression, grip endurance, and hanging stamina.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-reverse-hyper", name: "Reverse Hyperextension", aliases: ["Reverse Hyper"], muscleGroup: "core", secondaryMuscles: ["glutes", "hamstrings"], equipment: "machine", leverageTier: "high", cues: "Brace torso on pad, swing legs smoothly up to horizontal using glutes and lower back without jerking.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Posterior-chain decompression and lumbar resilience.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 4: Completing 26/26 3D Anatomy Regions
            Exercise(id: "ex-tibialis-raise", name: "Tibialis Raise", aliases: ["Wall Tibialis Raise", "Tib Raise", "Tib Bar Raise"], muscleGroup: "calves", secondaryMuscles: nil, equipment: "bodyweight", leverageTier: "standard", cues: "Lean back against wall with feet out in front, pull toes high toward shins, pause at peak dorsiflexion.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Front-shin armor protecting knees and ankles during sprints.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-serratus-punch", name: "Cable Serratus Punch", aliases: ["Serratus Punch", "Scapular Protraction Press"], muscleGroup: "chest", secondaryMuscles: ["shoulders"], equipment: "cable", leverageTier: "standard", cues: "Keep elbow locked straight, drive shoulder blade smoothly forward around ribcage into peak protraction.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Rib-cage serratus armor and overhead scapular stability.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-front-raise", name: "Dumbbell / Cable Front Raise", aliases: ["Front Raise", "DB Front Raise", "Cable Front Raise"], muscleGroup: "shoulders", secondaryMuscles: nil, equipment: "dumbbell", leverageTier: "standard", cues: "Slight elbow bend, raise weight smoothly to eye level in front of torso with zero lower-back swing.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Direct anterior deltoid isolation.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-kelso-shrug", name: "Chest-Supported Kelso Shrug", aliases: ["Kelso Shrug", "Prone Trap Shrug", "Scapular Retraction Row"], muscleGroup: "back", secondaryMuscles: ["shoulders"], equipment: "dumbbell", leverageTier: "high", cues: "Lie chest-down on 30° incline bench with arms hanging straight, retract shoulder blades hard without bending elbows.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Direct mid and lower trapezius thickness.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            // Batch 5: Olympic Weightlifting — Cleans, Snatches, Jerks & Pulls
            Exercise(id: "ex-clean", name: "Clean", aliases: ["Squat Clean", "Full Clean", "Barbell Clean"], muscleGroup: "full_body", secondaryMuscles: ["quads", "glutes", "hamstrings", "back", "core"], equipment: "barbell", leverageTier: "apex", cues: "Pull bar smoothly from the floor with tight lats, reach explosive triple extension at mid-thigh, pull under rapidly into a full front squat catch, and stand up tall.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Foundational Olympic clean: floor pull to full squat reception.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-power-clean", name: "Power Clean", aliases: ["Barbell Power Clean"], muscleGroup: "full_body", secondaryMuscles: ["glutes", "hamstrings", "quads", "back"], equipment: "barbell", leverageTier: "apex", cues: "Pull from the floor, extend violently through hips and ankles, snap elbows fast to catch in a quarter squat above parallel, then stand tall.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Explosive floor-to-rack power received in a quarter squat.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-muscle-clean", name: "Muscle Clean", aliases: ["Barbell Muscle Clean"], muscleGroup: "full_body", secondaryMuscles: ["back", "shoulders", "glutes", "hamstrings"], equipment: "barbell", leverageTier: "standard", cues: "Pull from the floor into tall extension and turn the bar directly over into the front rack with zero knee re-bend or squat in the catch.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Strict turnover strength and bar-path discipline with no squat catch.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hang-clean", name: "Hang Clean", aliases: ["Hang Squat Clean", "Barbell Hang Clean"], muscleGroup: "full_body", secondaryMuscles: ["quads", "glutes", "hamstrings", "back", "core"], equipment: "barbell", leverageTier: "apex", cues: "Initiate from the hang just above the knee with shoulders over the bar, drive hips through violently, drop under into a full front squat catch, and stand up.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Explosive above-the-knee pull into a full squat clean.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hang-power-clean", name: "Hang Power Clean", aliases: ["Barbell Hang Power Clean"], muscleGroup: "full_body", secondaryMuscles: ["glutes", "hamstrings", "quads", "back"], equipment: "barbell", leverageTier: "apex", cues: "Start from the hang just above the knee, explode vertically through triple extension, and whip elbows through to catch in a crisp quarter squat.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Athletic hip-extension power from the hang to a quarter-squat catch.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hang-muscle-clean", name: "Hang Muscle Clean", aliases: ["Barbell Hang Muscle Clean"], muscleGroup: "full_body", secondaryMuscles: ["back", "shoulders", "glutes", "hamstrings"], equipment: "barbell", leverageTier: "standard", cues: "Begin just above the knee, extend tall through hips and legs, and pull the bar continuously into the front rack with no squat or knee re-bend.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Upper-back pull-through and rapid rack turnover from the hang.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-high-hang-clean", name: "High Hang Clean", aliases: ["High Hang Squat Clean", "Hip Clean", "Pocket Clean"], muscleGroup: "full_body", secondaryMuscles: ["quads", "glutes", "back", "core"], equipment: "barbell", leverageTier: "high", cues: "Start above the default hang with torso upright and bar at the hip crease, dip briefly, explode straight up, and snap under into a full squat catch.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Pure speed under the bar from the high-hang power position.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-high-hang-power-clean", name: "High Hang Power Clean", aliases: ["Hip Power Clean", "Pocket Power Clean"], muscleGroup: "full_body", secondaryMuscles: ["glutes", "quads", "back"], equipment: "barbell", leverageTier: "high", cues: "Initiate above the default hang at the upper thigh/hip crease, drive legs hard straight up, and punch elbows through into a quarter-squat catch.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Rapid vertical drive and turnover from the high hang.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-low-hang-clean", name: "Low Hang Clean", aliases: ["Low Hang Squat Clean", "Below-the-Knee Clean"], muscleGroup: "full_body", secondaryMuscles: ["quads", "hamstrings", "glutes", "back", "core"], equipment: "barbell", leverageTier: "high", cues: "Start below the default hang just beneath the knee, keep bar tight to shins past the knees, accelerate into extension, and catch in a full squat.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Reinforces knee-clearance mechanics into a full squat clean.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-low-hang-power-clean", name: "Low Hang Power Clean", aliases: ["Below-the-Knee Power Clean"], muscleGroup: "full_body", secondaryMuscles: ["hamstrings", "glutes", "quads", "back"], equipment: "barbell", leverageTier: "high", cues: "Initiate below the default hang just beneath the knee, sweep bar close past the knees into explosive hip drive, and receive in a quarter squat.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Builds patience past the knee and explosive power-clean reception.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-snatch", name: "Snatch", aliases: ["Squat Snatch", "Full Snatch", "Barbell Snatch"], muscleGroup: "full_body", secondaryMuscles: ["quads", "glutes", "hamstrings", "shoulders", "back", "core"], equipment: "barbell", leverageTier: "apex", cues: "Wide snatch grip from the floor; stay over the bar past the knees, explode tall at the hip crease, drop rapidly into a full overhead squat catch, and stand up.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Ultimate single-motion barbell speed, precision, and overhead mobility.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-power-snatch", name: "Power Snatch", aliases: ["Barbell Power Snatch"], muscleGroup: "full_body", secondaryMuscles: ["glutes", "hamstrings", "shoulders", "back", "quads"], equipment: "barbell", leverageTier: "apex", cues: "Pull with wide snatch grip from the floor, extend violently through hips, punch actively overhead to catch in a quarter squat above parallel, and stand tall.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Explosive floor-to-overhead power received in a quarter squat.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-muscle-snatch", name: "Muscle Snatch", aliases: ["Barbell Muscle Snatch"], muscleGroup: "full_body", secondaryMuscles: ["shoulders", "back", "glutes", "hamstrings"], equipment: "barbell", leverageTier: "standard", cues: "Pull from the floor into tall extension and press/turn the bar straight overhead in one continuous arc with zero squat or knee re-bend in the catch.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Strict snatch turnover, upper-back drive, and overhead lockout strength.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hang-snatch", name: "Hang Snatch", aliases: ["Hang Squat Snatch", "Barbell Hang Snatch"], muscleGroup: "full_body", secondaryMuscles: ["quads", "glutes", "hamstrings", "shoulders", "back", "core"], equipment: "barbell", leverageTier: "apex", cues: "Start from the hang just above the knee with wide snatch grip, drive hips explosively into the bar, drop fast into a full overhead squat catch, and stand up.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Above-the-knee explosive pull into a full overhead squat snatch.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hang-power-snatch", name: "Hang Power Snatch", aliases: ["Barbell Hang Power Snatch"], muscleGroup: "full_body", secondaryMuscles: ["glutes", "hamstrings", "shoulders", "back"], equipment: "barbell", leverageTier: "apex", cues: "Initiate from the hang just above the knee, accelerate through the hip crease, and punch straight into a locked-out quarter-squat catch overhead.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Crisp hip-power snatch from the hang to a quarter-squat catch.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-hang-muscle-snatch", name: "Hang Muscle Snatch", aliases: ["Barbell Hang Muscle Snatch"], muscleGroup: "full_body", secondaryMuscles: ["shoulders", "back", "glutes", "hamstrings"], equipment: "barbell", leverageTier: "standard", cues: "Start just above the knee, extend tall through legs and hips, and guide the bar close to the body straight overhead with no squat or knee re-bend.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Snatch bar-path control and strict overhead turnover from the hang.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-high-hang-snatch", name: "High Hang Snatch", aliases: ["High Hang Squat Snatch", "Hip Snatch", "Pocket Snatch"], muscleGroup: "full_body", secondaryMuscles: ["quads", "glutes", "shoulders", "back", "core"], equipment: "barbell", leverageTier: "high", cues: "Begin above the default hang with torso vertical and bar in the hip crease, dip briefly, explode vertically, and snap under into a full overhead squat.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "High-speed drop under the bar from the snatch power position.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-high-hang-power-snatch", name: "High Hang Power Snatch", aliases: ["Hip Power Snatch", "Pocket Power Snatch"], muscleGroup: "full_body", secondaryMuscles: ["glutes", "quads", "shoulders", "back"], equipment: "barbell", leverageTier: "high", cues: "Initiate above the default hang at the hip crease, drive straight up through the floor, and punch overhead into a sharp quarter-squat catch.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Pure vertical extension and aggressive overhead lockout from the high hang.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-low-hang-snatch", name: "Low Hang Snatch", aliases: ["Low Hang Squat Snatch", "Below-the-Knee Snatch"], muscleGroup: "full_body", secondaryMuscles: ["quads", "hamstrings", "glutes", "shoulders", "back", "core"], equipment: "barbell", leverageTier: "high", cues: "Start below the default hang just beneath the knee, keep shoulders over the bar past the knees, accelerate into the hip crease, and catch in a full overhead squat.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Grooves tight knee clearance into a full squat snatch.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-low-hang-power-snatch", name: "Low Hang Power Snatch", aliases: ["Below-the-Knee Power Snatch"], muscleGroup: "full_body", secondaryMuscles: ["hamstrings", "glutes", "shoulders", "back"], equipment: "barbell", leverageTier: "high", cues: "Start below the default hang just beneath the knee, sweep bar tight past the knees into explosive extension, and lock out overhead in a quarter squat.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Combines below-the-knee positioning with crisp power-snatch reception.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-split-jerk", name: "Split Jerk", aliases: ["Barbell Split Jerk", "Jerk"], muscleGroup: "full_body", secondaryMuscles: ["shoulders", "triceps", "quads", "core"], equipment: "barbell", leverageTier: "apex", cues: "From front rack, perform a short vertical dip and violent leg drive, split feet rapidly front-to-back as you punch under to lockout, then recover front foot first.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Highest-load overhead reception using a fast athletic split stance.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-push-jerk", name: "Push Jerk", aliases: ["Barbell Push Jerk"], muscleGroup: "full_body", secondaryMuscles: ["shoulders", "triceps", "quads", "core"], equipment: "barbell", leverageTier: "high", cues: "Short vertical dip from front rack, drive bar upward with legs, and drop quickly under the bar into a partial quarter squat with locked elbows before standing up.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Explosive bilateral dip-drive-redip overhead power.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-power-jerk", name: "Power Jerk", aliases: ["Barbell Power Jerk"], muscleGroup: "full_body", secondaryMuscles: ["shoulders", "triceps", "quads", "core"], equipment: "barbell", leverageTier: "high", cues: "Drive bar aggressively off the shoulders from a tight dip, move feet out sharply into a receiving stance, punch under into a firm quarter squat, and stand tall.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Aggressive foot-repositioning bilateral jerk caught above parallel.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-clean-and-jerk", name: "Clean & Jerk", aliases: ["Clean and Jerk", "C&J", "Olympic Clean & Jerk"], muscleGroup: "full_body", secondaryMuscles: ["quads", "glutes", "hamstrings", "shoulders", "back", "triceps", "core"], equipment: "barbell", leverageTier: "apex", cues: "Pull bar from the floor into a full squat clean, stand tall to settle the front rack, then execute a crisp dip-drive and jerk to full overhead lockout.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Full competition floor-to-overhead strength and explosive power.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-clean-pull", name: "Clean Pull", aliases: ["Barbell Clean Pull", "Clean High Pull"], muscleGroup: "full_body", secondaryMuscles: ["hamstrings", "glutes", "back", "quads"], equipment: "barbell", leverageTier: "high", cues: "Clean grip from the floor; control past the knees, accelerate explosively through triple extension with a forceful trap shrug, keeping arms straight through contact.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Overloads triple-extension force and clean pulling mechanics.", createdAt: daysAgo(30), updatedAt: daysAgo(30)),
            Exercise(id: "ex-snatch-pull", name: "Snatch Pull", aliases: ["Barbell Snatch Pull", "Snatch High Pull"], muscleGroup: "full_body", secondaryMuscles: ["hamstrings", "glutes", "back", "quads"], equipment: "barbell", leverageTier: "high", cues: "Wide snatch grip from the floor; maintain back angle past the knees, drive violently through hips and ankles with a tall shrug and tight bar path.", videoUrl: nil, thumbnailUrl: nil, movieRefQuote: "Builds snatch first- and second-pull strength beyond snatch loads.", createdAt: daysAgo(30), updatedAt: daysAgo(30))
        ],
        templates: [
            WorkoutTemplate(
                id: "tpl-push-a",
                name: "Upper Push A — Clavicular Armor",
                codename: "PUSH A",
                description: "Heavy clavicular chest and weighted dips backed by medial-delt width, long-head triceps, and anti-extension trunk armor.",
                focus: "Upper Chest · Medial Delts · Triceps · Core",
                createdAt: daysAgo(28),
                exercises: [
                    TemplateExercise(id: "te-pa-1", templateId: "tpl-push-a", exerciseId: "ex-incline-bb-bench", orderIndex: 0, targetSets: 4, targetReps: "5-7", restSeconds: 150, notes: "Strength anchor — build the upper-chest shelf."),
                    TemplateExercise(id: "te-pa-2", templateId: "tpl-push-a", exerciseId: "ex-weighted-dip", orderIndex: 1, targetSets: 3, targetReps: "6-10", restSeconds: 120, notes: "Closed-chain Z2 relative strength & lower-pec sweep."),
                    TemplateExercise(id: "te-pa-3", templateId: "tpl-push-a", exerciseId: "ex-seated-db-ohp", orderIndex: 2, targetSets: 3, targetReps: "8-10", restSeconds: 105),
                    TemplateExercise(id: "te-pa-4", templateId: "tpl-push-a", exerciseId: "ex-lateral-raise", orderIndex: 3, targetSets: 4, targetReps: "12-15", restSeconds: 60, notes: "#1 silhouette priority — constant-tension side delt cap."),
                    TemplateExercise(id: "te-pa-5", templateId: "tpl-push-a", exerciseId: "ex-overhead-tri-ext", orderIndex: 4, targetSets: 3, targetReps: "10-12", restSeconds: 75, notes: "Lengthened-bias triceps long-head hypertrophy."),
                    TemplateExercise(id: "te-pa-6", templateId: "tpl-push-a", exerciseId: "ex-ab-wheel", orderIndex: 5, targetSets: 3, targetReps: "10-12", restSeconds: 60, notes: "360° trunk armor — anti-extension.")
                ]
            ),
            WorkoutTemplate(
                id: "tpl-pull-a",
                name: "Upper Pull A — V-Taper & Width",
                codename: "PULL A",
                description: "Weighted vertical pulling and chest-supported thickness paired with rear-delt caps, lengthened biceps, and anterior neck armor.",
                focus: "Lats · Upper Back · Rear Delts · Biceps · Neck",
                createdAt: daysAgo(28),
                exercises: [
                    TemplateExercise(id: "te-pla-1", templateId: "tpl-pull-a", exerciseId: "ex-weighted-pullup", orderIndex: 0, targetSets: 4, targetReps: "5-8", restSeconds: 150, notes: "Relative-strength anchor & primary lat-width builder."),
                    TemplateExercise(id: "te-pla-2", templateId: "tpl-pull-a", exerciseId: "ex-tbar-row", orderIndex: 1, targetSets: 4, targetReps: "8-10", restSeconds: 120, notes: "Braced Z0 mid-back thickness with zero lower-back fatigue."),
                    TemplateExercise(id: "te-pla-3", templateId: "tpl-pull-a", exerciseId: "ex-high-to-low-row", orderIndex: 2, targetSets: 3, targetReps: "10-12", restSeconds: 90, notes: "High-to-low Y:+1 vector for lower-lat V-taper sweep."),
                    TemplateExercise(id: "te-pla-4", templateId: "tpl-pull-a", exerciseId: "ex-rear-delt-fly", orderIndex: 3, targetSets: 4, targetReps: "12-15", restSeconds: 60, notes: "3D shoulder cap & posterior shoulder balance."),
                    TemplateExercise(id: "te-pla-5", templateId: "tpl-pull-a", exerciseId: "ex-incline-curl", orderIndex: 4, targetSets: 3, targetReps: "10-12", restSeconds: 75, notes: "Lengthened-bias biceps long-head hypertrophy."),
                    TemplateExercise(id: "te-pla-6", templateId: "tpl-pull-a", exerciseId: "ex-plate-neck-curl", orderIndex: 5, targetSets: 3, targetReps: "15-20", restSeconds: 60, notes: "Tier 2 collar symmetry — anterior neck thickness.")
                ]
            ),
            WorkoutTemplate(
                id: "tpl-legs-a",
                name: "Lower Body A — Quad Drive & Hinge",
                codename: "LEGS A",
                description: "Heavy axial squatting and RDL strength anchored with unilateral athletic drive, lengthened hamstrings, calves, and flexion core.",
                focus: "Quads · Hamstrings · Calves · Core",
                createdAt: daysAgo(28),
                exercises: [
                    TemplateExercise(id: "te-la-1", templateId: "tpl-legs-a", exerciseId: "ex-barbell-squat", orderIndex: 0, targetSets: 4, targetReps: "5-6", restSeconds: 180, notes: "Foundational lower-body strength & quad/glute mass."),
                    TemplateExercise(id: "te-la-2", templateId: "tpl-legs-a", exerciseId: "ex-rdl", orderIndex: 1, targetSets: 3, targetReps: "6-8", restSeconds: 150, notes: "Heavy posterior-chain hinge."),
                    TemplateExercise(id: "te-la-3", templateId: "tpl-legs-a", exerciseId: "ex-bulgarian-split-squat", orderIndex: 2, targetSets: 3, targetReps: "8-10", restSeconds: 90, notes: "Unilateral X3 athletic stability & thigh density."),
                    TemplateExercise(id: "te-la-4", templateId: "tpl-legs-a", exerciseId: "ex-seated-leg-curl", orderIndex: 3, targetSets: 3, targetReps: "10-12", restSeconds: 75, notes: "Lengthened-bias hamstring hypertrophy."),
                    TemplateExercise(id: "te-la-5", templateId: "tpl-legs-a", exerciseId: "ex-standing-calf-raise", orderIndex: 4, targetSets: 4, targetReps: "10-15", restSeconds: 60, notes: "Straight-knee gastrocnemius & sprint propulsion."),
                    TemplateExercise(id: "te-la-6", templateId: "tpl-legs-a", exerciseId: "ex-hanging-leg-raise", orderIndex: 5, targetSets: 3, targetReps: "10-15", restSeconds: 60, notes: "360° trunk armor — dynamic flexion + grip.")
                ]
            ),
            WorkoutTemplate(
                id: "tpl-push-b",
                name: "Upper Push B — Overhead & Chest Shelf",
                codename: "PUSH B",
                description: "Standing overhead pressing authority paired with incline and flat chest volume, side-delt width, heavy triceps, and anti-rotation core.",
                focus: "Overhead Strength · Chest · Medial Delts · Triceps · Core",
                createdAt: daysAgo(28),
                exercises: [
                    TemplateExercise(id: "te-pb-1", templateId: "tpl-push-b", exerciseId: "ex-ohp", orderIndex: 0, targetSets: 4, targetReps: "5-6", restSeconds: 150, notes: "Standing Z1 overhead strength & full-body axial bracing."),
                    TemplateExercise(id: "te-pb-2", templateId: "tpl-push-b", exerciseId: "ex-incline-db-press", orderIndex: 1, targetSets: 4, targetReps: "8-10", restSeconds: 120, notes: "Apex clavicular pec hypertrophy with full ROM."),
                    TemplateExercise(id: "te-pb-3", templateId: "tpl-push-b", exerciseId: "ex-barbell-bench", orderIndex: 2, targetSets: 3, targetReps: "6-8", restSeconds: 150, notes: "Horizontal pressing strength anchor."),
                    TemplateExercise(id: "te-pb-4", templateId: "tpl-push-b", exerciseId: "ex-lateral-raise", orderIndex: 3, targetSets: 4, targetReps: "12-15", restSeconds: 60, notes: "2×/week side-delt priority for φ V-taper width."),
                    TemplateExercise(id: "te-pb-5", templateId: "tpl-push-b", exerciseId: "ex-skullcrusher", orderIndex: 4, targetSets: 3, targetReps: "8-12", restSeconds: 75, notes: "Apex compound-feel triceps mass builder."),
                    TemplateExercise(id: "te-pb-6", templateId: "tpl-push-b", exerciseId: "ex-pallof-press", orderIndex: 5, targetSets: 3, targetReps: "12-15", restSeconds: 60, notes: "360° trunk armor — rotation control.")
                ]
            ),
            WorkoutTemplate(
                id: "tpl-pull-b",
                name: "Upper Pull B — Thickness, Arms & Collar",
                codename: "PULL B",
                description: "Weighted chin-ups and strict dumbbell rows backed by rotator-cuff longevity, direct arm volume, and posterior neck armor.",
                focus: "Back · Arms · Rear Delts · Neck",
                createdAt: daysAgo(28),
                exercises: [
                    TemplateExercise(id: "te-plb-1", templateId: "tpl-pull-b", exerciseId: "ex-weighted-chinup", orderIndex: 0, targetSets: 4, targetReps: "6-8", restSeconds: 150, notes: "Supinated Z2 vertical pull — heavy lats & biceps overload."),
                    TemplateExercise(id: "te-plb-2", templateId: "tpl-pull-b", exerciseId: "ex-chest-supported-row", orderIndex: 1, targetSets: 4, targetReps: "8-12", restSeconds: 90, notes: "Strict independent-limb upper-back thickness."),
                    TemplateExercise(id: "te-plb-3", templateId: "tpl-pull-b", exerciseId: "ex-face-pull", orderIndex: 2, targetSets: 3, targetReps: "15-20", restSeconds: 60, notes: "External rotation, rear delts, and pressing shoulder health."),
                    TemplateExercise(id: "te-plb-4", templateId: "tpl-pull-b", exerciseId: "ex-hammer-curl", orderIndex: 3, targetSets: 3, targetReps: "10-12", restSeconds: 75, notes: "Brachialis & forearm density for thicker arms."),
                    TemplateExercise(id: "te-plb-5", templateId: "tpl-pull-b", exerciseId: "ex-rope-pushdown", orderIndex: 4, targetSets: 3, targetReps: "12-15", restSeconds: 60, notes: "Low-fatigue direct triceps volume to hit arm targets."),
                    TemplateExercise(id: "te-plb-6", templateId: "tpl-pull-b", exerciseId: "ex-neck-extension", orderIndex: 5, targetSets: 3, targetReps: "15-20", restSeconds: 60, notes: "Tier 2 collar symmetry — posterior neck armor.")
                ]
            ),
            WorkoutTemplate(
                id: "tpl-engine",
                name: "Lower B & Super Soldier Engine",
                codename: "ENGINE",
                description: "Total-body force, ballistic hip power, heavy loaded carries, posterior spinal armor, and polarized speed + Zone 2 engine.",
                focus: "Total-Body Power · Carries · Speed · Aerobic Base",
                createdAt: daysAgo(28),
                exercises: [
                    TemplateExercise(id: "te-eng-1", templateId: "tpl-engine", exerciseId: "ex-trap-bar-dl", orderIndex: 0, targetSets: 4, targetReps: "5", restSeconds: 180, notes: "Explosive knee/hip drive, total-body strength & grip."),
                    TemplateExercise(id: "te-eng-2", templateId: "tpl-engine", exerciseId: "ex-kb-swing", orderIndex: 1, targetSets: 4, targetReps: "15", restSeconds: 75, notes: "Ballistic posterior-chain power & metabolic output."),
                    TemplateExercise(id: "te-eng-3", templateId: "tpl-engine", exerciseId: "ex-suitcase-carry", orderIndex: 2, targetSets: 3, targetReps: "40m", restSeconds: 75, notes: "360° trunk armor — lateral anti-flexion & real-world grip."),
                    TemplateExercise(id: "te-eng-4", templateId: "tpl-engine", exerciseId: "ex-back-extension", orderIndex: 3, targetSets: 3, targetReps: "12-15", restSeconds: 60, notes: "360° trunk armor — posterior spinal endurance."),
                    TemplateExercise(id: "te-eng-5", templateId: "tpl-engine", exerciseId: "ex-seated-calf-raise", orderIndex: 4, targetSets: 3, targetReps: "12-15", restSeconds: 60, notes: "Soleus density & lower-leg running resilience."),
                    TemplateExercise(id: "te-eng-6", templateId: "tpl-engine", exerciseId: "ex-sprint-intervals", orderIndex: 5, targetSets: 6, targetReps: "20-30s", restSeconds: 90, notes: "Anaerobic speed & fast-twitch athleticism."),
                    TemplateExercise(id: "te-eng-7", templateId: "tpl-engine", exerciseId: "ex-tempo-run", orderIndex: 6, targetSets: 1, targetReps: "25 min", restSeconds: 60, notes: "Aerobic base (Zone 2 / Tempo) — can also be split to a separate day.")
                ]
            )
        ],
        sessions: [
            WorkoutSession(
                id: "sess-1",
                templateId: "tpl-push-b",
                name: "Upper Push B — Overhead & Chest Shelf",
                startedAt: daysAgo(5),
                endedAt: daysAgo(5),
                bodyweightLbs: 164.1,
                notes: "Strong incline press session.",
                sets: [
                    WorkoutSet(id: "set-1", sessionId: "sess-1", exerciseId: "ex-incline-db-press", setNumber: 1, weightLbs: 65, reps: 10, rpe: 8, isWarmup: false, isPr: false, completed: true, completedAt: daysAgo(5)),
                    WorkoutSet(id: "set-2", sessionId: "sess-1", exerciseId: "ex-incline-db-press", setNumber: 2, weightLbs: 70, reps: 9, rpe: 8.5, isWarmup: false, isPr: true, completed: true, completedAt: daysAgo(5)),
                    WorkoutSet(id: "set-3", sessionId: "sess-1", exerciseId: "ex-barbell-bench", setNumber: 1, weightLbs: 185, reps: 6, rpe: 8.5, isWarmup: false, isPr: false, completed: true, completedAt: daysAgo(5))
                ]
            ),
            WorkoutSession(
                id: "sess-2",
                templateId: "tpl-pull-a",
                name: "Upper Pull A — V-Taper & Width",
                startedAt: daysAgo(2),
                endedAt: daysAgo(2),
                bodyweightLbs: 165.8,
                notes: "Weighted pull-ups felt light.",
                sets: [
                    WorkoutSet(id: "set-5", sessionId: "sess-2", exerciseId: "ex-weighted-pullup", setNumber: 1, weightLbs: 25, reps: 8, rpe: 8, isWarmup: false, isPr: true, completed: true, completedAt: daysAgo(2)),
                    WorkoutSet(id: "set-6", sessionId: "sess-2", exerciseId: "ex-chest-supported-row", setNumber: 1, weightLbs: 75, reps: 10, rpe: 8.5, isWarmup: false, isPr: false, completed: true, completedAt: daysAgo(2))
                ]
            )
        ],
        bodyMetrics: [
            BodyMetricLog(id: "bm-1", loggedAt: daysAgo(21), weightLbs: 162.4, chestIn: 38.5, armsIn: 14.1, waistIn: 32.0, shouldersIn: 45.5, notes: "Starting baseline — Day 1."),
            BodyMetricLog(id: "bm-2", loggedAt: daysAgo(10), weightLbs: 164.1, chestIn: 39.0, armsIn: 14.3, waistIn: 31.8, shouldersIn: 46.0, notes: "Week 2 check-in."),
            BodyMetricLog(id: "bm-3", loggedAt: daysAgo(1), weightLbs: 165.8, chestIn: 39.6, armsIn: 14.6, waistIn: 31.5, shouldersIn: 46.7, notes: "Strength and weight trending up.")
        ],
        biometricReadings: [
            BiometricReading(id: "br-height-1", metricKey: .height, value: 71.0, unit: "in", measuredAt: daysAgo(21), notes: "Standing barefoot"),
            BiometricReading(id: "br-neck-1", metricKey: .neck, value: 15.2, unit: "in", measuredAt: daysAgo(10)),
            BiometricReading(id: "br-thighs-1", metricKey: .thighs, value: 22.4, unit: "in", measuredAt: daysAgo(10)),
            BiometricReading(id: "bm-1-weight", metricKey: .weight, value: 162.4, unit: "lb", measuredAt: daysAgo(21), checkinId: "bm-1"),
            BiometricReading(id: "bm-1-waist", metricKey: .waist, value: 32.0, unit: "in", measuredAt: daysAgo(21), checkinId: "bm-1"),
            BiometricReading(id: "bm-1-shoulders", metricKey: .shoulders, value: 45.5, unit: "in", measuredAt: daysAgo(21), checkinId: "bm-1"),
            BiometricReading(id: "bm-1-chest", metricKey: .chest, value: 38.5, unit: "in", measuredAt: daysAgo(21), checkinId: "bm-1"),
            BiometricReading(id: "bm-1-arms", metricKey: .arms, value: 14.1, unit: "in", measuredAt: daysAgo(21), checkinId: "bm-1"),
            BiometricReading(id: "bm-2-weight", metricKey: .weight, value: 164.1, unit: "lb", measuredAt: daysAgo(10), checkinId: "bm-2"),
            BiometricReading(id: "bm-2-waist", metricKey: .waist, value: 31.8, unit: "in", measuredAt: daysAgo(10), checkinId: "bm-2"),
            BiometricReading(id: "bm-2-shoulders", metricKey: .shoulders, value: 46.0, unit: "in", measuredAt: daysAgo(10), checkinId: "bm-2"),
            BiometricReading(id: "bm-2-chest", metricKey: .chest, value: 39.0, unit: "in", measuredAt: daysAgo(10), checkinId: "bm-2"),
            BiometricReading(id: "bm-2-arms", metricKey: .arms, value: 14.3, unit: "in", measuredAt: daysAgo(10), checkinId: "bm-2"),
            BiometricReading(id: "bm-3-weight", metricKey: .weight, value: 165.8, unit: "lb", measuredAt: daysAgo(1), checkinId: "bm-3"),
            BiometricReading(id: "bm-3-waist", metricKey: .waist, value: 31.5, unit: "in", measuredAt: daysAgo(1), checkinId: "bm-3"),
            BiometricReading(id: "bm-3-shoulders", metricKey: .shoulders, value: 46.7, unit: "in", measuredAt: daysAgo(1), checkinId: "bm-3"),
            BiometricReading(id: "bm-3-chest", metricKey: .chest, value: 39.6, unit: "in", measuredAt: daysAgo(1), checkinId: "bm-3"),
            BiometricReading(id: "bm-3-arms", metricKey: .arms, value: 14.6, unit: "in", measuredAt: daysAgo(1), checkinId: "bm-3")
        ],
        biometricTargets: .default,
        mediaAssets: [
            MediaAsset(id: "media-hero", slotKey: "hero_banner", title: "Home Banner", caption: "Header still on Home & Dashboard", sceneQuote: "", mediaType: "image", url: nil, loop: true, muted: true, updatedAt: nowISO()),
            MediaAsset(id: "media-start", slotKey: "workout_start", title: "Workout Start Clip", caption: "Plays fullscreen when launching a workout", sceneQuote: "Time to work.", mediaType: "video", url: nil, loop: false, muted: false, updatedAt: nowISO()),
            MediaAsset(id: "media-complete", slotKey: "workout_complete", title: "Post-Workout Clip", caption: "Plays fullscreen when you finish a workout alongside your stats", sceneQuote: "Session complete.", mediaType: "video", url: nil, loop: false, muted: false, updatedAt: nowISO()),
            MediaAsset(id: "media-pr", slotKey: "pr_celebration", title: "New PR Clip", caption: "Plays fullscreen whenever you hit a new Personal Record", sceneQuote: "New personal record.", mediaType: "video", url: nil, loop: true, muted: false, updatedAt: nowISO()),
            MediaAsset(id: "media-rest", slotKey: "rest_timer_bg", title: "Rest Clip", caption: "Optional recovery clip", sceneQuote: "Recover. Breathe. Prepare for the next set.", mediaType: "video", url: nil, loop: true, muted: true, updatedAt: nowISO()),
            MediaAsset(id: "media-exercise-complete", slotKey: "exercise_complete", title: "Between-Exercise Clip", caption: "Plays fullscreen when you finish the last set of an exercise", sceneQuote: "Exercise complete.", mediaType: "video", url: nil, loop: true, muted: true, updatedAt: nowISO()),
            MediaAsset(id: "media-before", slotKey: "transformation_before", title: "Baseline Reference Still", caption: "Before reference on the Rebirth tab", sceneQuote: "", mediaType: "image", url: nil, loop: false, muted: true, updatedAt: nowISO()),
            MediaAsset(id: "media-after", slotKey: "transformation_after", title: "Goal Reference Still", caption: "Target physique reference on the Rebirth tab", sceneQuote: "", mediaType: "image", url: nil, loop: false, muted: true, updatedAt: nowISO())
        ],
        scheduledWorkouts: [
            ScheduledWorkout(id: "sched-1", scheduledDate: dayKeyOffset(1), templateId: "tpl-legs-a", title: "Lower Body A — Quad Drive & Hinge", notes: "Focus on squat depth.", createdAt: nowISO()),
            ScheduledWorkout(id: "sched-2", scheduledDate: dayKeyOffset(3), templateId: "tpl-push-a", title: "Upper Push A — Clavicular Armor", notes: nil, createdAt: nowISO())
        ]
    )

    static let trainingBlocks: [TrainingBlock] = [
        TrainingBlock(
            id: "blk-shoulders-emphasis",
            name: "Shoulder Width Pump",
            category: .emphasis,
            focusLabel: "Shoulders",
            targetMuscleGroups: ["shoulders"],
            description: "Targeted lateral-delt and overhead volume to widen the V-taper silhouette.",
            estimatedMinutes: 8,
            createdAt: daysAgo(28),
            exercises: [
                TrainingBlockExercise(id: "tbe-1", blockId: "blk-shoulders-emphasis", exerciseId: "ex-lateral-raise", orderIndex: 0, targetSets: 3, targetReps: "15-20", restSeconds: 45),
                TrainingBlockExercise(id: "tbe-2", blockId: "blk-shoulders-emphasis", exerciseId: "ex-ohp", orderIndex: 1, targetSets: 2, targetReps: "10-12", restSeconds: 60)
            ]
        ),
        TrainingBlock(
            id: "blk-forearms-emphasis",
            name: "Forearm & Grip Finisher",
            category: .emphasis,
            focusLabel: "Forearms",
            targetMuscleGroups: ["forearms"],
            description: "Supersetting brachioradialis and wrist flexors for dense, athletic forearms.",
            estimatedMinutes: 8,
            createdAt: daysAgo(28),
            exercises: [
                TrainingBlockExercise(id: "tbe-3", blockId: "blk-forearms-emphasis", exerciseId: "ex-reverse-curl", orderIndex: 0, targetSets: 3, targetReps: "12-15", restSeconds: 0, circuitGroup: "cg-blk-forearms"),
                TrainingBlockExercise(id: "tbe-4", blockId: "blk-forearms-emphasis", exerciseId: "ex-db-wrist-curl", orderIndex: 1, targetSets: 3, targetReps: "15-20", restSeconds: 60, circuitGroup: "cg-blk-forearms")
            ]
        ),
        TrainingBlock(
            id: "blk-core-finisher",
            name: "Direct Core Armor",
            category: .core,
            focusLabel: "Core",
            targetMuscleGroups: ["core"],
            description: "Strict lower-ab and trunk flexion finisher to lock down midline strength.",
            estimatedMinutes: 6,
            createdAt: daysAgo(28),
            exercises: [
                TrainingBlockExercise(id: "tbe-5", blockId: "blk-core-finisher", exerciseId: "ex-hanging-leg-raise", orderIndex: 0, targetSets: 3, targetReps: "12-15", restSeconds: 45)
            ]
        ),
        TrainingBlock(
            id: "blk-kb-conditioning",
            name: "Kettlebell Engine Finisher",
            category: .conditioning,
            focusLabel: "Conditioning",
            targetMuscleGroups: ["full_body"],
            description: "High-output posterior-chain conditioning block to spike work capacity.",
            estimatedMinutes: 8,
            createdAt: daysAgo(28),
            exercises: [
                TrainingBlockExercise(id: "tbe-6", blockId: "blk-kb-conditioning", exerciseId: "ex-kb-swing", orderIndex: 0, targetSets: 4, targetReps: "15-20", restSeconds: 45)
            ]
        ),
        TrainingBlock(
            id: "blk-neck-emphasis",
            name: "Neck Armor Superset",
            category: .emphasis,
            focusLabel: "Neck",
            targetMuscleGroups: ["neck"],
            description: "Anterior and posterior neck thickness superset for upper-frame balance.",
            estimatedMinutes: 6,
            createdAt: daysAgo(28),
            exercises: [
                TrainingBlockExercise(id: "tbe-7", blockId: "blk-neck-emphasis", exerciseId: "ex-plate-neck-curl", orderIndex: 0, targetSets: 3, targetReps: "15-20", restSeconds: 0, circuitGroup: "cg-blk-neck"),
                TrainingBlockExercise(id: "tbe-8", blockId: "blk-neck-emphasis", exerciseId: "ex-neck-extension", orderIndex: 1, targetSets: 3, targetReps: "15-20", restSeconds: 60, circuitGroup: "cg-blk-neck")
            ]
        ),
        TrainingBlock(
            id: "blk-calves-emphasis",
            name: "Calf Volume Finisher",
            category: .emphasis,
            focusLabel: "Calves",
            targetMuscleGroups: ["calves"],
            description: "Straight-knee gastrocnemius plus bent-knee soleus work with full bottom pauses.",
            estimatedMinutes: 8,
            createdAt: daysAgo(28),
            exercises: [
                TrainingBlockExercise(id: "tbe-9", blockId: "blk-calves-emphasis", exerciseId: "ex-standing-calf-raise", orderIndex: 0, targetSets: 3, targetReps: "12-15", restSeconds: 45),
                TrainingBlockExercise(id: "tbe-10", blockId: "blk-calves-emphasis", exerciseId: "ex-seated-calf-raise", orderIndex: 1, targetSets: 3, targetReps: "15-20", restSeconds: 45)
            ]
        ),
        TrainingBlock(
            id: "blk-arms-emphasis",
            name: "Arm Pump Superset",
            category: .emphasis,
            focusLabel: "Arms",
            targetMuscleGroups: ["biceps", "triceps"],
            description: "Antagonist biceps & triceps superset for direct arm hypertrophy.",
            estimatedMinutes: 8,
            createdAt: daysAgo(28),
            exercises: [
                TrainingBlockExercise(id: "tbe-11", blockId: "blk-arms-emphasis", exerciseId: "ex-incline-curl", orderIndex: 0, targetSets: 3, targetReps: "10-12", restSeconds: 0, circuitGroup: "cg-blk-arms"),
                TrainingBlockExercise(id: "tbe-12", blockId: "blk-arms-emphasis", exerciseId: "ex-rope-pushdown", orderIndex: 1, targetSets: 3, targetReps: "12-15", restSeconds: 60, circuitGroup: "cg-blk-arms")
            ]
        )
    ]
}
