import { describe, it, expect } from 'vitest';
import { parseGpx } from '$lib/core/gpx/parse-gpx';
import { buildGpx } from '$lib/core/gpx/build-gpx';
import bikepackingSample from '../../fixtures/bikepacking-sample.gpx?raw';
import komootSample from '../../fixtures/komoot-sample.gpx?raw';
import rwgpsSample from '../../fixtures/rwgps-sample.gpx?raw';

// ---------------------------------------------------------------------------
// Fixture: bikepacking-sample.gpx
// ---------------------------------------------------------------------------
describe('parse bikepacking.com sample GPX', () => {
  it('parses without throwing', () => {
    expect(() => parseGpx(bikepackingSample)).not.toThrow();
  });

  it('first track point matches fixture values', () => {
    const route = parseGpx(bikepackingSample);
    expect(route.track[0].lat).toBeCloseTo(47.606200, 5);
    expect(route.track[0].lng).toBeCloseTo(-122.332100, 5);
    expect(route.track[0].ele).toBeCloseTo(56.0, 1);
  });

  it('last track point matches fixture values', () => {
    const route = parseGpx(bikepackingSample);
    const last = route.track[route.track.length - 1];
    expect(last.lat).toBeCloseTo(47.651900, 5);
    expect(last.lng).toBeCloseTo(-122.360800, 5);
    expect(last.ele).toBeCloseTo(274.2, 1);
  });

  it('waypoint count matches fixture (2 waypoints)', () => {
    const route = parseGpx(bikepackingSample);
    expect(route.waypoints).toHaveLength(2);
  });

  it('round-trip preserves first/last track point and waypoint count', () => {
    const route = parseGpx(bikepackingSample);
    const rebuilt = buildGpx(route);
    const reparsed = parseGpx(rebuilt);

    expect(reparsed.track[0].lat).toBeCloseTo(route.track[0].lat, 5);
    expect(reparsed.track[0].lng).toBeCloseTo(route.track[0].lng, 5);
    const origLast = route.track[route.track.length - 1];
    const reparsedLast = reparsed.track[reparsed.track.length - 1];
    expect(reparsedLast.lat).toBeCloseTo(origLast.lat, 5);
    expect(reparsedLast.lng).toBeCloseTo(origLast.lng, 5);
    expect(reparsed.waypoints).toHaveLength(route.waypoints.length);
  });

  it('rebuilt GPX contains no <rte> elements', () => {
    const route = parseGpx(bikepackingSample);
    const rebuilt = buildGpx(route);
    expect(rebuilt).not.toMatch(/<rte[\s>]/);
  });
});

// ---------------------------------------------------------------------------
// Fixture: komoot-sample.gpx (has <extensions> inside <trkpt>)
// ---------------------------------------------------------------------------
describe('parse Komoot sample GPX', () => {
  it('parses without throwing', () => {
    expect(() => parseGpx(komootSample)).not.toThrow();
  });

  it('first track point matches fixture values', () => {
    const route = parseGpx(komootSample);
    expect(route.track[0].lat).toBeCloseTo(48.137200, 5);
    expect(route.track[0].lng).toBeCloseTo(11.575500, 5);
    expect(route.track[0].ele).toBeCloseTo(520.0, 1);
  });

  it('last track point matches fixture values', () => {
    const route = parseGpx(komootSample);
    const last = route.track[route.track.length - 1];
    expect(last.lat).toBeCloseTo(48.178600, 5);
    expect(last.lng).toBeCloseTo(11.617800, 5);
    expect(last.ele).toBeCloseTo(661.0, 1);
  });

  it('waypoint count matches fixture (1 waypoint)', () => {
    const route = parseGpx(komootSample);
    expect(route.waypoints).toHaveLength(1);
  });

  it('round-trip preserves first/last track point and waypoint count', () => {
    const route = parseGpx(komootSample);
    const rebuilt = buildGpx(route);
    const reparsed = parseGpx(rebuilt);

    expect(reparsed.track[0].lat).toBeCloseTo(route.track[0].lat, 5);
    expect(reparsed.track[0].lng).toBeCloseTo(route.track[0].lng, 5);
    const origLast = route.track[route.track.length - 1];
    const reparsedLast = reparsed.track[reparsed.track.length - 1];
    expect(reparsedLast.lat).toBeCloseTo(origLast.lat, 5);
    expect(reparsedLast.lng).toBeCloseTo(origLast.lng, 5);
    expect(reparsed.waypoints).toHaveLength(route.waypoints.length);
  });

  it('rebuilt GPX contains no <rte> elements', () => {
    const route = parseGpx(komootSample);
    const rebuilt = buildGpx(route);
    expect(rebuilt).not.toMatch(/<rte[\s>]/);
  });
});

