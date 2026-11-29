# Opendoku

A calm, minimal, open-source Sudoku you can self-host with one Docker command and install on any device as an app.

- 🧩 Unlimited puzzles generated on your device, graded by the techniques needed to solve them (Novice → Expert).
- 📱 Installable PWA: works offline on phones, tablets and desktop.
- 🔒 No accounts, no ads, no tracking. Your games stay on your device.
- 🌗 Light and dark themes. English and Spanish.
- ✏️ Notes, undo/redo, hints, mistake limit, keyboard and screen-reader support.
- 💾 Export/import your data as a backup file.

> **Status:** first version (`v0.1`) feature-complete, pending release. Statistics and daily challenges come next — see the [roadmap](docs/roadmap.md).

## Run it

```bash
docker run -d -p 8080:8080 --name opendoku ghcr.io/juanfranem/opendoku:latest
```

Open <http://localhost:8080>. To install it as an app on other devices it must be served over **HTTPS** — see the [deployment guide](docs/deployment.md).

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

## Development

Requires Node.js LTS.

```bash
npm install
npm run dev       # dev server
npm test          # unit tests
npm run test:e2e  # end-to-end tests
npm run build     # production build in dist/
```

## License

[MIT](LICENSE)
