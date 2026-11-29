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
│   │   ├── board.ts           # Grid model, coordinates, peers
│   │   ├── rules.ts           # Validation, completion, candidates
│   │   ├── history.ts         # Undo/redo commands
│   │   ├── game.ts            # Game state transitions (reducer-style)
│   │   ├── hints.ts           # Next logical step / hint selection
│   │   ├── solver/
│   │   │   ├── bruteforce.ts  # Bitmask backtracking: solve + count solutions
│   │   │   └── techniques/    # Human techniques used for grading and hints
│   │   ├── generator.ts       # Seeded generation + uniqueness + grading
│   │   ├── difficulty.ts      # Level definitions and grading thresholds
│   │   └── random.ts          # Seeded PRNG
│   ├── workers/
│   │   └── generator.worker.ts
│   ├── storage/
│   │   ├── db.ts              # IndexedDB schema, migrations
│   │   ├── repositories.ts    # settings, currentGame, records, puzzleCache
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
│   ├── router.ts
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

```ts
type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type CellIndex = number; // 0..80, row-major
type Grid = Uint8Array; // 81 cells, 0 = empty

interface Puzzle {
  givens: Grid; // original numbers
  solution: Grid; // unique solution
  difficulty: Difficulty; // 'novice'|'easy'|'medium'|'hard'|'expert'
  seed: string;
  generatorVersion: number;
  score: number; // grading score within the level
}

interface GameState {
  id: string;
  puzzle: Puzzle;
  values: Grid; // current values (incl. givens)
  notes: Uint16Array; // 81 bitmasks, bit n = candidate n
  hintCells: Set<CellIndex>;
  mistakes: number;
  hintsUsed: number;
  elapsedMs: number;
  status: 'playing' | 'won' | 'lost';
  rules: {
    mistakeLimit: number | null;
    validation: 'immediate' | 'onComplete';
    hintLimit: number | null;
  };
  undo: Command[];
  redo: Command[];
  source: { kind: 'random' } | { kind: 'daily'; date: string };
  startedAt: string;
  updatedAt: string;
}
```

Commands store before/after values for one cell (value and notes) so they can be undone exactly; auto-removed candidates in peers are part of the same command.

## 5. Puzzle generation

Runs in `generator.worker.ts` so the UI never blocks.

1. **Seeded PRNG** (`sfc32` seeded from a string hash). Random games use a random seed; daily games use `daily:<YYYY-MM-DD>`.
2. **Full solution:** fill an empty grid with randomised bitmask backtracking.
3. **Dig holes:** remove cells in a random (optionally symmetric) order; after each removal check uniqueness with the brute-force solver (stop counting at 2 solutions). Undo the removal if not unique.
4. **Grade:** solve with the human-technique solver, applying the easiest available technique at each step. The hardest technique used and the number of steps produce a score.
5. **Accept or retry:** if the grade matches the requested level, return it; otherwise retry with a new derived seed (bounded attempts, then return the closest match).

Technique tiers:

| Level  | Max technique tier                       | Typical givens |
| ------ | ---------------------------------------- | -------------- |
| Novice | Naked single                             | 40–46          |
| Easy   | Hidden single                            | 34–40          |
| Medium | Pointing / claiming, naked pair          | 28–34          |
| Hard   | Hidden pair/triple, naked triple, X-Wing | 24–30          |
| Expert | Swordfish, XY-Wing, (later) chains       | 22–28          |

Puzzles that need guessing (beyond the implemented techniques) are rejected.

**Pre-generation:** after starting a game, the worker generates the next puzzle for that difficulty and stores it in `puzzleCache`, so "New game" is instant.

**Versioning:** `GENERATOR_VERSION` is bumped whenever the output for a given seed changes. Daily puzzles are identical across players running the same generator version.

**Performance budget:** Novice–Hard < 300 ms, Expert < 2 s on a mid-range phone (measured in CI with a benchmark test on desktop, scaled).

## 6. Persistence

IndexedDB database `opendoku`, versioned with explicit migrations.

| Store         | Key          | Content                                                                        |
| ------------- | ------------ | ------------------------------------------------------------------------------ |
| `settings`    | `'settings'` | Single settings object                                                         |
| `currentGame` | `'current'`  | The unfinished game (`GameState`), if any                                      |
| `records`     | auto id      | One per finished game: difficulty, result, time, mistakes, hints, date, source |
| `puzzleCache` | difficulty   | One pre-generated puzzle per difficulty                                        |
| `meta`        | key          | Schema version, persistence-tip dismissed, etc.                                |

- Save after every command (debounced ~300 ms) and on `visibilitychange` → hidden / `pagehide`.
- Call `navigator.storage.persist()` after the first move of the first game; store the outcome.
- `Uint8Array`/`Set` are serialised to plain arrays.

### Backup format

```json
{
  "app": "opendoku",
  "schemaVersion": 1,
  "exportedAt": "2026-11-29T10:00:00.000Z",
  "appVersion": "0.1.0",
  "data": {
    "settings": {},
    "currentGame": {},
    "records": []
  }
}
```

- File name: `opendoku-backup-YYYY-MM-DD.json`.
- Import: validate structure and types (never trust the file), reject if `app` differs or `schemaVersion` is newer than supported, migrate older versions, confirm, then replace all data in one transaction.
- `puzzleCache` is not exported.

## 7. PWA

- **Manifest:** name, short name, `display: standalone`, `start_url: "./"`, `scope: "./"`, theme/background colours, icons (`any` + `maskable`), screenshots for richer install UI, `lang`, `categories: ["games"]`.
- **Service worker:** precaches the whole app shell (HTML, JS, CSS, fonts, icons). Strategy: cache-first for hashed assets; network-first not needed since there is no API.
- **Updates:** when a new version is detected, show a non-blocking "Update available — Reload" prompt. Never reload automatically during a game.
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
- **CI (`ci.yml`)** on every PR: lint, type-check, unit, build, E2E, Docker build (no push).
- **Release (`release.yml`)** on `v*` tags: CI + multi-arch build with Buildx/QEMU + push to GHCR + GitHub Release notes.
