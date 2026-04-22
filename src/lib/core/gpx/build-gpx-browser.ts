/**
 * Browser-compatible GPX builder — no Node.js dependencies.
 * Produces valid GPX 1.1 XML from a Route.
 */
import type { Route } from './types';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildGpxBrowser(route: Route): string {
  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    '<gpx version="1.1" creator="bikepacker-curator" xmlns="http://www.topografix.com/GPX/1/1">'
  );

  // Waypoints
  for (const wp of route.waypoints) {
    lines.push(`  <wpt lat="${wp.lat}" lon="${wp.lng}">`);
    lines.push(`    <name>${esc(wp.name)}</name>`);
    if (wp.sym) lines.push(`    <sym>${esc(wp.sym)}</sym>`);
    if (wp.desc) lines.push(`    <desc>${esc(wp.desc)}</desc>`);
    lines.push('  </wpt>');
  }

  // Track
  if (route.track.length > 0) {
    lines.push('  <trk>');
    lines.push('    <trkseg>');
    for (const pt of route.track) {
      if (pt.ele !== undefined) {
        lines.push(`      <trkpt lat="${pt.lat}" lon="${pt.lng}"><ele>${pt.ele}</ele></trkpt>`);
      } else {
        lines.push(`      <trkpt lat="${pt.lat}" lon="${pt.lng}"/>`);
      }
    }
    lines.push('    </trkseg>');
    lines.push('  </trk>');
  }

  lines.push('</gpx>');
  return lines.join('\n');
}
