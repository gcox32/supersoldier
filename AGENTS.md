# Project Rules

## Branding & Display Name

- Anywhere **"Project Rebirth"** or **"ProjectRebirth"** appears on display—including UI labels, headings, navigation titles, HTML `<title>`, web manifests, iOS `CFBundleDisplayName` / permission prompts, status messages, seed/default copy, and documentation prose—always write **`Project: Rebirth`** (or **`PROJECT: REBIRTH`** when all-caps text is used).
- Do **not** rename internal code identifiers, file or folder paths, Xcode targets/schemes, Swift types, or bundle identifiers (e.g., keep `ProjectRebirth.xcodeproj`, `ProjectRebirthApp`, `com.personal.ProjectRebirth`).

## Web UI Design Principles

Follow `docs/DESIGN.md` for all Web UI (`web/`) work. In particular:

- **No hover deadspace between list items:** Every vertical list of interactive items must bridge inter-item gaps using Tailwind `not-first:before:` pseudo-elements (`relative not-first:before:content-[''] not-first:before:absolute not-first:before:inset-x-0 not-first:before:bottom-full ...`) matching the container gap.
- **No native `<select>` elements:** Never use HTML `<select>` / `<option>` in `web/src/`. Always use the parent `Dropdown` component (`web/src/components/Dropdown.tsx`).
- **No native `confirm()`, `alert()`, or `prompt()` dialogs:** Never use browser-native `confirm()`, `alert()`, or `prompt()` in `web/src/`. Always use the shared `ModalDialog` component (`web/src/components/ModalDialog.tsx`) or a dedicated SSR-styled modal dialog.
- **Shared segmented sliders (`SegmentedControl`):** Always use the shared `SegmentedControl` component (`web/src/components/SegmentedControl.tsx`) for multi-option view/mode/preset switchers—with an animated sliding thumb that overflows the recessed track vertically and horizontally, and text-only labels (omit icons unless genuinely helpful, e.g., distinct physical input modalities like Mic vs Camera).
