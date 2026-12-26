import Charts
import PhotosUI
import SwiftUI

struct RebirthView: View {
    @EnvironmentObject var store: SSRStore
    @State private var showCheckInSheet = false

    private var rankInfo: RebirthRanks.Progress {
        RebirthRanks.progress(for: store.data.sessions)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    // Pre-Serum vs Post-Serum Movie Reference Stills
                    HStack(spacing: 10) {
                        VStack(alignment: .leading, spacing: 4) {
                            HStack {
                                Text("PRE-SERUM")
                                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.textMuted)
                                Spacer()
                                SSRStampBadge(text: "4-F")
                            }
                            SSRReelView(asset: store.asset(for: .transformation_before), height: 135)
                        }
                        .frame(maxWidth: .infinity)

                        VStack(alignment: .leading, spacing: 4) {
                            HStack {
                                Text("SUPER SOLDIER")
                                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.vitaRayBright)
                                Spacer()
                            }
                            SSRReelView(asset: store.asset(for: .transformation_after), height: 135)
                        }
                        .frame(maxWidth: .infinity)
                    }

                    // Native Swift Charts Bodyweight Trajectory
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Text("BODYWEIGHT TRAJECTORY")
                                .font(.system(size: 11, weight: .bold, design: .monospaced))
                                .foregroundStyle(SSRTheme.brassBright)
                            Spacer()
                            if let latest = store.data.bodyMetrics.last {
                                Text(String(format: "%.1f lb", latest.weightLbs))
                                    .font(.system(size: 14, weight: .black, design: .monospaced))
                                    .foregroundStyle(SSRTheme.vitaRayBright)
                            }
                        }

                        if store.data.bodyMetrics.isEmpty {
                            Text("Log your first weigh-in to chart your Project: Rebirth curve.")
                                .font(.caption)
                                .foregroundStyle(SSRTheme.textMuted)
                                .padding(.vertical, 24)
                        } else {
                            Chart(store.data.bodyMetrics) { entry in
                                AreaMark(
                                    x: .value("Date", entry.parsedDate),
                                    y: .value("Weight", entry.weightLbs)
                                )
                                .foregroundStyle(
                                    LinearGradient(
                                        colors: [SSRTheme.vitaRay.opacity(0.35), .clear],
                                        startPoint: .top,
                                        endPoint: .bottom
                                    )
                                )
                                LineMark(
                                    x: .value("Date", entry.parsedDate),
                                    y: .value("Weight", entry.weightLbs)
                                )
                                .foregroundStyle(SSRTheme.vitaRayBright)
                                .lineStyle(StrokeStyle(lineWidth: 2.5))

                                PointMark(
                                    x: .value("Date", entry.parsedDate),
                                    y: .value("Weight", entry.weightLbs)
                                )
                                .foregroundStyle(SSRTheme.textPrimary)
                            }
                            .chartYScale(domain: .automatic(includesZero: false))
                            .frame(height: 165)
                        }
                    }
                    .ssrCard()

                    // Recent Biometric Entries
                    Label("BIOMETRIC LOGS", systemImage: "ruler")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(SSRTheme.brass)

                    VStack(spacing: 10) {
                        ForEach(store.data.bodyMetrics.reversed().prefix(6)) { log in
                            HStack(spacing: 12) {
                                if let photoStr = log.photoUrl, let url = URL(string: photoStr) {
                                    if url.isFileURL, let img = UIImage(contentsOfFile: url.path) {
                                        Image(uiImage: img)
                                            .resizable()
                                            .scaledToFill()
                                            .frame(width: 48, height: 48)
                                            .clipShape(RoundedRectangle(cornerRadius: 8))
                                    } else {
                                        AsyncImage(url: url) { image in
                                            image.resizable().scaledToFill()
                                        } placeholder: {
                                            SSRTheme.bgPrimary
                                        }
                                        .frame(width: 48, height: 48)
                                        .clipShape(RoundedRectangle(cornerRadius: 8))
                                    }
                                }
                                VStack(alignment: .leading, spacing: 3) {
                                    HStack {
                                        Text(String(format: "%.1f lb", log.weightLbs))
                                            .font(.system(size: 15, weight: .bold, design: .monospaced))
                                            .foregroundStyle(SSRTheme.textPrimary)
                                        Text(log.parsedDate.formatted(date: .abbreviated, time: .omitted))
                                            .font(.caption)
                                            .foregroundStyle(SSRTheme.textMuted)
                                    }
                                    let parts = [
                                        log.chestIn.map { "Chest \($0)\"" },
                                        log.armsIn.map { "Arms \($0)\"" },
                                        log.shouldersIn.map { "Shoulders \($0)\"" },
                                        log.waistIn.map { "Waist \($0)\"" }
                                    ].compactMap { $0 }
                                    Text(parts.isEmpty ? (log.notes ?? "Weight check-in") : parts.joined(separator: " · "))
                                        .font(.caption)
                                        .foregroundStyle(SSRTheme.textSecondary)
                                }
                                Spacer()
                            }
                            .ssrCard()
                        }
                    }

                    // Clearance Ladder
                    Label("PROJECT: REBIRTH CLEARANCE LADDER", systemImage: "star.circle.fill")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(SSRTheme.brass)
                        .padding(.top, 4)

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
                                    Text(rank.subtitle)
                                        .font(.caption)
                                        .foregroundStyle(SSRTheme.textSecondary)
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
            .background(SSRTheme.bgPrimary.ignoresSafeArea())
            .navigationTitle("Project: Rebirth")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        showCheckInSheet = true
                    } label: {
                        Label("Log", systemImage: "plus.circle.fill")
                            .foregroundStyle(SSRTheme.vitaRayBright)
                    }
                }
            }
            .sheet(isPresented: $showCheckInSheet) {
                BiometricCheckInSheet()
            }
        }
    }
}

struct BiometricCheckInSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    @State private var weight = ""
    @State private var chest = ""
    @State private var arms = ""
    @State private var shoulders = ""
    @State private var waist = ""
    @State private var notes = ""
    @State private var selectedPhotoItem: PhotosPickerItem? = nil
    @State private var photoData: Data? = nil
    @State private var saving = false

    var body: some View {
        NavigationStack {
            Form {
                Section("Bodyweight & Tape (lbs / in)") {
                    TextField("Bodyweight (lb) *", text: $weight).keyboardType(.decimalPad)
                    TextField("Chest (in)", text: $chest).keyboardType(.decimalPad)
                    TextField("Arms (in)", text: $arms).keyboardType(.decimalPad)
                    TextField("Shoulders (in)", text: $shoulders).keyboardType(.decimalPad)
                    TextField("Waist (in)", text: $waist).keyboardType(.decimalPad)
                }
                Section("Field Notes & Progress Photo") {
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
            .navigationTitle("Log Biometrics")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(saving ? "Saving..." : "Save") {
                        Task { await save() }
                    }
                    .disabled(saving || Double(weight) == nil)
                }
            }
        }
    }

    private func save() async {
        guard let w = Double(weight), w > 0 else { return }
        saving = true
        let log = BodyMetricLog(
            id: "bm-\(Int(Date().timeIntervalSince1970))",
            loggedAt: nowISO(),
            weightLbs: w,
            chestIn: Double(chest),
            armsIn: Double(arms),
            waistIn: Double(waist),
            shouldersIn: Double(shoulders),
            thighsIn: nil,
            photoUrl: nil,
            notes: notes.isEmpty ? nil : notes
        )
        await store.addBodyMetric(log, photoData: photoData)
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        dismiss()
    }
}
