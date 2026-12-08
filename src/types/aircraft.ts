export type AircraftClass = 'c2' | 'tanker' | 'other';

/**
 * Live military ADS-B track from /data/planes.json.
 */
export interface Aircraft {
  id: string;
  callsign: string | null;
  type: string;
  typeName: string;
  class: AircraftClass;
  lat: number;
  lon: number;
  altFt: number | null;
  onGround: boolean;
  speedKt: number | null;
  heading: number | null;
  reg: string | null;
}

export const AIRCRAFT_CLASS_ORDER: readonly AircraftClass[] = ['c2', 'tanker', 'other'];

export const AIRCRAFT_CLASS_COLORS: Record<AircraftClass, string> = {
  c2: '#a855f7',
  tanker: '#f59e0b',
  other: '#cbd5e1',
};

export const AIRCRAFT_CLASS_DIM_COLORS: Record<AircraftClass, string> = {
  c2: 'rgba(168, 85, 247, 0.38)',
  tanker: 'rgba(245, 158, 11, 0.38)',
  other: 'rgba(203, 213, 225, 0.32)',
};

export const AIRCRAFT_CLASS_LABELS: Record<AircraftClass, string> = {
  c2: 'Battlefield control / ISR',
  tanker: 'Tanker',
  other: 'Military',
};

const BASE_POINT_RADIUS_DEG = 0.25;
const C2_RADIUS_MULTIPLIER = 1.6;
const SURFACE_POINT_ALTITUDE = 0.004;
const AIRBORNE_MIN_ALTITUDE = 0.006;
const AIRBORNE_ALT_SCALE_FT = 60_000;
const AIRBORNE_MAX_EXTRA_ALT = 0.036;

export function getAircraftPointColor(aircraft: Aircraft): string {
  if (aircraft.onGround) {
    return AIRCRAFT_CLASS_DIM_COLORS[aircraft.class] ?? AIRCRAFT_CLASS_DIM_COLORS.other;
  }
  return AIRCRAFT_CLASS_COLORS[aircraft.class] ?? AIRCRAFT_CLASS_COLORS.other;
}

export function getAircraftPointRadius(aircraft: Aircraft): number {
  return aircraft.class === 'c2'
    ? BASE_POINT_RADIUS_DEG * C2_RADIUS_MULTIPLIER
    : BASE_POINT_RADIUS_DEG;
}

export function getAircraftPointAltitude(aircraft: Aircraft): number {
  if (aircraft.onGround || aircraft.altFt === null || aircraft.altFt <= 0) {
    return SURFACE_POINT_ALTITUDE;
  }
  const clampedFt = Math.min(aircraft.altFt, 65_000);
  return AIRBORNE_MIN_ALTITUDE + (clampedFt / AIRBORNE_ALT_SCALE_FT) * AIRBORNE_MAX_EXTRA_ALT;
}
