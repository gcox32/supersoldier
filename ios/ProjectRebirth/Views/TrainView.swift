import SwiftUI

struct ActiveExerciseBlock: Identifiable {
    let id = UUID()
    let exerciseId: String
    let targetReps: String
    let restSeconds: Int
    var circuitGroup: String? = nil
    var sets: [WorkoutSet]
}

struct ActiveTackOnBlock: Identifiable {
    let id = UUID()
    let sourceBlockId: String?
    let name: String
    let category: TrainingBlockCategory
    let focusLabel: String
    var exercises: [ActiveExerciseBlock]

    var bannerTag: String {
        category.bannerLabel(focusLabel: focusLabel)
    }
}

private enum ActiveSessionGroup: Identifiable {
    case single(blockIndex: Int)
    case circuit(groupId: String, kindLabel: String, blockIndices: [Int])

    var id: String {
        switch self {
        case .single(let idx): return "single-\(idx)"
        case .circuit(let gid, _, let indices): return "circuit-\(gid)-\(indices.first ?? 0)"
        }
    }
}

struct PRCelebrationPayload: Identifiable {
    let id = UUID()
    let exerciseName: String
    let weightLabel: String
    let reps: Int
    let e1rm: Int
}

struct WorkoutDebriefPayload: Identifiable {
    let id = UUID()
    let sessionName: String
    let completedSets: Int
    let totalVolumeLbs: Int
    let prCount: Int
    let rankTitle: String
    let score: Int
}

struct FullscreenCutPresentation: Identifiable {
    let id = UUID()
    let kind: Kind

    enum Kind {
        case missionStart(url: URL, kicker: String, title: String, quote: String?)
        case stationComplete(url: URL, exerciseName: String, quote: String?)
        case prCelebration(PRCelebrationPayload)
        case workoutDebrief(WorkoutDebriefPayload)
    }
}

struct TrainView: View {
    @EnvironmentObject var store: SSRStore
    @Binding var pendingTemplate: WorkoutTemplate?

    enum SubTab: String, CaseIterable {
        case workouts = "Workouts"
        case exercises = "Exercises"
    }

    @State private var subTab: SubTab = .workouts
    @State private var sessionId = ""
    @State private var templateId: String? = nil
    @State private var sessionName: String? = nil
    @State private var startedAt = ""
    @State private var sessionBodyweightLbs: Double? = nil
    @State private var showEditBodyweightAlert = false
    @State private var bodyweightDraft = ""
    @State private var blocks: [ActiveExerciseBlock] = []
    @State private var tackOnBlocks: [ActiveTackOnBlock] = []

    // Rest timer
    @State private var restSecondsLeft = 0
    @State private var restTimerTotal = 90
    @State private var restIsBetweenExercises = false
    private let ticker = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    // Sheets & Fullscreen Cuts
    @State private var inspectExercise: Exercise? = nil
    @State private var selectedTemplate: WorkoutTemplate? = nil
    @State private var showNewTemplateSheet = false
    @State private var showNewExerciseSheet = false
    @State private var showAddExercise = false
    @State private var showTackOnPicker = false
    @State private var activeCut: FullscreenCutPresentation? = nil

    private var exerciseMap: [String: Exercise] {
        Dictionary(uniqueKeysWithValues: store.data.exercises.map { ($0.id, $0) })
    }

    private var trainingPrescriptions: [TrainingPrescription] {
        let summary = BiometricsEngine.computeSummary(
            readings: store.data.biometricReadings,
            targets: store.data.biometricTargets,
            sessions: store.data.sessions,
            exercises: store.data.exercises
        )
        return BiometricsEngine.trainingPrescriptions(
            summary: summary,
            templates: store.data.templates,
            exercises: store.data.exercises
        )
    }

    private var priorityTemplateIds: Set<String> {
        Set(trainingPrescriptions.flatMap(\.matchingTemplateIds))
    }

    private var completionFraction: Double {
        let allExercises = blocks + tackOnBlocks.flatMap(\.exercises)
        let total = allExercises.reduce(0) { $0 + $1.sets.count }
        guard total > 0 else { return 0 }
        let done = allExercises.reduce(0) { $0 + $1.sets.filter(\.completed).count }
        return Double(done) / Double(total)
    }

