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
            )
        ],
        templates: [
            WorkoutTemplate(
                id: "tpl-push",
                name: "Upper Push",
                codename: "PUSH",
                description: "Chest, shoulders, and triceps focused on upper-body strength and size.",
                focus: "Chest · Shoulders · Triceps",
                createdAt: daysAgo(28),
                exercises: [
                    TemplateExercise(id: "te-1", templateId: "tpl-push", exerciseId: "ex-incline-db-press", orderIndex: 0, targetSets: 4, targetReps: "8-10", restSeconds: 120),
                    TemplateExercise(id: "te-2", templateId: "tpl-push", exerciseId: "ex-barbell-bench", orderIndex: 1, targetSets: 3, targetReps: "6-8", restSeconds: 150),
                    TemplateExercise(id: "te-3", templateId: "tpl-push", exerciseId: "ex-ohp", orderIndex: 2, targetSets: 3, targetReps: "6-8", restSeconds: 120),
                    TemplateExercise(id: "te-4", templateId: "tpl-push", exerciseId: "ex-lateral-raise", orderIndex: 3, targetSets: 4, targetReps: "12-15", restSeconds: 60),
                    TemplateExercise(id: "te-5", templateId: "tpl-push", exerciseId: "ex-rope-pushdown", orderIndex: 4, targetSets: 3, targetReps: "10-12", restSeconds: 75)
                ]
            ),
            WorkoutTemplate(
                id: "tpl-pull",
                name: "Back & Arms",
                codename: "PULL",
                description: "Back width, thickness, and biceps hypertrophy.",
                focus: "Back · Biceps",
                createdAt: daysAgo(28),
                exercises: [
                    TemplateExercise(id: "te-6", templateId: "tpl-pull", exerciseId: "ex-weighted-pullup", orderIndex: 0, targetSets: 4, targetReps: "6-10", restSeconds: 120),
                    TemplateExercise(id: "te-7", templateId: "tpl-pull", exerciseId: "ex-chest-supported-row", orderIndex: 1, targetSets: 4, targetReps: "8-12", restSeconds: 90),
                    TemplateExercise(id: "te-8", templateId: "tpl-pull", exerciseId: "ex-incline-curl", orderIndex: 2, targetSets: 3, targetReps: "10-12", restSeconds: 75)
                ]
            ),
            WorkoutTemplate(
                id: "tpl-legs",
                name: "Lower Body",
                codename: "LEGS",
                description: "Heavy lower-body strength and posterior chain power.",
                focus: "Quads · Hamstrings",
                createdAt: daysAgo(28),
                exercises: [
                    TemplateExercise(id: "te-10", templateId: "tpl-legs", exerciseId: "ex-barbell-squat", orderIndex: 0, targetSets: 4, targetReps: "5-8", restSeconds: 180),
                    TemplateExercise(id: "te-11", templateId: "tpl-legs", exerciseId: "ex-rdl", orderIndex: 1, targetSets: 3, targetReps: "8-10", restSeconds: 120)
                ]
            ),
            WorkoutTemplate(
                id: "tpl-conditioning",
                name: "Conditioning",
                codename: "CONDITIONING",
                description: "Sprint intervals, aerobic base, and explosive conditioning.",
                focus: "Speed · Engine · Core",
                createdAt: daysAgo(28),
                exercises: [
                    TemplateExercise(id: "te-13", templateId: "tpl-conditioning", exerciseId: "ex-sprint-intervals", orderIndex: 0, targetSets: 6, targetReps: "30s", restSeconds: 90),
                    TemplateExercise(id: "te-14", templateId: "tpl-conditioning", exerciseId: "ex-tempo-run", orderIndex: 1, targetSets: 1, targetReps: "20 min", restSeconds: 120),
                    TemplateExercise(id: "te-15", templateId: "tpl-conditioning", exerciseId: "ex-kb-swing", orderIndex: 2, targetSets: 4, targetReps: "15-20", restSeconds: 75),
                    TemplateExercise(id: "te-16", templateId: "tpl-conditioning", exerciseId: "ex-hanging-leg-raise", orderIndex: 3, targetSets: 3, targetReps: "12-15", restSeconds: 60)
                ]
            )
        ],
        sessions: [
            WorkoutSession(
                id: "sess-1",
                templateId: "tpl-push",
                name: "Upper Push",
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
                templateId: "tpl-pull",
                name: "Back & Arms",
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
            ScheduledWorkout(id: "sched-1", scheduledDate: dayKeyOffset(1), templateId: "tpl-legs", title: "Lower Body", notes: "Focus on squat depth.", createdAt: nowISO()),
            ScheduledWorkout(id: "sched-2", scheduledDate: dayKeyOffset(3), templateId: "tpl-push", title: "Upper Push", notes: nil, createdAt: nowISO())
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
