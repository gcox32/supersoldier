import Charts
import PhotosUI
import SwiftUI

struct RebirthView: View {
    @EnvironmentObject var store: SSRStore
    var onOpenTab: (Int) -> Void = { _ in }
    @Binding var scrollToTiers: Bool
    @State private var showLogSheet = false
    @State private var showTargetsSheet = false
    @State private var selectedMetric: BiometricKey = .weight
    @State private var preselectedLogMetric: BiometricKey = .weight

    init(
        onOpenTab: @escaping (Int) -> Void = { _ in },
        scrollToTiers: Binding<Bool> = .constant(false)
    ) {
        self.onOpenTab = onOpenTab
        self._scrollToTiers = scrollToTiers
    }

    private var rankInfo: RebirthRanks.Progress {
        RebirthRanks.progress(for: store.data.sessions)
    }

    private var summary: BiometricSummary {
        BiometricsEngine.computeSummary(
            readings: store.data.biometricReadings,
            targets: store.data.biometricTargets,
            sessions: store.data.sessions,
            exercises: store.data.exercises
        )
    }

    private var chartHistory: [BiometricReading] {
        BiometricsEngine.history(for: selectedMetric, in: store.data.biometricReadings)
    }

    private var targetForSelectedMetric: Double? {
        let t = store.data.biometricTargets
        switch selectedMetric {
        case .weight: return t.targetWeightLbs
        case .waist: return t.targetWaistIn
        case .shoulders: return t.targetShouldersIn
        case .chest: return t.targetChestIn
        case .arms: return t.targetArmsIn
        case .thighs: return t.targetThighsIn
        case .body_fat_pct: return t.targetBodyFatPct
        default: return nil
        }
    }

    var body: some View {
        NavigationStack {
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                    // Derived Body Composition KPI Grid
                    let vTaper = summary.ratios.first(where: { $0.id == "v_taper" })
                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
                        BiometricKpiCard(
                            title: "7D MEDIAN WEIGHT",
                            value: summary.rollingWeightLbs.map { String(format: "%.1f lb", $0) } ?? "—",
                            sub: summary.weightVelocity.map { String(format: "%+.2f lb/wk", $0.ratePerWeek) } ?? "Log 2+ weigh-ins",
                            accent: SSRTheme.vitaRayBright
                        )
                        BiometricKpiCard(
                            title: summary.bodyFatSource == "navy" ? "EST. BF% (NAVY)" : "BODY FAT %",
                            value: summary.estimatedBodyFatPct.map { String(format: "%.1f%%", $0) } ?? "—",
                            sub: summary.leanBodyMassLbs.map {
                                "LBM \(String(format: "%.1f", $0)) lb" + (summary.ffmi.map { " · FFMI \($0)" } ?? "")
                            } ?? "Add height, waist & neck",
                            accent: SSRTheme.textSecondary
                        )
                        BiometricKpiCard(
                            title: "V-TAPER (φ)",
                            value: vTaper?.actual.map { String(format: "%.2f", $0) } ?? "—",
                            sub: vTaper.map { String(format: "Target %.2f–%.2f", $0.targetMin, $0.targetMax) } ?? "1.60–1.64",
                            accent: SSRTheme.brassBright
                        )
                        BiometricKpiCard(
                            title: "WAIST",
                            value: summary.latestByKey[.waist].map { String(format: "%.1f\"", $0.canonicalValue) } ?? "—",
                            sub: summary.waistVelocity.map { String(format: "%+.2f\"/mo", $0.ratePerMonth) }
                                ?? summary.latestByKey[.waist].map { "\(BiometricsEngine.daysSince($0.parsedDate))d ago" }
                                ?? "No reading yet",
                            accent: SSRTheme.textSecondary
                        )
                    }

                    // Mission Priorities (Diagnostic Directives)
                    Label("MISSION PRIORITIES", systemImage: "scope")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(SSRTheme.vitaRayBright)

                    if summary.directives.isEmpty {
                        Text("All tracked biometrics are fresh and within target ranges.")
                            .font(.system(size: 12, design: .monospaced))
                            .foregroundStyle(SSRTheme.success)
                            .ssrCard()
                    } else {
                        VStack(spacing: 10) {
                            ForEach(summary.directives) { dir in
                                DirectiveRowCard(
                                    directive: dir,
                                    onTap: { handleDirectiveTap(dir) }
                                )
                            }
                        }
                    }

                    // Per-Metric Native Swift Charts Trajectory
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Menu {
                                ForEach(BiometricKey.allCases) { key in
                                    Button {
                                        selectedMetric = key
                                    } label: {
                                        Label("\(key.label) (\(key.unitLabel))", systemImage: selectedMetric == key ? "checkmark" : "")
                                    }
                                }
                            } label: {
                                HStack(spacing: 6) {
                                    Text(selectedMetric.label.uppercased())
                                        .font(.system(size: 12, weight: .bold, design: .monospaced))
                                        .foregroundStyle(SSRTheme.brassBright)
                                    Image(systemName: "chevron.down")
                                        .font(.system(size: 10, weight: .bold))
                                        .foregroundStyle(SSRTheme.brass)
                                }
                            }
                            Spacer()
                            if let latest = chartHistory.last {
                                Text("\(String(format: "%.1f", latest.canonicalValue)) \(selectedMetric.unitLabel)")
                                    .font(.system(size: 14, weight: .black, design: .monospaced))
                                    .foregroundStyle(SSRTheme.vitaRayBright)
                            }
                        }

