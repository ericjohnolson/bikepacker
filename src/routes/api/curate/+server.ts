import type { ClaudeRunner } from '$lib/shell/ports';
import { curateStops } from '$lib/features/curate-stops';
import { parseGpx } from '$lib/core/gpx/parse-gpx';
import { claudeRunner } from '$lib/shell/claude-runner';

let currentRunner: ClaudeRunner = claudeRunner;

export function __setRunnerForTests(r: ClaudeRunner | null): void {
  currentRunner = r ?? claudeRunner;
}

export async function POST({ request }: { request: Request }): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalid JSON body' }, { status: 400 });
  }
  if (typeof body !== 'object' || body === null) {
    return Response.json({ error: 'gpxXml required' }, { status: 400 });
  }
  const { gpxXml, preferences } = body as { gpxXml?: unknown; preferences?: unknown };

  if (typeof gpxXml !== 'string' || gpxXml.length === 0) {
    return Response.json({ error: 'gpxXml required' }, { status: 400 });
  }

  let route;
  try {
    route = parseGpx(gpxXml);
    if (route.track.length === 0) {
      throw new Error('no track points found');
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return Response.json({ error: 'invalid gpx: ' + msg }, { status: 400 });
  }

  let result;
  try {
    result = await curateStops(route, currentRunner, typeof preferences === 'string' ? preferences : undefined);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return Response.json({ error: msg }, { status: 502 });
  }

  if (!result.ok) {
    return Response.json({ waypoints: [], warnings: ['no suggestions: ' + result.reason] }, { status: 200 });
  }

  return Response.json({ waypoints: result.waypoints, warnings: [] }, { status: 200 });
}
