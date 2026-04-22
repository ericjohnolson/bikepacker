export interface Poi {
  name: string;
  lat: number;
  lng: number;
  // Tolerated as any string — `categoryToSym` maps unknown values to 'Waypoint',
  // so a model that invents a category still round-trips safely.
  category: string;
}

type ParseResult =
  | { ok: true; pois: Poi[] }
  | { ok: false; reason: string };

function extractFencedBlock(text: string): string | null {
  const match = text.match(/```(?:json)?\n([\s\S]*?)\n```/);
  return match ? match[1] : null;
}

function findJsonStart(text: string): number {
  const candidates = ['[', '{', '"'];
  let earliest = -1;
  for (const ch of candidates) {
    const idx = text.indexOf(ch);
    if (idx !== -1 && (earliest === -1 || idx < earliest)) {
      earliest = idx;
    }
  }
  return earliest;
}

function extractBracketBlock(text: string): string | null {
  const start = text.indexOf('[');
  if (start === -1) return null;

  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === '[') depth++;
    else if (text[i] === ']') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  // Unbalanced — return from start to end so JSON.parse can report invalid JSON
  return text.slice(start);
}

function extractJsonCandidate(text: string): string | null {
  const start = findJsonStart(text);
  if (start === -1) return null;

  const ch = text[start];
  if (ch === '[') return extractBracketBlock(text);

  // For '{' or '"', return from start to end of string
  return text.slice(start);
}

function validatePois(arr: unknown[]): ParseResult {
  for (const item of arr) {
    if (typeof item !== 'object' || item === null) {
      return { ok: false, reason: 'missing field: name' };
    }
    const obj = item as Record<string, unknown>;
    if (typeof obj.name !== 'string') {
      return { ok: false, reason: 'missing field: name' };
    }
    if (typeof obj.lat !== 'number') {
      return { ok: false, reason: 'missing field: lat' };
    }
    if (typeof obj.lng !== 'number') {
      return { ok: false, reason: 'missing field: lng' };
    }
    if (typeof obj.category !== 'string') {
      return { ok: false, reason: 'missing field: category' };
    }
  }
  return { ok: true, pois: arr as Poi[] };
}

function tryParse(jsonStr: string): ParseResult | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) {
    return { ok: false, reason: `expected array, got ${typeof parsed}` };
  }
  return validatePois(parsed);
}

export function parseClaudeResponse(raw: string): ParseResult {
  const text = raw.replace(/\r\n/g, '\n');

  const fenced = extractFencedBlock(text);
  if (fenced !== null) {
    const fencedResult = tryParse(fenced);
    if (fencedResult !== null) return fencedResult;
    // Fenced content didn't parse as JSON — fall through to bracket scan on the full text
    // (handles refusal-prose-in-fence followed by a real array).
  }

  const candidate = extractJsonCandidate(text);
  if (candidate === null) {
    return { ok: false, reason: 'no JSON found' };
  }

  return tryParse(candidate) ?? { ok: false, reason: 'invalid JSON' };
}
