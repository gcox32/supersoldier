import SwiftUI

struct NutritionView: View {
    @EnvironmentObject var store: SSRStore

    enum SubTab: String, CaseIterable {
        case log = "Daily Log"
        case library = "Food DB"
        case targets = "Targets"
    }

    @State private var subTab: SubTab = .log
    @State private var selectedDate: Date = Date()

    // Quick-Add Autocomplete State
    @FocusState private var quickSearchFocused: Bool
    @FocusState private var quickQtyFocused: Bool
    @State private var searchQuery = ""
    @State private var selectedCandidate: AutocompleteCandidate? = nil
    @State private var portionQty = "1"
    @State private var selectedServingId = ""
    @State private var mealSlot: MealSlot = MealSlot.defaultForTimeOfDay()
    @State private var userSelectedMealSlot = false
    @State private var explodeMeal = false
    @State private var showQuickMacroSheet = false
    @State private var showNewFoodSheet = false
    @State private var showNewMealSheet = false
    @State private var showBarcodeSheet = false
    @State private var captureMode: FoodCaptureSheet.Mode? = nil

    // Food DB Filter, Pagination & Edit/Delete State
    private let mealPageSize = 10
    private let foodPageSize = 25
    @State private var librarySearch = ""
    @State private var mealsLimit = 10
    @State private var foodsLimit = 25
    @State private var editingFood: FoodItem? = nil
    @State private var editingMeal: CompositeMeal? = nil
    @State private var editingLogEntry: FoodLogEntry? = nil
    @State private var openLibraryRowId: String? = nil

    private var dateKey: String { dayKey(for: selectedDate) }
    private var isToday: Bool { dateKey == dayKey(for: Date()) }

    private var foodsById: [String: FoodItem] {
        Dictionary(uniqueKeysWithValues: store.data.foods.map { ($0.id, $0) })
    }

    private var biometricSummary: BiometricSummary {
        BiometricsEngine.computeSummary(
            readings: store.data.biometricReadings,
            targets: store.data.biometricTargets,
            sessions: store.data.sessions,
            exercises: store.data.exercises
        )
    }

    private var trainingDay: Bool {
        NutritionEngine.isTrainingDay(
            dateKey: dateKey,
            scheduled: store.data.scheduledWorkouts,
            sessions: store.data.sessions
        )
    }

    private var resolvedTargetsInfo: (targets: ComputedNutritionTargets, isSnapshot: Bool) {
        let live = NutritionEngine.calculateTargets(
            profile: store.data.nutritionProfile,
            biometricSummary: biometricSummary,
            sex: store.data.biometricTargets.sex,
            isTrainingDay: trainingDay
        )
        return NutritionEngine.resolveTargets(
            for: dateKey,
            snapshots: store.data.dailyNutritionTargets,
            liveTargets: live
        )
    }

    private var computedTargets: ComputedNutritionTargets {
        resolvedTargetsInfo.targets
    }

    private var dayEntries: [FoodLogEntry] {
        store.data.foodLog.filter { $0.loggedDate == dateKey }
    }

    private var dayTotals: DailyMacroTotals {
        NutritionEngine.sumMacros(dayEntries)
    }

    private var autocompleteResults: [AutocompleteCandidate] {
        guard selectedCandidate == nil else { return [] }
        return NutritionEngine.searchFoodsAndMeals(
            query: searchQuery,
            foods: store.data.foods,
            meals: store.data.meals,
            limit: searchQuery.isEmpty ? 6 : 8
        )
    }

    private var activeServingOptions: [ServingOption] {
        guard let food = selectedCandidate?.food else { return [] }
        return NutritionEngine.servingOptions(for: food)
    }

