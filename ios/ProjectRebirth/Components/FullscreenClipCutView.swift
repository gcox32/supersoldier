import AVFoundation
import AVKit
import SwiftUI

/// Fullscreen cinematic cut presented ahead of actions (mission launch, station dial-up,
/// PR surge, mission debrief, or on-demand exercise clip).
struct FullscreenClipCutView<DetailContent: View>: View {
    let url: URL?
    let kicker: String
    let title: String
    let quote: String?
    var accentColor: Color = SSRTheme.vitaRay
    var loop: Bool = false
    var initialMuted: Bool = false
    var autoAdvanceOnEnd: Bool = true
    var primaryButtonTitle: String = "CONTINUE"
    var onDismiss: () -> Void
    @ViewBuilder var detailContent: () -> DetailContent

    @State private var isMuted: Bool
    @State private var isBuffering: Bool = true
    @State private var playbackFailed: Bool = false
    @State private var progress: Double = 0

    init(
        url: URL?,
        kicker: String,
        title: String,
        quote: String? = nil,
        accentColor: Color = SSRTheme.vitaRay,
        loop: Bool = false,
        initialMuted: Bool = false,
        autoAdvanceOnEnd: Bool = true,
        primaryButtonTitle: String = "CONTINUE",
        onDismiss: @escaping () -> Void,
        @ViewBuilder detailContent: @escaping () -> DetailContent
    ) {
        self.url = url
        self.kicker = kicker
        self.title = title
        self.quote = quote
        self.accentColor = accentColor
        self.loop = loop
        self.initialMuted = initialMuted
        self.autoAdvanceOnEnd = autoAdvanceOnEnd
        self.primaryButtonTitle = primaryButtonTitle
        self.onDismiss = onDismiss
        self.detailContent = detailContent
        self._isMuted = State(initialValue: initialMuted)
    }

