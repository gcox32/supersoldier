import SwiftUI

struct WorkoutCalendarView: View {
    @EnvironmentObject var store: SSRStore
    var onStartTemplate: (WorkoutTemplate) -> Void

    @State private var displayedMonth: Date = Calendar.current.startOfMonth(for: Date())
    @State private var selectedDate: Date = Calendar.current.startOfDay(for: Date())
    @State private var showPlanSheet = false

    private let calendar = Calendar.current
    private let columns = Array(repeating: GridItem(.flexible(), spacing: 4), count: 7)
    private let weekdayLabels = ["S", "M", "T", "W", "T", "F", "S"]

    private var sessionsByDay: [String: [WorkoutSession]] {
        Dictionary(grouping: store.data.sessions) { dayKey(for: $0.parsedStartDate) }
    }

    private var plannedByDay: [String: [ScheduledWorkout]] {
        Dictionary(grouping: store.data.scheduledWorkouts) { $0.scheduledDate }
    }

    private var kcalByDay: [String: Double] {
        var map: [String: Double] = [:]
        for entry in store.data.foodLog {
            map[entry.loggedDate, default: 0] += entry.kcal
        }
        return map
    }

    private var selectedDayFuel: (totals: DailyMacroTotals, targetKcal: Int) {
        let totals = NutritionEngine.sumMacros(store.data.foodLog, dateKey: selectedKey)
        let bio = BiometricsEngine.computeSummary(
            readings: store.data.biometricReadings,
            targets: store.data.biometricTargets,
            sessions: store.data.sessions,
            exercises: store.data.exercises
        )
        let live = NutritionEngine.calculateTargets(
            profile: store.data.nutritionProfile,
            biometricSummary: bio,
            sex: store.data.biometricTargets.sex,
            isTrainingDay: NutritionEngine.isTrainingDay(
                dateKey: selectedKey,
                scheduled: store.data.scheduledWorkouts,
                sessions: store.data.sessions
            )
        )
        let resolved = NutritionEngine.resolveTargets(
            for: selectedKey,
            snapshots: store.data.dailyNutritionTargets,
            liveTargets: live
        ).targets
        return (totals, resolved.targetKcal)
    }

    private var selectedKey: String {
        dayKey(for: selectedDate)
    }

    private var selectedSessions: [WorkoutSession] {
        sessionsByDay[selectedKey] ?? []
    }

    private var selectedPlanned: [ScheduledWorkout] {
        plannedByDay[selectedKey] ?? []
    }

    private var isViewingCurrentMonth: Bool {
        calendar.isDate(displayedMonth, equalTo: Date(), toGranularity: .month)
    }

    private var monthTitle: String {
        let f = DateFormatter()
        f.dateFormat = "MMMM yyyy"
        return f.string(from: displayedMonth).uppercased()
    }

    private var selectedDateHeader: String {
        let f = DateFormatter()
        f.dateFormat = "EEE, MMM d"
        return f.string(from: selectedDate).uppercased()
    }

