import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadGeoData } from './data/loadGeoData';
import { buildCountryWikipediaIndex } from './data/wikipedia';
import { WorldGlobe } from './globe/WorldGlobe';
import { TopHud } from './components/TopHud';
import { LayerPanel } from './components/LayerPanel';
import { LiveFeedPanel } from './components/LiveFeedPanel';
import { FeatureInspector } from './components/FeatureInspector';
import { EmergencyTicker } from './components/EmergencyTicker';
import type {
  CameraTarget,
  CountryProperties,
  GeoDataset,
  SearchResult,
  SelectedFeature,
} from './types/geo';
import { DEFAULT_LAYERS, type LayerId, type LayerVisibility } from './types/layers';
import type { Aircraft, AircraftClass } from './types/aircraft';
import type { EventSeverity, WorldEvent } from './types/worldEvent';

const MOBILE_BREAKPOINT_PX = 820;
const EVENTS_POLL_INTERVAL_MS = 60_000;
const AIRCRAFT_POLL_INTERVAL_MS = 30_000;
const VALID_SEVERITIES: ReadonlySet<EventSeverity> = new Set([
  'low',
  'medium',
  'high',
  'critical',
]);
const VALID_AIRCRAFT_CLASSES: ReadonlySet<AircraftClass> = new Set([
  'c2',
  'tanker',
  'other',
]);

function parseEventsPayload(raw: unknown): WorldEvent[] | null {
  if (!Array.isArray(raw)) return null;

  const valid: WorldEvent[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;

    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const timestamp = typeof obj.timestamp === 'string' ? obj.timestamp.trim() : '';
    const lat = obj.lat;
    const lon = obj.lon;

    if (
      !id ||
      !title ||
      !timestamp ||
      typeof lat !== 'number' ||
      typeof lon !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      continue;
    }

    const rawSev =
      typeof obj.severity === 'string'
        ? (obj.severity.trim().toLowerCase() as EventSeverity)
        : 'low';
    const severity: EventSeverity = VALID_SEVERITIES.has(rawSev) ? rawSev : 'low';

    const category =
      typeof obj.category === 'string' && obj.category.trim().length > 0
        ? obj.category.trim()
        : 'other';

    const source =
      typeof obj.source === 'string' && obj.source.trim().length > 0
        ? obj.source.trim()
        : 'Unknown';

    const text =
      typeof obj.text === 'string' && obj.text.trim().length > 0
        ? obj.text.trim()
        : undefined;

    const link =
      typeof obj.link === 'string' && /^https?:\/\//i.test(obj.link.trim())
        ? obj.link.trim()
        : undefined;

    const placeName =
      typeof obj.placeName === 'string' && obj.placeName.trim().length > 0
        ? obj.placeName.trim()
        : undefined;

    const precision =
      typeof obj.precision === 'string' && obj.precision.trim().length > 0
        ? obj.precision.trim()
        : undefined;

    valid.push({
      id,
      lat,
      lon,
      title,
      category,
      severity,
      timestamp,
      source,
      ...(text !== undefined ? { text } : {}),
      ...(link !== undefined ? { link } : {}),
      ...(placeName !== undefined ? { placeName } : {}),
      ...(precision !== undefined ? { precision } : {}),
    });
  }

  return valid;
}

function getEventTimestampMs(event: WorldEvent): number {
  const parsed = Date.parse(event.timestamp);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}

function mergeEventStreams(
  rssEvents: WorldEvent[],
  telegramEvents: WorldEvent[]
): WorldEvent[] {
  const byId = new Map<string, WorldEvent>();
  for (const ev of rssEvents) {
    byId.set(ev.id, ev);
  }
  for (const ev of telegramEvents) {
    byId.set(ev.id, ev);
  }

  return Array.from(byId.values())
    .map((event, idx) => ({ event, idx, ts: getEventTimestampMs(event) }))
    .sort((a, b) => b.ts - a.ts || a.idx - b.idx)
    .map((entry) => entry.event);
}

function isAlertSeverity(severity: EventSeverity): boolean {
  return severity === 'high' || severity === 'critical';
}

function areEventsEqual(a: WorldEvent[], b: WorldEvent[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.lat !== y.lat ||
      x.lon !== y.lon ||
      x.title !== y.title ||
      x.text !== y.text ||
      x.category !== y.category ||
      x.severity !== y.severity ||
      x.timestamp !== y.timestamp ||
      x.source !== y.source ||
      x.link !== y.link ||
      x.placeName !== y.placeName ||
      x.precision !== y.precision
    ) {
      return false;
    }
  }
  return true;
}

