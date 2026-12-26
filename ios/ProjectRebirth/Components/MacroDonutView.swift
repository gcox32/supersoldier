import SwiftUI

enum MacroKind: String, CaseIterable, Identifiable {
    case protein
    case carbs
    case fat

    var id: String { rawValue }

    var label: String {
        switch self {
        case .protein: return "PROTEIN"
        case .carbs: return "CARBS"
        case .fat: return "FAT"
        }
    }

    var color: Color {
        switch self {
        case .protein: return SSRTheme.vitaRayBright
        case .carbs: return SSRTheme.brassBright
        case .fat: return SSRTheme.success
        }
    }

    var kcalPerGram: Double {
        switch self {
        case .protein, .carbs: return 4
        case .fat: return 9
        }
    }

    func grams(in totals: DailyMacroTotals) -> Double {
        switch self {
        case .protein: return totals.proteinG
        case .carbs: return totals.carbsG
        case .fat: return totals.fatG
        }
    }

    func grams(in entry: FoodLogEntry) -> Double {
        switch self {
        case .protein: return entry.proteinG
        case .carbs: return entry.carbsG
        case .fat: return entry.fatG
        }
    }

    func targetGrams(in targets: ComputedNutritionTargets) -> Int {
        switch self {
        case .protein: return targets.targetProteinG
        case .carbs: return targets.targetCarbsG
        case .fat: return targets.targetFatG
        }
    }
}

private struct DonutSegment: Identifiable {
    let kind: MacroKind
    let start: Double // 0 ... 1
    let end: Double   // 0 ... 1
    let kcal: Double
    var id: String { kind.id }
}

private struct MacroContributor: Identifiable {
    let id: String
    let name: String
    let grams: Double
    let kcal: Double
}

struct MacroDonutView: View {
    let totals: DailyMacroTotals
    let targets: ComputedNutritionTargets
    var entries: [FoodLogEntry] = []
    var interactive: Bool = false

    @State private var selectedMacro: MacroKind? = nil

    private var ringSize: CGFloat { interactive ? 128 : 88 }
    private var baseLineWidth: CGFloat { interactive ? 14 : 10 }

    private var macroKcalTotal: Double {
        max(0, totals.proteinG * 4) + max(0, totals.carbsG * 4) + max(0, totals.fatG * 9)
    }

    private var segments: [DonutSegment] {
        let targetKcal = Double(max(1, targets.targetKcal))
        let denom = max(targetKcal, macroKcalTotal)
        guard denom > 0 else { return [] }

        let raw: [(MacroKind, Double)] = MacroKind.allCases.compactMap { kind in
            let kcal = max(0, kind.grams(in: totals) * kind.kcalPerGram)
            return kcal > 0.1 ? (kind, kcal) : nil
        }

        let gap: Double = raw.count > 1 ? 0.008 : 0
        var cursor: Double = 0
        var result: [DonutSegment] = []

        for (kind, kcal) in raw {
            let span = min(1.0 - cursor, kcal / denom)
            let inset = span > gap * 1.6 ? gap / 2 : 0
            let start = cursor + inset
            let end = max(start + 0.002, cursor + span - inset)
            result.append(DonutSegment(kind: kind, start: start, end: min(1.0, end), kcal: kcal))
            cursor += span
        }
        return result
    }

    private var contributorsForSelected: [MacroContributor] {
        guard let macro = selectedMacro else { return [] }
        var grouped: [String: (grams: Double, kcal: Double)] = [:]
        for entry in entries {
            let g = macro.grams(in: entry)
            guard g > 0.2 else { continue }
            let current = grouped[entry.displayName] ?? (0, 0)
            grouped[entry.displayName] = (current.grams + g, current.kcal + entry.kcal)
        }
        return grouped
            .map { MacroContributor(id: $0.key, name: $0.key, grams: $0.value.grams, kcal: $0.value.kcal) }
            .sorted { $0.grams > $1.grams }
    }

    private func pctOfKcal(for macro: MacroKind) -> Int {
        guard macroKcalTotal > 0 else { return 0 }
        let kcal = max(0, macro.grams(in: totals) * macro.kcalPerGram)
        return Int(((kcal / macroKcalTotal) * 100).rounded())
    }

