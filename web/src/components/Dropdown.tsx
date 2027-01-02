import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  keywords?: readonly string[];
  disabled?: boolean;
}

export interface DropdownProps<T extends string = string> {
  options: readonly DropdownOption<T>[];
  value: T;
  onChange: (value: T) => void;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  align?: 'left' | 'right';
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightMatches(text: string, query: string): React.ReactNode {
  const trimmed = query.trim();
  if (!trimmed) return text;
  const tokens = Array.from(
    new Set(
      trimmed
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
    )
  ).sort((a, b) => b.length - a.length);
  if (tokens.length === 0) return text;

  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);
  if (parts.length === 1) return text;

  return parts.map((part, i) => {
    const lower = part.toLowerCase();
    if (tokens.includes(lower)) {
      return (
        <mark
          key={i}
          className="rounded-[2px] bg-[#38BDF8]/20 px-0.5 text-[#67E8F9] font-medium"
        >
          {part}
        </mark>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function filterAndRankOptions<T extends string>(
  options: readonly DropdownOption<T>[],
  query: string
): readonly DropdownOption<T>[] {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return options;

  const ranked: Array<{ option: DropdownOption<T>; rank: number; index: number }> = [];

  for (let i = 0; i < options.length; i++) {
    const opt = options[i];
    const labelLower = opt.label.toLowerCase();
    const descLower = (opt.description ?? '').toLowerCase();
    const kwLower = (opt.keywords ?? []).join(' ').toLowerCase();
    const haystack = `${labelLower} ${descLower} ${kwLower}`;

    if (!tokens.every((t) => haystack.includes(t))) continue;

    let rank = 5;
    if (labelLower === q) {
      rank = 0;
    } else if (labelLower.startsWith(q)) {
      rank = 1;
    } else {
      const labelWords = labelLower.split(/[\s\-/()]+/);
      if (labelWords.some((w) => w.startsWith(q))) {
        rank = 2;
      } else if (labelLower.includes(q)) {
        rank = 3;
      } else if (tokens.every((t) => labelLower.includes(t))) {
        rank = 4;
      }
    }

    ranked.push({ option: opt, rank, index: i });
  }

  ranked.sort((a, b) => a.rank - b.rank || a.index - b.index);
  return ranked.map((entry) => entry.option);
}

/**
 * Parent Dropdown component for Project: Rebirth Web UI.
 * Replaces all native HTML <select> elements with a consistent SSR-themed,
 * keyboard-accessible listbox whose items bridge inter-item gaps via
 * `not-first:before:` pseudo-elements to eliminate hover deadspace.
 *
 * Pass `searchable` for long or entity-backed lists (such as exercises or foods)
 * to turn the trigger into an inline filterable combobox that reflects what is
 * being typed and lists all ranked matches with match highlighting.
 */
export function Dropdown<T extends string = string>({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  searchable = false,
  searchPlaceholder,
  emptyMessage = 'No matching options',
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
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const typeaheadRef = useRef<{ buffer: string; timer: number | null }>({
    buffer: '',
    timer: null,
  });

  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [query, setQuery] = useState('');

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const visibleOptions = useMemo(
    () => (searchable ? filterAndRankOptions(options, query) : options),
    [searchable, options, query]
  );

  const selectedVisibleIndex = useMemo(
    () => visibleOptions.findIndex((opt) => opt.value === value),
    [visibleOptions, value]
  );

  const trimmedQuery = query.trim();
  const isFiltering = searchable && trimmedQuery.length > 0;

  function findNextEnabledIndex(
    list: readonly DropdownOption<T>[],
    start: number,
    delta: 1 | -1
  ): number {
    if (list.length === 0) return -1;
    let idx = start;
    for (let step = 0; step < list.length; step++) {
      idx = (idx + delta + list.length) % list.length;
      if (!list[idx].disabled) return idx;
    }
    return -1;
  }

  function findEdgeEnabledIndex(
    list: readonly DropdownOption<T>[],
    fromStart: boolean
  ): number {
    if (fromStart) {
      return list.findIndex((opt) => !opt.disabled);
    }
    for (let i = list.length - 1; i >= 0; i--) {
      if (!list[i].disabled) return i;
    }
    return -1;
  }

  function openMenu(initialIndex?: number) {
    if (disabled || options.length === 0) return;
    const list = searchable ? filterAndRankOptions(options, query) : options;
    const selectedIdx = list.findIndex((opt) => opt.value === value);
    const fallback =
      selectedIdx >= 0 && !list[selectedIdx]?.disabled
        ? selectedIdx
        : findEdgeEnabledIndex(list, true);
    setActiveIndex(initialIndex ?? fallback);
    setOpen(true);
  }

  function closeMenu(restoreFocus = false) {
    setOpen(false);
    setActiveIndex(-1);
    setQuery('');
    if (restoreFocus) {
      if (searchable) {
        inputRef.current?.focus();
      } else {
        triggerRef.current?.focus();
      }
    }
  }

  function selectIndex(idx: number) {
    const opt = visibleOptions[idx];
    if (!opt || opt.disabled) return;
    onChange(opt.value);
    closeMenu(true);
  }

  // Flip menu upward if there isn't enough viewport room below when opening
  useLayoutEffect(() => {
    const anchor = searchable ? inputRef.current : triggerRef.current;
    if (!open || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const estimatedHeight = Math.min(options.length * 40 + 44, 296);
    setOpenUpward(spaceBelow < estimatedHeight && spaceAbove > spaceBelow);
  }, [open, searchable, options.length]);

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
  }, [open, activeIndex, visibleOptions]);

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

  function handleButtonKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;

    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setActiveIndex((prev) =>
            findNextEnabledIndex(visibleOptions, prev < 0 ? -1 : prev, 1)
          );
        }
        break;
      }
      case 'ArrowUp': {
        e.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setActiveIndex((prev) =>
            findNextEnabledIndex(visibleOptions, prev < 0 ? 0 : prev, -1)
          );
        }
        break;
      }
      case 'Home': {
        if (open) {
          e.preventDefault();
          setActiveIndex(findEdgeEnabledIndex(visibleOptions, true));
        }
        break;
      }
      case 'End': {
        if (open) {
          e.preventDefault();
          setActiveIndex(findEdgeEnabledIndex(visibleOptions, false));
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

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const nextQuery = e.target.value;
    setQuery(nextQuery);
    const nextList = filterAndRankOptions(options, nextQuery);
    if (!open) {
      setOpen(true);
    }
    if (nextQuery.trim().length > 0) {
      setActiveIndex(findEdgeEnabledIndex(nextList, true));
    } else {
      const selIdx = nextList.findIndex((opt) => opt.value === value);
      setActiveIndex(
        selIdx >= 0 && !nextList[selIdx]?.disabled
          ? selIdx
          : findEdgeEnabledIndex(nextList, true)
      );
    }
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;

    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setActiveIndex((prev) =>
            findNextEnabledIndex(visibleOptions, prev < 0 ? -1 : prev, 1)
          );
        }
        break;
      }
      case 'ArrowUp': {
        e.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setActiveIndex((prev) =>
            findNextEnabledIndex(visibleOptions, prev < 0 ? 0 : prev, -1)
          );
        }
        break;
      }
      case 'Enter': {
        e.preventDefault();
        if (!open) {
          openMenu();
        } else if (activeIndex >= 0 && activeIndex < visibleOptions.length) {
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
      case 'Backspace':
      case 'Delete': {
        if (!open) {
          e.preventDefault();
          setQuery('');
          openMenu();
        }
        break;
      }
      default: {
        if (!open && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          const nextQuery = e.key;
          const nextList = filterAndRankOptions(options, nextQuery);
          setQuery(nextQuery);
          setOpen(true);
          setActiveIndex(findEdgeEnabledIndex(nextList, true));
        }
        break;
      }
    }
  }

  function handleClearQuery(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    setQuery('');
    const selIdx = options.findIndex((opt) => opt.value === value);
    setActiveIndex(
      selIdx >= 0 && !options[selIdx]?.disabled
        ? selIdx
        : findEdgeEnabledIndex(options, true)
    );
    inputRef.current?.focus();
  }

  const activeOptionId =
    open && activeIndex >= 0 && activeIndex < visibleOptions.length
      ? `${listboxId}-option-${activeIndex}`
      : undefined;

  const inputValue = open ? query : selectedOption ? selectedOption.label : '';
  const inputPlaceholder = open
    ? selectedOption
      ? selectedOption.label
      : (searchPlaceholder ?? placeholder)
    : placeholder;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {searchable ? (
        <div
          className={`flex w-full items-center gap-2 rounded-lg border bg-[#0E110E] px-3 py-2 text-sm text-[#EDE4CE] transition ${
            disabled
              ? 'cursor-not-allowed opacity-50 border-[#2E382E]'
              : open
                ? 'border-[#38BDF8] ring-1 ring-[#38BDF8]/30'
                : 'border-[#2E382E] hover:border-[#3F4D3F] focus-within:border-[#38BDF8]'
          } ${triggerClassName}`}
        >
          <Search
            className={`h-3.5 w-3.5 shrink-0 transition-colors ${
              open ? 'text-[#67E8F9]' : 'text-[#7A7566]'
            }`}
          />
          <input
            ref={inputRef}
            id={triggerId}
            type="text"
            role="combobox"
            disabled={disabled}
            autoComplete="off"
            spellCheck={false}
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            value={inputValue}
            placeholder={inputPlaceholder}
            onClick={() => {
              if (!open) openMenu();
            }}
            onChange={handleInputChange}
            onKeyDown={handleInputKeyDown}
            className="min-w-0 flex-1 bg-transparent text-sm text-[#EDE4CE] placeholder:text-[#7A7566] focus:outline-none disabled:cursor-not-allowed"
          />
          {open && query.length > 0 && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Clear search"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClearQuery}
              className="rounded p-0.5 text-[#7A7566] transition hover:bg-[#222922] hover:text-[#EDE4CE] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            aria-label={open ? 'Close options' : 'Open options'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (open) {
                closeMenu(false);
              } else {
                openMenu();
                inputRef.current?.focus();
              }
            }}
            className="shrink-0 text-[#7A7566] transition hover:text-[#EDE4CE] cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-150 ${
                open ? 'rotate-180 text-[#67E8F9]' : ''
              }`}
            />
          </button>
        </div>
      ) : (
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
          onKeyDown={handleButtonKeyDown}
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
      )}

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-labelledby={ariaLabelledBy ?? triggerId}
          className={`absolute z-40 flex max-h-72 min-w-full flex-col rounded-lg border border-[#2E382E] bg-[#151A15] shadow-2xl shadow-black/60 ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } ${align === 'right' ? 'right-0' : 'left-0'} ${menuClassName}`}
        >
          {isFiltering && (
            <div className="flex items-center justify-between gap-2 border-b border-[#242C24] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
              <span>
                {visibleOptions.length}{' '}
                {visibleOptions.length === 1 ? 'match' : 'matches'}
              </span>
              {visibleOptions.length > 0 && (
                <span className="text-[#5E5A4E]">↑↓ · Enter</span>
              )}
            </div>
          )}

          <div className="overflow-y-auto p-1">
            {visibleOptions.length === 0 ? (
              <div className="px-3 py-4 text-center font-mono text-xs text-[#7A7566]">
                {isFiltering ? `No matches for "${trimmedQuery}"` : emptyMessage}
              </div>
            ) : (
              <div className="space-y-1">
                {visibleOptions.map((opt, idx) => {
                  const isSelected = idx === selectedVisibleIndex;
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
                      onMouseDown={(e) => e.preventDefault()}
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
                        <span className="block truncate">
                          {isFiltering ? highlightMatches(opt.label, trimmedQuery) : opt.label}
                        </span>
                        {opt.description && (
                          <span className="block truncate font-mono text-[10px] uppercase text-[#7A7566]">
                            {isFiltering
                              ? highlightMatches(opt.description, trimmedQuery)
                              : opt.description}
                          </span>
                        )}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#67E8F9]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
