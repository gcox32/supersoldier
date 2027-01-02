import Foundation

// MARK: - Enums

enum MuscleGroup: String, Codable, CaseIterable, Identifiable {
    case chest, back, shoulders, neck, biceps, triceps, forearms, quads, hamstrings, glutes, calves, core, full_body

    var id: String { rawValue }

    var label: String {
        switch self {
        case .chest: return "Chest"
        case .back: return "Back"
        case .shoulders: return "Shoulders"
        case .neck: return "Neck"
        case .biceps: return "Biceps"
        case .triceps: return "Triceps"
        case .forearms: return "Forearms"
        case .quads: return "Quads"
        case .hamstrings: return "Hamstrings"
        case .glutes: return "Glutes"
        case .calves: return "Calves"
        case .core: return "Core"
        case .full_body: return "Full Body"
        }
    }
}

enum EquipmentType: String, Codable, CaseIterable, Identifiable {
    case barbell, dumbbell, cable, machine, bodyweight, kettlebell, bands, other

    var id: String { rawValue }

    var label: String { rawValue.capitalized }
}

enum ExerciseLeverageTier: String, Codable, CaseIterable, Identifiable {
    case apex, high, standard

    var id: String { rawValue }

    var label: String {
        switch self {
        case .apex: return "Apex Leverage"
        case .high: return "High Leverage"
        case .standard: return "Standard"
        }
    }

    var badgeText: String {
        switch self {
        case .apex: return "APEX"
        case .high: return "HIGH"
        case .standard: return "STD"
        }
    }

    var rank: Int {
        switch self {
        case .apex: return 3
        case .high: return 2
        case .standard: return 1
        }
    }
}

enum TrackingMode: String, Codable, CaseIterable, Identifiable {
    case weight_reps
    case bodyweight_reps
    case time_distance
    case time_only
    case load_carry

    var id: String { rawValue }

    var label: String {
        switch self {
        case .weight_reps: return "Weight × Reps"
        case .bodyweight_reps: return "Bodyweight + Reps"
        case .time_distance: return "Duration + Distance"
        case .time_only: return "Duration Only"
        case .load_carry: return "Load × Distance"
        }
    }

    var targetFieldLabel: String {
        switch self {
        case .load_carry: return "Distance"
        case .time_distance: return "Time / Dist"
        case .time_only: return "Duration"
        case .weight_reps, .bodyweight_reps: return "Reps"
        }
    }

    var usesReps: Bool {
        self == .weight_reps || self == .bodyweight_reps
    }
}

enum SceneSlotKey: String, Codable, CaseIterable, Identifiable {
    case hero_banner
    case workout_start
    case workout_complete
    case pr_celebration
    case rest_timer_bg
    case exercise_complete
    case transformation_before
    case transformation_after

    var id: String { rawValue }
}

// MARK: - Core Models (1:1 with Supabase schema.sql & Desktop Web App)

struct Exercise: Identifiable, Codable, Hashable {
    var id: String
    var name: String
    var aliases: [String]? = nil
    var muscleGroup: String
    var secondaryMuscles: [String]?
    var equipment: String
    var leverageTier: String? = nil
    var cues: String
    var videoUrl: String?
    var thumbnailUrl: String?
    var movieRefQuote: String?
    var createdAt: String
    var updatedAt: String
    var trackingMode: String? = nil

    enum CodingKeys: String, CodingKey {
        case id, name, aliases, equipment, cues
        case muscleGroup = "muscle_group"
        case secondaryMuscles = "secondary_muscles"
        case leverageTier = "leverage_tier"
        case trackingMode = "tracking_mode"
        case videoUrl = "video_url"
        case thumbnailUrl = "thumbnail_url"
        case movieRefQuote = "movie_ref_quote"
        case createdAt = "created_at"
        case updatedAt = "updated_at"
    }

