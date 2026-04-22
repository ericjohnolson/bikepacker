# Bikepacker GPX MVP — Session Artifact

**Date:** 2026-04-21
**Epic:** bikepacker-gpx-mvp (yaks)
**Plan:** `/Users/ericolson/.claude/plans/federated-rolling-fog.md`
**Research:** `.light/sessions/bikepacker-gpx-builder-research.md`
**Execution log:** `.light/sessions/2026-04-21-bikepacker-gpx-implementation.md`

## Research Summary

Three load-bearing constraints from the research phase shaped the MVP scope:

1. **Google Maps URL parsing is narrower than the original ask** — only My Maps KML and `/maps/dir/` URLs are reliably parseable; Saved/Starred lists have no API. → Dropped from MVP; user imports an existing GPX instead.
2. **OSRM is the wrong engine for bikepacking** — no GPX, no elevation, weak bike profile. OpenRouteService (2k req/day free) and BRouter are the real options. → Routing deferred from MVP; the import-only flow preserves the user's existing track geometry.
3. **Claude Code subscription covers AI use only via `claude -p` subprocess** — the Anthropic SDK and Agent SDK bill via the API, defeating the no-cost-to-user goal. → All AI calls go through `child_process.spawn('claude', ['-p', prompt])`.

## Plan Summary

**Goal:** Local SvelteKit app that ingests an existing bikepacking GPX, calls Claude via the CLI subprocess to suggest stops (camping/water/food/lodging), lets the user accept/reject each suggestion on a map, and exports a Coros-Dura-compatible enriched GPX.

**Phases:**
| # | Phase | Type |
|---|-------|------|
| P1 | Scaffold | no-test (SvelteKit + Tailwind + Vitest + adapter-node) |
| P2 | GPX parse/build round-trip | TDD triplet |
| P3 | Coros limit validators | TDD triplet |
| P4 | Claude response parser + POI symbols | TDD triplet |
| P5 | Curate-stops feature (port + use-case + snap) | TDD triplet |
| P6 | `POST /api/curate` HTTP route | TDD triplet |
| P7 | UI page + real `claude` subprocess runner | no-test (manual + Playwright) |
| P8 | Full integration walk + README | no-test |

**Architectural decisions:**
- Hexagonal layout: `core/*` (pure), `features/*` (use-cases), `shell/*` (I/O adapters). Only `shell/claude-runner.ts` imports `child_process`.
- Test-only injection seam (`__setRunnerForTests`) on the HTTP route lets contract tests stub the runner without spawning subprocesses.
- Strict category mapping in `categoryToSym` (no normalization) — keeps the implementation predictable; unknown categories fall to `'Waypoint'`.
- Tolerant JSON extraction in `parseClaudeResponse` (fenced block first, then bracket scan, then validate) — never throws on any string input.

## Acceptance Criteria — Final Status

- [x] User can drop a GPX file and see the track rendered on a MapLibre map
- [x] Clicking "Curate stops" spawns `claude -p`, parses the JSON, and shows waypoints as markers
- [x] User can accept/reject each suggested waypoint
- [x] "Download GPX" produces valid GPX 1.1 with `<trk>` + merged `<wpt>` entries
- [x] Export rejected with clear error if route exceeds Coros ceilings (>2000 km, >100 MB, >200 waypoints)
- [x] Garmin-standard `<sym>` values (`Campground`, `Restaurant`, `Drinking Water`, `Lodging`)
- [x] Runs via `npm install && npm run dev` — no API keys, only `claude` CLI required in PATH
- [x] Core modules have property/behavioral tests; HTTP route has contract tests

## Execution Summary

**Tasks closed:** 22 (1 epic + 8 phase groups + 13 leaf agent tasks)
**Agent dispatches:** 16 (2 no-test + 5 agent-test + 5 agent-impl + 4 agent-validate)
**Remediations:** 0 (no validation failures triggered remediation cycles)
**Orchestrator-driven correction cycles:** 2
- P3/01: agent used CommonJS `require()` — sent back, replaced with ESM import
- P5/02: agent YAGNI-removed `sanitizePreferences` (a security control) — sent back, restored

**Final test/type status:** 100/100 tests passing across 8 test files; 0 TS errors across 451 files (svelte-check); production build succeeds; `node build` serves on port 3000.

## Outcome

**READY.** All acceptance criteria verified end-to-end including one real `claude` CLI invocation (Seattle-area fixture, ~45s, 8 named waypoints returned). UI smoke verified via Playwright for the 5 deterministic items + the missing-CLI failure path stubbed via `__setRunnerForTests`.

## Known Follow-Ups

- **`sanitizePreferences` lacks a negative test** — the function is in place and exercised on the happy path, but no test asserts that control characters are stripped or that the 2000-char clamp is enforced. Add a unit test before relying on this for production input.
- **One-shot real-Claude call is not in CI** — the curate flow is verified by stubs in tests; only manual smoke and the P7 walk-through ever invoke the real CLI. This is correct (CI shouldn't bill), but means a regression in the real-runner adapter (`claude-runner.ts`) would only surface in manual testing.
- **MVP map uses MapLibre demo tiles** (`demotiles.maplibre.org/style.json`) — fine for local single-user use; not appropriate for any multi-user deployment without a tile provider agreement.
- **Default port for `node build` is 3000**, not 5173 — document if/when a deployment target is added.
