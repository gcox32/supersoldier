import AVKit
import SwiftUI
import UIKit

struct SSRReelView: View {
    var asset: MediaAsset? = nil
    var urlString: String? = nil
    var isVideoOverride: Bool? = nil
    var quote: String? = nil
    var label: String? = nil
    var height: CGFloat = 200

    private var resolvedUrl: URL? {
        guard let str = urlString ?? asset?.url, !str.isEmpty else { return nil }
        return URL(string: str)
    }

    private var isVideo: Bool {
        if let isVideoOverride { return isVideoOverride }
        if let asset { return asset.isVideo }
        guard let lower = resolvedUrl?.absoluteString.lowercased() else { return false }
        return lower.hasSuffix(".mp4") || lower.hasSuffix(".mov") || lower.hasSuffix(".m4v")
    }

    private var displayQuote: String? {
        let q = quote ?? asset?.sceneQuote
        return (q?.isEmpty == false) ? q : nil
    }

    private var displayLabel: String {
        label ?? asset?.title ?? "SSR ARCHIVE REEL"
    }

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            // Use Color.clear as the layout anchor so scaledToFill images never push
            // HStacks or ScrollViews wider than the screen.
            Color.clear
                .frame(maxWidth: .infinity)
                .frame(height: height)
                .overlay {
                    if let url = resolvedUrl {
                        if isVideo {
                            LoopingVideoPlayer(
                                url: url,
                                loop: asset?.loop ?? true,
                                muted: asset?.muted ?? true
                            )
                        } else if url.isFileURL, let uiImage = UIImage(contentsOfFile: url.path) {
                            Image(uiImage: uiImage)
                                .resizable()
                                .scaledToFill()
                        } else {
                            AsyncImage(url: url) { phase in
                                switch phase {
                                case .success(let image):
                                    image
                                        .resizable()
                                        .scaledToFill()
                                case .failure:
                                    placeholderView
                                case .empty:
                                    ZStack {
                                        SSRTheme.bgPrimary
                                        ProgressView().tint(SSRTheme.vitaRay)
                                    }
                                @unknown default:
                                    placeholderView
                                }
                            }
                        }
                    } else {
                        placeholderView
                    }
                }
                .clipped()

            // Subtle 1943 film-strip top/bottom vignette
            if let displayQuote {
                LinearGradient(
                    colors: [.clear, .black.opacity(0.82)],
                    startPoint: .top,
                    endPoint: .bottom
                )
                .frame(height: 64)
                .allowsHitTesting(false)

                Text(displayQuote)
                    .font(.system(size: 11, weight: .medium, design: .monospaced))
                    .foregroundStyle(SSRTheme.textPrimary)
                    .lineLimit(2)
                    .padding(.horizontal, 12)
                    .padding(.bottom, 10)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: height)
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .stroke(SSRTheme.borderBright, lineWidth: 1)
        )
    }

    private var placeholderView: some View {
        ZStack {
            RadialGradient(
                colors: [SSRTheme.vitaRayDim.opacity(0.65), SSRTheme.bgPrimary],
                center: .center,
                startRadius: 8,
                endRadius: 180
            )
            VStack(spacing: 6) {
                Image(systemName: isVideo ? "film.stack" : "photo.on.rectangle.angled")
                    .font(.system(size: 24, weight: .semibold))
                    .foregroundStyle(SSRTheme.vitaRayBright)
                Text(displayLabel.uppercased())
                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                    .tracking(1.3)
                    .foregroundStyle(SSRTheme.brassBright)
                    .multilineTextAlignment(.center)
                Text("ADD CLIP OR STILL IN SETTINGS / DESKTOP VAULT")
                    .font(.system(size: 9, design: .monospaced))
                    .foregroundStyle(SSRTheme.textMuted)
            }
            .padding(.horizontal, 16)
        }
    }
}

/// Seamless native AVPlayerView for short looping movie clips
struct LoopingVideoPlayer: UIViewControllerRepresentable {
    let url: URL
    var loop: Bool = true
    var muted: Bool = true

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIViewController(context: Context) -> AVPlayerViewController {
        let controller = AVPlayerViewController()
        controller.showsPlaybackControls = false
        controller.videoGravity = .resizeAspectFill
        controller.view.backgroundColor = .black

        let item = AVPlayerItem(url: url)
        let queuePlayer = AVQueuePlayer(playerItem: item)
        queuePlayer.isMuted = muted
        if loop {
            context.coordinator.looper = AVPlayerLooper(player: queuePlayer, templateItem: item)
        }
        controller.player = queuePlayer
        queuePlayer.play()
        return controller
    }

    func updateUIViewController(_ uiViewController: AVPlayerViewController, context: Context) {
        uiViewController.player?.isMuted = muted
    }

    final class Coordinator {
        var looper: AVPlayerLooper?
    }
}