    var resolvedTrackingMode: TrackingMode {
        if let raw = trackingMode, let parsed = TrackingMode(rawValue: raw), parsed != .weight_reps {
            return parsed
        }
        let n = name.lowercased()
        if n.contains("farmer") || n.contains("suitcase") || n.contains("carry")
            || n.contains("sled") || n.contains("prowler") || n.contains("ruck") {
            return .load_carry
        }
        if n.contains("run") || n.contains("sprint") || n.contains("walk")
            || n.contains("row erg") || n.contains("skierg") || n.contains("swim") {
            return .time_distance
        }
        if n.contains("plank") || n.contains("hollow") || n.contains("dead hang")
            || n.contains("assault bike") || n.contains("air bike")
            || n.contains("rope interval") || n.contains("jump rope") || n.contains("hold") {
            return .time_only
        }
        if equipment == "bodyweight" || n.contains("ab wheel") {
            return .bodyweight_reps
        }
        return .weight_reps
    }

    var defaultTemplateTarget: String {
        let n = name.lowercased()
        switch resolvedTrackingMode {
        case .load_carry:
            return (n.contains("sled") || n.contains("prowler")) ? "20m" : "40m"
        case .time_distance:
            return n.contains("sprint") ? "20-30s" : "25 min"
        case .time_only:
            return "45-60s"
        case .weight_reps, .bodyweight_reps:
            return "8-12"
        }
    }

    func formatTemplateTarget(_ rawTarget: String) -> String {
        let trimmed = rawTarget.trimmingCharacters(in: .whitespacesAndNewlines)
        let value = trimmed.isEmpty ? defaultTemplateTarget : trimmed
        return resolvedTrackingMode.usesReps ? "\(value) reps" : value
    }

    var resolvedLeverageTier: ExerciseLeverageTier {
        ExerciseLeverageTier(rawValue: leverageTier ?? "") ?? .standard
    }

    var muscleLabel: String {
        MuscleGroup(rawValue: muscleGroup)?.label ?? muscleGroup.capitalized
    }

    var equipmentLabel: String {
        EquipmentType(rawValue: equipment)?.label ?? equipment.capitalized
    }
}

struct TemplateExercise: Identifiable, Codable, Hashable {
    var id: String
    var templateId: String
    var exerciseId: String
    var orderIndex: Int
    var targetSets: Int
    var targetReps: String
    var restSeconds: Int
    var circuitGroup: String? = nil
    var notes: String? = nil

    enum CodingKeys: String, CodingKey {
        case id, notes
        case templateId = "template_id"
        case exerciseId = "exercise_id"
        case orderIndex = "order_index"
        case targetSets = "target_sets"
        case targetReps = "target_reps"
        case restSeconds = "rest_seconds"
        case circuitGroup = "circuit_group"
    }
}

struct IndexedTemplateExercise: Identifiable {
    let item: TemplateExercise
    let index: Int
    let slotLabel: String
    var id: String { item.id }
}

enum TemplateExerciseBlock: Identifiable {
    case single(blockNumber: Int, entry: IndexedTemplateExercise)
    case circuit(blockNumber: Int, groupId: String, kindLabel: String, entries: [IndexedTemplateExercise])

    var id: String {
        switch self {
        case .single(_, let entry): return "single-\(entry.id)"
        case .circuit(let num, let gid, _, _): return "circuit-\(num)-\(gid)"
        }
    }
}

private func circuitLetterSuffix(_ pos: Int) -> String {
    var n = pos
    var result = ""
    repeat {
        let scalar = UnicodeScalar(65 + (n % 26))!
        result = String(Character(scalar)) + result
        n = (n / 26) - 1
    } while n >= 0
    return result
}