    private var livePreview: (macros: ResolvedMacros, unitLabel: String)? {
        guard let c = selectedCandidate, let qty = Double(portionQty), qty > 0 else { return nil }
        if let food = c.food {
            let opt = activeServingOptions.first(where: { $0.id == selectedServingId }) ?? activeServingOptions.first
            guard let opt else { return nil }
            return (NutritionEngine.macros(for: food, gramWeight: qty * opt.gramWeight), opt.label)
        }
        if let meal = c.meal {
            return (NutritionEngine.macros(for: meal, foodsById: foodsById, servingsEaten: qty), qty == 1 ? "serving" : "servings")
        }
        return nil
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                Picker("Section", selection: $subTab) {
                    ForEach(SubTab.allCases, id: \.self) { t in
                        Text(t.rawValue).tag(t)
                    }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal, 16)
                .padding(.top, 12)
                .padding(.bottom, 6)

                switch subTab {
                case .log:
                    ScrollViewReader { proxy in
                        ScrollView {
                            VStack(alignment: .leading, spacing: 16) {
                                dailyLogSection
                            }
                            .padding(16)
                            .padding(.bottom, (quickSearchFocused || quickQtyFocused) ? 180 : 0)
                        }
                        .refreshable {
                            await store.refreshFromSupabase()
                        }
                        .onChange(of: quickSearchFocused) { _, focused in
                            guard focused else { return }
                            DispatchQueue.main.asyncAfter(deadline: .now() + 0.18) {
                                withAnimation(.easeOut(duration: 0.25)) {
                                    proxy.scrollTo("quick-log-card", anchor: .top)
                                }
                            }
                        }
                        .onChange(of: quickQtyFocused) { _, focused in
                            guard focused else { return }
                            DispatchQueue.main.asyncAfter(deadline: .now() + 0.18) {
                                withAnimation(.easeOut(duration: 0.25)) {
                                    proxy.scrollTo("quick-log-card", anchor: .top)
                                }
                            }
                        }
                    }
                case .library:
                    foodLibrarySection
                case .targets:
                    ScrollView {
                        VStack(alignment: .leading, spacing: 16) {
                            targetsSection
                        }
                        .padding(16)
                    }
                    .refreshable {
                        await store.refreshFromSupabase()
                    }
                }
            }
            .background(SSRTheme.bgPrimary.ignoresSafeArea())
            .navigationTitle("Nutrition")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Button {
                            captureMode = .dictate
                        } label: {
                            Label("Dictate Meal", systemImage: "mic.fill")
                        }
                        Button {
                            captureMode = .photo
                        } label: {
                            Label("Meal Photo", systemImage: "camera.fill")
                        }
                        Button {
                            showBarcodeSheet = true
                        } label: {
                            Label("Scan Barcode", systemImage: "barcode.viewfinder")
                        }
                        Divider()
                        Button {
                            showQuickMacroSheet = true
                        } label: {
                            Label("Quick Macro Entry", systemImage: "bolt.fill")
                        }
                        Button {
                            showNewFoodSheet = true
                        } label: {
                            Label("Add Custom Food", systemImage: "plus.circle")
                        }
                        Button {
                            showNewMealSheet = true
                        } label: {
                            Label("Build Saved Meal", systemImage: "square.stack.3d.up")
                        }
                    } label: {
                        Image(systemName: "plus.circle.fill")
                            .foregroundStyle(SSRTheme.vitaRayBright)
                    }
                }
            }
            .ssrKeyboardDoneToolbar()
            .onAppear {
                if !userSelectedMealSlot {
                    mealSlot = MealSlot.defaultForTimeOfDay()
                }
            }
            .sheet(isPresented: $showQuickMacroSheet) {
                QuickMacroSheet(dateKey: dateKey, defaultSlot: userSelectedMealSlot ? mealSlot : MealSlot.defaultForTimeOfDay())
            }
            .sheet(isPresented: $showNewFoodSheet) {
                FoodEditorSheet(existing: nil)
            }
            .sheet(item: $editingFood) { food in
                FoodEditorSheet(existing: food)
            }
            .sheet(isPresented: $showNewMealSheet) {
                MealEditorSheet(existing: nil)
            }
            .sheet(item: $editingMeal) { meal in
                MealEditorSheet(existing: meal)
            }
            .sheet(item: $editingLogEntry) { entry in
                FoodLogEntryEditorSheet(entry: entry)
            }
            .sheet(isPresented: $showBarcodeSheet) {
                BarcodeScannerSheet(dateKey: dateKey, defaultSlot: userSelectedMealSlot ? mealSlot : MealSlot.defaultForTimeOfDay())
            }
            .sheet(item: Binding(
                get: { captureMode.map { CaptureModeBox(mode: $0) } },
                set: { captureMode = $0?.mode }
            )) { box in
                FoodCaptureSheet(initialMode: box.mode, dateKey: dateKey, defaultSlot: userSelectedMealSlot ? mealSlot : MealSlot.defaultForTimeOfDay())
            }
        }
    }

    // MARK: - Daily Log Section

    @ViewBuilder
    private var dailyLogSection: some View {
        // Date Bar
        HStack {
            Button {
                selectedDate = Calendar.current.date(byAdding: .day, value: -1, to: selectedDate) ?? selectedDate
            } label: {
                Image(systemName: "chevron.left")
                    .foregroundStyle(SSRTheme.textSecondary)
                    .padding(6)
            }
            .buttonStyle(.plain)

            Spacer()
            VStack(spacing: 2) {
                Text(isToday ? "TODAY · \(dateKey)" : dateKey)
                    .font(.system(size: 12, weight: .bold, design: .monospaced))
                    .foregroundStyle(SSRTheme.textPrimary)
                if resolvedTargetsInfo.isSnapshot {
                    Text("SNAPSHOT (\(String(format: "%.1f", computedTargets.weightLbsUsed)) LB)")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.brassBright)
                } else if trainingDay {
                    Text("TRAINING DAY\(computedTargets.trainingDayDeltaKcal > 0 ? " +\(computedTargets.trainingDayDeltaKcal) KCAL" : "")")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.vitaRayBright)
                }
            }
            Spacer()

            Button {
                selectedDate = Calendar.current.date(byAdding: .day, value: 1, to: selectedDate) ?? selectedDate
            } label: {
                Image(systemName: "chevron.right")
                    .foregroundStyle(SSRTheme.textSecondary)
                    .padding(6)
            }
            .buttonStyle(.plain)

            Button {
                let yesterday = Calendar.current.date(byAdding: .day, value: -1, to: selectedDate) ?? selectedDate
                Task {
                    let count = await store.copyFoodLog(from: dayKey(for: yesterday), to: dateKey)
                    if count > 0 {
                        UINotificationFeedbackGenerator().notificationOccurred(.success)
                    }
                }
            } label: {
                Image(systemName: "doc.on.doc")
                    .font(.caption)
                    .foregroundStyle(SSRTheme.brassBright)
                    .padding(6)
            }
            .buttonStyle(.plain)
        }
        .ssrCard()

        // Interactive Macro Donut HUD
        MacroDonutView(
            totals: dayTotals,
            targets: computedTargets,
            entries: dayEntries,
            interactive: true
        )
        .ssrCard()

        // Autocomplete Quick-Add Card
        VStack(alignment: .leading, spacing: 10) {
            Label("QUICK LOG", systemImage: "magnifyingglass")
                .font(.system(size: 11, weight: .bold, design: .monospaced))
                .foregroundStyle(SSRTheme.vitaRayBright)

            HStack {
                TextField("Search foods, aliases (pb, whey), meals...", text: $searchQuery)
                    .textFieldStyle(.plain)
                    .font(.subheadline)
                    .foregroundStyle(SSRTheme.textPrimary)
                    .focused($quickSearchFocused)
                    .onChange(of: searchQuery) { _, newVal in
                        if selectedCandidate != nil && newVal != selectedCandidate?.name {
                            selectedCandidate = nil
                        }
                    }
                if !searchQuery.isEmpty {
                    Button {
                        searchQuery = ""
                        selectedCandidate = nil
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .foregroundStyle(SSRTheme.textMuted)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(10)
            .background(SSRTheme.bgPrimary)
            .clipShape(RoundedRectangle(cornerRadius: 8))
            .overlay(RoundedRectangle(cornerRadius: 8).stroke(SSRTheme.border, lineWidth: 1))

            if let candidate = selectedCandidate {
                let activeServingLabel = activeServingOptions.first(where: { $0.id == selectedServingId })?.label
                    ?? activeServingOptions.first?.label
                    ?? "Serving"

                VStack(alignment: .leading, spacing: 12) {
                    if candidate.kind == .food {
                        HStack(alignment: .bottom, spacing: 10) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("QTY")
                                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                                    .tracking(0.6)
                                    .foregroundStyle(SSRTheme.textMuted)
                                TextField("1", text: $portionQty)
                                    .keyboardType(.decimalPad)
                                    .font(.system(size: 14, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.textPrimary)
                                    .multilineTextAlignment(.center)
                                    .focused($quickQtyFocused)
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 9)
                                    .frame(width: 76)
                                    .background(SSRTheme.bgPrimary)
                                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                                            .stroke(quickQtyFocused ? SSRTheme.vitaRayBright : SSRTheme.border, lineWidth: 1)
                                    )
                            }

                            VStack(alignment: .leading, spacing: 4) {
                                Text("PORTION")
                                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                                    .tracking(0.6)
                                    .foregroundStyle(SSRTheme.textMuted)
                                Menu {
                                    ForEach(activeServingOptions) { opt in
                                        Button {
                                            selectedServingId = opt.id
                                        } label: {
                                            Label(opt.label, systemImage: selectedServingId == opt.id ? "checkmark" : "")
                                        }
                                    }
                                } label: {
                                    HStack(spacing: 6) {
                                        Text(activeServingLabel)
                                            .font(.subheadline.weight(.medium))
                                            .foregroundStyle(SSRTheme.textPrimary)
                                            .lineLimit(1)
                                            .truncationMode(.tail)
                                        Spacer(minLength: 4)
                                        Image(systemName: "chevron.up.chevron.down")
                                            .font(.system(size: 11, weight: .semibold))
                                            .foregroundStyle(SSRTheme.textMuted)
                                    }
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 9)
                                    .frame(maxWidth: .infinity)
                                    .background(SSRTheme.bgPrimary)
                                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                                            .stroke(SSRTheme.border, lineWidth: 1)
                                    )
                                }
                            }
                            .frame(maxWidth: .infinity)
                        }

                        VStack(alignment: .leading, spacing: 4) {
                            Text("MEAL SLOT")
                                .font(.system(size: 9, weight: .bold, design: .monospaced))
                                .tracking(0.6)
                                .foregroundStyle(SSRTheme.textMuted)
                            Menu {
                                ForEach(MealSlot.allCases) { s in
                                    Button {
                                        mealSlot = s
                                        userSelectedMealSlot = true
                                    } label: {
                                        Label(s.label, systemImage: mealSlot == s ? "checkmark" : "")
                                    }
                                }
                            } label: {
                                HStack(spacing: 6) {
                                    Text(mealSlot.label)
                                        .font(.subheadline.weight(.semibold))
                                        .foregroundStyle(SSRTheme.vitaRayBright)
                                        .lineLimit(1)
                                    Spacer(minLength: 4)
                                    Image(systemName: "chevron.up.chevron.down")
                                        .font(.system(size: 11, weight: .semibold))
                                        .foregroundStyle(SSRTheme.textMuted)
                                }
                                .padding(.horizontal, 10)
                                .padding(.vertical, 9)
                                .frame(maxWidth: .infinity)
                                .background(SSRTheme.bgPrimary)
                                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                                        .stroke(SSRTheme.border, lineWidth: 1)
                                )
                            }
                        }
                    } else {
                        HStack(alignment: .bottom, spacing: 10) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("SERVINGS")
                                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                                    .tracking(0.6)
                                    .foregroundStyle(SSRTheme.textMuted)
                                TextField("1", text: $portionQty)
                                    .keyboardType(.decimalPad)
                                    .font(.system(size: 14, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.textPrimary)
                                    .multilineTextAlignment(.center)
                                    .focused($quickQtyFocused)
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 9)
                                    .frame(width: 84)
                                    .background(SSRTheme.bgPrimary)
                                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                                            .stroke(quickQtyFocused ? SSRTheme.vitaRayBright : SSRTheme.border, lineWidth: 1)
                                    )
                            }

                            VStack(alignment: .leading, spacing: 4) {
                                Text("MEAL SLOT")
                                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                                    .tracking(0.6)
                                    .foregroundStyle(SSRTheme.textMuted)
                                Menu {
                                    ForEach(MealSlot.allCases) { s in
                                        Button {
                                            mealSlot = s
                                            userSelectedMealSlot = true
                                        } label: {
                                            Label(s.label, systemImage: mealSlot == s ? "checkmark" : "")
                                        }
                                    }
                                } label: {
                                    HStack(spacing: 6) {
                                        Text(mealSlot.label)
                                            .font(.subheadline.weight(.semibold))
                                            .foregroundStyle(SSRTheme.vitaRayBright)
                                            .lineLimit(1)
                                        Spacer(minLength: 4)
                                        Image(systemName: "chevron.up.chevron.down")
                                            .font(.system(size: 11, weight: .semibold))
                                            .foregroundStyle(SSRTheme.textMuted)
                                    }
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 9)
                                    .frame(maxWidth: .infinity)
                                    .background(SSRTheme.bgPrimary)
                                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                                            .stroke(SSRTheme.border, lineWidth: 1)
                                    )
                                }
                            }
                            .frame(maxWidth: .infinity)
                        }

                        Toggle("Explode into individual ingredients", isOn: $explodeMeal)
                            .font(.caption)
                            .tint(SSRTheme.vitaRay)
                    }

                    if let preview = livePreview {
                        Divider().overlay(SSRTheme.border)

                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                Text("\(preview.macros.kcal) kcal")
                                    .font(.system(size: 13, weight: .black, design: .monospaced))
                                    .foregroundStyle(SSRTheme.brassBright)
                                Spacer()
                                Text("P \(String(format: "%.0f", preview.macros.proteinG))g · C \(String(format: "%.0f", preview.macros.carbsG))g · F \(String(format: "%.0f", preview.macros.fatG))g")
                                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.textSecondary)
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.85)
                            }

                            Button {
                                quickQtyFocused = false
                                Task { await logSelectedCandidate() }
                            } label: {
                                Text(candidate.kind == .meal ? "LOG MEAL" : "LOG FOOD")
                                    .font(.system(size: 12, weight: .black, design: .monospaced))
                                    .foregroundStyle(SSRTheme.bgPrimary)
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 10)
                                    .background(SSRTheme.vitaRayBright)
                                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(12)
                .background(SSRTheme.vitaRayDim.opacity(0.25))
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .stroke(SSRTheme.vitaRay.opacity(0.35), lineWidth: 1)
                )
                .onChange(of: quickQtyFocused) { _, isFocused in
                    guard isFocused else { return }
                    DispatchQueue.main.async {
                        UIApplication.shared.sendAction(#selector(UIResponder.selectAll(_:)), to: nil, from: nil, for: nil)
                    }
                }
            } else if !autocompleteResults.isEmpty {
                VStack(spacing: 6) {
                    ForEach(autocompleteResults) { c in
                        Button {
                            selectCandidate(c)
                        } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    HStack(spacing: 6) {
                                        Text(c.name)
                                            .font(.subheadline.weight(.semibold))
                                            .foregroundStyle(SSRTheme.textPrimary)
                                        if c.kind == .meal {
                                            Text("MEAL")
                                                .font(.system(size: 8, weight: .bold, design: .monospaced))
                                                .foregroundStyle(SSRTheme.brassBright)
                                                .padding(.horizontal, 5)
                                                .padding(.vertical, 2)
                                                .background(SSRTheme.brassDim)
                                                .clipShape(RoundedRectangle(cornerRadius: 4))
                                        }
                                    }
                                    Text(c.subtitle)
                                        .font(.system(size: 10, design: .monospaced))
                                        .foregroundStyle(SSRTheme.textMuted)
                                }
                                Spacer()
                                VStack(alignment: .trailing, spacing: 2) {
                                    Text("\(c.previewKcal) kcal")
                                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                                        .foregroundStyle(SSRTheme.textPrimary)
                                    Text("P\(Int(c.previewProteinG)) C\(Int(c.previewCarbsG)) F\(Int(c.previewFatG))")
                                        .font(.system(size: 10, design: .monospaced))
                                        .foregroundStyle(SSRTheme.textSecondary)
                                }
                            }
                            .padding(.vertical, 6)
                            .padding(.horizontal, 8)
                            .background(SSRTheme.bgPrimary)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
        .ssrCard()
        .id("quick-log-card")

        // Meal Buckets
        ForEach(MealSlot.allCases) { slot in
            let items = dayEntries.filter { $0.mealSlot == slot.rawValue }
            let sub = NutritionEngine.sumMacros(items)
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(slot.label.uppercased())
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.brassBright)
                    Spacer()
                    Text("\(sub.kcal) kcal · P\(Int(sub.proteinG)) C\(Int(sub.carbsG)) F\(Int(sub.fatG))")
                        .font(.system(size: 10, design: .monospaced))
                        .foregroundStyle(SSRTheme.textSecondary)
                }

                if items.isEmpty {
                    Text("No items logged.")
                        .font(.caption2)
                        .foregroundStyle(SSRTheme.textMuted)
                } else {
                    ForEach(items) { entry in
                        HStack(spacing: 10) {
                            Button {
                                editingLogEntry = entry
                            } label: {
                                HStack {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(entry.displayName)
                                            .font(.subheadline.weight(.medium))
                                            .foregroundStyle(SSRTheme.textPrimary)
                                            .multilineTextAlignment(.leading)
                                        Text("\(formatQty(entry.quantity)) × \(entry.unitLabel)")
                                            .font(.system(size: 10, design: .monospaced))
                                            .foregroundStyle(SSRTheme.textMuted)
                                    }
                                    Spacer()
                                    VStack(alignment: .trailing, spacing: 2) {
                                        Text("\(Int(entry.kcal.rounded())) kcal")
                                            .font(.system(size: 11, weight: .bold, design: .monospaced))
                                            .foregroundStyle(SSRTheme.textPrimary)
                                        Text("P\(Int(entry.proteinG.rounded())) C\(Int(entry.carbsG.rounded())) F\(Int(entry.fatG.rounded()))")
                                            .font(.system(size: 10, design: .monospaced))
                                            .foregroundStyle(SSRTheme.textSecondary)
                                    }
                                    Image(systemName: "chevron.right")
                                        .font(.caption2)
                                        .foregroundStyle(SSRTheme.textMuted)
                                }
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)

                            Button(role: .destructive) {
                                Task { await store.deleteFoodLogEntry(id: entry.id) }
                            } label: {
                                Image(systemName: "trash")
                                    .font(.caption)
                                    .foregroundStyle(SSRTheme.textMuted)
                                    .padding(.leading, 4)
                            }
                            .buttonStyle(.plain)
                        }
                        .padding(.vertical, 4)
                    }
                }
            }
            .ssrCard()
        }
    }

    // MARK: - Food DB Section

    @ViewBuilder
    private var foodLibrarySection: some View {
        let q = librarySearch.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let filteredMeals = store.data.meals.filter { m in
            if q.isEmpty { return true }
            return m.name.lowercased().contains(q)
        }
        let filteredFoods = store.data.foods.filter { f in
            if q.isEmpty { return true }
            return f.name.lowercased().contains(q)
                || f.aliases.contains { $0.lowercased().contains(q) }
                || (f.brand?.lowercased().contains(q) ?? false)
        }
        let visibleMeals = Array(filteredMeals.prefix(mealsLimit))
        let visibleFoods = Array(filteredFoods.prefix(foodsLimit))
        let remainingMeals = max(0, filteredMeals.count - visibleMeals.count)
        let remainingFoods = max(0, filteredFoods.count - visibleFoods.count)

        VStack(spacing: 0) {
            HStack(spacing: 8) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 13))
                    .foregroundStyle(SSRTheme.textMuted)
                TextField("Filter meals, foods, or aliases...", text: $librarySearch)
                    .textFieldStyle(.plain)
                    .font(.subheadline)
                    .foregroundStyle(SSRTheme.textPrimary)
                    .autocorrectionDisabled()
                if !librarySearch.isEmpty {
                    Button {
                        librarySearch = ""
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
            .padding(.bottom, 6)

            ScrollView {
                LazyVStack(alignment: .leading, spacing: 14) {
                    HStack {
                        Text("SAVED MEALS (\(filteredMeals.count))")
                            .font(.system(size: 11, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.brassBright)
                        Spacer()
                        if remainingMeals > 0 {
                            Text("SHOWING \(visibleMeals.count) OF \(filteredMeals.count)")
                                .font(.system(size: 9, weight: .semibold, design: .monospaced))
                                .foregroundStyle(SSRTheme.textMuted)
                        }
                    }
                    .padding(.top, 4)

                    LazyVStack(spacing: 0) {
                        if visibleMeals.isEmpty {
                            Text(q.isEmpty ? "No saved meals yet." : "No matching saved meals.")
                                .font(.caption)
                                .foregroundStyle(SSRTheme.textMuted)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(14)
                        } else {
                            ForEach(Array(visibleMeals.enumerated()), id: \.element.id) { idx, meal in
                                let m = NutritionEngine.macros(for: meal, foodsById: foodsById, servingsEaten: 1)
                                SwipeToDeleteRow(
                                    id: "meal-\(meal.id)",
                                    openRowId: $openLibraryRowId,
                                    onTap: {
                                        editingMeal = meal
                                    },
                                    onDelete: {
                                        Task { await store.deleteMeal(id: meal.id) }
                                    }
                                ) {
                                    HStack(spacing: 10) {
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(meal.name)
                                                .font(.subheadline.weight(.bold))
                                                .foregroundStyle(SSRTheme.textPrimary)
                                            Text("\(m.kcal) kcal · P \(Int(m.proteinG))g · C \(Int(m.carbsG))g · F \(Int(m.fatG))g")
                                                .font(.system(size: 10, design: .monospaced))
                                                .foregroundStyle(SSRTheme.textSecondary)
                                        }
                                        Spacer()

                                        Button {
                                            selectCandidate(AutocompleteCandidate(
                                                kind: .meal, id: "meal-\(meal.id)", name: meal.name,
                                                subtitle: "", previewKcal: m.kcal, previewProteinG: m.proteinG,
                                                previewCarbsG: m.carbsG, previewFatG: m.fatG, score: 100,
                                                food: nil, meal: meal
                                            ))
                                            subTab = .log
                                        } label: {
                                            Text("LOG")
                                                .font(.system(size: 10, weight: .bold, design: .monospaced))
                                                .foregroundStyle(SSRTheme.vitaRayBright)
                                                .padding(.horizontal, 8)
                                                .padding(.vertical, 5)
                                                .background(SSRTheme.vitaRayDim)
                                                .clipShape(RoundedRectangle(cornerRadius: 6))
                                        }
                                        .buttonStyle(.plain)

                                        Image(systemName: "chevron.right")
                                            .font(.caption2)
                                            .foregroundStyle(SSRTheme.textMuted)
                                    }
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 11)
                                }
                                if idx < visibleMeals.count - 1 || remainingMeals > 0 {
                                    Divider().overlay(SSRTheme.border)
                                }
                            }

                            if remainingMeals > 0 {
                                let nextBatch = min(mealPageSize, remainingMeals)
                                Button {
                                    mealsLimit += mealPageSize
                                } label: {
                                    HStack(spacing: 6) {
                                        Text("LOAD \(nextBatch) MORE")
                                        Text("· \(remainingMeals) REMAINING")
                                            .foregroundStyle(SSRTheme.textMuted)
                                    }
                                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.brassBright)
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 12)
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                    .background(SSRTheme.bgCard)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(SSRTheme.border, lineWidth: 1)
                    )

                    HStack {
                        Text("FOOD DATABASE (\(filteredFoods.count))")
                            .font(.system(size: 11, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.vitaRayBright)
                        Spacer()
                        if remainingFoods > 0 {
                            Text("SHOWING \(visibleFoods.count) OF \(filteredFoods.count)")
                                .font(.system(size: 9, weight: .semibold, design: .monospaced))
                                .foregroundStyle(SSRTheme.textMuted)
                        }
                    }
                    .padding(.top, 4)

                    LazyVStack(spacing: 0) {
                        if visibleFoods.isEmpty {
                            Text(q.isEmpty ? "No foods in database." : "No matching foods.")
                                .font(.caption)
                                .foregroundStyle(SSRTheme.textMuted)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(14)
                        } else {
                            ForEach(Array(visibleFoods.enumerated()), id: \.element.id) { idx, food in
                                SwipeToDeleteRow(
                                    id: "food-\(food.id)",
                                    openRowId: $openLibraryRowId,
                                    onTap: {
                                        editingFood = food
                                    },
                                    onDelete: {
                                        Task { await store.deleteFood(id: food.id) }
                                    }
                                ) {
                                    HStack {
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(food.name)
                                                .font(.subheadline.weight(.semibold))
                                                .foregroundStyle(SSRTheme.textPrimary)
                                            Text("\(Int(food.kcalPer100g)) kcal/100g · P\(Int(food.proteinPer100g)) C\(Int(food.carbsPer100g)) F\(Int(food.fatPer100g))")
                                                .font(.system(size: 10, design: .monospaced))
                                                .foregroundStyle(SSRTheme.textMuted)
                                        }
                                        Spacer()
                                        Image(systemName: "chevron.right")
                                            .font(.caption2)
                                            .foregroundStyle(SSRTheme.textMuted)
                                    }
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 11)
                                }
                                if idx < visibleFoods.count - 1 || remainingFoods > 0 {
                                    Divider().overlay(SSRTheme.border)
                                }
                            }

                            if remainingFoods > 0 {
                                let nextBatch = min(foodPageSize, remainingFoods)
                                Button {
                                    foodsLimit += foodPageSize
                                } label: {
                                    HStack(spacing: 6) {
                                        Text("LOAD \(nextBatch) MORE")
                                        Text("· \(remainingFoods) REMAINING")
                                            .foregroundStyle(SSRTheme.textMuted)
                                    }
                                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.vitaRayBright)
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 12)
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                    .background(SSRTheme.bgCard)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(SSRTheme.border, lineWidth: 1)
                    )
                }
                .padding(.horizontal, 16)
                .padding(.top, 6)
                .padding(.bottom, 16)
            }
            .refreshable {
                await store.refreshFromSupabase()
            }
        }
        .onChange(of: librarySearch) { _, _ in
            mealsLimit = mealPageSize
            foodsLimit = foodPageSize
        }
    }

    // MARK: - Targets & Math Section

    @ViewBuilder
    private var targetsSection: some View {
        NutritionTargetsEditorCard(targets: computedTargets, biometricSummary: biometricSummary)
    }

    // MARK: - Helpers

    private func selectCandidate(_ c: AutocompleteCandidate) {
        quickSearchFocused = false
        if !userSelectedMealSlot {
            mealSlot = MealSlot.defaultForTimeOfDay()
        }
        selectedCandidate = c
        searchQuery = c.name
        portionQty = "1"
        if let food = c.food {
            let opts = NutritionEngine.servingOptions(for: food)
            selectedServingId = (opts.first(where: \.isDefault) ?? opts.first)?.id ?? "__g"
        }
    }

    private func logSelectedCandidate() async {
        guard let candidate = selectedCandidate, let preview = livePreview else { return }
        let qty = max(0.01, Double(portionQty) ?? 1)
        let ts = Int(Date().timeIntervalSince1970)
        let iso = nowISO()

        if let food = candidate.food {
            let entry = FoodLogEntry(
                id: "fl-\(ts)", loggedDate: dateKey, loggedAt: iso, mealSlot: mealSlot.rawValue,
                foodId: food.id, mealId: nil, displayName: food.name, quantity: qty,
                unitLabel: preview.unitLabel, gramWeight: preview.macros.gramWeight,
                kcal: Double(preview.macros.kcal), proteinG: preview.macros.proteinG,
                carbsG: preview.macros.carbsG, fatG: preview.macros.fatG,
                fiberG: preview.macros.fiberG, isEstimated: false, notes: nil
            )
            await store.addFoodLogEntries([entry])
        } else if let meal = candidate.meal {
            if explodeMeal {
                let scale = qty / max(0.1, meal.servingsYield)
                let entries: [FoodLogEntry] = meal.ingredients.enumerated().compactMap { idx, ing in
                    guard let food = foodsById[ing.foodId] else { return nil }
                    let m = NutritionEngine.macros(for: food, gramWeight: ing.gramWeight * scale)
                    return FoodLogEntry(
                        id: "fl-\(ts)-\(idx)", loggedDate: dateKey, loggedAt: iso, mealSlot: mealSlot.rawValue,
                        foodId: food.id, mealId: meal.id, displayName: food.name,
                        quantity: (ing.quantity * scale * 10).rounded() / 10,
                        unitLabel: "\(Int(m.gramWeight))g", gramWeight: m.gramWeight,
                        kcal: Double(m.kcal), proteinG: m.proteinG, carbsG: m.carbsG,
                        fatG: m.fatG, fiberG: m.fiberG, isEstimated: false, notes: "From \(meal.name)"
                    )
                }
                await store.addFoodLogEntries(entries)
            } else {
                let entry = FoodLogEntry(
                    id: "fl-\(ts)", loggedDate: dateKey, loggedAt: iso, mealSlot: mealSlot.rawValue,
                    foodId: nil, mealId: meal.id, displayName: meal.name, quantity: qty,
                    unitLabel: preview.unitLabel, gramWeight: preview.macros.gramWeight,
                    kcal: Double(preview.macros.kcal), proteinG: preview.macros.proteinG,
                    carbsG: preview.macros.carbsG, fatG: preview.macros.fatG,
                    fiberG: preview.macros.fiberG, isEstimated: false, notes: nil
                )
                await store.addFoodLogEntries([entry])
            }
        }

        UINotificationFeedbackGenerator().notificationOccurred(.success)
        selectedCandidate = nil
        searchQuery = ""
        portionQty = "1"
    }

    private func formatQty(_ value: Double) -> String {
        value.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(value)) : String(format: "%.1f", value)
    }
}