                        if chartHistory.isEmpty {
                            Text("No \(selectedMetric.label.lowercased()) readings logged yet.")
                                .font(.caption)
                                .foregroundStyle(SSRTheme.textMuted)
                                .padding(.vertical, 24)
                        } else {
                            Chart {
                                ForEach(chartHistory) { entry in
                                    AreaMark(
                                        x: .value("Date", entry.parsedDate),
                                        y: .value(selectedMetric.shortLabel, entry.canonicalValue)
                                    )
                                    .foregroundStyle(
                                        LinearGradient(
                                            colors: [SSRTheme.vitaRay.opacity(0.32), .clear],
                                            startPoint: .top,
                                            endPoint: .bottom
                                        )
                                    )
                                    LineMark(
                                        x: .value("Date", entry.parsedDate),
                                        y: .value(selectedMetric.shortLabel, entry.canonicalValue)
                                    )
                                    .foregroundStyle(SSRTheme.vitaRayBright)
                                    .lineStyle(StrokeStyle(lineWidth: 2.5))

                                    PointMark(
                                        x: .value("Date", entry.parsedDate),
                                        y: .value(selectedMetric.shortLabel, entry.canonicalValue)
                                    )
                                    .foregroundStyle(SSRTheme.textPrimary)
                                }
                                if let targetVal = targetForSelectedMetric {
                                    RuleMark(y: .value("Target", targetVal))
                                        .foregroundStyle(SSRTheme.brass)
                                        .lineStyle(StrokeStyle(lineWidth: 1.5, dash: [5, 4]))
                                }
                            }
                            .chartYScale(domain: .automatic(includesZero: false))
                            .frame(height: 165)
                        }