func groupTemplateExercises(_ exercises: [TemplateExercise]) -> [TemplateExerciseBlock] {
    var blocks: [TemplateExerciseBlock] = []
    var blockNumber = 0
    var i = 0

    while i < exercises.count {
        let current = exercises[i]
        let gid = current.circuitGroup?.trimmingCharacters(in: .whitespacesAndNewlines)
        if let gid, !gid.isEmpty {
            var j = i + 1
            while j < exercises.count,
                  exercises[j].circuitGroup?.trimmingCharacters(in: .whitespacesAndNewlines) == gid {
                j += 1
            }
            let runLength = j - i
            if runLength >= 2 {
                blockNumber += 1
                let entries = (i..<j).map { k in
                    IndexedTemplateExercise(
                        item: exercises[k],
                        index: k,
                        slotLabel: "\(blockNumber)\(circuitLetterSuffix(k - i))"
                    )
                }
                blocks.append(
                    .circuit(
                        blockNumber: blockNumber,
                        groupId: gid,
                        kindLabel: runLength == 2 ? "SUPERSET" : "CIRCUIT",
                        entries: entries
                    )
                )
                i = j
                continue
            }
        }

        blockNumber += 1
        blocks.append(
            .single(
                blockNumber: blockNumber,
                entry: IndexedTemplateExercise(item: current, index: i, slotLabel: "\(blockNumber)")
            )
        )
        i += 1
    }

    return blocks
}

func normalizeTemplateExercises(_ exercises: [TemplateExercise]) -> [TemplateExercise] {
    var result = exercises.enumerated().map { idx, te -> TemplateExercise in
        var copy = te
        copy.orderIndex = idx
        let trimmed = te.circuitGroup?.trimmingCharacters(in: .whitespacesAndNewlines)
        copy.circuitGroup = (trimmed?.isEmpty == false) ? trimmed : nil
        return copy
    }

    var i = 0
    while i < result.count {
        guard let gid = result[i].circuitGroup else {
            i += 1
            continue
        }
        var j = i + 1
        while j < result.count && result[j].circuitGroup == gid {
            j += 1
        }
        if j - i < 2 {
            result[i].circuitGroup = nil
        }
        i = j
    }
    return result
}

struct WorkoutTemplate: Identifiable, Codable, Hashable {
    var id: String
    var name: String
    var codename: String
    var description: String
    var focus: String
    var createdAt: String
    var exercises: [TemplateExercise] = []

    enum CodingKeys: String, CodingKey {
        case id, name, codename, description, focus, exercises
        case createdAt = "created_at"
    }
}

struct WorkoutTemplateRow: Codable {
    var id: String
    var name: String
    var codename: String?
    var description: String?
    var focus: String?
    var createdAt: String

    enum CodingKeys: String, CodingKey {
        case id, name, codename, description, focus
        case createdAt = "created_at"
    }
}

enum TrainingBlockCategory: String, Codable, CaseIterable, Identifiable {
    case emphasis
    case core
    case conditioning

    var id: String { rawValue }

    var label: String {
        switch self {
        case .conditioning: return "Conditioning"
        case .core: return "Core"
        case .emphasis: return "Emphasis"
        }
    }

    var iconName: String {
        switch self {
        case .conditioning: return "flame.fill"
        case .core: return "shield.lefthalf.filled"
        case .emphasis: return "scope"
        }
    }

    func bannerLabel(focusLabel: String) -> String {
        let trimmed = focusLabel.trimmingCharacters(in: .whitespacesAndNewlines)
        switch self {
        case .conditioning:
            return trimmed.isEmpty || trimmed.caseInsensitiveCompare("Conditioning") == .orderedSame
                ? "FINISHER // CONDITIONING"
                : "FINISHER // \(trimmed.uppercased())"
        case .core:
            return trimmed.isEmpty || trimmed.caseInsensitiveCompare("Core") == .orderedSame
                ? "FINISHER // CORE"
                : "FINISHER // \(trimmed.uppercased())"
        case .emphasis:
            return trimmed.isEmpty
                ? "EMPHASIS // SUPPLEMENTAL"
                : "EMPHASIS // \(trimmed.uppercased())"
        }
    }
}

struct TrainingBlockExercise: Identifiable, Codable, Hashable {
    var id: String
    var blockId: String
    var exerciseId: String
    var orderIndex: Int
    var targetSets: Int
    var targetReps: String
    var restSeconds: Int
    var circuitGroup: String? = nil
    var notes: String? = nil

