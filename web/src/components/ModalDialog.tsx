import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Info, X } from 'lucide-react';

export type ModalDialogTone = 'danger' | 'warning' | 'info';

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  /**
   * When provided, renders a two-button confirmation dialog (Cancel + Confirm).
   * When omitted, renders a single-button notice/alert dialog.
   */
  onConfirm?: () => void | Promise<void>;
  title: string;
  eyebrow?: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ModalDialogTone;
  busy?: boolean;
  closeOnBackdrop?: boolean;
}

const TONE_STYLES: Record<
  ModalDialogTone,
  {
    border: string;
    eyebrow: string;
    iconBox: string;
    confirmBtn: string;
    defaultEyebrow: string;
  }
> = {
  danger: {
    border: 'border-[#C83232]/60',
    eyebrow: 'text-[#EF4444]',
    iconBox: 'border-[#C83232]/50 bg-[#471515]/70 text-[#EF4444]',
    confirmBtn:
      'border-[#C83232] bg-[#C83232] text-[#EDE4CE] hover:bg-[#DC2626] focus-visible:ring-[#EF4444]',
    defaultEyebrow: 'DESTRUCTIVE ACTION',
  },
  warning: {
    border: 'border-[#C5A059]/60',
    eyebrow: 'text-[#E2C07A]',
    iconBox: 'border-[#C5A059]/50 bg-[#3D3118]/70 text-[#E2C07A]',
    confirmBtn:
      'border-[#C5A059] bg-[#C5A059] text-[#0E110E] hover:bg-[#E2C07A] focus-visible:ring-[#E2C07A]',
    defaultEyebrow: 'ADVISORY NOTICE',
  },
  info: {
    border: 'border-[#38BDF8]/50',
    eyebrow: 'text-[#67E8F9]',
    iconBox: 'border-[#38BDF8]/40 bg-[#0E3A4D]/70 text-[#67E8F9]',
    confirmBtn:
      'border-[#38BDF8] bg-[#38BDF8] text-[#0E110E] hover:bg-[#67E8F9] focus-visible:ring-[#67E8F9]',
    defaultEyebrow: 'SSR NOTICE',
  },
};

/**
 * Shared SSR-themed modal dialog for Project: Rebirth Web UI.
 * Replaces all native browser confirmation, alert, and prompt dialogs with
 * an accessible, keyboard-friendly modal that matches the SSR dossier aesthetic.
 */
export function ModalDialog({
  open,
  onClose,
  onConfirm,
  title,
  eyebrow,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'info',
  busy = false,
  closeOnBackdrop = true,
}: ModalDialogProps) {
  const generatedId = useId();
  const titleId = `modal-dialog-title-${generatedId}`;
  const descId = `modal-dialog-desc-${generatedId}`;

  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const isConfirmMode = Boolean(onConfirm);
  const resolvedConfirmLabel = confirmLabel ?? (isConfirmMode ? 'Confirm' : 'OK');
  const styles = TONE_STYLES[tone];

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // For destructive confirmations, focus Cancel first to prevent accidental Enter confirmation.
    const initialTarget =
      isConfirmMode && tone === 'danger' ? cancelBtnRef.current : confirmBtnRef.current;
    initialTarget?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busy) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      previousFocusRef.current?.focus();
    };
  }, [open, busy, isConfirmMode, tone, onClose]);

  if (!open) return null;

  const Icon = tone === 'info' ? Info : AlertTriangle;

  const content = (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (closeOnBackdrop && !busy && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role={isConfirmMode || tone !== 'info' ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={`ssr-card w-full max-w-md rounded-xl border ${styles.border} bg-[#151A15] shadow-2xl shadow-black/70`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#2E382E] px-5 py-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${styles.iconBox}`}
            >
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <p className={`font-mono text-[10px] uppercase tracking-widest ${styles.eyebrow}`}>
                {eyebrow ?? styles.defaultEyebrow}
              </p>
              <h2
                id={titleId}
                className="mt-0.5 font-[Oswald] text-xl font-bold uppercase tracking-wider text-[#EDE4CE]"
              >
                {title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded p-1 text-[#7A7566] transition hover:text-[#EDE4CE] disabled:opacity-40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {description && (
          <div id={descId} className="px-5 py-4 text-sm leading-relaxed text-[#B3AA95]">
            {description}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#2E382E] bg-[#111511]/70 px-5 py-3.5 rounded-b-xl">
          {isConfirmMode && (
            <button
              ref={cancelBtnRef}
              type="button"
              disabled={busy}
              onClick={onClose}
              className="rounded-lg border border-[#2E382E] bg-[#151A15] px-4 py-2 font-mono text-xs uppercase tracking-wider text-[#B3AA95] transition hover:border-[#3F4D3F] hover:text-[#EDE4CE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] disabled:opacity-50 cursor-pointer"
            >
              {cancelLabel}
            </button>
          )}
          <button
            ref={confirmBtnRef}
            type="button"
            disabled={busy}
            onClick={() => {
              if (onConfirm) {
                void onConfirm();
              } else {
                onClose();
              }
            }}
            className={`rounded-lg border px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 cursor-pointer ${styles.confirmBtn}`}
          >
            {resolvedConfirmLabel}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
