import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  /**
   * Optional icon — omit unless genuinely helpful (e.g. distinct physical
   * input modalities like Mic vs Camera). Text-only labels are preferred.
   */
  icon?: React.ReactNode;
  title?: string;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /**
   * Visual scale:
   * - 'md' (default): Oswald uppercase, suited for primary view & section switchers.
   * - 'sm': Compact JetBrains Mono uppercase, suited for secondary/inline controls.
   */
  size?: 'sm' | 'md';
  /**
   * Recessed track surface:
   * - 'bar' (default): #101410, suited for page headers.
   * - 'inset': #0B0E0B, suited for controls inside `.ssr-card` toolbars/modals.
   */
  surface?: 'bar' | 'inset';
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

interface ThumbRect {
  left: number;
  width: number;
}

/**
 * Horizontal & vertical overhang (in px) measured from the track's inner padding box.
 * Because the track has a 1px border, 4px yields a clean 3px physical overflow past
 * the outer border on all four sides (top, bottom, left, right).
 */
const THUMB_OVERFLOW_X = 4;

/**
 * Shared parent SegmentedControl component for Project: Rebirth Web UI.
 *
 * Enforces the SSR visual rules for multi-option thumb sliders:
 * - Animated sliding thumb transition on switch (GPU-accelerated translate3d + width).
 * - Elevated thumb that physically overflows the recessed track vertically and horizontally.
 * - Text-first design (icons are optional and omitted unless genuinely helpful).
 * - Full keyboard navigation (ArrowLeft / ArrowRight / Home / End) and form-safe buttons.
 */
export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  size = 'md',
  surface = 'bar',
  className = '',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: SegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [thumb, setThumb] = useState<ThumbRect | null>(null);
  const [animateReady, setAnimateReady] = useState(false);

  const selectedIndex = options.findIndex((opt) => opt.value === value);

  const measureThumb = useCallback(() => {
    const activeButton = selectedIndex >= 0 ? optionRefs.current[selectedIndex] : null;
    if (!activeButton) {
      setThumb(null);
      return;
    }
    const nextLeft = activeButton.offsetLeft - THUMB_OVERFLOW_X;
    const nextWidth = activeButton.offsetWidth + THUMB_OVERFLOW_X * 2;
    setThumb((prev) =>
      prev && prev.left === nextLeft && prev.width === nextWidth
        ? prev
        : { left: nextLeft, width: nextWidth }
    );
  }, [selectedIndex]);

  // Measure synchronously before paint whenever value, options, or size changes
  useLayoutEffect(() => {
    measureThumb();
  }, [measureThumb, options, size]);

  // Enable slide transition only after initial thumb position has painted
  useEffect(() => {
    if (!thumb || animateReady) return;
    const rafId = window.requestAnimationFrame(() => {
      setAnimateReady(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [thumb, animateReady]);

  // Keep thumb aligned on container resize or webfont load (Oswald / JetBrains Mono)
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const ro = new ResizeObserver(() => {
      measureThumb();
    });
    ro.observe(track);

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) measureThumb();
      });
    }

    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [measureThumb]);

  function findNextEnabledIndex(start: number, delta: 1 | -1): number {
    if (options.length === 0) return -1;
    let idx = start;
    for (let step = 0; step < options.length; step++) {
      idx = (idx + delta + options.length) % options.length;
      if (!options[idx].disabled) return idx;
    }
    return -1;
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let targetIdx = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      targetIdx = findNextEnabledIndex(index, 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      targetIdx = findNextEnabledIndex(index, -1);
    } else if (event.key === 'Home') {
      targetIdx = options.findIndex((o) => !o.disabled);
    } else if (event.key === 'End') {
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i].disabled) {
          targetIdx = i;
          break;
        }
      }
    }

    if (targetIdx >= 0 && targetIdx !== index) {
      event.preventDefault();
      onChange(options[targetIdx].value);
      optionRefs.current[targetIdx]?.focus();
    }
  }

  const trackSurfaceClass =
    surface === 'inset' ? 'bg-[#0B0E0B]' : 'bg-[#101410]';

  const buttonSizeClass =
    size === 'sm'
      ? 'gap-1 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider'
      : 'gap-1.5 px-3.5 py-1.5 font-[Oswald] text-xs uppercase tracking-wider';

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={`relative mx-1 my-1 inline-flex items-center rounded-lg border border-[#2E382E] shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)] select-none ${trackSurfaceClass} ${className}`}
    >
      {/* Elevated sliding thumb — overflows track vertically (-top-1/-bottom-1) and horizontally */}
      {thumb && (
        <span
          aria-hidden="true"
          style={{
            width: `${thumb.width}px`,
            transform: `translate3d(${thumb.left}px, 0, 0)`,
          }}
          className={`pointer-events-none absolute -top-1 -bottom-1 left-0 z-0 rounded-lg border border-[#38BDF8]/65 bg-gradient-to-b from-[#134E68] to-[#0E3A4D] shadow-[0_2px_10px_rgba(0,0,0,0.55),0_0_12px_rgba(56,189,248,0.22),inset_0_1px_0_rgba(103,232,249,0.28)] ${
            animateReady
              ? 'transition-[transform,width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
              : ''
          }`}
        />
      )}

      {options.map((opt, idx) => {
        const active = opt.value === value;
        const isTabbable = active || (selectedIndex < 0 && idx === 0);
        return (
          <button
            key={opt.value}
            ref={(el) => {
              optionRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={opt.disabled ? -1 : isTabbable ? 0 : -1}
            disabled={opt.disabled}
            title={opt.title}
            onClick={() => {
              if (!opt.disabled && opt.value !== value) {
                onChange(opt.value);
              }
            }}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-lg transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/70 ${buttonSizeClass} ${
              opt.disabled
                ? 'cursor-not-allowed opacity-40 text-[#7A7566]'
                : active
                  ? 'cursor-pointer text-[#67E8F9]'
                  : 'cursor-pointer text-[#B3AA95] hover:text-[#EDE4CE]'
            }`}
          >
            {opt.icon && <span className="inline-flex shrink-0 items-center">{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
