import SwiftUI

@main
struct ProjectRebirthApp: App {
    @StateObject private var store = SSRStore()
    @State private var selectedTab = 0
    @State private var pendingTemplate: WorkoutTemplate? = nil

    var body: some Scene {
        WindowGroup {
            TabView(selection: $selectedTab) {
                HQView(
                    onStartTemplate: { tpl in
                        pendingTemplate = tpl
                        selectedTab = 1
                    },
                    onOpenTab: { tab in
                        selectedTab = tab
                    }
                )
                .tabItem {
                    Label("Home", systemImage: "house.fill")
                }
                .tag(0)

                TrainView(pendingTemplate: $pendingTemplate)
                    .tabItem {
                        Label("Train", systemImage: "bolt.fill")
                    }
                    .tag(1)

                NutritionView()
                    .tabItem {
                        Label("Nutrition", systemImage: "fork.knife")
                    }
                    .tag(2)

                ArmoryView()
                    .tabItem {
                        Label("Exercises", systemImage: "dumbbell.fill")
                    }
                    .tag(3)

                RebirthView()
                    .tabItem {
                        Label("Rebirth", systemImage: "figure.strengthtraining.traditional")
                    }
                    .tag(4)
            }
            .tint(SSRTheme.vitaRayBright)
            .preferredColorScheme(.dark)
            .environmentObject(store)
            .task {
                await store.refreshFromSupabase()
            }
        }
    }
}