    enum CodingKeys: String, CodingKey {
        case id, notes
        case blockId = "block_id"
        case exerciseId = "exercise_id"
        case orderIndex = "order_index"
        case targetSets = "target_sets"
        case targetReps = "target_reps"
        case restSeconds = "rest_seconds"
        case circuitGroup = "circuit_group"
    }
}

struct TrainingBlock: Identifiable, Codable, Hashable {
    var id: String
    var name: String
    var category: TrainingBlockCategory
    var focusLabel: String
    var targetMuscleGroups: [String]
    var description: String
    var estimatedMinutes: Int
    var createdAt: String
    var exercises: [TrainingBlockExercise] = []

    enum CodingKeys: String, CodingKey {
        case id, name, category, description, exercises
        case focusLabel = "focus_label"
        case targetMuscleGroups = "target_muscle_groups"
        case estimatedMinutes = "estimated_minutes"
        case createdAt = "created_at"
    }

    var bannerTag: String {
        category.bannerLabel(focusLabel: focusLabel)
    }
}

struct TrainingBlockRow: Codable {
    var id: String
    var name: String
    var category: String
    var focusLabel: String?
    var targetMuscleGroups: [String]?
    var description: String?
    var estimatedMinutes: Int?
    var createdAt: String

    enum CodingKeys: String, CodingKey {
        case id, name, category, description
        case focusLabel = "focus_label"
        case targetMuscleGroups = "target_muscle_groups"
        case estimatedMinutes = "estimated_minutes"
        case createdAt = "created_at"
    }
}

struct WorkoutSet: Identifiable, Codable, Hashable {
    var id: String
    var sessionId: String
    var exerciseId: String
    var setNumber: Int
    var weightLbs: Double
    var reps: Int
    var rpe: Double?
    var isWarmup: Bool
    var isPr: Bool
    var completed: Bool
    var completedAt: String?
    var durationSeconds: Int? = nil
    var distanceMeters: Double? = nil

    enum CodingKeys: String, CodingKey {
        case id, reps, rpe, completed
        case sessionId = "session_id"
        case exerciseId = "exercise_id"
        case setNumber = "set_number"
        case weightLbs = "weight_lbs"
        case durationSeconds = "duration_seconds"
        case distanceMeters = "distance_meters"
        case isWarmup = "is_warmup"
        case isPr = "is_pr"
        case completedAt = "completed_at"
    }
}

struct WorkoutSession: Identifiable, Codable, Hashable {
    var id: String
    var templateId: String?
    var name: String
    var startedAt: String
    var endedAt: String?
    var bodyweightLbs: Double? = nil
    var notes: String?
    var sets: [WorkoutSet] = []

    enum CodingKeys: String, CodingKey {
        case id, name, notes, sets
        case templateId = "template_id"
        case startedAt = "started_at"
        case endedAt = "ended_at"
        case bodyweightLbs = "bodyweight_lbs"
    }

    var parsedStartDate: Date {
        ISO8601DateFormatter.flexible.date(from: startedAt)
            ?? ISO8601DateFormatter.standard.date(from: startedAt)
            ?? Date()
    }
}

struct WorkoutSessionRow: Codable {
    var id: String
    var templateId: String?
    var name: String
    var startedAt: String
    var endedAt: String?
    var bodyweightLbs: Double? = nil
    var notes: String?

    enum CodingKeys: String, CodingKey {
        case id, name, notes
        case templateId = "template_id"
        case startedAt = "started_at"
        case endedAt = "ended_at"
        case bodyweightLbs = "bodyweight_lbs"
    }
}

struct BodyMetricLog: Identifiable, Codable, Hashable {
    var id: String
    var loggedAt: String
    var weightLbs: Double
    var chestIn: Double?
    var armsIn: Double?
    var waistIn: Double?
    var shouldersIn: Double?
    var thighsIn: Double?
    var photoUrl: String?
    var notes: String?