private struct CaptureModeBox: Identifiable {
    let mode: FoodCaptureSheet.Mode
    var id: String { mode.rawValue }
}

private struct MacroHudCard: View {
    let title: String
    let consumed: Double
    let target: Double
    let unit: String
    let color: Color

    private var remaining: Double { target - consumed }
    private var over: Bool { remaining < 0 }
    private var fraction: Double {
        guard target > 0 else { return 0 }
        return min(1.0, max(consumed > 0 ? 0.05 : 0, consumed / target))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack {
                Text(title)
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(SSRTheme.textMuted)
                Spacer()
                Text(over ? "\(Int(abs(remaining))) over" : "\(Int(remaining)) left")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundStyle(over ? SSRTheme.crimsonBright : color)
            }
            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text("\(Int(consumed.rounded()))")
                    .font(.system(size: 20, weight: .black, design: .monospaced))
                    .foregroundStyle(SSRTheme.textPrimary)
                Text("/ \(Int(target.rounded())) \(unit)")
                    .font(.system(size: 10, design: .monospaced))
                    .foregroundStyle(SSRTheme.textMuted)
            }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(SSRTheme.bgPrimary)
                    Capsule()
                        .fill(over ? SSRTheme.crimsonBright : color)
                        .frame(width: geo.size.width * fraction)
                }
            }
            .frame(height: 6)
        }
        .ssrCard()
    }
}

