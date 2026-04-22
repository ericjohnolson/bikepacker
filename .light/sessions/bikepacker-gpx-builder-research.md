# Bikepacker GPX Builder - Research

**Date:** 2026-04-21
**Status:** Research Complete
**Depth:** Deep

## Summary

A **local-first** app (runs on the user's machine, no hosting) that turns a Google Maps link into a bike-appropriate GPX for the Coros Dura, with Claude Code doing the AI stop-curation via its subscription (no separate API key). Research surfaced three load-bearing constraints: (1) "any Google Maps URL" is not a viable input — only **My Maps KML** and `/maps/dir/` URLs are reliably parseable; Saved/Starred lists have no API. (2) **OSRM is the wrong routing engine** for bikepacking (no elevation, no GPX, weak bike profile); **BRouter** (community gravel profiles) or **OpenRouteService** is the MVP pick, with **GraphHopper** as a scale path. (3) The Claude Code subscription covers AI use **only if the app shells out to the `claude` CLI** (not the Anthropic SDK / Agent SDK — those use API billing). The route-sharing "bikepacking route database" is v2 and implies a future webapp; v1 is local.

## Codebase

Greenfield project. `/Users/ericolson/dev/research/bikepacker/` is empty. No existing patterns, schemas, or tests to reconcile against — research findings map directly onto new code.

## Web & Pattern Research

### Finding 1: Google Maps URL → waypoints is narrower than expected
**Sources:** [Maps URLs docs](https://developers.google.com/maps/documentation/urls/get-started), [My Maps KML thread](https://support.google.com/maps/thread/108726446/), [google-maps-data-parameter-parser](https://github.com/david-r-edgar/google-maps-data-parameter-parser), [Saved Places issue #68749469](https://issuetracker.google.com/issues/68749469) (8+ yrs open)
**Confidence:** High
**Summary:** Three viable input types:
- **My Maps:** `https://www.google.com/maps/d/kml?mid=<MAP_ID>&forcekml=1` returns all pins as KML. Must be fetched server-side (CORS).
- **Directions URLs:** `/maps/dir/A/B/C/...` path segments + `!3d<lat>!4d<lng>` data-param pairs are parseable; max 9 intermediate waypoints per Google's own share format.
- **Short links (`maps.app.goo.gl`):** Resolve server-side via redirect, then regex the final URL/HTML.
**Saved Places / Starred / Want-to-Go lists have no API, no public URL format.** Users must export via Google Takeout or copy into a My Map.
**Implication:** UX must expose 3–4 distinct input flows (My Maps link, directions link, KML upload, and manual search), not a single "paste anything" field. Resolve short links via a server route; browser CORS blocks direct fetches.

### Finding 2: Routing engine — skip OSRM, pick BRouter or GraphHopper
**Sources:** [GraphHopper docs](https://docs.graphhopper.com/openapi), [BRouter cost functions](https://brouter.de/brouter/costfunctions.html), [cxberlin/brouter-profiles gravel.brf](https://github.com/cxberlin/brouter-profiles/blob/main/gravel.brf), [OpenRouteService](https://openrouteservice.org/), [Valhalla elevation costing](https://valhalla.github.io/valhalla/sif/elevation_costing/), [OSM Routing wiki](https://wiki.openstreetmap.org/wiki/Routing/online_routers)
**Confidence:** High
**Summary:**

| Engine | Bike profile | GPX out | Elevation | Hosted free | Self-host RAM |
|---|---|---|---|---|---|
| **OSRM** | Weak, single hardcoded profile | **No** (build yourself) | **No** | Demo only, car-only | ~24 GB NA |
| **GraphHopper** | 4 profiles + custom-model DSL for gravel/surface | **Yes** (`type=gpx`) | Yes (SRTM) | ~500 credits/day, rate-limited | ~8–16 GB NA |
| **BRouter** | Community `.brf` profiles incl. gravel/bikepacking (gold standard) | **Yes** native | Yes | Public instance (be polite, cache) | Phone-scale |
| **OpenRouteService** | `cycling-regular/-road/-mountain/-electric` | Yes | Yes | **2k req/day free** | Fork of GraphHopper |
| **Valhalla** | `bicycle_type` + hill-avoidance costing | Via tools | Yes | Limited hosted | Tile-based |

**Implication:** MVP = OpenRouteService free tier (easiest REST, 2k/day fits hobby load) OR proxy BRouter's public instance for the best gravel profile. Put routing behind `/api/route` server-side so we can swap engines and cache. Self-host GraphHopper on Fly.io (~$3–5/mo) when the hosted limits bite. **Actively deprecate OSRM from the original ask.**

### Finding 3: Coros Dura wants `<trk>` + `<wpt>` (not routes), within hard ceilings
**Sources:** [Downloading/Syncing Routes to Dura](https://support.coros.com/hc/en-us/articles/26895703330196), [Dura FAQs](https://support.coros.com/hc/en-us/articles/27351664710036), [Troubleshooting GPX Route Imports](https://support.coros.com/hc/en-us/articles/360040243352), [Adding Turn-by-Turn](https://support.coros.com/hc/en-us/articles/4407033997588), [gpx-builder npm](https://www.npmjs.com/package/gpx-builder)
**Confidence:** High
**Summary:**
- Hard limits: **< 2,000 km, < 100 MB, < 200 waypoints** per route.
- Device does **no on-device routing** — it follows the track geometry. Emit `<trk>` + `<wpt>`; **skip `<rte>`**.
- Turns are re-derived by the Coros app from track geometry on import — no vendor `<extensions>` schema needed.
- Import path: GPX → Coros phone app → BLE to device. Not via USB. Direct account links (RWGPS/Komoot/Strava) also work.
- Waypoint symbols: no published Coros `<sym>` vocabulary. Safe fallback: Garmin-standard strings (`Campground`, `Restaurant`, `Lodging`, `Drinking Water`).
- Library: `gpx-builder` (npm) is the cleanest GPX 1.1 generator with Garmin extensions.
**Implication:** Export code targets GPX 1.1 with `<trk>` + `<wpt>`, enforces the 2000/100/200 ceilings, splits multi-day rides into one GPX per day, and validates against `gpx.xsd` before download.

### Finding 4: Competitive gap is "enrich, don't plan from scratch"
**Sources:** [RWGPS Waypoints/POI](https://support.ridewithgps.com/hc/en-us/articles/36795897776411-Waypoints), [2025 RWGPS feature roundup](https://bikepacking.com/news/2025-ride-with-gps-feature-roundup/), [Komoot Multi-Day Planner](https://www.komoot.com/premium/multiday-planner), [bikepacking.com route guide](https://bikepacking.com/plan/using-routes/), [BikepackPro](https://getbikepackpro.com/)
**Confidence:** High
**Summary:** RideWithGPS is the incumbent — 39 POI types, full Garmin/Wahoo/Coros sync, bikepacking.com integration. Route-planning-from-scratch is solved; what's tedious is **finding good stops**. Komoot's Multi-Day Planner suggests accommodation but isn't context-aware (diet, budget, "dispersed camp near water"). No one combines *planning + AI curation + device sync* in one flow.
**Implication:** The wedge is not "build another route planner" — it's "**import an existing GPX (from bikepacking.com, Komoot, RWGPS) and let AI enrich it** with curated stops." Google-Maps-URL input is still useful as a second entry path (a friend shared a My Map of their route). Treat route-building from blank canvas as a v2 feature.

### Finding 5: Stack — local SvelteKit dev server + MapLibre + `claude -p` subprocess
**Sources:** [SvelteKit adapter-node](https://svelte.dev/docs/kit/adapter-node), [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/), [svelte-maplibre-gl](https://github.com/dimfeld/svelte-maplibre-gl), [Claude Code CLI reference](https://docs.claude.com/en/docs/claude-code/cli-reference), [Claude Code non-interactive mode (`-p`)](https://docs.claude.com/en/docs/claude-code/common-workflows)
**Confidence:** High (frontend/map); Medium (subprocess DX with `claude -p`)
**Summary:**
- **Frontend:** SvelteKit 2 (Svelte 5 runes) with `@sveltejs/adapter-node` — run via `npm run dev` (hot reload) or `node build` (local "prod"); opens at `localhost:5173`. `+server.ts` endpoints become local HTTP routes for the browser UI.
- **Map:** MapLibre GL JS 5 via `svelte-maplibre-gl` — vector tiles (Protomaps self-hosted tiles file, or MapTiler free key), draggable markers, smooth zoom. No cost, no lock-in.
- **Hosting:** **None for v1.** User runs `npm run dev`. No CF Pages, no Fly.io, no cold-start concerns.
- **Routing engine:** hit BRouter's public instance or OpenRouteService free tier directly from `+server.ts` (no CORS since it's your own server). Abstract behind a `RouteProvider` interface so GraphHopper/Docker can slot in later if needed.
- **AI:** shell out from `+server.ts` via `child_process.spawn('claude', ['-p', prompt])`. Returns streamed stdout. Billed via your Claude Code subscription. Parse the returned text (or ask the model for a JSON-only block) into POI suggestions. **Do NOT use `@anthropic-ai/sdk` or the Agent SDK** — those use API billing.
- **Deferred (v2 webapp):** hosting (Cloudflare Pages), DB (Neon Postgres + Drizzle), auth (better-auth), per-user route library.
**Implication:** The MVP is a single SvelteKit app (adapter-node) with three local server routes — `/api/parse-url` (Maps/KML parsing, unrestricted by CORS since it runs in Node), `/api/route` (routing engine proxy + cache), `/api/curate` (spawns `claude -p`) — and a single map-centric page. Running it is `git clone && npm i && npm run dev`. Upgrade path to webapp is mostly dropping in a different adapter + replacing `claude -p` with `@anthropic-ai/sdk` at that point.

## Architectural Boundaries Affected

Greenfield — we define them. Proposed layout:
- **Core (pure):** URL classifiers, KML/directions-URL parsers, GPX 1.1 builder, Coros-limit validators, POI category taxonomy.
- **Features (use cases):** `importFromUrl`, `routeWaypoints`, `curateStops`, `exportGpx`, `splitMultiDay`.
- **Shell (I/O):** SvelteKit `+server.ts` endpoints, Anthropic client, routing-engine HTTP clients, (later) Postgres repos.

## Integration Points

### External (v1 local)
- **Google Maps:** My Maps KML endpoint, short-link redirects, directions-URL parsing. Fetched from SvelteKit Node server (no CORS since it's local).
- **Routing engine:** pluggable client — BRouter/ORS/GraphHopper — behind a `RouteProvider` interface. MVP hits BRouter or ORS public endpoint directly.
- **Claude Code CLI:** spawned as a subprocess (`claude -p <prompt>`) for stop curation. Uses subscription, no API key. User must have `claude` in PATH.
- **Elevation:** bundled with routing-engine responses.
- **Tile provider:** Protomaps (self-hosted `.pmtiles` file works offline) or MapTiler free tier.
- **Coros Dura:** indirect — generated GPX is saved to disk; user imports via the Coros phone app.

### Deferred (v2 webapp)
- Swap `claude -p` subprocess → `@anthropic-ai/sdk` server-side (API billing starts here).
- Add Neon Postgres + Drizzle for shared route library; better-auth for accounts.
- Swap adapter-node → adapter-cloudflare; host on CF Pages. Self-host GraphHopper on Fly.io if public endpoints get rate-limited.

## Constraints & Considerations

- **Google Maps ToS §3.2.3 forbids scraping/extraction.** Risk is minimal for a local personal-use tool; re-evaluate before publishing as a webapp (v2). *(web research, confidence: High)*
- **Short-link resolution** happens in SvelteKit's Node server — no CORS issue because it's not browser-origin. *(web research, confidence: High)*
- **Coros hard ceilings:** 2000 km, 100 MB, 200 waypoints per GPX. Plan to split multi-day rides. *(web research, confidence: High)*
- **BRouter public instance has no SLA.** Acceptable for MVP; cache aggressively, be ready to self-host. *(web research, confidence: Medium)*
- **OpenRouteService free tier:** 2000 req/day — fine for local single-user. *(web research, confidence: High)*
- **Claude Code CLI billing:** `claude -p` uses the subscription; `@anthropic-ai/sdk` and the Agent SDK use API billing (not what you want). *(web research, confidence: High)*
- **`claude` CLI must be in PATH** for subprocess spawning. Documented install prerequisite. *(confidence: High)*
- **Garmin-standard `<sym>` values** are the safest waypoint-icon vocabulary; Coros-specific icon strings are undocumented. *(web research, confidence: Medium)*
- **Greenfield** — no existing code to reconcile.

## Open Questions

1. **Input primacy** — given "paste any Google Maps URL" is narrower than hoped, is the primary MVP entry path (a) `/maps/dir/` URL parsing, (b) My Maps KML link/upload, or (c) **import existing GPX and enrich** (per Finding 4's gap analysis)? All three are buildable; they imply different UX weighting.
2. **Routing engine for MVP** — BRouter (best bikepacking profiles, rougher API), OpenRouteService (easy REST, 2k/day, generic bike profile), or pluggable-default-ORS? Pick one to start.
3. **Multi-day segmentation in MVP?** Coros's 2000 km ceiling + bikepacking reality means day-splitting matters — v1 or v2?
4. **Claude prompt shape** — ask `claude -p` for strict JSON (`claude -p "...respond with JSON only: [...]"`) vs. free-form Markdown parsed loosely. JSON is more reliable but less tolerant of refusal/wrap-text. Test both in a spike.
5. **Desktop packaging v1.5** — after the SvelteKit dev-server works, do we wrap with Tauri for a friendlier `bikepacker.app` install, or leave it `npm run dev` forever until the v2 webapp?
6. **Community route library path** — v2 is mentioned but skipped here. When we get there, is it (a) same code + cloud adapter + DB, or (b) a distinct webapp that imports GPX files the local app produces? Shapes the data-model decisions we make in v1.

## Next Steps

Hand off to `/plan-tasks` with this research artifact. Prioritize answering Open Questions 1–3 at the start of planning, since they shape the MVP's shortest path to a working GPX download.

## Sources

- Google Maps: [URL formats](https://developers.google.com/maps/documentation/urls/get-started) · [My Maps KML](https://support.google.com/maps/thread/108726446/) · [Places API](https://developers.google.com/maps/documentation/places/web-service/overview) · [Maps Platform ToS](https://cloud.google.com/maps/terms)
- Routing: [GraphHopper](https://docs.graphhopper.com/openapi) · [BRouter](https://brouter.de/brouter/) · [OpenRouteService](https://openrouteservice.org/) · [Valhalla](https://valhalla.github.io/valhalla/) · [OSRM](https://github.com/Project-OSRM/osrm-backend) · [OSM Routers wiki](https://wiki.openstreetmap.org/wiki/Routing/online_routers)
- GPX/Coros: [GPX 1.1 schema](https://www.topografix.com/GPX/1/1/) · [Coros Dura routes](https://support.coros.com/hc/en-us/articles/26895703330196) · [gpx-builder](https://www.npmjs.com/package/gpx-builder)
- Competitive: [RWGPS POI](https://support.ridewithgps.com/hc/en-us/articles/36795897776411-Waypoints) · [Komoot Multi-Day](https://www.komoot.com/premium/multiday-planner) · [bikepacking.com](https://bikepacking.com/plan/using-routes/) · [BikepackPro](https://getbikepackpro.com/)
- Stack: [SvelteKit](https://svelte.dev/docs/kit) · [adapter-node](https://svelte.dev/docs/kit/adapter-node) · [MapLibre](https://maplibre.org/) · [Claude Code CLI](https://docs.claude.com/en/docs/claude-code/cli-reference) · [Neon+Drizzle (v2)](https://orm.drizzle.team/docs/get-started/neon-new) · [better-auth (v2)](https://www.better-auth.com/)
