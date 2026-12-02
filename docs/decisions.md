# Decision Log

Project-level decisions and the reasons behind them. When a request conflicts with one of these, revisit the decision here first (add a new entry that supersedes the old one) instead of silently diverging.

Format: **ID — Decision.** Context · Alternatives considered · Consequences.

---

## D-001 — Static web app, no backend

The whole game (generation, validation, persistence) runs in the browser. The Docker image only serves static files.

- **Why:** simplest thing to self-host; no database, accounts, or personal data on the server; works offline.
- **Alternatives:** a server with an API (rejected: adds state, security and maintenance for no MVP benefit).
- **Consequences:** no cross-device sync (see D-004). Daily challenges must be deterministic on the client (see D-005).

## D-002 — Svelte 5 + TypeScript + Vite

- **Why:** very small output bundles and fast startup on low-end phones; reactive model is close to declarative UI frameworks such as Jetpack Compose; strong TypeScript support.
- **Alternatives:** React (heavier), Preact (lighter but React mental model), vanilla TS (too much hand-written UI plumbing for 8 screens).
- **Consequences:** domain logic is plain TypeScript with no Svelte imports, so it stays testable and framework-independent.

## D-003 — Installable PWA

Ship a Web App Manifest and a Service Worker so devices recognise the site as an app and it works offline.

- **Consequences:** installing requires a **secure context** (HTTPS, or `localhost`). Deployments must be put behind HTTPS (documented in [deployment.md](deployment.md)).

## D-004 — Data lives on the device; persistent storage + export/import

All data is stored in IndexedDB. The app requests persistent storage (`navigator.storage.persist()`) and offers a JSON backup that can be exported and imported.