    enum CodingKeys: String, CodingKey {
        case id, notes
        case loggedAt = "logged_at"
        case weightLbs = "weight_lbs"
        case chestIn = "chest_in"
        case armsIn = "arms_in"
        case waistIn = "waist_in"
        case shouldersIn = "shoulders_in"
        case thighsIn = "thighs_in"
        case photoUrl = "photo_url"
    }

    var parsedDate: Date {
        ISO8601DateFormatter.flexible.date(from: loggedAt) ?? Date()
    }
}

struct MediaAsset: Identifiable, Codable, Hashable {
    var id: String
    var slotKey: String
    var title: String
    var caption: String
    var sceneQuote: String
    var mediaType: String // "video" | "image"
    var url: String?
    var loop: Bool
    var muted: Bool
    var updatedAt: String

    enum CodingKeys: String, CodingKey {
        case id, title, caption, url, loop, muted
        case slotKey = "slot_key"
        case sceneQuote = "scene_quote"
        case mediaType = "media_type"
        case updatedAt = "updated_at"
    }

    var isVideo: Bool {
        if mediaType == "video" { return true }
        guard let url else { return false }
        let lower = url.lowercased()
        return lower.hasSuffix(".mp4") || lower.hasSuffix(".mov") || lower.hasSuffix(".m4v") || lower.hasSuffix(".webm")
    }
}

struct PersonalRecord: Identifiable {
    var id: String { exerciseId }
    let exerciseId: String
    let exerciseName: String
    let bestWeightLbs: Double
    let bestReps: Int
    let estimated1RM: Int
    let achievedAt: String
    var isBodyweight: Bool = false
    var bodyweightLbs: Double? = nil
    var effectiveWeightLbs: Double? = nil
}

struct RankTier: Identifiable {
    let id: String
    let code: String
    let title: String
    let minScore: Int
}

struct ScheduledWorkout: Identifiable, Codable, Hashable {
    var id: String
    var scheduledDate: String // YYYY-MM-DD
    var templateId: String?
    var title: String
    var notes: String?
    var createdAt: String

    enum CodingKeys: String, CodingKey {
        case id, title, notes
        case scheduledDate = "scheduled_date"
        case templateId = "template_id"
        case createdAt = "created_at"
    }
}

enum BiometricKey: String, Codable, CaseIterable, Identifiable, Hashable {
    case weight, waist, shoulders, chest, arms, thighs, neck, body_fat_pct, calves, hips, height, wrist
    var id: String { rawValue }

    var label: String {
        switch self {
        case .weight: return "Bodyweight"
        case .waist: return "Waist"
        case .neck: return "Neck"
        case .shoulders: return "Shoulders"
        case .chest: return "Chest"
        case .arms: return "Arms"
        case .thighs: return "Thighs"
        case .calves: return "Calves"
        case .hips: return "Hips"
        case .body_fat_pct: return "Body Fat %"
        case .height: return "Height"
        case .wrist: return "Wrist"
        }
    }

    var shortLabel: String {
        switch self {
        case .weight: return "Weight"
        case .body_fat_pct: return "Body Fat"
        default: return label
        }
    }

    var defaultUnit: String {
        switch self {
        case .weight: return "lb"
        case .body_fat_pct: return "pct"
        default: return "in"
        }
    }

    var unitLabel: String {
        switch self {
        case .weight: return "lb"
        case .body_fat_pct: return "%"
        default: return "in"
        }
    }

    var placeholder: String {
        switch self {
        case .weight: return "175.0"
        case .waist: return "32.0"
        case .neck: return "15.5"
        case .shoulders: return "48.0"
        case .chest: return "42.0"
        case .arms: return "15.5"
        case .thighs: return "23.5"
        case .calves: return "15.5"
        case .hips: return "38.0"
        case .body_fat_pct: return "13.5"
        case .height: return "71.0"
        case .wrist: return "6.75"
        }
    }

