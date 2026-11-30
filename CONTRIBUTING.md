# Contributing

Thanks for your interest in Opendoku!

## Before you start

1. Read the [product specification](docs/product-spec.md) and the [roadmap](docs/roadmap.md). If your idea is not there, open an issue first.
2. Check the [decision log](docs/decisions.md). Proposals that change a decision must add a new entry explaining why.

## Development setup

```bash
npm install
npm run dev
```

| Script                | Purpose                                             |
| --------------------- | --------------------------------------------------- |
| `npm run dev`         | Dev server with hot reload                          |
| `npm run build`       | Production build                                    |
| `npm run preview`     | Serve the production build (service worker enabled) |
| `npm run lint`        | ESLint + Prettier check                             |
| `npm run check`       | `svelte-check` type checking                        |
| `npm test`            | Vitest unit tests                                   |
| `npm run test:e2e`    | Playwright end-to-end tests                         |
| `npm run screenshots` | Regenerate the README images in `docs/images/`      |

## Conventions

- **Language:** code, comments, commits, issues and docs are in English.
- **Layers:** keep `src/domain/` pure TypeScript (no DOM, Svelte or storage). See [architecture](docs/architecture.md#31-layer-rules).
- **Design tokens:** never hard-code colours or sizes in components; use the tokens in [design system](docs/design-system.md).
- **Accessibility:** every interactive element needs an accessible name, keyboard support and a visible focus state. Colour must never be the only signal.
- **No external requests:** no CDNs, analytics or remote fonts.
- **Dependencies:** keep them minimal; justify new runtime dependencies in the PR.
- **Tests:** domain changes need unit tests; user-visible flows need an E2E test.
- **Docs:** update the spec, roadmap status and decision log in the same PR as the change.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:` …).
- **Backup format / generator output:** changing either is a compatibility change — bump `schemaVersion` (with a migration) or `GENERATOR_VERSION` respectively.

## Translations

1. Copy `src/i18n/locales/en.ts` to `src/i18n/locales/<code>.ts` (e.g. `fr.ts`).
2. Translate the values; keep the keys. The type checker reports missing keys.
3. Register the locale in `LOCALES` (`src/i18n/translate.ts`) and add its native name to the language choice in `src/ui/screens/Settings.svelte`.
4. Keep labels short: buttons and chips must fit a 360 px wide phone screen.
5. Every new key added later needs a value in every locale (the unit tests check that none is empty).
6. Run `npm run check` and `npm test`, and open a PR.

## Releases

1. Bump the version and create the tag: `npm version <x.y.z>` (updates `package.json`, commits and tags `vX.Y.Z`).
2. Push: `git push --follow-tags`.
3. GitHub Actions (`release.yml`) re-runs every check, publishes the `linux/amd64` + `linux/arm64` image to `ghcr.io/juanfranem/opendoku` (tags `X.Y.Z`, `X.Y`, `X` from 1.0 on, `latest`) and creates a GitHub Release with generated notes.

The release fails if the tag and the `package.json` version differ.
