import Foundation
import Security
import SwiftUI

private enum KeychainStore {
    private static let service = "com.personal.ProjectRebirth.supabase"

    static func save(_ value: String, account: String) {
        guard let data = value.data(using: .utf8) else { return }
        delete(account: account)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
        ]
        SecItemAdd(query as CFDictionary, nil)
    }

    static func read(account: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        guard status == errSecSuccess, let data = item as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func delete(account: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        SecItemDelete(query as CFDictionary)
    }
}

private struct SupabaseAuthResponse: Decodable {
    let accessToken: String
    let refreshToken: String
    let expiresIn: Int?
    let expiresAt: Double?
    let user: SupabaseAuthUser?

    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token"
        case refreshToken = "refresh_token"
        case expiresIn = "expires_in"
        case expiresAt = "expires_at"
        case user
    }
}

private struct SupabaseAuthUser: Decodable {
    let id: String
    let email: String?
}

private struct SupabaseErrorResponse: Decodable {
    let errorDescription: String?
    let msg: String?
    let message: String?

    enum CodingKeys: String, CodingKey {
        case errorDescription = "error_description"
        case msg
        case message
    }

    var displayMessage: String? {
        errorDescription ?? msg ?? message
    }
}

private enum SSRAuthError: LocalizedError {
    case notConfigured
    case notSignedIn
    case sessionExpired
    case serverMessage(String)