- **Why:** browsers may evict site data (notably Safari for non-installed sites after 7 days without use), and users change devices.
- **Alternatives:** persistent storage only (data loss risk); optional server sync (contradicts D-001, kept as a roadmap idea).
- **Consequences:** the backup format is a public contract and must be versioned and migrated (see [architecture.md](architecture.md#backup-format)).

## D-005 — Puzzles generated on the device

Puzzles are generated on demand in a Web Worker. Difficulty is graded by the solving techniques a human needs, not by the number of empty cells.

- **Why:** unlimited puzzles, no large bundled data, difficulty matches player experience.
- **Alternatives:** bundled puzzle bank (finite, heavier); hybrid (extra complexity).
- **Consequences:** Expert puzzles may take a second or two to generate, so the next puzzle per difficulty is pre-generated in the background. Daily challenges use a date-based seed; the generator is versioned because changing the algorithm changes which puzzle a given seed yields.

## D-006 — MVP first, full vision documented

The first release is a complete, playable core. Everything else in the original design is kept in [roadmap.md](roadmap.md) and [product-spec.md](product-spec.md) so it is considered whenever new features or fixes are requested.

## D-007 — Internationalisation from day one (English and Spanish, later more)

UI language follows the device and can be changed in settings. Adding a language means adding one translation file.

## D-008 — Docker image on GitHub Container Registry, amd64 + arm64

Built and published automatically by GitHub Actions when a version tag (`vX.Y.Z`) is pushed.

- **Why:** free for public repositories, integrated with the repo; arm64 covers Raspberry Pi and ARM servers common in home labs.
- **Alternatives:** Docker Hub in addition (second account and rate limits); amd64 only (excludes Raspberry Pi).

## D-009 — MIT licence

Simple and permissive; maximises reuse.

## D-010 — Share result as text and as an image

Uses the native share sheet (Web Share API). The image (a result card) is drawn on the device with a canvas. Fallbacks: share text only if file sharing is unsupported; copy text to clipboard if sharing is unsupported. No personal data or server links are included.

## D-011 — All assets bundled, openly licensed, no third-party requests

- **Fonts:** Inter (body) and Poppins (headings), self-hosted, subset to the needed glyphs.
- **Icons:** Lucide (ISC licence), only the icons used are included.
- **Sounds (roadmap):** synthesised at runtime with the Web Audio API, no audio files.
- **Why:** works offline, no external requests (privacy), no licensing doubts.
- **Consequences:** a strict Content Security Policy (`'self'` only) is possible and expected.

## D-012 — Daily challenge follows the device's local date

The daily puzzle is chosen by the device's local calendar date (`daily:YYYY-MM-DD` seed), not by a global UTC day.

- **Why:** there is no server to define "today"; players expect the puzzle to change at their own midnight.
- **Consequences:** players in different time zones may be on different daily puzzles at the same instant. Changing the device clock changes the day; this is accepted (there are no leaderboards to protect).

## D-013 — "Check at the end" replaces "show mistakes"; it never counts mistakes

The planned "show mistakes" switch and the "on completion" validation mode describe the same thing, so there is a single **Check numbers** setting (Immediately · At the end).

- **Why:** two settings for one behaviour would confuse players and allow contradictory combinations.
- **How it works:** with "At the end" no mistakes are counted, so the mistake limit does not apply. Counting them only when the player checks would penalise checking. The number pad counts every placed digit so it does not reveal mistakes.
- **Consequences:** games played this way record 0 mistakes in statistics. The rule is stored with the game (`rules.validation`); games and backups saved before it existed use "immediate".

## D-014 — Shared puzzles travel in the URL hash

A shared puzzle is a link ending in `#puzzle=<81 digits>`; the app reads it on load and removes it from the address.

- **Why:** there is no backend (D-004). The hash is never sent to the server, so the static image and any proxy need no changes and see nothing, and the link works offline once the app is installed.
- **Consequences:** links only carry the givens; the solution and difficulty are recomputed on the device, and a link that is malformed or has no unique solution is rejected. Digits only (`0` for empty), because some apps cut trailing dots off links.

## D-015 — Achievements are derived from game records, not stored

Which achievements are unlocked, and the progress towards each, is computed from the finished-game records every time it is shown.

- **Why:** no new data to store, migrate or validate in backups; achievements include games played before they existed and can never disagree with the statistics.
- **Consequences:** there is no unlock date. "Reset statistics" also resets achievements. Changing a requirement later re-evaluates everyone's history, which is acceptable for a single-player app. The results screen finds what a game unlocked by comparing the list before and after adding its record.

## D-016 — Relative URLs instead of a build-time base path

The build uses `base: './'`: every asset, the manifest (`start_url`/`scope` `./`) and the service worker (`./sw.js`, scope `./`) are referenced relative to the page.

- **Why:** a build-time base path would need a different image per path. Relative URLs make the one published image work at a domain root and under any sub-path behind a proxy that strips the prefix.
- **Consequences:** the page must be loaded with a trailing slash (`/sudoku/`, not `/sudoku`), which the proxy has to redirect; the deployment guide shows how. The router never changes the URL, so there are no deep links that relative paths could break. An end-to-end test serves the build under `/sudoku/` and checks play, offline use and that every file loads.

## D-017 — No cross-device sync

The roadmap idea of an optional self-hosted sync service is dropped.

- **Why:** it needs a backend with accounts or keys, storage and conflict handling, which contradicts the "static files, data on the device" model (D-001, D-004) for a small gain.
- **Consequences:** moving data between devices stays manual: Settings → Data → Export / Import backup.

## D-018 — A challenge time travels in the share link, unverified

"Beat my time" adds the winner's time to the shared puzzle link: `#puzzle=<81 digits>&time=<seconds>` (extends D-014).

- **Why:** like the puzzle itself, the time stays in the hash, so it never reaches the server and needs no backend. It is a friendly challenge between people who share links, not a ranking.
- **Alternatives:** signed or checked times (impossible without a server, and editable on the device anyway); a leaderboard (needs a backend, contradicts D-001).
- **Consequences:** anyone can edit the time in the link; this is accepted. Links without `time`, and links with a malformed one, still open the puzzle. The time to beat is stored in the game's source (`custom.target`), so it survives restarts, backups and records.

## D-019 — Variants are a property of the puzzle; the rules come from one geometry

A puzzle may carry `variant: 'diagonal'` (absent means classic). The solvers, the generator, the game rules and the board all take their units and peers from one geometry per variant instead of fixed constants.

- **Why:** a diagonal Sudoku is the classic grid plus two units, so one shared description of "which cells see each other" keeps every rule (validation, notes removal, hints, techniques, uniqueness) consistent without a second code path.
- **Alternatives:** a separate diagonal solver (duplicated logic that drifts); storing the variant in settings only (old games and shared links would lose it).
- **Consequences:** classic geometry is exactly the previous constants, so classic puzzles and daily challenges are unchanged (checked by the puzzle snapshot test, GENERATOR_VERSION stays 1). Saved games, backups and share links without a variant are classic. 6 × 6 is a different board size, not just more units, and is left for a separate change (done in D-020).

## D-020 — 6 × 6 is a geometry with its own size; its games are not recorded

A puzzle may carry `variant: 'six'`: a 6 × 6 board with 2 × 3 boxes and digits 1–6. The geometry now also holds the board size, cell count, box shape, digits, rows, columns and boxes, and every part of the app reads them from the puzzle's geometry instead of 9 × 9 constants.

- **Why:** it reuses the D-019 design: one description of the board feeds the solvers, the generator, the rules, the board, the pad, backups and share links, so there is no second implementation for children.
- **Alternatives:** a separate small-board mode with its own components (duplicated logic); recording 6 × 6 games with a variant field and filtering them in every statistic (more surface for little value).
- **Consequences:** classic and diagonal geometries keep exactly their previous values and the brute-force search keeps its order, so their puzzles are unchanged (puzzle snapshot test; GENERATOR_VERSION stays 1). Only Novice, Easy and Medium exist for 6 × 6 (Medium: same techniques as Easy, fewer clues), because harder techniques hardly ever apply on a 6 × 6 board and searching for them is slow. 6 × 6 games are not recorded, so statistics, streaks, personal bests and achievements stay about 9 × 9 play. 6 × 6 puzzles are not pre-generated (they take milliseconds).

## D-021 — One saved game per slot

Unfinished games are kept side by side, one per slot: each level of each variant for random games (`random:<variant>:<difficulty>`), today's daily challenge (`daily`), a daily practice replay (`practice`), the weekly challenge (`weekly`, D-025) and an entered or shared puzzle (`custom`). Starting a game only replaces the game of its own slot.

- **Why:** starting the daily challenge, or an Expert game on the bus, should not throw away a Hard game in progress. Slots keep the rule simple to explain ("one game per level") and bound the number of saved games.
- **Alternatives:** an unlimited list of saved games (needs management screens and grows without limit); keeping a single game (the problem this solves).
- **Consequences:** the `currentGame` store keeps one entry per slot (key = slot), so the database version does not change; the old `'current'` entry moves to its slot on first load. Backups move to schema version 2 with `savedGames` (a list) instead of `currentGame`; version 1 files still import. Older app versions reject version 2 files as too new. Continue on Home resumes the most recently played game.

## D-022 — Windoku is the classic geometry plus four windows

A puzzle may carry `variant: 'windoku'`: the classic board plus four 3 × 3 windows (rows and columns 2–4 and 6–8) that must each hold 1–9 once. The geometry gains a `windows` list beside `diagonals`; both are extra units built the same way.

- **Why:** like the diagonal variant (D-019), every rule, solver, hint and the board read units and peers from the geometry, so the variant needs no other code path. Keeping windows apart from diagonals lets the board, the print sheet, hints and screen readers name them correctly.
- **Alternatives:** a single generic "extra units" list (hints and labels could no longer say "diagonal" or "window"); jigsaw or Killer first (need new box shapes or a new generator).
- **Consequences:** classic and diagonal geometries keep their values and unit order, so their puzzles are unchanged (puzzle snapshot test; GENERATOR_VERSION stays 1). Windoku puzzles are generated on demand like diagonal ones, recorded in statistics, and saved in their own slots. The board tint token becomes `cell-extra` (diagonals and windows).

## D-023 — Jigsaw sudoku has one fixed layout

A puzzle may carry `variant: 'jigsaw'`: classic rows and columns, with the nine boxes replaced by irregular shapes of nine connected cells. The layout is one constant in `board.ts`; the board and the print sheet draw a thick line wherever two neighbouring cells lie in different boxes, which is also exactly the classic lines for square boxes.

- **Why:** like the other variants (D-019), the solvers, generator, hints and techniques read boxes from the geometry, so irregular boxes need no other code path. One layout keeps the geometry a constant per variant, so the generator, backups and share links work unchanged.
- **Alternatives:** a random layout per puzzle (needs a layout generator, layouts without solutions to reject, and the layout stored in every puzzle, backup and link); several fixed layouts (the same storage changes, for variety only).
- **Consequences:** every jigsaw puzzle has the same shape of boxes. A test checks that the boxes are nine connected cells each and that puzzles generate. Other variants' puzzles are unchanged (puzzle snapshot test; GENERATOR_VERSION stays 1).
- **Update (generation speed):** a random fill of the irregular boxes sometimes ran into dead ends that took seconds to back out of, and a level needs many fills, so Medium and Hard puzzles could take up to a minute. A jigsaw fill now starts over with the next random numbers after 2,000 placements; every level generates in well under a second on a desktop. Only jigsaw puzzles changed for a given seed; GENERATOR_VERSION stays 1 because no jigsaw seed is shared between players (no daily or weekly jigsaw puzzle; share links carry the givens) and a bump would drop every cached classic puzzle. Jigsaw is now fast enough for the weekly rotation (D-025), which is left unchanged for now.

## D-024 — Technique drills use seeds found ahead of time

A drill is a puzzle at a technique's level whose solving path needs the technique. Ten seeds per technique (`drill:<technique>:<n>`) are listed in `learn.ts`, found by searching once during development; a test checks every one.

- **Why:** searching on the device means generating puzzles until one needs the technique. For the rarer techniques (hidden triple, swordfish) that took up to 18 seconds on a desktop, so a minute or more on a phone. With known seeds a drill takes one generation, like any game of its level.
- **Alternatives:** searching on the device in the worker (too slow for some techniques); bundling the puzzles (more bytes; seeds are enough, as for the daily challenge and the examples).
- **Consequences:** ten drills per technique, the same for every player on a generator version; a generator change must re-run the search (the test names the failing seed). Hints now keep the technique they stood for in the game and its record (`hintTechniques`, optional, absent in older records), which "Where you get stuck" in statistics counts.

## D-025 — One weekly challenge, Hard, rotating variants

Each week (Monday to Sunday, device calendar) has one Hard puzzle, seed `weekly:<Monday YYYY-MM-DD>`, the same for every player on a generator version. Weeks rotate Diagonal, Windoku and Classic; the week of 30 November 2026 is #1. It is shown on the Daily challenge screen, below today's puzzle, and has its own saved game (`weekly`).

- **Why:** a single bigger puzzle a week gives a reason to come back without a second streak to keep, and the rotation shows players the variants. One puzzle reuses the daily challenge's model; puzzle packs would need their own screen and progress.
- **Alternatives:** packs of several puzzles (more screens, more storage); Jigsaw in the rotation (left out because its Medium and Hard puzzles could take up to a minute to generate; fixed since, see D-023, so it could join); past weeks for practice (not offered; the daily practice covers that need).
- **Consequences:** a new game source `weekly` and slot; weekly games count in statistics like any game (by their variant), never for daily streaks or achievements. The share text carries the week number, e.g. `Opendoku · Weekly #3 · ✅ 24:10 · 0 mistakes · 0 hints`.

## D-026 — Corner and centre notes are a setting, centre notes are the grid notes

A **Notes** setting chooses _In a grid_ (default) or _Corner and centre_. The existing notes (`notes`) are the candidates: drawn as the 3 × 3 grid, or as centre notes. Corner notes are a second, separate mask per cell (`corners`), also in each move's cell snapshots.

- **Why:** most players know only the grid, and drawing a second kind of note in it would crowd the cell; a setting keeps the grid untouched for them. Centre notes and grid notes both mean "what this cell can hold", so one mask serves both: fill in all notes, the "missing number" check, hints and earlier games keep working unchanged, and switching style loses nothing.
- **Alternatives:** corner notes in every style (clashes with the positional grid); a third note mode with its own button (one more button on a full action bar; the Notes action cycles instead); Ctrl + digit for centre notes as in some apps (browsers keep Ctrl + 1–9 for switching tabs).
- **Consequences:** saved games and backups gain `corners` (absent in older data, read as none) and the optional `noteStyle` setting (absent: grid). Moves saved before carry no corner notes and are read as none. In the grid style corner notes stay stored but are neither shown nor checked.