private struct NutritionTargetsEditorCard: View {
    @EnvironmentObject var store: SSRStore
    let targets: ComputedNutritionTargets
    let biometricSummary: BiometricSummary

    @State private var goalMode: NutritionGoalMode = .lean_bulk
    @State private var activityLevel: ActivityLevel = .moderate
    @State private var macroPreset: MacroPreset = .balanced
    @State private var weeklyRate = "0.5"
    @State private var proteinPerLb = "1.0"
    @State private var fatPerLb = "0.32"
    @State private var trainingDelta = "0"
    @State private var loaded = false

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            // Show The Math Card
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Label("SHOW THE MATH", systemImage: "function")
                        .font(.system(size: 11, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.brassBright)
                    Spacer()
                    Text(targets.formulaUsed == "katch_mcardle" ? "KATCH-MCARDLE" : "MIFFLIN-ST JEOR")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.vitaRayBright)
                }

                mathLine("Biometrics", "\(targets.weightLbsUsed) lb · \(targets.heightInUsed)\" · \(targets.ageYears)y")
                if let lbm = targets.leanBodyMassLbs, let bf = targets.bodyFatPctUsed {
                    mathLine("Lean Body Mass", "\(lbm) lb (\(bf)% BF)")
                }
                mathLine("1. BMR", "\(targets.bmr) kcal")
                mathLine("2. TDEE (×\(String(format: "%.2f", targets.activityMultiplier)))", "\(targets.tdee) kcal")
                mathLine("3. Goal Offset", "\(targets.goalDeltaKcal >= 0 ? "+" : "")\(targets.goalDeltaKcal) kcal/day")
                Divider().overlay(SSRTheme.border)
                mathLine("Daily Target", "\(targets.targetKcal) kcal", highlight: true)

                HStack(spacing: 8) {
                    macroChip("PROTEIN", "\(targets.targetProteinG)g", "\(targets.proteinPct)%", SSRTheme.vitaRayBright)
                    macroChip("CARBS", "\(targets.targetCarbsG)g", "\(targets.carbsPct)%", SSRTheme.brassBright)
                    macroChip("FAT", "\(targets.targetFatG)g", "\(targets.fatPct)%", SSRTheme.success)
                }
                .padding(.top, 4)
            }
            .ssrCard()

            // Adaptive TDEE Calibration Card
            let cal = NutritionEngine.adaptiveCalibration(
                foodLog: store.data.foodLog,
                biometricReadings: store.data.biometricReadings,
                estimatedTdee: targets.tdee
            )
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text("ADAPTIVE TDEE CALIBRATION (14D)")
                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.vitaRayBright)
                    Spacer()
                    Text(cal.status.rawValue.replacingOccurrences(of: "_", with: " ").uppercased())
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundStyle(cal.status == .aligned ? SSRTheme.success : (cal.status == .insufficient_data ? SSRTheme.textMuted : SSRTheme.brassBright))
                }
                Text(cal.explanation)
                    .font(.caption)
                    .foregroundStyle(SSRTheme.textSecondary)

                if cal.ready, let obs = cal.observedTdee, (cal.status == .nudge_up || cal.status == .nudge_down) {
                    let calibrated = max(1200, obs + targets.goalDeltaKcal)
                    Button {
                        Task {
                            var p = store.data.nutritionProfile
                            p.customKcalOverride = calibrated
                            await store.upsertNutritionProfile(p)
                            UINotificationFeedbackGenerator().notificationOccurred(.success)
                        }
                    } label: {
                        Text("APPLY CALIBRATED TARGET (\(calibrated) KCAL)")
                            .font(.system(size: 11, weight: .black, design: .monospaced))
                            .foregroundStyle(SSRTheme.bgPrimary)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 9)
                            .background(SSRTheme.brassBright)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                    }
                    .buttonStyle(.plain)
                }

                if let overrideVal = store.data.nutritionProfile.customKcalOverride {
                    Button {
                        Task {
                            var p = store.data.nutritionProfile
                            p.customKcalOverride = nil
                            await store.upsertNutritionProfile(p)
                        }
                    } label: {
                        Text("Clear custom calorie override (\(overrideVal) kcal)")
                            .font(.system(size: 10, design: .monospaced))
                            .foregroundStyle(SSRTheme.textMuted)
                    }
                    .buttonStyle(.plain)
                }
            }
            .ssrCard()

            // Profile Controls
            VStack(alignment: .leading, spacing: 14) {
                Text("GOAL & MACRO SETTINGS")
                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                    .tracking(1.2)
                    .foregroundStyle(SSRTheme.vitaRayBright)

                VStack(spacing: 12) {
                    menuSelector(title: "GOAL PHASE", value: goalMode.label) {
                        ForEach(NutritionGoalMode.allCases) { m in
                            Button {
                                goalMode = m
                                weeklyRate = String(m.defaultWeeklyRateLbs)
                                proteinPerLb = String(m.defaultProteinGPerLb)
                            } label: {
                                Label(m.label, systemImage: goalMode == m ? "checkmark" : "")
                            }
                        }
                    }

                    menuSelector(title: "ACTIVITY LEVEL", value: activityLevel.label) {
                        ForEach(ActivityLevel.allCases) { a in
                            Button {
                                activityLevel = a
                            } label: {
                                Label(a.label, systemImage: activityLevel == a ? "checkmark" : "")
                            }
                        }
                    }

                    menuSelector(title: "MACRO PRESET", value: macroPreset.label) {
                        ForEach(MacroPreset.allCases) { p in
                            Button {
                                macroPreset = p
                                if p != .custom {
                                    proteinPerLb = String(p.proteinGPerLb)
                                    fatPerLb = String(p.fatGPerLb)
                                }
                            } label: {
                                Label(p.label, systemImage: macroPreset == p ? "checkmark" : "")
                            }
                        }
                    }
                }

                Divider().overlay(SSRTheme.border)

                LazyVGrid(
                    columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)],
                    spacing: 10
                ) {
                    labeledField("RATE (LB/WK)", text: $weeklyRate)
                    labeledField("PROTEIN (G/LB)", text: $proteinPerLb)
                    labeledField("FAT (G/LB)", text: $fatPerLb)
                    labeledField("TRAINING DAY (+KCAL)", text: $trainingDelta)
                }

                Button {
                    Task {
                        var p = store.data.nutritionProfile
                        p.goalMode = goalMode.rawValue
                        p.activityLevel = activityLevel.rawValue
                        p.macroPreset = macroPreset.rawValue
                        p.weeklyRateLbs = Double(weeklyRate) ?? p.weeklyRateLbs
                        p.proteinGPerLb = Double(proteinPerLb) ?? p.proteinGPerLb
                        p.fatGPerLb = Double(fatPerLb) ?? p.fatGPerLb
                        p.trainingDayKcalDelta = max(0, Int(trainingDelta) ?? 0)
                        await store.upsertNutritionProfile(p)
                        UINotificationFeedbackGenerator().notificationOccurred(.success)
                    }
                } label: {
                    Text("SAVE TARGETS")
                        .font(.system(size: 13, weight: .black, design: .monospaced))
                        .foregroundStyle(SSRTheme.bgPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 11)
                        .background(SSRTheme.vitaRayBright)
                        .clipShape(RoundedRectangle(cornerRadius: 8))
                }
                .buttonStyle(.plain)
            }
            .ssrCard()
        }
        .onAppear {
            guard !loaded else { return }
            let p = store.data.nutritionProfile
            goalMode = NutritionGoalMode(rawValue: p.goalMode) ?? .lean_bulk
            activityLevel = ActivityLevel(rawValue: p.activityLevel) ?? .moderate
            macroPreset = MacroPreset(rawValue: p.macroPreset) ?? .balanced
            weeklyRate = String(p.weeklyRateLbs)
            proteinPerLb = String(p.proteinGPerLb)
            fatPerLb = String(p.fatGPerLb)
            trainingDelta = String(p.trainingDayKcalDelta)
            loaded = true
        }
    }

    private func mathLine(_ label: String, _ val: String, highlight: Bool = false) -> some View {
        HStack {
            Text(label)
                .font(.system(size: 11, design: .monospaced))
                .foregroundStyle(highlight ? SSRTheme.textPrimary : SSRTheme.textSecondary)
            Spacer()
            Text(val)
                .font(.system(size: 11, weight: highlight ? .black : .semibold, design: .monospaced))
                .foregroundStyle(highlight ? SSRTheme.vitaRayBright : SSRTheme.textPrimary)
        }
    }

    private func macroChip(_ title: String, _ grams: String, _ pct: String, _ color: Color) -> some View {
        VStack(spacing: 2) {
            Text(title).font(.system(size: 9, weight: .bold, design: .monospaced)).foregroundStyle(color)
            Text(grams).font(.system(size: 16, weight: .black, design: .monospaced)).foregroundStyle(SSRTheme.textPrimary)
            Text(pct).font(.system(size: 9, design: .monospaced)).foregroundStyle(SSRTheme.textMuted)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 8)
        .background(SSRTheme.bgPrimary)
        .clipShape(RoundedRectangle(cornerRadius: 8))
    }

    private func menuSelector<Content: View>(
        title: String,
        value: String,
        @ViewBuilder menuContent: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title)
                .font(.system(size: 9, weight: .bold, design: .monospaced))
                .tracking(0.8)
                .foregroundStyle(SSRTheme.textMuted)
            Menu {
                menuContent()
            } label: {
                HStack {
                    Text(value)
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(SSRTheme.textPrimary)
                        .lineLimit(1)
                        .truncationMode(.tail)
                    Spacer(minLength: 8)
                    Image(systemName: "chevron.up.chevron.down")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(SSRTheme.textMuted)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .background(SSRTheme.bgPrimary)
                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                        .stroke(SSRTheme.border, lineWidth: 1)
                )
            }
        }
    }

    private func labeledField(_ label: String, text: Binding<String>) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(label)
                .font(.system(size: 9, weight: .bold, design: .monospaced))
                .tracking(0.6)
                .foregroundStyle(SSRTheme.textMuted)
                .lineLimit(1)
            TextField("", text: text)
                .keyboardType(.decimalPad)
                .font(.system(size: 13, weight: .bold, design: .monospaced))
                .foregroundStyle(SSRTheme.textPrimary)
                .padding(.horizontal, 10)
                .padding(.vertical, 9)
                .background(SSRTheme.bgPrimary)
                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                        .stroke(SSRTheme.border, lineWidth: 1)
                )
        }
    }
}

