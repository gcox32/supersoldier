import SwiftUI

extension TrainingBlockCategory {
    var accentColor: Color {
        switch self {
        case .emphasis: return SSRTheme.brassBright
        case .core: return SSRTheme.vitaRayBright
        case .conditioning: return SSRTheme.crimsonBright
        }
    }

    var accentDim: Color {
        switch self {
        case .emphasis: return SSRTheme.brassDim
        case .core: return SSRTheme.vitaRayDim
        case .conditioning: return SSRTheme.crimsonDim
        }
    }

    var borderHighlight: Color {
        switch self {
        case .emphasis: return SSRTheme.brass.opacity(0.55)
        case .core: return SSRTheme.vitaRay.opacity(0.5)
        case .conditioning: return SSRTheme.crimson.opacity(0.55)
        }
    }
}

struct TrainingBlockPickerSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    let trainingPrescriptions: [TrainingPrescription]
    let alreadyTackedBlockIds: Set<String>
    var onSelect: (TrainingBlock) -> Void

    enum FilterTab: String, CaseIterable {
        case all = "All"
        case emphasis = "Emphasis"
        case core = "Core"
        case conditioning = "Conditioning"
    }

    @State private var filter: FilterTab = .all
    @State private var showNewBlockSheet = false
    @State private var editingBlock: TrainingBlock? = nil

    private var exerciseMap: [String: Exercise] {
        Dictionary(uniqueKeysWithValues: store.data.exercises.map { ($0.id, $0) })
    }

    private var filteredBlocks: [TrainingBlock] {
        store.data.trainingBlocks.filter { block in
            switch filter {
            case .all: return true
            case .emphasis: return block.category == .emphasis
            case .core: return block.category == .core
            case .conditioning: return block.category == .conditioning
            }
        }
    }

    private struct SuggestedBlockItem: Identifiable {
        let id: String
        let prescription: TrainingPrescription
        let block: TrainingBlock
        let isAutoBuilt: Bool
    }

    private var biometricSuggestions: [SuggestedBlockItem] {
        var usedSavedIds = Set<String>()
        var result: [SuggestedBlockItem] = []

        for rx in trainingPrescriptions {
            let targetSet = Set(rx.targetMuscleGroups.map(\.rawValue))
            if let saved = store.data.trainingBlocks.first(where: { blk in
                !usedSavedIds.contains(blk.id) &&
                !blk.exercises.isEmpty &&
                !targetSet.isDisjoint(with: Set(blk.targetMuscleGroups))
            }) {
                usedSavedIds.insert(saved.id)
                result.append(
                    SuggestedBlockItem(
                        id: "rx-\(rx.id)-\(saved.id)",
                        prescription: rx,
                        block: saved,
                        isAutoBuilt: false
                    )
                )
            } else if !rx.recommendedExercises.isEmpty {
                let topExercises = Array(rx.recommendedExercises.prefix(2))
                let blockId = "auto-\(rx.metricKey.rawValue)"
                let focus = rx.metricKey.label
                let autoBlock = TrainingBlock(
                    id: blockId,
                    name: "\(focus) Emphasis Finisher",
                    category: .emphasis,
                    focusLabel: focus,
                    targetMuscleGroups: rx.targetMuscleGroups.map(\.rawValue),
                    description: rx.rationale,
                    estimatedMinutes: topExercises.count * 4,
                    createdAt: nowISO(),
                    exercises: topExercises.enumerated().map { idx, ex in
                        TrainingBlockExercise(
                            id: "auto-tbe-\(rx.metricKey.rawValue)-\(idx)",
                            blockId: blockId,
                            exerciseId: ex.id,
                            orderIndex: idx,
                            targetSets: 3,
                            targetReps: "12-15",
                            restSeconds: 60
                        )
                    }
                )
                result.append(
                    SuggestedBlockItem(
                        id: "rx-auto-\(rx.id)",
                        prescription: rx,
                        block: autoBlock,
                        isAutoBuilt: true
                    )
                )
            }
        }
        return result
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if !biometricSuggestions.isEmpty {
                        VStack(alignment: .leading, spacing: 10) {
                            Label("SUGGESTED FOR LAGGING AREAS", systemImage: "scope")
                                .font(.system(size: 11, weight: .bold, design: .monospaced))
                                .tracking(1.3)
                                .foregroundStyle(SSRTheme.vitaRayBright)

                            ForEach(biometricSuggestions) { suggestion in
                                suggestionCard(suggestion)
                            }
                        }
                    }

                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Text("SAVED TRAINING BLOCKS")
                                .font(.system(size: 11, weight: .bold, design: .monospaced))
                                .tracking(1.3)
                                .foregroundStyle(SSRTheme.brass)
                            Spacer()
                            Text("\(filteredBlocks.count)")
                                .font(.system(size: 11, weight: .bold, design: .monospaced))
                                .foregroundStyle(SSRTheme.textMuted)
                        }

                        Picker("Category", selection: $filter) {
                            ForEach(FilterTab.allCases, id: \.self) { tab in
                                Text(tab.rawValue).tag(tab)
                            }
                        }
                        .pickerStyle(.segmented)

                        if filteredBlocks.isEmpty {
                            VStack(spacing: 8) {
                                Text("No training blocks in this category yet.")
                                    .font(.subheadline)
                                    .foregroundStyle(SSRTheme.textSecondary)
                                Button {
                                    showNewBlockSheet = true
                                } label: {
                                    Label("CREATE TRAINING BLOCK", systemImage: "plus.circle.fill")
                                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                                        .foregroundStyle(SSRTheme.vitaRayBright)
                                        .padding(.horizontal, 14)
                                        .padding(.vertical, 8)
                                        .background(SSRTheme.vitaRayDim)
                                        .clipShape(RoundedRectangle(cornerRadius: 8))
                                }
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 20)
                            .ssrCard()
                        } else {
                            ForEach(filteredBlocks) { block in
                                savedBlockCard(block)
                            }
                        }
                    }
                }
                .padding(16)
            }
            .background(SSRTheme.bgPrimary.ignoresSafeArea())
            .navigationTitle("Tack On Training Block")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                        .foregroundStyle(SSRTheme.textSecondary)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        showNewBlockSheet = true
                    } label: {
                        Label("New Block", systemImage: "plus.circle.fill")
                            .foregroundStyle(SSRTheme.vitaRayBright)
                    }
                }
            }
            .sheet(isPresented: $showNewBlockSheet) {
                TrainingBlockEditorSheet(existing: nil)
            }
            .sheet(item: $editingBlock) { blk in
                TrainingBlockEditorSheet(existing: blk)
            }
        }
    }

    private func suggestionCard(_ item: SuggestedBlockItem) -> some View {
        let block = item.block
        let rx = item.prescription
        return Button {
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            onSelect(block)
            dismiss()
        } label: {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 6) {
                    Label(block.bannerTag, systemImage: block.category.iconName)
                        .font(.system(size: 9, weight: .black, design: .monospaced))
                        .tracking(0.8)
                        .foregroundStyle(SSRTheme.vitaRayBright)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(SSRTheme.vitaRayDim)
                        .clipShape(RoundedRectangle(cornerRadius: 5))

                    Text("\(String(format: "%.0f", rx.currentWeeklySets)) SETS/WK")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.brassBright)

                    Spacer()

                    Text("~\(block.estimatedMinutes)m")
                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.textMuted)
                }

                Text(block.name)
                    .font(.headline)
                    .foregroundStyle(SSRTheme.textPrimary)

                Text(rx.title)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(SSRTheme.vitaRayBright)

                exerciseSummaryLine(for: block)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .ssrInteractiveCard(highlight: SSRTheme.vitaRay.opacity(0.5))
        }
        .buttonStyle(SSRCardButtonStyle(rippleColor: SSRTheme.vitaRayBright))
    }

    private func savedBlockCard(_ block: TrainingBlock) -> some View {
        let isAdded = alreadyTackedBlockIds.contains(block.id)
        return VStack(alignment: .leading, spacing: 0) {
            Button {
                UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                onSelect(block)
                dismiss()
            } label: {
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 6) {
                        Label(block.bannerTag, systemImage: block.category.iconName)
                            .font(.system(size: 9, weight: .black, design: .monospaced))
                            .tracking(0.8)
                            .foregroundStyle(block.category.accentColor)
                            .padding(.horizontal, 7)
                            .padding(.vertical, 3)
                            .background(block.category.accentDim)
                            .clipShape(RoundedRectangle(cornerRadius: 5))

                        if isAdded {
                            Text("ADDED")
                                .font(.system(size: 8, weight: .black, design: .monospaced))
                                .foregroundStyle(SSRTheme.success)
                                .padding(.horizontal, 5)
                                .padding(.vertical, 2)
                                .background(SSRTheme.success.opacity(0.16))
                                .clipShape(RoundedRectangle(cornerRadius: 4))
                        }

                        Spacer()

                        Text("~\(block.estimatedMinutes)m")
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textMuted)

                        Button {
                            editingBlock = block
                        } label: {
                            Image(systemName: "pencil")
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(SSRTheme.textSecondary)
                                .padding(6)
                                .background(SSRTheme.bgPrimary.opacity(0.75))
                                .clipShape(RoundedRectangle(cornerRadius: 6))
                        }
                        .buttonStyle(.plain)
                    }

                    Text(block.name)
                        .font(.headline)
                        .foregroundStyle(SSRTheme.textPrimary)

                    if !block.description.isEmpty {
                        Text(block.description)
                            .font(.caption)
                            .foregroundStyle(SSRTheme.textSecondary)
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)
                    }

                    exerciseSummaryLine(for: block)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .ssrInteractiveCard(highlight: block.category.borderHighlight)
            }
            .buttonStyle(SSRCardButtonStyle(rippleColor: block.category.accentColor))
        }
    }

    @ViewBuilder
    private func exerciseSummaryLine(for block: TrainingBlock) -> some View {
        let ordered = block.exercises.sorted { $0.orderIndex < $1.orderIndex }
        let names = ordered.map { te in
            let name = exerciseMap[te.exerciseId]?.name ?? te.exerciseId
            return "\(name) (\(te.targetSets)×\(te.targetReps))"
        }
        if names.isEmpty {
            Text("No exercises configured yet — tap pencil to edit.")
                .font(.system(size: 10, design: .monospaced))
                .foregroundStyle(SSRTheme.textMuted)
        } else {
            let hasCircuit = ordered.contains { !($0.circuitGroup ?? "").isEmpty }
            HStack(spacing: 6) {
                if hasCircuit {
                    Image(systemName: "repeat")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(block.category.accentColor)
                }
                Text(names.joined(separator: "  ·  "))
                    .font(.system(size: 10, design: .monospaced))
                    .foregroundStyle(SSRTheme.textMuted)
                    .lineLimit(2)
                    .multilineTextAlignment(.leading)
            }
        }
    }
}

