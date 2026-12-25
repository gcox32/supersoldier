import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface DropdownProps<T extends string = string> {
  options: readonly DropdownOption<T>[];
  value: T;
  onChange: (value: T) => void;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  align?: 'left' | 'right';
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

/**
 * Parent Dropdown component for Project: Rebirth Web UI.
 * Replaces all native HTML <select> elements with a consistent SSR-themed,
 * keyboard-accessible listbox whose items bridge inter-item gaps via
 * `not-first:before:` pseudo-elements to eliminate hover deadspace.
 */
export function Dropdown<T extends string = string>({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  id,
  disabled = false,
  className = '',
  triggerClassName = '',
  menuClassName = '',
  align = 'left',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: DropdownProps<T>) {
  const generatedId = useId();
  const triggerId = id ?? `dropdown-trigger-${generatedId}`;
  const listboxId = `dropdown-listbox-${generatedId}`;

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const typeaheadRef = useRef<{ buffer: string; timer: number | null }>({
    buffer: '',
    timer: null,
  });

  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === value),
    [options, value]
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  function findNextEnabledIndex(start: number, delta: 1 | -1): number {
    if (options.length === 0) return -1;
    let idx = start;
    for (let step = 0; step < options.length; step++) {
      idx = (idx + delta + options.length) % options.length;
      if (!options[idx].disabled) return idx;
    }
    return -1;
  }

  function findEdgeEnabledIndex(fromStart: boolean): number {
    if (fromStart) {
      return options.findIndex((opt) => !opt.disabled);
    }
    for (let i = options.length - 1; i >= 0; i--) {
      if (!options[i].disabled) return i;
    }
    return -1;
  }

  function openMenu(initialIndex?: number) {
    if (disabled || options.length === 0) return;
    const fallback =
      selectedIndex >= 0 && !options[selectedIndex]?.disabled
        ? selectedIndex
        : findEdgeEnabledIndex(true);
    setActiveIndex(initialIndex ?? fallback);
    setOpen(true);
  }

  function closeMenu(restoreFocus = false) {
    setOpen(false);
    setActiveIndex(-1);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }

  function selectIndex(idx: number) {
    const opt = options[idx];
    if (!opt || opt.disabled) return;
    onChange(opt.value);
    closeMenu(true);
  }

  // Flip menu upward if there isn't enough viewport room below
  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const estimatedHeight = Math.min(options.length * 40 + 16, 272);
    setOpenUpward(spaceBelow < estimatedHeight && spaceAbove > spaceBelow);
  }, [open, options.length]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        closeMenu(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  // Scroll highlighted option into view
  useEffect(() => {
    if (!open || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  // Cleanup typeahead timer on unmount
  useEffect(() => {
    return () => {
      if (typeaheadRef.current.timer !== null) {
        window.clearTimeout(typeaheadRef.current.timer);
      }
    };
  }, []);

  function handleTypeahead(char: string) {
    const state = typeaheadRef.current;
    if (state.timer !== null) window.clearTimeout(state.timer);
    state.buffer += char.toLowerCase();
    state.timer = window.setTimeout(() => {
      state.buffer = '';
      state.timer = null;
    }, 500);

    const start = open && activeIndex >= 0 ? activeIndex : 0;
    for (let offset = 0; offset < options.length; offset++) {
      const idx = (start + offset) % options.length;
      const opt = options[idx];
      if (!opt.disabled && opt.label.toLowerCase().startsWith(state.buffer)) {
        if (open) {
          setActiveIndex(idx);
        } else {
          onChange(opt.value);
        }
        return;
      }
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;

    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setActiveIndex((prev) => findNextEnabledIndex(prev < 0 ? -1 : prev, 1));
        }
        break;
      }
      case 'ArrowUp': {
        e.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setActiveIndex((prev) => findNextEnabledIndex(prev < 0 ? 0 : prev, -1));
        }
        break;
      }
      case 'Home': {
        if (open) {
          e.preventDefault();
          setActiveIndex(findEdgeEnabledIndex(true));
        }
        break;
      }
      case 'End': {
        if (open) {
          e.preventDefault();
          setActiveIndex(findEdgeEnabledIndex(false));
        }
        break;
      }
      case 'Enter':
      case ' ': {
        e.preventDefault();
        if (!open) {
          openMenu();
        } else if (activeIndex >= 0) {
          selectIndex(activeIndex);
        }
        break;
      }
      case 'Escape': {
        if (open) {
          e.preventDefault();
          closeMenu(true);
        }
        break;
      }
      case 'Tab': {
        if (open) {
          closeMenu(false);
        }
        break;
      }
      default: {
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          handleTypeahead(e.key);
        }
      }
    }
  }

  const activeOptionId =
    open && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-[#0E110E] px-3 py-2 text-left text-sm text-[#EDE4CE] transition cursor-pointer focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
          open
            ? 'border-[#38BDF8] ring-1 ring-[#38BDF8]/30'
            : 'border-[#2E382E] hover:border-[#3F4D3F] focus:border-[#38BDF8]'
        } ${triggerClassName}`}
      >
        <span className={`truncate ${selectedOption ? 'text-[#EDE4CE]' : 'text-[#7A7566]'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#7A7566] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#67E8F9]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-labelledby={ariaLabelledBy ?? triggerId}
          className={`absolute z-40 max-h-64 min-w-full overflow-y-auto rounded-lg border border-[#2E382E] bg-[#151A15] p-1 shadow-2xl shadow-black/60 ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } ${align === 'right' ? 'right-0' : 'left-0'} ${menuClassName}`}
        >
          <div className="space-y-1">
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={opt.value}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  id={`${listboxId}-option-${idx}`}
                  type="button"
                  role="option"
                  disabled={opt.disabled}
                  aria-selected={isSelected}
                  onMouseEnter={() => {
                    if (!opt.disabled) setActiveIndex(idx);
                  }}
                  onClick={() => selectIndex(idx)}
                  className={`relative flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-sm transition cursor-pointer not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full not-first:before:h-[calc(0.25rem+1px)] disabled:cursor-not-allowed disabled:opacity-40 ${
                    isSelected
                      ? isHighlighted
                        ? 'border-[#38BDF8]/50 bg-[#0E3A4D]/90 text-[#67E8F9]'
                        : 'border-[#38BDF8]/35 bg-[#0E3A4D]/65 text-[#67E8F9]'
                      : isHighlighted
                        ? 'border-transparent bg-[#222922] text-[#EDE4CE]'
                        : 'border-transparent text-[#B3AA95] hover:bg-[#222922] hover:text-[#EDE4CE]'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{opt.label}</span>
                    {opt.description && (
                      <span className="block truncate font-mono text-[10px] uppercase text-[#7A7566]">
                        {opt.description}
                      </span>
                    )}
                  </span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#67E8F9]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
