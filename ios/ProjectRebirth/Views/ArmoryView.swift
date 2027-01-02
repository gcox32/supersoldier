import SwiftUI

struct ArmoryView: View {
    @EnvironmentObject var store: SSRStore
    @State private var searchText = ""
    @State private var selectedMuscle: String = "all"
    @State private var inspected: Exercise? = nil
    @State private var openRowId: String? = nil

    private var filtered: [Exercise] {
        store.data.exercises.filter { ex in
            if selectedMuscle != "all" && ex.muscleGroup != selectedMuscle { return false }
            if searchText.isEmpty { return true }
            let q = searchText.lowercased()
            return ex.name.lowercased().contains(q)
                || ex.muscleGroup.lowercased().contains(q)
                || ex.equipment.lowercased().contains(q)
        }
    }

    private var selectedMuscleLabel: String {
        if selectedMuscle == "all" { return "All" }
        return MuscleGroup(rawValue: selectedMuscle)?.label ?? "All"
    }

    private func count(for muscle: String) -> Int {
        if muscle == "all" { return store.data.exercises.count }
        return store.data.exercises.filter { $0.muscleGroup == muscle }.count
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 8) {
                HStack(spacing: 8) {
                    Image(systemName: "magnifyingglass")
                        .font(.system(size: 13))
                        .foregroundStyle(SSRTheme.textMuted)
                    TextField("Search exercises...", text: $searchText)
                        .font(.subheadline)
                        .foregroundStyle(SSRTheme.textPrimary)
                        .autocorrectionDisabled()
                    if !searchText.isEmpty {
                        Button {
                            searchText = ""
                        } label: {
                            Image(systemName: "xmark.circle.fill")
                                .font(.system(size: 14))
                                .foregroundStyle(SSRTheme.textMuted)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 9)
                .background(SSRTheme.bgSecondary)
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .stroke(SSRTheme.border, lineWidth: 1)
                )

                Menu {
                    Button {
                        selectedMuscle = "all"
                    } label: {
                        Label("All Muscles (\(count(for: "all")))", systemImage: selectedMuscle == "all" ? "checkmark" : "")
                    }
                    Divider()
                    ForEach(MuscleGroup.allCases) { m in
                        Button {
                            selectedMuscle = m.rawValue
                        } label: {
                            Label("\(m.label) (\(count(for: m.rawValue)))", systemImage: selectedMuscle == m.rawValue ? "checkmark" : "")
                        }
                    }
                } label: {
                    let isFiltered = selectedMuscle != "all"
                    HStack(spacing: 5) {
                        Text(selectedMuscleLabel)
                            .font(.subheadline.weight(.medium))
                            .lineLimit(1)
                        Image(systemName: "chevron.up.chevron.down")
                            .font(.system(size: 10, weight: .semibold))
                    }
                    .foregroundStyle(isFiltered ? SSRTheme.vitaRayBright : SSRTheme.textSecondary)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 9)
                    .background(isFiltered ? SSRTheme.vitaRayDim : SSRTheme.bgSecondary)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .stroke(isFiltered ? SSRTheme.vitaRay.opacity(0.45) : SSRTheme.border, lineWidth: 1)
                    )
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)
            .padding(.bottom, 6)

            ScrollView {
                LazyVStack(spacing: 0) {
                    if filtered.isEmpty {
                        Text("No matching exercises.")
                            .font(.caption)
                            .foregroundStyle(SSRTheme.textMuted)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(14)
                    } else {
                        ForEach(Array(filtered.enumerated()), id: \.element.id) { idx, ex in
                            SwipeToDeleteRow(
                                id: ex.id,
                                openRowId: $openRowId,
                                onTap: {
                                    inspected = ex
                                },
                                onDelete: {
                                    Task { await store.deleteExercise(id: ex.id) }
                                }
                            ) {
                                HStack {
                                    VStack(alignment: .leading, spacing: 3) {
                                        HStack(spacing: 6) {
                                            Text(ex.name)
                                                .font(.headline)
                                                .foregroundStyle(SSRTheme.textPrimary)
                                            if ex.resolvedLeverageTier == .apex {
                                                Text("APEX")
                                                    .font(.system(size: 9, weight: .black, design: .monospaced))
                                                    .foregroundStyle(SSRTheme.brassBright)
                                                    .padding(.horizontal, 5)
                                                    .padding(.vertical, 2)
                                                    .background(SSRTheme.brassDim)
                                                    .clipShape(RoundedRectangle(cornerRadius: 4))
                                            } else if ex.resolvedLeverageTier == .high {
                                                Text("HIGH")
                                                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                                                    .foregroundStyle(SSRTheme.vitaRayBright)
                                                    .padding(.horizontal, 5)
                                                    .padding(.vertical, 2)
                                                    .background(SSRTheme.vitaRayDim)
                                                    .clipShape(RoundedRectangle(cornerRadius: 4))
                                            }
                                        }
                                        Text("\(ex.muscleLabel) · \(ex.equipmentLabel)")
                                            .font(.system(size: 11, design: .monospaced))
                                            .foregroundStyle(SSRTheme.textMuted)
                                    }
                                    Spacer()
                                    if ex.videoUrl != nil {
                                        Label("CLIP", systemImage: "film.fill")
                                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                                            .foregroundStyle(SSRTheme.vitaRayBright)
                                            .padding(.horizontal, 7)
                                            .padding(.vertical, 3)
                                            .background(SSRTheme.vitaRayDim)
                                            .clipShape(RoundedRectangle(cornerRadius: 5))
                                    }
                                    Image(systemName: "chevron.right")
                                        .font(.caption)
                                        .foregroundStyle(SSRTheme.textMuted)
                                }
                                .padding(.horizontal, 14)
                                .padding(.vertical, 12)
                            }
                            if idx < filtered.count - 1 {
                                Divider().overlay(SSRTheme.border)
                            }
                        }
                    }
                }
                .background(SSRTheme.bgCard)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(SSRTheme.border, lineWidth: 1)
                )
                .padding(.horizontal, 16)
                .padding(.top, 6)
                .padding(.bottom, 16)
            }
        }
        .background(SSRTheme.bgPrimary.ignoresSafeArea())
        .sheet(item: $inspected) { ex in
            ExerciseBriefingSheet(exercise: ex)
        }
    }
}

