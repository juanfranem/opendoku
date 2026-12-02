# Design System

Visual language of Opendoku. All values are exposed as CSS custom properties (design tokens); **components never use raw colour or size values**.

Style: modern, minimal, slightly playful. Rounded surfaces, very soft shadows, pastel surfaces with violet accents, line icons, geometric readable type, short discreet animations. No heavy gradients, thick borders or effects that compete with the board.

Units: sizes are given in `px` at the default root font size (16 px) and implemented in `rem` so they scale with the user's font size. Touch targets are in `px` minimums.

---

## 1. Colour tokens

Token names map to CSS variables, e.g. `--color-primary`.

### 1.1 Light theme

| Token               | Value     | Use                                   |
| ------------------- | --------- | ------------------------------------- |
| `background`        | `#F8F6FC` | App background                        |
| `surface`           | `#FFFFFF` | Cards, panels, board cells            |
| `surface-secondary` | `#F0ECF8` | Secondary surfaces, secondary buttons |
| `primary`           | `#8055D9` | Primary accent                        |
| `primary-light`     | `#E9DFFF` | Selections                            |
| `primary-dark`      | `#6240AE` | Active/pressed states                 |
| `on-primary`        | `#FFFFFF` | Text/icons on primary                 |
| `text-primary`      | `#211B35` | Main text, givens                     |
| `text-secondary`    | `#777184` | Secondary text                        |
| `border`            | `#E3DDEE` | Separators, thin grid lines           |
| `border-strong`     | `#211B35` | 3 × 3 box lines, board frame          |
| `success`           | `#62B982` | Correct / completed                   |
| `error`             | `#EF6D78` | Mistakes                              |
| `error-text`        | `#C2303F` | Danger button text (4.5:1)            |
| `warning`           | `#E6B75C` | Warnings                              |
| `hint`              | `#5B8DEF` | Hint cells (text/icon)                |

### 1.2 Dark theme

| Token               | Value     | Use                          |
| ------------------- | --------- | ---------------------------- |
| `background`        | `#20202D` | App background               |
| `surface`           | `#2B2A3A` | Cards, panels, board cells   |
| `surface-secondary` | `#373548` | Secondary surfaces           |
| `primary`           | `#A080F5` | Primary accent               |
| `primary-light`     | `#493B68` | Selections                   |
| `primary-dark`      | `#B49AFF` | Bright accent / active       |
| `on-primary`        | `#1A1528` | Text/icons on primary        |
| `text-primary`      | `#F7F5FC` | Main text, givens            |
| `text-secondary`    | `#B5B0C5` | Secondary text               |
| `border`            | `#49465B` | Separators, thin grid lines  |
| `border-strong`     | `#B5B0C5` | 3 × 3 box lines, board frame |
| `success`           | `#69C88D` | Correct                      |
| `error`             | `#F47D88` | Mistakes                     |
| `error-text`        | `#F47D88` | Danger button text           |
| `warning`           | `#EAC16D` | Warnings                     |
| `hint`              | `#7FA6F5` | Hint cells                   |

> `on-primary` for dark, `border-strong` and `hint` are additions to the original palette; verify contrast during implementation and adjust if needed. All text/background pairs must meet WCAG AA (4.5:1 for text, 3:1 for large text and UI).

### 1.3 Board state tokens

| Token                        | Light                 | Dark                  |
| ---------------------------- | --------------------- | --------------------- |
| `cell`                       | `#FFFFFF`             | `#2B2A3A`             |
| `cell-selected`              | `#E9DFFF`             | `#493B68`             |
| `cell-peer` (row/column/box) | `#F2EDFA`             | `#353247`             |
| `cell-same-number`           | `#EEE7FC`             | `#413956`             |
| `cell-error-bg`              | soft `error` tint     | dark `error` tint     |
| `cell-hint-bg`               | soft `hint` tint      | dark `hint` tint      |
| `value-given`                | `text-primary`        | `text-primary`        |
| `value-user`                 | `primary`             | `primary-dark`        |
| `value-error`                | `error`               | `error`               |
| `value-hint`                 | `hint`                | `hint`                |
| `note`                       | `text-secondary`      | `text-secondary`      |
| `cell-extra`                 | `#F6F3FB`             | `#302E40`             |
| `mark-a` / `mark-a-strong`   | `#FDEBD3` / `#C46A12` | `#4D3B22` / `#F0A95A` |
| `mark-b` / `mark-b-strong`   | `#D5F2EE` / `#16796C` | `#21443F` / `#5FCFC0` |

Precedence when several states apply: **selected > error > same-number > peer > colour mark > diagonal > normal**. Diagonal cells (diagonal variant) are also announced as "on a diagonal", so the tint is not the only signal.