    var protocolHint: String {
        switch self {
        case .weight: return "Morning fasted, after restroom"
        case .waist: return "Relaxed at navel, morning fasted"
        case .neck: return "Just below larynx, looking straight ahead"
        case .shoulders: return "Widest point around deltoids, arms relaxed"
        case .chest: return "Nipple line, relaxed normal exhale"
        case .arms: return "Flexed peak biceps circumference"
        case .thighs: return "Mid-to-upper thigh, standing relaxed"
        case .calves: return "Widest point standing evenly"
        case .hips: return "Widest point around glutes"
        case .body_fat_pct: return "Direct DEXA, caliper, or BIA reading"
        case .height: return "Barefoot standing tall (e.g. 71 = 5'11\")"
        case .wrist: return "Just above wrist bone (frame anchor)"
        }
    }

    var staleAfterDays: Int {
        switch self {
        case .weight: return 7
        case .waist: return 14
        case .calves: return 45
        case .height, .wrist: return 3650
        default: return 30
        }
    }
}

struct BiometricReading: Identifiable, Codable, Hashable {
    var id: String
    var metricKey: BiometricKey
    var value: Double
    var unit: String
    var measuredAt: String
    var checkinId: String?
    var notes: String?
    var createdAt: String?

    enum CodingKeys: String, CodingKey {
        case id, value, unit, notes
        case metricKey = "metric_key"
        case measuredAt = "measured_at"
        case checkinId = "checkin_id"
        case createdAt = "created_at"
    }

    var parsedDate: Date {
        ISO8601DateFormatter.flexible.date(from: measuredAt)
            ?? ISO8601DateFormatter.standard.date(from: measuredAt)
            ?? Date()
    }

    var canonicalValue: Double {
        if unit == "kg" { return value * 2.20462262 }
        if unit == "cm" { return value / 2.54 }
        return value
    }
}

struct BiometricTargets: Identifiable, Codable, Hashable {
    var id: String
    var modelPreset: String // "supersoldier" | "athletic" | "custom"
    var sex: String // "male" | "female"
    var targetWeightLbs: Double?
    var targetBodyFatPct: Double?
    var targetWaistIn: Double?
    var targetShouldersIn: Double?
    var targetChestIn: Double?
    var targetArmsIn: Double?
    var targetThighsIn: Double?
    var targetVTaperRatio: Double
    var maxWhtr: Double
    var updatedAt: String

    enum CodingKeys: String, CodingKey {
        case id, sex
        case modelPreset = "model_preset"
        case targetWeightLbs = "target_weight_lbs"
        case targetBodyFatPct = "target_body_fat_pct"
        case targetWaistIn = "target_waist_in"
        case targetShouldersIn = "target_shoulders_in"
        case targetChestIn = "target_chest_in"
        case targetArmsIn = "target_arms_in"
        case targetThighsIn = "target_thighs_in"
        case targetVTaperRatio = "target_v_taper_ratio"
        case maxWhtr = "max_whtr"
        case updatedAt = "updated_at"
    }

    static let `default` = BiometricTargets(
        id: "default",
        modelPreset: "supersoldier",
        sex: "male",
        targetWeightLbs: nil,
        targetBodyFatPct: 12,
        targetWaistIn: nil,
        targetShouldersIn: nil,
        targetChestIn: nil,
        targetArmsIn: nil,
        targetThighsIn: nil,
        targetVTaperRatio: 1.618,
        maxWhtr: 0.47,
        updatedAt: nowISO()
    )
}

struct AppDataset: Codable {
    var exercises: [Exercise]
    var templates: [WorkoutTemplate]
    var trainingBlocks: [TrainingBlock] = SeedData.trainingBlocks
    var sessions: [WorkoutSession]
    var bodyMetrics: [BodyMetricLog]
    var biometricReadings: [BiometricReading] = []
    var biometricTargets: BiometricTargets = .default
    var nutritionProfile: NutritionProfile = .default
    var foods: [FoodItem] = NutritionSeed.foods
    var meals: [CompositeMeal] = NutritionSeed.meals
    var foodLog: [FoodLogEntry] = []
    var dailyNutritionTargets: [DailyNutritionTarget] = []
    var mediaAssets: [MediaAsset]
    var scheduledWorkouts: [ScheduledWorkout] = []

