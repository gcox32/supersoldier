import Foundation
import SwiftUI

@MainActor
final class SSRStore: ObservableObject {
    @Published var data: AppDataset
    @Published var isSyncing = false
    @Published var lastSyncError: String?

    @Published var supabaseUrl: String {
        didSet { UserDefaults.standard.set(supabaseUrl.trimmingCharacters(in: .whitespacesAndNewlines), forKey: "ssr_supabase_url") }
    }
    @Published var supabaseAnonKey: String {
        didSet { UserDefaults.standard.set(supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines), forKey: "ssr_supabase_anon_key") }
    }

    var isSupabaseConfigured: Bool {
        !supabaseUrl.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty &&
        !supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private let cacheURL: URL = {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        return docs.appendingPathComponent("project_rebirth_dataset.json")
    }()

    init() {
        self.supabaseUrl = UserDefaults.standard.string(forKey: "ssr_supabase_url") ?? ""
        self.supabaseAnonKey = UserDefaults.standard.string(forKey: "ssr_supabase_anon_key") ?? ""
        if let raw = try? Data(contentsOf: FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("project_rebirth_dataset.json")),
           var decoded = try? JSONDecoder().decode(AppDataset.self, from: raw) {
            let mediaBySlot = Dictionary(uniqueKeysWithValues: decoded.mediaAssets.map { ($0.slotKey, $0) })
            decoded.mediaAssets = SeedData.dataset.mediaAssets.map { mediaBySlot[$0.slotKey] ?? $0 }
            self.data = decoded
        } else {
            self.data = SeedData.dataset
        }
    }

    func saveLocalCache() {
        if let encoded = try? JSONEncoder().encode(data) {
            try? encoded.write(to: cacheURL, options: .atomic)
        }
    }

    func asset(for slot: SceneSlotKey) -> MediaAsset? {
        data.mediaAssets.first { $0.slotKey == slot.rawValue }
    }

    // MARK: - Local Media Attachment (for attaching clips/stills straight from iPhone Photos)

    func saveLocalMediaData(_ rawData: Data, fileExtension: String, forSlot slot: SceneSlotKey, isVideo: Bool) async {
        let mediaDir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("SSRMedia", isDirectory: true)
        try? FileManager.default.createDirectory(at: mediaDir, withIntermediateDirectories: true)
        let localFile = mediaDir.appendingPathComponent("\(slot.rawValue)_\(Int(Date().timeIntervalSince1970)).\(fileExtension)")
        try? rawData.write(to: localFile, options: .atomic)

        var resolvedUrl = localFile.absoluteString
        if isSupabaseConfigured, let remoteUrl = try? await uploadToStorage(data: rawData, path: "scenes/\(slot.rawValue)/\(Int(Date().timeIntervalSince1970)).\(fileExtension)", contentType: isVideo ? "video/mp4" : "image/jpeg") {
            resolvedUrl = remoteUrl
        }

        if let idx = data.mediaAssets.firstIndex(where: { $0.slotKey == slot.rawValue }) {
            data.mediaAssets[idx].url = resolvedUrl
            data.mediaAssets[idx].mediaType = isVideo ? "video" : "image"
            data.mediaAssets[idx].updatedAt = nowISO()
            saveLocalCache()
            if isSupabaseConfigured {
                let updated = data.mediaAssets[idx]
                try? await upsertRow(table: "media_assets", body: updated)
            }
        }
    }

    // MARK: - Mutations

    func saveSession(_ session: WorkoutSession) async {
        data.sessions.insert(session, at: 0)
        saveLocalCache()

        guard isSupabaseConfigured else { return }
        let row = WorkoutSessionRow(
            id: session.id,
            templateId: session.templateId,
            name: session.name,
            startedAt: session.startedAt,
            endedAt: session.endedAt,
            notes: session.notes
        )
        try? await upsertRow(table: "workout_sessions", body: row)
        if !session.sets.isEmpty {
            try? await upsertRows(table: "workout_sets", body: session.sets)
        }
    }

    func addBodyMetric(_ log: BodyMetricLog, photoData: Data? = nil) async {
        var entry = log
        if let photoData {
            if isSupabaseConfigured, let url = try? await uploadToStorage(data: photoData, path: "progress_photos/\(entry.id).jpg", contentType: "image/jpeg") {
                entry.photoUrl = url
            } else {
                let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
                    .appendingPathComponent("SSRMedia", isDirectory: true)
                try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
                let file = dir.appendingPathComponent("\(entry.id).jpg")
                try? photoData.write(to: file, options: .atomic)
                entry.photoUrl = file.absoluteString
            }
        }

        data.bodyMetrics.append(entry)
        data.bodyMetrics.sort { $0.parsedDate < $1.parsedDate }
        saveLocalCache()

        if isSupabaseConfigured {
            try? await upsertRow(table: "body_metrics", body: entry)
        }
    }

    func scheduleWorkout(_ item: ScheduledWorkout) async {
        if let idx = data.scheduledWorkouts.firstIndex(where: { $0.id == item.id }) {
            data.scheduledWorkouts[idx] = item
        } else {
            data.scheduledWorkouts.append(item)
        }
        data.scheduledWorkouts.sort { $0.scheduledDate < $1.scheduledDate }
        saveLocalCache()

        if isSupabaseConfigured {
            try? await upsertRow(table: "scheduled_workouts", body: item)
        }
    }

    func deleteScheduledWorkout(id: String) async {
        data.scheduledWorkouts.removeAll { $0.id == id }
        saveLocalCache()

        if isSupabaseConfigured {
            try? await deleteRow(table: "scheduled_workouts", id: id)
        }
    }

    // MARK: - Supabase REST Sync (Zero Third-Party Dependencies)

    func refreshFromSupabase() async {
        guard isSupabaseConfigured else { return }
        isSyncing = true
        lastSyncError = nil
        defer { isSyncing = false }

        do {
            async let exTask: [Exercise] = fetchTable("exercises?select=*&order=name.asc")
            async let tplTask: [WorkoutTemplateRow] = fetchTable("workout_templates?select=*&order=created_at.asc")
            async let teTask: [TemplateExercise] = fetchTable("template_exercises?select=*&order=order_index.asc")
            async let sessTask: [WorkoutSessionRow] = fetchTable("workout_sessions?select=*&order=started_at.desc")
            async let setsTask: [WorkoutSet] = fetchTable("workout_sets?select=*&order=set_number.asc")
            async let bmTask: [BodyMetricLog] = fetchTable("body_metrics?select=*&order=logged_at.asc")
            async let mediaTask: [MediaAsset] = fetchTable("media_assets?select=*")
            async let schedTask: [ScheduledWorkout]? = try? fetchTable("scheduled_workouts?select=*&order=scheduled_date.asc")

            let (exercises, tplRows, teRows, sessRows, setRows, bodyMetrics, dbMedia, dbScheduled) = try await (
                exTask, tplTask, teTask, sessTask, setsTask, bmTask, mediaTask, schedTask
            )

            let teByTemplate = Dictionary(grouping: teRows, by: { $0.templateId })
            let templates = tplRows.map { r in
                WorkoutTemplate(
                    id: r.id,
                    name: r.name,
                    codename: r.codename ?? "",
                    description: r.description ?? "",
                    focus: r.focus ?? "",
                    createdAt: r.createdAt,
                    exercises: teByTemplate[r.id] ?? []
                )
            }

            let setsBySession = Dictionary(grouping: setRows, by: { $0.sessionId })
            let sessions = sessRows.map { r in
                WorkoutSession(
                    id: r.id,
                    templateId: r.templateId,
                    name: r.name,
                    startedAt: r.startedAt,
                    endedAt: r.endedAt,
                    notes: r.notes,
                    sets: setsBySession[r.id] ?? []
                )
            }

            let mediaBySlot = Dictionary(uniqueKeysWithValues: dbMedia.map { ($0.slotKey, $0) })
            let mergedMedia = SeedData.dataset.mediaAssets.map { slot in
                mediaBySlot[slot.slotKey] ?? slot
            }

            self.data = AppDataset(
                exercises: exercises.isEmpty ? SeedData.dataset.exercises : exercises,
                templates: templates.isEmpty ? SeedData.dataset.templates : templates,
                sessions: sessions,
                bodyMetrics: bodyMetrics,
                mediaAssets: mergedMedia,
                scheduledWorkouts: dbScheduled ?? self.data.scheduledWorkouts
            )
            saveLocalCache()
        } catch {
            self.lastSyncError = error.localizedDescription
        }
    }

    private func baseRESTUrl() -> String {
        let trimmed = supabaseUrl.trimmingCharacters(in: CharacterSet(charactersIn: " /"))
        return "\(trimmed)/rest/v1"
    }

    private func fetchTable<T: Decodable>(_ pathAndQuery: String) async throws -> [T] {
        guard let url = URL(string: "\(baseRESTUrl())/\(pathAndQuery)") else {
            throw URLError(.badURL)
        }
        var req = URLRequest(url: url)
        req.setValue(supabaseAnonKey, forHTTPHeaderField: "apikey")
        req.setValue("Bearer \(supabaseAnonKey)", forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        let (raw, resp) = try await URLSession.shared.data(for: req)
        guard let http = resp as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
        return try JSONDecoder().decode([T].self, from: raw)
    }

    private func upsertRow<T: Encodable>(table: String, body: T) async throws {
        try await upsertRows(table: table, body: [body])
    }

    private func upsertRows<T: Encodable>(table: String, body: [T]) async throws {
        guard let url = URL(string: "\(baseRESTUrl())/\(table)") else { return }
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue(supabaseAnonKey, forHTTPHeaderField: "apikey")
        req.setValue("Bearer \(supabaseAnonKey)", forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("resolution=merge-duplicates", forHTTPHeaderField: "Prefer")
        req.httpBody = try JSONEncoder().encode(body)
        _ = try await URLSession.shared.data(for: req)
    }

    private func deleteRow(table: String, id: String) async throws {
        guard let encodedId = id.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
              let url = URL(string: "\(baseRESTUrl())/\(table)?id=eq.\(encodedId)") else { return }
        var req = URLRequest(url: url)
        req.httpMethod = "DELETE"
        req.setValue(supabaseAnonKey, forHTTPHeaderField: "apikey")
        req.setValue("Bearer \(supabaseAnonKey)", forHTTPHeaderField: "Authorization")
        _ = try await URLSession.shared.data(for: req)
    }

    private func uploadToStorage(data: Data, path: String, contentType: String) async throws -> String {
        let base = supabaseUrl.trimmingCharacters(in: CharacterSet(charactersIn: " /"))
        guard let url = URL(string: "\(base)/storage/v1/object/ssr-media/\(path)") else {
            throw URLError(.badURL)
        }
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue(supabaseAnonKey, forHTTPHeaderField: "apikey")
        req.setValue("Bearer \(supabaseAnonKey)", forHTTPHeaderField: "Authorization")
        req.setValue(contentType, forHTTPHeaderField: "Content-Type")
        req.setValue("true", forHTTPHeaderField: "x-upsert")
        req.httpBody = data
        let (_, resp) = try await URLSession.shared.data(for: req)
        guard let http = resp as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
        return "\(base)/storage/v1/object/public/ssr-media/\(path)"
    }
}