Printing (pause menu → Print puzzle) always uses the light palette. Two print-only tokens: `print-shade` (`#D6D6D6`, diagonal and window cells, printed even when the browser leaves backgrounds out) and `print-board-size` (`16cm`, board width on the sheet).

Colour marks [P5] (§6.7 of the product spec) tint the cell with `mark-a` or `mark-b` and always add a shape in the top-left corner, drawn in the `-strong` colour: a circle for A, a square for B, so colour is never the only signal.

### 1.4 Accent colours [P2]

Violet (default), Blue (`#2F6BD0` / dark `#78A6F5`), Green (`#1F7F53` / `#5CCB95`), Pink (`#C2417A` / `#F27FB0`). Light-theme values were chosen so white text on them has the same contrast as violet (≈5:1). Each accent redefines `primary`, `primary-light`, `primary-dark`, `cell-selected`, `cell-peer`, `cell-same-number`, `value-user` for both themes, via `<html data-accent="…">` (see `tokens.css`). Board size uses `--board-fill` and `--board-scale` set by `<html data-board-size="…">`.

Accessibility settings use the same approach: `data-number-size="large"` sets `--number-scale` (1.15), `data-contrast="high"` redefines text, border and state colours (secondary text ≥ 7:1, states ≥ 4.5:1, board numbers ≥ 4:1 as large text), `data-reduce-motion` zeroes the motion durations and disables animations and transitions, and `data-larger-targets` raises `--target-min` to 56 px.

### 1.5 Theming mechanics

- Colour tokens use CSS `light-dark()`. `:root` declares `color-scheme: light dark` (System); a `data-theme="light|dark"` attribute on `<html>` forces one scheme.
- `<meta name="theme-color">` updates with the theme so the browser/OS chrome matches.
- High-contrast mode [P3] increases border strength and text contrast; also honour `prefers-contrast: more`.

---

## 2. Typography

- **Inter** — body, UI, board digits (tabular figures: `font-variant-numeric: tabular-nums`).
- **Poppins** — titles and highlighted elements.
- Both self-hosted (WOFF2), subset to Latin + Latin Extended. Fallback: `system-ui, sans-serif`.

| Element           |                          Size | Weight       |
| ----------------- | ----------------------------: | ------------ |
| App title         |                         28 px | Bold 700     |
| Section title     |                         20 px | SemiBold 600 |
| Subtitle          |                         16 px | Medium 500   |
| Body              |                         14 px | Regular 400  |
| Secondary         |                         12 px | Regular 400  |
| Board digits      | 24 px (scales with cell size) | Medium 500   |
| Notes             |            ~35 % of cell size | Regular 400  |
| Number pad digits |                         22 px | Medium 500   |

Board digit size is relative to cell size (`cqi` units or computed), with a minimum so it never becomes unreadable. Givens and user values differ by colour **and** weight (givens 600, user 500).

---

## 3. Shape, spacing, elevation

| Component        |                          Radius |
| ---------------- | ------------------------------: |
| Main cards       |                           20 px |
| Buttons          |                           14 px |
| Number pad keys  |                           10 px |
| Small containers |                           12 px |
| Dialogs          |                           24 px |
| Chips            |                  9999 px (pill) |
| Board frame      | 12 px (cells inside are square) |

Spacing scale: 4 · 8 · 12 · 16 · 24 · 32 px. Card padding 16 px; gap between card items 12 px.

Elevation: at most two very soft shadows (`sm` for cards, `md` for dialogs). In dark theme, elevation is expressed by lighter surfaces rather than shadows.

---

## 4. Components

All components support both themes and all interaction states (default, hover, focus-visible, pressed, disabled).

| Component              | Spec                                                                                                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Primary button**     | `primary` bg, `on-primary` text, radius 14, height 52, optional leading icon, press scale 0.97. E.g. Play, Continue, New game, Confirm.                                                                            |
| **Secondary button**   | `surface-secondary` bg, `primary` text, no shadow, height 48. E.g. Daily challenge, Statistics, Cancel.                                                                                                            |
| **Danger button**      | Secondary button with `error-text` text, for actions that throw progress away. E.g. Restart and Quit game in the pause menu.                                                                                       |
| **Icon button**        | 48 × 48 hit area, line icon, transparent or `surface-secondary` bg, visible pressed state, mandatory accessible label. E.g. Pause, Settings, Undo.                                                                 |
| **Text button**        | Text only, `primary` colour. E.g. Skip, Restore defaults.                                                                                                                                                          |
| **Game action button** | Icon + label stacked; optional badge (hint count); toggled state for Notes.                                                                                                                                        |
| **Switch**             | Active `primary`, inactive `border`; label + description; whole row is clickable.                                                                                                                                  |
| **Card**               | `surface`, radius 20, padding 16, optional subtle shadow.                                                                                                                                                          |
| **Chip**               | Normal · selected · disabled.                                                                                                                                                                                      |
| **Dialog**             | Radius 24, dimmed backdrop, focus trapped, `Esc` closes when non-destructive.                                                                                                                                      |
| **Toast**              | Short confirmation (e.g. "Copied to clipboard"), announced via live region.                                                                                                                                        |
| **Bar chart**          | Single series in `primary` (`primary-dark` on hover), bars with `radius-bar` top corners, dashed top gridline labelled with the maximum, first and last labels only, tooltip on hover, visually hidden data table. |
| **Board / Cell**       | See §5.                                                                                                                                                                                                            |
| **Number pad**         | 1×9 row (portrait), two centred rows of 5 + 4 on narrow phones (below 31 rem, so keys stay ≥ 44 px wide), or 3×3 grid (landscape); states available/selected/completed/disabled.                                   |