    var errorDescription: String? {
        switch self {
        case .notConfigured:
            return "Enter your Supabase Project URL and Anon Key first."
        case .notSignedIn:
            return "Sign in to your Project: Rebirth account to sync."
        case .sessionExpired:
            return "Session expired. Please sign in again in Media & Sync."
        case .serverMessage(let msg):
            return msg
        }
    }
}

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

    // Supabase Auth session state
    @Published var authEmail: String {
        didSet { UserDefaults.standard.set(authEmail.trimmingCharacters(in: .whitespacesAndNewlines), forKey: "ssr_supabase_email") }
    }
    @Published var isSignedIn: Bool = false
    @Published var isAuthenticating: Bool = false
    @Published var authError: String?

    private var accessToken: String?
    private var refreshToken: String?
    private var tokenExpiresAt: Date?

    private let accessTokenKey = "access_token"
    private let refreshTokenKey = "refresh_token"
    private let expiresAtKey = "ssr_supabase_expires_at"

    var isSupabaseConfigured: Bool {
        !supabaseUrl.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty &&
        !supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    var canSync: Bool {
        isSupabaseConfigured && isSignedIn
    }

    private let cacheURL: URL = {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        return docs.appendingPathComponent("project_rebirth_dataset.json")
    }()

    init() {
        self.supabaseUrl = UserDefaults.standard.string(forKey: "ssr_supabase_url") ?? ""
        self.supabaseAnonKey = UserDefaults.standard.string(forKey: "ssr_supabase_anon_key") ?? ""
        self.authEmail = UserDefaults.standard.string(forKey: "ssr_supabase_email") ?? ""

        self.accessToken = KeychainStore.read(account: accessTokenKey)
        self.refreshToken = KeychainStore.read(account: refreshTokenKey)
        let savedExpiry = UserDefaults.standard.double(forKey: expiresAtKey)
        if savedExpiry > 0 {
            self.tokenExpiresAt = Date(timeIntervalSince1970: savedExpiry)
        }
        self.isSignedIn = (self.accessToken != nil || self.refreshToken != nil)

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

    // MARK: - Supabase Auth (Email + Password via GoTrue REST API)

    func signIn(email: String, password: String) async {
        let trimmedEmail = email.trimmingCharacters(in: .whitespacesAndNewlines)
        guard isSupabaseConfigured else {
            authError = SSRAuthError.notConfigured.localizedDescription
            return
        }
        guard !trimmedEmail.isEmpty, !password.isEmpty else {
            authError = "Enter your email and password."
            return
        }

        isAuthenticating = true
        authError = nil
        lastSyncError = nil
        defer { isAuthenticating = false }

        do {
            let base = supabaseBaseUrl()
            guard let url = URL(string: "\(base)/auth/v1/token?grant_type=password") else {
                throw URLError(.badURL)
            }
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.setValue(supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines), forHTTPHeaderField: "apikey")
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: [
                "email": trimmedEmail,
                "password": password,
            ])

            let (raw, resp) = try await URLSession.shared.data(for: req)
            guard let http = resp as? HTTPURLResponse else {
                throw URLError(.badServerResponse)
            }

            if !(200...299).contains(http.statusCode) {
                let errBody = try? JSONDecoder().decode(SupabaseErrorResponse.self, from: raw)
                throw SSRAuthError.serverMessage(errBody?.displayMessage ?? "Sign-in failed (HTTP \(http.statusCode)).")
            }

            let auth = try JSONDecoder().decode(SupabaseAuthResponse.self, from: raw)
            persistSession(auth, fallbackEmail: trimmedEmail)
            await refreshFromSupabase()
        } catch {
            authError = error.localizedDescription
        }
    }

    func signOut() async {
        if let token = accessToken, isSupabaseConfigured,
           let url = URL(string: "\(supabaseBaseUrl())/auth/v1/logout") {
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.setValue(supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines), forHTTPHeaderField: "apikey")
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            _ = try? await URLSession.shared.data(for: req)
        }
        clearSession()
    }

    private func persistSession(_ auth: SupabaseAuthResponse, fallbackEmail: String? = nil) {
        self.accessToken = auth.accessToken
        self.refreshToken = auth.refreshToken
        let expiry: Date
        if let expiresAt = auth.expiresAt {
            expiry = Date(timeIntervalSince1970: expiresAt)
        } else {
            expiry = Date().addingTimeInterval(TimeInterval(auth.expiresIn ?? 3600))
        }
        self.tokenExpiresAt = expiry

        KeychainStore.save(auth.accessToken, account: accessTokenKey)
        KeychainStore.save(auth.refreshToken, account: refreshTokenKey)
        UserDefaults.standard.set(expiry.timeIntervalSince1970, forKey: expiresAtKey)

        if let email = auth.user?.email, !email.isEmpty {
            self.authEmail = email
        } else if let fallbackEmail, !fallbackEmail.isEmpty {
            self.authEmail = fallbackEmail
        }
        self.isSignedIn = true
        self.authError = nil
    }

    private func clearSession() {
        self.accessToken = nil
        self.refreshToken = nil
        self.tokenExpiresAt = nil
        self.isSignedIn = false
        KeychainStore.delete(account: accessTokenKey)
        KeychainStore.delete(account: refreshTokenKey)
        UserDefaults.standard.removeObject(forKey: expiresAtKey)
    }

    private func validAccessToken(forceRefresh: Bool = false) async throws -> String {
        guard isSupabaseConfigured else { throw SSRAuthError.notConfigured }

        if !forceRefresh,
           let token = accessToken,
           let expiry = tokenExpiresAt,
           expiry.timeIntervalSinceNow > 60 {
            return token
        }

        guard let currentRefresh = refreshToken else {
            clearSession()
            throw SSRAuthError.notSignedIn
        }

        guard let url = URL(string: "\(supabaseBaseUrl())/auth/v1/token?grant_type=refresh_token") else {
            throw URLError(.badURL)
        }

        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue(supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines), forHTTPHeaderField: "apikey")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONSerialization.data(withJSONObject: [
            "refresh_token": currentRefresh,
        ])

        let (raw, resp) = try await URLSession.shared.data(for: req)
        guard let http = resp as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
            clearSession()
            throw SSRAuthError.sessionExpired
        }

        let auth = try JSONDecoder().decode(SupabaseAuthResponse.self, from: raw)
        persistSession(auth)
        return auth.accessToken
    }

    // MARK: - Local Media Attachment (for attaching clips/stills straight from iPhone Photos)

    func saveLocalMediaData(_ rawData: Data, fileExtension: String, forSlot slot: SceneSlotKey, isVideo: Bool) async {
        let mediaDir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("SSRMedia", isDirectory: true)
        try? FileManager.default.createDirectory(at: mediaDir, withIntermediateDirectories: true)
        let localFile = mediaDir.appendingPathComponent("\(slot.rawValue)_\(Int(Date().timeIntervalSince1970)).\(fileExtension)")
        try? rawData.write(to: localFile, options: .atomic)

        var resolvedUrl = localFile.absoluteString
        if canSync, let remoteUrl = try? await uploadToStorage(data: rawData, path: "scenes/\(slot.rawValue)/\(Int(Date().timeIntervalSince1970)).\(fileExtension)", contentType: isVideo ? "video/mp4" : "image/jpeg") {
            resolvedUrl = remoteUrl
        }

        if let idx = data.mediaAssets.firstIndex(where: { $0.slotKey == slot.rawValue }) {
            data.mediaAssets[idx].url = resolvedUrl
            data.mediaAssets[idx].mediaType = isVideo ? "video" : "image"
            data.mediaAssets[idx].updatedAt = nowISO()
            saveLocalCache()
            if canSync {
                let updated = data.mediaAssets[idx]
                try? await upsertRow(table: "media_assets", body: updated)
            }
        }
    }

    // MARK: - Mutations

    func saveSession(_ session: WorkoutSession) async {
        data.sessions.insert(session, at: 0)
        saveLocalCache()

        guard canSync else { return }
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

    func addBiometricReadings(_ readings: [BiometricReading]) async {
        guard !readings.isEmpty else { return }
        let incomingIds = Set(readings.map(\.id))
        data.biometricReadings.removeAll { incomingIds.contains($0.id) }
        data.biometricReadings.append(contentsOf: readings)
        data.biometricReadings.sort { $0.parsedDate < $1.parsedDate }
        saveLocalCache()

        if canSync {
            try? await upsertRows(table: "biometric_readings", body: readings)
        }
    }

    func deleteBiometricReading(id: String) async {
        data.biometricReadings.removeAll { $0.id == id }
        saveLocalCache()

        if canSync {
            try? await deleteRow(table: "biometric_readings", id: id)
        }
    }

    func upsertBiometricTargets(_ targets: BiometricTargets) async {
        var updated = targets
        updated.updatedAt = nowISO()
        data.biometricTargets = updated
        saveLocalCache()

        if canSync {
            try? await upsertRow(table: "biometric_targets", body: updated)
        }
    }

    func addBodyMetric(_ log: BodyMetricLog, photoData: Data? = nil) async {
        var entry = log
        if let photoData {
            if canSync, let url = try? await uploadToStorage(data: photoData, path: "progress_photos/\(entry.id).jpg", contentType: "image/jpeg") {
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
        let mirrored = BiometricsEngine.backfillReadings(from: [entry])
        let mirroredIds = Set(mirrored.map(\.id))
        data.biometricReadings.removeAll { mirroredIds.contains($0.id) }
        data.biometricReadings.append(contentsOf: mirrored)
        data.biometricReadings.sort { $0.parsedDate < $1.parsedDate }
        saveLocalCache()

        if canSync {
            try? await upsertRow(table: "body_metrics", body: entry)
            if !mirrored.isEmpty {
                try? await upsertRows(table: "biometric_readings", body: mirrored)
            }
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

        if canSync {
            try? await upsertRow(table: "scheduled_workouts", body: item)
        }
    }

    func deleteScheduledWorkout(id: String) async {
        data.scheduledWorkouts.removeAll { $0.id == id }
        saveLocalCache()

        if canSync {
            try? await deleteRow(table: "scheduled_workouts", id: id)
        }
    }

    // MARK: - Supabase REST Sync (Zero Third-Party Dependencies)

    func refreshFromSupabase() async {
        guard isSupabaseConfigured else { return }
        guard isSignedIn else {
            lastSyncError = SSRAuthError.notSignedIn.localizedDescription
            return
        }
        isSyncing = true
        lastSyncError = nil
        defer { isSyncing = false }

        do {
            // Ensure we have a valid (or refreshed) access token before fanning out requests
            _ = try await validAccessToken()

            async let exTask: [Exercise] = fetchTable("exercises?select=*&order=name.asc")
            async let tplTask: [WorkoutTemplateRow] = fetchTable("workout_templates?select=*&order=created_at.asc")
            async let teTask: [TemplateExercise] = fetchTable("template_exercises?select=*&order=order_index.asc")
            async let sessTask: [WorkoutSessionRow] = fetchTable("workout_sessions?select=*&order=started_at.desc")
            async let setsTask: [WorkoutSet] = fetchTable("workout_sets?select=*&order=set_number.asc")
            async let bmTask: [BodyMetricLog] = fetchTable("body_metrics?select=*&order=logged_at.asc")
            async let mediaTask: [MediaAsset] = fetchTable("media_assets?select=*")
            async let schedTask: [ScheduledWorkout]? = try? fetchTable("scheduled_workouts?select=*&order=scheduled_date.asc")
            async let brTask: [BiometricReading]? = try? fetchTable("biometric_readings?select=*&order=measured_at.asc")
            async let btTask: [BiometricTargets]? = try? fetchTable("biometric_targets?select=*&id=eq.default")
            let (exercises, tplRows, teRows, sessRows, setRows, bodyMetrics, dbMedia, dbScheduled, dbReadings, dbTargets) = try await (
                exTask, tplTask, teTask, sessTask, setsTask, bmTask, mediaTask, schedTask, brTask, btTask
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

            let resolvedReadings = dbReadings ?? BiometricsEngine.backfillReadings(from: bodyMetrics)
            let resolvedTargets = dbTargets?.first ?? self.data.biometricTargets
            self.data = AppDataset(
                exercises: exercises.isEmpty ? SeedData.dataset.exercises : exercises,
                templates: templates.isEmpty ? SeedData.dataset.templates : templates,
                sessions: sessions,
                bodyMetrics: bodyMetrics,
                biometricReadings: resolvedReadings,
                biometricTargets: resolvedTargets,
                mediaAssets: mergedMedia,
                scheduledWorkouts: dbScheduled ?? self.data.scheduledWorkouts
            )
            saveLocalCache()
        } catch {
            self.lastSyncError = error.localizedDescription
        }
    }

    private func supabaseBaseUrl() -> String {
        supabaseUrl.trimmingCharacters(in: CharacterSet(charactersIn: " /"))
    }

    private func baseRESTUrl() -> String {
        "\(supabaseBaseUrl())/rest/v1"
    }

    private func performAuthorizedRequest(_ makeRequest: (String) -> URLRequest) async throws -> (Data, HTTPURLResponse) {
        let token = try await validAccessToken()
        let req = makeRequest(token)
        let (data, resp) = try await URLSession.shared.data(for: req)
        guard let http = resp as? HTTPURLResponse else {
            throw URLError(.badServerResponse)
        }
        if http.statusCode == 401 {
            let refreshedToken = try await validAccessToken(forceRefresh: true)
            let retryReq = makeRequest(refreshedToken)
            let (retryData, retryResp) = try await URLSession.shared.data(for: retryReq)
            guard let retryHttp = retryResp as? HTTPURLResponse else {
                throw URLError(.badServerResponse)
            }
            if retryHttp.statusCode == 401 {
                clearSession()
                throw SSRAuthError.sessionExpired
            }
            return (retryData, retryHttp)
        }
        return (data, http)
    }

    private func fetchTable<T: Decodable>(_ pathAndQuery: String) async throws -> [T] {
        guard let url = URL(string: "\(baseRESTUrl())/\(pathAndQuery)") else {
            throw URLError(.badURL)
        }
        let anonKey = supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines)
        let (raw, http) = try await performAuthorizedRequest { token in
            var req = URLRequest(url: url)
            req.setValue(anonKey, forHTTPHeaderField: "apikey")
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            req.setValue("application/json", forHTTPHeaderField: "Accept")
            return req
        }
        guard (200...299).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
        return try JSONDecoder().decode([T].self, from: raw)
    }

    private func upsertRow<T: Encodable>(table: String, body: T) async throws {
        try await upsertRows(table: table, body: [body])
    }

    private func upsertRows<T: Encodable>(table: String, body: [T]) async throws {
        guard let url = URL(string: "\(baseRESTUrl())/\(table)") else { return }
        let payload = try JSONEncoder().encode(body)
        let anonKey = supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines)
        _ = try await performAuthorizedRequest { token in
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.setValue(anonKey, forHTTPHeaderField: "apikey")
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.setValue("resolution=merge-duplicates", forHTTPHeaderField: "Prefer")
            req.httpBody = payload
            return req
        }
    }

    private func deleteRow(table: String, id: String) async throws {
        guard let encodedId = id.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
              let url = URL(string: "\(baseRESTUrl())/\(table)?id=eq.\(encodedId)") else { return }
        let anonKey = supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines)
        _ = try await performAuthorizedRequest { token in
            var req = URLRequest(url: url)
            req.httpMethod = "DELETE"
            req.setValue(anonKey, forHTTPHeaderField: "apikey")
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            return req
        }
    }

    private func uploadToStorage(data: Data, path: String, contentType: String) async throws -> String {
        let base = supabaseBaseUrl()
        guard let url = URL(string: "\(base)/storage/v1/object/ssr-media/\(path)") else {
            throw URLError(.badURL)
        }
        let anonKey = supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines)
        let (_, http) = try await performAuthorizedRequest { token in
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.setValue(anonKey, forHTTPHeaderField: "apikey")
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            req.setValue(contentType, forHTTPHeaderField: "Content-Type")
            req.setValue("true", forHTTPHeaderField: "x-upsert")
            req.httpBody = data
            return req
        }
        guard (200...299).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
        return "\(base)/storage/v1/object/public/ssr-media/\(path)"
    }
}
