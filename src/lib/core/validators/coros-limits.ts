import type { Route } from '$lib/core/gpx/types';
import { haversineKm } from '$lib/core/geom/haversine';

const MAX_DISTANCE_KM = 2000;
const MAX_SIZE_BYTES = 100 * 1024 * 1024;
const MAX_WAYPOINTS = 200;

export function computeRouteDistanceKm(route: Route): number {
  let total = 0;
  for (let i = 1; i < route.track.length; i++) {
    total += haversineKm(route.track[i - 1], route.track[i]);
  }
  return total;
}

interface ValidationResult {
  ok: boolean;
  violations: string[];
}

export function validateCorosLimits(
  route: Route,
  serializedBytes: number,
  distanceKm?: number
): ValidationResult {
  const distance = distanceKm !== undefined ? distanceKm : computeRouteDistanceKm(route);
  const violations: string[] = [];

  if (distance > MAX_DISTANCE_KM) violations.push('distance');
  if (route.waypoints.length > MAX_WAYPOINTS) violations.push('waypoints');
  if (serializedBytes > MAX_SIZE_BYTES) violations.push('size');

  return { ok: violations.length === 0, violations };
}