    var body: some View {
        NavigationStack {
            ZStack {
                SSRTheme.bgPrimary.ignoresSafeArea()

                if sessionName == nil {
                    VStack(spacing: 0) {
                        Picker("Section", selection: $subTab) {
                            ForEach(SubTab.allCases, id: \.self) { tab in
                                Text(tab.rawValue).tag(tab)
                            }
                        }
                        .pickerStyle(.segmented)
                        .padding(.horizontal, 16)
                        .padding(.top, 12)
                        .padding(.bottom, 6)

                        switch subTab {
                        case .workouts:
                            launcherView
                        case .exercises:
                            ArmoryView()
                        }
                    }
                } else {
                    activeSessionView
                }
            }
            .navigationTitle(sessionName ?? "Train")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                if sessionName != nil {
                    ToolbarItem(placement: .topBarLeading) {
                        Button("Cancel", role: .destructive) {
                            sessionName = nil
                            sessionBodyweightLbs = nil
                            blocks = []
                            tackOnBlocks = []
                            restSecondsLeft = 0
                        }
                        .foregroundStyle(SSRTheme.crimsonBright)
                    }
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Finish") {
                            Task { await finishWorkout() }
                        }
                        .fontWeight(.bold)
                        .foregroundStyle(SSRTheme.success)
                    }
                } else {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button {
                            if subTab == .workouts {
                                showNewTemplateSheet = true
                            } else {
                                showNewExerciseSheet = true
                            }
                        } label: {
                            Image(systemName: "plus.circle.fill")
                                .foregroundStyle(SSRTheme.vitaRayBright)
                        }
                    }
                }
            }
            .ssrKeyboardDoneToolbar()
            .onChange(of: pendingTemplate) { _, tpl in
                if let tpl {
                    startFromTemplate(tpl, deferCutPresentation: true)
                    pendingTemplate = nil
                }
            }
            .onAppear {
                if let tpl = pendingTemplate {
                    startFromTemplate(tpl, deferCutPresentation: true)
                    pendingTemplate = nil
                }
            }
            .onReceive(ticker) { _ in
                guard restSecondsLeft > 0 else { return }
                restSecondsLeft -= 1
                if restSecondsLeft == 0 {
                    UINotificationFeedbackGenerator().notificationOccurred(.success)
                }
            }
            .sheet(item: $inspectExercise) { ex in
                ExerciseBriefingSheet(exercise: ex)
            }
            .sheet(isPresented: $showAddExercise) {
                addExercisePickerSheet
            }
            .sheet(isPresented: $showTackOnPicker) {
                TrainingBlockPickerSheet(
                    trainingPrescriptions: trainingPrescriptions,
                    alreadyTackedBlockIds: Set(tackOnBlocks.compactMap(\.sourceBlockId)),
                    onSelect: { selected in
                        tackOnTrainingBlock(selected)
                    }
                )
            }
            .sheet(isPresented: $showNewTemplateSheet) {
                WorkoutTemplateEditorSheet(existing: nil)
            }
            .sheet(isPresented: $showNewExerciseSheet) {
                ExerciseEditorSheet(existing: nil)
            }
            .navigationDestination(item: $selectedTemplate) { tpl in
                WorkoutTemplateDetailView(
                    templateId: tpl.id,
                    isPriority: priorityTemplateIds.contains(tpl.id),
                    onStart: { liveTpl in
                        var transaction = Transaction()
                        transaction.disablesAnimations = true
                        withTransaction(transaction) {
                            selectedTemplate = nil
                        }
                        startFromTemplate(liveTpl, deferCutPresentation: true)
                    }
                )
            }
        }
        .fullScreenCover(item: $activeCut) { cut in
            fullscreenCutView(for: cut)
        }
        .alert("Session Bodyweight", isPresented: $showEditBodyweightAlert) {
            TextField("e.g. 180.0", text: $bodyweightDraft)
                .keyboardType(.decimalPad)
            Button("Save") {
                let trimmed = bodyweightDraft.trimmingCharacters(in: .whitespacesAndNewlines)
                if trimmed.isEmpty {
                    sessionBodyweightLbs = nil
                } else if let parsed = Double(trimmed), parsed > 0 {
                    sessionBodyweightLbs = (parsed * 10).rounded() / 10
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("Snapshotted for this workout so bodyweight exercises track true total load and PRs.")
        }
    }

    // MARK: - Launcher

    private var launcherView: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Button {
                    UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                    startFreestyle()
                } label: {
                    Text("START WORKOUT")
                        .font(.system(size: 14, weight: .black, design: .monospaced))
                        .tracking(1.2)
                        .foregroundStyle(SSRTheme.bgPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 15)
                        .background(SSRTheme.vitaRay)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                }

                if !trainingPrescriptions.isEmpty {
                    Label("BIOMETRIC TRAINING FOCUS", systemImage: "scope")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(SSRTheme.vitaRayBright)
                        .padding(.top, 4)

                    VStack(spacing: 8) {
                        ForEach(trainingPrescriptions) { rx in
                            VStack(alignment: .leading, spacing: 4) {
                                HStack {
                                    Text(rx.title)
                                        .font(.subheadline.weight(.bold))
                                        .foregroundStyle(SSRTheme.textPrimary)
                                    Spacer()
                                    Text("\(String(format: "%.0f", rx.currentWeeklySets)) SETS/WK")
                                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                                        .foregroundStyle(SSRTheme.vitaRayBright)
                                }
                                Text(rx.exerciseActionLine)
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(SSRTheme.brassBright)
                                Text(rx.rationale)
                                    .font(.system(size: 10, design: .monospaced))
                                    .foregroundStyle(SSRTheme.textMuted)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .ssrCard(highlight: SSRTheme.vitaRay.opacity(0.4))
                        }
                    }
                }

                Text("OR PICK A WORKOUT")
                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                    .tracking(1.4)
                    .foregroundStyle(SSRTheme.brass)
                    .padding(.top, 8)

                let priIds = priorityTemplateIds
                ForEach(store.data.templates) { tpl in
                    let isPriority = priIds.contains(tpl.id)
                    Button {
                        selectedTemplate = tpl
                    } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 3) {
                                HStack(spacing: 6) {
                                    Text(tpl.codename)
                                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                                        .foregroundStyle(SSRTheme.brass)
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
                                    .font(.headline)
                                    .foregroundStyle(SSRTheme.textPrimary)
                                Text("\(tpl.focus) · \(tpl.exercises.count) exercises")
                                    .font(.caption)
                                    .foregroundStyle(SSRTheme.textSecondary)
                            }
                            Spacer()
                            Image(systemName: "chevron.right")
                                .foregroundStyle(SSRTheme.textMuted)
                        }
                        .ssrInteractiveCard(highlight: isPriority ? SSRTheme.vitaRay.opacity(0.45) : nil)
                    }
                    .buttonStyle(SSRCardButtonStyle(rippleColor: isPriority ? SSRTheme.vitaRayBright : SSRTheme.brassBright))
                }
            }
            .padding(16)
        }
    }

    // MARK: - Active Session

    private func sessionGroups(for exerciseBlocks: [ActiveExerciseBlock]) -> [ActiveSessionGroup] {
        var groups: [ActiveSessionGroup] = []
        var i = 0
        while i < exerciseBlocks.count {
            if let gid = exerciseBlocks[i].circuitGroup, !gid.isEmpty {
                var j = i + 1
                while j < exerciseBlocks.count && exerciseBlocks[j].circuitGroup == gid {
                    j += 1
                }
                if j - i >= 2 {
                    let indices = Array(i..<j)
                    groups.append(
                        .circuit(
                            groupId: gid,
                            kindLabel: indices.count == 2 ? "SUPERSET" : "CIRCUIT",
                            blockIndices: indices
                        )
                    )
                    i = j
                    continue
                }
            }
            groups.append(.single(blockIndex: i))
            i += 1
        }
        return groups
    }

    private func exerciseBlockBody(
        block: Binding<ActiveExerciseBlock>,
        slotTag: String? = nil,
        slotAccent: Color = SSRTheme.vitaRayBright,
        slotAccentDim: Color = SSRTheme.vitaRayDim,
        isCircuitMember: Bool = false,
        isLastInCircuit: Bool = true
    ) -> some View {
        let blockVal = block.wrappedValue
        let ex = exerciseMap[blockVal.exerciseId]
        let isBw = RebirthRanks.isBodyweightExercise(ex)
        let restCaption: String = {
            if !isCircuitMember { return "Rest \(blockVal.restSeconds)s" }
            if isLastInCircuit { return "Round Rest \(blockVal.restSeconds)s" }
            return blockVal.restSeconds == 0 ? "No rest" : "Transition \(blockVal.restSeconds)s"
        }()

        return VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top) {
                if let slotTag {
                    Text(slotTag)
                        .font(.system(size: 11, weight: .black, design: .monospaced))
                        .foregroundStyle(slotAccent)
                        .frame(minWidth: 24, minHeight: 24)
                        .padding(.horizontal, 4)
                        .background(slotAccentDim)
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(ex?.name ?? blockVal.exerciseId)
                        .font(.headline)
                        .foregroundStyle(SSRTheme.textPrimary)
                    let targetDisplay = ex?.formatTemplateTarget(blockVal.targetReps) ?? "\(blockVal.targetReps) reps"
                    Text("Target \(targetDisplay) · \(restCaption)")
                        .font(.system(size: 11, design: .monospaced))
                        .foregroundStyle(SSRTheme.textMuted)
                    if isBw {
                        Text(
                            sessionBodyweightLbs.map {
                                "BW \(RebirthRanks.formatWeightNumber($0)) lb + added load"
                            } ?? "Tap SET BW above to track bodyweight load"
                        )
                        .font(.system(size: 10, weight: .semibold, design: .monospaced))
                        .foregroundStyle(SSRTheme.brassBright)
                    }
                }
                Spacer()
                if let ex {
                    Button {
                        inspectExercise = ex
                    } label: {
                        Label("CLIP", systemImage: "film")
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.vitaRayBright)
                            .padding(.horizontal, 9)
                            .padding(.vertical, 5)
                            .background(SSRTheme.vitaRayDim)
                            .clipShape(RoundedRectangle(cornerRadius: 6))
                    }
                }
            }

            // Column labels
            let mode = ex?.resolvedTrackingMode ?? .weight_reps
            HStack(spacing: 8) {
                Text("SET").frame(width: 28)
                switch mode {
                case .load_carry:
                    Text("LBS").frame(maxWidth: .infinity)
                    Text("DIST (M)").frame(maxWidth: .infinity)
                case .time_distance:
                    Text("SEC").frame(maxWidth: .infinity)
                    Text("DIST (M)").frame(maxWidth: .infinity)
                case .time_only:
                    Text("SEC").frame(maxWidth: .infinity)
                case .weight_reps, .bodyweight_reps:
                    Text(isBw ? "+LBS" : "LBS").frame(maxWidth: .infinity)
                    Text("REPS").frame(maxWidth: .infinity)
                }
                Text("LOG").frame(width: 48)
            }
            .font(.system(size: 10, weight: .bold, design: .monospaced))
            .foregroundStyle(SSRTheme.textMuted)

            ForEach(block.sets) { $set in
                HStack(spacing: 8) {
                    Text("\(set.setNumber)")
                        .font(.system(size: 13, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.brassBright)
                        .frame(width: 28)

                    switch mode {
                    case .load_carry:
                        TextField("0", value: $set.weightLbs, format: .number)
                            .keyboardType(.decimalPad)
                            .multilineTextAlignment(.center)
                            .font(.system(size: 15, weight: .semibold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textPrimary)
                            .padding(.vertical, 8)
                            .background(SSRTheme.bgPrimary)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(SSRTheme.border))

                        TextField("20", value: $set.distanceMeters, format: .number)
                            .keyboardType(.decimalPad)
                            .multilineTextAlignment(.center)
                            .font(.system(size: 15, weight: .semibold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textPrimary)
                            .padding(.vertical, 8)
                            .background(SSRTheme.bgPrimary)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(SSRTheme.border))

                    case .time_distance:
                        TextField("30", value: $set.durationSeconds, format: .number)
                            .keyboardType(.numberPad)
                            .multilineTextAlignment(.center)
                            .font(.system(size: 15, weight: .semibold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textPrimary)
                            .padding(.vertical, 8)
                            .background(SSRTheme.bgPrimary)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(SSRTheme.border))

                        TextField("0", value: $set.distanceMeters, format: .number)
                            .keyboardType(.decimalPad)
                            .multilineTextAlignment(.center)
                            .font(.system(size: 15, weight: .semibold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textPrimary)
                            .padding(.vertical, 8)
                            .background(SSRTheme.bgPrimary)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(SSRTheme.border))

                    case .time_only:
                        TextField("45", value: $set.durationSeconds, format: .number)
                            .keyboardType(.numberPad)
                            .multilineTextAlignment(.center)
                            .font(.system(size: 15, weight: .semibold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textPrimary)
                            .padding(.vertical, 8)
                            .background(SSRTheme.bgPrimary)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(SSRTheme.border))

                    case .weight_reps, .bodyweight_reps:
                        TextField("0", value: $set.weightLbs, format: .number)
                            .keyboardType(.decimalPad)
                            .multilineTextAlignment(.center)
                            .font(.system(size: 15, weight: .semibold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textPrimary)
                            .padding(.vertical, 8)
                            .background(SSRTheme.bgPrimary)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(SSRTheme.border))

                        TextField("0", value: $set.reps, format: .number)
                            .keyboardType(.numberPad)
                            .multilineTextAlignment(.center)
                            .font(.system(size: 15, weight: .semibold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textPrimary)
                            .padding(.vertical, 8)
                            .background(SSRTheme.bgPrimary)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(SSRTheme.border))
                    }

                    Button {
                        let remainingAfterThis = block.wrappedValue.sets.filter { $0.id != set.id && !$0.completed }.count
                        toggleComplete(
                            set: &set,
                            restSeconds: block.wrappedValue.restSeconds,
                            exercise: ex,
                            completesExercise: !set.completed && remainingAfterThis == 0
                        )
                    } label: {
                        Group {
                            if set.isPr {
                                Text("PR!")
                                    .font(.system(size: 11, weight: .black, design: .monospaced))
                            } else {
                                Image(systemName: set.completed ? "checkmark" : "circle")
                                    .font(.system(size: 15, weight: .bold))
                            }
                        }
                        .foregroundStyle(set.completed ? (set.isPr ? .white : SSRTheme.bgPrimary) : SSRTheme.textMuted)
                        .frame(width: 48, height: 36)
                        .background(
                            set.isPr
                                ? SSRTheme.crimson
                                : (set.completed ? SSRTheme.vitaRay : SSRTheme.bgPrimary)
                        )
                        .clipShape(RoundedRectangle(cornerRadius: 8))
                        .overlay(
                            RoundedRectangle(cornerRadius: 8)
                                .stroke(set.completed ? .clear : SSRTheme.borderBright)
                        )
                    }
                }
                .padding(.vertical, 2)
            }

            Button {
                let last = block.wrappedValue.sets.last
                let nextNum = block.wrappedValue.sets.count + 1
                block.wrappedValue.sets.append(
                    WorkoutSet(
                        id: "set-\(sessionId)-\(blockVal.exerciseId)-\(nextNum)-\(Int(Date().timeIntervalSince1970))",
                        sessionId: sessionId,
                        exerciseId: blockVal.exerciseId,
                        setNumber: nextNum,
                        weightLbs: last?.weightLbs ?? 0,
                        reps: last?.reps ?? 0,
                        rpe: nil,
                        isWarmup: false,
                        isPr: false,
                        completed: false,
                        completedAt: nil,
                        durationSeconds: last?.durationSeconds,
                        distanceMeters: last?.distanceMeters
                    )
                )
            } label: {
                Text("+ ADD SET")
                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                    .foregroundStyle(SSRTheme.textSecondary)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 8)
                    .background(SSRTheme.bgPrimary.opacity(0.6))
                    .clipShape(RoundedRectangle(cornerRadius: 8))
            }
        }
    }

    @ViewBuilder
    private func exerciseGroupList(blocksBinding: Binding<[ActiveExerciseBlock]>) -> some View {
        let groups = sessionGroups(for: blocksBinding.wrappedValue)
        ForEach(groups) { group in
            switch group {
            case .single(let blockIndex):
                exerciseBlockBody(block: blocksBinding[blockIndex])
                    .ssrCard()

            case .circuit(_, let kindLabel, let blockIndices):
                let isSuperset = kindLabel == "SUPERSET"
                let accent = isSuperset ? SSRTheme.vitaRayBright : SSRTheme.brassBright
                let accentDim = isSuperset ? SSRTheme.vitaRayDim : SSRTheme.brassDim

                VStack(alignment: .leading, spacing: 12) {
                    HStack(spacing: 6) {
                        Label(kindLabel, systemImage: "repeat")
                            .font(.system(size: 10, weight: .black, design: .monospaced))
                            .tracking(1.1)
                            .foregroundStyle(accent)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 3)
                            .background(accentDim)
                            .clipShape(RoundedRectangle(cornerRadius: 5))

                        Text("\(blockIndices.count) EXERCISES")
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textSecondary)
                        Spacer()
                    }

                    VStack(spacing: 12) {
                        ForEach(Array(blockIndices.enumerated()), id: \.element) { pos, blockIndex in
                            let letter = String(Character(UnicodeScalar(65 + (pos % 26))!))
                            exerciseBlockBody(
                                block: blocksBinding[blockIndex],
                                slotTag: letter,
                                slotAccent: accent,
                                slotAccentDim: accentDim,
                                isCircuitMember: true,
                                isLastInCircuit: pos == blockIndices.count - 1
                            )
                            .padding(12)
                            .background(SSRTheme.bgPrimary.opacity(0.55))
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                            .overlay(
                                RoundedRectangle(cornerRadius: 10)
                                    .stroke(SSRTheme.border, lineWidth: 1)
                            )
                        }
                    }
                    .padding(.leading, 8)
                    .overlay(alignment: .leading) {
                        Rectangle()
                            .fill(accent.opacity(0.65))
                            .frame(width: 2)
                            .clipShape(Capsule())
                    }
                }
                .ssrCard(highlight: accent.opacity(0.45))
            }
        }
    }

    private var activeSessionView: some View {
        VStack(spacing: 0) {
            // Live Vita-Ray Session Charge Bar
            VStack(spacing: 6) {
                HStack(spacing: 10) {
                    Label("WORKOUT PROGRESS", systemImage: "bolt.fill")
                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.vitaRayBright)
                    Spacer()
                    Button {
                        bodyweightDraft = sessionBodyweightLbs.map { RebirthRanks.formatWeightNumber($0) } ?? ""
                        showEditBodyweightAlert = true
                    } label: {
                        HStack(spacing: 4) {
                            Image(systemName: "scalemass")
                                .font(.system(size: 9, weight: .bold))
                                .foregroundStyle(SSRTheme.brassBright)
                            Text(
                                sessionBodyweightLbs.map { "BW \(RebirthRanks.formatWeightNumber($0)) lb" }
                                    ?? "SET BW"
                            )
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textPrimary)
                        }
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(SSRTheme.bgPrimary)
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(SSRTheme.border))
                    }
                    .buttonStyle(.plain)
                    Text("\(Int((completionFraction * 100).rounded()))%")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.textPrimary)
                }
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Capsule().fill(SSRTheme.bgPrimary)
                        Capsule()
                            .fill(
                                LinearGradient(
                                    colors: [Color(hex: 0x0284C7), SSRTheme.vitaRay, SSRTheme.vitaRayBright],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .frame(width: max(8, geo.size.width * completionFraction))
                            .animation(.spring(response: 0.35), value: completionFraction)
                    }
                }
                .frame(height: 8)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .background(SSRTheme.bgSecondary)
            .overlay(alignment: .bottom) { Divider().overlay(SSRTheme.border) }

            // Rest Timer Banner
            if restSecondsLeft > 0 {
                restTimerBanner
            }

            ScrollView {
                VStack(spacing: 14) {
                    exerciseGroupList(blocksBinding: $blocks)

                    // Tacked-on Training Blocks (distinct labeled sections at end of workout)
                    ForEach($tackOnBlocks) { $tackOn in
                        let cat = tackOn.category
                        let totalSets = tackOn.exercises.reduce(0) { $0 + $1.sets.count }
                        let doneSets = tackOn.exercises.reduce(0) { $0 + $1.sets.filter(\.completed).count }

                        VStack(alignment: .leading, spacing: 12) {
                            HStack(spacing: 8) {
                                Label(tackOn.bannerTag, systemImage: cat.iconName)
                                    .font(.system(size: 10, weight: .black, design: .monospaced))
                                    .tracking(1.0)
                                    .foregroundStyle(cat.accentColor)
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(cat.accentDim)
                                    .clipShape(RoundedRectangle(cornerRadius: 6))

                                Spacer()

                                Text("\(doneSets)/\(totalSets) SETS")
                                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                                    .foregroundStyle(doneSets == totalSets && totalSets > 0 ? SSRTheme.success : SSRTheme.textMuted)

                                Button {
                                    tackOnBlocks.removeAll { $0.id == tackOn.id }
                                } label: {
                                    Image(systemName: "xmark.circle.fill")
                                        .font(.system(size: 16))
                                        .foregroundStyle(SSRTheme.textMuted)
                                }
                                .buttonStyle(.plain)
                            }

                            Text(tackOn.name)
                                .font(.title3.weight(.bold))
                                .foregroundStyle(SSRTheme.textPrimary)

                            exerciseGroupList(blocksBinding: $tackOn.exercises)
                        }
                        .padding(14)
                        .background(SSRTheme.bgCard.opacity(0.65))
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 16, style: .continuous)
                                .stroke(cat.borderHighlight, lineWidth: 1.5)
                        )
                    }

                    // Bottom Action Buttons
                    VStack(spacing: 10) {
                        Button {
                            UIImpactFeedbackGenerator(style: .light).impactOccurred()
                            showTackOnPicker = true
                        } label: {
                            HStack(spacing: 10) {
                                Image(systemName: "plus.square.on.square")
                                    .font(.system(size: 15, weight: .bold))
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("TACK ON TRAINING BLOCK")
                                        .font(.system(size: 12, weight: .black, design: .monospaced))
                                        .tracking(0.8)
                                    Text(
                                        trainingPrescriptions.first.map {
                                            "Conditioning · Core · Emphasis (\($0.metricKey.label) priority)"
                                        } ?? "Conditioning · Direct Core · Lagging Emphasis"
                                    )
                                    .font(.system(size: 10, design: .monospaced))
                                    .foregroundStyle(SSRTheme.textSecondary)
                                }
                                Spacer()
                                Image(systemName: "chevron.right")
                                    .font(.system(size: 12, weight: .bold))
                            }
                            .foregroundStyle(SSRTheme.vitaRayBright)
                            .frame(maxWidth: .infinity)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 12)
                            .background(SSRTheme.vitaRayDim.opacity(0.7))
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                            .overlay(RoundedRectangle(cornerRadius: 12).stroke(SSRTheme.vitaRay.opacity(0.55)))
                        }

                        Button {
                            showAddExercise = true
                        } label: {
                            Label("ADD SINGLE EXERCISE", systemImage: "plus.circle.fill")
                                .font(.system(size: 12, weight: .bold, design: .monospaced))
                                .foregroundStyle(SSRTheme.brassBright)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 12)
                                .background(SSRTheme.brassDim)
                                .clipShape(RoundedRectangle(cornerRadius: 12))
                                .overlay(RoundedRectangle(cornerRadius: 12).stroke(SSRTheme.brass.opacity(0.5)))
                        }
                    }
                }
                .padding(16)
            }
        }
    }

    private var restTimerBanner: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(restIsBetweenExercises ? "EXERCISE COMPLETE · REST" : "REST TIMER")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(restIsBetweenExercises ? SSRTheme.brassBright : SSRTheme.vitaRayBright)
                Text(String(format: "%d:%02d", restSecondsLeft / 60, restSecondsLeft % 60))
                    .font(.system(size: 26, weight: .black, design: .monospaced))
                    .foregroundStyle(SSRTheme.textPrimary)
            }
            Spacer()
            HStack(spacing: 6) {
                timerPill("-15s") { restSecondsLeft = max(0, restSecondsLeft - 15) }
                timerPill("+15s") { restSecondsLeft += 15 }
                timerPill("SKIP", accent: SSRTheme.crimsonBright) { restSecondsLeft = 0 }
            }
        }
        .padding(12)
        .background(Color(hex: 0x0B1E28))
        .overlay(alignment: .bottom) { Divider().overlay(SSRTheme.vitaRay) }
    }

    private func timerPill(_ label: String, accent: Color = SSRTheme.vitaRayBright, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label)
                .font(.system(size: 11, weight: .bold, design: .monospaced))
                .foregroundStyle(accent)
                .padding(.horizontal, 10)
                .padding(.vertical, 7)
                .background(SSRTheme.bgPrimary.opacity(0.7))
                .clipShape(RoundedRectangle(cornerRadius: 7))
                .overlay(RoundedRectangle(cornerRadius: 7).stroke(accent.opacity(0.6)))
        }
    }

    @ViewBuilder
    private func fullscreenCutView(for cut: FullscreenCutPresentation) -> some View {
        switch cut.kind {
        case .missionStart(let url, let kicker, let title, let quote):
            FullscreenClipCutView(
                url: url,
                kicker: kicker,
                title: title,
                quote: quote,
                accentColor: SSRTheme.vitaRay,
                loop: false,
                initialMuted: false,
                autoAdvanceOnEnd: true,
                primaryButtonTitle: "START WORKOUT",
                onDismiss: { activeCut = nil }
            )

        case .stationComplete(let url, let exerciseName, let quote):
            FullscreenClipCutView(
                url: url,
                kicker: "EXERCISE COMPLETE",
                title: exerciseName,
                quote: quote,
                accentColor: SSRTheme.brassBright,
                loop: false,
                initialMuted: false,
                autoAdvanceOnEnd: true,
                primaryButtonTitle: "NEXT EXERCISE",
                onDismiss: { activeCut = nil }
            )

        case .prCelebration(let pr):
            let prAsset = store.asset(for: .pr_celebration)
            FullscreenClipCutView(
                url: prAsset?.url.flatMap(URL.init(string:)),
                kicker: "NEW PERSONAL RECORD",
                title: pr.exerciseName,
                quote: prAsset?.sceneQuote,
                accentColor: SSRTheme.crimson,
                loop: prAsset?.loop ?? true,
                initialMuted: prAsset?.muted ?? false,
                autoAdvanceOnEnd: false,
                primaryButtonTitle: "KEEP GOING",
                onDismiss: { activeCut = nil }
            ) {
                Text("\(pr.weightLabel) × \(pr.reps) reps  ·  e1RM \(pr.e1rm) lb")
                    .font(.system(size: 14, weight: .bold, design: .monospaced))
                    .foregroundStyle(SSRTheme.brassBright)
            }

        case .workoutDebrief(let debrief):
            let completeAsset = store.asset(for: .workout_complete)
            FullscreenClipCutView(
                url: completeAsset?.url.flatMap(URL.init(string:)),
                kicker: "WORKOUT COMPLETE",
                title: debrief.sessionName,
                quote: completeAsset?.sceneQuote,
                accentColor: SSRTheme.vitaRay,
                loop: completeAsset?.loop ?? false,
                initialMuted: completeAsset?.muted ?? false,
                autoAdvanceOnEnd: false,
                primaryButtonTitle: "DONE",
                onDismiss: { activeCut = nil }
            ) {
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 10) {
                        debriefStatBox(label: "SETS", value: "\(debrief.completedSets)")
                        debriefStatBox(label: "VOLUME", value: "\(debrief.totalVolumeLbs.formatted()) lb")
                        debriefStatBox(label: "PRs", value: "\(debrief.prCount)", highlight: debrief.prCount > 0)
                    }
                    Text("\(debrief.rankTitle.uppercased())  ·  \(debrief.score) PTS")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .tracking(1.1)
                        .foregroundStyle(SSRTheme.vitaRayBright)
                }
            }
        }
    }

    private func debriefStatBox(label: String, value: String, highlight: Bool = false) -> some View {
        VStack(spacing: 3) {
            Text(label)
                .font(.system(size: 9, weight: .bold, design: .monospaced))
                .tracking(1.2)
                .foregroundStyle(SSRTheme.textMuted)
            Text(value)
                .font(.system(size: 15, weight: .black, design: .monospaced))
                .foregroundStyle(highlight ? SSRTheme.vitaRayBright : SSRTheme.textPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 8)
        .background(SSRTheme.bgElevated)
        .clipShape(RoundedRectangle(cornerRadius: 8))
    }

    private var addExercisePickerSheet: some View {
        NavigationStack {
            List(store.data.exercises) { ex in
                Button {
                    blocks.append(
                        ActiveExerciseBlock(
                            exerciseId: ex.id,
                            targetReps: ex.defaultTemplateTarget,
                            restSeconds: 90,
                            sets: [
                                WorkoutSet(
                                    id: "set-\(sessionId)-\(ex.id)-1-\(Int(Date().timeIntervalSince1970))",
                                    sessionId: sessionId,
                                    exerciseId: ex.id,
                                    setNumber: 1,
                                    weightLbs: 0,
                                    reps: 0,
                                    rpe: nil,
                                    isWarmup: false,
                                    isPr: false,
                                    completed: false,
                                    completedAt: nil
                                )
                            ]
                        )
                    )
                    showAddExercise = false
                } label: {
                    VStack(alignment: .leading) {
                        Text(ex.name).foregroundStyle(SSRTheme.textPrimary)
                        Text("\(ex.muscleLabel) · \(ex.equipmentLabel)")
                            .font(.caption)
                            .foregroundStyle(SSRTheme.textMuted)
                    }
                }
                .listRowBackground(SSRTheme.bgCard)
            }
            .scrollContentBackground(.hidden)
            .background(SSRTheme.bgPrimary)
            .navigationTitle("Add Exercise")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { showAddExercise = false }
                }
            }
        }
    }

    // MARK: - Actions

    private func presentCut(_ cut: FullscreenCutPresentation, deferred: Bool = false) {
        if deferred {
            DispatchQueue.main.async {
                activeCut = cut
            }
        } else {
            activeCut = cut
        }
    }

    private func resolveMissionStartCut(for tpl: WorkoutTemplate) -> FullscreenCutPresentation? {
        // Prefer a signature clip from one of the template's exercises (e.g. Back & Arms -> helicopter curl),
        // falling back to the global workout_start slot.
        let map = exerciseMap
        if let featured = tpl.exercises.compactMap({ map[$0.exerciseId] }).first(where: { !($0.videoUrl ?? "").isEmpty }),
           let urlStr = featured.videoUrl,
           let url = URL(string: urlStr) {
            return FullscreenCutPresentation(
                kind: .missionStart(
                    url: url,
                    kicker: tpl.codename.isEmpty ? "STARTING WORKOUT" : tpl.codename,
                    title: tpl.name,
                    quote: featured.movieRefQuote ?? store.asset(for: .workout_start)?.sceneQuote
                )
            )
        }
        if let startAsset = store.asset(for: .workout_start),
           let urlStr = startAsset.url,
           !urlStr.isEmpty,
           let url = URL(string: urlStr) {
            return FullscreenCutPresentation(
                kind: .missionStart(
                    url: url,
                    kicker: tpl.codename.isEmpty ? "STARTING WORKOUT" : tpl.codename,
                    title: tpl.name,
                    quote: startAsset.sceneQuote
                )
            )
        }
        return nil
    }

    private func startFromTemplate(_ tpl: WorkoutTemplate, deferCutPresentation: Bool = false) {
        let id = "sess-\(Int(Date().timeIntervalSince1970))"
        let now = nowISO()
        sessionId = id
        templateId = tpl.id
        sessionName = tpl.name
        startedAt = now
        sessionBodyweightLbs = RebirthRanks.resolveBodyweightAtDate(
            now,
            biometricReadings: store.data.biometricReadings,
            bodyMetrics: store.data.bodyMetrics
        )
        let orderedExercises = tpl.exercises.sorted { $0.orderIndex < $1.orderIndex }
        tackOnBlocks = []
        blocks = orderedExercises.map { te in
            ActiveExerciseBlock(
                exerciseId: te.exerciseId,
                targetReps: te.targetReps,
                restSeconds: te.restSeconds,
                circuitGroup: te.circuitGroup,
                sets: (1...max(1, te.targetSets)).map { num in
                    WorkoutSet(
                        id: "set-\(id)-\(te.exerciseId)-\(num)",
                        sessionId: id,
                        exerciseId: te.exerciseId,
                        setNumber: num,
                        weightLbs: 0,
                        reps: 0,
                        rpe: nil,
                        isWarmup: false,
                        isPr: false,
                        completed: false,
                        completedAt: nil
                    )
                }
            )
        }

        if let cut = resolveMissionStartCut(for: tpl) {
            presentCut(cut, deferred: deferCutPresentation)
        }
    }

    private func startFreestyle() {
        let id = "sess-\(Int(Date().timeIntervalSince1970))"
        let now = nowISO()
        sessionId = id
        templateId = nil
        sessionName = "Freestyle Workout"
        startedAt = now
        sessionBodyweightLbs = RebirthRanks.resolveBodyweightAtDate(
            now,
            biometricReadings: store.data.biometricReadings,
            bodyMetrics: store.data.bodyMetrics
        )
        blocks = []
        tackOnBlocks = []

        if let startAsset = store.asset(for: .workout_start),
           let urlStr = startAsset.url,
           !urlStr.isEmpty,
           let url = URL(string: urlStr) {
            presentCut(
                FullscreenCutPresentation(
                    kind: .missionStart(
                        url: url,
                        kicker: "FREESTYLE",
                        title: "Freestyle Workout",
                        quote: startAsset.sceneQuote
                    )
                )
            )
        }
    }

    private func toggleComplete(
        set: inout WorkoutSet,
        restSeconds: Int,
        exercise: Exercise?,
        completesExercise: Bool
    ) {
        let exerciseName = exercise?.name ?? "Exercise"
        let isBw = RebirthRanks.isBodyweightExercise(exercise)
        let nowDone = !set.completed
        set.completed = nowDone
        if nowDone {
            set.completedAt = nowISO()
            let hitPR = RebirthRanks.isNewPR(
                candidate: set,
                historicalSessions: store.data.sessions,
                exercise: exercise,
                sessionBodyweightLbs: sessionBodyweightLbs,
                biometricReadings: store.data.biometricReadings,
                bodyMetrics: store.data.bodyMetrics
            )
            set.isPr = hitPR
            if restSeconds > 0 {
                restIsBetweenExercises = completesExercise
                restTimerTotal = restSeconds
                restSecondsLeft = restSeconds
            }

            if hitPR {
                let effWeight = RebirthRanks.effectiveWeightLbs(
                    weightLbs: set.weightLbs,
                    exercise: exercise,
                    sessionBodyweightLbs: sessionBodyweightLbs
                )
                UINotificationFeedbackGenerator().notificationOccurred(.success)
                presentCut(
                    FullscreenCutPresentation(
                        kind: .prCelebration(
                            PRCelebrationPayload(
                                exerciseName: exerciseName,
                                weightLabel: RebirthRanks.formatWeightLabel(
                                    weightLbs: set.weightLbs,
                                    isBodyweight: isBw,
                                    bodyweightLbs: sessionBodyweightLbs
                                ),
                                reps: set.reps,
                                e1rm: RebirthRanks.estimated1RM(weightLbs: effWeight, reps: set.reps)
                            )
                        )
                    )
                )
            } else {
                UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                if completesExercise,
                   let exAsset = store.asset(for: .exercise_complete),
                   let urlStr = exAsset.url,
                   !urlStr.isEmpty,
                   let url = URL(string: urlStr) {
                    presentCut(
                        FullscreenCutPresentation(
                            kind: .stationComplete(
                                url: url,
                                exerciseName: exerciseName,
                                quote: exAsset.sceneQuote
                            )
                        )
                    )
                }
            }
        } else {
            set.isPr = false
            set.completedAt = nil
        }
    }

    private func tackOnTrainingBlock(_ block: TrainingBlock) {
        let ts = Int(Date().timeIntervalSince1970)
        let ordered = block.exercises.sorted { $0.orderIndex < $1.orderIndex }
        let activeExercises = ordered.map { te in
            ActiveExerciseBlock(
                exerciseId: te.exerciseId,
                targetReps: te.targetReps,
                restSeconds: te.restSeconds,
                circuitGroup: te.circuitGroup,
                sets: (1...max(1, te.targetSets)).map { num in
                    WorkoutSet(
                        id: "set-\(sessionId)-blk-\(ts)-\(te.exerciseId)-\(num)",
                        sessionId: sessionId,
                        exerciseId: te.exerciseId,
                        setNumber: num,
                        weightLbs: 0,
                        reps: 0,
                        rpe: nil,
                        isWarmup: false,
                        isPr: false,
                        completed: false,
                        completedAt: nil
                    )
                }
            )
        }
        tackOnBlocks.append(
            ActiveTackOnBlock(
                sourceBlockId: block.id,
                name: block.name,
                category: block.category,
                focusLabel: block.focusLabel,
                exercises: activeExercises
            )
        )
    }

    private func finishWorkout() async {
        guard let name = sessionName else { return }
        let mainCompletedSets = blocks.flatMap(\.sets).filter(\.completed)
        let tackOnCompletedSets = tackOnBlocks.flatMap(\.exercises).flatMap(\.sets).filter(\.completed)
        let completedSets = mainCompletedSets + tackOnCompletedSets
        guard !completedSets.isEmpty else { return }

        let completedTackOnLabels = tackOnBlocks.compactMap { blk -> String? in
            let hasDone = blk.exercises.flatMap(\.sets).contains(where: \.completed)
            return hasDone ? "\(blk.name) (\(blk.bannerTag))" : nil
        }
        let sessionNotes: String? = completedTackOnLabels.isEmpty
            ? nil
            : "Tack-on blocks: \(completedTackOnLabels.joined(separator: ", "))"

        let session = WorkoutSession(
            id: sessionId,
            templateId: templateId,
            name: name,
            startedAt: startedAt,
            endedAt: nowISO(),
            bodyweightLbs: sessionBodyweightLbs,
            notes: sessionNotes,
            sets: completedSets
        )
        await store.saveSession(session)
        let totalVolume = RebirthRanks.sessionVolumeLbs(
            session,
            exercises: store.data.exercises,
            biometricReadings: store.data.biometricReadings,
            bodyMetrics: store.data.bodyMetrics
        )
        let prCount = completedSets.filter(\.isPr).count
        let rankInfo = RebirthRanks.progress(for: store.data.sessions)

        UINotificationFeedbackGenerator().notificationOccurred(.success)
        sessionName = nil
        sessionBodyweightLbs = nil
        blocks = []
        tackOnBlocks = []
        restSecondsLeft = 0
        presentCut(
            FullscreenCutPresentation(
                kind: .workoutDebrief(
                    WorkoutDebriefPayload(
                        sessionName: name,
                        completedSets: completedSets.count,
                        totalVolumeLbs: totalVolume,
                        prCount: prCount,
                        rankTitle: rankInfo.currentRank.title,
                        score: rankInfo.score
                    )
                )
            )
        )
    }
}

