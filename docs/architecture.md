# Architecture

Technical design of Opendoku. Decisions and their rationale are in [decisions.md](decisions.md).

## 1. Overview

```text
┌──────────────── Browser / installed PWA ────────────────┐
│                                                          │
│  UI (Svelte 5 components, screens, router)               │
│        │ reads state / dispatches actions                │
│        ▼                                                 │
│  Stores (Svelte runes: game, settings, records)          │
│        │ calls                         │ persists        │
│        ▼                               ▼                 │
│  Domain (pure TS: board, rules,   Storage (IndexedDB,    │
│  history, hints, grading)         backup import/export)  │
│        ▲                                                 │
│        │ postMessage                                     │
│  Generator Web Worker (generate + grade puzzles)         │
│                                                          │
│  Service Worker (precache app shell, offline, updates)   │
└──────────────────────────────────────────────────────────┘
                 ▲ static files (HTTPS)
┌────────────────┴──────────────┐
│ Docker: nginx (unprivileged)  │
└───────────────────────────────┘
```

There is no backend API. The container serves a pre-built static bundle.

## 2. Tech stack

| Concern         | Choice                                                                                 |
| --------------- | -------------------------------------------------------------------------------------- |
| UI framework    | Svelte 5 (runes)                                                                       |
| Language        | TypeScript (strict)                                                                    |
| Build           | Vite                                                                                   |
| PWA             | `vite-plugin-pwa` (Workbox, `generateSW`, prompt-for-update)                           |
| Storage         | IndexedDB via `idb` (small promise wrapper)                                            |
| Icons           | `@lucide/svelte` (tree-shaken)                                                         |
| Fonts           | Inter + Poppins via `@fontsource`, bundled (Latin + Latin Extended subsets only)       |
| i18n            | In-house typed dictionaries + `Intl` (`PluralRules`, `NumberFormat`, `DateTimeFormat`) |
| Unit tests      | Vitest                                                                                 |
| E2E tests       | Playwright (Chromium, WebKit, mobile viewports)                                        |
| Lint/format     | ESLint + Prettier + `svelte-check`                                                     |
| Package manager | npm                                                                                    |
| Web server      | `nginxinc/nginx-unprivileged:alpine`                                                   |
| CI/CD           | GitHub Actions → GHCR (amd64 + arm64)                                                  |

Runtime dependencies are kept to a minimum; any new one must be justified in a PR.

## 3. Project structure

```text
opendoku/
├── src/
│   ├── domain/                # Pure TypeScript. No DOM, no Svelte, no storage.
│   │   ├── board.ts           # Geometry (units, peers), digit bitmasks, text format
│   │   ├── game.ts            # Game state + actions (enter, notes, erase, hint, undo/redo)
│   │   ├── hints.ts           # Picks the hint cell (easiest next) and explains why
│   │   ├── custom.ts          # Entered / shared puzzles: parse, validate, grade, share link
│   │   ├── achievements.ts    # Achievements derived from game records
│   │   ├── solver/
│   │   │   ├── bruteforce.ts  # Bitmask backtracking: solve + count solutions
│   │   │   ├── candidates.ts  # Values + candidate masks used by the logical solver
│   │   │   ├── techniques.ts  # Human techniques used for grading and hints
│   │   │   └── logical.ts     # Step-by-step human solver and grading
│   │   ├── generator.ts       # Seeded generation + grading
│   │   ├── difficulty.ts      # Level definitions and grading thresholds
│   │   ├── records.ts         # Finished-game record type
│   │   ├── statistics.ts      # Aggregates records into statistics
│   │   ├── daily.ts           # Daily challenge: date seed, weekday difficulty, streaks
│   │   └── random.ts          # Seeded PRNG
│   ├── workers/
│   │   └── generator.worker.ts
│   ├── storage/
│   │   ├── db.ts              # IndexedDB schema, migrations
│   │   ├── repositories.ts    # settings, saved games, records, puzzleCache
│   │   └── backup.ts          # Export/import + validation
│   ├── stores/                # Svelte state bridging UI ↔ domain ↔ storage
│   ├── i18n/
│   │   ├── index.ts
│   │   └── locales/{en,es}.ts
│   ├── ui/
│   │   ├── theme/             # tokens.css, themes, typography, motion
│   │   ├── components/        # Board, Cell, NumberPad, GameHeader, Timer, ...
│   │   └── screens/           # Home, Difficulty, Game, Pause, Results, Settings, ...
│   ├── share/                 # Share text + result card renderer (canvas)
│   ├── feedback/              # Synthesised sounds (Web Audio) and vibration
│   ├── router.svelte.ts       # In-memory screen router on the History API (URL never changes)
│   ├── App.svelte
│   └── main.ts
├── public/                    # icons, fonts, robots.txt
├── tests/
│   ├── unit/                  # Vitest (mainly domain/)
│   └── e2e/                   # Playwright
├── docker/
│   └── nginx.conf
├── Dockerfile
├── .github/workflows/         # ci.yml, release.yml
└── docs/
```