struct QuickMacroSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss
    let dateKey: String
    let defaultSlot: MealSlot

    @State private var label = ""
    @State private var protein = ""
    @State private var carbs = ""
    @State private var fat = ""
    @State private var kcal = ""
    @State private var slot: MealSlot = .lunch

    var body: some View {
        NavigationStack {
            Form {
                Section("Quick Macro Entry") {
                    TextField("Label (e.g. Restaurant Burger)", text: $label)
                    Picker("Meal Slot", selection: $slot) {
                        ForEach(MealSlot.allCases) { s in Text(s.label).tag(s) }
                    }
                    TextField("Protein (g)", text: $protein).keyboardType(.decimalPad)
                    TextField("Carbs (g)", text: $carbs).keyboardType(.decimalPad)
                    TextField("Fat (g)", text: $fat).keyboardType(.decimalPad)
                    TextField("Calories (auto if blank)", text: $kcal).keyboardType(.numberPad)
                }
            }
            .navigationTitle("Quick Macros")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear { slot = defaultSlot }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Log") {
                        Task {
                            let p = max(0, Double(protein) ?? 0)
                            let c = max(0, Double(carbs) ?? 0)
                            let f = max(0, Double(fat) ?? 0)
                            let cal = Double(kcal) ?? (p * 4 + c * 4 + f * 9)
                            guard cal > 0 || p + c + f > 0 else { return }
                            let entry = FoodLogEntry(
                                id: "fl-qm-\(Int(Date().timeIntervalSince1970))",
                                loggedDate: dateKey, loggedAt: nowISO(), mealSlot: slot.rawValue,
                                foodId: nil, mealId: nil,
                                displayName: label.isEmpty ? "Quick Macro Entry" : label,
                                quantity: 1, unitLabel: "entry", gramWeight: nil,
                                kcal: cal.rounded(), proteinG: p, carbsG: c, fatG: f,
                                fiberG: nil, isEstimated: true, notes: nil
                            )
                            await store.addFoodLogEntries([entry])
                            dismiss()
                        }
                    }
                }
            }
            .ssrKeyboardDoneToolbar()
        }
    }
}

