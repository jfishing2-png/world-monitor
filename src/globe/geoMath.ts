export type CoordsResolver = (
  lat: number,
  lng: number,
  altitude?: number
) => { x: number; y: number; z: number };

export function formatCoord(value: number, posHemisphere: string, negHemisphere: string): string {
  const hemi = value >= 0 ? posHemisphere : negHemisphere;
  return `${Math.abs(value).toFixed(2)}°${hemi}`;
}

export function formatLatLon(lat: number, lon: number): string {
  return `${formatCoord(lat, 'N', 'S')}  ${formatCoord(lon, 'E', 'W')}`;
}

export function formatPopulation(pop: number): string {
  if (!pop || pop <= 0) return '—';
  if (pop >= 1_000_000_000) return `${(pop / 1_000_000_000).toFixed(2)}B`;
  if (pop >= 1_000_000) return `${(pop / 1_000_000).toFixed(1)}M`;
  if (pop >= 1_000) return `${Math.round(pop / 1_000).toLocaleString()}K`;
  return pop.toLocaleString();
}

export function formatElevation(meters: number): string {
  return `${meters.toLocaleString()} m`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
