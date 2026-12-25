import React from 'react';
import { Film, Image as ImageIcon } from 'lucide-react';
import type { MediaAsset } from '@supersoldier/shared';

interface MediaFrameProps {
  asset?: MediaAsset;
  url?: string | null;
  mediaType?: 'video' | 'image';
  quote?: string;
  label?: string;
  aspectClass?: string;
  controls?: boolean;
}

export function MediaFrame({
  asset,
  url,
  mediaType,
  quote,
  label,
  aspectClass = 'aspect-video',
  controls = true,
}: MediaFrameProps) {
  const resolvedUrl = url ?? asset?.url ?? null;
  const resolvedType = mediaType ?? asset?.mediaType ?? 'image';
  const resolvedQuote = quote ?? asset?.sceneQuote;
  const resolvedLabel = label ?? asset?.title ?? 'SSR ARCHIVE REEL';

  const isVideo =
    resolvedType === 'video' ||
    Boolean(resolvedUrl && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(resolvedUrl));

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-[#2E382E] bg-[#0B0E0B] ${aspectClass}`}
    >
      {/* Film strip top & bottom accent bars */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-2.5 film-perforations opacity-60" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-2.5 film-perforations opacity-60" />

      {resolvedUrl ? (
        isVideo ? (
          <video
            src={resolvedUrl}
            className="h-full w-full object-cover"
            autoPlay
            loop={asset?.loop ?? true}
            muted={asset?.muted ?? true}
            playsInline
            controls={controls}
          />
        ) : (
          <img
            src={resolvedUrl}
            alt={resolvedLabel}
            className="h-full w-full object-cover"
          />
        )
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.12)_0%,rgba(14,17,14,0.95)_70%)] p-5 text-center">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-[#38BDF8]/40 bg-[#0E3A4D]/40 text-[#67E8F9]">
            {resolvedType === 'video' ? <Film className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
          </div>
          <p className="font-[Oswald] text-xs uppercase tracking-[0.2em] text-[#C5A059]">
            {resolvedLabel}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#7A7566]">
            REEL SLOT EMPTY // DROP 1943 FILM CLIP OR STILL
          </p>
        </div>
      )}

      {resolvedQuote && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-3 pt-8">
          <p className="font-mono text-xs tracking-wide text-[#EDE4CE]/95 drop-shadow">
            {resolvedQuote}
          </p>
        </div>
      )}
    </div>
  );
}
