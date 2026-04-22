import type { TrackPoint } from '$lib/core/gpx/types';
import { haversineKm } from '$lib/core/geom/haversine';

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
