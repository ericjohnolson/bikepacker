import { describe, it, expect } from 'vitest';

// The Poi type will be defined and re-exported from parse-response.ts once
// implementation exists. Until then, we describe expectations structurally.
// If the implementation team decides to put it in a separate types file,
// they should update this import accordingly:
//   import type { Poi } from '$lib/core/claude/types';
import { parseClaudeResponse } from '$lib/core/claude/parse-response';
import type { Poi } from '$lib/core/claude/parse-response';

// ---------------------------------------------------------------------------
// Minimal valid POI fixture
// ---------------------------------------------------------------------------
const VALID_POI: Poi = {
  name: 'Campsite Alpha',
  lat: 47.606,
  lng: -122.332,
  category: 'camp',
};

const VALID_POI_JSON = JSON.stringify([VALID_POI]);

// ---------------------------------------------------------------------------
// Accept (positive cases)
// ---------------------------------------------------------------------------
describe('parseClaudeResponse – accept', () => {
  it('parses a bare JSON array with a single valid POI', () => {
    const result = parseClaudeResponse(VALID_POI_JSON);
    expect(result.ok).toBe(true);
    if (!result.ok) return; // narrow type
    expect(result.pois).toHaveLength(1);
    expect(result.pois[0].name).toBe('Campsite Alpha');
    expect(result.pois[0].lat).toBe(47.606);
    expect(result.pois[0].lng).toBe(-122.332);
    expect(result.pois[0].category).toBe('camp');
  });

  it('parses a bare JSON array with multiple valid POIs', () => {
    const pois: Poi[] = [
      { name: 'Camp A', lat: 1.0, lng: 2.0, category: 'camp' },
      { name: 'Water B', lat: 3.0, lng: 4.0, category: 'water' },
    ];
    const result = parseClaudeResponse(JSON.stringify(pois));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pois).toHaveLength(2);
  });

  it('parses JSON inside a ```json fenced code block', () => {
    const text = '```json\n' + VALID_POI_JSON + '\n```';
    const result = parseClaudeResponse(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pois).toHaveLength(1);
    expect(result.pois[0].name).toBe('Campsite Alpha');
  });

  it('parses JSON inside a plain ``` fenced code block (no language tag)', () => {
    const text = '```\n' + VALID_POI_JSON + '\n```';
    const result = parseClaudeResponse(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pois).toHaveLength(1);
    expect(result.pois[0].name).toBe('Campsite Alpha');
  });

  it('parses JSON with leading prose before the array', () => {
    const text = 'Here are some great campsites along your route:\n' + VALID_POI_JSON;
    const result = parseClaudeResponse(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pois).toHaveLength(1);
  });

  it('parses JSON with trailing prose after the array', () => {
    const text = VALID_POI_JSON + '\n\nEnjoy your trip!';
    const result = parseClaudeResponse(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pois).toHaveLength(1);
  });

  it('parses JSON with both leading and trailing prose', () => {
    const text =
      'Sure, here are the POIs:\n' + VALID_POI_JSON + '\n\nLet me know if you need more!';
    const result = parseClaudeResponse(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pois).toHaveLength(1);
  });

  it('extracts the FIRST fenced block when commentary appears between multiple fences', () => {
    const firstBlock: Poi[] = [{ name: 'First', lat: 10.0, lng: 20.0, category: 'camp' }];
    const secondBlock: Poi[] = [{ name: 'Second', lat: 30.0, lng: 40.0, category: 'water' }];
    const text =
      'Here is the first block:\n' +
      '```json\n' +
      JSON.stringify(firstBlock) +
      '\n```\n' +
      'And here is additional commentary followed by a second block:\n' +
      '```json\n' +
      JSON.stringify(secondBlock) +
      '\n```';
    const result = parseClaudeResponse(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Must use the FIRST fenced block
    expect(result.pois[0].name).toBe('First');
  });
});