async function fetchEventStream(
  url: string,
  signal: AbortSignal
): Promise<{ events: WorldEvent[]; updatedAt: number } | null> {
  try {
    const res = await fetch(url, { cache: 'no-cache', signal });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') ?? '';
    if (contentType.includes('text/html')) return null;

    const raw: unknown = await res.json();
    const parsed = parseEventsPayload(raw);
    if (!parsed) return null;

    const lastMod = res.headers.get('last-modified');
    const parsedMod = lastMod ? Date.parse(lastMod) : Number.NaN;
    const updatedAt =
      Number.isFinite(parsedMod) && parsedMod <= Date.now() + 60_000
        ? parsedMod
        : Date.now();

    return { events: parsed, updatedAt };
  } catch {
    return null;
  }
}

function parseAircraftPayload(raw: unknown): Aircraft[] | null {
  if (!Array.isArray(raw)) return null;

  const valid: Aircraft[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;

    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const lat = obj.lat;
    const lon = obj.lon;

    if (
      !id ||
      typeof lat !== 'number' ||
      typeof lon !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      continue;
    }

    const rawClass =
      typeof obj.class === 'string'
        ? (obj.class.trim().toLowerCase() as AircraftClass)
        : 'other';
    const aircraftClass: AircraftClass = VALID_AIRCRAFT_CLASSES.has(rawClass)
      ? rawClass
      : 'other';

    const onGround = Boolean(obj.onGround);
    const altFt =
      !onGround && typeof obj.altFt === 'number' && Number.isFinite(obj.altFt)
        ? obj.altFt
        : null;
    const speedKt =
      typeof obj.speedKt === 'number' && Number.isFinite(obj.speedKt)
        ? obj.speedKt
        : null;
    const heading =
      typeof obj.heading === 'number' && Number.isFinite(obj.heading)
        ? obj.heading
        : null;

    const callsign =
      typeof obj.callsign === 'string' && obj.callsign.trim().length > 0
        ? obj.callsign.trim()
        : null;
    const type = typeof obj.type === 'string' ? obj.type.trim() : '';
    const typeName = typeof obj.typeName === 'string' ? obj.typeName.trim() : '';
    const reg =
      typeof obj.reg === 'string' && obj.reg.trim().length > 0 ? obj.reg.trim() : null;

    valid.push({
      id,
      callsign,
      type,
      typeName,
      class: aircraftClass,
      lat,
      lon,
      altFt,
      onGround,
      speedKt,
      heading,
      reg,
    });
  }

  return valid;
}

function areAircraftEqual(a: Aircraft[], b: Aircraft[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.callsign !== y.callsign ||
      x.type !== y.type ||
      x.typeName !== y.typeName ||
      x.class !== y.class ||
      x.lat !== y.lat ||
      x.lon !== y.lon ||
      x.altFt !== y.altFt ||
      x.onGround !== y.onGround ||
      x.speedKt !== y.speedKt ||
      x.heading !== y.heading ||
      x.reg !== y.reg
    ) {
      return false;
    }
  }
  return true;
}

async function fetchAircraftStream(
  url: string,
  signal: AbortSignal
): Promise<Aircraft[] | null> {
  try {
    const res = await fetch(url, { cache: 'no-cache', signal });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') ?? '';
    if (contentType.includes('text/html')) return null;

    const raw: unknown = await res.json();
    return parseAircraftPayload(raw);
  } catch {
    return null;
  }
}

function getIsMobileViewport(): boolean {
  return typeof window !== 'undefined' && window.innerWidth <= MOBILE_BREAKPOINT_PX;
}

function getDefaultAltitude(): number {
  if (typeof window === 'undefined') return 2.15;
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  return aspect < 0.7 ? 3.55 : aspect < 0.9 ? 2.85 : 2.15;
}