    private var monthCells: [Date?] {
        guard let range = calendar.range(of: .day, in: .month, for: displayedMonth),
              let firstOfMonth = calendar.date(from: calendar.dateComponents([.year, .month], from: displayedMonth))
        else { return [] }

        let firstWeekday = calendar.component(.weekday, from: firstOfMonth) // 1 = Sun ... 7 = Sat
        let leadingBlanks = firstWeekday - 1
        var cells: [Date?] = Array(repeating: nil, count: leadingBlanks)

        for day in range {
            if let date = calendar.date(byAdding: .day, value: day - 1, to: firstOfMonth) {
                cells.append(date)
            }
        }
        return cells
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            // Month navigation header
            HStack(spacing: 8) {
                Button {
                    shiftMonth(by: -1)
                } label: {
                    Image(systemName: "chevron.left")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(SSRTheme.textSecondary)
                        .frame(width: 30, height: 30)
                        .background(SSRTheme.bgPrimary.opacity(0.7))
                        .clipShape(Circle())
                }

                Text(monthTitle)
                    .font(.system(size: 13, weight: .black, design: .monospaced))
                    .tracking(1.2)
                    .foregroundStyle(SSRTheme.textPrimary)

                Button {
                    shiftMonth(by: 1)
                } label: {
                    Image(systemName: "chevron.right")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(SSRTheme.textSecondary)
                        .frame(width: 30, height: 30)
                        .background(SSRTheme.bgPrimary.opacity(0.7))
                        .clipShape(Circle())
                }

                Spacer()

                if !isViewingCurrentMonth {
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) {
                            let today = Date()
                            displayedMonth = calendar.startOfMonth(for: today)
                            selectedDate = calendar.startOfDay(for: today)
                        }
                    } label: {
                        Text("TODAY")
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.vitaRayBright)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(SSRTheme.vitaRayDim)
                            .clipShape(Capsule())
                    }
                } else {
                    HStack(spacing: 8) {
                        legendDot(color: SSRTheme.success, label: "Done")
                        legendDot(color: SSRTheme.brassBright, label: "Plan")
                        legendDot(color: SSRTheme.vitaRayBright, label: "Fuel")
                    }
                }
            }

            // Weekday labels
            LazyVGrid(columns: columns, spacing: 4) {
                ForEach(Array(weekdayLabels.enumerated()), id: \.offset) { _, label in
                    Text(label)
                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.textMuted)
                        .frame(maxWidth: .infinity)
                }
            }

            // Day grid
            LazyVGrid(columns: columns, spacing: 6) {
                ForEach(Array(monthCells.enumerated()), id: \.offset) { _, date in
                    if let date {
                        dayCell(for: date)
                    } else {
                        Color.clear.frame(height: 38)
                    }
                }
            }

            Divider().overlay(SSRTheme.border)

            // Selected Day Agenda
            HStack {
                HStack(spacing: 6) {
                    Text(selectedDateHeader)
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .tracking(1.1)
                        .foregroundStyle(SSRTheme.brassBright)

                    if calendar.isDateInToday(selectedDate) {
                        Text("TODAY")
                            .font(.system(size: 9, weight: .black, design: .monospaced))
                            .foregroundStyle(SSRTheme.bgPrimary)
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                            .background(SSRTheme.vitaRay)
                            .clipShape(Capsule())
                    }
                }

                Spacer()

                Button {
                    UIImpactFeedbackGenerator(style: .light).impactOccurred()
                    showPlanSheet = true
                } label: {
                    Label("Plan", systemImage: "plus")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.vitaRayBright)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(SSRTheme.vitaRayDim)
                        .clipShape(Capsule())
                }
            }

            let fuel = selectedDayFuel
            if fuel.totals.entryCount > 0 {
                HStack {
                    Label("\(fuel.totals.kcal) / \(fuel.targetKcal) kcal", systemImage: "fork.knife")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.vitaRayBright)
                    Spacer()
                    Text("P\(Int(fuel.totals.proteinG)) · C\(Int(fuel.totals.carbsG)) · F\(Int(fuel.totals.fatG))")
                        .font(.system(size: 10, design: .monospaced))
                        .foregroundStyle(SSRTheme.textSecondary)
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 7)
                .background(SSRTheme.vitaRayDim.opacity(0.35))
                .clipShape(RoundedRectangle(cornerRadius: 8))
            }

            if selectedSessions.isEmpty && selectedPlanned.isEmpty {
                Text("No workouts logged or planned for this day.")
                    .font(.system(size: 12, design: .monospaced))
                    .foregroundStyle(SSRTheme.textMuted)
                    .padding(.vertical, 4)
            } else {
                VStack(spacing: 8) {
                    ForEach(selectedSessions) { session in
                        completedSessionRow(session)
                    }
                    ForEach(selectedPlanned) { item in
                        plannedWorkoutRow(item)
                    }
                }
            }
        }
        .ssrCard()
        .sheet(isPresented: $showPlanSheet) {
            PlanWorkoutSheet(date: selectedDate)
        }
    }

    private func dayCell(for date: Date) -> some View {
        let key = dayKey(for: date)
        let hasCompleted = !(sessionsByDay[key]?.isEmpty ?? true)
        let hasPlanned = !(plannedByDay[key]?.isEmpty ?? true)
        let hasFuel = (kcalByDay[key] ?? 0) > 0
        let isSelected = calendar.isDate(date, inSameDayAs: selectedDate)
        let isToday = calendar.isDateInToday(date)

        return Button {
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
            selectedDate = calendar.startOfDay(for: date)
        } label: {
            VStack(spacing: 3) {
                Text("\(calendar.component(.day, from: date))")
                    .font(.system(size: 13, weight: isSelected || isToday ? .black : .medium, design: .monospaced))
                    .foregroundStyle(
                        isSelected
                            ? SSRTheme.vitaRayBright
                            : (isToday ? SSRTheme.textPrimary : SSRTheme.textSecondary)
                    )

                HStack(spacing: 3) {
                    if hasCompleted {
                        Circle()
                            .fill(SSRTheme.success)
                            .frame(width: 5, height: 5)
                    }
                    if hasPlanned {
                        Circle()
                            .fill(SSRTheme.brassBright)
                            .frame(width: 5, height: 5)
                    }
                    if hasFuel {
                        Circle()
                            .fill(SSRTheme.vitaRayBright)
                            .frame(width: 5, height: 5)
                    }
                    if !hasCompleted && !hasPlanned && !hasFuel {
                        Circle()
                            .fill(Color.clear)
                            .frame(width: 5, height: 5)
                    }
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: 38)
            .background(
                isSelected
                    ? SSRTheme.vitaRayDim
                    : (isToday ? SSRTheme.bgElevated : Color.clear)
            )
            .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 8, style: .continuous)
                    .stroke(
                        isSelected
                            ? SSRTheme.vitaRay
                            : (isToday ? SSRTheme.borderBright : Color.clear),
                        lineWidth: isSelected ? 1.5 : 1
                    )
            )
        }
        .buttonStyle(.plain)
    }

    private func completedSessionRow(_ session: WorkoutSession) -> some View {
        let completedSets = session.sets.filter(\.completed)
        let volume = Int(completedSets.reduce(0.0) { $0 + $1.weightLbs * Double($1.reps) })
        let prCount = completedSets.filter(\.isPr).count

        return HStack(spacing: 10) {
            Image(systemName: "checkmark.circle.fill")
                .font(.system(size: 16))
                .foregroundStyle(SSRTheme.success)

            VStack(alignment: .leading, spacing: 2) {
                Text(session.name)
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(SSRTheme.textPrimary)
                Text("\(completedSets.count) sets · \(volume.formatted()) lb")
                    .font(.system(size: 11, design: .monospaced))
                    .foregroundStyle(SSRTheme.textMuted)
            }

            Spacer()

            if prCount > 0 {
                Text("\(prCount) PR")
                    .font(.system(size: 10, weight: .black, design: .monospaced))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(SSRTheme.crimson)
                    .clipShape(Capsule())
            }
        }
        .padding(10)
        .background(SSRTheme.bgPrimary.opacity(0.65))
        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .stroke(SSRTheme.success.opacity(0.35), lineWidth: 1)
        )
    }

    private func plannedWorkoutRow(_ item: ScheduledWorkout) -> some View {
        let matchedTemplate = item.templateId.flatMap { tid in
            store.data.templates.first { $0.id == tid }
        }

        return HStack(spacing: 10) {
            Image(systemName: "calendar.badge.clock")
                .font(.system(size: 15))
                .foregroundStyle(SSRTheme.brassBright)

            VStack(alignment: .leading, spacing: 2) {
                Text(item.title)
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(SSRTheme.textPrimary)
                if let notes = item.notes, !notes.isEmpty {
                    Text(notes)
                        .font(.caption)
                        .foregroundStyle(SSRTheme.textSecondary)
                        .lineLimit(2)
                } else if let tpl = matchedTemplate {
                    Text("\(tpl.focus) · \(tpl.exercises.count) exercises")
                        .font(.system(size: 11, design: .monospaced))
                        .foregroundStyle(SSRTheme.textMuted)
                }
            }

            Spacer()

            if let tpl = matchedTemplate {
                Button {
                    UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                    onStartTemplate(tpl)
                } label: {
                    Image(systemName: "play.fill")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(SSRTheme.bgPrimary)
                        .frame(width: 28, height: 28)
                        .background(SSRTheme.vitaRay)
                        .clipShape(Circle())
                }
                .accessibilityLabel("Start \(item.title)")
            }

            Button {
                Task { await store.deleteScheduledWorkout(id: item.id) }
            } label: {
                Image(systemName: "trash")
                    .font(.system(size: 12))
                    .foregroundStyle(SSRTheme.textMuted)
                    .frame(width: 28, height: 28)
            }
            .accessibilityLabel("Remove \(item.title)")
        }
        .padding(10)
        .background(SSRTheme.bgPrimary.opacity(0.65))
        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .stroke(SSRTheme.brass.opacity(0.4), lineWidth: 1)
        )
    }

    private func legendDot(color: Color, label: String) -> some View {
        HStack(spacing: 4) {
            Circle().fill(color).frame(width: 6, height: 6)
            Text(label)
                .font(.system(size: 10, design: .monospaced))
                .foregroundStyle(SSRTheme.textMuted)
        }
    }

    private func shiftMonth(by delta: Int) {
        guard let next = calendar.date(byAdding: .month, value: delta, to: displayedMonth) else { return }
        withAnimation(.easeInOut(duration: 0.2)) {
            displayedMonth = calendar.startOfMonth(for: next)
        }
    }
}

