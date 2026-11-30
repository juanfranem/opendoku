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
