import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { parseGpx } from '$lib/core/gpx/parse-gpx';
import { buildGpx } from '$lib/core/gpx/build-gpx';
import type { Route, TrackPoint, Waypoint } from '$lib/core/gpx/types';

// Round floats to 6 decimal places to match GPX serialization precision
function round6(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}

const SYM_ALLOWLIST = ['Campground', 'Restaurant', 'Drinking Water', 'Lodging'] as const;

const arbTrackPoint: fc.Arbitrary<TrackPoint> = fc.record({
  lat: fc.float({ noNaN: true, noDefaultInfinity: true, min: -85, max: 85 }).map(round6),
  lng: fc.float({ noNaN: true, noDefaultInfinity: true, min: -180, max: 180 }).map(round6),
  ele: fc.option(
    fc.float({ noNaN: true, noDefaultInfinity: true, min: -500, max: 8000 }).map(round6),
    { nil: undefined }
  ),
});

const arbWaypoint: fc.Arbitrary<Waypoint> = fc.record({
  lat: fc.float({ noNaN: true, noDefaultInfinity: true, min: -85, max: 85 }).map(round6),
  lng: fc.float({ noNaN: true, noDefaultInfinity: true, min: -180, max: 180 }).map(round6),
  name: fc
    .array(
      fc.constantFrom(...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('')),
      { minLength: 1, maxLength: 40 },
    )
    .map((chars) => chars.join('')),
  sym: fc.option(fc.constantFrom(...SYM_ALLOWLIST), { nil: undefined }),
});

const arbRoute: fc.Arbitrary<Route> = fc.record({
  track: fc.array(arbTrackPoint, { minLength: 0, maxLength: 50 }),
  waypoints: fc.array(arbWaypoint, { minLength: 0, maxLength: 20 }),
});

describe('GPX round-trip property', () => {
  it('parseGpx(buildGpx(route)) equals the input route for any valid Route (100 iterations)', () => {
    fc.assert(
      fc.property(arbRoute, (route: Route) => {
        const gpxString = buildGpx(route);
        const reparsed = parseGpx(gpxString);

        // Track points: length, lat, lng, ele preserved
        expect(reparsed.track).toHaveLength(route.track.length);
        for (let i = 0; i < route.track.length; i++) {
          expect(reparsed.track[i].lat).toBeCloseTo(route.track[i].lat, 5);
          expect(reparsed.track[i].lng).toBeCloseTo(route.track[i].lng, 5);
          if (route.track[i].ele !== undefined) {
            expect(reparsed.track[i].ele).toBeCloseTo(route.track[i].ele as number, 5);
          } else {
            expect(reparsed.track[i].ele).toBeUndefined();
          }
        }

        // Waypoints: length, lat, lng, name, sym preserved
        expect(reparsed.waypoints).toHaveLength(route.waypoints.length);
        for (let i = 0; i < route.waypoints.length; i++) {
          expect(reparsed.waypoints[i].lat).toBeCloseTo(route.waypoints[i].lat, 5);
          expect(reparsed.waypoints[i].lng).toBeCloseTo(route.waypoints[i].lng, 5);
          expect(reparsed.waypoints[i].name).toBe(route.waypoints[i].name);
          if (route.waypoints[i].sym !== undefined) {
            expect(reparsed.waypoints[i].sym).toBe(route.waypoints[i].sym);
          } else {
            expect(reparsed.waypoints[i].sym).toBeUndefined();
          }
        }
      }),
      { numRuns: 100 }
    );
  });
});
