import SwiftUI

struct VitaRayGaugeView: View {
    let progress: Double // 0.0 ... 1.0
    let rankCode: String
    let rankTitle: String
    let score: Int
    let nextLabel: String
    var onTap: (() -> Void)? = nil

    @State private var glowPulse = false

    private var cardContent: some View {
        HStack(spacing: 14) {
            ZStack {
                // Outer brass dial ticks
                ForEach(0..<24, id: \.self) { tick in
                    Rectangle()
                        .fill(tick % 6 == 0 ? SSRTheme.brass : SSRTheme.borderBright)
                        .frame(width: tick % 6 == 0 ? 2 : 1, height: tick % 6 == 0 ? 7 : 4)
                        .offset(y: -46)
                        .rotationEffect(.degrees(Double(tick) * 15))
                }

                // Track arc
                Circle()
                    .trim(from: 0.15, to: 0.85)
                    .stroke(SSRTheme.bgPrimary, style: StrokeStyle(lineWidth: 9, lineCap: .round))
                    .rotationEffect(.degrees(90))
                    .frame(width: 78, height: 78)

                // Vita-Ray active charge arc
                Circle()
                    .trim(from: 0.15, to: 0.15 + (0.70 * max(0.05, min(1.0, progress))))
                    .stroke(
                        AngularGradient(
                            colors: [Color(hex: 0x0284C7), SSRTheme.vitaRay, SSRTheme.vitaRayBright],
                            center: .center
                        ),
                        style: StrokeStyle(lineWidth: 9, lineCap: .round)
                    )
                    .rotationEffect(.degrees(90))
                    .frame(width: 78, height: 78)
                    .shadow(color: SSRTheme.vitaRay.opacity(glowPulse ? 0.8 : 0.35), radius: glowPulse ? 10 : 5)

                VStack(spacing: 1) {
                    Text("\(Int((progress * 100).rounded()))%")
                        .font(.system(size: 18, weight: .black, design: .monospaced))
                        .foregroundStyle(SSRTheme.vitaRayBright)
                    Text("PROGRESS")
                        .font(.system(size: 7, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.textMuted)
                }
            }
            .frame(width: 102, height: 102)
            .onAppear {
                withAnimation(.easeInOut(duration: 1.8).repeatForever(autoreverses: true)) {
                    glowPulse = true
                }
            }

            VStack(alignment: .leading, spacing: 5) {
                HStack(spacing: 6) {
                    Text(rankCode)
                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.vitaRayBright)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(SSRTheme.vitaRayDim)
                        .clipShape(RoundedRectangle(cornerRadius: 4))
                    Spacer()
                    Text("\(score) PTS")
                        .font(.system(size: 12, weight: .bold, design: .monospaced))
                        .foregroundStyle(SSRTheme.brassBright)
                }

                Text(rankTitle.uppercased())
                    .font(.system(size: 18, weight: .heavy))
                    .foregroundStyle(SSRTheme.textPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)

                Text(nextLabel)
                    .font(.system(size: 11, design: .monospaced))
                    .foregroundStyle(SSRTheme.textSecondary)
                    .lineLimit(2)
            }
            .multilineTextAlignment(.leading)

            if onTap != nil {
                Image(systemName: "chevron.right")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(SSRTheme.textMuted)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    var body: some View {
        if let onTap {
            Button {
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
                onTap()
            } label: {
                cardContent
                    .ssrInteractiveCard(accent: SSRTheme.vitaRay)
            }
            .buttonStyle(SSRCardButtonStyle())
        } else {
            cardContent
                .ssrCard()
        }
    }
}

struct SSRStampBadge: View {
    let text: String
    var color: Color = SSRTheme.crimsonBright

    var body: some View {
        Text(text)
            .font(.system(size: 9, weight: .black, design: .monospaced))
            .tracking(1.4)
            .foregroundStyle(color)
            .padding(.horizontal, 7)
            .padding(.vertical, 3)
            .overlay(
                RoundedRectangle(cornerRadius: 3)
                    .stroke(color, lineWidth: 1.5)
            )
            .rotationEffect(.degrees(-3))
    }
}
