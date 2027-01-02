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

    func upsertExercise(_ exercise: Exercise) async {
        var updated = exercise
        updated.updatedAt = nowISO()
        if let idx = data.exercises.firstIndex(where: { $0.id == updated.id }) {
            data.exercises[idx] = updated
        } else {
            data.exercises.insert(updated, at: 0)
        }
        saveLocalCache()

        if canSync {
            try? await upsertRow(table: "exercises", body: updated)
        }
    }

    func deleteExercise(id: String) async {
        data.exercises.removeAll { $0.id == id }
        for i in data.templates.indices {
            data.templates[i].exercises.removeAll { $0.exerciseId == id }
        }
        for i in data.trainingBlocks.indices {
            data.trainingBlocks[i].exercises.removeAll { $0.exerciseId == id }
        }
        saveLocalCache()

        if canSync {
            try? await deleteRow(table: "exercises", id: id)
        }
    }

    func upsertTemplate(_ template: WorkoutTemplate) async {
        var updated = template
        updated.exercises = updated.exercises.enumerated().map { idx, te in
            var copy = te
            copy.templateId = updated.id
            copy.orderIndex = idx
            return copy
        }
        if let idx = data.templates.firstIndex(where: { $0.id == updated.id }) {
            data.templates[idx] = updated
        } else {
            data.templates.append(updated)
        }
        saveLocalCache()

        if canSync {
            let row = WorkoutTemplateRow(
                id: updated.id,
                name: updated.name,
                codename: updated.codename,
                description: updated.description,
                focus: updated.focus,
                createdAt: updated.createdAt
            )
            try? await upsertRow(table: "workout_templates", body: row)
            try? await deleteRows(table: "template_exercises", column: "template_id", value: updated.id)
            if !updated.exercises.isEmpty {
                try? await upsertRows(table: "template_exercises", body: updated.exercises)
            }
        }
    }

    func deleteTemplate(id: String) async {
        data.templates.removeAll { $0.id == id }
        for i in data.scheduledWorkouts.indices where data.scheduledWorkouts[i].templateId == id {
            data.scheduledWorkouts[i].templateId = nil
        }
        for i in data.sessions.indices where data.sessions[i].templateId == id {
            data.sessions[i].templateId = nil
        }
        saveLocalCache()

        if canSync {
            try? await deleteRow(table: "workout_templates", id: id)
        }
    }

    func upsertTrainingBlock(_ block: TrainingBlock) async {
        var updated = block
        updated.exercises = updated.exercises.enumerated().map { idx, tbe in
            var copy = tbe
            copy.blockId = updated.id
            copy.orderIndex = idx
            return copy
        }
        if let idx = data.trainingBlocks.firstIndex(where: { $0.id == updated.id }) {
            data.trainingBlocks[idx] = updated
        } else {
            data.trainingBlocks.insert(updated, at: 0)
        }
        saveLocalCache()

        if canSync {
            let row = TrainingBlockRow(
                id: updated.id,
                name: updated.name,
                category: updated.category.rawValue,
                focusLabel: updated.focusLabel,
                targetMuscleGroups: updated.targetMuscleGroups,
                description: updated.description,
                estimatedMinutes: updated.estimatedMinutes,
                createdAt: updated.createdAt
            )
            try? await upsertRow(table: "training_blocks", body: row)
            try? await deleteRows(table: "training_block_exercises", column: "block_id", value: updated.id)
            if !updated.exercises.isEmpty {
                try? await upsertRows(table: "training_block_exercises", body: updated.exercises)
            }
        }
    }

    func deleteTrainingBlock(id: String) async {
        data.trainingBlocks.removeAll { $0.id == id }
        saveLocalCache()

        if canSync {
            try? await deleteRow(table: "training_blocks", id: id)
        }
    }

    func saveSession(_ session: WorkoutSession) async {
        var sessionToSave = session
        if sessionToSave.bodyweightLbs == nil || (sessionToSave.bodyweightLbs ?? 0) <= 0 {
            sessionToSave.bodyweightLbs = RebirthRanks.resolveBodyweightAtDate(
                sessionToSave.startedAt,
                biometricReadings: data.biometricReadings,
                bodyMetrics: data.bodyMetrics
            )
        }
        data.sessions.insert(sessionToSave, at: 0)
        saveLocalCache()

        guard canSync else { return }
        let row = WorkoutSessionRow(
            id: sessionToSave.id,
            templateId: sessionToSave.templateId,
            name: sessionToSave.name,
            startedAt: sessionToSave.startedAt,
            endedAt: sessionToSave.endedAt,
            bodyweightLbs: sessionToSave.bodyweightLbs,
            notes: sessionToSave.notes
        )
        try? await upsertRow(table: "workout_sessions", body: row)
        if !sessionToSave.sets.isEmpty {
            try? await upsertRows(table: "workout_sets", body: sessionToSave.sets)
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

    // MARK: - Nutrition Mutations

    func upsertNutritionProfile(_ profile: NutritionProfile) async {
        var updated = profile
        updated.updatedAt = nowISO()
        data.nutritionProfile = updated
        saveLocalCache()

        if canSync {
            try? await upsertRow(table: "nutrition_profiles", body: updated)
        }
    }

    func upsertFood(_ food: FoodItem) async {
        var updated = food
        updated.updatedAt = nowISO()
        if let idx = data.foods.firstIndex(where: { $0.id == updated.id }) {
            data.foods[idx] = updated
        } else {
            data.foods.insert(updated, at: 0)
        }
        saveLocalCache()

        if canSync {
            try? await upsertRow(table: "foods", body: updated.row)
            try? await deleteRows(table: "food_servings", column: "food_id", value: updated.id)
            if !updated.servings.isEmpty {
                try? await upsertRows(table: "food_servings", body: updated.servings)
            }
        }
    }

    func deleteFood(id: String) async {
        data.foods.removeAll { $0.id == id }
        for i in data.meals.indices {
            data.meals[i].ingredients.removeAll { $0.foodId == id }
        }
        saveLocalCache()
        if canSync {
            try? await deleteRow(table: "foods", id: id)
        }
    }

    func upsertMeal(_ meal: CompositeMeal) async {
        var updated = meal
        updated.updatedAt = nowISO()
        if let idx = data.meals.firstIndex(where: { $0.id == updated.id }) {
            data.meals[idx] = updated
        } else {
            data.meals.insert(updated, at: 0)
        }
        saveLocalCache()

        if canSync {
            try? await upsertRow(table: "meals", body: updated.row)
            try? await deleteRows(table: "meal_ingredients", column: "meal_id", value: updated.id)
            if !updated.ingredients.isEmpty {
                try? await upsertRows(table: "meal_ingredients", body: updated.ingredients)
            }
        }
    }

    func deleteMeal(id: String) async {
        data.meals.removeAll { $0.id == id }
        saveLocalCache()
        if canSync {
            try? await deleteRow(table: "meals", id: id)
        }
    }

    func addFoodLogEntries(_ entries: [FoodLogEntry]) async {
        guard !entries.isEmpty else { return }
        let ts = nowISO()
        let usedFoods = Set(entries.compactMap(\.foodId))
        let usedMeals = Set(entries.compactMap(\.mealId))

        data.foodLog.append(contentsOf: entries)
        for i in data.foods.indices where usedFoods.contains(data.foods[i].id) {
            data.foods[i].useCount += 1
            data.foods[i].lastUsedAt = ts
        }
        for i in data.meals.indices where usedMeals.contains(data.meals[i].id) {
            data.meals[i].useCount += 1
            data.meals[i].lastUsedAt = ts
        }

        // Snapshot daily target for each logged date
        let bio = BiometricsEngine.computeSummary(
            readings: data.biometricReadings,
            targets: data.biometricTargets,
            sessions: data.sessions,
            exercises: data.exercises
        )
        let loggedDates = Set(entries.map(\.loggedDate))
        let snapshots: [DailyNutritionTarget] = loggedDates.map { dk in
            let isTrain = NutritionEngine.isTrainingDay(dateKey: dk, scheduled: data.scheduledWorkouts, sessions: data.sessions)
            let t = NutritionEngine.calculateTargets(
                profile: data.nutritionProfile,
                biometricSummary: bio,
                sex: data.biometricTargets.sex,
                isTrainingDay: isTrain
            )
            return DailyNutritionTarget(
                targetDate: dk, weightLbsUsed: t.weightLbsUsed, bmr: t.bmr, tdee: t.tdee,
                targetKcal: t.targetKcal, targetProteinG: t.targetProteinG,
                targetCarbsG: t.targetCarbsG, targetFatG: t.targetFatG,
                goalMode: data.nutritionProfile.goalMode, isTrainingDay: isTrain, updatedAt: ts
            )
        }
        data.dailyNutritionTargets.removeAll { loggedDates.contains($0.targetDate) }
        data.dailyNutritionTargets.append(contentsOf: snapshots)
        saveLocalCache()

        if canSync {
            try? await upsertRows(table: "food_log_entries", body: entries)
            if !snapshots.isEmpty {
                try? await upsertRows(table: "daily_nutrition_targets", body: snapshots)
            }
        }
    }

    func updateFoodLogEntry(_ entry: FoodLogEntry) async {
        if let idx = data.foodLog.firstIndex(where: { $0.id == entry.id }) {
            data.foodLog[idx] = entry
        } else {
            data.foodLog.append(entry)
        }
        saveLocalCache()
        if canSync {
            try? await upsertRows(table: "food_log_entries", body: [entry])
        }
    }

    func deleteFoodLogEntry(id: String) async {
        data.foodLog.removeAll { $0.id == id }
        saveLocalCache()
        if canSync {
            try? await deleteRow(table: "food_log_entries", id: id)
        }
    }

    // MARK: - Food Capture (Edge Functions with Local DB-First Fallback)

    func resolveFoodText(transcript: String) async -> FoodCaptureResponse {
        if canSync,
           let url = URL(string: "\(supabaseBaseUrl())/functions/v1/resolve-food-text"),
           let body = try? JSONSerialization.data(withJSONObject: ["transcript": transcript]) {
            let anonKey = supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines)
            if let (raw, http) = try? await performAuthorizedRequest({ token in
                var req = URLRequest(url: url)
                req.httpMethod = "POST"
                req.setValue(anonKey, forHTTPHeaderField: "apikey")
                req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
                req.setValue("application/json", forHTTPHeaderField: "Content-Type")
                req.httpBody = body
                return req
            }), (200...299).contains(http.statusCode),
               let decoded = try? JSONDecoder().decode(FoodCaptureResponse.self, from: raw) {
                return decoded
            }
        }
        return FoodCaptureEngine.parseAndMatchLocally(transcript: transcript, foods: data.foods, meals: data.meals)
    }

    func resolveFoodPhoto(imageData: Data, hint: String) async -> FoodCaptureResponse {
        let ts = Int(Date().timeIntervalSince1970)
        var photoUrl: String? = nil
        if canSync {
            photoUrl = try? await uploadToStorage(data: imageData, path: "food_photos/meal_\(ts).jpg", contentType: "image/jpeg")
        }

        if canSync,
           let url = URL(string: "\(supabaseBaseUrl())/functions/v1/resolve-food-photo"),
           let body = try? JSONSerialization.data(withJSONObject: [
               "imageBase64": imageData.base64EncodedString(),
               "mimeType": "image/jpeg",
               "hint": hint,
               "photoUrl": photoUrl as Any,
           ]) {
            let anonKey = supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines)
            if let (raw, http) = try? await performAuthorizedRequest({ token in
                var req = URLRequest(url: url)
                req.httpMethod = "POST"
                req.setValue(anonKey, forHTTPHeaderField: "apikey")
                req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
                req.setValue("application/json", forHTTPHeaderField: "Content-Type")
                req.httpBody = body
                return req
            }), (200...299).contains(http.statusCode),
               var decoded = try? JSONDecoder().decode(FoodCaptureResponse.self, from: raw) {
                decoded.photoUrl = decoded.photoUrl ?? photoUrl
                return decoded
            }
        }

        if !hint.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            var local = FoodCaptureEngine.parseAndMatchLocally(transcript: hint, foods: data.foods, meals: data.meals)
            local.source = "photo"
            local.photoUrl = photoUrl
            return local
        }

        return FoodCaptureResponse(
            source: "photo",
            transcriptOrHint: hint,
            candidates: [
                ResolvedFoodCandidate(
                    id: "cand-photo-local-\(ts)",
                    rawPhrase: "Photo captured (deploy resolve-food-photo for auto vision)",
                    matchType: "unmatched",
                    confidence: 0,
                    foodId: nil, mealId: nil,
                    displayName: "Photo Meal",
                    quantity: 1, unitLabel: "serving", gramWeight: 250,
                    kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0,
                    saveToLibrary: true, photoUrl: photoUrl
                )
            ],
            usedLlm: false,
            visualMatchScore: nil,
            photoUrl: photoUrl,
            embedding: nil
        )
    }

    private struct FoodMediaEmbeddingRow: Encodable {
        let id: String
        let foodId: String?
        let mealId: String?
        let displayName: String
        let photoUrl: String
        let embedding: [Double]

        enum CodingKeys: String, CodingKey {
            case id, embedding
            case foodId = "food_id"
            case mealId = "meal_id"
            case displayName = "display_name"
            case photoUrl = "photo_url"
        }
    }

    func saveFoodMediaEmbedding(foodId: String?, mealId: String?, displayName: String, photoUrl: String, embedding: [Double]) async {
        guard canSync, embedding.count == 768, (foodId != nil || mealId != nil) else { return }
        let row = FoodMediaEmbeddingRow(
            id: "fme-\(Int(Date().timeIntervalSince1970))",
            foodId: foodId,
            mealId: mealId,
            displayName: displayName,
            photoUrl: photoUrl,
            embedding: embedding
        )
        try? await upsertRow(table: "food_media_embeddings", body: row)
    }

    func copyFoodLog(from sourceDate: String, to targetDate: String) async -> Int {
        let source = data.foodLog.filter { $0.loggedDate == sourceDate }
        guard !source.isEmpty else { return 0 }
        let ts = Int(Date().timeIntervalSince1970)
        let iso = nowISO()
        let cloned = source.enumerated().map { idx, e in
            FoodLogEntry(
                id: "fl-\(ts)-\(idx)",
                loggedDate: targetDate,
                loggedAt: iso,
                mealSlot: e.mealSlot,
                foodId: e.foodId,
                mealId: e.mealId,
                displayName: e.displayName,
                quantity: e.quantity,
                unitLabel: e.unitLabel,
                gramWeight: e.gramWeight,
                kcal: e.kcal,
                proteinG: e.proteinG,
                carbsG: e.carbsG,
                fatG: e.fatG,
                fiberG: e.fiberG,
                isEstimated: e.isEstimated,
                notes: e.notes
            )
        }
        await addFoodLogEntries(cloned)
        return cloned.count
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
            async let tbTask: [TrainingBlockRow]? = try? fetchTable("training_blocks?select=*&order=created_at.asc")
            async let tbeTask: [TrainingBlockExercise]? = try? fetchTable("training_block_exercises?select=*&order=order_index.asc")
            async let sessTask: [WorkoutSessionRow] = fetchTable("workout_sessions?select=*&order=started_at.desc")
            async let setsTask: [WorkoutSet] = fetchTable("workout_sets?select=*&order=set_number.asc")
            async let bmTask: [BodyMetricLog] = fetchTable("body_metrics?select=*&order=logged_at.asc")
            async let mediaTask: [MediaAsset] = fetchTable("media_assets?select=*")
            async let schedTask: [ScheduledWorkout]? = try? fetchTable("scheduled_workouts?select=*&order=scheduled_date.asc")
            async let brTask: [BiometricReading]? = try? fetchTable("biometric_readings?select=*&order=measured_at.asc")
            async let btTask: [BiometricTargets]? = try? fetchTable("biometric_targets?select=*&id=eq.default")
            async let npTask: [NutritionProfile]? = try? fetchTable("nutrition_profiles?select=*&id=eq.default")
            async let foodTask: [FoodItemRow]? = try? fetchTable("foods?select=*&order=name.asc")
            async let fsTask: [FoodServing]? = try? fetchTable("food_servings?select=*")
            async let mealTask: [CompositeMealRow]? = try? fetchTable("meals?select=*&order=name.asc")
            async let miTask: [MealIngredient]? = try? fetchTable("meal_ingredients?select=*")
            async let logTask: [FoodLogEntry]? = try? fetchTable("food_log_entries?select=*&order=logged_at.asc")
            async let dtTask: [DailyNutritionTarget]? = try? fetchTable("daily_nutrition_targets?select=*&order=target_date.desc")

            let (exercises, tplRows, teRows, sessRows, setRows, bodyMetrics, dbMedia, dbScheduled, dbReadings, dbTargets) = try await (
                exTask, tplTask, teTask, sessTask, setsTask, bmTask, mediaTask, schedTask, brTask, btTask
            )
            let (dbProfiles, dbFoodRows, dbServings, dbMealRows, dbMealIngs, dbFoodLog, dbDailyTargets, dbBlockRows, dbBlockExRows) = await (
                npTask, foodTask, fsTask, mealTask, miTask, logTask, dtTask, tbTask, tbeTask
            )

            let tbeByBlock = Dictionary(grouping: dbBlockExRows ?? [], by: { $0.blockId })
            let resolvedTrainingBlocks: [TrainingBlock] = {
                guard let rows = dbBlockRows, !rows.isEmpty else {
                    return self.data.trainingBlocks.isEmpty ? SeedData.trainingBlocks : self.data.trainingBlocks
                }
                return rows.map { r in
                    TrainingBlock(
                        id: r.id,
                        name: r.name,
                        category: TrainingBlockCategory(rawValue: r.category) ?? .emphasis,
                        focusLabel: r.focusLabel ?? "",
                        targetMuscleGroups: r.targetMuscleGroups ?? [],
                        description: r.description ?? "",
                        estimatedMinutes: r.estimatedMinutes ?? 10,
                        createdAt: r.createdAt,
                        exercises: tbeByBlock[r.id] ?? []
                    )
                }
            }()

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
                    bodyweightLbs: r.bodyweightLbs,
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
            let resolvedProfile = dbProfiles?.first ?? self.data.nutritionProfile

            let servingsByFood = Dictionary(grouping: dbServings ?? [], by: { $0.foodId })
            let resolvedFoods: [FoodItem] = {
                guard let rows = dbFoodRows, !rows.isEmpty else {
                    return self.data.foods.isEmpty ? NutritionSeed.foods : self.data.foods
                }
                return rows.map { r in
                    FoodItem(
                        id: r.id, name: r.name, aliases: r.aliases ?? [], brand: r.brand,
                        category: r.category ?? "other", prepState: r.prepState ?? "prepared",
                        barcode: r.barcode, photoUrl: r.photoUrl, source: r.source ?? "user",
                        externalId: r.externalId, kcalPer100g: r.kcalPer100g,
                        proteinPer100g: r.proteinPer100g, carbsPer100g: r.carbsPer100g,
                        fatPer100g: r.fatPer100g, fiberPer100g: r.fiberPer100g,
                        isFavorite: r.isFavorite ?? false, useCount: r.useCount ?? 0,
                        lastUsedAt: r.lastUsedAt, servings: servingsByFood[r.id] ?? [],
                        createdAt: r.createdAt, updatedAt: r.updatedAt
                    )
                }
            }()

            let ingByMeal = Dictionary(grouping: dbMealIngs ?? [], by: { $0.mealId })
            let resolvedMeals: [CompositeMeal] = {
                guard let rows = dbMealRows, !rows.isEmpty else {
                    return self.data.meals.isEmpty ? NutritionSeed.meals : self.data.meals
                }
                return rows.map { r in
                    CompositeMeal(
                        id: r.id, name: r.name, notes: r.notes,
                        servingsYield: r.servingsYield ?? 1, isFavorite: r.isFavorite ?? false,
                        useCount: r.useCount ?? 0, lastUsedAt: r.lastUsedAt,
                        ingredients: ingByMeal[r.id] ?? [], createdAt: r.createdAt, updatedAt: r.updatedAt
                    )
                }
            }()

            self.data = AppDataset(
                exercises: exercises.isEmpty ? SeedData.dataset.exercises : exercises,
                templates: templates.isEmpty ? SeedData.dataset.templates : templates,
                trainingBlocks: resolvedTrainingBlocks,
                sessions: sessions,
                bodyMetrics: bodyMetrics,
                biometricReadings: resolvedReadings,
                biometricTargets: resolvedTargets,
                nutritionProfile: resolvedProfile,
                foods: resolvedFoods,
                meals: resolvedMeals,
                foodLog: dbFoodLog ?? self.data.foodLog,
                dailyNutritionTargets: dbDailyTargets ?? self.data.dailyNutritionTargets,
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
        try await deleteRows(table: table, column: "id", value: id)
    }

    private func deleteRows(table: String, column: String, value: String) async throws {
        guard let encodedValue = value.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
              let url = URL(string: "\(baseRESTUrl())/\(table)?\(column)=eq.\(encodedValue)") else { return }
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
