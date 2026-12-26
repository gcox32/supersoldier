import SwiftUI

enum SSRTheme {
    // Deep 1943 SSR Bunker Olive-Charcoal
    static let bgPrimary = Color(hex: 0x0E110E)
    static let bgSecondary = Color(hex: 0x161B16)
    static let bgCard = Color(hex: 0x1C221C)
    static let bgElevated = Color(hex: 0x242C24)
    static let border = Color(hex: 0x2E382E)
    static let borderBright = Color(hex: 0x3F4D3F)

    // Aged Manila Dossier Paper & Stencil Text
    static let textPrimary = Color(hex: 0xEDE4CE)
    static let textSecondary = Color(hex: 0xB3AA95)
    static let textMuted = Color(hex: 0x7A7566)
    static let manila = Color(hex: 0xD9CAA6)

    // Vita-Ray Chamber Cyan-Blue
    static let vitaRay = Color(hex: 0x38BDF8)
    static let vitaRayBright = Color(hex: 0x67E8F9)
    static let vitaRayDim = Color(hex: 0x0E3A4D)

    // Captain's Shield / Classified Rubber Stamp Crimson
    static let crimson = Color(hex: 0xC83232)
    static let crimsonBright = Color(hex: 0xEF4444)
    static let crimsonDim = Color(hex: 0x471515)

    // Tarnished Brass / Army Gold
    static let brass = Color(hex: 0xC5A059)
    static let brassBright = Color(hex: 0xE2C07A)
    static let brassDim = Color(hex: 0x3D3118)

    static let success = Color(hex: 0x4ADE80)
}

extension Color {
    init(hex: UInt, alpha: Double = 1.0) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255.0,
            green: Double((hex >> 8) & 0xFF) / 255.0,
            blue: Double(hex & 0xFF) / 255.0,
            opacity: alpha
        )
    }
}

struct SSRCardModifier: ViewModifier {
    var highlight: Color? = nil

    func body(content: Content) -> some View {
        content
            .padding(14)
            .background(SSRTheme.bgSecondary)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(highlight ?? SSRTheme.border, lineWidth: highlight == nil ? 1 : 1.5)
            )
    }
}

private struct RippleWave: Identifiable {
    let id = UUID()
    let origin: CGPoint
}

private struct SingleRippleView: View {
    let origin: CGPoint
    let maxRadius: CGFloat
    let color: Color

    @State private var expanded = false

    var body: some View {
        ZStack {
            // Subtle inner glow wash
            Circle()
                .fill(
                    RadialGradient(
                        colors: [color.opacity(0.14), .clear],
                        center: .center,
                        startRadius: 0,
                        endRadius: max(1, maxRadius * 0.85)
                    )
                )
                .frame(width: maxRadius * 2, height: maxRadius * 2)
                .scaleEffect(expanded ? 1.0 : 0.08)
                .opacity(expanded ? 0.0 : 0.9)

            // Primary crisp shockwave ring
            Circle()
                .stroke(color.opacity(0.85), lineWidth: 1.75)
                .frame(width: maxRadius * 2, height: maxRadius * 2)
                .scaleEffect(expanded ? 1.0 : 0.06)
                .opacity(expanded ? 0.0 : 1.0)

            // Secondary trailing echo ring
            Circle()
                .stroke(color.opacity(0.5), lineWidth: 1.0)
                .frame(width: maxRadius * 1.55, height: maxRadius * 1.55)
                .scaleEffect(expanded ? 1.0 : 0.04)
                .opacity(expanded ? 0.0 : 0.85)
        }
        .position(origin)
        .onAppear {
            withAnimation(.easeOut(duration: 0.44)) {
                expanded = true
            }
        }
    }
}

struct SSRInteractiveCardModifier: ViewModifier {
    var highlight: Color? = nil

    func body(content: Content) -> some View {
        content
            .padding(14)
            .background(
                LinearGradient(
                    colors: [SSRTheme.bgElevated, SSRTheme.bgCard],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(highlight ?? SSRTheme.borderBright, lineWidth: 1)
            )
            .shadow(color: .black.opacity(0.28), radius: 6, y: 3)
    }
}

struct SSRCardButtonStyle: PrimitiveButtonStyle {
    var rippleColor: Color = SSRTheme.vitaRayBright
    var cornerRadius: CGFloat = 14

    func makeBody(configuration: Configuration) -> some View {
        SSRCardButtonBody(
            configuration: configuration,
            rippleColor: rippleColor,
            cornerRadius: cornerRadius
        )
    }
}

private struct SSRCardButtonBody: View {
    let configuration: PrimitiveButtonStyleConfiguration
    let rippleColor: Color
    let cornerRadius: CGFloat

    @State private var isPressed = false
    @State private var waves: [RippleWave] = []

    var body: some View {
        configuration.label
            .overlay {
                GeometryReader { geo in
                    ZStack {
                        ForEach(waves) { wave in
                            SingleRippleView(
                                origin: wave.origin,
                                maxRadius: maxRadius(from: wave.origin, in: geo.size),
                                color: rippleColor
                            )
                        }
                    }
                    .frame(width: geo.size.width, height: geo.size.height)
                }
                .clipShape(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
                .allowsHitTesting(false)
            }
            .scaleEffect(isPressed ? 0.972 : 1.0)
            .offset(y: isPressed ? 1.5 : 0)
            .brightness(isPressed ? -0.03 : 0)
            .animation(
                isPressed
                    ? .easeOut(duration: 0.08)
                    : .spring(response: 0.24, dampingFraction: 0.72),
                value: isPressed
            )
            .contentShape(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
            .onTapGesture(coordinateSpace: .local) { location in
                fireTap(at: location)
            }
            .onLongPressGesture(
                minimumDuration: 10,
                maximumDistance: 12,
                pressing: { pressing in
                    isPressed = pressing
                },
                perform: {}
            )
            .accessibilityAddTraits(.isButton)
            .accessibilityAction {
                configuration.trigger()
            }
    }

    private func fireTap(at location: CGPoint) {
        UIImpactFeedbackGenerator(style: .light).impactOccurred(intensity: 0.75)

        let wave = RippleWave(origin: location)
        waves.append(wave)
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            waves.removeAll { $0.id == wave.id }
        }

        // Brief depress pulse for quick taps + tiny beat so the crisp ripple is visible before navigation
        isPressed = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.08) {
            isPressed = false
            configuration.trigger()
        }
    }

    private func maxRadius(from origin: CGPoint, in size: CGSize) -> CGFloat {
        let corners = [
            CGPoint(x: 0, y: 0),
            CGPoint(x: size.width, y: 0),
            CGPoint(x: 0, y: size.height),
            CGPoint(x: size.width, y: size.height)
        ]
        return corners.map { hypot(origin.x - $0.x, origin.y - $0.y) }.max() ?? max(size.width, size.height)
    }
}

extension View {
    func ssrCard(highlight: Color? = nil) -> some View {
        modifier(SSRCardModifier(highlight: highlight))
    }

    func ssrInteractiveCard(highlight: Color? = nil) -> some View {
        modifier(SSRInteractiveCardModifier(highlight: highlight))
    }
}