                        if !chartHistory.isEmpty {
                            Divider().overlay(SSRTheme.border)
                            VStack(spacing: 8) {
                                ForEach(Array(chartHistory.reversed().prefix(6))) { reading in
                                    HStack {
                                        VStack(alignment: .leading, spacing: 2) {
                                            HStack(spacing: 6) {
                                                Text("\(String(format: "%.1f", reading.value)) \(reading.unit)")
                                                    .font(.system(size: 13, weight: .bold, design: .monospaced))
                                                    .foregroundStyle(SSRTheme.textPrimary)
                                                Text(reading.parsedDate.formatted(date: .abbreviated, time: .shortened))
                                                    .font(.system(size: 10, design: .monospaced))
                                                    .foregroundStyle(SSRTheme.textMuted)
                                            }
                                            if let note = reading.notes, !note.isEmpty {
                                                Text(note)
                                                    .font(.caption2)
                                                    .foregroundStyle(SSRTheme.textSecondary)
                                            }
                                        }
                                        Spacer()
                                        Button(role: .destructive) {
                                            Task { await store.deleteBiometricReading(id: reading.id) }
                                        } label: {
                                            Image(systemName: "trash")
                                                .font(.caption)
                                                .foregroundStyle(SSRTheme.textMuted)
                                        }
                                        .buttonStyle(.plain)
                                    }
                                }
                            }
                        }
                    }
                    .ssrCard()

                    // Proportion & Symmetry Matrix
                    Label("PROPORTION MATRIX", systemImage: "ruler")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(SSRTheme.brass)

                    VStack(spacing: 8) {
                        ForEach(summary.ratios) { ratio in
                            RatioStatusCard(ratio: ratio)
                        }
                    }

                    // Baseline vs Goal Reference Stills
                    HStack(spacing: 10) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("BASELINE")
                                .font(.system(size: 10, weight: .bold, design: .monospaced))
                                .foregroundStyle(SSRTheme.textMuted)
                            SSRReelView(asset: store.asset(for: .transformation_before), height: 135)
                        }
                        .frame(maxWidth: .infinity)

                        VStack(alignment: .leading, spacing: 4) {
                            Text("GOAL PHYSIQUE")
                                .font(.system(size: 10, weight: .bold, design: .monospaced))
                                .foregroundStyle(SSRTheme.vitaRayBright)
                            SSRReelView(asset: store.asset(for: .transformation_after), height: 135)
                        }
                        .frame(maxWidth: .infinity)
                    }

                    // Progression Tiers
                    Label("PROGRESSION TIERS", systemImage: "star.circle.fill")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(SSRTheme.brass)
                        .padding(.top, 4)
                        .id("progression-tiers")

                    VStack(spacing: 8) {
                        ForEach(RebirthRanks.all) { rank in
                            let unlocked = rankInfo.score >= rank.minScore
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("\(rank.code) · \(unlocked ? "UNLOCKED" : "\(rank.minScore) PTS")")
                                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                                        .foregroundStyle(unlocked ? SSRTheme.brassBright : SSRTheme.textMuted)
                                    Text(rank.title)
                                        .font(.subheadline.weight(.bold))
                                        .foregroundStyle(SSRTheme.textPrimary)
                                }
                                Spacer()
                                Image(systemName: unlocked ? "checkmark.seal.fill" : "lock.fill")
                                    .foregroundStyle(unlocked ? SSRTheme.success : SSRTheme.textMuted)
                            }
                            .opacity(unlocked ? 1 : 0.55)
                            .ssrCard(highlight: unlocked ? SSRTheme.brass.opacity(0.6) : nil)
                        }
                    }
                }
                .padding(16)
                }
                .onAppear {
                    if scrollToTiers {
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
                            withAnimation(.easeInOut(duration: 0.35)) {
                                proxy.scrollTo("progression-tiers", anchor: .top)
                            }
                            scrollToTiers = false
                        }
                    }
                }
                .onChange(of: scrollToTiers) { _, shouldScroll in
                    if shouldScroll {
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
                            withAnimation(.easeInOut(duration: 0.35)) {
                                proxy.scrollTo("progression-tiers", anchor: .top)
                            }
                            scrollToTiers = false
                        }
                    }
                }
            }
            .background(SSRTheme.bgPrimary.ignoresSafeArea())
            .refreshable {
                await store.refreshFromSupabase()
            }
            .navigationTitle("Project: Rebirth")
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button {
                        showTargetsSheet = true
                    } label: {
                        Image(systemName: "slider.horizontal.3")
                            .foregroundStyle(SSRTheme.brassBright)
                    }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        preselectedLogMetric = selectedMetric
                        showLogSheet = true
                    } label: {
                        Label("Log", systemImage: "plus.circle.fill")
                            .foregroundStyle(SSRTheme.vitaRayBright)
                    }
                }
            }
            .sheet(isPresented: $showLogSheet) {
                BiometricLogSheet(initialMetric: preselectedLogMetric)
            }
            .sheet(isPresented: $showTargetsSheet) {
                BiometricTargetsSheet()
            }
        }
    }

    private func handleDirectiveTap(_ directive: BiometricDirective) {
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        switch directive.domain {
        case .measurement:
            let key = directive.metricKeysUsed.first ?? .weight
            preselectedLogMetric = key
            selectedMetric = key
            showLogSheet = true
        case .training:
            onOpenTab(1)
        case .nutrition:
            onOpenTab(2)
        }
    }
}

