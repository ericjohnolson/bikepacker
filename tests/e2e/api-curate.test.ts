// TEST CONTRACT:
// The route handler at src/routes/api/curate/+server.ts must export:
//   1. A named `POST` function (the SvelteKit handler)
//   2. A named `__setRunnerForTests(runner: ClaudeRunner): void` function
//      that replaces the module-level runner used by the handler.
//      The double-underscore prefix signals "test-only export" — never call
//      this in production code.
//
// This test file imports both, stubs the runner before each test, and calls
// POST directly without spinning up an HTTP server.

import { describe, it, expect, beforeEach } from 'vitest';

// The import below is expected to FAIL until the route module is created.
// That failure is the RED gate contract for this test suite.
import { POST, __setRunnerForTests } from '../../src/routes/api/curate/+server.js';

import type { ClaudeRunner } from '$lib/shell/ports';
import { buildGpx } from '$lib/core/gpx/build-gpx';

// ---------------------------------------------------------------------------
// GPX fixture — reused across all positive test cases
// ---------------------------------------------------------------------------

const VALID_GPX_XML: string = buildGpx({
  track: [
    { lat: 45.0, lng: -120.0 },
    { lat: 45.1, lng: -120.0 },
    { lat: 45.2, lng: -120.0 },
  ],
  waypoints: [],
});

// ---------------------------------------------------------------------------
// Stub runner
// ---------------------------------------------------------------------------

class StubRunner implements ClaudeRunner {
  constructor(private behavior: 'json' | 'refusal' | 'throw') {}

  async run(_prompt: string): Promise<string> {
    if (this.behavior === 'throw') throw new Error('network down');
    if (this.behavior === 'refusal') return "I can't help with that";
    // 'json': return a canned JSON array of POIs with valid categories
    return JSON.stringify([
      { name: 'Camp Spot', lat: 45.05, lng: -120.0, category: 'camp' },
      { name: 'Spring',    lat: 45.15, lng: -120.0, category: 'water' },
    ]);
  }
}

// ---------------------------------------------------------------------------
// Helper: build a POST RequestEvent from a JSON body
// ---------------------------------------------------------------------------

function makeEvent(body: unknown): { request: Request } {
  const request = new Request('http://test/api/curate', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  });
  // Intentional cast: SvelteKit RequestEvent has many fields we don't need
  // for unit tests — only `request` is used by the handler.
  return { request } as any; // eslint-disable-line @typescript-eslint/no-explicit-any
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('POST /api/curate', () => {

  // -------------------------------------------------------------------------
  // 1. Happy path — valid gpxXml, canned JSON response from runner
  // -------------------------------------------------------------------------
  describe('valid gpxXml with successful runner', () => {
    beforeEach(() => {
      __setRunnerForTests(new StubRunner('json'));
    });

    it('responds with HTTP 200', async () => {
      const response = await POST(makeEvent({ gpxXml: VALID_GPX_XML }) as any);
      expect(response.status).toBe(200);
    });

    it('response body has a non-empty waypoints array', async () => {
      const response = await POST(makeEvent({ gpxXml: VALID_GPX_XML }) as any);
      const body = await response.json();
      expect(Array.isArray(body.waypoints)).toBe(true);
      expect(body.waypoints.length).toBeGreaterThan(0);
    });

    it('each waypoint has lat, lng, name, and sym fields', async () => {
      const response = await POST(makeEvent({ gpxXml: VALID_GPX_XML }) as any);
      const body = await response.json();
      for (const wp of body.waypoints) {
        expect(typeof wp.lat).toBe('number');
        expect(typeof wp.lng).toBe('number');
        expect(typeof wp.name).toBe('string');
        expect(typeof wp.sym).toBe('string');
      }
    });

    it('response body has a warnings array', async () => {
      const response = await POST(makeEvent({ gpxXml: VALID_GPX_XML }) as any);
      const body = await response.json();
      expect(Array.isArray(body.warnings)).toBe(true);
    });

    it('accepts optional preferences field without error', async () => {
      const response = await POST(
        makeEvent({ gpxXml: VALID_GPX_XML, preferences: 'avoid highways' }) as any
      );
      expect(response.status).toBe(200);
    });
  });

  // -------------------------------------------------------------------------
  // 2. Missing gpxXml — should be 400
  // -------------------------------------------------------------------------
  describe('missing gpxXml field', () => {
    beforeEach(() => {
      // Runner should never be called for this case, but set a stub anyway
      __setRunnerForTests(new StubRunner('json'));
    });

    it('responds with HTTP 400', async () => {
      const response = await POST(makeEvent({}) as any);
      expect(response.status).toBe(400);
    });

    it('response body has error: "gpxXml required"', async () => {
      const response = await POST(makeEvent({}) as any);
      const body = await response.json();
      expect(body.error).toBe('gpxXml required');
    });
  });

  // -------------------------------------------------------------------------
  // 3. Unparseable gpxXml — should be 400 with gpx-related error message
  // -------------------------------------------------------------------------
  describe('invalid / non-GPX gpxXml string', () => {
    beforeEach(() => {
      __setRunnerForTests(new StubRunner('json'));
    });

    it('responds with HTTP 400', async () => {
      const response = await POST(makeEvent({ gpxXml: 'not gpx' }) as any);
      expect(response.status).toBe(400);
    });

    it('response body error string mentions "gpx" (case-insensitive)', async () => {
      const response = await POST(makeEvent({ gpxXml: 'not gpx' }) as any);
      const body = await response.json();
      expect(typeof body.error).toBe('string');
      expect(body.error.toLowerCase()).toContain('gpx');
    });
  });

  // -------------------------------------------------------------------------
  // 4. Runner throws — should be 502
  // -------------------------------------------------------------------------
  describe('runner throws an error', () => {
    beforeEach(() => {
      __setRunnerForTests(new StubRunner('throw'));
    });

    it('responds with HTTP 502', async () => {
      const response = await POST(makeEvent({ gpxXml: VALID_GPX_XML }) as any);
      expect(response.status).toBe(502);
    });

    it('response body has an error string', async () => {
      const response = await POST(makeEvent({ gpxXml: VALID_GPX_XML }) as any);
      const body = await response.json();
      expect(typeof body.error).toBe('string');
      expect(body.error.length).toBeGreaterThan(0);
    });
  });

  // -------------------------------------------------------------------------
  // 5. Runner returns refusal prose — should be 200 with empty waypoints
  //    and a warning containing "no suggestions"
  // -------------------------------------------------------------------------
  describe('runner returns refusal prose', () => {
    beforeEach(() => {
      __setRunnerForTests(new StubRunner('refusal'));
    });

    it('responds with HTTP 200', async () => {
      const response = await POST(makeEvent({ gpxXml: VALID_GPX_XML }) as any);
      expect(response.status).toBe(200);
    });

    it('response body has an empty waypoints array', async () => {
      const response = await POST(makeEvent({ gpxXml: VALID_GPX_XML }) as any);
      const body = await response.json();
      expect(Array.isArray(body.waypoints)).toBe(true);
      expect(body.waypoints).toHaveLength(0);
    });

    it('response body warnings contains an entry mentioning "no suggestions"', async () => {
      const response = await POST(makeEvent({ gpxXml: VALID_GPX_XML }) as any);
      const body = await response.json();
      expect(Array.isArray(body.warnings)).toBe(true);
      const hasNoSuggestionsWarning = body.warnings.some(
        (w: string) => typeof w === 'string' && w.toLowerCase().includes('no suggestions')
      );
      expect(hasNoSuggestionsWarning).toBe(true);
    });
  });

});
