export type EventSeverity = 'low' | 'medium' | 'high' | 'critical';

export type EventCategory =
  | 'conflict'
  | 'maritime'
  | 'diplomacy'
  | 'infrastructure'
  | 'disaster'
  | 'economy'
  | 'other';

/**
 * Core event model reserved for Step 2 (live breaking-news map & feed).
 * The globe's Events layer is already wired to render arrays of WorldEvent.
 */
export interface WorldEvent {
  id: string;
  lat: number;
  lon: number;
  title: string;
  category: EventCategory | string;
  severity: EventSeverity;
  timestamp: string;
  source: string;
}

export const SEVERITY_COLORS: Record<EventSeverity, string> = {
  low: '#38bdf8',
  medium: '#f59e0b',
  high: '#f97316',
  critical: '#ef4444',
};
