import { XMLParser } from 'fast-xml-parser';
import type { Route, TrackPoint, Waypoint } from './types';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  parseAttributeValue: false,
  isArray: (name) => ['trkpt', 'trkseg', 'trk', 'wpt'].includes(name),
});

export function parseGpx(xml: string): Route {
  const parsed = parser.parse(xml);
  const gpx = parsed.gpx ?? {};

  const track: TrackPoint[] = [];
  const waypoints: Waypoint[] = [];

  // Parse tracks
  const trks: unknown[] = gpx.trk ?? [];
  for (const trk of trks) {
    const t = trk as Record<string, unknown>;
    const trksegs = (t.trkseg as unknown[] | undefined) ?? [];
    for (const seg of trksegs) {
      const s = seg as Record<string, unknown>;
      const trkpts = (s.trkpt as unknown[] | undefined) ?? [];
      for (const pt of trkpts) {
        const p = pt as Record<string, unknown>;
        const lat = parseFloat(String(p['@_lat']));
        const lng = parseFloat(String(p['@_lon']));
        const tp: TrackPoint = { lat, lng };
        if (p.ele !== undefined && p.ele !== null) {
          tp.ele = parseFloat(String(p.ele));
        }
        track.push(tp);
      }
    }
  }

  // Parse waypoints
  const wpts: unknown[] = gpx.wpt ?? [];
  for (const wpt of wpts) {
    const w = wpt as Record<string, unknown>;
    const lat = parseFloat(String(w['@_lat']));
    const lng = parseFloat(String(w['@_lon']));
    const name = String(w.name ?? '');
    const wp: Waypoint = { lat, lng, name };
    if (w.sym !== undefined && w.sym !== null) {
      wp.sym = String(w.sym);
    }
    waypoints.push(wp);
  }

  return { track, waypoints };
}