### 3.1 Layer rules

- `domain/` imports nothing from other layers. It is deterministic given its inputs (randomness comes from an injected seeded PRNG).
- `ui/` never talks to IndexedDB or the worker directly; it goes through `stores/`.
- `storage/` knows nothing about Svelte.
- Game state is immutable at the domain level: each action returns a new state. This makes undo/redo, persistence and tests simple.

## 4. Domain model

Grids are plain `number[]` of 81 cells (36 on a 6 × 6 board; row-major, `0` = empty) so state serialises to JSON as-is. The board's shape (size, boxes, digits, units, peers) comes from the puzzle's variant through one `Geometry` per variant (D-019, D-020); nothing outside `board.ts` assumes 9 × 9. Digit sets (notes, candidates) are bitmasks where bit `d` means digit `d`. The solver uses typed arrays internally for speed.

```ts
interface Puzzle {
  givens: number[]; // original numbers
  solution: number[]; // unique solution
  difficulty: Difficulty; // 'novice'|'easy'|'medium'|'hard'|'expert'|'extreme'
  seed: string;
  generatorVersion: number;
  steps: number; // logical steps needed; longer = harder within a level
}

interface GameState {
  id: string;
  puzzle: Puzzle;
  rules: {
    mistakeLimit: number | null; // mistakes that end the game; null = unlimited, 1 = none allowed
    hintLimit: number | null; // null = unlimited
    autoRemoveNotes: boolean;
    validation: 'immediate' | 'onCompletion'; // missing in older saves/backups = 'immediate'
  };
  source:
    | { kind: 'random' | 'custom' }
    | { kind: 'daily' | 'dailyPractice'; date: string } // dailyPractice never counts for streaks
    | { kind: 'weekly'; week: string } // the Monday the week starts on (D-025)
    | { kind: 'drill'; technique: Technique };
  values: number[]; // current values (incl. givens)
  notes: number[]; // candidate bitmask per cell: grid notes, or centre notes (D-026)
  corners: number[]; // corner-note bitmask per cell (D-026)
  hintCells: number[];
  hintTechniques: Technique[]; // technique behind each hint used ("Where you get stuck"); [] in older saves
  colors: number[]; // colour mark per cell: 0 none, 1 A, 2 B (not in the undo history)
  mistakes: number;
  hintsUsed: number;
  elapsedMs: number;
  status: 'playing' | 'won' | 'lost';
  undo: Move[];
  redo: Move[];
  startedAt: string;
  updatedAt: string;
}
```

A `Move` stores the before/after value and notes of every cell it touched, so it is undone exactly; candidates auto-removed from peers are part of the same move. Selection is UI state, not part of `GameState`. Validation mode (`onComplete`, P2) will be added to `rules` when implemented.

## 5. Puzzle generation

Runs in `generator.worker.ts` so the UI never blocks.

1. **Seeded PRNG** (`sfc32` seeded from a `cyrb128` string hash). Random games use a random seed; daily games use `daily:<YYYY-MM-DD>`. Attempt _n_ uses the seed `<seed>#<n>`.
2. **Full solution:** fill an empty grid with randomised bitmask backtracking. Jigsaw fills start over with the next random numbers after 2,000 placements, because some random orders get stuck for seconds (D-023).
3. **Dig holes:** remove clues in symmetric pairs (random order), keeping a removal only if the human-technique solver still solves the puzzle using techniques no harder than the level's tier. A puzzle solved by sound logic alone has a unique solution, so no separate uniqueness check is needed. If symmetric removal does not reach the tier, single clues are removed too. Digging stops at the level's minimum number of givens.
4. **Grade:** the solver always applies the easiest technique available; the hardest one used is the puzzle's tier.
5. **Accept or retry:** accept when the tier equals the level's tier; otherwise retry (max 200 attempts, then return the hardest candidate found).

