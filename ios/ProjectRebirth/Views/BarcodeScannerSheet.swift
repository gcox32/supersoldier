import AVFoundation
import SwiftUI

struct BarcodeScannerSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    let dateKey: String
    let defaultSlot: MealSlot

    private enum Field: Hashable {
        case barcode, quantity
    }

    @FocusState private var focusedField: Field?
    @State private var manualBarcode = ""
    @State private var slot: MealSlot = .snack
    @State private var quantity = "1"
    @State private var searching = false
    @State private var errorMessage: String? = nil
    @State private var resolvedFood: FoodItem? = nil
    @State private var wasCached = false

    var body: some View {
        NavigationStack {
            ScrollViewReader { proxy in
            ScrollView {
                VStack(spacing: 14) {
                #if targetEnvironment(simulator)
                VStack(spacing: 6) {
                    Image(systemName: "barcode.viewfinder")
                        .font(.system(size: 36))
                        .foregroundStyle(SSRTheme.brassBright)
                    Text("Camera scanner runs on physical iPhone.\nEnter a UPC barcode below to test in Simulator.")
                        .font(.caption)
                        .multilineTextAlignment(.center)
                        .foregroundStyle(SSRTheme.textMuted)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 24)
                .background(SSRTheme.bgCard)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .padding(.horizontal)
                #else
                CameraBarcodePreview { code in
                    guard !searching, resolvedFood == nil else { return }
                    manualBarcode = code
                    Task { await lookup(code) }
                }
                .frame(height: 220)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(SSRTheme.vitaRay.opacity(0.6), lineWidth: 1.5)
                )
                .padding(.horizontal)
                #endif

                HStack(spacing: 8) {
                    TextField("Enter UPC / EAN barcode...", text: $manualBarcode)
                        .keyboardType(.numberPad)
                        .textFieldStyle(.roundedBorder)
                        .focused($focusedField, equals: .barcode)
                    Button {
                        SSRTheme.dismissKeyboard()
                        Task { await lookup(manualBarcode) }
                    } label: {
                        Text(searching ? "..." : "Lookup")
                            .font(.system(size: 12, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.bgPrimary)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .background(SSRTheme.vitaRayBright)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                    }
                    .disabled(searching || manualBarcode.filter(\.isNumber).isEmpty)
                }
                .padding(.horizontal)
                .id("barcode-manual-row")

                if let err = errorMessage {
                    Text(err)
                        .font(.caption)
                        .foregroundStyle(SSRTheme.crimsonBright)
                        .padding(.horizontal)
                }

                if let food = resolvedFood {
                    let srv = food.servings.first(where: \.isDefault) ?? food.servings.first
                    let qty = max(0.1, Double(quantity) ?? 1)
                    let grams = qty * (srv?.gramWeight ?? 100)
                    let m = NutritionEngine.macros(for: food, gramWeight: grams)

                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Text(wasCached ? "LOCAL DB HIT" : "OPEN FOOD FACTS · AUTO-CACHED")
                                .font(.system(size: 9, weight: .bold, design: .monospaced))
                                .foregroundStyle(wasCached ? SSRTheme.success : SSRTheme.vitaRayBright)
                            Spacer()
                            if let bc = food.barcode {
                                Text("UPC \(bc)")
                                    .font(.system(size: 9, design: .monospaced))
                                    .foregroundStyle(SSRTheme.textMuted)
                            }
                        }

                        Text(food.name)
                            .font(.headline)
                            .foregroundStyle(SSRTheme.textPrimary)
                        if let brand = food.brand {
                            Text(brand)
                                .font(.caption)
                                .foregroundStyle(SSRTheme.textSecondary)
                        }

                        HStack {
                            TextField("1", text: $quantity)
                                .keyboardType(.decimalPad)
                                .textFieldStyle(.roundedBorder)
                                .focused($focusedField, equals: .quantity)
                                .frame(width: 64)
                            Text("× \(srv?.label ?? "100g")")
                                .font(.caption)
                                .foregroundStyle(SSRTheme.textSecondary)
                            Spacer()
                            Picker("Slot", selection: $slot) {
                                ForEach(MealSlot.allCases) { s in Text(s.label).tag(s) }
                            }
                        }

                        Text("\(m.kcal) kcal · P \(String(format: "%.1f", m.proteinG))g · C \(String(format: "%.1f", m.carbsG))g · F \(String(format: "%.1f", m.fatG))g")
                            .font(.system(size: 12, weight: .bold, design: .monospaced))
                            .foregroundStyle(SSRTheme.brassBright)

                        Button {
                            Task {
                                let entry = FoodLogEntry(
                                    id: "fl-bc-\(Int(Date().timeIntervalSince1970))",
                                    loggedDate: dateKey, loggedAt: nowISO(), mealSlot: slot.rawValue,
                                    foodId: food.id, mealId: nil, displayName: food.name,
                                    quantity: qty, unitLabel: srv?.label ?? "100g", gramWeight: m.gramWeight,
                                    kcal: Double(m.kcal), proteinG: m.proteinG, carbsG: m.carbsG,
                                    fatG: m.fatG, fiberG: m.fiberG, isEstimated: false, notes: nil
                                )
                                await store.addFoodLogEntries([entry])
                                UINotificationFeedbackGenerator().notificationOccurred(.success)
                                dismiss()
                            }
                        } label: {
                            Text("LOG FOOD")
                                .font(.system(size: 13, weight: .black, design: .monospaced))
                                .foregroundStyle(SSRTheme.bgPrimary)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 11)
                                .background(SSRTheme.success)
                                .clipShape(RoundedRectangle(cornerRadius: 8))
                        }
                        .buttonStyle(.plain)
                    }
                    .ssrCard(highlight: SSRTheme.vitaRay.opacity(0.45))
                    .padding(.horizontal)
                    .id("barcode-resolved-card")
                }
                }
                .padding(.top, 12)
                .padding(.bottom, focusedField != nil ? 180 : 24)
            }
            .onChange(of: focusedField) { _, field in
                guard let field else { return }
                if field == .quantity {
                    DispatchQueue.main.async {
                        UIApplication.shared.sendAction(#selector(UIResponder.selectAll(_:)), to: nil, from: nil, for: nil)
                    }
                }
                let targetId = field == .barcode ? "barcode-manual-row" : "barcode-resolved-card"
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.18) {
                    withAnimation(.easeOut(duration: 0.25)) {
                        proxy.scrollTo(targetId, anchor: .top)
                    }
                }
            }
            }
            .background(SSRTheme.bgPrimary.ignoresSafeArea())
            .navigationTitle("Scan Barcode")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear { slot = defaultSlot }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
            .ssrKeyboardDoneToolbar()
        }
    }

    private func lookup(_ code: String) async {
        searching = true
        errorMessage = nil
        defer { searching = false }
        if let hit = await ExternalFoodService.lookupBarcode(code, existingFoods: store.data.foods) {
            resolvedFood = hit.food
            wasCached = hit.fromCache
            if !hit.fromCache {
                await store.upsertFood(hit.food)
            }
            UINotificationFeedbackGenerator().notificationOccurred(.success)
        } else {
            errorMessage = "No product found for barcode \(code)."
        }
    }
}