    enum CodingKeys: String, CodingKey {
        case exercises, templates, trainingBlocks, sessions, bodyMetrics, biometricReadings, biometricTargets, nutritionProfile, foods, meals, foodLog, dailyNutritionTargets, mediaAssets, scheduledWorkouts
    }

    init(
        exercises: [Exercise],
        templates: [WorkoutTemplate],
        trainingBlocks: [TrainingBlock] = SeedData.trainingBlocks,
        sessions: [WorkoutSession],
        bodyMetrics: [BodyMetricLog],
        biometricReadings: [BiometricReading]? = nil,
        biometricTargets: BiometricTargets = .default,
        nutritionProfile: NutritionProfile = .default,
        foods: [FoodItem] = NutritionSeed.foods,
        meals: [CompositeMeal] = NutritionSeed.meals,
        foodLog: [FoodLogEntry] = [],
        dailyNutritionTargets: [DailyNutritionTarget] = [],
        mediaAssets: [MediaAsset],
        scheduledWorkouts: [ScheduledWorkout] = []
    ) {
        self.exercises = exercises
        self.templates = templates
        self.trainingBlocks = trainingBlocks
        self.sessions = sessions
        self.bodyMetrics = bodyMetrics
        self.biometricReadings = biometricReadings ?? BiometricsEngine.backfillReadings(from: bodyMetrics)
        self.biometricTargets = biometricTargets
        self.nutritionProfile = nutritionProfile
        self.foods = foods
        self.meals = meals
        self.foodLog = foodLog
        self.dailyNutritionTargets = dailyNutritionTargets
        self.mediaAssets = mediaAssets
        self.scheduledWorkouts = scheduledWorkouts
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        exercises = try c.decode([Exercise].self, forKey: .exercises)
        templates = try c.decode([WorkoutTemplate].self, forKey: .templates)
        if let decodedBlocks = try? c.decode([TrainingBlock].self, forKey: .trainingBlocks), !decodedBlocks.isEmpty {
            trainingBlocks = decodedBlocks
        } else {
            trainingBlocks = SeedData.trainingBlocks
        }
        sessions = try c.decode([WorkoutSession].self, forKey: .sessions)
        bodyMetrics = try c.decode([BodyMetricLog].self, forKey: .bodyMetrics)
        mediaAssets = try c.decode([MediaAsset].self, forKey: .mediaAssets)
        scheduledWorkouts = (try? c.decode([ScheduledWorkout].self, forKey: .scheduledWorkouts)) ?? []
        if let decodedReadings = try? c.decode([BiometricReading].self, forKey: .biometricReadings), !decodedReadings.isEmpty {
            biometricReadings = decodedReadings
        } else {
            biometricReadings = BiometricsEngine.backfillReadings(from: bodyMetrics)
        }
        biometricTargets = (try? c.decode(BiometricTargets.self, forKey: .biometricTargets)) ?? .default
        nutritionProfile = (try? c.decode(NutritionProfile.self, forKey: .nutritionProfile)) ?? .default
        if let decodedFoods = try? c.decode([FoodItem].self, forKey: .foods), !decodedFoods.isEmpty {
            foods = decodedFoods
        } else {
            foods = NutritionSeed.foods
        }
        meals = (try? c.decode([CompositeMeal].self, forKey: .meals)) ?? NutritionSeed.meals
        foodLog = (try? c.decode([FoodLogEntry].self, forKey: .foodLog)) ?? []
        dailyNutritionTargets = (try? c.decode([DailyNutritionTarget].self, forKey: .dailyNutritionTargets)) ?? []
    }
}

// MARK: - Helpers

extension DateFormatter {
    static let localDayKey: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar.current
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()
}

func dayKey(for date: Date) -> String {
    DateFormatter.localDayKey.string(from: date)
}

extension ISO8601DateFormatter {
    static let flexible: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    static let standard: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime]
        return f
    }()
}

func nowISO() -> String {
    ISO8601DateFormatter.standard.string(from: Date())
}
