# Roadmap

Phases are ordered; items inside a phase are not. Feature details are in [product-spec.md](product-spec.md) (tags `[MVP]`, `[P2]`, …). When a request arrives that is already listed here, implement it as described in the spec; when it is new, add it here first.

Status: ☐ planned · ◐ in progress · ☑ done

---

## Phase 0 — Foundations

- ☑ Project scaffold: Svelte 5 + TypeScript + Vite, lint, format, `svelte-check`.
- ☑ Design tokens (light/dark), fonts, base components.
- ☑ i18n infrastructure with `en` and `es`.
- ☑ Vitest + Playwright setup.
- ☑ Dockerfile + nginx config + `ci.yml`.

## Phase 1 — MVP (`v0.1`)

Domain

- ☑ Board model, rules, candidates.
- ☑ Brute-force solver with uniqueness check.
- ☑ Human-technique solver (up to Swordfish / XY-Wing) and grading.
- ☑ Seeded generator in a Web Worker, 5 levels, pre-generation cache.
- ☑ Undo/redo history, hints, mistake limit.

Screens

- ☑ Home (Play / Continue / New game).
- ☑ Difficulty selection.
- ☑ Game screen: header, info, board, actions, number pad.
- ☑ Pause overlay, auto-pause on background.
- ☑ Results screen with share (text + image).
- ☑ Settings (MVP set: theme, language, mistake limit, data, about).

Platform

- ☑ Responsive layouts: phone portrait/landscape, tablet, desktop.
- ☑ Keyboard play and screen-reader support.
- ☑ Auto-save, exact restore, persistent storage request.
- ☑ Backup export/import.
- ☑ PWA: manifest, icons, offline, update prompt, install hints.
- ☑ Game records stored (for future statistics).
- ☑ `release.yml`: multi-arch image to GHCR on tags.
- ☑ README with deployment guide.

## Phase 2 — Engagement

- ☑ Statistics screen with difficulty filter.
- ☑ Daily challenge with weekday difficulty rotation, history and streaks.
- ☑ Game settings: highlight toggles, auto-remove candidates, hint limit, validation on completion (replaces "show mistakes"), confirm erase/hint.
- ☑ Auto-fill notes, check board and Settings in the pause menu.
- ☑ Appearance: accent colours, board size.
- ☑ Data: reset statistics, restore default settings.

## Phase 3 — Polish

- ☑ Sound effects (Web Audio synthesis) and vibration (where supported).
- ☑ Accessibility settings: number size, high contrast, reduce motion, larger targets.
- ☑ Board style: Soft.
- ☑ Progress indicator and remaining-count per digit.
- ☑ Statistics charts.
- ☑ Replay past daily challenges (practice, no streak).

## Phase 4 — Ideas (not committed)

- ☑ Explanatory hints ("7 can only go here in this row").
- ☑ Achievements.
- ☑ More techniques (XYZ-Wing, simple colouring) for an "Extreme" level.
- ☑ Puzzle import (paste 81-char string) and share-a-puzzle link.
- ☑ Deploy under a sub-path (`/sudoku/`): relative URLs, so the same image works anywhere (D-016).
- ✗ Optional self-hosted sync between devices — dropped (D-017): it needs a backend, and the backup file already moves data between devices.
- ☑ More languages: French, Portuguese, Italian and German (more welcome as community contributions).

## Phase 5 — Play, learn and robustness (ideas, not yet specified)

All items keep the core model: static files, data on the device, works offline, no third-party requests (D-001, D-004, D-011). Each one needs a spec entry in [product-spec.md](product-spec.md) before it is implemented.

Gameplay

- ☑ Digit-first input mode: pick a digit on the pad, then tap cells to place it (a setting next to the current cell-first mode).
- ☑ Step-by-step hints: first the technique or area to look at, then the cell, then the digit; builds on the explanatory hints.
- ☑ Check notes: mark candidates that cannot be right, as an alternative to spending a hint.
- ☑ Cell colouring: mark cells with 2–3 colours to follow chains (useful for Extreme).
- ☑ Learn techniques: a screen that explains each technique with an example generated on the device by the existing solver.
- ☑ "Beat my time": the share-a-puzzle link can carry the sharer's time, still only in the URL hash (D-014).
- ☑ Variant: diagonal (X-Sudoku) (D-019).
- ☑ Variant: 6 × 6 for children (D-020). Needs a different board size throughout the app (board, pad, layout, generator, backups).

Usability

- ☑ Keyboard shortcuts help, opened with `?`.
- ☑ Guided first game: 3–4 short, skippable tips (notes, hint, undo).
- ☑ Hide the timer (zen mode).
- ☑ Multi-cell notes: press and drag to select several cells and toggle the same note in all of them.
- ☑ Print a puzzle: print stylesheet with the clean board only.

Robustness and scale

- ☑ Pre-generate 2–3 puzzles per difficulty instead of one, so slow phones start games instantly after several games in a row.
- ☑ Daily-puzzle snapshot test: compare the puzzles of fixed dates with stored ones, so a generator change can never alter daily challenges unnoticed.
- ☑ CI budgets: fail when the bundle grows past a limit or generation gets slower than a limit; report missing translation keys per language.
- ☑ Backup reminder: a discreet notice when no backup has been exported for 30 days.
- ☑ Static hosting without Docker: document (and optionally automate) publishing the build to GitHub Pages or any static host.

Not planned: push notifications for the daily challenge and online leaderboards (both need a server, D-001), and cross-device sync (D-017).