// MARK: - Training Block Editor Sheet

struct TrainingBlockEditorSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    let existing: TrainingBlock?

    @State private var name = ""
    @State private var category: TrainingBlockCategory = .emphasis
    @State private var focusLabel = ""
    @State private var descriptionText = ""
    @State private var estimatedMinutes = 8
    @State private var selectedMuscles: Set<String> = []
    @State private var exercises: [TrainingBlockExercise] = []
    @State private var showAddExercise = false
    @State private var searchQuery = ""
    @State private var showDeleteConfirm = false

    private var exerciseMap: [String: Exercise] {
        Dictionary(uniqueKeysWithValues: store.data.exercises.map { ($0.id, $0) })
    }

    private var filteredArmoryExercises: [Exercise] {
        let q = searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !q.isEmpty else { return store.data.exercises }
        return store.data.exercises.filter {
            $0.name.lowercased().contains(q) ||
            $0.muscleLabel.lowercased().contains(q) ||
            $0.equipmentLabel.lowercased().contains(q)
        }
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Block Identity") {
                    TextField("Name (e.g. Forearm & Grip Finisher)", text: $name)

                    Picker("Category", selection: $category) {
                        ForEach(TrainingBlockCategory.allCases) { cat in
                            Text(cat.label).tag(cat)
                        }
                    }
                    .pickerStyle(.segmented)

                    TextField(
                        category == .emphasis ? "Focus Label (e.g. Forearms, Shoulders)" : "Focus Label (optional)",
                        text: $focusLabel
                    )

                    Stepper("Est. Duration: \(estimatedMinutes) min", value: $estimatedMinutes, in: 3...45, step: 1)

                    TextField("Short description (optional)", text: $descriptionText)
                }

                if category == .emphasis {
                    Section("Target Muscle Groups (for Biometric Matching)") {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(MuscleGroup.allCases) { mg in
                                    let isSelected = selectedMuscles.contains(mg.rawValue)
                                    Button {
                                        if isSelected {
                                            selectedMuscles.remove(mg.rawValue)
                                        } else {
                                            selectedMuscles.insert(mg.rawValue)
                                            if focusLabel.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                                                focusLabel = mg.label
                                            }
                                        }
                                    } label: {
                                        Text(mg.label)
                                            .font(.system(size: 11, weight: .bold, design: .monospaced))
                                            .foregroundStyle(isSelected ? SSRTheme.bgPrimary : SSRTheme.textSecondary)
                                            .padding(.horizontal, 10)
                                            .padding(.vertical, 6)
                                            .background(isSelected ? SSRTheme.brassBright : SSRTheme.bgPrimary)
                                            .clipShape(Capsule())
                                            .overlay(Capsule().stroke(isSelected ? .clear : SSRTheme.border))
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                            .padding(.vertical, 4)
                        }
                    }
                }

                Section {
                    if exercises.isEmpty {
                        Text("Add 1–4 exercises to this training block.")
                            .font(.caption)
                            .foregroundStyle(SSRTheme.textMuted)
                    } else {
                        ForEach(Array(exercises.enumerated()), id: \.element.id) { idx, item in
                            let ex = exerciseMap[item.exerciseId]
                            VStack(alignment: .leading, spacing: 8) {
                                HStack {
                                    Text(ex?.name ?? item.exerciseId)
                                        .font(.subheadline.weight(.semibold))
                                        .foregroundStyle(SSRTheme.textPrimary)
                                    Spacer()
                                    if idx > 0 {
                                        let linked = item.circuitGroup != nil && item.circuitGroup == exercises[idx - 1].circuitGroup
                                        Button {
                                            toggleLinkWithPrevious(at: idx)
                                        } label: {
                                            Label(linked ? "Linked" : "Superset", systemImage: linked ? "link.circle.fill" : "link")
                                                .font(.system(size: 10, weight: .bold, design: .monospaced))
                                                .foregroundStyle(linked ? SSRTheme.vitaRayBright : SSRTheme.textMuted)
                                        }
                                        .buttonStyle(.plain)
                                    }
                                    Button(role: .destructive) {
                                        exercises.remove(at: idx)
                                        normalizeCircuits()
                                    } label: {
                                        Image(systemName: "trash")
                                            .font(.caption)
                                            .foregroundStyle(SSRTheme.crimsonBright)
                                    }
                                    .buttonStyle(.plain)
                                }

                                HStack(spacing: 12) {
                                    Stepper("\(item.targetSets) sets", value: $exercises[idx].targetSets, in: 1...10)
                                        .font(.caption)

                                    TextField("Reps", text: $exercises[idx].targetReps)
                                        .font(.system(size: 12, weight: .semibold, design: .monospaced))
                                        .frame(width: 66)
                                        .multilineTextAlignment(.center)
                                        .padding(.vertical, 4)
                                        .background(SSRTheme.bgPrimary)
                                        .clipShape(RoundedRectangle(cornerRadius: 6))

                                    Stepper("\(item.restSeconds)s", value: $exercises[idx].restSeconds, in: 0...240, step: 15)
                                        .font(.caption)
                                }
                            }
                            .padding(.vertical, 4)
                        }
                    }

                    Button {
                        showAddExercise = true
                    } label: {
                        Label("Add Exercise", systemImage: "plus.circle.fill")
                            .foregroundStyle(SSRTheme.vitaRayBright)
                    }
                } header: {
                    Text("Exercises (\(exercises.count))")
                }

                if existing != nil {
                    Section {
                        Button(role: .destructive) {
                            showDeleteConfirm = true
                        } label: {
                            HStack {
                                Spacer()
                                Text("Delete Training Block")
                                Spacer()
                            }
                        }
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .background(SSRTheme.bgPrimary)
            .navigationTitle(existing == nil ? "New Training Block" : "Edit Training Block")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task { await saveBlock() }
                    }
                    .fontWeight(.bold)
                    .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || exercises.isEmpty)
                }
            }
            .ssrKeyboardDoneToolbar()
            .onAppear {
                if let blk = existing {
                    name = blk.name
                    category = blk.category
                    focusLabel = blk.focusLabel
                    descriptionText = blk.description
                    estimatedMinutes = blk.estimatedMinutes
                    selectedMuscles = Set(blk.targetMuscleGroups)
                    exercises = blk.exercises.sorted { $0.orderIndex < $1.orderIndex }
                }
            }
            .sheet(isPresented: $showAddExercise) {
                NavigationStack {
                    List(filteredArmoryExercises) { ex in
                        Button {
                            let blockId = existing?.id ?? "blk-draft"
                            exercises.append(
                                TrainingBlockExercise(
                                    id: "tbe-\(Int(Date().timeIntervalSince1970))-\(exercises.count)",
                                    blockId: blockId,
                                    exerciseId: ex.id,
                                    orderIndex: exercises.count,
                                    targetSets: 3,
                                    targetReps: "12-15",
                                    restSeconds: 45
                                )
                            )
                            if selectedMuscles.isEmpty && category == .emphasis {
                                selectedMuscles.insert(ex.muscleGroup)
                                if focusLabel.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                                    focusLabel = ex.muscleLabel
                                }
                            }
                            searchQuery = ""
                            showAddExercise = false
                        } label: {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(ex.name)
                                    .foregroundStyle(SSRTheme.textPrimary)
                                Text("\(ex.muscleLabel) · \(ex.equipmentLabel)")
                                    .font(.caption)
                                    .foregroundStyle(SSRTheme.textMuted)
                            }
                        }
                        .listRowBackground(SSRTheme.bgCard)
                    }
                    .scrollContentBackground(.hidden)
                    .background(SSRTheme.bgPrimary)
                    .searchable(text: $searchQuery, prompt: "Search Armory...")
                    .navigationTitle("Add Exercise")
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button("Cancel") { showAddExercise = false }
                        }
                    }
                }
            }
            .confirmationDialog("Delete this training block?", isPresented: $showDeleteConfirm, titleVisibility: .visible) {
                Button("Delete", role: .destructive) {
                    if let blk = existing {
                        Task {
                            await store.deleteTrainingBlock(id: blk.id)
                            dismiss()
                        }
                    }
                }
                Button("Cancel", role: .cancel) {}
            }
        }
    }

    private func toggleLinkWithPrevious(at idx: Int) {
        guard idx > 0 else { return }
        let prevGid = exercises[idx - 1].circuitGroup
        let currGid = exercises[idx].circuitGroup
        if let prevGid, !prevGid.isEmpty, prevGid == currGid {
            exercises[idx].circuitGroup = nil
            normalizeCircuits()
        } else {
            let gid = (prevGid?.isEmpty == false ? prevGid : nil) ?? "cg-blk-\(Int(Date().timeIntervalSince1970))"
            exercises[idx - 1].circuitGroup = gid
            exercises[idx - 1].restSeconds = 0
            exercises[idx].circuitGroup = gid
            if exercises[idx].restSeconds == 0 {
                exercises[idx].restSeconds = 60
            }
        }
    }

    private func normalizeCircuits() {
        var i = 0
        while i < exercises.count {
            guard let gid = exercises[i].circuitGroup, !gid.isEmpty else {
                i += 1
                continue
            }
            var j = i + 1
            while j < exercises.count && exercises[j].circuitGroup == gid {
                j += 1
            }
            if j - i < 2 {
                exercises[i].circuitGroup = nil
            }
            i = j
        }
    }

    private func saveBlock() async {
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty, !exercises.isEmpty else { return }
        normalizeCircuits()

        let id = existing?.id ?? "blk-\(Int(Date().timeIntervalSince1970))"
        let resolvedFocus: String = {
            let f = focusLabel.trimmingCharacters(in: .whitespacesAndNewlines)
            if !f.isEmpty { return f }
            return category.label
        }()
        let resolvedMuscles: [String] = {
            switch category {
            case .emphasis:
                if !selectedMuscles.isEmpty { return Array(selectedMuscles).sorted() }
                return Array(Set(exercises.compactMap { exerciseMap[$0.exerciseId]?.muscleGroup })).sorted()
            case .core:
                return ["core"]
            case .conditioning:
                return ["full_body"]
            }
        }()

        let block = TrainingBlock(
            id: id,
            name: trimmedName,
            category: category,
            focusLabel: resolvedFocus,
            targetMuscleGroups: resolvedMuscles,
            description: descriptionText.trimmingCharacters(in: .whitespacesAndNewlines),
            estimatedMinutes: estimatedMinutes,
            createdAt: existing?.createdAt ?? nowISO(),
            exercises: exercises.enumerated().map { idx, item in
                var copy = item
                copy.blockId = id
                copy.orderIndex = idx
                return copy
            }
        )
        await store.upsertTrainingBlock(block)
        dismiss()
    }
}
