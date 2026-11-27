/** Outline (convex hull) of a set of [lat, lon] points: the area that contains the places of an incident. */
export function hull(points: [number, number][]): [number, number][] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [], upper: [number, number][] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export interface GeoPoint { name: string; lat: number; lon: number }

/** Parses the stored list of points (JSON text or array); empty list when none. */
export function parsePoints(v: unknown): GeoPoint[] {
  if (Array.isArray(v)) return v as GeoPoint[];
  if (typeof v === 'string' && v) { try { return JSON.parse(v) as GeoPoint[]; } catch { return []; } }
  return [];
}
