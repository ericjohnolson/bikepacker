<script lang="ts">
  import { parseGpx } from '$lib/core/gpx/parse-gpx';
  import { buildGpxBrowser } from '$lib/core/gpx/build-gpx-browser';
  import { validateCorosLimits } from '$lib/core/validators/coros-limits';
  import type { Waypoint, Route } from '$lib/core/gpx/types';
  import { MapLibre, GeoJSONSource, LineLayer, Marker } from 'svelte-maplibre-gl';

  let gpxText = $state<string | null>(null);
  let fileName = $state<string>('');
  let route = $state<Route | null>(null);
  let preferences = $state<string>('');

  let isCurating = $state(false);
  let curatedWaypoints = $state<Array<Waypoint & { accepted: boolean }>>([]);
  let warnings = $state<string[]>([]);
  let errorMsg = $state<string | null>(null);
  let downloadViolations = $state<string[]>([]);

  let cliNotFoundError = $derived(errorMsg?.includes('Claude CLI not found') ?? false);
  let downloadEnabled = $derived(curatedWaypoints.some((w) => w.accepted));

  let mapCenter = $derived<[number, number]>(
    route && route.track.length > 0
      ? [
          route.track.reduce((s, p) => s + p.lng, 0) / route.track.length,
          route.track.reduce((s, p) => s + p.lat, 0) / route.track.length,
        ]
      : [-122.4, 47.6]
  );

  let trackData = $derived(
    route && route.track.length > 0
      ? {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: {
                type: 'LineString' as const,
                coordinates: route.track.map((p) => [p.lng, p.lat]),
              },
              properties: {},
            },
          ],
        }
      : null
  );

  function handleFileChange(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    fileName = file.name;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      gpxText = text;
      errorMsg = null;
      curatedWaypoints = [];
      warnings = [];
      downloadViolations = [];
      try {
        route = parseGpx(text);
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : String(err);
        route = null;
      }
    };
    reader.readAsText(file);
  }

  async function handleCurate() {
    if (!gpxText || !route) return;
    isCurating = true;
    errorMsg = null;
    warnings = [];
    curatedWaypoints = [];
    downloadViolations = [];

    try {
      const res = await fetch('/api/curate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gpxXml: gpxText, preferences }),
      });

      const data = await res.json();

      if (!res.ok) {
        errorMsg = data.error ?? `HTTP ${res.status}`;
      } else {
        curatedWaypoints = (data.waypoints as Waypoint[]).map((w) => ({ ...w, accepted: true }));
        warnings = data.warnings ?? [];
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : String(err);
    } finally {
      isCurating = false;
    }
  }

  function toggleWaypoint(i: number) {
    curatedWaypoints = curatedWaypoints.map((w, idx) =>
      idx === i ? { ...w, accepted: !w.accepted } : w
    );
  }

  function handleDownload() {
    if (!route) return;
    downloadViolations = [];

    const acceptedWaypoints = curatedWaypoints.filter((w) => w.accepted);
    const exportRoute: Route = { track: route.track, waypoints: acceptedWaypoints };

    const xml = buildGpxBrowser(exportRoute);
    const blob = new Blob([xml], { type: 'application/gpx+xml' });
    const validation = validateCorosLimits(exportRoute, blob.size);

    if (!validation.ok) {
      downloadViolations = validation.violations;
      return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.replace(/\.gpx$/i, '') + '-curated.gpx';
    a.click();
    URL.revokeObjectURL(url);
  }
</script>

<div class="flex flex-col h-screen bg-gray-50 font-sans">
  <header class="bg-white shadow-sm border-b border-gray-200 p-4 flex flex-col gap-3">
    <div class="flex items-center gap-4 flex-wrap">
      <h1 class="text-xl font-semibold text-gray-900">Bikepacker GPX Curator</h1>

      <label class="cursor-pointer">
        <span class="bg-blue-600 text-white px-3 py-1.5 rounded text-sm font-medium hover:bg-blue-700 transition-colors">
          Upload GPX
        </span>
        <input type="file" accept=".gpx" class="hidden" onchange={handleFileChange} data-testid="gpx-upload" />
      </label>

      {#if fileName}
        <span class="text-sm text-gray-600 font-medium">{fileName}</span>
      {/if}

      {#if route}
        <span class="text-sm text-gray-500">
          Track points: <span class="font-semibold text-gray-800" data-testid="track-point-count">{route.track.length}</span>
        </span>
        <span class="text-sm text-gray-500">
          Waypoints: <span class="font-semibold text-gray-800" data-testid="waypoint-count">{route.waypoints.length}</span>
        </span>
      {/if}
    </div>

    <div class="flex items-center gap-3 flex-wrap">
      <textarea
        bind:value={preferences}
        placeholder="e.g., vegetarian food, wild camping"
        rows="1"
        class="flex-1 min-w-48 border border-gray-300 rounded px-3 py-1.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
        data-testid="preferences-input"
      ></textarea>

      <button
        onclick={handleCurate}
        disabled={!route || isCurating}
        class="bg-green-600 text-white px-4 py-1.5 rounded text-sm font-medium hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
        data-testid="curate-button"
      >
        {#if isCurating}
          <span class="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
          Curating...
        {:else}
          Curate stops
        {/if}
      </button>

      <button
        onclick={handleDownload}
        disabled={!downloadEnabled}
        class="bg-indigo-600 text-white px-4 py-1.5 rounded text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        data-testid="download-button"
      >
        Download GPX
      </button>
    </div>

    {#if cliNotFoundError}
      <div class="bg-red-100 border border-red-400 text-red-800 px-4 py-2 rounded text-sm font-medium" data-testid="cli-not-found-banner">
        Claude CLI not found in PATH. Please install the claude CLI and ensure it is on your PATH.
      </div>
    {:else if errorMsg}
      <div class="bg-red-100 border border-red-400 text-red-800 px-4 py-2 rounded text-sm" data-testid="error-banner">
        Error: {errorMsg}
      </div>
    {/if}

    {#if warnings.length > 0}
      <div class="bg-yellow-100 border border-yellow-400 text-yellow-800 px-4 py-2 rounded text-sm" data-testid="warnings-banner">
        {#each warnings as w}
          <div>{w}</div>
        {/each}
      </div>
    {/if}

    {#if downloadViolations.length > 0}
      <div class="bg-red-100 border border-red-400 text-red-800 px-4 py-2 rounded text-sm" data-testid="coros-limit-banner">
        Coros export blocked — limit violations: {downloadViolations.join(', ')}
      </div>
    {/if}
  </header>

  <div class="flex flex-1 overflow-hidden">
    <div class="flex-1" data-testid="map-container">
      <MapLibre
        style="https://demotiles.maplibre.org/style.json"
        center={mapCenter}
        zoom={route ? 10 : 4}
        class="w-full h-full"
      >
        {#if trackData}
          <GeoJSONSource id="track" data={trackData}>
            <LineLayer
              id="track-line"
              layout={{ 'line-join': 'round', 'line-cap': 'round' }}
              paint={{ 'line-color': '#2563eb', 'line-width': 3 }}
            />
          </GeoJSONSource>
        {/if}

        {#each curatedWaypoints as wp, i}
          <Marker lnglat={[wp.lng, wp.lat]}>
            <button
              onclick={() => toggleWaypoint(i)}
              class="w-8 h-8 rounded-full border-2 border-white shadow-md text-white text-xs font-bold flex items-center justify-center cursor-pointer transition-colors"
              class:bg-green-600={wp.accepted}
              class:bg-gray-400={!wp.accepted}
              data-testid={`waypoint-marker-${i}`}
              data-accepted={wp.accepted}
              title={wp.name}
            >
              {i + 1}
            </button>
          </Marker>
        {/each}
      </MapLibre>
    </div>

    {#if curatedWaypoints.length > 0}
      <aside class="w-72 bg-white border-l border-gray-200 overflow-y-auto p-3 flex flex-col gap-2">
        <h2 class="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-1">Suggested Stops</h2>
        {#each curatedWaypoints as wp, i}
          <button
            class="flex items-center gap-2 p-2 rounded border cursor-pointer hover:bg-gray-50 transition-colors text-left w-full"
            class:border-green-400={wp.accepted}
            class:border-gray-300={!wp.accepted}
            class:bg-green-50={wp.accepted}
            onclick={() => toggleWaypoint(i)}
            data-testid={`waypoint-item-${i}`}
          >
            <div
              class="w-6 h-6 rounded-full text-white text-xs flex items-center justify-center font-bold shrink-0"
              class:bg-green-600={wp.accepted}
              class:bg-gray-400={!wp.accepted}
            >
              {i + 1}
            </div>
            <div class="flex-1 min-w-0">
              <div class="text-sm font-medium text-gray-800 truncate">{wp.name}</div>
              <div class="text-xs text-gray-500">{wp.sym ?? 'Waypoint'}</div>
            </div>
            <div class="text-xs font-medium shrink-0" class:text-green-700={wp.accepted} class:text-gray-400={!wp.accepted}>
              {wp.accepted ? 'Accept' : 'Reject'}
            </div>
          </button>
        {/each}
      </aside>
    {/if}
  </div>
</div>