    private func toggleSelection(_ macro: MacroKind) {
        guard interactive else { return }
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        withAnimation(.spring(response: 0.26, dampingFraction: 0.82)) {
            selectedMacro = (selectedMacro == macro) ? nil : macro
        }
    }

    private func handleRingTap(at location: CGPoint) {
        guard interactive else { return }
        let center = CGPoint(x: ringSize / 2, y: ringSize / 2)
        let dx = location.x - center.x
        let dy = location.y - center.y
        let distance = hypot(dx, dy)
        let innerRadius = (ringSize / 2) - baseLineWidth - 8

        // Tapping center resets back to Calories overview
        if distance < innerRadius {
            if selectedMacro != nil {
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
                withAnimation(.spring(response: 0.26, dampingFraction: 0.82)) {
                    selectedMacro = nil
                }
            }
            return
        }

        // Clockwise fraction starting from 12 o'clock (0 ... 1)
        var angle = atan2(dy, dx) + .pi / 2
        if angle < 0 { angle += 2 * .pi }
        let fraction = angle / (2 * .pi)

        if let hit = segments.first(where: { fraction >= $0.start - 0.015 && fraction <= $0.end + 0.015 }) {
            toggleSelection(hit.kind)
        } else if selectedMacro != nil {
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
            withAnimation(.spring(response: 0.26, dampingFraction: 0.82)) {
                selectedMacro = nil
            }
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: interactive ? 12 : 0) {
            HStack(alignment: .center, spacing: interactive ? 16 : 14) {
                donutRing
                macroRows
            }

            if interactive, let macro = selectedMacro {
                Divider().overlay(SSRTheme.border)
                contributorBreakdown(for: macro)
                    .transition(.opacity.combined(with: .move(edge: .top)))
            }
        }
    }

    private var donutRing: some View {
        let ring = ZStack {
            // Unconsumed calorie track
            Circle()
                .stroke(SSRTheme.bgPrimary, lineWidth: baseLineWidth)

            // Macro arcs
            ForEach(segments) { seg in
                let isSelected = selectedMacro == seg.kind
                let isDimmed = selectedMacro != nil && !isSelected
                Circle()
                    .trim(from: seg.start, to: seg.end)
                    .stroke(
                        seg.kind.color,
                        style: StrokeStyle(
                            lineWidth: isSelected ? baseLineWidth + 3 : baseLineWidth,
                            lineCap: .butt
                        )
                    )
                    .rotationEffect(.degrees(-90))
                    .opacity(isDimmed ? 0.28 : 1.0)
                    .shadow(
                        color: isSelected ? seg.kind.color.opacity(0.45) : .clear,
                        radius: isSelected ? 6 : 0
                    )
            }

            centerReadout
        }
        .frame(width: ringSize, height: ringSize)
        .padding(interactive ? 3 : 1)

        return Group {
            if interactive {
                ring
                    .contentShape(Circle())
                    .gesture(
                        SpatialTapGesture()
                            .onEnded { value in
                                handleRingTap(at: value.location)
                            }
                    )
            } else {
                ring
            }
        }
    }