    var body: some View {
        ZStack {
            // Base cinema backdrop
            Color.black.ignoresSafeArea()

            if let url, !playbackFailed {
                FullscreenAVPlayerView(
                    url: url,
                    loop: loop,
                    muted: isMuted,
                    onReady: {
                        withAnimation(.easeOut(duration: 0.2)) {
                            isBuffering = false
                        }
                    },
                    onProgress: { fraction in
                        progress = fraction
                    },
                    onFinished: {
                        if autoAdvanceOnEnd {
                            onDismiss()
                        }
                    },
                    onFailed: {
                        isBuffering = false
                        playbackFailed = true
                    }
                )
                .ignoresSafeArea()
            } else {
                fallbackBackdrop
            }

            // Top & bottom scrim gradients so HUD text stays crisp over any frame
            VStack(spacing: 0) {
                LinearGradient(
                    colors: [.black.opacity(0.72), .black.opacity(0.2), .clear],
                    startPoint: .top,
                    endPoint: .bottom
                )
                .frame(height: 140)
                Spacer()
                LinearGradient(
                    colors: [.clear, .black.opacity(0.65), .black.opacity(0.94)],
                    startPoint: .top,
                    endPoint: .bottom
                )
                .frame(height: 360)
            }
            .ignoresSafeArea()
            .allowsHitTesting(false)

            if url != nil && isBuffering && !playbackFailed {
                ProgressView()
                    .tint(accentColor)
                    .scaleEffect(1.2)
            }

            // Minimal HUD overlay
            VStack(spacing: 0) {
                // Top bar
                HStack(spacing: 10) {
                    Text(kicker.uppercased())
                        .font(.system(size: 10, weight: .black, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(accentColor)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(.black.opacity(0.55))
                        .clipShape(Capsule())
                        .overlay(Capsule().stroke(accentColor.opacity(0.45), lineWidth: 1))

                    Spacer()

                    if url != nil && !playbackFailed {
                        Button {
                            isMuted.toggle()
                        } label: {
                            Image(systemName: isMuted ? "speaker.slash.fill" : "speaker.wave.2.fill")
                                .font(.system(size: 13, weight: .bold))
                                .foregroundStyle(SSRTheme.textPrimary)
                                .frame(width: 36, height: 36)
                                .background(.black.opacity(0.55))
                                .clipShape(Circle())
                                .overlay(Circle().stroke(Color.white.opacity(0.2), lineWidth: 1))
                        }
                        .accessibilityLabel(isMuted ? "Unmute" : "Mute")
                    }

                    Button {
                        UIImpactFeedbackGenerator(style: .light).impactOccurred()
                        onDismiss()
                    } label: {
                        Text("SKIP")
                            .font(.system(size: 11, weight: .bold, design: .monospaced))
                            .tracking(1.2)
                            .foregroundStyle(SSRTheme.textPrimary)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(.black.opacity(0.55))
                            .clipShape(Capsule())
                            .overlay(Capsule().stroke(Color.white.opacity(0.2), lineWidth: 1))
                    }
                }
                .padding(.horizontal, 18)
                .padding(.top, 12)

                Spacer()

                // Bottom title, quote, optional stats, and CTA
                VStack(alignment: .leading, spacing: 12) {
                    Text(title.uppercased())
                        .font(.system(size: 26, weight: .black))
                        .foregroundStyle(SSRTheme.textPrimary)
                        .shadow(color: .black.opacity(0.8), radius: 6, y: 2)

                    if let quote, !quote.isEmpty {
                        Text(quote)
                            .font(.system(size: 13, weight: .medium, design: .monospaced))
                            .foregroundStyle(SSRTheme.manila)
                            .lineLimit(3)
                    }

                    detailContent()

                    if url != nil && !loop && autoAdvanceOnEnd && !playbackFailed {
                        GeometryReader { geo in
                            ZStack(alignment: .leading) {
                                Capsule().fill(Color.white.opacity(0.18))
                                Capsule()
                                    .fill(accentColor)
                                    .frame(width: max(4, geo.size.width * min(max(progress, 0), 1)))
                            }
                        }
                        .frame(height: 3)
                        .padding(.top, 2)
                    }

                    Button {
                        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                        onDismiss()
                    } label: {
                        Text(primaryButtonTitle.uppercased())
                            .font(.system(size: 14, weight: .black, design: .monospaced))
                            .tracking(1.5)
                            .foregroundStyle(accentColor == SSRTheme.crimson ? .white : SSRTheme.bgPrimary)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 15)
                            .background(accentColor)
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .padding(.top, 2)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 22)
            }
        }
        .statusBarHidden(true)
    }

    private var fallbackBackdrop: some View {
        RadialGradient(
            colors: [accentColor.opacity(0.32), SSRTheme.bgPrimary, .black],
            center: .center,
            startRadius: 20,
            endRadius: 420
        )
        .ignoresSafeArea()
    }
}

extension FullscreenClipCutView where DetailContent == EmptyView {
    init(
        url: URL?,
        kicker: String,
        title: String,
        quote: String? = nil,
        accentColor: Color = SSRTheme.vitaRay,
        loop: Bool = false,
        initialMuted: Bool = false,
        autoAdvanceOnEnd: Bool = true,
        primaryButtonTitle: String = "CONTINUE",
        onDismiss: @escaping () -> Void
    ) {
        self.init(
            url: url,
            kicker: kicker,
            title: title,
            quote: quote,
            accentColor: accentColor,
            loop: loop,
            initialMuted: initialMuted,
            autoAdvanceOnEnd: autoAdvanceOnEnd,
            primaryButtonTitle: primaryButtonTitle,
            onDismiss: onDismiss,
            detailContent: { EmptyView() }
        )
    }
}

/// Edge-to-edge native AVPlayerViewController with end-of-clip notification,
/// playback progress reporting, audio ducking, and clean teardown.
private struct FullscreenAVPlayerView: UIViewControllerRepresentable {
    let url: URL
    let loop: Bool
    let muted: Bool
    let onReady: () -> Void
    let onProgress: (Double) -> Void
    let onFinished: () -> Void
    let onFailed: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIViewController(context: Context) -> AVPlayerViewController {
        configureAudioSession(muted: muted)

        let controller = AVPlayerViewController()
        controller.showsPlaybackControls = false
        controller.videoGravity = .resizeAspectFill
        controller.updatesNowPlayingInfoCenter = false
        controller.view.backgroundColor = .black

        let item = AVPlayerItem(url: url)
        let player: AVPlayer
        let coordinator = context.coordinator
        coordinator.onReady = onReady
        coordinator.onProgress = onProgress
        coordinator.onFinished = onFinished
        coordinator.onFailed = onFailed

        if loop {
            let queuePlayer = AVQueuePlayer(playerItem: item)
            queuePlayer.actionAtItemEnd = .none
            coordinator.looper = AVPlayerLooper(player: queuePlayer, templateItem: item)
            player = queuePlayer
        } else {
            let singlePlayer = AVPlayer(playerItem: item)
            singlePlayer.actionAtItemEnd = .pause
            coordinator.endObserver = NotificationCenter.default.addObserver(
                forName: .AVPlayerItemDidPlayToEndTime,
                object: item,
                queue: .main
            ) { [weak coordinator] _ in
                coordinator?.onProgress?(1.0)
                coordinator?.onFinished?()
            }
            player = singlePlayer
        }

        player.isMuted = muted
        coordinator.player = player

        coordinator.statusObservation = item.observe(\.status, options: [.new]) { [weak coordinator] observedItem, _ in
            DispatchQueue.main.async {
                switch observedItem.status {
                case .readyToPlay:
                    coordinator?.onReady?()
                case .failed:
                    coordinator?.onFailed?()
                default:
                    break
                }
            }
        }

        coordinator.timeObserver = player.addPeriodicTimeObserver(
            forInterval: CMTime(seconds: 0.1, preferredTimescale: 600),
            queue: .main
        ) { [weak coordinator, weak player] time in
            guard let duration = player?.currentItem?.duration,
                  duration.isNumeric,
                  duration.seconds > 0 else { return }
            let frac = max(0, min(1, time.seconds / duration.seconds))
            coordinator?.onProgress?(frac)
        }

        controller.player = player
        player.play()
        return controller
    }

    func updateUIViewController(_ uiViewController: AVPlayerViewController, context: Context) {
        let coordinator = context.coordinator
        coordinator.onReady = onReady
        coordinator.onProgress = onProgress
        coordinator.onFinished = onFinished
        coordinator.onFailed = onFailed

        if uiViewController.player?.isMuted != muted {
            uiViewController.player?.isMuted = muted
            configureAudioSession(muted: muted)
        }
    }

    static func dismantleUIViewController(_ uiViewController: AVPlayerViewController, coordinator: Coordinator) {
        coordinator.teardown()
        uiViewController.player?.pause()
        uiViewController.player = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
    }

    private func configureAudioSession(muted: Bool) {
        let session = AVAudioSession.sharedInstance()
        if muted {
            try? session.setCategory(.ambient, options: [.mixWithOthers])
        } else {
            try? session.setCategory(.playback, options: [.duckOthers])
        }
        try? session.setActive(true)
    }

    final class Coordinator {
        var player: AVPlayer?
        var looper: AVPlayerLooper?
        var endObserver: NSObjectProtocol?
        var statusObservation: NSKeyValueObservation?
        var timeObserver: Any?
        var onReady: (() -> Void)?
        var onProgress: ((Double) -> Void)?
        var onFinished: (() -> Void)?
        var onFailed: (() -> Void)?

        func teardown() {
            if let endObserver {
                NotificationCenter.default.removeObserver(endObserver)
                self.endObserver = nil
            }
            if let timeObserver, let player {
                player.removeTimeObserver(timeObserver)
                self.timeObserver = nil
            }
            statusObservation?.invalidate()
            statusObservation = nil
            looper?.disableLooping()
            looper = nil
            player?.pause()
            player = nil
        }

        deinit {
            teardown()
        }
    }
}