| Level   | Tier | Hardest techniques allowed                        | Min givens | Typical givens |
| ------- | ---- | ------------------------------------------------- | ---------- | -------------- |
| Novice  | 1    | Naked single                                      | 40         | 40–41          |
| Easy    | 2    | Hidden single                                     | 34         | 34–35          |
| Medium  | 3    | Locked candidates (pointing/claiming), naked pair | 28         | 28–30          |
| Hard    | 4    | Hidden pair/triple, naked triple, X-Wing          | 22         | 23–28          |
| Expert  | 5    | Swordfish, XY-Wing                                | 17         | 23–30          |
| Extreme | 6    | XYZ-Wing, simple colouring (single-digit chains)  | 17         | 23–30          |

Puzzles that need guessing (beyond the implemented techniques) are never produced. Tests check on generated puzzles that no technique ever removes or places a wrong digit.

**Pre-generation:** up to 3 classic puzzles per difficulty are kept in `puzzleCache`, so several games in a row start instantly even on slow phones. Starting a game takes the oldest one and the worker tops the difficulty back up to 3. On launch the cache is filled in the background: one per difficulty first (easiest first), then the rest. Puzzles from another generator version are dropped.

**Versioning:** `GENERATOR_VERSION` is bumped whenever the output for a given seed changes. New techniques are appended after the existing ones, so they only run when every easier technique is stuck; adding the tier-6 techniques therefore left the puzzles of tiers 1–5 (and every daily puzzle) unchanged, which was checked by comparing generated puzzles before and after. Daily puzzles are identical across players running the same generator version.

**Performance (desktop, 15 seeds per level):** median 5 ms (Novice), 7 ms (Easy), 50 ms (Medium), 430 ms (Hard), 240 ms (Expert), about 300 ms (Extreme); worst case 1.3 s (Hard). Phones are several times slower, which is why generation runs in a worker and the next puzzle is pre-generated.

## 6. Persistence

IndexedDB database `opendoku`, versioned with explicit migrations.

| Store         | Key          | Content                                                                        |
| ------------- | ------------ | ------------------------------------------------------------------------------ |
| `settings`    | `'settings'` | Single settings object                                                         |
| `currentGame` | slot         | Unfinished games (`GameState`), one per slot (D-021); `'current'` before v0.28 |
| `records`     | auto id      | One per finished game: difficulty, result, time, mistakes, hints, date, source |
| `puzzleCache` | difficulty   | Up to 3 pre-generated puzzles per difficulty (a list, oldest first)            |
| `meta`        | key          | Device flags: tips seen, last backup, backup reminder dismissed, etc.          |

- Save after every command (debounced ~300 ms) and on `visibilitychange` → hidden / `pagehide`.
- Call `navigator.storage.persist()` after the first move of the first game; store the outcome.
- `Uint8Array`/`Set` are serialised to plain arrays.

### Backup format

```json
{
  "app": "opendoku",
  "schemaVersion": 2,
  "exportedAt": "2026-11-29T10:00:00.000Z",
  "appVersion": "0.1.0",
  "data": {
    "settings": {},
    "savedGames": [],
    "records": []
  }
}
```

- File name: `opendoku-backup-YYYY-MM-DD.json`.
- Import: validate structure and types (never trust the file), reject if `app` differs or `schemaVersion` is newer than supported, migrate older versions, confirm, then replace all data in one transaction.
- Version 1 files had `currentGame` (one game or `null`); they are read as a list of one.
- `puzzleCache` is not exported.

## 7. PWA

- **Manifest:** generated by `vite-plugin-pwa`: name, short name, `display: standalone`, `start_url`/`scope` `"./"`, theme/background colours, icons (`any` + `maskable`), `lang`, `categories`. Icons are PNGs rendered from SVG by `scripts/generate-icons.mjs` (re-run after changing the logo). Screenshots for the richer install UI are a later improvement.
- **Service worker:** Workbox `generateSW` precaches the app shell (HTML, JS, CSS, WOFF2 fonts, icons, manifest; WOFF fallbacks are excluded). There is no API, so no runtime caching is needed.
- **Updates:** `registerType: "prompt"`. When a new version is detected a non-blocking "A new version is available — Update" notice appears; the app never reloads on its own. "Ready to play offline" is shown once as a self-dismissing toast that lets taps pass through.
- **Install UX:** use `beforeinstallprompt` where available to show an "Install app" button in settings/home; on iOS show a short "Share → Add to Home Screen" tip.
- **Secure context required:** without HTTPS (except `localhost`) the app still runs but cannot be installed or work offline. Detect this and show a small notice in Settings → About.

