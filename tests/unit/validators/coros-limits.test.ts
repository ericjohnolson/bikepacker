import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { validateCorosLimits, computeRouteDistanceKm } from '$lib/core/validators/coros-limits';
import type { Route, TrackPoint, Waypoint } from '$lib/core/gpx/types';

// ---------------------------------------------------------------------------
// Constants (mirror the limits under test so tests are self-documenting)
// ---------------------------------------------------------------------------
const MAX_DISTANCE_KM = 2000;
const MAX_WAYPOINTS = 200;
const MAX_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a minimal Route fixture with the given track, waypoints, and size. */
function makeRoute(
  track: TrackPoint[],
  waypoints: Waypoint[],
  serializedBytes: number
): Route & { _serializedBytes: number } {
  // We attach _serializedBytes as a side-band value that the validator must
  // accept as a parameter.  See the import contract below.
  return { track, waypoints, _serializedBytes: serializedBytes } as Route & {
    _serializedBytes: number;
  };
}

/** Simple waypoint factory. */
function wpt(lat: number, lng: number, name = 'WP'): Waypoint {
  return { lat, lng, name };
}

/**
 * Two track points ~111 km apart (1 degree of latitude ≈ 111.195 km).
 * Haversine between (0°,0°) and (1°,0°) is 111.195 km.
 */
const POINT_A: TrackPoint = { lat: 0, lng: 0 };
const POINT_B: TrackPoint = { lat: 1, lng: 0 };
const EXPECTED_DISTANCE_A_TO_B_KM = 111.195; // haversine, ±0.1%

