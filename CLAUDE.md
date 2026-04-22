# Bikepacker — Project Conventions

Local-first SvelteKit app that ingests an existing bikepacking GPX, suggests stops via the `claude -p` CLI, and exports a Coros-Dura-compatible enriched GPX.

## Architecture: Hexagonal Layers

```
src/lib/
  core/      Pure domain. No I/O. No framework imports.
  features/  Use-case orchestration. Receives I/O via ports.
  shell/     I/O adapters. Subprocess, filesystem, network.
```

**Dependency rule:** `shell` imports `features` imports `core`. Never the reverse.

Only `shell/` may import `child_process`, `fs`, or call `fetch`. If you reach for one of those in `core/` or `features/`, you're in the wrong layer — define a port in `shell/ports.ts` and inject the adapter at the route boundary.

## Key Patterns

- **`ClaudeRunner` port** (`src/lib/shell/ports.ts`) is the only subprocess boundary. Contract tests stub it via `__setRunnerForTests` in `src/routes/api/curate/+server.ts` — a deliberate test-only export, double-underscore prefix.
- **AI subprocess is `claude -p`, not the Anthropic SDK.** This is a billing-model constraint (CLI uses the user's Claude subscription; SDK bills the API). Do not add `@anthropic-ai/sdk`.
- **GPX build has two implementations on purpose:**
  - `src/lib/core/gpx/build-gpx.ts` uses the `gpx-builder` npm package (Node-only, used by tests).
  - `src/lib/core/gpx/build-gpx-browser.ts` is hand-rolled XML (browser-safe, used by `+page.svelte`). They have slightly different feature sets — browser version supports `sym`/`desc` on waypoints.
- **Haversine + bbox live in `src/lib/core/geom/`** and are shared between validators, snap-to-track, and feature-layer prompt builders.
- **`parseClaudeResponse`** is tolerant: fenced block → fallback to bracket scan → validate. Never throws on any string input.
- **`sanitizePreferences`** (in `curate-stops.ts`) strips control chars including `\n`/`\r` before injecting user preferences into the prompt. **This is a prompt-injection defense, not speculation** — do not YAGNI it out.
- **Coros ceilings are hard:** 2000 km, 100 MB, 200 waypoints. Export is blocked client-side with a visible banner if any limit is violated.

## Gate Commands

Run all three before declaring work done:

```bash
npm run test      # Vitest — 100+ tests, must all pass
npm run check     # svelte-kit sync + svelte-check — must be 0 errors
npm run build     # production Node adapter build — must exit 0
```

Dev server: `npm run dev` (port 5173). Prod smoke: `npm run build && node build` (port 3000).

## Task Tracker

This project uses **yaks** (`yx` CLI), not the native `TaskCreate` tools. The epic is `bikepacker-gpx-mvp`. Use `yx list`, `yx context <path>`, `yx done <path>` for task state.

## Prerequisites

- Node 20+
- `claude` CLI on PATH (subscription, not API key). The shell runner at `src/lib/shell/claude-runner.ts` spawns `claude -p <prompt>` with a 120s timeout and 8 MB stdout cap.

## Testing Conventions

- **Unit tests** in `tests/unit/` — property-based (`fast-check`) for pure geometry and parsers; fixture-based for file formats.
- **Feature tests** in `tests/features/` — use an in-memory fake `ClaudeRunner` that captures prompts and returns canned responses. NEVER spawn a real subprocess from tests.
- **Contract tests** in `tests/e2e/` — import the SvelteKit `POST` handler directly and invoke with a mock `Request`. No HTTP server.
- **Test haversine is intentionally duplicated** in test files. The test's local haversine is an independent oracle for the implementation's haversine. Don't "dedupe" them onto the production formula — a bug in either would become invisible.

## Known Follow-Ups

See `.light/artifacts/2026-04-21-bikepacker-gpx-mvp.md` for the full list. Highest-priority:

- No negative test for `sanitizePreferences` — the control is in place and exercised on the happy path, but nothing asserts that `\n` injection is blocked.
- MapLibre demo tiles (`demotiles.maplibre.org/style.json`) are fine locally; any multi-user deployment needs a real tile provider.
