import SwiftUI

struct HQView: View {
    @EnvironmentObject var store: SSRStore
    var onStartTemplate: (WorkoutTemplate) -> Void
    @State private var showSettings = false

    private var rankInfo: RebirthRanks.Progress {
        RebirthRanks.progress(for: store.data.sessions)
    }

    private var prs: [PersonalRecord] {
        RebirthRanks.personalRecords(sessions: store.data.sessions, exercises: store.data.exercises)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    // Hero Movie Clip / Still
                    SSRReelView(asset: store.asset(for: .hero_banner), height: 205)

                    // Vita-Ray Chamber Dial
                    VitaRayGaugeView(
                        progress: rankInfo.fraction,
                        rankCode: rankInfo.currentRank.code,
                        rankTitle: rankInfo.currentRank.title,
                        score: rankInfo.score,
                        nextLabel: rankInfo.nextRank.map {
                            "\(rankInfo.pointsToNext) PTS TO \($0.title.uppercased())"
                        } ?? "PEAK HUMAN CLEARANCE ACHIEVED"
                    )

                    // Deploy Mission Blueprints
                    HStack {
                        Label("DEPLOY MISSION", systemImage: "scope")
                            .font(.system(size: 12, weight: .bold, design: .monospaced))
                            .tracking(1.4)
                            .foregroundStyle(SSRTheme.brassBright)
                        Spacer()
                        SSRStampBadge(text: "SSR-1943")
                    }
                    .padding(.top, 4)

                    VStack(spacing: 10) {
                        ForEach(store.data.templates) { tpl in
                            let exerciseMap = Dictionary(uniqueKeysWithValues: store.data.exercises.map { ($0.id, $0) })
                            let previewUrl = tpl.exercises.compactMap { exerciseMap[$0.exerciseId]?.videoUrl }.first
                            Button {
                                UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                                onStartTemplate(tpl)
                            } label: {
                                VStack(alignment: .leading, spacing: 10) {
                                    if let previewUrl {
                                        SSRReelView(
                                            urlString: previewUrl,
                                            isVideoOverride: true,
                                            quote: nil,
                                            label: tpl.name,
                                            height: 115
                                        )
                                    }
                                    HStack(spacing: 12) {
                                        VStack(alignment: .leading, spacing: 3) {
                                            Text(tpl.codename.isEmpty ? "OPERATION" : tpl.codename)
                                                .font(.system(size: 10, weight: .bold, design: .monospaced))
                                                .foregroundStyle(SSRTheme.brass)
                                            Text(tpl.name)
                                                .font(.system(size: 17, weight: .bold))
                                                .foregroundStyle(SSRTheme.textPrimary)
                                            Text("\(tpl.focus) · \(tpl.exercises.count) exercises")
                                                .font(.caption)
                                                .foregroundStyle(SSRTheme.textSecondary)
                                        }
                                        Spacer()
                                        Image(systemName: "play.fill")
                                            .font(.system(size: 14, weight: .bold))
                                            .foregroundStyle(SSRTheme.bgPrimary)
                                            .frame(width: 38, height: 38)
                                            .background(SSRTheme.vitaRay)
                                            .clipShape(Circle())
                                    }
                                }
                                .ssrCard()
                            }
                            .buttonStyle(.plain)
                        }
                    }

                    // Top Personal Records
                    Label("PERSONAL RECORD LEDGER", systemImage: "flame.fill")
                        .font(.system(size: 12, weight: .bold, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(SSRTheme.crimsonBright)
                        .padding(.top, 6)

                    VStack(spacing: 0) {
                        if prs.isEmpty {
                            Text("Complete sets in Train to record PRs.")
                                .font(.system(size: 12, design: .monospaced))
                                .foregroundStyle(SSRTheme.textMuted)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 16)
                        } else {
                            ForEach(Array(prs.prefix(5).enumerated()), id: \.element.id) { idx, pr in
                                if idx > 0 {
                                    Divider().overlay(SSRTheme.border)
                                }
                                HStack {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(pr.exerciseName)
                                            .font(.subheadline.weight(.semibold))
                                            .foregroundStyle(SSRTheme.textPrimary)
                                        Text("\(Int(pr.bestWeightLbs)) lb × \(pr.bestReps) reps")
                                            .font(.system(size: 11, design: .monospaced))
                                            .foregroundStyle(SSRTheme.textMuted)
                                    }
                                    Spacer()
                                    Text("\(pr.estimated1RM) lb")
                                        .font(.system(size: 13, weight: .bold, design: .monospaced))
                                        .foregroundStyle(SSRTheme.brassBright)
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 5)
                                        .background(SSRTheme.brassDim)
                                        .clipShape(RoundedRectangle(cornerRadius: 6))
                                }
                                .padding(.vertical, 10)
                            }
                        }
                    }
                    .ssrCard()
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
            }
            .background(SSRTheme.bgPrimary.ignoresSafeArea())
            .refreshable {
                await store.refreshFromSupabase()
            }
            .navigationTitle("Project: Rebirth")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    HStack(spacing: 5) {
                        Circle()
                            .fill(store.isSupabaseConfigured ? SSRTheme.success : SSRTheme.brass)
                            .frame(width: 7, height: 7)
                        Text(store.isSupabaseConfigured ? "LIVE" : "LOCAL")
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textSecondary)
                    }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        showSettings = true
                    } label: {
                        Image(systemName: "film.stack.fill")
                            .foregroundStyle(SSRTheme.vitaRayBright)
                    }
                }
            }
            .sheet(isPresented: $showSettings) {
                SettingsSheet()
            }
        }
    }
}
