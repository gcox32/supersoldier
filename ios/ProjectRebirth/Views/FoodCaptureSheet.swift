import PhotosUI
import SwiftUI

struct FoodCaptureSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    enum Mode: String, CaseIterable {
        case dictate = "Dictate"
        case photo = "Photo"
    }

    enum LogMode: String, CaseIterable {
        case meal = "Log as Meal"
        case individual = "Individual Items"
    }

    let initialMode: Mode
    let dateKey: String
    let defaultSlot: MealSlot

    @State private var mode: Mode = .dictate
    @State private var slot: MealSlot = .lunch
    @State private var logMode: LogMode = .meal
    @State private var mealName = ""
    @State private var transcript = ""
    @State private var photoHint = ""
    @State private var selectedPhotoItem: PhotosPickerItem? = nil
    @State private var showCamera = false
    @State private var photoData: Data? = nil

    @State private var resolving = false
    @State private var resolveError: String? = nil
    @State private var usedLlm = false
    @State private var candidates: [ResolvedFoodCandidate] = []
    @State private var resolvedPhotoUrl: String? = nil
    @State private var resolvedEmbedding: [Double]? = nil
    @State private var rememberPhoto = true
    @State private var saving = false

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker("Capture Mode", selection: $mode) {
                        ForEach(Mode.allCases, id: \.self) { m in
                            Text(m.rawValue).tag(m)
                        }
                    }
                    .pickerStyle(.segmented)

                    Picker("Meal Slot", selection: $slot) {
                        ForEach(MealSlot.allCases) { s in
                            Text(s.label).tag(s)
                        }
                    }
                }

                if mode == .dictate {
                    Section {
                        TextField(
                            "Tap keyboard mic to dictate: \"3 eggs, 6 oz chicken breast, 1 tbsp pb\"",
                            text: $transcript,
                            axis: .vertical
                        )
                        .lineLimit(3...6)

                        Button {
                            Task { await runTextResolve() }
                        } label: {
                            HStack {
                                if resolving { ProgressView().padding(.trailing, 4) }
                                Label(
                                    resolving ? "Matching DB & Resolving..." : "Match DB & Resolve Foods",
                                    systemImage: "sparkles"
                                )
                                .foregroundStyle(SSRTheme.vitaRayBright)
                            }
                        }
                        .disabled(resolving || transcript.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    } header: {
                        Text("Dictate (DB-First → LLM Fallback)")
                    }
                } else {
                    Section {
                        if UIImagePickerController.isSourceTypeAvailable(.camera) {
                            Button {
                                showCamera = true
                            } label: {
                                Label(
                                    photoData == nil ? "Take Meal Photo" : "Retake Meal Photo",
                                    systemImage: "camera.fill"
                                )
                                .foregroundStyle(SSRTheme.vitaRayBright)
                            }
                        }

                        PhotosPicker(selection: $selectedPhotoItem, matching: .images) {
                            Label(
                                photoData == nil ? "Choose from Photo Library" : "Choose Different Photo",
                                systemImage: "photo.on.rectangle"
                            )
                            .foregroundStyle(SSRTheme.brassBright)
                        }
                        .onChange(of: selectedPhotoItem) { _, item in
                            Task {
                                if let d = try? await item?.loadTransferable(type: Data.self) {
                                    photoData = d
                                }
                            }
                        }

                        if let photoData, let uiImage = UIImage(data: photoData) {
                            Image(uiImage: uiImage)
                                .resizable()
                                .scaledToFit()
                                .frame(maxHeight: 170)
                                .clipShape(RoundedRectangle(cornerRadius: 8))
                        }

                        TextField("Optional hint (e.g. 2 scoops whey, sirloin + rice)", text: $photoHint)

                        Button {
                            Task { await runPhotoResolve() }
                        } label: {
                            HStack {
                                if resolving { ProgressView().padding(.trailing, 4) }
                                Label(
                                    resolving ? "Checking Visual DB & Analyzing..." : "Analyze Meal Photo",
                                    systemImage: "sparkles"
                                )
                                .foregroundStyle(SSRTheme.vitaRayBright)
                            }
                        }
                        .disabled(resolving || photoData == nil)
                    } header: {
                        Text("Photo (Visual DB Match → Vision LLM)")
                    }
                }

                if let resolveError {
                    Section {
                        Text(resolveError)
                            .font(.caption)
                            .foregroundStyle(SSRTheme.crimsonBright)
                    }
                }

                if !candidates.isEmpty {
                    Section {
                        Picker("Log Mode", selection: $logMode) {
                            ForEach(LogMode.allCases, id: \.self) { lm in
                                Text(lm.rawValue).tag(lm)
                            }
                        }
                        .pickerStyle(.segmented)
                        .onChange(of: logMode) { _, next in
                            if next == .meal && mealName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                                mealName = FoodCaptureEngine.suggestMealName(candidates: candidates, slot: slot)
                            }
                        }

                        if logMode == .meal {
                            TextField("Saved Meal Name", text: $mealName)
                                .font(.subheadline.weight(.semibold))

                            let totalKcal = Int(candidates.reduce(0.0) { $0 + $1.kcal }.rounded())
                            let totalP = (candidates.reduce(0.0) { $0 + $1.proteinG } * 10).rounded() / 10
                            let totalC = (candidates.reduce(0.0) { $0 + $1.carbsG } * 10).rounded() / 10
                            let totalF = (candidates.reduce(0.0) { $0 + $1.fatG } * 10).rounded() / 10
                            let newCount = candidates.filter { $0.foodId == nil && $0.mealId == nil }.count

                            VStack(alignment: .leading, spacing: 4) {
                                HStack(spacing: 10) {
                                    Text("\(totalKcal) kcal").bold()
                                    Text("P \(String(format: "%.1f", totalP))g").foregroundStyle(SSRTheme.vitaRayBright)
                                    Text("C \(String(format: "%.1f", totalC))g").foregroundStyle(SSRTheme.brassBright)
                                    Text("F \(String(format: "%.1f", totalF))g").foregroundStyle(SSRTheme.success)
                                }
                                .font(.system(size: 11, design: .monospaced))

                                Text(
                                    newCount > 0
                                        ? "Saves as a Composite Meal & logs 1 meal entry. \(newCount) new food \(newCount == 1 ? "item" : "items") will be added to your Food Library as ingredients."
                                        : "Saves as a Composite Meal in your library & logs 1 meal entry."
                                )
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                            }
                        }

                        ForEach($candidates) { $cand in
                            VStack(alignment: .leading, spacing: 8) {
                                HStack {
                                    Text(badgeLabel(for: cand.matchType))
                                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                                        .foregroundStyle(badgeColor(for: cand.matchType))
                                        .padding(.horizontal, 6)
                                        .padding(.vertical, 2)
                                        .background(badgeColor(for: cand.matchType).opacity(0.18))
                                        .clipShape(RoundedRectangle(cornerRadius: 4))
                                    Spacer()
                                    Text(cand.rawPhrase)
                                        .font(.caption2)
                                        .foregroundStyle(.secondary)
                                        .lineLimit(1)
                                }

                                TextField("Name", text: $cand.displayName)
                                    .font(.subheadline.weight(.semibold))

                                HStack(spacing: 8) {
                                    macroNumField("kcal", value: $cand.kcal)
                                    macroNumField("P(g)", value: $cand.proteinG)
                                    macroNumField("C(g)", value: $cand.carbsG)
                                    macroNumField("F(g)", value: $cand.fatG)
                                }

                                if cand.foodId == nil && cand.mealId == nil {
                                    if logMode == .meal {
                                        Text("Will be saved to Food Library automatically as a meal ingredient")
                                            .font(.caption2)
                                            .foregroundStyle(SSRTheme.vitaRayBright)
                                    } else {
                                        Toggle("Save to Food Library", isOn: $cand.saveToLibrary)
                                            .font(.caption)
                                    }
                                }
                            }
                            .padding(.vertical, 4)
                        }
                        .onDelete { offsets in
                            candidates.remove(atOffsets: offsets)
                        }
                        if mode == .photo, let emb = resolvedEmbedding, emb.count == 768 {
                            Toggle("Remember photo for visual DB matching", isOn: $rememberPhoto)
                                .font(.caption)
                                .tint(SSRTheme.vitaRay)
                        }
                    } header: {
                        Text("Confirm Resolved Items (\(candidates.count))")
                    } footer: {
                        if usedLlm {
                            Text(
                                logMode == .meal
                                    ? "Unmatched items were estimated via LLM. Review their macros before saving the meal."
                                    : "Unmatched items were estimated via LLM. Toggle 'Save to Food Library' to match locally next time."
                            )
                        }
                    }
                }
            }
            .navigationTitle(mode == .dictate ? "Dictate Meal" : "Meal Photo")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear {
                mode = initialMode
                slot = defaultSlot
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(
                        saving
                            ? "Logging..."
                            : (logMode == .meal ? "Log Meal" : "Log (\(candidates.count))")
                    ) {
                        Task { await confirmAndLog() }
                    }
                    .disabled(
                        saving
                            || candidates.isEmpty
                            || (logMode == .meal && mealName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    )
                }
            }
            .ssrKeyboardDoneToolbar()
            .fullScreenCover(isPresented: $showCamera) {
                CameraImagePicker { data in
                    photoData = data
                }
                .ignoresSafeArea()
            }
        }
    }

    private func runTextResolve() async {
        resolving = true
        resolveError = nil
        defer { resolving = false }
        let res = await store.resolveFoodText(transcript: transcript)
        candidates = res.candidates
        usedLlm = res.usedLlm
        logMode = res.candidates.count >= 2 ? .meal : .individual
        let suggested = res.suggestedMealName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        mealName = suggested.isEmpty
            ? FoodCaptureEngine.suggestMealName(candidates: res.candidates, slot: slot)
            : suggested
        if res.candidates.isEmpty {
            resolveError = "No foods could be parsed from that text. Try separating items with commas."
        }
    }

    private func runPhotoResolve() async {
        guard let photoData else { return }
        resolving = true
        resolveError = nil
        defer { resolving = false }
        let res = await store.resolveFoodPhoto(imageData: photoData, hint: photoHint)
        candidates = res.candidates
        usedLlm = res.usedLlm
        resolvedPhotoUrl = res.photoUrl
        resolvedEmbedding = res.embedding
        logMode = res.candidates.count >= 2 ? .meal : .individual
        let suggested = res.suggestedMealName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        mealName = suggested.isEmpty
            ? FoodCaptureEngine.suggestMealName(candidates: res.candidates, slot: slot)
            : suggested
        if res.candidates.isEmpty {
            resolveError = "No foods were detected in that photo. Try adding a text hint."
        }
    }

    private func confirmAndLog() async {
        saving = true
        defer { saving = false }
        var primaryEntry: FoodLogEntry? = nil

        if logMode == .meal {
            let bundle = FoodCaptureEngine.buildMealBundle(
                candidates: candidates,
                mealName: mealName,
                dateKey: dateKey,
                slot: slot,
                existingMeals: store.data.meals,
                transcriptOrHint: mode == .dictate ? transcript : photoHint
            )
            // Persist in FK order: new foods -> composite meal -> food log entry
            for food in bundle.newFoods {
                await store.upsertFood(food)
            }
            await store.upsertMeal(bundle.meal)
            await store.addFoodLogEntries([bundle.logEntry])
            primaryEntry = bundle.logEntry
        } else {
            let ts = Int(Date().timeIntervalSince1970)
            let iso = nowISO()
            var entries: [FoodLogEntry] = []

            for (idx, cand) in candidates.enumerated() {
                var resolvedFoodId = cand.foodId
                if cand.saveToLibrary && resolvedFoodId == nil && cand.mealId == nil {
                    let newId = "food-captured-\(ts)-\(idx)"
                    resolvedFoodId = newId
                    let newFood = FoodCaptureEngine.buildCapturedFood(candidate: cand, foodId: newId, iso: iso)
                    await store.upsertFood(newFood)
                }

                entries.append(FoodLogEntry(
                    id: "fl-cap-\(ts)-\(idx)",
                    loggedDate: dateKey, loggedAt: iso, mealSlot: slot.rawValue,
                    foodId: resolvedFoodId, mealId: cand.mealId,
                    displayName: cand.displayName, quantity: cand.quantity,
                    unitLabel: cand.unitLabel, gramWeight: cand.gramWeight,
                    kcal: cand.kcal.rounded(), proteinG: cand.proteinG,
                    carbsG: cand.carbsG, fatG: cand.fatG, fiberG: cand.fiberG,
                    isEstimated: cand.matchType == "llm_estimate" || cand.matchType == "unmatched",
                    notes: "Captured: \(cand.rawPhrase)"
                ))
            }

            await store.addFoodLogEntries(entries)
            primaryEntry = entries.first
        }

        if rememberPhoto, let emb = resolvedEmbedding, emb.count == 768, let photoUrl = resolvedPhotoUrl, let first = primaryEntry {
            await store.saveFoodMediaEmbedding(
                foodId: first.foodId,
                mealId: first.mealId,
                displayName: first.displayName,
                photoUrl: photoUrl,
                embedding: emb
            )
        }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        dismiss()
    }

    private func badgeLabel(for matchType: String) -> String {
        switch matchType {
        case "db_food", "db_meal": return "DB MATCH"
        case "visual_match": return "VISUAL MATCH"
        case "llm_estimate": return "LLM ESTIMATE"
        default: return "NEEDS INPUT"
        }
    }

    private func badgeColor(for matchType: String) -> Color {
        switch matchType {
        case "db_food", "db_meal": return SSRTheme.success
        case "visual_match": return SSRTheme.vitaRayBright
        case "llm_estimate": return SSRTheme.brassBright
        default: return SSRTheme.crimsonBright
        }
    }

    private func macroNumField(_ label: String, value: Binding<Double>) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label).font(.system(size: 9, design: .monospaced)).foregroundStyle(.secondary)
            TextField("0", value: value, format: .number)
                .keyboardType(.decimalPad)
                .font(.system(size: 12, weight: .bold, design: .monospaced))
                .textFieldStyle(.roundedBorder)
        }
    }
}

private struct CameraImagePicker: UIViewControllerRepresentable {
    @Environment(\.dismiss) private var dismiss
    let onCapture: (Data) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.cameraCaptureMode = .photo
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}

    final class Coordinator: NSObject, UINavigationControllerDelegate, UIImagePickerControllerDelegate {
        let parent: CameraImagePicker

        init(_ parent: CameraImagePicker) {
            self.parent = parent
        }

        func imagePickerController(
            _ picker: UIImagePickerController,
            didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
        ) {
            if let image = info[.originalImage] as? UIImage,
               let data = image.jpegData(compressionQuality: 0.85) {
                parent.onCapture(data)
            }
            parent.dismiss()
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            parent.dismiss()
        }
    }
}
