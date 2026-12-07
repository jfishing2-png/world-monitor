import { useCallback, useEffect, useState } from 'react';
import { loadGeoData } from './data/loadGeoData';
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

export default function App() {
  const [data, setData] = useState<GeoDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [layers, setLayers] = useState<LayerVisibility>(DEFAULT_LAYERS);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);

  const [hoveredCountry, setHoveredCountry] = useState<CountryProperties | null>(null);
  const [hoveredMarker, setHoveredMarker] = useState<SelectedFeature | null>(null);
  const [selectedFeature, setSelectedFeature] = useState<SelectedFeature | null>(null);

  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [cameraAltitude, setCameraAltitude] = useState<number>(2.15);

  // Future Step 2 events feed hooks directly into this array.
  const events: WorldEvent[] = EMPTY_EVENTS;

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

  const handleUserInteract = useCallback(() => {
    setAutoRotate((prev) => (prev ? false : prev));
  }, []);

  const handleSelectSearchResult = useCallback((result: SearchResult) => {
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
  }, []);

  const handleResetView = useCallback(() => {
    setSelectedFeature(null);
    setCameraTarget({
      lat: 24,
      lng: 34,
      altitude: 2.15,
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

      <LayerPanel
        data={data}
        layers={layers}
        onToggleLayer={handleToggleLayer}
        onSelectSearchResult={handleSelectSearchResult}
      />

      <LiveFeedPanel events={events} />

      <FeatureInspector
        hoveredCountry={hoveredCountry}
        hoveredMarker={hoveredMarker}
        selectedFeature={selectedFeature}
        onClearSelection={() => setSelectedFeature(null)}
      />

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