struct FoodEditorSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    let existing: FoodItem?

    @State private var name = ""
    @State private var aliases = ""
    @State private var brand = ""
    @State private var category: FoodCategory = .protein
    @State private var kcal = ""
    @State private var protein = ""
    @State private var carbs = ""
    @State private var fat = ""
    @State private var fiber = ""
    @State private var servingLabel = "1 serving"
    @State private var servingGrams = "100"
    @State private var loaded = false
    @State private var showDeleteConfirm = false

    private var isEditing: Bool { existing != nil }
    private var canSave: Bool { !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    private func formatNumber(_ value: Double) -> String {
        value.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(value)) : String(format: "%.1f", value)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Food Info") {
                    TextField("Name *", text: $name)
                    TextField("Brand (optional)", text: $brand)
                    TextField("Aliases (comma-separated)", text: $aliases)
                    Picker("Category", selection: $category) {
                        ForEach(FoodCategory.allCases) { c in Text(c.label).tag(c) }
                    }
                }
                Section("Macros per 100g") {
                    TextField("Calories / 100g", text: $kcal).keyboardType(.decimalPad)
                    TextField("Protein (g) / 100g", text: $protein).keyboardType(.decimalPad)
                    TextField("Carbs (g) / 100g", text: $carbs).keyboardType(.decimalPad)
                    TextField("Fat (g) / 100g", text: $fat).keyboardType(.decimalPad)
                    TextField("Fiber (g) / 100g (optional)", text: $fiber).keyboardType(.decimalPad)
                }
                Section("Default Serving") {
                    TextField("Label (e.g. 1 scoop, 4 oz)", text: $servingLabel)
                    TextField("Gram Weight", text: $servingGrams).keyboardType(.decimalPad)
                }

                if isEditing {
                    Section {
                        Button(role: .destructive) {
                            showDeleteConfirm = true
                        } label: {
                            HStack {
                                Spacer()
                                Label("Delete Food", systemImage: "trash")
                                    .fontWeight(.semibold)
                                Spacer()
                            }
                        }
                    }
                }
            }
            .navigationTitle(isEditing ? "Edit Food" : "Add Food")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear {
                guard !loaded else { return }
                if let f = existing {
                    name = f.name
                    brand = f.brand ?? ""
                    aliases = f.aliases.joined(separator: ", ")
                    category = FoodCategory(rawValue: f.category) ?? .other
                    kcal = formatNumber(f.kcalPer100g)
                    protein = formatNumber(f.proteinPer100g)
                    carbs = formatNumber(f.carbsPer100g)
                    fat = formatNumber(f.fatPer100g)
                    if let fib = f.fiberPer100g {
                        fiber = formatNumber(fib)
                    }
                    if let def = f.servings.first(where: \.isDefault) ?? f.servings.first {
                        servingLabel = def.label
                        servingGrams = formatNumber(def.gramWeight)
                    }
                }
                loaded = true
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task { await save() }
                    }
                    .fontWeight(.semibold)
                    .disabled(!canSave)
                }
            }
            .ssrKeyboardDoneToolbar()
            .confirmationDialog(
                "Delete \"\(existing?.name ?? "Food")\"?",
                isPresented: $showDeleteConfirm,
                titleVisibility: .visible
            ) {
                Button("Delete Food", role: .destructive) {
                    guard let f = existing else { return }
                    Task {
                        await store.deleteFood(id: f.id)
                        UINotificationFeedbackGenerator().notificationOccurred(.warning)
                        dismiss()
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("This removes the food from your database and any saved meal ingredients that use it. Past daily log entries will be kept.")
            }
        }
    }

    private func save() async {
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty else { return }
        let id = existing?.id ?? "food-user-\(Int(Date().timeIntervalSince1970))"
        let now = nowISO()
        let g = max(1, Double(servingGrams) ?? 100)
        let trimmedLabel = servingLabel.trimmingCharacters(in: .whitespacesAndNewlines)
        let resolvedLabel = trimmedLabel.isEmpty ? "\(Int(g))g" : trimmedLabel
        let trimmedBrand = brand.trimmingCharacters(in: .whitespacesAndNewlines)

        // Preserve any additional servings on an existing food while updating its default serving
        var updatedServings: [FoodServing] = []
        if let existingServings = existing?.servings, !existingServings.isEmpty {
            let defaultId = existingServings.first(where: \.isDefault)?.id ?? existingServings[0].id
            updatedServings = existingServings.map { s in
                if s.id == defaultId {
                    return FoodServing(id: s.id, foodId: id, label: resolvedLabel, gramWeight: g, isDefault: true)
                }
                return FoodServing(id: s.id, foodId: id, label: s.label, gramWeight: s.gramWeight, isDefault: false)
            }
        } else {
            updatedServings = [FoodServing(id: "\(id)-srv-1", foodId: id, label: resolvedLabel, gramWeight: g, isDefault: true)]
        }

        let food = FoodItem(
            id: id,
            name: trimmedName,
            aliases: aliases.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty },
            brand: trimmedBrand.isEmpty ? nil : trimmedBrand,
            category: category.rawValue,
            prepState: existing?.prepState ?? "prepared",
            barcode: existing?.barcode,
            photoUrl: existing?.photoUrl,
            source: existing?.source ?? "user",
            externalId: existing?.externalId,
            kcalPer100g: Double(kcal) ?? 0,
            proteinPer100g: Double(protein) ?? 0,
            carbsPer100g: Double(carbs) ?? 0,
            fatPer100g: Double(fat) ?? 0,
            fiberPer100g: Double(fiber) ?? existing?.fiberPer100g ?? 0,
            isFavorite: existing?.isFavorite ?? false,
            useCount: existing?.useCount ?? 0,
            lastUsedAt: existing?.lastUsedAt,
            servings: updatedServings,
            createdAt: existing?.createdAt ?? now,
            updatedAt: now
        )
        await store.upsertFood(food)
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        dismiss()
    }
}