export default function App() {
  const [data, setData] = useState<GeoDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [layers, setLayers] = useState<LayerVisibility>(DEFAULT_LAYERS);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);

  const [isMobile, setIsMobile] = useState<boolean>(getIsMobileViewport);
  const [layersOpen, setLayersOpen] = useState<boolean>(() => !getIsMobileViewport());
  const [feedOpen, setFeedOpen] = useState<boolean>(() => !getIsMobileViewport());

  const [hoveredCountry, setHoveredCountry] = useState<CountryProperties | null>(null);
  const [hoveredMarker, setHoveredMarker] = useState<SelectedFeature | null>(null);
  const [selectedFeature, setSelectedFeature] = useState<SelectedFeature | null>(null);

  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [cameraAltitude, setCameraAltitude] = useState<number>(getDefaultAltitude);

  const [events, setEvents] = useState<WorldEvent[]>([]);
  const [eventsUpdatedAt, setEventsUpdatedAt] = useState<number | null>(null);
  const [tickerDismissed, setTickerDismissed] = useState<boolean>(false);
  const prevAlertIdsRef = useRef<Set<string>>(new Set());

  const [aircraft, setAircraft] = useState<Aircraft[]>([]);

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX}px)`);
    const handleChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
      if (e.matches) {
        // Auto-collapse drawers when entering mobile viewport so the globe stays unobstructed
        setLayersOpen(false);
        setFeedOpen(false);
      } else {
        setLayersOpen(true);
        setFeedOpen(true);
      }
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    let active = true;
    loadGeoData()
      .then((dataset) => {
        if (active) setData(dataset);
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load map data');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    const base = import.meta.env.BASE_URL.replace(/\/$/, '');
    const eventsUrl = `${base}/data/events.json`;
    const telegramUrl = `${base}/data/telegram.json`;

    let lastRssEvents: WorldEvent[] = [];
    let lastTelegramEvents: WorldEvent[] = [];
    let lastRssUpdatedAt: number | null = null;
    let lastTelegramUpdatedAt: number | null = null;

    const fetchAllStreams = async () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;

      const [rssResult, telegramResult] = await Promise.all([
        fetchEventStream(eventsUrl, signal),
        fetchEventStream(telegramUrl, signal),
      ]);

      if (!active || (rssResult === null && telegramResult === null)) return;

      if (rssResult !== null) {
        lastRssEvents = rssResult.events;
        lastRssUpdatedAt = rssResult.updatedAt;
      }
      if (telegramResult !== null) {
        lastTelegramEvents = telegramResult.events;
        lastTelegramUpdatedAt = telegramResult.updatedAt;
      }

      const merged = mergeEventStreams(lastRssEvents, lastTelegramEvents);
      const nextAlertIds = new Set(
        merged.filter((ev) => isAlertSeverity(ev.severity)).map((ev) => ev.id)
      );
      const hasNewAlert = Array.from(nextAlertIds).some(
        (id) => !prevAlertIdsRef.current.has(id)
      );
      prevAlertIdsRef.current = nextAlertIds;

      if (hasNewAlert) {
        setTickerDismissed(false);
      }

      const latestUpdatedAt = Math.max(
        lastRssUpdatedAt ?? 0,
        lastTelegramUpdatedAt ?? 0
      );

      setEvents((prev) => (areEventsEqual(prev, merged) ? prev : merged));
      if (latestUpdatedAt > 0) {
        setEventsUpdatedAt(latestUpdatedAt);
      }
    };

    void fetchAllStreams();
    const intervalId = window.setInterval(() => {
      void fetchAllStreams();
    }, EVENTS_POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      controller?.abort();
    };
  }, []);

  useEffect(() => {
    if (!layers.militaryAir) return;

    let active = true;
    let controller: AbortController | null = null;
    const base = import.meta.env.BASE_URL.replace(/\/$/, '');
    const planesUrl = `${base}/data/planes.json`;

    const fetchPlanes = async () => {
      controller?.abort();
      controller = new AbortController();

      const next = await fetchAircraftStream(planesUrl, controller.signal);
      if (!active || next === null) return;

      setAircraft((prev) => (areAircraftEqual(prev, next) ? prev : next));
      setSelectedFeature((cur) => {
        if (cur?.kind !== 'aircraft') return cur;
        const updated = next.find((ac) => ac.id === cur.data.id);
        return updated ? { kind: 'aircraft', data: updated } : cur;
      });
    };

    void fetchPlanes();
    const intervalId = window.setInterval(() => {
      void fetchPlanes();
    }, AIRCRAFT_POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      controller?.abort();
    };
  }, [layers.militaryAir]);

  const handleToggleLayer = useCallback(
    (id: LayerId) => {
      if (id === 'militaryAir' && layers.militaryAir) {
        setSelectedFeature((cur) => (cur?.kind === 'aircraft' ? null : cur));
      }
      setLayers((prev) => ({ ...prev, [id]: !prev[id] }));
    },
    [layers.militaryAir]
  );

  const handleToggleLayersOpen = useCallback(() => {
    setLayersOpen((prev) => {
      const next = !prev;
      if (next && isMobile) setFeedOpen(false);
      return next;
    });
  }, [isMobile]);

  const handleToggleFeedOpen = useCallback(() => {
    setFeedOpen((prev) => {
      const next = !prev;
      if (next && isMobile) setLayersOpen(false);
      return next;
    });
  }, [isMobile]);

  const handleCloseMobileSheets = useCallback(() => {
    setLayersOpen(false);
    setFeedOpen(false);
  }, []);

  const handleUserInteract = useCallback(() => {
    setAutoRotate((prev) => (prev ? false : prev));
  }, []);

  const handleSelectSearchResult = useCallback(
    (result: SearchResult) => {
      setAutoRotate(false);

      // Ensure the matching layer is visible when flying to a searched location
      setLayers((prev) => {
        if (result.kind === 'peak' && !prev.peaks) return { ...prev, peaks: true };
        if (result.kind === 'chokepoint' && !prev.chokepoints) {
          return { ...prev, chokepoints: true };
        }
        if (result.kind === 'capital' && !prev.capitals) return { ...prev, capitals: true };
        if (result.kind === 'city' && !prev.majorCities) return { ...prev, majorCities: true };
        if (result.kind === 'country' && !prev.countries) return { ...prev, countries: true };
        return prev;
      });

      if (result.feature) {
        setSelectedFeature(result.feature);
      }

      setCameraTarget({
        lat: result.lat,
        lng: result.lon,
        altitude: result.altitude,
        nonce: Date.now(),
      });

      if (isMobile) {
        setLayersOpen(false);
      }
    },
    [isMobile]
  );

  const handleSelectEvent = useCallback(
    (event: WorldEvent) => {
      setAutoRotate(false);
      setSelectedFeature({ kind: 'event', data: event });
      setCameraTarget({
        lat: event.lat,
        lng: event.lon,
        altitude: event.precision === 'country' ? 1.35 : 0.9,
        nonce: Date.now(),
      });
      if (isMobile) {
        setFeedOpen(false);
        setLayersOpen(false);
      }
    },
    [isMobile]
  );

  const handleDismissTicker = useCallback(() => {
    setTickerDismissed(true);
  }, []);

  const handleResetView = useCallback(() => {
    setSelectedFeature(null);
    setCameraTarget({
      lat: 24,
      lng: 34,
      altitude: getDefaultAltitude(),
      nonce: Date.now(),
    });
    setAutoRotate(true);
  }, []);

  const handleCursorTelemetry = useCallback(
    (coords: { lat: number; lon: number } | null, altitude: number) => {
      setCursorCoords(coords);
      setCameraAltitude(altitude);
    },
    []
  );

  const countryWikiIndex = useMemo(
    () => (data ? buildCountryWikipediaIndex(data.countries) : null),
    [data]
  );

  const alertEvents = useMemo(
    () => events.filter((ev) => isAlertSeverity(ev.severity)),
    [events]
  );

  const showEmergencyTicker = alertEvents.length > 0 && !tickerDismissed;
  const hasOpenMobileSheet = isMobile && (layersOpen || feedOpen);

  return (
    <main className={`app-shell ${showEmergencyTicker ? 'has-emergency-ticker' : ''}`}>
      <WorldGlobe
        data={data}
        layers={layers}
        events={events}
        aircraft={aircraft}
        autoRotate={autoRotate}
        cameraTarget={cameraTarget}
        selectedFeature={selectedFeature}
        onUserInteract={handleUserInteract}
        onHoverCountry={setHoveredCountry}
        onHoverMarker={setHoveredMarker}
        onSelectFeature={setSelectedFeature}
        onCursorTelemetry={handleCursorTelemetry}
      />

      <TopHud
        cursorCoords={cursorCoords}
        cameraAltitude={cameraAltitude}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate((v) => !v)}
        onResetView={handleResetView}
      />

      {hasOpenMobileSheet && (
        <div
          className="mobile-sheet-backdrop"
          onClick={handleCloseMobileSheets}
          aria-hidden="true"
        />
      )}

      <LayerPanel
        data={data}
        layers={layers}
        aircraft={aircraft}
        isOpen={layersOpen}
        isMobile={isMobile}
        onToggleOpen={handleToggleLayersOpen}
        onToggleLayer={handleToggleLayer}
        onSelectSearchResult={handleSelectSearchResult}
      />

      <LiveFeedPanel
        events={events}
        lastUpdatedAt={eventsUpdatedAt}
        selectedEventId={
          selectedFeature?.kind === 'event' ? selectedFeature.data.id : null
        }
        isOpen={feedOpen}
        isMobile={isMobile}
        onToggleOpen={handleToggleFeedOpen}
        onSelectEvent={handleSelectEvent}
      />

      {!hasOpenMobileSheet && (
        <FeatureInspector
          hoveredCountry={hoveredCountry}
          hoveredMarker={hoveredMarker}
          selectedFeature={selectedFeature}
          countryWikiIndex={countryWikiIndex}
          onClearSelection={() => setSelectedFeature(null)}
        />
      )}

      {showEmergencyTicker && (
        <EmergencyTicker
          events={alertEvents}
          onSelectEvent={handleSelectEvent}
          onDismiss={handleDismissTicker}
        />
      )}

      {!data && !loadError && (
        <div className="loading-toast" role="status">
          <span className="loading-spinner" aria-hidden="true" />
          <span>Loading cartographic layers…</span>
        </div>
      )}

      {loadError && (
        <div className="error-toast" role="alert">
          <span>Data load error: {loadError}</span>
        </div>
      )}
    </main>
  );
}
