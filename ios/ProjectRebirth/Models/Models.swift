import Foundation

// MARK: - Enums

enum MuscleGroup: String, Codable, CaseIterable, Identifiable {
    case chest, back, shoulders, biceps, triceps, quads, hamstrings, glutes, calves, core, full_body

    var id: String { rawValue }

    var label: String {
        switch self {
        case .chest: return "Chest"
        case .back: return "Back"
        case .shoulders: return "Shoulders"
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
    var muscleGroup: String
    var secondaryMuscles: [String]?
    var equipment: String
    var cues: String
    var videoUrl: String?
    var thumbnailUrl: String?
    var movieRefQuote: String?
    var createdAt: String
    var updatedAt: String

    enum CodingKeys: String, CodingKey {
        case id, name, equipment, cues
        case muscleGroup = "muscle_group"
        case secondaryMuscles = "secondary_muscles"
        case videoUrl = "video_url"
        case thumbnailUrl = "thumbnail_url"
        case movieRefQuote = "movie_ref_quote"
        case createdAt = "created_at"
        case updatedAt = "updated_at"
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

struct AppDataset: Codable {
    var exercises: [Exercise]
    var templates: [WorkoutTemplate]
    var sessions: [WorkoutSession]
    var bodyMetrics: [BodyMetricLog]
    var mediaAssets: [MediaAsset]
    var scheduledWorkouts: [ScheduledWorkout] = []

    enum CodingKeys: String, CodingKey {
        case exercises, templates, sessions, bodyMetrics, mediaAssets, scheduledWorkouts
    }

    init(
        exercises: [Exercise],
        templates: [WorkoutTemplate],
        sessions: [WorkoutSession],
        bodyMetrics: [BodyMetricLog],
        mediaAssets: [MediaAsset],
        scheduledWorkouts: [ScheduledWorkout] = []
    ) {
        self.exercises = exercises
        self.templates = templates
        self.sessions = sessions
        self.bodyMetrics = bodyMetrics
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