// ---------------------------------------------------------------------------
// Positive (all within limits)
// ---------------------------------------------------------------------------
describe('validateCorosLimits – within limits', () => {
  it('returns {ok: true, violations: []} when all values are well within limits', () => {
    // 2 track points → tiny distance; 0 waypoints; tiny file
    const route = makeRoute([POINT_A, POINT_B], [], 1024);
    const result = validateCorosLimits(route, 1024);
    expect(result.ok).toBe(true);
    expect(result.violations).toEqual([]);
  });

  it('returns {ok: true} for an empty route (zero track points, zero waypoints, zero bytes)', () => {
    const route = makeRoute([], [], 0);
    const result = validateCorosLimits(route, 0);
    expect(result.ok).toBe(true);
    expect(result.violations).toEqual([]);
  });

  it('returns {ok: true} with exactly 200 waypoints', () => {
    const wps: Waypoint[] = Array.from({ length: 200 }, (_, i) => wpt(i * 0.01, 0));
    const route = makeRoute([POINT_A], wps, 1024);
    const result = validateCorosLimits(route, 1024);
    expect(result.ok).toBe(true);
    expect(result.violations).toEqual([]);
  });

  it('returns {ok: true} for serialized size of exactly 100 MB', () => {
    const route = makeRoute([POINT_A], [], MAX_SIZE_BYTES);
    const result = validateCorosLimits(route, MAX_SIZE_BYTES);
    expect(result.ok).toBe(true);
    expect(result.violations).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Boundary: distance
// ---------------------------------------------------------------------------
describe('validateCorosLimits – distance boundary', () => {
  /**
   * To hit exactly 2000.0 km we place two points far enough apart.
   * 2000 km ≈ 17.993° of latitude; we use a route whose total distance we
   * control by setting serializedBytes separately and providing explicit
   * track points whose computed haversine equals the boundary.
   *
   * Because the validator is the one computing haversine, we rely on the
   * two-point fixture and tolerate ±0.1 % in the distance test below.
   * For boundary tests we instead pass a pre-computed distance value via
   * a second call signature validateCorosLimits(route, bytes, distanceKm).
   */

  it('allows exactly 2000.0 km', () => {
    const route = makeRoute([POINT_A, POINT_B], [], 1024);
    const result = validateCorosLimits(route, 1024, 2000.0);
    expect(result.ok).toBe(true);
    expect(result.violations).not.toContain('distance');
  });

  it('rejects 2000.000001 km (one micro-km over limit)', () => {
    const route = makeRoute([POINT_A, POINT_B], [], 1024);
    const result = validateCorosLimits(route, 1024, 2000.000001);
    expect(result.ok).toBe(false);
    expect(result.violations).toContain('distance');
  });
});

// ---------------------------------------------------------------------------
// Boundary: waypoints
// ---------------------------------------------------------------------------
describe('validateCorosLimits – waypoints boundary', () => {
  it('allows exactly 200 waypoints', () => {
    const wps: Waypoint[] = Array.from({ length: 200 }, (_, i) => wpt(i * 0.01, 0));
    const route = makeRoute([POINT_A], wps, 1024);
    const result = validateCorosLimits(route, 1024);
    expect(result.ok).toBe(true);
    expect(result.violations).not.toContain('waypoints');
  });

  it('rejects 201 waypoints', () => {
    const wps: Waypoint[] = Array.from({ length: 201 }, (_, i) => wpt(i * 0.01, 0));
    const route = makeRoute([POINT_A], wps, 1024);
    const result = validateCorosLimits(route, 1024);
    expect(result.ok).toBe(false);
    expect(result.violations).toContain('waypoints');
  });
});

// ---------------------------------------------------------------------------
// Boundary: size
// ---------------------------------------------------------------------------
describe('validateCorosLimits – serialized size boundary', () => {
  it('allows exactly 100 MB (100 * 1024 * 1024 bytes)', () => {
    const route = makeRoute([POINT_A], [], MAX_SIZE_BYTES);
    const result = validateCorosLimits(route, MAX_SIZE_BYTES);
    expect(result.ok).toBe(true);
    expect(result.violations).not.toContain('size');
  });

  it('rejects 100 MB + 1 byte', () => {
    const route = makeRoute([POINT_A], [], MAX_SIZE_BYTES + 1);
    const result = validateCorosLimits(route, MAX_SIZE_BYTES + 1);
    expect(result.ok).toBe(false);
    expect(result.violations).toContain('size');
  });
});

// ---------------------------------------------------------------------------
// Negative: individual violations
// ---------------------------------------------------------------------------
describe('validateCorosLimits – single limit breached', () => {
  it('reports only "distance" when only distance is exceeded', () => {
    const route = makeRoute([POINT_A, POINT_B], [], 1024);
    const result = validateCorosLimits(route, 1024, 2001);
    expect(result.ok).toBe(false);
    expect(result.violations).toContain('distance');
    expect(result.violations).not.toContain('waypoints');
    expect(result.violations).not.toContain('size');
  });

  it('reports only "waypoints" when only waypoints limit is exceeded', () => {
    const wps: Waypoint[] = Array.from({ length: 201 }, (_, i) => wpt(i * 0.01, 0));
    const route = makeRoute([POINT_A], wps, 1024);
    const result = validateCorosLimits(route, 1024);
    expect(result.ok).toBe(false);
    expect(result.violations).toContain('waypoints');
    expect(result.violations).not.toContain('distance');
    expect(result.violations).not.toContain('size');
  });

  it('reports only "size" when only size limit is exceeded', () => {
    const route = makeRoute([POINT_A], [], MAX_SIZE_BYTES + 1);
    const result = validateCorosLimits(route, MAX_SIZE_BYTES + 1);
    expect(result.ok).toBe(false);
    expect(result.violations).toContain('size');
    expect(result.violations).not.toContain('distance');
    expect(result.violations).not.toContain('waypoints');
  });
});

// ---------------------------------------------------------------------------
// Negative: multiple violations simultaneously
// ---------------------------------------------------------------------------
describe('validateCorosLimits – multiple limits breached', () => {
  it('reports distance + waypoints + size when all three are exceeded', () => {
    const wps: Waypoint[] = Array.from({ length: 201 }, (_, i) => wpt(i * 0.01, 0));
    const route = makeRoute([POINT_A, POINT_B], wps, MAX_SIZE_BYTES + 1);
    const result = validateCorosLimits(route, MAX_SIZE_BYTES + 1, 2001);
    expect(result.ok).toBe(false);
    expect(result.violations).toContain('distance');
    expect(result.violations).toContain('waypoints');
    expect(result.violations).toContain('size');
  });

  it('reports distance + waypoints (size within limit)', () => {
    const wps: Waypoint[] = Array.from({ length: 201 }, (_, i) => wpt(i * 0.01, 0));
    const route = makeRoute([POINT_A, POINT_B], wps, 1024);
    const result = validateCorosLimits(route, 1024, 2001);
    expect(result.ok).toBe(false);
    expect(result.violations).toContain('distance');
    expect(result.violations).toContain('waypoints');
    expect(result.violations).not.toContain('size');
  });
});

// ---------------------------------------------------------------------------
// Distance correctness: haversine on known 2-point fixture
// ---------------------------------------------------------------------------
describe('validateCorosLimits – haversine distance correctness', () => {
  it('computes haversine between (0°,0°) and (1°,0°) within 0.1% of 111.195 km', () => {
    const route: Route = { track: [POINT_A, POINT_B], waypoints: [] };
    const distKm: number = computeRouteDistanceKm(route);
    const tolerance = EXPECTED_DISTANCE_A_TO_B_KM * 0.001; // 0.1%
    expect(distKm).toBeGreaterThanOrEqual(EXPECTED_DISTANCE_A_TO_B_KM - tolerance);
    expect(distKm).toBeLessThanOrEqual(EXPECTED_DISTANCE_A_TO_B_KM + tolerance);
  });
});

// ---------------------------------------------------------------------------
// Property-based test: violations list contains exactly the breached limits
// ---------------------------------------------------------------------------
describe('validateCorosLimits – property: violations matches breached limits', () => {
  it('property: violations contains exactly the set of limits that are breached', () => {
    fc.assert(
      fc.property(
        // distance: 0 – 4000 km
        fc.float({ min: 0, max: 4000, noNaN: true }),
        // waypoints: 0 – 400
        fc.integer({ min: 0, max: 400 }),
        // size bytes: 0 – 200 MB
        fc.integer({ min: 0, max: 200 * 1024 * 1024 }),
        (distKm, numWaypoints, sizeBytes) => {
          const wps: Waypoint[] = Array.from({ length: numWaypoints }, (_, i) =>
            wpt(i * 0.001, 0)
          );
          const route = makeRoute([POINT_A], wps, sizeBytes);
          const result = validateCorosLimits(route, sizeBytes, distKm);

          const shouldHaveDistance = distKm > MAX_DISTANCE_KM;
          const shouldHaveWaypoints = numWaypoints > MAX_WAYPOINTS;
          const shouldHaveSize = sizeBytes > MAX_SIZE_BYTES;
          const expectedViolations = [
            ...(shouldHaveDistance ? ['distance'] : []),
            ...(shouldHaveWaypoints ? ['waypoints'] : []),
            ...(shouldHaveSize ? ['size'] : []),
          ];

          const hasDistance = result.violations.includes('distance');
          const hasWaypoints = result.violations.includes('waypoints');
          const hasSize = result.violations.includes('size');

          // ok must be consistent with violations presence
          if (result.violations.length > 0) {
            expect(result.ok).toBe(false);
          } else {
            expect(result.ok).toBe(true);
          }

          // violations must contain exactly the expected entries
          expect(hasDistance).toBe(shouldHaveDistance);
          expect(hasWaypoints).toBe(shouldHaveWaypoints);
          expect(hasSize).toBe(shouldHaveSize);

          // No unexpected entries beyond the three known limit names
          const unknownViolations = result.violations.filter(
            (v: string) => !['distance', 'waypoints', 'size'].includes(v)
          );
          expect(unknownViolations).toHaveLength(0);

          // violations length equals number of breached limits
          expect(result.violations).toHaveLength(expectedViolations.length);
        }
      )
    );
  });
});