struct MealEditorSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    let existing: CompositeMeal?

    @State private var name = ""
    @State private var yield = "1"
    @State private var notes = ""
    @State private var selectedFoodId = ""
    @State private var grams = "100"
    @State private var ingredients: [MealIngredient] = []
    @State private var loaded = false
    @State private var showDeleteConfirm = false

    private var isEditing: Bool { existing != nil }
    private var canSave: Bool {
        !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !ingredients.isEmpty
    }

    private var foodsById: [String: FoodItem] {
        Dictionary(uniqueKeysWithValues: store.data.foods.map { ($0.id, $0) })
    }

    private var previewMacros: ResolvedMacros {
        let draft = CompositeMeal(
            id: existing?.id ?? "draft",
            name: name,
            notes: nil,
            servingsYield: max(0.5, Double(yield) ?? 1),
            isFavorite: true,
            useCount: 0,
            lastUsedAt: nil,
            ingredients: ingredients,
            createdAt: "",
            updatedAt: ""
        )
        return NutritionEngine.macros(for: draft, foodsById: foodsById, servingsEaten: 1)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Meal Info") {
                    TextField("Meal Name *", text: $name)
                    TextField("Servings Yield", text: $yield).keyboardType(.decimalPad)
                    TextField("Notes (optional)", text: $notes)
                }

                if !ingredients.isEmpty {
                    Section("Per Serving Preview") {
                        let m = previewMacros
                        Text("\(m.kcal) kcal · P \(Int(m.proteinG))g · C \(Int(m.carbsG))g · F \(Int(m.fatG))g")
                            .font(.system(size: 12, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.vitaRayBright)
                    }
                }

                Section("Add Ingredient") {
                    Picker("Food", selection: $selectedFoodId) {
                        ForEach(store.data.foods) { f in Text(f.name).tag(f.id) }
                    }
                    TextField("Grams", text: $grams).keyboardType(.decimalPad)
                    Button("+ Add Ingredient") {
                        guard !selectedFoodId.isEmpty, let g = Double(grams), g > 0 else { return }
                        ingredients.append(
                            MealIngredient(
                                id: "mi-\(Int(Date().timeIntervalSince1970))-\(ingredients.count)-\(UUID().uuidString.prefix(4))",
                                mealId: existing?.id ?? "draft",
                                foodId: selectedFoodId,
                                servingId: nil,
                                quantity: 1,
                                gramWeight: g
                            )
                        )
                    }
                }

                if !ingredients.isEmpty {
                    Section("Ingredients (\(ingredients.count))") {
                        ForEach($ingredients) { $ing in
                            let foodName = foodsById[ing.foodId]?.name ?? ing.foodId
                            HStack {
                                Text(foodName)
                                    .font(.subheadline)
                                Spacer()
                                TextField("g", value: $ing.gramWeight, format: .number)
                                    .keyboardType(.decimalPad)
                                    .multilineTextAlignment(.trailing)
                                    .font(.subheadline.monospaced())
                                    .frame(width: 64)
                                Text("g")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                        }
                        .onDelete { offsets in ingredients.remove(atOffsets: offsets) }
                    }
                }

                if isEditing {
                    Section {
                        Button(role: .destructive) {
                            showDeleteConfirm = true
                        } label: {
                            HStack {
                                Spacer()
                                Label("Delete Saved Meal", systemImage: "trash")
                                    .fontWeight(.semibold)
                                Spacer()
                            }
                        }
                    }
                }
            }
            .navigationTitle(isEditing ? "Edit Saved Meal" : "Build Saved Meal")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear {
                guard !loaded else { return }
                selectedFoodId = store.data.foods.first?.id ?? ""
                if let m = existing {
                    name = m.name
                    yield = m.servingsYield.truncatingRemainder(dividingBy: 1) == 0
                        ? String(Int(m.servingsYield))
                        : String(format: "%.1f", m.servingsYield)
                    notes = m.notes ?? ""
                    ingredients = m.ingredients
                }
                loaded = true
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task { await save() }
                    }
                    .fontWeight(.semibold)
                    .disabled(!canSave)
                }
            }
            .ssrKeyboardDoneToolbar()
            .confirmationDialog(
                "Delete \"\(existing?.name ?? "Saved Meal")\"?",
                isPresented: $showDeleteConfirm,
                titleVisibility: .visible
            ) {
                Button("Delete Saved Meal", role: .destructive) {
                    guard let m = existing else { return }
                    Task {
                        await store.deleteMeal(id: m.id)
                        UINotificationFeedbackGenerator().notificationOccurred(.warning)
                        dismiss()
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("This removes the saved meal from your library. Past daily log entries will be kept.")
            }
        }
    }

    private func save() async {
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty, !ingredients.isEmpty else { return }
        let id = existing?.id ?? "meal-user-\(Int(Date().timeIntervalSince1970))"
        let now = nowISO()
        let trimmedNotes = notes.trimmingCharacters(in: .whitespacesAndNewlines)
        let meal = CompositeMeal(
            id: id,
            name: trimmedName,
            notes: trimmedNotes.isEmpty ? nil : trimmedNotes,
            servingsYield: max(0.5, Double(yield) ?? 1),
            isFavorite: existing?.isFavorite ?? true,
            useCount: existing?.useCount ?? 0,
            lastUsedAt: existing?.lastUsedAt,
            ingredients: ingredients.enumerated().map { idx, ing in
                MealIngredient(
                    id: "\(id)-ing-\(idx + 1)",
                    mealId: id,
                    foodId: ing.foodId,
                    servingId: ing.servingId,
                    quantity: ing.quantity,
                    gramWeight: max(1, ing.gramWeight)
                )
            },
            createdAt: existing?.createdAt ?? now,
            updatedAt: now
        )
        await store.upsertMeal(meal)
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        dismiss()
    }
}

