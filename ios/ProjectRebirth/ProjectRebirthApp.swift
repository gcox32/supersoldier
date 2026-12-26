import SwiftUI

@main
struct ProjectRebirthApp: App {
    @StateObject private var store = SSRStore()
    @State private var selectedTab = 0
    @State private var pendingTemplate: WorkoutTemplate? = nil
    @State private var scrollToRebirthTiers = false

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
                    },
                    onOpenProgressionTiers: {
                        scrollToRebirthTiers = true
                        selectedTab = 3
                    }
                )
                .tabItem {
                    Label("Home", image: "TabHome")
                }
                .tag(0)

                TrainView(pendingTemplate: $pendingTemplate)
                    .tabItem {
                        Label("Train", image: "TabTrain")
                    }
                    .tag(1)

                NutritionView()
                    .tabItem {
                        Label("Nutrition", image: "TabNutrition")
                    }
                    .tag(2)

                RebirthView(
                    onOpenTab: { tab in
                        selectedTab = tab
                    },
                    scrollToTiers: $scrollToRebirthTiers
                )
                .tabItem {
                    Label("Body", image: "TabRebirth")
                }
                .tag(3)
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
