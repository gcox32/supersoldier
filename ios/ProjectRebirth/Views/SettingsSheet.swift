import PhotosUI
import SwiftUI

struct SettingsSheet: View {
    @EnvironmentObject var store: SSRStore
    @Environment(\.dismiss) var dismiss

    @State private var activeSlot: SceneSlotKey? = nil
    @State private var pickerItem: PhotosPickerItem? = nil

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
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(current?.title ?? slot.rawValue)
                                    .font(.subheadline.weight(.semibold))
                                Text(current?.url == nil ? "Empty slot" : "Clip / still loaded ✓")
                                    .font(.caption)
                                    .foregroundStyle(current?.url == nil ? SSRTheme.textMuted : SSRTheme.success)
                            }
                            Spacer()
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
