import SwiftUI
import UIKit

/// A full-bleed swipe-to-delete row container.
/// Dragging left reveals a flush, edge-to-edge crimson trashcan area filling the full height
/// and width of the revealed space. A full drag left (or tapping the revealed trashcan)
/// immediately slides the row out and invokes `onDelete`.
///
/// Uses a native `UIPanGestureRecognizer` gated by `gestureRecognizerShouldBegin` on iOS 18+
/// so vertical `ScrollView` scrolling is never intercepted and horizontal swipes cancel row taps.
struct SwipeToDeleteRow<Content: View>: View {
    let id: String
    @Binding var openRowId: String?
    var backgroundColor: Color = SSRTheme.bgCard
    var onTap: (() -> Void)? = nil
    let onDelete: () -> Void
    @ViewBuilder let content: () -> Content

    private let revealWidth: CGFloat = 76

    @State private var rowWidth: CGFloat = 340
    @State private var offset: CGFloat = 0
    @State private var dragStartOffset: CGFloat? = nil
    @State private var isDragging = false
    @State private var lastDragEndedAt: Date = .distantPast
    @State private var passedFullSwipe = false
    @State private var isDeleting = false

    private var fullSwipeThreshold: CGFloat {
        max(150, rowWidth * 0.45)
    }

    var body: some View {
        foregroundContent
            .offset(x: offset)
            .background(alignment: .trailing) {
                // Full-height, full-width revealed delete zone (never affects row layout size)
                if offset < 0 {
                    Button {
                        triggerDelete()
                    } label: {
                        ZStack(alignment: passedFullSwipe ? .leading : .center) {
                            (passedFullSwipe ? SSRTheme.crimsonBright : SSRTheme.crimson)
                            Image(systemName: "trash.fill")
                                .font(.system(size: 17, weight: .semibold))
                                .foregroundStyle(.white)
                                .scaleEffect(passedFullSwipe ? 1.15 : 1.0)
                                .padding(.leading, passedFullSwipe ? 26 : 0)
                                .animation(.spring(response: 0.2, dampingFraction: 0.7), value: passedFullSwipe)
                        }
                        .frame(width: min(rowWidth, max(0, -offset)))
                        .frame(maxHeight: .infinity)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            .background(
                GeometryReader { geo in
                    Color.clear
                        .onAppear { rowWidth = max(1, geo.size.width) }
                        .onChange(of: geo.size.width) { _, w in
                            rowWidth = max(1, w)
                        }
                }
            )
            .clipped()
            .onChange(of: openRowId) { _, newId in
                if newId != id && offset != 0 && !isDeleting {
                    closeRow()
                }
            }
    }

    @ViewBuilder
    private var foregroundContent: some View {
        let base = content()
            .frame(maxWidth: .infinity, alignment: .leading)
            .allowsHitTesting(!isDragging && offset == 0 && !isDeleting)
            .background(backgroundColor)
            .contentShape(Rectangle())
            .onTapGesture {
                handleTap()
            }

        if #available(iOS 18.0, *) {
            base.gesture(
                HorizontalPanGesture(
                    onChanged: { tx in
                        handlePanChanged(tx)
                    },
                    onEnded: { tx, vx in
                        handlePanEnded(tx: tx, velocityX: vx)
                    }
                )
            )
        } else {
            base
        }
    }

    private func handleTap() {
        guard !isDeleting, !isDragging else { return }
        guard Date().timeIntervalSince(lastDragEndedAt) > 0.25 else { return }
        if offset < -1 {
            closeRow()
        } else if openRowId != nil {
            openRowId = nil
        } else {
            onTap?()
        }
    }

    private func handlePanChanged(_ translationX: CGFloat) {
        guard !isDeleting else { return }
        if !isDragging {
            isDragging = true
            dragStartOffset = offset
            if openRowId != nil && openRowId != id {
                openRowId = nil
            }
        }

        let base = dragStartOffset ?? 0
        let proposed = base + translationX
        offset = min(0, max(-rowWidth, proposed))

        let nowPast = -offset >= fullSwipeThreshold
        if nowPast != passedFullSwipe {
            passedFullSwipe = nowPast
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        }
    }

    private func handlePanEnded(tx: CGFloat, velocityX: CGFloat) {
        isDragging = false
        dragStartOffset = nil
        guard !isDeleting else { return }
        lastDragEndedAt = Date()

        if -offset >= fullSwipeThreshold || (velocityX < -950 && -offset > revealWidth) {
            triggerDelete()
        } else if -offset >= revealWidth * 0.45 && velocityX < 350 {
            withAnimation(.spring(response: 0.26, dampingFraction: 0.84)) {
                offset = -revealWidth
                passedFullSwipe = false
            }
            openRowId = id
        } else {
            closeRow()
        }
    }

    private func closeRow() {
        withAnimation(.spring(response: 0.26, dampingFraction: 0.84)) {
            offset = 0
            passedFullSwipe = false
        }
        if openRowId == id {
            openRowId = nil
        }
    }

    private func triggerDelete() {
        guard !isDeleting else { return }
        isDeleting = true
        if openRowId == id {
            openRowId = nil
        }
        UINotificationFeedbackGenerator().notificationOccurred(.warning)
        withAnimation(.easeIn(duration: 0.18)) {
            offset = -rowWidth
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.18) {
            withAnimation(.easeInOut(duration: 0.2)) {
                onDelete()
            }
        }
    }
}

@available(iOS 18.0, *)
private struct HorizontalPanGesture: UIGestureRecognizerRepresentable {
    var onChanged: (CGFloat) -> Void
    var onEnded: (CGFloat, CGFloat) -> Void

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
        Coordinator()
    }

    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
        let pan = UIPanGestureRecognizer()
        pan.delegate = context.coordinator
        return pan
    }

    func handleUIGestureRecognizerAction(_ recognizer: UIPanGestureRecognizer, context: Context) {
        let tx = recognizer.translation(in: recognizer.view).x
        switch recognizer.state {
        case .began, .changed:
            onChanged(tx)
        case .ended, .cancelled, .failed:
            let vx = recognizer.velocity(in: recognizer.view).x
            onEnded(tx, vx)
        default:
            break
        }
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            guard let pan = gestureRecognizer as? UIPanGestureRecognizer else { return true }
            let v = pan.velocity(in: pan.view)
            return abs(v.x) > abs(v.y) * 1.25
        }
    }
}
