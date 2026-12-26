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

struct TrainView: View {
    @EnvironmentObject var store: SSRStore
    @Binding var pendingTemplate: WorkoutTemplate?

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

    // Sheets & Alerts
    @State private var inspectExercise: Exercise? = nil
    @State private var showAddExercise = false
    @State private var prPayload: PRCelebrationPayload? = nil
    @State private var debriefPayload: WorkoutDebriefPayload? = nil

    private var exerciseMap: [String: Exercise] {
        Dictionary(uniqueKeysWithValues: store.data.exercises.map { ($0.id, $0) })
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
                    launcherView
                } else {
                    activeSessionView
                }

                // Full-screen Vita-Ray PR Celebration Overlay
                if let pr = prPayload {
                    prCelebrationOverlay(pr)
                        .transition(.opacity.combined(with: .scale(scale: 0.96)))
                        .zIndex(50)
                }

                // Full-screen Post-Workout Mission Debrief Overlay
                if let debrief = debriefPayload {
                    workoutDebriefOverlay(debrief)
                        .transition(.opacity.combined(with: .scale(scale: 0.96)))
                        .zIndex(55)
                }
            }
            .navigationTitle(sessionName ?? "Field Operations")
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
                    startFromTemplate(tpl)
                    pendingTemplate = nil
                }
            }
            .onAppear {
                if let tpl = pendingTemplate {
                    startFromTemplate(tpl)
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
        }
    }

    // MARK: - Launcher

    private var launcherView: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if let startAsset = store.asset(for: .workout_start), startAsset.url != nil {
                    SSRReelView(asset: startAsset, height: 180)
                }

                Button {
                    UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                    startFreestyle()
                } label: {
                    HStack {
                        Image(systemName: "bolt.fill")
                        Text("START FREESTYLE SESSION")
                            .font(.system(size: 14, weight: .black, design: .monospaced))
                            .tracking(1.2)
                    }
                    .foregroundStyle(SSRTheme.bgPrimary)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 15)
                    .background(SSRTheme.vitaRay)
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                }

                Text("OR DEPLOY A BLUEPRINT")
                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                    .tracking(1.4)
                    .foregroundStyle(SSRTheme.brass)
                    .padding(.top, 8)

                ForEach(store.data.templates) { tpl in
                    Button {
                        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                        startFromTemplate(tpl)
                    } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 3) {
                                Text(tpl.codename)
                                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.brass)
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
                        .ssrCard()
                    }
                    .buttonStyle(.plain)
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
                    Label("CHAMBER CHARGE", systemImage: "bolt.fill")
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
                        Label("ADD EXERCISE FROM ARMORY", systemImage: "plus.circle.fill")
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
        let activeRestAsset: MediaAsset? = {
            if restIsBetweenExercises, let exAsset = store.asset(for: .exercise_complete), exAsset.url != nil {
                return exAsset
            }
            return store.asset(for: .rest_timer_bg)
        }()

        return VStack(spacing: 8) {
            if let restAsset = activeRestAsset, restAsset.url != nil {
                SSRReelView(asset: restAsset, height: 96)
                    .id(restAsset.url ?? restAsset.slotKey)
            }
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(restIsBetweenExercises ? "STATION COMPLETE // DIALING UP NEXT" : "VITA-RAY RECOVERY")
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

    private func prCelebrationOverlay(_ pr: PRCelebrationPayload) -> some View {
        ZStack {
            Color.black.opacity(0.86).ignoresSafeArea()
            VStack(spacing: 14) {
                Text("⚡ VITA-RAY SURGE // NEW PR ⚡")
                    .font(.system(size: 12, weight: .black, design: .monospaced))
                    .tracking(1.5)
                    .foregroundStyle(SSRTheme.vitaRayBright)
                Text(pr.exerciseName.uppercased())
                    .font(.system(size: 24, weight: .black))
                    .foregroundStyle(SSRTheme.textPrimary)
                    .multilineTextAlignment(.center)
                Text("\(Int(pr.weightLbs)) lb × \(pr.reps) reps  ·  e1RM \(pr.e1rm) lb")
                    .font(.system(size: 14, weight: .bold, design: .monospaced))
                    .foregroundStyle(SSRTheme.brassBright)

                SSRReelView(asset: store.asset(for: .pr_celebration), height: 220)

                Button {
                    withAnimation { prPayload = nil }
                } label: {
                    Text("I CAN DO THIS ALL DAY")
                        .font(.system(size: 14, weight: .black, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(SSRTheme.crimson)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                }
            }
            .padding(20)
            .ssrCard(highlight: SSRTheme.vitaRay)
            .padding(18)
        }
    }

    private func workoutDebriefOverlay(_ debrief: WorkoutDebriefPayload) -> some View {
        ZStack {
            Color.black.opacity(0.88).ignoresSafeArea()
            VStack(spacing: 14) {
                Text("MISSION ACCOMPLISHED // DEBRIEF")
                    .font(.system(size: 11, weight: .black, design: .monospaced))
                    .tracking(1.6)
                    .foregroundStyle(SSRTheme.brassBright)

                Text(debrief.sessionName.uppercased())
                    .font(.system(size: 22, weight: .black))
                    .foregroundStyle(SSRTheme.textPrimary)
                    .multilineTextAlignment(.center)

                HStack(spacing: 10) {
                    debriefStatBox(label: "SETS", value: "\(debrief.completedSets)")
                    debriefStatBox(label: "VOLUME", value: "\(debrief.totalVolumeLbs.formatted()) lb")
                    debriefStatBox(label: "PRs", value: "\(debrief.prCount)", highlight: debrief.prCount > 0)
                }

                SSRReelView(asset: store.asset(for: .workout_complete), height: 220)

                Text("\(debrief.rankTitle.uppercased())  ·  \(debrief.score) VITA-RAY PTS")
                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                    .tracking(1.1)
                    .foregroundStyle(SSRTheme.vitaRayBright)

                Button {
                    withAnimation { debriefPayload = nil }
                } label: {
                    Text("TALLER.")
                        .font(.system(size: 14, weight: .black, design: .monospaced))
                        .tracking(1.8)
                        .foregroundStyle(SSRTheme.bgPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(SSRTheme.vitaRay)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                }
            }
            .padding(20)
            .ssrCard(highlight: SSRTheme.brass)
            .padding(18)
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

    private func startFromTemplate(_ tpl: WorkoutTemplate) {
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
    }

    private func startFreestyle() {
        let id = "sess-\(Int(Date().timeIntervalSince1970))"
        sessionId = id
        templateId = nil
        sessionName = "Camp Lehigh Freestyle"
        startedAt = nowISO()
        blocks = []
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
                withAnimation(.spring(response: 0.35)) {
                    prPayload = PRCelebrationPayload(
                        exerciseName: exerciseName,
                        weightLbs: set.weightLbs,
                        reps: set.reps,
                        e1rm: RebirthRanks.estimated1RM(weightLbs: set.weightLbs, reps: set.reps)
                    )
                }
            } else {
                UIImpactFeedbackGenerator(style: .medium).impactOccurred()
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
        withAnimation(.spring(response: 0.35)) {
            debriefPayload = WorkoutDebriefPayload(
                sessionName: name,
                completedSets: completedSets.count,
                totalVolumeLbs: totalVolume,
                prCount: prCount,
                rankTitle: rankInfo.currentRank.title,
                score: rankInfo.score
            )
        }
    }
}

struct ExerciseBriefingSheet: View {
    let exercise: Exercise
    @Environment(\.dismiss) var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    SSRReelView(
                        urlString: exercise.videoUrl ?? exercise.thumbnailUrl,
                        isVideoOverride: exercise.videoUrl != nil,
                        quote: exercise.movieRefQuote,
                        label: exercise.name,
                        height: 220
                    )

                    HStack(spacing: 8) {
                        Text(exercise.muscleLabel.uppercased())
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.vitaRayBright)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(SSRTheme.vitaRayDim)
                            .clipShape(RoundedRectangle(cornerRadius: 5))

                        Text(exercise.equipmentLabel.uppercased())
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
                        Text(exercise.cues.isEmpty ? "Add coaching cues in the Desktop Armory." : exercise.cues)
                            .font(.body)
                            .foregroundStyle(SSRTheme.textPrimary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .ssrCard()
                }
                .padding(16)
            }
            .background(SSRTheme.bgPrimary.ignoresSafeArea())
            .navigationTitle(exercise.name)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
}