// ---------------------------------------------------------------------------
// Reject (negative cases)
// ---------------------------------------------------------------------------
describe('parseClaudeResponse – reject', () => {
  it('returns {ok: false, reason: "no JSON found"} for refusal prose', () => {
    const result = parseClaudeResponse("I can't help with that.");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('no JSON found');
  });

  it('returns {ok: false, reason: "no JSON found"} for empty string', () => {
    const result = parseClaudeResponse('');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('no JSON found');
  });

  it('returns {ok: false, reason: "no JSON found"} for plain prose with no brackets', () => {
    const result = parseClaudeResponse('There are many great campsites on this route.');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('no JSON found');
  });

  it('returns {ok: false, reason: "invalid JSON"} for malformed JSON', () => {
    const result = parseClaudeResponse('[{name: "Bad JSON", lat: 1, lng: 2, category: "camp"}]');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('invalid JSON');
  });

  it('returns {ok: false, reason: "invalid JSON"} for truncated JSON', () => {
    const result = parseClaudeResponse('[{"name": "Truncated"');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('invalid JSON');
  });

  it('returns {ok: false} with reason mentioning "expected array" when JSON is an object', () => {
    const result = parseClaudeResponse(JSON.stringify({ name: 'A', lat: 1, lng: 2, category: 'camp' }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toContain('expected array');
  });

  it('returns {ok: false} with reason mentioning "expected array" when JSON is a string', () => {
    const result = parseClaudeResponse(JSON.stringify('just a string'));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toContain('expected array');
  });

  it('returns {ok: false} with reason identifying missing "name" field', () => {
    const bad = [{ lat: 1.0, lng: 2.0, category: 'camp' }];
    const result = parseClaudeResponse(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toContain('name');
  });

  it('returns {ok: false} with reason identifying missing "lat" field', () => {
    const bad = [{ name: 'No Lat', lng: 2.0, category: 'camp' }];
    const result = parseClaudeResponse(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toContain('lat');
  });

  it('returns {ok: false} with reason identifying missing "lng" field', () => {
    const bad = [{ name: 'No Lng', lat: 1.0, category: 'camp' }];
    const result = parseClaudeResponse(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toContain('lng');
  });

  it('returns {ok: false} with reason identifying missing "category" field', () => {
    const bad = [{ name: 'No Category', lat: 1.0, lng: 2.0 }];
    const result = parseClaudeResponse(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toContain('category');
  });
});

// ---------------------------------------------------------------------------
// Robustness
// ---------------------------------------------------------------------------
describe('parseClaudeResponse – robustness', () => {
  it('parses Windows line endings (\\r\\n) identically to \\n', () => {
    const unixText = '```json\n' + VALID_POI_JSON + '\n```';
    const windowsText = unixText.replace(/\n/g, '\r\n');

    const unixResult = parseClaudeResponse(unixText);
    const windowsResult = parseClaudeResponse(windowsText);

    expect(windowsResult.ok).toBe(unixResult.ok);
    if (unixResult.ok && windowsResult.ok) {
      expect(windowsResult.pois).toHaveLength(unixResult.pois.length);
      expect(windowsResult.pois[0].name).toBe(unixResult.pois[0].name);
    }
  });

  it('parses bare JSON with Windows line endings inside the array', () => {
    const multiLinePoi = '[\r\n  {\r\n    "name": "WinCamp",\r\n    "lat": 1.0,\r\n    "lng": 2.0,\r\n    "category": "camp"\r\n  }\r\n]';
    const result = parseClaudeResponse(multiLinePoi);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pois[0].name).toBe('WinCamp');
  });

  it('never throws on arbitrary string input', () => {
    const inputs = [
      '',
      'hello',
      '{}',
      '[]',
      '[null]',
      '[1, 2, 3]',
      '```\nnot json\n```',
      '```json\n{}\n```',
      '\x00\x01\x02',
      '[[[[',
      '{"key": undefined}',
      'undefined',
      'null',
      '\r\n\r\n',
    ];
    for (const input of inputs) {
      expect(() => parseClaudeResponse(input)).not.toThrow();
    }
  });

  it('never throws on a very long string', () => {
    const longInput = 'a'.repeat(100_000);
    expect(() => parseClaudeResponse(longInput)).not.toThrow();
  });
});
