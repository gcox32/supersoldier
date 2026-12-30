import Foundation

// MARK: - Enums

enum MuscleGroup: String, Codable, CaseIterable, Identifiable {
    case chest, back, shoulders, neck, biceps, triceps, quads, hamstrings, glutes, calves, core, full_body

    var id: String { rawValue }

    var label: String {
        switch self {
        case .chest: return "Chest"
        case .back: return "Back"
        case .shoulders: return "Shoulders"
        case .neck: return "Neck"
        case .biceps: return "Biceps"
        case .triceps: return "Triceps"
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

    enum CodingKeys: String, CodingKey {
        case id, name, aliases, equipment, cues
        case muscleGroup = "muscle_group"
        case secondaryMuscles = "secondary_muscles"
        case leverageTier = "leverage_tier"
        case videoUrl = "video_url"
        case thumbnailUrl = "thumbnail_url"
        case movieRefQuote = "movie_ref_quote"
        case createdAt = "created_at"
        case updatedAt = "updated_at"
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
    var notes: String?

    enum CodingKeys: String, CodingKey {
        case id, notes
        case templateId = "template_id"
        case exerciseId = "exercise_id"
        case orderIndex = "order_index"
        case targetSets = "target_sets"
        case targetReps = "target_reps"
        case restSeconds = "rest_seconds"
    }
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

    enum CodingKeys: String, CodingKey {
        case id, reps, rpe, completed
        case sessionId = "session_id"
        case exerciseId = "exercise_id"
        case setNumber = "set_number"
        case weightLbs = "weight_lbs"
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
    var notes: String?
    var sets: [WorkoutSet] = []

    enum CodingKeys: String, CodingKey {
        case id, name, notes, sets
        case templateId = "template_id"
        case startedAt = "started_at"
        case endedAt = "ended_at"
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
    var notes: String?

    enum CodingKeys: String, CodingKey {
        case id, name, notes
        case templateId = "template_id"
        case startedAt = "started_at"
        case endedAt = "ended_at"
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
        case exercises, templates, sessions, bodyMetrics, biometricReadings, biometricTargets, nutritionProfile, foods, meals, foodLog, dailyNutritionTargets, mediaAssets, scheduledWorkouts
    }

    init(
        exercises: [Exercise],
        templates: [WorkoutTemplate],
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