struct ExerciseBriefingSheet: View {
    @EnvironmentObject var store: SSRStore
    let exercise: Exercise
    @Environment(\.dismiss) var dismiss
    @State private var showFullscreenClip = false
    @State private var showEditSheet = false

    private var liveExercise: Exercise {
        store.data.exercises.first { $0.id == exercise.id } ?? exercise
    }

    private var videoURL: URL? {
        guard let str = liveExercise.videoUrl, !str.isEmpty else { return nil }
        return URL(string: str)
    }

    var body: some View {
        let ex = liveExercise
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if let thumb = ex.thumbnailUrl, !thumb.isEmpty {
                        SSRReelView(
                            urlString: thumb,
                            isVideoOverride: false,
                            quote: ex.movieRefQuote,
                            label: ex.name,
                            height: 200
                        )
                    }

                    if videoURL != nil {
                        Button {
                            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                            showFullscreenClip = true
                        } label: {
                            HStack(spacing: 10) {
                                Image(systemName: "play.fill")
                                    .font(.system(size: 14, weight: .bold))
                                Text("PLAY FULLSCREEN CLIP")
                                    .font(.system(size: 13, weight: .black, design: .monospaced))
                                    .tracking(1.3)
                            }
                            .foregroundStyle(SSRTheme.bgPrimary)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(SSRTheme.vitaRay)
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }
                    }

                    if let quote = ex.movieRefQuote, !quote.isEmpty, (ex.thumbnailUrl ?? "").isEmpty {
                        Text(quote)
                            .font(.system(size: 12, weight: .medium, design: .monospaced))
                            .foregroundStyle(SSRTheme.manila)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .ssrCard()
                    }

                    HStack(spacing: 8) {
                        Text(ex.muscleLabel.uppercased())
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.vitaRayBright)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(SSRTheme.vitaRayDim)
                            .clipShape(RoundedRectangle(cornerRadius: 5))

                        Text(ex.equipmentLabel.uppercased())
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.brassBright)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(SSRTheme.brassDim)
                            .clipShape(RoundedRectangle(cornerRadius: 5))
                    }

                    VStack(alignment: .leading, spacing: 6) {
                        Text("COACHING CUES")
                            .font(.system(size: 11, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.brass)
                        Text(ex.cues.isEmpty ? "Tap Edit to add coaching cues." : ex.cues)
                            .font(.body)
                            .foregroundStyle(SSRTheme.textPrimary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .ssrCard()
                }
                .padding(16)
            }
            .background(SSRTheme.bgPrimary.ignoresSafeArea())
            .navigationTitle(ex.name)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("Edit") {
                        showEditSheet = true
                    }
                    .foregroundStyle(SSRTheme.vitaRayBright)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
            .sheet(isPresented: $showEditSheet) {
                ExerciseEditorSheet(existing: ex) {
                    dismiss()
                }
            }
            .fullScreenCover(isPresented: $showFullscreenClip) {
                FullscreenClipCutView(
                    url: videoURL,
                    kicker: ex.muscleLabel.uppercased(),
                    title: ex.name,
                    quote: ex.movieRefQuote,
                    accentColor: SSRTheme.vitaRay,
                    loop: false,
                    initialMuted: false,
                    autoAdvanceOnEnd: true,
                    primaryButtonTitle: "DONE",
                    onDismiss: { showFullscreenClip = false }
                )
            }
        }
    }
}