struct FoodLogEntryEditorSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    let entry: FoodLogEntry

    private enum NumericField: Hashable {
        case quantity, kcal, protein, carbs, fat, fiber
    }

    private let quickQuantities: [Double] = [0.25, 0.5, 1, 1.5, 2]

    @FocusState private var focusedField: NumericField?
    @State private var displayName = ""
    @State private var slot: MealSlot = .lunch
    @State private var entryDate = Date()
    @State private var quantity = "1"
    @State private var unitLabel = ""
    @State private var selectedServingId = ""
    @State private var gramWeight: Double? = nil
    @State private var kcal = ""
    @State private var protein = ""
    @State private var carbs = ""
    @State private var fat = ""
    @State private var fiber = ""
    @State private var notes = ""
    @State private var loaded = false
    @State private var showDeleteConfirm = false

    private var foodsById: [String: FoodItem] {
        Dictionary(uniqueKeysWithValues: store.data.foods.map { ($0.id, $0) })
    }

    private var linkedFood: FoodItem? {
        guard let fid = entry.foodId else { return nil }
        return foodsById[fid]
    }

    private var linkedMeal: CompositeMeal? {
        guard let mid = entry.mealId else { return nil }
        return store.data.meals.first(where: { $0.id == mid })
    }

    private var servingOptions: [ServingOption] {
        guard let food = linkedFood else { return [] }
        return NutritionEngine.servingOptions(for: food)
    }

    private var canSave: Bool {
        !displayName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && (Double(quantity) ?? 0) > 0
    }

    private func formatNumber(_ value: Double) -> String {
        value.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(value)) : String(format: "%.1f", value)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Entry") {
                    TextField("Name *", text: $displayName)
                    Picker("Meal Slot", selection: $slot) {
                        ForEach(MealSlot.allCases) { s in
                            Text(s.label).tag(s)
                        }
                    }
                    DatePicker("Date", selection: $entryDate, displayedComponents: .date)
                }

                Section {
                    HStack(spacing: 8) {
                        Text("Quantity")
                        Spacer()
                        HStack(spacing: 6) {
                            TextField("1", text: $quantity)
                                .keyboardType(.decimalPad)
                                .multilineTextAlignment(.trailing)
                                .font(.body.monospaced().weight(.semibold))
                                .focused($focusedField, equals: .quantity)
                                .frame(minWidth: 68)
                            if focusedField == .quantity && !quantity.isEmpty {
                                Button {
                                    quantity = ""
                                } label: {
                                    Image(systemName: "xmark.circle.fill")
                                        .font(.system(size: 14))
                                        .foregroundStyle(SSRTheme.textMuted)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(SSRTheme.bgPrimary)
                        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 8, style: .continuous)
                                .stroke(focusedField == .quantity ? SSRTheme.vitaRayBright : SSRTheme.border, lineWidth: 1)
                        )
                    }
                    .contentShape(Rectangle())
                    .onTapGesture {
                        focusedField = .quantity
                    }

                    HStack(spacing: 6) {
                        ForEach(quickQuantities, id: \.self) { preset in
                            let label = formatPreset(preset)
                            let isActive = abs((Double(quantity) ?? -1) - preset) < 0.001
                            Button {
                                quantity = label
                                focusedField = nil
                            } label: {
                                Text("\(label)×")
                                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                                    .foregroundStyle(isActive ? SSRTheme.bgPrimary : SSRTheme.textSecondary)
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 6)
                                    .background(isActive ? SSRTheme.vitaRayBright : SSRTheme.bgPrimary)
                                    .clipShape(RoundedRectangle(cornerRadius: 7, style: .continuous))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 7, style: .continuous)
                                            .stroke(isActive ? .clear : SSRTheme.border, lineWidth: 1)
                                    )
                            }
                            .buttonStyle(.plain)
                        }
                    }

                    if !servingOptions.isEmpty {
                        Picker("Serving", selection: $selectedServingId) {
                            ForEach(servingOptions) { opt in
                                Text(opt.label).tag(opt.id)
                            }
                        }
                    } else {
                        HStack {
                            Text("Unit")
                            Spacer()
                            TextField("serving", text: $unitLabel)
                                .multilineTextAlignment(.trailing)
                        }
                    }
                } header: {
                    Text("Portion")
                } footer: {
                    if linkedFood != nil || linkedMeal != nil {
                        Text("Changing quantity or serving automatically recalculates macros from your Food DB. You can still fine-tune any macro below.")
                    }
                }

                Section("Macros") {
                    macroRow("Calories (kcal)", text: $kcal, field: .kcal)
                    macroRow("Protein (g)", text: $protein, field: .protein)
                    macroRow("Carbs (g)", text: $carbs, field: .carbs)
                    macroRow("Fat (g)", text: $fat, field: .fat)
                    macroRow("Fiber (g, optional)", text: $fiber, field: .fiber)
                }

                Section("Notes") {
                    TextField("Optional notes...", text: $notes, axis: .vertical)
                        .lineLimit(2...5)
                }

                Section {
                    Button(role: .destructive) {
                        showDeleteConfirm = true
                    } label: {
                        HStack {
                            Spacer()
                            Label("Delete Logged Entry", systemImage: "trash")
                                .fontWeight(.semibold)
                            Spacer()
                        }
                    }
                }
            }
            .navigationTitle("Edit Logged Food")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear {
                guard !loaded else { return }
                displayName = entry.displayName
                slot = MealSlot(rawValue: entry.mealSlot) ?? .lunch
                entryDate = DateFormatter.localDayKey.date(from: entry.loggedDate) ?? Date()
                quantity = formatNumber(entry.quantity)
                unitLabel = entry.unitLabel
                gramWeight = entry.gramWeight
                kcal = formatNumber(entry.kcal)
                protein = formatNumber(entry.proteinG)
                carbs = formatNumber(entry.carbsG)
                fat = formatNumber(entry.fatG)
                if let fib = entry.fiberG, fib > 0 {
                    fiber = formatNumber(fib)
                }
                notes = entry.notes ?? ""

                if !servingOptions.isEmpty {
                    if let byLabel = servingOptions.first(where: { $0.label.caseInsensitiveCompare(entry.unitLabel) == .orderedSame }) {
                        selectedServingId = byLabel.id
                    } else if let gw = entry.gramWeight, entry.quantity > 0 {
                        let perUnit = gw / entry.quantity
                        let closest = servingOptions.min { abs($0.gramWeight - perUnit) < abs($1.gramWeight - perUnit) }
                        selectedServingId = closest?.id ?? servingOptions[0].id
                    } else {
                        selectedServingId = (servingOptions.first(where: \.isDefault) ?? servingOptions[0]).id
                    }
                }
                loaded = true
            }
            .onChange(of: quantity) { _, _ in
                guard loaded else { return }
                recalculateFromLinkedSource()
            }
            .onChange(of: selectedServingId) { _, _ in
                guard loaded else { return }
                recalculateFromLinkedSource()
            }
            .onChange(of: focusedField) { _, newField in
                guard newField != nil else { return }
                DispatchQueue.main.async {
                    UIApplication.shared.sendAction(#selector(UIResponder.selectAll(_:)), to: nil, from: nil, for: nil)
                }
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        Task { await save() }
                    }
                    .fontWeight(.semibold)
                    .disabled(!canSave)
                }
            }
            .ssrKeyboardDoneToolbar()
            .confirmationDialog(
                "Delete \"\(entry.displayName)\"?",
                isPresented: $showDeleteConfirm,
                titleVisibility: .visible
            ) {
                Button("Delete Entry", role: .destructive) {
                    Task {
                        await store.deleteFoodLogEntry(id: entry.id)
                        UINotificationFeedbackGenerator().notificationOccurred(.warning)
                        dismiss()
                    }
                }
                Button("Cancel", role: .cancel) {}
            }
        }
    }

    private func formatPreset(_ value: Double) -> String {
        if value.truncatingRemainder(dividingBy: 1) == 0 {
            return String(Int(value))
        }
        let s = String(format: "%.2f", value)
        return s.hasSuffix("0") ? String(s.dropLast()) : s
    }

    private func macroRow(_ label: String, text: Binding<String>, field: NumericField) -> some View {
        HStack(spacing: 8) {
            Text(label)
            Spacer()
            HStack(spacing: 6) {
                TextField("0", text: text)
                    .keyboardType(.decimalPad)
                    .multilineTextAlignment(.trailing)
                    .font(.body.monospaced())
                    .focused($focusedField, equals: field)
                    .frame(minWidth: 68)
                if focusedField == field && !text.wrappedValue.isEmpty {
                    Button {
                        text.wrappedValue = ""
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 14))
                            .foregroundStyle(SSRTheme.textMuted)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 5)
            .background(SSRTheme.bgPrimary)
            .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 8, style: .continuous)
                    .stroke(focusedField == field ? SSRTheme.vitaRayBright : SSRTheme.border, lineWidth: 1)
            )
        }
        .contentShape(Rectangle())
        .onTapGesture {
            focusedField = field
        }
    }

    private func recalculateFromLinkedSource() {
        guard let qty = Double(quantity), qty > 0 else { return }
        if let food = linkedFood,
           let opt = servingOptions.first(where: { $0.id == selectedServingId }) {
            let m = NutritionEngine.macros(for: food, gramWeight: qty * opt.gramWeight)
            unitLabel = opt.label
            gramWeight = m.gramWeight
            kcal = String(m.kcal)
            protein = formatNumber(m.proteinG)
            carbs = formatNumber(m.carbsG)
            fat = formatNumber(m.fatG)
            fiber = m.fiberG > 0 ? formatNumber(m.fiberG) : ""
        } else if let meal = linkedMeal {
            let m = NutritionEngine.macros(for: meal, foodsById: foodsById, servingsEaten: qty)
            unitLabel = qty == 1 ? "serving" : "servings"
            gramWeight = m.gramWeight
            kcal = String(m.kcal)
            protein = formatNumber(m.proteinG)
            carbs = formatNumber(m.carbsG)
            fat = formatNumber(m.fatG)
            fiber = m.fiberG > 0 ? formatNumber(m.fiberG) : ""
        }
    }

    private func save() async {
        let trimmedName = displayName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty, let qty = Double(quantity), qty > 0 else { return }

        let p = max(0, Double(protein) ?? 0)
        let c = max(0, Double(carbs) ?? 0)
        let f = max(0, Double(fat) ?? 0)
        let resolvedKcal = max(0, Double(kcal) ?? (p * 4 + c * 4 + f * 9))
        let trimmedFiber = fiber.trimmingCharacters(in: .whitespacesAndNewlines)
        let resolvedFiber: Double? = trimmedFiber.isEmpty ? nil : max(0, Double(trimmedFiber) ?? 0)
        let trimmedUnit = unitLabel.trimmingCharacters(in: .whitespacesAndNewlines)
        let trimmedNotes = notes.trimmingCharacters(in: .whitespacesAndNewlines)

        let updated = FoodLogEntry(
            id: entry.id,
            loggedDate: dayKey(for: entryDate),
            loggedAt: entry.loggedAt,
            mealSlot: slot.rawValue,
            foodId: entry.foodId,
            mealId: entry.mealId,
            displayName: trimmedName,
            quantity: qty,
            unitLabel: trimmedUnit.isEmpty ? entry.unitLabel : trimmedUnit,
            gramWeight: gramWeight,
            kcal: resolvedKcal.rounded(),
            proteinG: p,
            carbsG: c,
            fatG: f,
            fiberG: resolvedFiber,
            isEstimated: entry.isEstimated,
            notes: trimmedNotes.isEmpty ? nil : trimmedNotes
        )

        await store.updateFoodLogEntry(updated)
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        dismiss()
    }
}
