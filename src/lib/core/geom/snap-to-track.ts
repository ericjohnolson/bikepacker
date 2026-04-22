import type { TrackPoint } from '$lib/core/gpx/types';
import { haversineKm } from '$lib/core/geom/haversine';

/**
 * Returns the track point nearest to `target` by haversine distance.
 * Precondition: `track` must be non-empty. Reads `track[0]` without a guard —
 * snapping to an empty track is undefined. Callers at the feature boundary
 * (e.g. `curateStops`) reject empty tracks before reaching here.
 * On ties, the earliest matching point in the track is returned.
 */
export function snapToTrack(target: { lat: number; lng: number }, track: TrackPoint[]): TrackPoint {
  let nearest = track[0];
  let minDist = haversineKm(target, nearest);
  for (let i = 1; i < track.length; i++) {
    const dist = haversineKm(target, track[i]);
    if (dist < minDist) {
      minDist = dist;
      nearest = track[i];
    }
  }
  return nearest;
}