    @ViewBuilder
    private var centerReadout: some View {
        if interactive, let macro = selectedMacro {
            let consumed = Int(macro.grams(in: totals).rounded())
            let target = macro.targetGrams(in: targets)
            let diff = target - consumed
            VStack(spacing: 1) {
                Text("\(consumed)g")
                    .font(.system(size: 19, weight: .black, design: .monospaced))
                    .foregroundStyle(macro.color)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                Text("OF \(target)G")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(SSRTheme.textMuted)
                Text(diff >= 0 ? "\(diff)G LEFT" : "+\(-diff)G OVER")
                    .font(.system(size: 8, weight: .bold, design: .monospaced))
                    .foregroundStyle(diff >= 0 ? SSRTheme.textSecondary : SSRTheme.crimsonBright)
            }
            .padding(.horizontal, 8)
        } else {
            let diff = targets.targetKcal - totals.kcal
            VStack(spacing: 1) {
                Text("\(totals.kcal)")
                    .font(.system(size: interactive ? 20 : 15, weight: .black, design: .monospaced))
                    .foregroundStyle(diff < 0 ? SSRTheme.crimsonBright : SSRTheme.textPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                Text("/ \(targets.targetKcal)")
                    .font(.system(size: interactive ? 9 : 8, weight: .bold, design: .monospaced))
                    .foregroundStyle(SSRTheme.textMuted)
                Text(interactive ? (diff >= 0 ? "\(diff) LEFT" : "+\(-diff) OVER") : "KCAL")
                    .font(.system(size: interactive ? 8 : 7, weight: .bold, design: .monospaced))
                    .foregroundStyle(diff < 0 ? SSRTheme.crimsonBright : SSRTheme.textSecondary)
            }
            .padding(.horizontal, 6)
        }
    }

    private var macroRows: some View {
        VStack(spacing: interactive ? 8 : 6) {
            ForEach(MacroKind.allCases) { macro in
                let consumed = macro.grams(in: totals)
                let target = max(1, macro.targetGrams(in: targets))
                let fraction = min(1.0, max(0.0, consumed / Double(target)))
                let isSelected = selectedMacro == macro
                let isDimmed = selectedMacro != nil && !isSelected

                let rowBody = VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 5) {
                        Circle()
                            .fill(macro.color)
                            .frame(width: 6, height: 6)
                        Text(macro.label)
                            .font(.system(size: interactive ? 10 : 9, weight: .bold, design: .monospaced))
                            .foregroundStyle(isSelected ? macro.color : SSRTheme.textSecondary)
                        if interactive && macroKcalTotal > 0 {
                            Text("\(pctOfKcal(for: macro))%")
                                .font(.system(size: 9, design: .monospaced))
                                .foregroundStyle(SSRTheme.textMuted)
                        }
                        Spacer(minLength: 4)
                        Text("\(Int(consumed.rounded()))/\(target)g")
                            .font(.system(size: interactive ? 11 : 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.textPrimary)
                            .lineLimit(1)
                    }

                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            Capsule().fill(SSRTheme.bgPrimary)
                            Capsule()
                                .fill(macro.color)
                                .frame(width: geo.size.width * fraction)
                        }
                    }
                    .frame(height: interactive ? 4 : 3)
                }
                .padding(.horizontal, interactive ? 8 : 0)
                .padding(.vertical, interactive ? 5 : 0)
                .background(
                    interactive && isSelected
                        ? macro.color.opacity(0.12)
                        : Color.clear
                )
                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                        .stroke(
                            interactive && isSelected ? macro.color.opacity(0.45) : Color.clear,
                            lineWidth: 1
                        )
                )
                .opacity(isDimmed ? 0.55 : 1.0)

                if interactive {
                    Button {
                        toggleSelection(macro)
                    } label: {
                        rowBody
                    }
                    .buttonStyle(.plain)
                } else {
                    rowBody
                }
            }
        }
        .frame(maxWidth: .infinity)
    }

    private func contributorBreakdown(for macro: MacroKind) -> some View {
        let items = contributorsForSelected
        let totalMacroG = max(0.1, macro.grams(in: totals))

        return VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text("TOP \(macro.label) SOURCES")
                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                    .tracking(1.1)
                    .foregroundStyle(macro.color)
                Spacer()
                Button {
                    withAnimation(.spring(response: 0.26, dampingFraction: 0.82)) {
                        selectedMacro = nil
                    }
                } label: {
                    Text("ALL MACROS")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.textMuted)
                }
                .buttonStyle(.plain)
            }

            if items.isEmpty {
                Text("No \(macro.label.lowercased()) logged yet for this day.")
                    .font(.system(size: 11, design: .monospaced))
                    .foregroundStyle(SSRTheme.textMuted)
                    .padding(.vertical, 2)
            } else {
                ForEach(items.prefix(4)) { item in
                    let share = Int(((item.grams / totalMacroG) * 100).rounded())
                    HStack(spacing: 8) {
                        Text(item.name)
                            .font(.caption.weight(.medium))
                            .foregroundStyle(SSRTheme.textPrimary)
                            .lineLimit(1)
                        Spacer()
                        Text("\(Int(item.grams.rounded()))g")
                            .font(.system(size: 11, weight: .bold, design: .monospaced))
                            .foregroundStyle(macro.color)
                        Text("\(share)%")
                            .font(.system(size: 10, design: .monospaced))
                            .foregroundStyle(SSRTheme.textMuted)
                            .frame(width: 30, alignment: .trailing)
                    }
                }
            }
        }
    }
}