private struct BiometricKpiCard: View {
    let title: String
    let value: String
    let sub: String
    let accent: Color

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(.system(size: 9, weight: .bold, design: .monospaced))
                .foregroundStyle(SSRTheme.textMuted)
                .lineLimit(1)
            Text(value)
                .font(.system(size: 20, weight: .black, design: .monospaced))
                .foregroundStyle(SSRTheme.textPrimary)
            Text(sub)
                .font(.system(size: 10, design: .monospaced))
                .foregroundStyle(accent)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .ssrCard()
    }
}

struct DirectiveRowCard: View {
    let directive: BiometricDirective
    var onTap: (() -> Void)? = nil

    private var highlightColor: Color {
        switch directive.priority {
        case .high: return SSRTheme.crimsonBright
        case .medium: return SSRTheme.brassBright
        case .positive: return SSRTheme.success
        case .info: return SSRTheme.vitaRayBright
        }
    }

    private var cardContent: some View {
        HStack(alignment: .center, spacing: 10) {
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(directive.domain.rawValue.uppercased())
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(highlightColor)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(highlightColor.opacity(0.16))
                        .clipShape(RoundedRectangle(cornerRadius: 4))
                    Spacer()
                    if directive.confidence != .high {
                        Text(directive.confidence == .low ? "STALE DATA" : "PARTIAL")
                            .font(.system(size: 9, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.brass)
                    }
                }

                Text(directive.title)
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(SSRTheme.textPrimary)

                Text(directive.action)
                    .font(.caption)
                    .foregroundStyle(SSRTheme.textSecondary)

                Text(directive.rationale)
                    .font(.system(size: 10, design: .monospaced))
                    .foregroundStyle(SSRTheme.textMuted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .multilineTextAlignment(.leading)

            if onTap != nil {
                Image(systemName: "chevron.right")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(SSRTheme.textMuted)
            }
        }
    }

    var body: some View {
        if let onTap {
            Button(action: onTap) {
                cardContent
                    .ssrInteractiveCard(accent: highlightColor)
            }
            .buttonStyle(SSRCardButtonStyle())
        } else {
            cardContent
                .ssrCard(highlight: highlightColor.opacity(0.35))
        }
    }
}

private struct RatioStatusCard: View {
    let ratio: BiometricRatioStatus

    private var statusColor: Color {
        switch ratio.status {
        case .optimal: return SSRTheme.success
        case .missing: return SSRTheme.textMuted
        case .above where ratio.id == "whtr": return SSRTheme.crimsonBright
        default: return SSRTheme.brassBright
        }
    }

    private var fraction: Double {
        guard let actual = ratio.actual, ratio.targetCenter > 0 else { return 0 }
        return min(1.0, max(0.08, actual / ratio.targetCenter))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                VStack(alignment: .leading, spacing: 1) {
                    Text(ratio.label)
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(SSRTheme.textPrimary)
                    Text(ratio.formulaLabel)
                        .font(.system(size: 10, design: .monospaced))
                        .foregroundStyle(SSRTheme.textMuted)
                }
                Spacer()
                Text(ratio.status.rawValue.uppercased())
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(statusColor)
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(statusColor.opacity(0.16))
                    .clipShape(RoundedRectangle(cornerRadius: 4))
            }

            HStack(alignment: .firstTextBaseline) {
                Text(ratio.actual.map { String(format: "%.2f", $0) } ?? "—")
                    .font(.system(size: 18, weight: .black, design: .monospaced))
                    .foregroundStyle(SSRTheme.textPrimary)
                Spacer()
                Text(String(format: "Target %.2f – %.2f", ratio.targetMin, ratio.targetMax))
                    .font(.system(size: 10, design: .monospaced))
                    .foregroundStyle(SSRTheme.textSecondary)
            }

            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(SSRTheme.bgPrimary)
                    Capsule()
                        .fill(statusColor)
                        .frame(width: geo.size.width * fraction)
                }
            }
            .frame(height: 6)
        }
        .ssrCard()
    }
}

