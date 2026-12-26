import SwiftUI

struct ArmoryView: View {
    @EnvironmentObject var store: SSRStore
    @State private var searchText = ""
    @State private var selectedMuscle: String = "all"
    @State private var inspected: Exercise? = nil

    private var filtered: [Exercise] {
        store.data.exercises.filter { ex in
            if selectedMuscle != "all" && ex.muscleGroup != selectedMuscle { return false }
            if searchText.isEmpty { return true }
            let q = searchText.lowercased()
            return ex.name.lowercased().contains(q)
                || ex.muscleGroup.lowercased().contains(q)
                || ex.equipment.lowercased().contains(q)
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 8) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 13))
                    .foregroundStyle(SSRTheme.textMuted)
                TextField("Search exercises...", text: $searchText)
                    .font(.subheadline)
                    .foregroundStyle(SSRTheme.textPrimary)
                    .autocorrectionDisabled()
                if !searchText.isEmpty {
                    Button {
                        searchText = ""
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 14))
                            .foregroundStyle(SSRTheme.textMuted)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 9)
            .background(SSRTheme.bgSecondary)
            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .stroke(SSRTheme.border, lineWidth: 1)
            )
            .padding(.horizontal, 16)
            .padding(.top, 8)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    filterChip(id: "all", label: "All")
                    ForEach(MuscleGroup.allCases) { m in
                        filterChip(id: m.rawValue, label: m.label)
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 10)
            }

            List(filtered) { ex in
                Button {
                    inspected = ex
                } label: {
                    HStack {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(ex.name)
                                .font(.headline)
                                .foregroundStyle(SSRTheme.textPrimary)
                            Text("\(ex.muscleLabel) · \(ex.equipmentLabel)")
                                .font(.system(size: 11, design: .monospaced))
                                .foregroundStyle(SSRTheme.textMuted)
                        }
                        Spacer()
                        if ex.videoUrl != nil {
                            Label("CLIP", systemImage: "film.fill")
                                .font(.system(size: 10, weight: .bold, design: .monospaced))
                                .foregroundStyle(SSRTheme.vitaRayBright)
                                .padding(.horizontal, 7)
                                .padding(.vertical, 3)
                                .background(SSRTheme.vitaRayDim)
                                .clipShape(RoundedRectangle(cornerRadius: 5))
                        }
                        Image(systemName: "chevron.right")
                            .font(.caption)
                            .foregroundStyle(SSRTheme.textMuted)
                    }
                    .padding(.vertical, 4)
                }
                .listRowBackground(SSRTheme.bgCard)
            }
            .listStyle(.insetGrouped)
            .scrollContentBackground(.hidden)
        }
        .background(SSRTheme.bgPrimary.ignoresSafeArea())
        .sheet(item: $inspected) { ex in
            ExerciseBriefingSheet(exercise: ex)
        }
    }

    private func filterChip(id: String, label: String) -> some View {
        let active = selectedMuscle == id
        return Button {
            withAnimation(.easeInOut(duration: 0.15)) {
                selectedMuscle = id
            }
        } label: {
            Text(label)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(active ? SSRTheme.bgPrimary : SSRTheme.textSecondary)
                .padding(.horizontal, 12)
                .padding(.vertical, 6)
                .background(active ? SSRTheme.vitaRay : SSRTheme.bgCard)
                .clipShape(Capsule())
                .overlay(Capsule().stroke(active ? .clear : SSRTheme.border))
        }
    }
}