Focus: always visible focus ring (`2px` `primary` outline + `2px` offset) for keyboard users (`:focus-visible`).

---

## 5. Board

- Thin lines (`border`, 1 px) between cells; strong lines (`border-strong`, 2 px) between 3 × 3 boxes and around the frame.
- Cell states and precedence: see §1.3.
- Errors: `value-error` colour **plus** a small error marker (corner dot or underline) **plus** a short shake on entry.
- Hints: `value-hint` colour **plus** a small lightbulb marker.
- Notes: 3 × 3 mini-grid, digit _n_ always in the same position; the note matching the selected number is highlighted.
- Board styles: **Classic** (crisp lines, default) and **Soft** (rounded cells separated by small gaps, wider gaps between 3 × 3 boxes; `radius-cell`). Set with `<html data-board-style>`.

---

## 6. Icons

Lucide icons, 24 px, stroke width 2 (same everywhere), rounded caps.

| Action          | Lucide icon            |
| --------------- | ---------------------- |
| Back            | `arrow-left`           |
| Pause / Resume  | `pause` / `play`       |
| Settings        | `settings`             |
| Undo / Redo     | `undo-2` / `redo-2`    |
| Notes           | `pencil`               |
| Hint            | `lightbulb`            |
| Erase           | `eraser`               |
| Statistics      | `chart-no-axes-column` |
| Sound           | `volume-2`             |
| Vibration       | `smartphone`           |
| Appearance      | `palette`              |
| Daily challenge | `trophy`               |
| Info            | `info`                 |
| Share           | `share-2`              |
| Timer           | `timer`                |
| Mistakes        | `heart`                |
| Export / Import | `download` / `upload`  |

---

## 7. Motion

| Kind               | Duration   | Easing                       |
| ------------------ | ---------- | ---------------------------- |
| Micro-interactions | 100–150 ms | ease-out                     |
| Transitions        | 180–250 ms | ease-in-out                  |
| Dialogs            | 200–250 ms | ease-out (in), ease-in (out) |

Under `prefers-reduced-motion: reduce` (or the in-app setting [P3]): no scale/shake/confetti; use instant changes or simple opacity fades ≤ 100 ms.

---

## 8. Layout breakpoints

Layout is chosen from available width **and** aspect ratio:

- **Stack layout** when `width / height < 1` (portrait-ish) — board width = `min(100% - 2×margin, max board size)`.
- **Two-column layout** when `width / height ≥ 1` and width ≥ 560 px.
- Board max size: 560 px (phone/tablet portrait), 720 px (desktop/tablet landscape). Use `dvh`/`svh` units so mobile browser bars don't cause scroll.
- Respect safe areas (`env(safe-area-inset-*)`) for notches and installed-app mode.

---

## 9. Keyboard

| Key                                    | Action                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| Arrow keys / WASD                      | Move selection (wraps at edges)                                                 |
| `Shift` + arrow keys / WASD            | Add the next cell to the selection                                              |
| `1`–`9` (incl. numpad)                 | Enter digit (or toggle note in notes mode)                                      |
| `Backspace` / `Delete` / `0`           | Erase                                                                           |
| `N`                                    | Toggle notes mode                                                               |
| `Shift` + digit                        | Toggle note without switching mode (a corner note with corner and centre notes) |
| `H`                                    | Hint                                                                            |
| `C`                                    | Cycle colour mark (when Cell colours is on)                                     |
| `Ctrl/Cmd + Z`                         | Undo                                                                            |
| `Ctrl/Cmd + Shift + Z`, `Ctrl/Cmd + Y` | Redo                                                                            |
| `Esc` / `P`                            | Pause / close dialog                                                            |
| `?`                                    | Keyboard shortcuts help                                                         |

---

## 10. App identity

- Name: **Opendoku**.
- Icon: rounded square, violet, white 3 × 3 grid glyph. Provide `any` and `maskable` variants (192, 512 px) plus an Apple touch icon (180 px) and an SVG favicon.
- Splash/background colour for the manifest: light `background` token.