struct BiometricLogSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    enum Mode: String, CaseIterable {
        case quick = "Quick Measure"
        case checkin = "Full Check-In"
    }

    @State private var mode: Mode = .quick
    @State private var metricKey: BiometricKey
    @State private var quickValue = ""
    @State private var measuredAt = Date()
    @State private var quickNotes = ""

    // Full check-in fields
    @State private var weight = ""
    @State private var waist = ""
    @State private var shoulders = ""
    @State private var chest = ""
    @State private var arms = ""
    @State private var thighs = ""
    @State private var neck = ""
    @State private var notes = ""
    @State private var selectedPhotoItem: PhotosPickerItem? = nil
    @State private var photoData: Data? = nil
    @State private var saving = false

    init(initialMetric: BiometricKey = .weight) {
        _metricKey = State(initialValue: initialMetric)
    }

    private var canSave: Bool {
        if saving { return false }
        if mode == .quick {
            return (Double(quickValue) ?? 0) > 0
        }
        return [weight, waist, shoulders, chest, arms, thighs, neck].contains { (Double($0) ?? 0) > 0 }
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker("Mode", selection: $mode) {
                        ForEach(Mode.allCases, id: \.self) { m in
                            Text(m.rawValue).tag(m)
                        }
                    }
                    .pickerStyle(.segmented)
                    DatePicker("Measured At", selection: $measuredAt)
                }

                if mode == .quick {
                    Section {
                        Picker("Metric", selection: $metricKey) {
                            ForEach(BiometricKey.allCases) { key in
                                Text("\(key.label) (\(key.unitLabel))").tag(key)
                            }
                        }
                        TextField("Value (\(metricKey.unitLabel))", text: $quickValue)
                            .keyboardType(.decimalPad)
                        TextField("Notes (optional)", text: $quickNotes)
                    } footer: {
                        Text("Protocol: \(metricKey.protocolHint)")
                    }
                } else {
                    Section("Measurements (Any Combination)") {
                        TextField("Bodyweight (lb)", text: $weight).keyboardType(.decimalPad)
                        TextField("Waist (in)", text: $waist).keyboardType(.decimalPad)
                        TextField("Shoulders (in)", text: $shoulders).keyboardType(.decimalPad)
                        TextField("Chest (in)", text: $chest).keyboardType(.decimalPad)
                        TextField("Arms (in)", text: $arms).keyboardType(.decimalPad)
                        TextField("Thighs (in)", text: $thighs).keyboardType(.decimalPad)
                        TextField("Neck (in — for Navy BF%)", text: $neck).keyboardType(.decimalPad)
                    }
                    Section("Notes & Progress Photo") {
                        TextField("Notes (energy, pump, etc.)", text: $notes)
                        PhotosPicker(selection: $selectedPhotoItem, matching: .images) {
                            Label(
                                photoData == nil ? "Attach Progress Photo" : "Progress Photo Selected ✓",
                                systemImage: "photo.badge.plus"
                            )
                            .foregroundStyle(SSRTheme.vitaRayBright)
                        }
                        .onChange(of: selectedPhotoItem) { _, item in
                            Task {
                                if let data = try? await item?.loadTransferable(type: Data.self) {
                                    photoData = data
                                }
                            }
                        }
                    }
                }
            }
            .navigationTitle(mode == .quick ? "Quick Measure" : "Log Check-In")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(saving ? "Saving..." : "Save") {
                        Task { await save() }
                    }
                    .disabled(!canSave)
                }
            }
        }
    }

    private func save() async {
        saving = true
        let iso = ISO8601DateFormatter.standard.string(from: measuredAt)
        let ts = Int(Date().timeIntervalSince1970)

        if mode == .quick {
            guard let val = Double(quickValue), val > 0 else { return }
            let reading = BiometricReading(
                id: "br-\(metricKey.rawValue)-\(ts)",
                metricKey: metricKey,
                value: val,
                unit: metricKey.defaultUnit,
                measuredAt: iso,
                checkinId: nil,
                notes: quickNotes.isEmpty ? nil : quickNotes,
                createdAt: nowISO()
            )
            await store.addBiometricReadings([reading])
        } else {
            let checkinId = "bm-\(ts)"
            let noteText = notes.isEmpty ? nil : notes
            if let w = Double(weight), w > 0 {
                let log = BodyMetricLog(
                    id: checkinId,
                    loggedAt: iso,
                    weightLbs: w,
                    chestIn: Double(chest),
                    armsIn: Double(arms),
                    waistIn: Double(waist),
                    shouldersIn: Double(shoulders),
                    thighsIn: Double(thighs),
                    photoUrl: nil,
                    notes: noteText
                )
                await store.addBodyMetric(log, photoData: photoData)
                if let n = Double(neck), n > 0 {
                    await store.addBiometricReadings([
                        BiometricReading(id: "\(checkinId)-neck", metricKey: .neck, value: n, unit: "in", measuredAt: iso, checkinId: checkinId, notes: noteText)
                    ])
                }
            } else {
                let pairs: [(BiometricKey, String)] = [
                    (.waist, waist), (.shoulders, shoulders), (.chest, chest),
                    (.arms, arms), (.thighs, thighs), (.neck, neck)
                ]
                let readings = pairs.compactMap { (key, raw) -> BiometricReading? in
                    guard let v = Double(raw), v > 0 else { return nil }
                    return BiometricReading(id: "\(checkinId)-\(key.rawValue)", metricKey: key, value: v, unit: key.defaultUnit, measuredAt: iso, checkinId: checkinId, notes: noteText)
                }
                await store.addBiometricReadings(readings)
            }
        }

        UINotificationFeedbackGenerator().notificationOccurred(.success)
        dismiss()
    }
}

