import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  subtitle?: string;
  accent?: 'cyan' | 'green' | 'brass';
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const ACCENT_EYEBROW: Record<NonNullable<SlideOverDrawerProps['accent']>, string> = {
  cyan: 'text-[#67E8F9]',
  green: 'text-[#4ADE80]',
  brass: 'text-[#E2C07A]',
};

const TRANSITION_MS = 220;

/**
 * Reusable SSR-styled right-side slide-over drawer for inspecting item details
 * with a sticky navigation footer.
 */
export function SlideOverDrawer({
  open,
  onClose,
  title,
  eyebrow,
  subtitle,
  accent = 'cyan',
  footer,
  children,
}: SlideOverDrawerProps) {
  const generatedId = useId();
  const titleId = `slide-over-title-${generatedId}`;

  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Manage mount/unmount lifecycle so both slide-in and slide-out animate smoothly.
  useEffect(() => {
    if (open) {
      setMounted(true);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    setVisible(false);
    const timer = window.setTimeout(() => {
      setMounted(false);
    }, TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Keyboard (Escape) & focus restoration.
  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!mounted) return null;

  const content = (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-200 motion-reduce:transition-none ${
        visible ? 'bg-black/60 opacity-100 backdrop-blur-[2px]' : 'bg-black/0 opacity-0 pointer-events-none'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`flex h-full w-full max-w-lg flex-col border-l border-[#2E382E] bg-[#121612] shadow-2xl shadow-black/80 transition-transform duration-200 ease-out motion-reduce:transition-none ${
          visible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#2E382E] bg-[#151A15] px-5 py-4">
          <div className="min-w-0">
            {eyebrow && (
              <p className={`font-mono text-[10px] uppercase tracking-widest ${ACCENT_EYEBROW[accent]}`}>
                {eyebrow}
              </p>
            )}
            <h2
              id={titleId}
              className="mt-0.5 truncate font-[Oswald] text-2xl font-bold uppercase tracking-wider text-[#EDE4CE]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 font-mono text-xs text-[#7A7566]">{subtitle}</p>
            )}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close detail panel"
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#2E382E] bg-[#111511] text-[#B3AA95] transition hover:border-[#3F4D3F] hover:text-[#EDE4CE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>

        {/* Sticky Footer */}
        {footer && (
          <div className="shrink-0 border-t border-[#2E382E] bg-[#111511]/95 px-5 py-4">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
