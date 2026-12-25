# Project: Rebirth — Web UI Design Document

This document defines the visual language, interaction principles, and reusable component standards for the **Project: Rebirth** Desktop SSR Command Center (`web/`).

---

## 1. Visual Identity & Tokens

The Web UI follows a 1943 Strategic Scientific Reserve (SSR) dossier aesthetic defined in `shared/src/theme.ts` and `web/src/index.css`.

- **Surfaces**: Bunker Olive-Charcoal (`#0E110E` primary, `#121612` sidebar/rows, `#151A15`–`#1B211B` cards/menus, `#222922` hover elevation) with `#2E382E` structural borders (`#3F4D3F` on hover).
- **Typography**:
  - Display headings: `Oswald` (`--font-display`), uppercase with wide tracking.
  - Body & controls: `Inter` (`--font-sans`).
  - Metadata, labels, timestamps, metrics: `JetBrains Mono` (`--font-mono`).
- **Accents**:
  - **Vita-Ray Cyan** (`#38BDF8` / `#67E8F9` / `#0E3A4D`): Active states, primary actions, focus rings, saturation progress.
  - **Tarnished Brass** (`#C5A059` / `#E2C07A` / `#3D3118`): Codenames, secondary highlights, bulk/archive actions.
  - **Classified Crimson** (`#C83232` / `#EF4444` / `#471515`): Stamps, PR badges, destructive actions.
- **Branding**: Always display **`Project: Rebirth`** (or **`PROJECT: REBIRTH`** in all-caps contexts). Never display "Project Rebirth" or "ProjectRebirth" in UI copy or documentation.

---

## 2. Core Web UI Interaction Principles

### Principle 1: Zero Hover Deadspace Between List Items

**Rule:** Interactive vertical lists must never have unhoverable deadspace between adjacent items. Moving the pointer from one list item to the next must transition seamlessly from one item's hover state directly into the next item's hover state—with no cursor flicker or dead click zones in the gap.

**Implementation:** Use Tailwind CSS v4 `not-first:before:` pseudo-elements on every interactive list item to span the vertical gap above it.

```tsx
<div className="space-y-1">
  {items.map((item) => (
    <button
      key={item.id}
      className="relative flex w-full items-center rounded-lg border border-transparent px-3 py-2.5
        not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0
        not-first:before:bottom-full not-first:before:h-[calc(0.25rem+1px)]
        hover:bg-[#1C221C]"
    >
      ...
    </button>
  ))}
</div>
```

#### Sizing Guide

In CSS, `bottom: 100%` (`bottom-full`) aligns the pseudo-element's bottom edge with the item's top **padding edge**. When a list item has a `1px` border, add `1px` to the gap height so the pseudo-element crosses the item's own top border and completely fills the inter-item gap without overlapping the previous item.

| Container Gap Class | Gap Size | Bordered Item (`border`) | Borderless Item |
| --- | --- | --- | --- |
| `space-y-1` / `gap-1` | `0.25rem` (`4px`) | `not-first:before:h-[calc(0.25rem+1px)]` | `not-first:before:h-1` |
| `space-y-2` / `gap-2` | `0.5rem` (`8px`) | `not-first:before:h-[calc(0.5rem+1px)]` | `not-first:before:h-2` |
| `space-y-2.5` / `gap-2.5` | `0.625rem` (`10px`) | `not-first:before:h-[calc(0.625rem+1px)]` | `not-first:before:h-2.5` |
| `space-y-3` / `gap-3` | `0.75rem` (`12px`) | `not-first:before:h-[calc(0.75rem+1px)]` | `not-first:before:h-3` |

#### Requirements & Guardrails
- Always set `relative` on the list item and **never** put `overflow-hidden` on an item that relies on `not-first:before:bottom-full` (overflow clipping would cut off the hover bridge).
- Keep border width consistent between active and inactive states (e.g., `border border-transparent` when inactive, `border-[#38BDF8]/40` when active) to prevent layout shift and guarantee exact gap coverage.
- Apply this pattern to **every** stacked interactive list, including navigation menus (`App.tsx`), master-detail lists (`ExercisesPage.tsx`, `TemplatesPage.tsx`), and popover option lists (`Dropdown.tsx`).

---

### Principle 2: No Native HTML `<select>` Elements — Always Use the Parent `Dropdown`

**Rule:** Never use the native HTML `<select>` or `<option>` elements anywhere in the Web UI. All selection controls must use the shared parent component **`Dropdown`** (`web/src/components/Dropdown.tsx`).

**Rationale:**
- Native `<select>` popups are OS-rendered and break the SSR dark-mode visual language.
- Native `<select>` options cannot render secondary metadata (e.g., muscle group sub-labels) or enforce Principle 1 (zero hover deadspace between options).
- Centralizing selection behavior in one parent component ensures uniform focus rings, keyboard shortcuts, and viewport collision handling everywhere.

#### Component API (`web/src/components/Dropdown.tsx`)

```tsx
import { Dropdown, type DropdownOption } from '../components/Dropdown';

const options: DropdownOption<MuscleGroup>[] = [
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back', description: 'Pulling' },
];

<Dropdown
  value={muscle}
  onChange={setMuscle}
  options={options}
  placeholder="Select muscle..."
  aria-label="Primary muscle group"
  className="w-full"
/>
```

#### Built-in Guarantees
- **Form safety:** Trigger and option elements explicitly use `type="button"` so opening or choosing an option never accidentally submits an enclosing `<form>`.
- **Zero hover deadspace:** Option items inside the popover menu implement Principle 1 via `not-first:before:` pseudo-elements.
- **Full keyboard & ARIA support:**
  - `role="combobox"` on trigger (`aria-haspopup="listbox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`) and `role="listbox"` / `role="option"` (`aria-selected`) on the menu.
  - `Enter`, `Space`, `ArrowDown`, `ArrowUp` to open/navigate; `Home` / `End` to jump to edges; `Escape` / `Tab` to close; single-key **typeahead** to jump to matching options.
- **Viewport awareness:** Automatically flips upward when insufficient vertical space remains below the trigger, and closes on outside pointer clicks.

---

## 3. Compliance Checklist for New Web UI Features

Before merging any Web UI change:
1. Run `grep -rn "<select" web/src/` — must return **0 matches**.
2. Inspect every new vertical list of interactive items (nav links, selectable cards, rows, menu options) and confirm each item applies `relative` + `not-first:before:` bridging matching its container gap.
3. Verify `npm run typecheck` and `npm run build` in `web/` pass cleanly.
