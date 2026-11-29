# Agent Instructions

Guidance for AI coding assistants working on this repository.

## Source of truth

Before implementing a feature or a fix, read the relevant parts of:

- `docs/product-spec.md` — expected behaviour (features tagged `[MVP]`, `[P2]`, …).
- `docs/design-system.md` — tokens, components, motion, keyboard.
- `docs/architecture.md` — layers, data model, generator, storage, PWA, Docker.
- `docs/decisions.md` — decisions that must not be silently contradicted.
- `docs/roadmap.md` — what is planned and in which phase.

If a request contradicts these documents, point out the conflict and ask before diverging. If the request is accepted, update the documents (and add a decision entry when a decision changes) in the same change.

## Rules

- All committed content (code, comments, docs, commit messages) is in English.
- `docs/design.md` and `docs/design.webp` are private Spanish design references: use them as input, never reference them from published docs, never commit them.
- Keep `src/domain/` pure TypeScript and fully unit-tested.
- Use design tokens; no hard-coded colours or sizes in components.
- No runtime requests to third-party hosts.
- Mark roadmap items ◐/☑ as work progresses.
