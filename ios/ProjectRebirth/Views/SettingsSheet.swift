import AVKit
import PhotosUI
import SwiftUI

struct SettingsSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    @State private var activeSlot: SceneSlotKey? = nil
    @State private var pickerItem: PhotosPickerItem? = nil
    @State private var previewAsset: MediaAsset? = nil

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("https://YOUR_PROJECT.supabase.co", text: $store.supabaseUrl)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .keyboardType(.URL)
                    SecureField("Supabase Anon Key", text: $store.supabaseAnonKey)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()

                    Button {
                        Task { await store.refreshFromSupabase() }
                    } label: {
                        HStack {
                            Label(store.isSyncing ? "Syncing..." : "Sync Now with Desktop DB", systemImage: "arrow.triangle.2.circlepath")
                            Spacer()
                            if store.isSyncing { ProgressView() }
                        }
                    }
                    .disabled(!store.isSupabaseConfigured || store.isSyncing)

                    if let err = store.lastSyncError {
                        Text(err)
                            .font(.caption)
                            .foregroundStyle(SSRTheme.crimsonBright)
                    }
                } header: {
                    Text("Supabase Sync (Desktop ↔ iPhone)")
                } footer: {
                    Text("Paste your Supabase Project URL and Anon Key to sync exercises, blueprints, PRs, and movie clips with the Desktop Command Center.")
                }

                Section {
                    ForEach(SceneSlotKey.allCases) { slot in
                        let current = store.asset(for: slot)
                        let hasMedia = (current?.url?.isEmpty == false)
                        HStack(spacing: 10) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(current?.title ?? slot.rawValue)
                                    .font(.subheadline.weight(.semibold))
                                Text(hasMedia ? "Clip / still loaded ✓" : "Empty slot")
                                    .font(.caption)
                                    .foregroundStyle(hasMedia ? SSRTheme.success : SSRTheme.textMuted)
                            }
                            .contentShape(Rectangle())
                            .onTapGesture {
                                if let current, hasMedia {
                                    previewAsset = current
                                }
                            }
                            Spacer()
                            if let current, hasMedia {
                                Button {
                                    previewAsset = current
                                } label: {
                                    Label("Preview", systemImage: current.isVideo ? "play.fill" : "eye.fill")
                                        .labelStyle(.iconOnly)
                                        .font(.caption.weight(.bold))
                                        .frame(width: 30, height: 26)
                                        .background(SSRTheme.brassDim)
                                        .foregroundStyle(SSRTheme.brassBright)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel("Preview \(current.title)")
                            }
                            PhotosPicker(
                                selection: Binding(
                                    get: { activeSlot == slot ? pickerItem : nil },
                                    set: { newItem in
                                        activeSlot = slot
                                        pickerItem = newItem
                                    }
                                ),
                                matching: .any(of: [.images, .videos])
                            ) {
                                Text("Choose")
                                    .font(.caption.weight(.bold))
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 5)
                                    .background(SSRTheme.vitaRayDim)
                                    .foregroundStyle(SSRTheme.vitaRayBright)
                                    .clipShape(Capsule())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                } header: {
                    Text("SSR Media Vault (Load From iPhone Photos)")
                } footer: {
                    Text("Pick any Captain America: The First Avenger still or short clip directly from your iPhone Photos Library—no desktop required.")
                }
            }
            .onChange(of: pickerItem) { _, item in
                guard let item, let slot = activeSlot else { return }
                Task {
                    let isVideo = item.supportedContentTypes.contains { $0.conforms(to: .movie) || $0.conforms(to: .video) }
                    if let data = try? await item.loadTransferable(type: Data.self) {
                        await store.saveLocalMediaData(
                            data,
                            fileExtension: isVideo ? "mp4" : "jpg",
                            forSlot: slot,
                            isVideo: isVideo
                        )
                    }
                    pickerItem = nil
                }
            }
            .sheet(item: $previewAsset) { asset in
                MediaPreviewSheet(asset: asset)
            }
            .navigationTitle("SSR Vault & Sync")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
}

private struct MediaPreviewSheet: View {
    let asset: MediaAsset
    @Environment(\.dismiss) private var dismiss
    @State private var player: AVPlayer? = nil

    private var resolvedURL: URL? {
        guard let str = asset.url, !str.isEmpty else { return nil }
        return URL(string: str)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if let url = resolvedURL {
                        if asset.isVideo {
                            VideoPlayer(player: player)
                                .frame(height: 240)
                                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                                        .stroke(SSRTheme.borderBright, lineWidth: 1)
                                )
                                .onAppear {
                                    let p = AVPlayer(url: url)
                                    p.isMuted = false
                                    player = p
                                    p.play()
                                }
                                .onDisappear {
                                    player?.pause()
                                    player = nil
                                }
                        } else if url.isFileURL, let uiImage = UIImage(contentsOfFile: url.path) {
                            Image(uiImage: uiImage)
                                .resizable()
                                .scaledToFit()
                                .frame(maxWidth: .infinity)
                                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                        } else {
                            AsyncImage(url: url) { phase in
                                switch phase {
                                case .success(let image):
                                    image
                                        .resizable()
                                        .scaledToFit()
                                        .frame(maxWidth: .infinity)
                                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                case .failure:
                                    Text("Could not load image from URL.")
                                        .font(.caption)
                                        .foregroundStyle(SSRTheme.crimsonBright)
                                case .empty:
                                    ProgressView().tint(SSRTheme.vitaRay)
                                        .frame(maxWidth: .infinity, minHeight: 180)
                                @unknown default:
                                    EmptyView()
                                }
                            }
                        }
                    }

                    VStack(alignment: .leading, spacing: 8) {
                        HStack(spacing: 8) {
                            Text(asset.slotKey.uppercased())
                                .font(.system(size: 10, weight: .bold, design: .monospaced))
                                .foregroundStyle(SSRTheme.vitaRayBright)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(SSRTheme.vitaRayDim)
                                .clipShape(RoundedRectangle(cornerRadius: 5))

                            if asset.isVideo {
                                Text(asset.loop ? "LOOP" : "PLAY ONCE")
                                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.brassBright)
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(SSRTheme.brassDim)
                                    .clipShape(RoundedRectangle(cornerRadius: 5))

                                Text(asset.muted ? "MUTED IN APP" : "AUDIO ON")
                                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                                    .foregroundStyle(SSRTheme.textSecondary)
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(SSRTheme.bgElevated)
                                    .clipShape(RoundedRectangle(cornerRadius: 5))
                            }
                        }

                        if !asset.caption.isEmpty {
                            Text(asset.caption)
                                .font(.subheadline)
                                .foregroundStyle(SSRTheme.textSecondary)
                        }

                        if !asset.sceneQuote.isEmpty {
                            Text(asset.sceneQuote)
                                .font(.system(size: 12, weight: .medium, design: .monospaced))
                                .foregroundStyle(SSRTheme.textPrimary)
                                .padding(.top, 2)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .ssrCard()

                    if asset.isVideo {
                        Button {
                            player?.seek(to: .zero)
                            player?.play()
                        } label: {
                            Label("REPLAY FROM START", systemImage: "arrow.counterclockwise")
                                .font(.system(size: 12, weight: .bold, design: .monospaced))
                                .tracking(1.2)
                                .foregroundStyle(SSRTheme.bgPrimary)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 12)
                                .background(SSRTheme.vitaRay)
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                        }
                    }
                }
                .padding(16)
            }
            .background(SSRTheme.bgPrimary.ignoresSafeArea())
            .navigationTitle(asset.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
}
