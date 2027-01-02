import SwiftUI

struct WorkoutTemplateDetailView: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    let templateId: String
    let isPriority: Bool
    var onStart: (WorkoutTemplate) -> Void

    @State private var showEditSheet = false
    @State private var showDeleteConfirm = false
    @State private var inspectExercise: Exercise? = nil

    private var template: WorkoutTemplate? {
        store.data.templates.first { $0.id == templateId }
    }

    private var exerciseMap: [String: Exercise] {
        Dictionary(uniqueKeysWithValues: store.data.exercises.map { ($0.id, $0) })
    }

    var body: some View {
        ZStack {
            SSRTheme.bgPrimary.ignoresSafeArea()

            if let tpl = template {
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        // Header Card
                        VStack(alignment: .leading, spacing: 6) {
                            HStack(spacing: 6) {
                                if !tpl.codename.isEmpty {
                                    Text(tpl.codename)
                                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                                        .foregroundStyle(SSRTheme.brass)
                                }
                                if isPriority {
                                    Text("PRIORITY")
                                        .font(.system(size: 8, weight: .black, design: .monospaced))
                                        .foregroundStyle(SSRTheme.vitaRayBright)
                                        .padding(.horizontal, 5)
                                        .padding(.vertical, 2)
                                        .background(SSRTheme.vitaRayDim)
                                        .clipShape(RoundedRectangle(cornerRadius: 4))
                                }
                            }

                            Text(tpl.name)
                                .font(.title2.weight(.bold))
                                .foregroundStyle(SSRTheme.textPrimary)

                            if !tpl.focus.isEmpty {
                                Text(tpl.focus)
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(SSRTheme.brassBright)
                            }

                            if !tpl.description.isEmpty {
                                Text(tpl.description)
                                    .font(.caption)
                                    .foregroundStyle(SSRTheme.textSecondary)
                                    .padding(.top, 2)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .ssrCard(highlight: isPriority ? SSRTheme.vitaRay.opacity(0.45) : nil)

                        // Primary Start CTA
                        Button {
                            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                            onStart(tpl)
                        } label: {
                            HStack(spacing: 8) {
                                Image(systemName: "play.fill")
                                    .font(.system(size: 13, weight: .bold))
                                Text("START WORKOUT")
                                    .font(.system(size: 14, weight: .black, design: .monospaced))
                                    .tracking(1.2)
                            }
                            .foregroundStyle(SSRTheme.bgPrimary)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 15)
                            .background(SSRTheme.vitaRay)
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }

                        // Exercises List
                        HStack {
                            Text("EXERCISES (\(tpl.exercises.count))")
                                .font(.system(size: 11, weight: .bold, design: .monospaced))
                                .tracking(1.4)
                                .foregroundStyle(SSRTheme.brass)
                            Spacer()
                            Button {
                                showEditSheet = true
                            } label: {
                                Label("EDIT", systemImage: "pencil")
                                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.vitaRayBright)
                            }
                            .buttonStyle(.plain)
                        }
                        .padding(.top, 4)

                        if tpl.exercises.isEmpty {
                            Text("No exercises in this workout yet. Tap Edit to add exercises.")
                                .font(.caption)
                                .foregroundStyle(SSRTheme.textMuted)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .ssrCard()
                        } else {
                            let ordered = tpl.exercises.sorted { $0.orderIndex < $1.orderIndex }
                            let blocks = groupTemplateExercises(ordered)
                            VStack(spacing: 10) {
                                ForEach(blocks) { block in
                                    switch block {
                                    case .single(_, let entry):
                                        let te = entry.item
                                        let ex = exerciseMap[te.exerciseId]
                                        Button {
                                            if let ex { inspectExercise = ex }
                                        } label: {
                                            HStack(spacing: 12) {
                                                Text(entry.slotLabel)
                                                    .font(.system(size: 12, weight: .black, design: .monospaced))
                                                    .foregroundStyle(SSRTheme.brassBright)
                                                    .frame(width: 26, height: 24)
                                                    .background(SSRTheme.brassDim)
                                                    .clipShape(RoundedRectangle(cornerRadius: 6))

                                                VStack(alignment: .leading, spacing: 2) {
                                                    Text(ex?.name ?? te.exerciseId)
                                                        .font(.subheadline.weight(.semibold))
                                                        .foregroundStyle(SSRTheme.textPrimary)
                                                        .multilineTextAlignment(.leading)
                                                    let targetLabel = ex?.formatTemplateTarget(te.targetReps) ?? "\(te.targetReps) reps"
                                                    Text("\(te.targetSets) sets × \(targetLabel) · Rest \(te.restSeconds)s")
                                                        .font(.system(size: 10, design: .monospaced))
                                                        .foregroundStyle(SSRTheme.textSecondary)
                                                }
                                                Spacer()
                                                if ex != nil {
                                                    Image(systemName: "chevron.right")
                                                        .font(.caption)
                                                        .foregroundStyle(SSRTheme.textMuted)
                                                }
                                            }
                                            .ssrCard()
                                        }
                                        .buttonStyle(.plain)

                                    case .circuit(_, _, let kindLabel, let entries):
                                        let isSuperset = kindLabel == "SUPERSET"
                                        let accent = isSuperset ? SSRTheme.vitaRayBright : SSRTheme.brassBright
                                        let accentDim = isSuperset ? SSRTheme.vitaRayDim : SSRTheme.brassDim
                                        let rounds = entries.first?.item.targetSets ?? 3

                                        VStack(alignment: .leading, spacing: 8) {
                                            HStack(spacing: 6) {
                                                Label(kindLabel, systemImage: "repeat")
                                                    .font(.system(size: 10, weight: .black, design: .monospaced))
                                                    .tracking(1.0)
                                                    .foregroundStyle(accent)
                                                    .padding(.horizontal, 7)
                                                    .padding(.vertical, 3)
                                                    .background(accentDim)
                                                    .clipShape(RoundedRectangle(cornerRadius: 5))

                                                Text("\(entries.count) EXERCISES · \(rounds) ROUNDS")
                                                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                                                    .foregroundStyle(SSRTheme.textSecondary)
                                                Spacer()
                                            }

                                            VStack(spacing: 6) {
                                                ForEach(Array(entries.enumerated()), id: \.element.id) { pos, entry in
                                                    let te = entry.item
                                                    let ex = exerciseMap[te.exerciseId]
                                                    let isLast = pos == entries.count - 1
                                                    let restLabel = isLast
                                                        ? "Round Rest \(te.restSeconds)s"
                                                        : (te.restSeconds == 0 ? "No rest" : "Transition \(te.restSeconds)s")

                                                    Button {
                                                        if let ex { inspectExercise = ex }
                                                    } label: {
                                                        HStack(spacing: 10) {
                                                            Text(entry.slotLabel)
                                                                .font(.system(size: 11, weight: .black, design: .monospaced))
                                                                .foregroundStyle(accent)
                                                                .frame(minWidth: 28, minHeight: 24)
                                                                .padding(.horizontal, 4)
                                                                .background(accentDim)
                                                                .clipShape(RoundedRectangle(cornerRadius: 6))

                                                            VStack(alignment: .leading, spacing: 2) {
                                                                Text(ex?.name ?? te.exerciseId)
                                                                    .font(.subheadline.weight(.semibold))
                                                                    .foregroundStyle(SSRTheme.textPrimary)
                                                                    .multilineTextAlignment(.leading)
                                                                Text("\(te.targetSets) × \(te.targetReps) · \(restLabel)")
                                                                    .font(.system(size: 10, design: .monospaced))
                                                                    .foregroundStyle(SSRTheme.textSecondary)
                                                            }
                                                            Spacer()
                                                            if ex != nil {
                                                                Image(systemName: "chevron.right")
                                                                    .font(.caption)
                                                                    .foregroundStyle(SSRTheme.textMuted)
                                                            }
                                                        }
                                                        .padding(10)
                                                        .background(SSRTheme.bgPrimary.opacity(0.65))
                                                        .clipShape(RoundedRectangle(cornerRadius: 9))
                                                        .overlay(
                                                            RoundedRectangle(cornerRadius: 9)
                                                                .stroke(SSRTheme.border, lineWidth: 1)
                                                        )
                                                    }
                                                    .buttonStyle(.plain)
                                                }
                                            }
                                            .padding(.leading, 8)
                                            .overlay(alignment: .leading) {
                                                Rectangle()
                                                    .fill(accent.opacity(0.6))
                                                    .frame(width: 2)
                                                    .clipShape(Capsule())
                                            }
                                        }
                                        .ssrCard(highlight: accent.opacity(0.45))
                                    }
                                }
                            }
                        }

                        // Destructive Delete Action on the Workout's Own Screen
                        Button(role: .destructive) {
                            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                            showDeleteConfirm = true
                        } label: {
                            HStack(spacing: 8) {
                                Image(systemName: "trash")
                                    .font(.system(size: 13, weight: .bold))
                                Text("DELETE WORKOUT")
                                    .font(.system(size: 12, weight: .bold, design: .monospaced))
                                    .tracking(1.1)
                            }
                            .foregroundStyle(SSRTheme.crimsonBright)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 13)
                            .background(SSRTheme.crimsonDim.opacity(0.45))
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 12, style: .continuous)
                                    .stroke(SSRTheme.crimson.opacity(0.6), lineWidth: 1)
                            )
                        }
                        .padding(.top, 10)
                    }
                    .padding(16)
                }
                .navigationTitle(tpl.name)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Edit") {
                            showEditSheet = true
                        }
                        .fontWeight(.semibold)
                        .foregroundStyle(SSRTheme.vitaRayBright)
                    }
                }
                .sheet(isPresented: $showEditSheet) {
                    WorkoutTemplateEditorSheet(existing: tpl) {
                        dismiss()
                    }
                }
                .sheet(item: $inspectExercise) { ex in
                    ExerciseBriefingSheet(exercise: ex)
                }
                .confirmationDialog(
                    "Delete \"\(tpl.name)\"?",
                    isPresented: $showDeleteConfirm,
                    titleVisibility: .visible
                ) {
                    Button("Delete Workout", role: .destructive) {
                        Task {
                            await store.deleteTemplate(id: tpl.id)
                            UINotificationFeedbackGenerator().notificationOccurred(.warning)
                            dismiss()
                        }
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("This workout template will be permanently removed. Past logged sessions will be kept.")
                }
            } else {
                Text("Workout not found.")
                    .font(.subheadline)
                    .foregroundStyle(SSRTheme.textMuted)
            }
        }
    }
}

struct WorkoutTemplateEditorSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    let existing: WorkoutTemplate?
    var onDeleted: (() -> Void)? = nil

    private struct DraftExercise: Identifiable {
        let id: String
        var exerciseId: String
        var targetSets: Int
        var targetReps: String
        var restSeconds: Int
        var circuitGroup: String?
        var notes: String?
    }

    @State private var name = ""
    @State private var codename = ""
    @State private var focus = ""
    @State private var descriptionText = ""
    @State private var exercises: [DraftExercise] = []
    @State private var showExercisePicker = false
    @State private var showDeleteConfirm = false
    @State private var loaded = false

    private var isEditing: Bool { existing != nil }
    private var canSave: Bool { !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    private var exerciseMap: [String: Exercise] {
        Dictionary(uniqueKeysWithValues: store.data.exercises.map { ($0.id, $0) })
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Workout Info") {
                    TextField("Workout Name *", text: $name)
                    TextField("Codename (e.g. OPERATION IRON)", text: $codename)
                    TextField("Focus (e.g. Chest & Triceps)", text: $focus)
                    TextField("Description (optional)", text: $descriptionText, axis: .vertical)
                        .lineLimit(2...5)
                }

                Section {
                    if exercises.isEmpty {
                        Text("No exercises added yet.")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    } else {
                        ForEach(Array(exercises.indices), id: \.self) { idx in
                            let item = exercises[idx]
                            let ex = exerciseMap[item.exerciseId]
                            let groupSize = item.circuitGroup.map { gid in
                                exercises.filter { $0.circuitGroup == gid }.count
                            } ?? 0
                            let inCircuit = groupSize >= 2
                            let sameAsAbove = idx > 0
                                && item.circuitGroup != nil
                                && exercises[idx - 1].circuitGroup == item.circuitGroup

                            VStack(alignment: .leading, spacing: 8) {
                                HStack(spacing: 6) {
                                    if inCircuit {
                                        Text(groupSize == 2 ? "SUPERSET" : "CIRCUIT")
                                            .font(.system(size: 9, weight: .black, design: .monospaced))
                                            .foregroundStyle(groupSize == 2 ? SSRTheme.vitaRayBright : SSRTheme.brassBright)
                                            .padding(.horizontal, 6)
                                            .padding(.vertical, 2)
                                            .background(groupSize == 2 ? SSRTheme.vitaRayDim : SSRTheme.brassDim)
                                            .clipShape(RoundedRectangle(cornerRadius: 4))
                                    }
                                    Text(ex?.name ?? item.exerciseId)
                                        .font(.subheadline.weight(.semibold))
                                    Spacer()
                                    if inCircuit {
                                        Button {
                                            unlinkDraft(at: idx)
                                        } label: {
                                            Label("Unlink", systemImage: "link.badge.minus")
                                                .font(.system(size: 10, weight: .semibold))
                                                .foregroundStyle(SSRTheme.brassBright)
                                        }
                                        .buttonStyle(.borderless)
                                    } else if idx > 0 && !sameAsAbove {
                                        Button {
                                            linkDraftWithPrevious(at: idx)
                                        } label: {
                                            Label(
                                                exercises[idx - 1].circuitGroup != nil ? "Join Above" : "Superset",
                                                systemImage: "link"
                                            )
                                            .font(.system(size: 10, weight: .semibold))
                                            .foregroundStyle(SSRTheme.vitaRayBright)
                                        }
                                        .buttonStyle(.borderless)
                                    }
                                }

                                HStack(spacing: 10) {
                                    Stepper("Sets: \(exercises[idx].targetSets)", value: $exercises[idx].targetSets, in: 1...20)
                                        .font(.caption)
                                }

                                HStack(spacing: 10) {
                                    HStack(spacing: 4) {
                                        Text(ex?.resolvedTrackingMode.targetFieldLabel ?? "Reps")
                                            .font(.caption)
                                            .foregroundStyle(.secondary)
                                        TextField(ex?.defaultTemplateTarget ?? "8-12", text: $exercises[idx].targetReps)
                                            .textFieldStyle(.roundedBorder)
                                            .font(.caption.monospaced())
                                            .frame(width: 72)
                                    }
                                    Spacer()
                                    HStack(spacing: 4) {
                                        Text("Rest (s)")
                                            .font(.caption)
                                            .foregroundStyle(.secondary)
                                        TextField("90", value: $exercises[idx].restSeconds, format: .number)
                                            .keyboardType(.numberPad)
                                            .textFieldStyle(.roundedBorder)
                                            .font(.caption.monospaced())
                                            .frame(width: 60)
                                    }
                                }
                            }
                            .padding(.vertical, 4)
                        }
                        .onDelete { offsets in
                            exercises.remove(atOffsets: offsets)
                            cleanOrphanDraftCircuits()
                        }
                        .onMove { from, to in
                            exercises.move(fromOffsets: from, toOffset: to)
                            cleanOrphanDraftCircuits()
                        }
                    }

                    Button {
                        showExercisePicker = true
                    } label: {
                        Label("Add Exercise", systemImage: "plus.circle.fill")
                            .foregroundStyle(SSRTheme.vitaRayBright)
                    }
                } header: {
                    HStack {
                        Text("Exercises (\(exercises.count))")
                        Spacer()
                        if exercises.count > 1 {
                            EditButton()
                                .font(.caption)
                                .textCase(nil)
                        }
                    }
                }

                if isEditing {
                    Section {
                        Button(role: .destructive) {
                            showDeleteConfirm = true
                        } label: {
                            HStack {
                                Spacer()
                                Label("Delete Workout", systemImage: "trash")
                                    .fontWeight(.semibold)
                                Spacer()
                            }
                        }
                    }
                }
            }
            .navigationTitle(isEditing ? "Edit Workout" : "New Workout")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear {
                guard !loaded else { return }
                if let tpl = existing {
                    name = tpl.name
                    codename = tpl.codename
                    focus = tpl.focus
                    descriptionText = tpl.description
                    exercises = tpl.exercises
                        .sorted { $0.orderIndex < $1.orderIndex }
                        .map {
                            DraftExercise(
                                id: $0.id,
                                exerciseId: $0.exerciseId,
                                targetSets: $0.targetSets,
                                targetReps: $0.targetReps,
                                restSeconds: $0.restSeconds,
                                circuitGroup: $0.circuitGroup,
                                notes: $0.notes
                            )
                        }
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
            .sheet(isPresented: $showExercisePicker) {
                TemplateExercisePickerSheet { ex in
                    let id = "te-\(Int(Date().timeIntervalSince1970))-\(exercises.count)-\(UUID().uuidString.prefix(4))"
                    exercises.append(
                        DraftExercise(
                            id: id,
                            exerciseId: ex.id,
                            targetSets: 3,
                            targetReps: ex.defaultTemplateTarget,
                            restSeconds: 90,
                            circuitGroup: nil,
                            notes: nil
                        )
                    )
                }
            }
            .confirmationDialog(
                "Delete \"\(existing?.name ?? "Workout")\"?",
                isPresented: $showDeleteConfirm,
                titleVisibility: .visible
            ) {
                Button("Delete Workout", role: .destructive) {
                    guard let tpl = existing else { return }
                    Task {
                        await store.deleteTemplate(id: tpl.id)
                        UINotificationFeedbackGenerator().notificationOccurred(.warning)
                        dismiss()
                        onDeleted?()
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("This workout template will be permanently removed. Past logged sessions will be kept.")
            }
        }
    }

    private func linkDraftWithPrevious(at idx: Int) {
        guard idx > 0, idx < exercises.count else { return }
        let gid = exercises[idx - 1].circuitGroup ?? "cg-\(Int(Date().timeIntervalSince1970))-\(UUID().uuidString.prefix(4))"
        exercises[idx - 1].circuitGroup = gid
        if exercises[idx - 1].restSeconds == 90 {
            exercises[idx - 1].restSeconds = 0
        }
        exercises[idx].circuitGroup = gid
    }

    private func unlinkDraft(at idx: Int) {
        guard idx >= 0, idx < exercises.count else { return }
        exercises[idx].circuitGroup = nil
        cleanOrphanDraftCircuits()
    }

    private func cleanOrphanDraftCircuits() {
        var i = 0
        while i < exercises.count {
            guard let gid = exercises[i].circuitGroup else {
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

    private func save() async {
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty else { return }
        let tplId = existing?.id ?? "tpl-user-\(Int(Date().timeIntervalSince1970))"
        let rawExercises = exercises.enumerated().map { idx, item in
            let fallbackTarget = exerciseMap[item.exerciseId]?.defaultTemplateTarget ?? "8-12"
            let trimmedTarget = item.targetReps.trimmingCharacters(in: .whitespacesAndNewlines)
            return TemplateExercise(
                id: item.id,
                templateId: tplId,
                exerciseId: item.exerciseId,
                orderIndex: idx,
                targetSets: max(1, item.targetSets),
                targetReps: trimmedTarget.isEmpty ? fallbackTarget : trimmedTarget,
                restSeconds: max(0, item.restSeconds),
                circuitGroup: item.circuitGroup,
                notes: item.notes
            )
        }
        let templateExercises = normalizeTemplateExercises(rawExercises)
        let template = WorkoutTemplate(
            id: tplId,
            name: trimmedName,
            codename: codename.trimmingCharacters(in: .whitespacesAndNewlines),
            description: descriptionText.trimmingCharacters(in: .whitespacesAndNewlines),
            focus: focus.trimmingCharacters(in: .whitespacesAndNewlines),
            createdAt: existing?.createdAt ?? nowISO(),
            exercises: templateExercises
        )
        await store.upsertTemplate(template)
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        dismiss()
    }
}

private struct TemplateExercisePickerSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss
    @State private var search = ""
    var onSelect: (Exercise) -> Void

    private var filtered: [Exercise] {
        let q = search.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !q.isEmpty else { return store.data.exercises }
        return store.data.exercises.filter {
            $0.name.lowercased().contains(q)
                || $0.muscleLabel.lowercased().contains(q)
                || $0.equipmentLabel.lowercased().contains(q)
        }
    }

    var body: some View {
        NavigationStack {
            List(filtered) { ex in
                Button {
                    onSelect(ex)
                    dismiss()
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
            .searchable(text: $search, prompt: "Search exercises...")
            .scrollContentBackground(.hidden)
            .background(SSRTheme.bgPrimary)
            .navigationTitle("Add Exercise")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
            }
        }
    }
}
