import { X } from 'lucide-react';
import type { CountryProperties, SelectedFeature } from '../types/geo';
import { formatElevation, formatLatLon, formatPopulation } from '../globe/geoMath';

interface FeatureInspectorProps {
  hoveredCountry: CountryProperties | null;
  hoveredMarker: SelectedFeature | null;
  selectedFeature: SelectedFeature | null;
  onClearSelection: () => void;
}

export function FeatureInspector({
  hoveredCountry,
  hoveredMarker,
  selectedFeature,
  onClearSelection,
}: FeatureInspectorProps) {
  // Prioritize pinned selection > hovered marker > hovered country
  const active: SelectedFeature | null =
    hoveredMarker ??
    selectedFeature ??
    (hoveredCountry ? { kind: 'country', data: hoveredCountry } : null);

  if (!active) return null;

  const isPinned = selectedFeature !== null && hoveredMarker === null;

  if (active.kind === 'country') {
    const c = active.data;
    return (
      <div className="inspector-pill" role="status" aria-live="polite">
        <span className="inspector-tag tag-country">COUNTRY</span>
        <span className="inspector-primary">{c.name}</span>
        {c.iso2 && <span className="inspector-mono">{c.iso2}</span>}
        {c.subregion && <span className="inspector-sep">·</span>}
        {c.subregion && <span className="inspector-secondary">{c.subregion}</span>}
        {c.population > 0 && (
          <>
            <span className="inspector-sep">·</span>
            <span className="inspector-mono">POP {formatPopulation(c.population)}</span>
          </>
        )}
        {isPinned && (
          <button
            type="button"
            className="inspector-close"
            onClick={onClearSelection}
            aria-label="Close inspector"
          >
            <X size={13} />
          </button>
        )}
      </div>
    );
  }

  if (active.kind === 'city') {
    const city = active.data;
    return (
      <div className="inspector-card" role="status" aria-live="polite">
        <div className="inspector-card-head">
          <span className={`inspector-tag ${city.isCapital ? 'tag-capital' : 'tag-city'}`}>
            {city.isCapital ? 'CAPITAL' : 'MAJOR CITY'}
          </span>
          <span className="inspector-card-title">{city.name}</span>
          {isPinned && (
            <button
              type="button"
              className="inspector-close"
              onClick={onClearSelection}
              aria-label="Close inspector"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <div className="inspector-card-meta">
          <span>{city.country}</span>
          <span className="inspector-sep">·</span>
          <span className="inspector-mono">POP {formatPopulation(city.population)}</span>
          <span className="inspector-sep">·</span>
          <span className="inspector-mono">{formatLatLon(city.lat, city.lon)}</span>
        </div>
      </div>
    );
  }

  if (active.kind === 'peak') {
    const pk = active.data;
    return (
      <div className="inspector-card" role="status" aria-live="polite">
        <div className="inspector-card-head">
          <span className="inspector-tag tag-peak">PEAK</span>
          <span className="inspector-card-title">{pk.name}</span>
          <span className="inspector-elev-badge">{formatElevation(pk.elevationM)}</span>
          {isPinned && (
            <button
              type="button"
              className="inspector-close"
              onClick={onClearSelection}
              aria-label="Close inspector"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <div className="inspector-card-meta">
          <span>{pk.range}</span>
          <span className="inspector-sep">·</span>
          <span>{pk.country}</span>
          <span className="inspector-sep">·</span>
          <span className="inspector-mono">PROM {formatElevation(pk.prominenceM)}</span>
          <span className="inspector-sep">·</span>
          <span className="inspector-mono">{formatLatLon(pk.lat, pk.lon)}</span>
        </div>
      </div>
    );
  }

  if (active.kind === 'chokepoint') {
    const cp = active.data;
    return (
      <div className="inspector-card inspector-card-wide" role="status" aria-live="polite">
        <div className="inspector-card-head">
          <span className="inspector-tag tag-chokepoint">STRATEGIC CHOKEPOINT</span>
          <span className="inspector-card-title">{cp.name}</span>
          <span className="inspector-mono">{cp.type}</span>
          {isPinned && (
            <button
              type="button"
              className="inspector-close"
              onClick={onClearSelection}
              aria-label="Close inspector"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <p className="inspector-card-body">{cp.significance}</p>
        <div className="inspector-card-meta">
          <span>{cp.connects}</span>
          <span className="inspector-sep">·</span>
          <span className="inspector-mono">MIN WIDTH {cp.widthKm} km</span>
          <span className="inspector-sep">·</span>
          <span className="inspector-mono">{formatLatLon(cp.lat, cp.lon)}</span>
        </div>
      </div>
    );
  }

  // WorldEvent inspector (Step 2 ready)
  const ev = active.data;
  return (
    <div className="inspector-card inspector-card-wide" role="status" aria-live="polite">
      <div className="inspector-card-head">
        <span className="inspector-tag tag-chokepoint">{ev.severity.toUpperCase()}</span>
        <span className="inspector-card-title">{ev.title}</span>
        {isPinned && (
          <button
            type="button"
            className="inspector-close"
            onClick={onClearSelection}
            aria-label="Close inspector"
          >
            <X size={13} />
          </button>
        )}
      </div>
      <div className="inspector-card-meta">
        <span>{ev.category}</span>
        <span className="inspector-sep">·</span>
        <span>{ev.source}</span>
        <span className="inspector-sep">·</span>
        <span className="inspector-mono">{ev.timestamp}</span>
      </div>
    </div>
  );
}