struct BiometricTargetsSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    @State private var preset: String = "supersoldier"
    @State private var sex: String = "male"
    @State private var vTaper: String = "1.618"
    @State private var maxWhtr: String = "0.47"
    @State private var targetWeight: String = ""
    @State private var targetWaist: String = ""
    @State private var targetShoulders: String = ""
    @State private var targetChest: String = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("Proportion Model") {
                    Picker("Preset", selection: $preset) {
                        Text("Super-Soldier (φ 1.618)").tag("supersoldier")
                        Text("Athletic Lean (1.55)").tag("athletic")
                        Text("Custom").tag("custom")
                    }
                    .onChange(of: preset) { _, val in
                        if val == "supersoldier" { vTaper = "1.618" }
                        if val == "athletic" { vTaper = "1.55" }
                    }
                    Picker("Biological Sex", selection: $sex) {
                        Text("Male").tag("male")
                        Text("Female").tag("female")
                    }
                    HStack {
                        Text("V-Taper Target (φ)")
                        Spacer()
                        TextField("1.618", text: $vTaper)
                            .keyboardType(.decimalPad)
                            .multilineTextAlignment(.trailing)
                    }
                    HStack {
                        Text("Max Waist / Height")
                        Spacer()
                        TextField("0.47", text: $maxWhtr)
                            .keyboardType(.decimalPad)
                            .multilineTextAlignment(.trailing)
                    }
                }
                Section("Optional Explicit Targets") {
                    TextField("Target Weight (lb)", text: $targetWeight).keyboardType(.decimalPad)
                    TextField("Target Waist (in)", text: $targetWaist).keyboardType(.decimalPad)
                    TextField("Target Shoulders (in)", text: $targetShoulders).keyboardType(.decimalPad)
                    TextField("Target Chest (in)", text: $targetChest).keyboardType(.decimalPad)
                }
            }
            .navigationTitle("Biometric Targets")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear {
                let t = store.data.biometricTargets
                preset = t.modelPreset
                sex = t.sex
                vTaper = String(t.targetVTaperRatio)
                maxWhtr = String(t.maxWhtr)
                targetWeight = t.targetWeightLbs.map { String($0) } ?? ""
                targetWaist = t.targetWaistIn.map { String($0) } ?? ""
                targetShoulders = t.targetShouldersIn.map { String($0) } ?? ""
                targetChest = t.targetChestIn.map { String($0) } ?? ""
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task {
                            var updated = store.data.biometricTargets
                            updated.modelPreset = preset
                            updated.sex = sex
                            updated.targetVTaperRatio = Double(vTaper) ?? 1.618
                            updated.maxWhtr = Double(maxWhtr) ?? 0.47
                            updated.targetWeightLbs = Double(targetWeight)
                            updated.targetWaistIn = Double(targetWaist)
                            updated.targetShouldersIn = Double(targetShoulders)
                            updated.targetChestIn = Double(targetChest)
                            await store.upsertBiometricTargets(updated)
                            dismiss()
                        }
                    }
                }
            }
        }
    }
}