struct ExerciseEditorSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    let existing: Exercise?
    var onDeleted: (() -> Void)? = nil

    @State private var name = ""
    @State private var muscleGroup: MuscleGroup = .chest
    @State private var equipment: EquipmentType = .barbell
    @State private var leverageTier: ExerciseLeverageTier = .standard
    @State private var cues = ""
    @State private var movieRefQuote = ""
    @State private var videoUrl = ""
    @State private var thumbnailUrl = ""
    @State private var loaded = false
    @State private var showDeleteConfirm = false

    private var isEditing: Bool { existing != nil }
    private var canSave: Bool { !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    var body: some View {
        NavigationStack {
            Form {
                Section("Exercise Info") {
                    TextField("Name *", text: $name)
                    Picker("Muscle Group", selection: $muscleGroup) {
                        ForEach(MuscleGroup.allCases) { m in
                            Text(m.label).tag(m)
                        }
                    }
                    Picker("Equipment", selection: $equipment) {
                        ForEach(EquipmentType.allCases) { e in
                            Text(e.label).tag(e)
                        }
                    }
                    Picker("Leverage Tier", selection: $leverageTier) {
                        ForEach(ExerciseLeverageTier.allCases) { tier in
                            Text(tier.label).tag(tier)
                        }
                    }
                }

                Section("Coaching Cues") {
                    TextField("Form cues, setup notes, tempo...", text: $cues, axis: .vertical)
                        .lineLimit(3...8)
                }

                Section("Media & Reference (Optional)") {
                    TextField("Scene Quote", text: $movieRefQuote)
                    TextField("Video Clip URL", text: $videoUrl)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    TextField("Thumbnail URL", text: $thumbnailUrl)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }

                if isEditing {
                    Section {
                        Button(role: .destructive) {
                            showDeleteConfirm = true
                        } label: {
                            HStack {
                                Spacer()
                                Label("Delete Exercise", systemImage: "trash")
                                    .fontWeight(.semibold)
                                Spacer()
                            }
                        }
                    }
                }
            }
            .navigationTitle(isEditing ? "Edit Exercise" : "New Exercise")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear {
                guard !loaded else { return }
                if let ex = existing {
                    name = ex.name
                    muscleGroup = MuscleGroup(rawValue: ex.muscleGroup) ?? .chest
                    equipment = EquipmentType(rawValue: ex.equipment) ?? .barbell
                    leverageTier = ex.resolvedLeverageTier
                    cues = ex.cues
                    movieRefQuote = ex.movieRefQuote ?? ""
                    videoUrl = ex.videoUrl ?? ""
                    thumbnailUrl = ex.thumbnailUrl ?? ""
                }
                loaded = true
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task { await save() }
                    }
                    .fontWeight(.semibold)
                    .disabled(!canSave)
                }
            }
            .ssrKeyboardDoneToolbar()
            .confirmationDialog(
                "Delete \"\(existing?.name ?? "Exercise")\"?",
                isPresented: $showDeleteConfirm,
                titleVisibility: .visible
            ) {
                Button("Delete Exercise", role: .destructive) {
                    guard let ex = existing else { return }
                    Task {
                        await store.deleteExercise(id: ex.id)
                        UINotificationFeedbackGenerator().notificationOccurred(.warning)
                        dismiss()
                        onDeleted?()
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("This removes the exercise from your library and any workout templates that include it.")
            }
        }
    }

    private func save() async {
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty else { return }
        let now = nowISO()
        let trimmedQuote = movieRefQuote.trimmingCharacters(in: .whitespacesAndNewlines)
        let trimmedVideo = videoUrl.trimmingCharacters(in: .whitespacesAndNewlines)
        let trimmedThumb = thumbnailUrl.trimmingCharacters(in: .whitespacesAndNewlines)

        let exercise = Exercise(
            id: existing?.id ?? "ex-user-\(Int(Date().timeIntervalSince1970))",
            name: trimmedName,
            muscleGroup: muscleGroup.rawValue,
            secondaryMuscles: existing?.secondaryMuscles,
            equipment: equipment.rawValue,
            leverageTier: leverageTier.rawValue,
            cues: cues.trimmingCharacters(in: .whitespacesAndNewlines),
            videoUrl: trimmedVideo.isEmpty ? nil : trimmedVideo,
            thumbnailUrl: trimmedThumb.isEmpty ? nil : trimmedThumb,
            movieRefQuote: trimmedQuote.isEmpty ? nil : trimmedQuote,
            createdAt: existing?.createdAt ?? now,
            updatedAt: now
        )
        await store.upsertExercise(exercise)
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        dismiss()
    }
}
