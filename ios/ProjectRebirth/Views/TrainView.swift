import SwiftUI

struct ActiveExerciseBlock: Identifiable {
    let id = UUID()
    let exerciseId: String
    let targetReps: String
    let restSeconds: Int
    var sets: [WorkoutSet]
}

struct PRCelebrationPayload: Identifiable {
    let id = UUID()
    let exerciseName: String
    let weightLbs: Double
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
    @State private var blocks: [ActiveExerciseBlock] = []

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
        let total = blocks.reduce(0) { $0 + $1.sets.count }
        guard total > 0 else { return 0 }
        let done = blocks.reduce(0) { $0 + $1.sets.filter(\.completed).count }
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
                            blocks = []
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
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Done") {
                        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
                    }
                    .fontWeight(.semibold)
                }
            }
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

    private var activeSessionView: some View {
        VStack(spacing: 0) {
            // Live Vita-Ray Session Charge Bar
            VStack(spacing: 6) {
                HStack {
                    Label("WORKOUT PROGRESS", systemImage: "bolt.fill")
                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.vitaRayBright)
                    Spacer()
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
                    ForEach($blocks) { $block in
                        let ex = exerciseMap[block.exerciseId]
                        VStack(alignment: .leading, spacing: 10) {
                            HStack(alignment: .top) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(ex?.name ?? block.exerciseId)
                                        .font(.headline)
                                        .foregroundStyle(SSRTheme.textPrimary)
                                    Text("Target \(block.targetReps) reps · Rest \(block.restSeconds)s")
                                        .font(.system(size: 11, design: .monospaced))
                                        .foregroundStyle(SSRTheme.textMuted)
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
                            HStack(spacing: 8) {
                                Text("SET").frame(width: 28)
                                Text("LBS").frame(maxWidth: .infinity)
                                Text("REPS").frame(maxWidth: .infinity)
                                Text("LOG").frame(width: 48)
                            }
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textMuted)

                            ForEach($block.sets) { $set in
                                HStack(spacing: 8) {
                                    Text("\(set.setNumber)")
                                        .font(.system(size: 13, weight: .bold, design: .monospaced))
                                        .foregroundStyle(SSRTheme.brassBright)
                                        .frame(width: 28)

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

                                    Button {
                                        let remainingAfterThis = block.sets.filter { $0.id != set.id && !$0.completed }.count
                                        toggleComplete(
                                            set: &set,
                                            restSeconds: block.restSeconds,
                                            exerciseName: ex?.name ?? "Exercise",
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
                                let last = block.sets.last
                                let nextNum = block.sets.count + 1
                                block.sets.append(
                                    WorkoutSet(
                                        id: "set-\(sessionId)-\(block.exerciseId)-\(nextNum)-\(Int(Date().timeIntervalSince1970))",
                                        sessionId: sessionId,
                                        exerciseId: block.exerciseId,
                                        setNumber: nextNum,
                                        weightLbs: last?.weightLbs ?? 0,
                                        reps: last?.reps ?? 0,
                                        rpe: nil,
                                        isWarmup: false,
                                        isPr: false,
                                        completed: false,
                                        completedAt: nil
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
                        .ssrCard()
                    }

                    Button {
                        showAddExercise = true
                    } label: {
                        Label("ADD EXERCISE", systemImage: "plus.circle.fill")
                            .font(.system(size: 12, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.brassBright)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 13)
                            .background(SSRTheme.brassDim)
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                            .overlay(RoundedRectangle(cornerRadius: 12).stroke(SSRTheme.brass.opacity(0.5)))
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
                Text("\(Int(pr.weightLbs)) lb × \(pr.reps) reps  ·  e1RM \(pr.e1rm) lb")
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
                            targetReps: "8-12",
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
        sessionId = id
        templateId = tpl.id
        sessionName = tpl.name
        startedAt = nowISO()
        blocks = tpl.exercises.map { te in
            ActiveExerciseBlock(
                exerciseId: te.exerciseId,
                targetReps: te.targetReps,
                restSeconds: te.restSeconds,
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
        sessionId = id
        templateId = nil
        sessionName = "Freestyle Workout"
        startedAt = nowISO()
        blocks = []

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
        exerciseName: String,
        completesExercise: Bool
    ) {
        let nowDone = !set.completed
        set.completed = nowDone
        if nowDone {
            set.completedAt = nowISO()
            let hitPR = RebirthRanks.isNewPR(candidate: set, historicalSessions: store.data.sessions)
            set.isPr = hitPR
            restIsBetweenExercises = completesExercise
            restTimerTotal = restSeconds
            restSecondsLeft = restSeconds

            if hitPR {
                UINotificationFeedbackGenerator().notificationOccurred(.success)
                presentCut(
                    FullscreenCutPresentation(
                        kind: .prCelebration(
                            PRCelebrationPayload(
                                exerciseName: exerciseName,
                                weightLbs: set.weightLbs,
                                reps: set.reps,
                                e1rm: RebirthRanks.estimated1RM(weightLbs: set.weightLbs, reps: set.reps)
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

    private func finishWorkout() async {
        guard let name = sessionName else { return }
        let completedSets = blocks.flatMap(\.sets).filter(\.completed)
        guard !completedSets.isEmpty else { return }
        let session = WorkoutSession(
            id: sessionId,
            templateId: templateId,
            name: name,
            startedAt: startedAt,
            endedAt: nowISO(),
            notes: nil,
            sets: completedSets
        )
        await store.saveSession(session)
        let totalVolume = Int(completedSets.reduce(0.0) { $0 + $1.weightLbs * Double($1.reps) })
        let prCount = completedSets.filter(\.isPr).count
        let rankInfo = RebirthRanks.progress(for: store.data.sessions)

        UINotificationFeedbackGenerator().notificationOccurred(.success)
        sessionName = nil
        blocks = []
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
