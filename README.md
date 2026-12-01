<p align="center">
  <img alt="Opendoku — a calm, minimal Sudoku you can self-host. No accounts, no ads, works offline." src="docs/images/banner.png" width="900" />
</p>

<div align="center">

# Opendoku

**A calm, minimal, open-source Sudoku. Self-host it with one Docker command and install it on any device as an app.**

[![CI](https://github.com/juanfranem/opendoku/actions/workflows/ci.yml/badge.svg)](https://github.com/juanfranem/opendoku/actions/workflows/ci.yml)
[![Release](https://github.com/juanfranem/opendoku/actions/workflows/release.yml/badge.svg)](https://github.com/juanfranem/opendoku/actions/workflows/release.yml)
[![Latest release](https://img.shields.io/github/v/release/juanfranem/opendoku)](https://github.com/juanfranem/opendoku/releases)
[![Docker image](https://img.shields.io/badge/ghcr.io-juanfranem%2Fopendoku-2496ED?logo=docker&logoColor=white)](https://github.com/juanfranem/opendoku/pkgs/container/opendoku)
[![Platforms](https://img.shields.io/badge/platforms-amd64%20%7C%20arm64-555)](#run-with-docker)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[Features](#features) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [Run it](#run-it) · [Development](#development) · [Documentation](#documentation)

</div>

---

Opendoku is a Sudoku for people who just want to play: no sign-up, no ads, no tracking. Puzzles are generated **on your device** and graded by the solving techniques they need, so "Hard" really means hard. Everything you do stays in your browser; the server only hands out static files.

## Features

|                                |                                                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| 🧩 **Unlimited puzzles**       | Generated on the device, unique solution, six levels from Novice to Extreme graded by technique.            |
| 📅 **Daily challenge**         | The same puzzle for everyone each day, streaks, a history calendar, and past days to replay for practice.   |
| 💡 **Hints that teach**        | Each hint explains itself: _"7 can only go here in this row"_, naming advanced techniques when needed.      |
| ✏️ **Play your way**           | Notes, undo/redo, mistake limit, check-as-you-go or check-at-the-end, auto-remove notes, fill in all notes. |
| 🔗 **Enter and share puzzles** | Paste any puzzle as 81 digits, or share the one you are playing as a link.                                  |
| 📊 **Statistics**              | Win rate, times, streaks and charts, per difficulty.                                                        |
| 🏆 **Achievements**            | 15 achievements, from a first win to a 30-day daily streak, with progress towards each.                     |
| 📱 **Installable, offline**    | A PWA for phones, tablets and desktop; works with no connection once installed.                             |
| 🎨 **Make it yours**           | Light/dark themes, four accent colours, Classic or Soft board, board and number sizes.                      |
| ♿ **Accessible**              | Keyboard play, screen-reader board, high contrast, reduce motion, larger buttons.                           |
| 🔒 **Private by design**       | No accounts, no analytics, no third-party requests. Export/import a backup file.                            |
| 🌍 **Languages**               | English, Spanish, French, Portuguese, Italian and German.                                                   |

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/images/home.png" width="200" alt="Home screen" /><br /><sub>Home</sub></td>
    <td align="center"><img src="docs/images/game.png" width="200" alt="A game in progress with notes and a hint" /><br /><sub>Notes, hints, progress</sub></td>
    <td align="center"><img src="docs/images/game-dark.png" width="200" alt="Dark theme with the soft board style" /><br /><sub>Dark theme, Soft board</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/daily.png" width="200" alt="Daily challenge with streak and calendar" /><br /><sub>Daily challenge</sub></td>
    <td align="center"><img src="docs/images/statistics.png" width="200" alt="Statistics with charts" /><br /><sub>Statistics</sub></td>
    <td align="center"><img src="docs/images/achievements.png" width="200" alt="Achievements with progress" /><br /><sub>Achievements</sub></td>
  </tr>
</table>

<p align="center"><sub>…and on a bigger screen:</sub></p>

<p align="center">
  <img src="docs/images/desktop.png" width="820" alt="Desktop layout: board on the left, controls on the right" />
</p>

## Quick start

```bash
docker run -d --name opendoku -p 8080:8080 ghcr.io/juanfranem/opendoku:latest
```

Open <http://localhost:8080> and play. To install it as an app on your phone, serve it over HTTPS — see [Installing on devices](#installing-on-devices).

## Run it

### Run with Docker Compose

The repository includes a ready-to-use [`compose.yaml`](compose.yaml):

```bash
curl -O https://raw.githubusercontent.com/juanfranem/opendoku/main/compose.yaml
docker compose up -d
```

Or add the service to your own compose file:

```yaml
services:
  opendoku:
    image: ghcr.io/juanfranem/opendoku:latest
    container_name: opendoku
    ports:
      - '8080:8080'
    read_only: true
    tmpfs:
      - /tmp
    security_opt:
      - no-new-privileges:true
    restart: unless-stopped
```

Change the port with `OPENDOKU_PORT=3000 docker compose up -d`.

### Run with Docker

```bash
docker run -d --name opendoku \
  -p 8080:8080 \
  --read-only --tmpfs /tmp \
  --restart unless-stopped \
  ghcr.io/juanfranem/opendoku:latest
```

Images are multi-arch (`linux/amd64`, `linux/arm64` — a Raspberry Pi 4/5 works fine). The container runs nginx as a non-root user, needs no volumes or environment variables, and exposes a health check at `/healthz`.

### Image tags

| Tag      | Example                              | Use it for                                 |
| -------- | ------------------------------------ | ------------------------------------------ |
| `latest` | `ghcr.io/juanfranem/opendoku:latest` | Always the newest release                  |
| `X.Y.Z`  | `ghcr.io/juanfranem/opendoku:0.5.0`  | Reproducible deployments (recommended)     |
| `X.Y`    | `ghcr.io/juanfranem/opendoku:0.5`    | Patch updates only                         |
| `X`      | `ghcr.io/juanfranem/opendoku:1`      | Minor updates (published from 1.0 onwards) |

Every tag is listed on the [releases page](https://github.com/juanfranem/opendoku/releases). To update: `docker compose pull && docker compose up -d` (or `docker pull` and recreate the container). Players see an "update available" prompt; a game in progress is never interrupted.

### Build the image yourself

```bash
git clone https://github.com/juanfranem/opendoku.git
cd opendoku
docker build -t opendoku .
docker run -d -p 8080:8080 opendoku
```

### Run locally without Docker

Requires [Node.js](https://nodejs.org/) 22 or newer.

```bash
git clone https://github.com/juanfranem/opendoku.git
cd opendoku
npm ci
npm run build
npm run preview   # http://localhost:4173, production build with offline support
```

`npm run build` writes plain static files to `dist/`, so any static web server can host them. Each [release](https://github.com/juanfranem/opendoku/releases) also has them as a zip; see [static hosting](docs/deployment.md#7-static-hosting-without-docker) for GitHub Pages and other hosts.

### Installing on devices

Browsers only install web apps (and enable offline play) over **HTTPS** or on `localhost`.

| Address                      | Play | Install & offline |
| ---------------------------- | :--: | :---------------: |
| `http://localhost:8080`      |  ✅  |        ✅         |
| `http://192.168.1.20:8080`   |  ✅  |        ❌         |
| `https://sudoku.example.com` |  ✅  |        ✅         |

Put the container behind a reverse proxy with TLS (Caddy, Traefik, Nginx Proxy Manager, Tailscale Serve…), at the root of a domain or under a sub-path such as `/sudoku/`. The [deployment guide](docs/deployment.md) has ready-made examples. Then:

- **Android / desktop (Chrome, Edge):** _Install app_ from the menu or the address bar.
- **iPhone / iPad (Safari):** _Share_ → _Add to Home Screen_.

### Your data

Games, statistics and settings are stored in the browser of each device (IndexedDB). Nothing is sent to the server, so there is nothing to back up on it. Use **Settings → Data → Export backup** to keep a copy or move to another device.

## Development

```bash
npm install
npm run dev          # dev server with hot reload
```

| Script                | What it does                                        |
| --------------------- | --------------------------------------------------- |
| `npm run dev`         | Dev server with hot reload                          |
| `npm run build`       | Production build in `dist/`                         |
| `npm run preview`     | Serve the production build (service worker enabled) |
| `npm run lint`        | Prettier + ESLint                                   |
| `npm run check`       | Type checking with `svelte-check`                   |
| `npm test`            | Unit tests (Vitest)                                 |
| `npm run test:e2e`    | End-to-end tests (Playwright: Chromium and WebKit)  |
| `npm run screenshots` | Regenerate the README images in `docs/images/`      |

**Stack:** Svelte 5 · TypeScript · Vite · vite-plugin-pwa · IndexedDB (`idb`) · Vitest · Playwright · nginx (Docker).

Every push runs lint, type checks, unit and end-to-end tests and a Docker build ([CI](.github/workflows/ci.yml)). Pushing a `vX.Y.Z` tag publishes the multi-arch image and a GitHub release ([Release](.github/workflows/release.yml)).

Contributions are welcome — please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## Documentation

| Document                                      | Contents                                          |
| --------------------------------------------- | ------------------------------------------------- |
| [Product specification](docs/product-spec.md) | Features, screens, rules, behaviour               |
| [Design system](docs/design-system.md)        | Colours, typography, components, motion, keyboard |
| [Architecture](docs/architecture.md)          | Stack, structure, generator, storage, PWA, Docker |
| [Deployment](docs/deployment.md)              | Docker, HTTPS, installing, updating               |
| [Roadmap](docs/roadmap.md)                    | Phases and status                                 |
| [Decision log](docs/decisions.md)             | Why things are the way they are                   |
| [Contributing](CONTRIBUTING.md)               | Development setup, translations, conventions      |

## License

[MIT](LICENSE) — free to use, modify and self-host.