// ---------------------------------------------------------------------------
// Fixture: rwgps-sample.gpx (has <cmt> on <wpt>)
// ---------------------------------------------------------------------------
describe('parse RWGPS sample GPX', () => {
  it('parses without throwing', () => {
    expect(() => parseGpx(rwgpsSample)).not.toThrow();
  });

  it('first track point matches fixture values', () => {
    const route = parseGpx(rwgpsSample);
    expect(route.track[0].lat).toBeCloseTo(45.523100, 5);
    expect(route.track[0].lng).toBeCloseTo(-122.676300, 5);
    expect(route.track[0].ele).toBeCloseTo(15.0, 1);
  });

  it('last track point matches fixture values', () => {
    const route = parseGpx(rwgpsSample);
    const last = route.track[route.track.length - 1];
    expect(last.lat).toBeCloseTo(45.561800, 5);
    expect(last.lng).toBeCloseTo(-122.705100, 5);
    expect(last.ele).toBeCloseTo(155.6, 1);
  });

  it('waypoint count matches fixture (3 waypoints)', () => {
    const route = parseGpx(rwgpsSample);
    expect(route.waypoints).toHaveLength(3);
  });

  it('round-trip preserves first/last track point and waypoint count', () => {
    const route = parseGpx(rwgpsSample);
    const rebuilt = buildGpx(route);
    const reparsed = parseGpx(rebuilt);

    expect(reparsed.track[0].lat).toBeCloseTo(route.track[0].lat, 5);
    expect(reparsed.track[0].lng).toBeCloseTo(route.track[0].lng, 5);
    const origLast = route.track[route.track.length - 1];
    const reparsedLast = reparsed.track[reparsed.track.length - 1];
    expect(reparsedLast.lat).toBeCloseTo(origLast.lat, 5);
    expect(reparsedLast.lng).toBeCloseTo(origLast.lng, 5);
    expect(reparsed.waypoints).toHaveLength(route.waypoints.length);
  });

  it('rebuilt GPX contains no <rte> elements', () => {
    const route = parseGpx(rwgpsSample);
    const rebuilt = buildGpx(route);
    expect(rebuilt).not.toMatch(/<rte[\s>]/);
  });
});

// ---------------------------------------------------------------------------
// Edge cases
// ---------------------------------------------------------------------------
describe('GPX parse edge cases', () => {
  const noWptGpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <trkseg>
      <trkpt lat="10.0" lon="20.0"><ele>100.0</ele></trkpt>
      <trkpt lat="10.1" lon="20.1"><ele>110.0</ele></trkpt>
    </trkseg>
  </trk>
</gpx>`;

  const noTrkGpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
  <wpt lat="34.052200" lon="-118.243700">
    <name>Los Angeles</name>
    <sym>Campground</sym>
  </wpt>
  <wpt lat="37.774900" lon="-122.419400">
    <name>San Francisco</name>
    <sym>Lodging</sym>
  </wpt>
</gpx>`;

  const twoSegGpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <trkseg>
      <trkpt lat="1.0" lon="2.0"><ele>10.0</ele></trkpt>
      <trkpt lat="1.1" lon="2.1"><ele>20.0</ele></trkpt>
      <trkpt lat="1.2" lon="2.2"><ele>30.0</ele></trkpt>
    </trkseg>
    <trkseg>
      <trkpt lat="1.3" lon="2.3"><ele>40.0</ele></trkpt>
      <trkpt lat="1.4" lon="2.4"><ele>50.0</ele></trkpt>
    </trkseg>
  </trk>
</gpx>`;

  it('GPX with no <wpt> elements yields route.waypoints = []', () => {
    const route = parseGpx(noWptGpx);
    expect(route.waypoints).toEqual([]);
  });

  it('GPX with <wpt> but no <trk> yields route.track = [] and waypoints populated', () => {
    const route = parseGpx(noTrkGpx);
    expect(route.track).toEqual([]);
    expect(route.waypoints).toHaveLength(2);
    expect(route.waypoints[0].name).toBe('Los Angeles');
    expect(route.waypoints[1].name).toBe('San Francisco');
  });

  it('GPX with two <trkseg> inside one <trk> flattens into a single track array', () => {
    const route = parseGpx(twoSegGpx);
    // Both segments combined: 3 + 2 = 5 points
    expect(route.track).toHaveLength(5);
    // Order preserved: first point from seg 1, last point from seg 2
    expect(route.track[0].lat).toBeCloseTo(1.0, 5);
    expect(route.track[0].lng).toBeCloseTo(2.0, 5);
    expect(route.track[4].lat).toBeCloseTo(1.4, 5);
    expect(route.track[4].lng).toBeCloseTo(2.4, 5);
  });
});
