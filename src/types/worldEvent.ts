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
 * Core event model for live RSS and Telegram breaking-news streams.
 * The globe's Events layer renders arrays of WorldEvent.
 */
export interface WorldEvent {
  id: string;
  lat: number;
  lon: number;
  title: string;
  text?: string;
  category: EventCategory | string;
  severity: EventSeverity;
  timestamp: string;
  source: string;
  link?: string;
  placeName?: string;
  precision?: string;
}

export const SEVERITY_COLORS: Record<EventSeverity, string> = {
  low: '#38bdf8',
  medium: '#f59e0b',
  high: '#f97316',
  critical: '#ef4444',
};
