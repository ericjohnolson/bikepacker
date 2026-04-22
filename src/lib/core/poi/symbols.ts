const CATEGORY_MAP: Record<string, string> = {
  camp: 'Campground',
  water: 'Drinking Water',
  food: 'Restaurant',
  lodging: 'Lodging',
};

export function categoryToSym(category: string): string {
  return CATEGORY_MAP[category] ?? 'Waypoint';
}
