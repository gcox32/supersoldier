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

    private var selectedMuscleLabel: String {
        if selectedMuscle == "all" { return "All" }
        return MuscleGroup(rawValue: selectedMuscle)?.label ?? "All"
    }

    private func count(for muscle: String) -> Int {
        if muscle == "all" { return store.data.exercises.count }
        return store.data.exercises.filter { $0.muscleGroup == muscle }.count
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 8) {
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

                Menu {
                    Button {
                        selectedMuscle = "all"
                    } label: {
                        Label("All Muscles (\(count(for: "all")))", systemImage: selectedMuscle == "all" ? "checkmark" : "")
                    }
                    Divider()
                    ForEach(MuscleGroup.allCases) { m in
                        Button {
                            selectedMuscle = m.rawValue
                        } label: {
                            Label("\(m.label) (\(count(for: m.rawValue)))", systemImage: selectedMuscle == m.rawValue ? "checkmark" : "")
                        }
                    }
                } label: {
                    let isFiltered = selectedMuscle != "all"
                    HStack(spacing: 5) {
                        Text(selectedMuscleLabel)
                            .font(.subheadline.weight(.medium))
                            .lineLimit(1)
                        Image(systemName: "chevron.up.chevron.down")
                            .font(.system(size: 10, weight: .semibold))
                    }
                    .foregroundStyle(isFiltered ? SSRTheme.vitaRayBright : SSRTheme.textSecondary)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 9)
                    .background(isFiltered ? SSRTheme.vitaRayDim : SSRTheme.bgSecondary)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .stroke(isFiltered ? SSRTheme.vitaRay.opacity(0.45) : SSRTheme.border, lineWidth: 1)
                    )
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)
            .padding(.bottom, 6)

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
}
