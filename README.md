# Bikepacker GPX Curator

A local-first SvelteKit app that enriches an existing bikepacking GPX file with AI-curated stops (camping, water, food, lodging) and exports a Coros Dura-compatible GPX. You drop a GPX file, click "Curate stops" to invoke the Claude CLI and receive suggested waypoints on a MapLibre map, accept or reject each suggestion, then download the enriched GPX. No API keys or cloud accounts are required; all AI work runs through the local `claude` CLI subprocess.

## Prerequisites

- Node.js 20 or later
- npm (bundled with Node.js)
- `claude` CLI installed and available on your PATH (required for the "Curate stops" feature — see https://claude.ai/download)

## Setup

```sh
npm install
npm run dev
```

The dev server starts at http://localhost:5173.

## Development commands

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run test` | Run the full Vitest test suite |
| `npm run check` | Type-check all Svelte and TypeScript files |
| `npm run build` | Build for production (outputs to `build/`) |
| `node build` | Start the production server on port 3000 |

## Architecture

The codebase follows a hexagonal (ports and adapters) layout with three layers: `src/lib/core/` contains pure TypeScript functions (GPX parsing and building, Coros limit validation, Claude response parsing, geometry); `src/lib/features/` contains orchestration logic that depends only on core functions and injected port interfaces; `src/lib/shell/` contains I/O adapters (the real `claude` CLI runner, the SvelteKit API route). GPX parsing and building runs client-side in the browser; only the curation request is sent to the server.
