import type { TrackPoint } from '$lib/core/gpx/types';

export interface Bbox {
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
}

/**
 * Precondition: `track` must be non-empty. Reads `track[0]` without a guard —
 * callers at the feature boundary (e.g. `curateStops`) must reject empty tracks
 * before reaching here.
 */
export function computeBbox(track: TrackPoint[]): Bbox {
  let minLat = track[0].lat;
  let maxLat = track[0].lat;
  let minLng = track[0].lng;
  let maxLng = track[0].lng;
  for (let i = 1; i < track.length; i++) {
    const p = track[i];
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }
  return { minLat, minLng, maxLat, maxLng };
}
