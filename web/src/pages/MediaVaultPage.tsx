import React, { useState } from 'react';
import { Film, RefreshCw, RotateCcw, Upload } from 'lucide-react';
import type { MediaAsset } from '@supersoldier/shared';
import { useStore } from '../lib/store';
import { uploadMediaFile } from '../lib/supabase';
import { MediaFrame } from '../components/MediaFrame';
import { ModalDialog } from '../components/ModalDialog';

export function MediaVaultPage() {
  const { data, syncMode, updateMediaAsset, restoreMediaFromStorage } = useStore();
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleRestore() {
    setRestoring(true);
    try {
      await restoreMediaFromStorage();
    } finally {
      setRestoring(false);
    }
  }

  async function handleUpload(asset: MediaAsset, file: File) {
    setUploadingSlot(asset.slotKey);
    try {
      const url = await uploadMediaFile(file, `scenes/${asset.slotKey}`);
      const isVideo = file.type.startsWith('video/');
      await updateMediaAsset(asset.slotKey, {
        url,
        mediaType: isVideo ? 'video' : 'image',
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingSlot(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#C5A059]">
            PROJECT: REBIRTH // CLIPS & STILLS
          </span>
          <h1 className="font-[Oswald] text-3xl font-bold uppercase tracking-wider text-[#EDE4CE]">
            Media Vault
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#B3AA95]">
            Drop your motivational clips (`.mp4`/`.webm`) and reference stills (`.jpg`/`.png`) into
            each slot below. Changes sync to your mobile app via Supabase Storage so clips play
            fullscreen ahead of your training actions.
          </p>
        </div>
        {syncMode === 'supabase' && (
          <button
            type="button"
            disabled={restoring}
            onClick={() => void handleRestore()}
            className="flex items-center gap-2 rounded-lg border border-[#38BDF8]/50 bg-[#0E3A4D]/60 px-4 py-2 font-mono text-xs uppercase tracking-wider text-[#67E8F9] hover:bg-[#0E3A4D] disabled:opacity-50 transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${restoring ? 'animate-spin' : ''}`} />
            {restoring ? 'Restoring Clips...' : 'Restore Clips from Storage'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {data.mediaAssets.map((asset) => (
          <div key={asset.slotKey} className="ssr-card rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#0E3A4D] px-2 py-0.5 font-mono text-[10px] uppercase text-[#67E8F9]">
                    {asset.slotKey}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-[#7A7566]">
                    {asset.mediaType}
                  </span>
                </div>
                <h2 className="mt-1 font-[Oswald] text-xl uppercase tracking-wide text-[#EDE4CE]">
                  {asset.title}
                </h2>
                <p className="text-xs text-[#B3AA95]">{asset.caption}</p>
              </div>
              {asset.url && (
                <button
                  onClick={() => void updateMediaAsset(asset.slotKey, { url: null })}
                  className="flex items-center gap-1 rounded border border-[#2E382E] px-2.5 py-1 font-mono text-[11px] text-[#7A7566] hover:border-[#EF4444]/50 hover:text-[#EF4444] cursor-pointer"
                  title="Clear slot"
                >
                  <RotateCcw className="h-3 w-3" /> Clear
                </button>
              )}
            </div>

            <MediaFrame asset={asset} aspectClass="aspect-video" />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#38BDF8]/50 bg-[#0E3A4D]/25 px-3 py-2.5 text-center font-mono text-xs text-[#67E8F9] hover:bg-[#0E3A4D]/45 transition sm:col-span-5 cursor-pointer">
                <Upload className="-ml-1 h-4 w-4" />
                {uploadingSlot === asset.slotKey ? 'Uploading...' : 'Drop / Choose Clip'}
                <input
                  type="file"
                  accept="video/*,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUpload(asset, f);
                  }}
                />
              </label>

              <input
                type="url"
                value={asset.url ?? ''}
                placeholder="Or paste direct video/image URL..."
                onChange={(e) =>
                  void updateMediaAsset(asset.slotKey, { url: e.target.value || null })
                }
                className="rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-2 font-mono text-xs text-[#EDE4CE] placeholder-[#7A7566] sm:col-span-7"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-center">
              <div className="sm:col-span-8">
                <label className="block font-mono text-[10px] uppercase text-[#7A7566]">
                  Overlay Quote / Caption
                </label>
                <input
                  type="text"
                  value={asset.sceneQuote}
                  onChange={(e) =>
                    void updateMediaAsset(asset.slotKey, { sceneQuote: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3 py-1.5 font-mono text-xs text-[#EDE4CE]"
                />
              </div>

              <div className="flex items-center gap-4 pt-4 sm:col-span-4 sm:justify-end">
                <label className="flex items-center gap-1.5 font-mono text-xs text-[#B3AA95] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={asset.loop ?? true}
                    onChange={(e) =>
                      void updateMediaAsset(asset.slotKey, { loop: e.target.checked })
                    }
                    className="accent-[#38BDF8]"
                  />
                  Loop
                </label>
                <label className="flex items-center gap-1.5 font-mono text-xs text-[#B3AA95] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={asset.muted ?? true}
                    onChange={(e) =>
                      void updateMediaAsset(asset.slotKey, { muted: e.target.checked })
                    }
                    className="accent-[#38BDF8]"
                  />
                  Muted
                </label>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="ssr-card rounded-xl p-4 flex items-center gap-3 text-xs text-[#B3AA95]">
        <Film className="h-5 w-5 shrink-0 text-[#C5A059]" />
        <p>
          <strong className="text-[#EDE4CE]">Pro Tip for Short Movie Clips:</strong> Keep clips
          between 3–8 seconds in MP4 (H.264) under 10 MB for instant playback on mobile at the gym.
        </p>
      </div>

      <ModalDialog
        open={uploadError !== null}
        onClose={() => setUploadError(null)}
        title="Upload Failed"
        tone="warning"
        confirmLabel="Dismiss"
        description={uploadError}
      />
    </div>
  );
}
