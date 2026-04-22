import { describe, it, expect } from 'vitest';
import { categoryToSym } from '$lib/core/poi/symbols';

// ---------------------------------------------------------------------------
// Known category → GPX symbol string mappings
// ---------------------------------------------------------------------------
describe('categoryToSym – known mappings', () => {
  it("maps 'camp' to 'Campground'", () => {
    expect(categoryToSym('camp')).toBe('Campground');
  });

  it("maps 'water' to 'Drinking Water'", () => {
    expect(categoryToSym('water')).toBe('Drinking Water');
  });

  it("maps 'food' to 'Restaurant'", () => {
    expect(categoryToSym('food')).toBe('Restaurant');
  });

  it("maps 'lodging' to 'Lodging'", () => {
    expect(categoryToSym('lodging')).toBe('Lodging');
  });
});

// ---------------------------------------------------------------------------
// Unknown / unrecognized categories → safe default
// ---------------------------------------------------------------------------
describe('categoryToSym – unknown category default', () => {
  it("returns 'Waypoint' for an unrecognized string 'asdf'", () => {
    expect(categoryToSym('asdf')).toBe('Waypoint');
  });

  it("returns 'Waypoint' for an empty string ''", () => {
    expect(categoryToSym('')).toBe('Waypoint');
  });

  it("returns 'Waypoint' for a random unrecognized category", () => {
    expect(categoryToSym('unknown-category-xyz')).toBe('Waypoint');
  });

  it("returns 'Waypoint' for a category that is close but not exact (e.g. 'CAMP' uppercase)", () => {
    // Category matching is case-sensitive; 'CAMP' is not 'camp'
    expect(categoryToSym('CAMP')).toBe('Waypoint');
  });

  it("returns 'Waypoint' for a category with surrounding whitespace", () => {
    // Whitespace variants are not the same as the canonical 'camp' key
    expect(categoryToSym(' camp ')).toBe('Waypoint');
  });
});
