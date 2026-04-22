import type { Route, Waypoint } from '$lib/core/gpx/types';
import type { ClaudeRunner } from '$lib/shell/ports';
import { parseClaudeResponse } from '$lib/core/claude/parse-response';
import { snapToTrack } from '$lib/core/geom/snap-to-track';
import { computeBbox } from '$lib/core/geom/bbox';
import { categoryToSym } from '$lib/core/poi/symbols';

function sanitizePreferences(prefs: string): string {
  return prefs.replace(/[\x00-\x1f]/g, '').slice(0, 2000);
}

function buildPrompt(route: Route, preferences?: string): string {
  const { minLat, minLng, maxLat, maxLng } = computeBbox(route.track);
  const step = Math.max(1, Math.floor(route.track.length / 10));
  const sampled: string[] = [];
  for (let i = 0; i < route.track.length; i += step) {
    const p = route.track[i];
    sampled.push(`${p.lat},${p.lng}`);
  }

  let prompt =
    `Find bikepacking stops within bbox minLat=${minLat} minLng=${minLng} maxLat=${maxLat} maxLng=${maxLng}.\n` +
    `Track sample: ${sampled.join(' ')}\n` +
    `Return a JSON array of objects with fields: name, lat, lng, category (camp|water|food|lodging).`;

  if (preferences !== undefined) {
    prompt += `\nPreferences: ${sanitizePreferences(preferences)}`;
  }

  return prompt;
}

export async function curateStops(
  route: Route,
  runner: ClaudeRunner,
  preferences?: string
): Promise<{ ok: true; waypoints: Waypoint[] } | { ok: false; reason: string }> {
  if (route.track.length === 0) {
    return { ok: false, reason: 'empty track' };
  }

  const prompt = buildPrompt(route, preferences);

  let raw: string;
  try {
    raw = await runner.run(prompt);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error('Claude runner failed: ' + msg);
  }

  const parsed = parseClaudeResponse(raw);
  if (!parsed.ok) {
    return { ok: false, reason: parsed.reason };
  }

  const waypoints: Waypoint[] = parsed.pois.map((poi) => {
    const snapped = snapToTrack(poi, route.track);
    return {
      lat: snapped.lat,
      lng: snapped.lng,
      name: poi.name,
      sym: categoryToSym(poi.category),
    };
  });

  return { ok: true, waypoints };
}
