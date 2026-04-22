import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { snapToTrack } from '$lib/core/geom/snap-to-track';
import type { TrackPoint } from '$lib/core/gpx/types';

// ---------------------------------------------------------------------------
// Haversine distance helper (mirrors what snapToTrack must use internally)
// ---------------------------------------------------------------------------
const EARTH_RADIUS_KM = 6371;

function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const aVal =
    sinDLat * sinDLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(aVal), Math.sqrt(1 - aVal));
  return EARTH_RADIUS_KM * c;
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const arbTrackPoint: fc.Arbitrary<TrackPoint> = fc.record({
  lat: fc.float({ noNaN: true, noDefaultInfinity: true, min: -85, max: 85 }),
  lng: fc.float({ noNaN: true, noDefaultInfinity: true, min: -180, max: 180 }),
});

const arbTarget = fc.record({
  lat: fc.float({ noNaN: true, noDefaultInfinity: true, min: -85, max: 85 }),
  lng: fc.float({ noNaN: true, noDefaultInfinity: true, min: -180, max: 180 }),
});

// ---------------------------------------------------------------------------
// Property test: returned point is nearest (or tied-nearest) to target
// ---------------------------------------------------------------------------
describe('snapToTrack – property: result is nearest track point', () => {
  it('for any non-empty track and any target, result distance ≤ distance to every other point (100 runs)', () => {
    fc.assert(
      fc.property(
        fc.array(arbTrackPoint, { minLength: 1, maxLength: 50 }),
        arbTarget,
        (track: TrackPoint[], target: { lat: number; lng: number }) => {
          const result = snapToTrack(target, track);
          const resultDist = haversine(target, result);

          for (const pt of track) {
            const ptDist = haversine(target, pt);
            expect(resultDist).toBeLessThanOrEqual(ptDist + 1e-9); // tolerance for floating-point ties
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ---------------------------------------------------------------------------
// Degenerate: single-point track
// ---------------------------------------------------------------------------
describe('snapToTrack – single-point degenerate', () => {
  it('returns the only track point when track has one element', () => {
    const only: TrackPoint = { lat: 5, lng: 5 };
    const result = snapToTrack({ lat: 0, lng: 0 }, [only]);
    expect(result.lat).toBe(5);
    expect(result.lng).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// Identity: target equals one of the track points
// ---------------------------------------------------------------------------
describe('snapToTrack – identity', () => {
  it('returns the exact track point when target matches it', () => {
    const matching: TrackPoint = { lat: 47.606, lng: -122.332 };
    const track: TrackPoint[] = [
      { lat: 10, lng: 20 },
      matching,
      { lat: -30, lng: 60 },
    ];
    const result = snapToTrack({ lat: 47.606, lng: -122.332 }, track);
    expect(result.lat).toBe(matching.lat);
    expect(result.lng).toBe(matching.lng);
  });
});