## 8. Internationalisation

- Locale files are typed TypeScript objects (`en` is the source of truth; other locales must provide the same keys — enforced by the type checker).
- Language: saved setting → `navigator.languages` match → `en`.
- Plurals with `Intl.PluralRules`; times/dates/numbers with `Intl`.
- `<html lang>` updated on change. Difficulty names and all accessible labels are translated.
- Adding a language: add `src/i18n/locales/<code>.ts` and register it. See [CONTRIBUTING.md](../CONTRIBUTING.md#translations).

## 9. Share

- **Text:** built from a translated template.
- **Image:** 1080 × 1080 PNG drawn on an `OffscreenCanvas` (fallback `<canvas>`) with the theme tokens and bundled fonts: logo, difficulty, time, mistakes, hints, and an abstract board pattern (filled/empty, no digits).
- **Flow:** `navigator.canShare({ files })` → `navigator.share({ files, text })`; else `navigator.share({ text })`; else `navigator.clipboard.writeText(text)` + toast. User cancellation is not an error.

## 10. Accessibility implementation

- Board: `role="grid"` with `role="row"` / `role="gridcell"`; roving `tabindex` so the board is one tab stop and arrows move inside.
- Cell label example: "Row 3, column 5, 7, given" / "Row 1, column 2, empty, notes 1 4 9".
- Live region (`aria-live="polite"`) for mistakes, completion, hint placed, toasts.
- Dialogs: native `<dialog>` with focus trap and return focus.

## 11. Security

- No external requests at runtime; strict CSP set by nginx: `default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`.
- Additional headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` disabling unused features.
- Imported backups are untrusted input: schema-validated, size-limited (e.g. 5 MB), never evaluated.
- Container runs as non-root, works with a read-only root filesystem.

## 12. Docker image

Multi-stage build:

1. `node:lts-alpine` — `npm ci`, `npm run build`.
2. `nginxinc/nginx-unprivileged:alpine` — copy `dist/` and `docker/nginx.conf`.

nginx config:

- Listens on **8080** (non-root).
- SPA fallback to `index.html`.
- `Cache-Control: public, max-age=31536000, immutable` for hashed assets; `no-cache` for `index.html`, `sw.js`, `manifest.webmanifest`.
- gzip enabled; correct MIME type for `.webmanifest`.
- `/healthz` returns 200 for health checks.

Published as `ghcr.io/juanfranem/opendoku` for `linux/amd64` and `linux/arm64`, tagged `X.Y.Z`, `X.Y`, `X`, `latest`, plus OCI labels (source, licence, version).

## 13. Quality

- **Unit tests (Vitest):** domain logic — rules, history, each solving technique, generator uniqueness and grading, PRNG determinism, backup validation/migrations. Target ≥ 90 % coverage of `domain/` and `storage/backup.ts`.
- **E2E (Playwright):** start game, enter numbers, notes, undo/redo, hint, pause, win (with a fixed seed), reload and resume, export/import, theme/language switch, keyboard play; phone and desktop viewports; Chromium and WebKit.
- **Accessibility:** `axe` checks in E2E.
- **Lighthouse CI:** PWA installable, performance ≥ 90 on mobile.
- **CI (`ci.yml`)** on every PR: lint, type-check, unit, build, budgets, E2E, Docker build (no push).
- **Budgets** (fail CI when exceeded; raise a limit only deliberately, in the change that needs it):
  - Size (`npm run size`, `scripts/check-size.mjs`): JavaScript ≤ 120 kB and CSS ≤ 10 kB, gzip, all of `dist/assets` (fonts and icons not counted).
  - Generator speed (`npm run perf`, `tests/perf/`): 9 fixed seeds per difficulty must generate within a time limit per difficulty, about 4× a desktop's time, so only real slowdowns fail.
  - Translations: every locale is typed as `Messages`, so the type-check fails and names the file and key when a language misses a key or has an unknown one.
- **Release (`release.yml`)** on `v*` tags: CI + multi-arch build with Buildx/QEMU + push to GHCR + GitHub Release notes, with the static build attached as `opendoku-vX.Y.Z.zip`.