private struct PlanWorkoutSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) private var dismiss

    let date: Date
    @State private var selectedTemplateId: String? = nil
    @State private var customTitle = ""
    @State private var notes = ""

    private var dateLabel: String {
        let f = DateFormatter()
        f.dateFormat = "EEEE, MMM d"
        return f.string(from: date)
    }

    private var resolvedTitle: String {
        if let tid = selectedTemplateId,
           let tpl = store.data.templates.first(where: { $0.id == tid }) {
            return tpl.name
        }
        return customTitle.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Date") {
                    Text(dateLabel)
                        .font(.headline)
                        .foregroundStyle(SSRTheme.vitaRayBright)
                }

                Section("Workout Template") {
                    ForEach(store.data.templates) { tpl in
                        Button {
                            selectedTemplateId = tpl.id
                            customTitle = ""
                        } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(tpl.name)
                                        .font(.subheadline.weight(.semibold))
                                        .foregroundStyle(SSRTheme.textPrimary)
                                    Text(tpl.focus)
                                        .font(.caption)
                                        .foregroundStyle(SSRTheme.textMuted)
                                }
                                Spacer()
                                if selectedTemplateId == tpl.id {
                                    Image(systemName: "checkmark.circle.fill")
                                        .foregroundStyle(SSRTheme.vitaRayBright)
                                }
                            }
                        }
                    }

                    Button {
                        selectedTemplateId = nil
                    } label: {
                        HStack {
                            Text("Custom Workout")
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(SSRTheme.textPrimary)
                            Spacer()
                            if selectedTemplateId == nil {
                                Image(systemName: "checkmark.circle.fill")
                                    .foregroundStyle(SSRTheme.vitaRayBright)
                            }
                        }
                    }

                    if selectedTemplateId == nil {
                        TextField("Workout title (e.g. 5K Run, Mobility)", text: $customTitle)
                    }
                }

                Section("Notes (Optional)") {
                    TextField("Target weights, focus, etc.", text: $notes)
                }
            }
            .navigationTitle("Plan Workout")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        let title = resolvedTitle
                        guard !title.isEmpty else { return }
                        let item = ScheduledWorkout(
                            id: "sched-\(Int(Date().timeIntervalSince1970))-\(Int.random(in: 100...999))",
                            scheduledDate: dayKey(for: date),
                            templateId: selectedTemplateId,
                            title: title,
                            notes: notes.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? nil : notes.trimmingCharacters(in: .whitespacesAndNewlines),
                            createdAt: nowISO()
                        )
                        Task {
                            await store.scheduleWorkout(item)
                            UINotificationFeedbackGenerator().notificationOccurred(.success)
                            dismiss()
                        }
                    }
                    .disabled(resolvedTitle.isEmpty)
                }
            }
            .onAppear {
                if selectedTemplateId == nil, let first = store.data.templates.first {
                    selectedTemplateId = first.id
                }
            }
        }
    }
}

private extension Calendar {
    func startOfMonth(for date: Date) -> Date {
        let comps = dateComponents([.year, .month], from: date)
        return self.date(from: comps) ?? startOfDay(for: date)
    }
}