private struct CameraBarcodePreview: UIViewControllerRepresentable {
    var onDetect: (String) -> Void

    func makeUIViewController(context: Context) -> BarcodeScannerVC {
        let vc = BarcodeScannerVC()
        vc.onDetect = onDetect
        return vc
    }

    func updateUIViewController(_ uiViewController: BarcodeScannerVC, context: Context) {}
}

private final class BarcodeScannerVC: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
    var onDetect: ((String) -> Void)?
    private let session = AVCaptureSession()
    private var previewLayer: AVCaptureVideoPreviewLayer?
    private var didDetect = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        guard let device = AVCaptureDevice.default(for: .video),
              let input = try? AVCaptureDeviceInput(device: device),
              session.canAddInput(input) else { return }
        session.addInput(input)

        let output = AVCaptureMetadataOutput()
        guard session.canAddOutput(output) else { return }
        session.addOutput(output)
        output.setMetadataObjectsDelegate(self, queue: DispatchQueue.main)
        output.metadataObjectTypes = [.ean8, .ean13, .upce, .code128]

        let layer = AVCaptureVideoPreviewLayer(session: session)
        layer.videoGravity = .resizeAspectFill
        layer.frame = view.bounds
        view.layer.addSublayer(layer)
        previewLayer = layer

        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            self?.session.startRunning()
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        previewLayer?.frame = view.bounds
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        if session.isRunning {
            DispatchQueue.global(qos: .userInitiated).async { [weak self] in
                self?.session.stopRunning()
            }
        }
    }

    func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput metadataObjects: [AVMetadataObject], from connection: AVCaptureConnection) {
        guard !didDetect,
              let obj = metadataObjects.first as? AVMetadataMachineReadableCodeObject,
              let code = obj.stringValue, !code.isEmpty else { return }
        didDetect = true
        onDetect?(code)
    }
}
