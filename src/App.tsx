import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadGeoData } from './data/loadGeoData';
import { buildCountryWikipediaIndex } from './data/wikipedia';
import { WorldGlobe } from './globe/WorldGlobe';
import { TopHud } from './components/TopHud';
import { LayerPanel } from './components/LayerPanel';
import { LiveFeedPanel } from './components/LiveFeedPanel';
import { FeatureInspector } from './components/FeatureInspector';
import type {
  CameraTarget,
  CountryProperties,
  GeoDataset,
  SearchResult,
  SelectedFeature,
} from './types/geo';
import { DEFAULT_LAYERS, type LayerId, type LayerVisibility } from './types/layers';
import type { WorldEvent } from './types/worldEvent';

// Reserved empty events array for Step 2 (live breaking-news stream).
const EMPTY_EVENTS: WorldEvent[] = [];
const MOBILE_BREAKPOINT_PX = 820;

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

  // Future Step 2 events feed hooks directly into this array.
  const events: WorldEvent[] = EMPTY_EVENTS;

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

  const handleToggleLayer = useCallback((id: LayerId) => {
    setLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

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

  const hasOpenMobileSheet = isMobile && (layersOpen || feedOpen);

  return (
    <main className="app-shell">
      <WorldGlobe
        data={data}
        layers={layers}
        events={events}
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
        isOpen={layersOpen}
        isMobile={isMobile}
        onToggleOpen={handleToggleLayersOpen}
        onToggleLayer={handleToggleLayer}
        onSelectSearchResult={handleSelectSearchResult}
      />

      <LiveFeedPanel
        events={events}
        isOpen={feedOpen}
        isMobile={isMobile}
        onToggleOpen={handleToggleFeedOpen}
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
