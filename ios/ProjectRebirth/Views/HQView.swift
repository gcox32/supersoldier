import SwiftUI

struct HQView: View {
    @EnvironmentObject var store: SSRStore
    var onStartTemplate: (WorkoutTemplate) -> Void
    var onOpenTab: (Int) -> Void = { _ in }
    var onOpenProgressionTiers: () -> Void = {}
    @State private var showSettings = false
    @State private var quickLogMetric: BiometricKey? = nil

    private var rankInfo: RebirthRanks.Progress {
        RebirthRanks.progress(for: store.data.sessions)
    }

    private var prs: [PersonalRecord] {
        RebirthRanks.personalRecords(
            sessions: store.data.sessions,
            exercises: store.data.exercises,
            biometricReadings: store.data.biometricReadings,
            bodyMetrics: store.data.bodyMetrics
        )
    }

    private var biometricSummary: BiometricSummary {
        BiometricsEngine.computeSummary(
            readings: store.data.biometricReadings,
            targets: store.data.biometricTargets,
            sessions: store.data.sessions,
            exercises: store.data.exercises
        )
    }

    private var todayFueling: (totals: DailyMacroTotals, targets: ComputedNutritionTargets) {
        let dk = dayKey(for: Date())
        let totals = NutritionEngine.sumMacros(store.data.foodLog, dateKey: dk)
        let targets = NutritionEngine.calculateTargets(
            profile: store.data.nutritionProfile,
            biometricSummary: biometricSummary,
            sex: store.data.biometricTargets.sex,
            isTrainingDay: NutritionEngine.isTrainingDay(
                dateKey: dk,
                scheduled: store.data.scheduledWorkouts,
                sessions: store.data.sessions
            )
        )
        return (totals, targets)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    // Hero Still Banner (stills only; video clips play as fullscreen cuts on action)
                    if let hero = store.asset(for: .hero_banner), !hero.isVideo {
                        SSRReelView(asset: hero, height: 205)
                    }

                    // Vita-Ray Chamber Dial (Tappable -> Rebirth Progression Tiers)
                    VitaRayGaugeView(
                        progress: rankInfo.fraction,
                        rankCode: rankInfo.currentRank.code,
                        rankTitle: rankInfo.currentRank.title,
                        score: rankInfo.score,
                        nextLabel: rankInfo.nextRank.map {
                            "\(rankInfo.pointsToNext) PTS TO \($0.title.uppercased())"
                        } ?? "MAX LEVEL ACHIEVED",
                        onTap: onOpenProgressionTiers
                    )

                    // Today's Fueling Summary (Tappable -> Nutrition Tab)
                    Button {
                        onOpenTab(2)
                    } label: {
                        let fuel = todayFueling
                        VStack(alignment: .leading, spacing: 10) {
                            Label("TODAY'S FUELING", systemImage: "fork.knife")
                                .font(.system(size: 11, weight: .bold, design: .monospaced))
                                .tracking(1.2)
                                .foregroundStyle(SSRTheme.brassBright)
                            MacroDonutView(
                                totals: fuel.totals,
                                targets: fuel.targets,
                                interactive: false
                            )
                        }
                        .ssrInteractiveCard()
                    }
                    .buttonStyle(SSRCardButtonStyle())

                    // Top Mission Priorities (Biometric Diagnostics)
                    if !biometricSummary.directives.isEmpty {
                        HStack {
                            Text("MISSION PRIORITIES")
                                .font(.system(size: 12, weight: .bold, design: .monospaced))
                                .tracking(1.4)
                                .foregroundStyle(SSRTheme.vitaRayBright)
                            Spacer()
                            Button {
                                onOpenTab(3)
                            } label: {
                                Text("ALL →")
                                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.brassBright)
                            }
                            .buttonStyle(.plain)
                        }
                        .padding(.top, 4)

                        VStack(spacing: 8) {
                            ForEach(Array(biometricSummary.directives.prefix(2))) { dir in
                                DirectiveRowCard(
                                    directive: dir,
                                    onTap: { handleDirectiveTap(dir) }
                                )
                            }
                        }
                    }

                    // Training Calendar (past & planned workouts)
                    HStack {
                        Text("CALENDAR")
                            .font(.system(size: 12, weight: .bold, design: .monospaced))
                            .tracking(1.4)
                            .foregroundStyle(SSRTheme.vitaRayBright)
                        Spacer()
                    }
                    .padding(.top, 4)

                    WorkoutCalendarView(onStartTemplate: onStartTemplate)

                    // Top Personal Records
                    Text("PERSONAL RECORDS")
                        .font(.system(size: 12, weight: .bold, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(SSRTheme.vitaRayBright)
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
                                        Text(
                                            "\(RebirthRanks.formatWeightLabel(weightLbs: pr.bestWeightLbs, isBodyweight: pr.isBodyweight, bodyweightLbs: pr.bodyweightLbs)) × \(pr.bestReps) reps"
                                        )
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
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        showSettings = true
                    } label: {
                        Image(systemName: "gearshape")
                            .foregroundStyle(SSRTheme.textPrimary)
                    }
                    .accessibilityLabel("Settings")
                }
            }
            .sheet(isPresented: $showSettings) {
                SettingsSheet()
            }
            .sheet(item: $quickLogMetric) { metric in
                BiometricLogSheet(initialMetric: metric)
            }
        }
    }

    private func handleDirectiveTap(_ directive: BiometricDirective) {
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        switch directive.domain {
        case .measurement:
            quickLogMetric = directive.metricKeysUsed.first ?? .weight
        case .training:
            onOpenTab(1)
        case .nutrition:
            onOpenTab(2)
        }
    }
}
