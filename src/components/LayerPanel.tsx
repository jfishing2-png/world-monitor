import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  Search,
  X,
} from 'lucide-react';
import type { GeoDataset, SearchResult } from '../types/geo';
import {
  AIRCRAFT_CLASS_COLORS,
  AIRCRAFT_CLASS_LABELS,
  AIRCRAFT_CLASS_ORDER,
  type Aircraft,
  type AircraftClass,
} from '../types/aircraft';
import {
  getCityFallbackCandidates,
  getCountryFallbackCandidates,
  useVerifiedWikipediaUrl,
} from '../data/wikipedia';
import {
  LAYER_DEFINITIONS,
  type LayerDefinition,
  type LayerGroup,
  type LayerId,
  type LayerVisibility,
} from '../types/layers';
import { formatElevation, formatPopulation } from '../globe/geoMath';

interface LayerPanelProps {
  data: GeoDataset | null;
  layers: LayerVisibility;
  aircraft: Aircraft[];
  isOpen: boolean;
  isMobile: boolean;
  onToggleOpen: () => void;
  onToggleLayer: (id: LayerId) => void;
  onSelectSearchResult: (result: SearchResult) => void;
}

const GROUP_META: { id: LayerGroup; title: string }[] = [
  { id: 'political', title: 'Political & Urban' },
  { id: 'strategic', title: 'Strategic Geography' },
  { id: 'physical', title: 'Physical & Terrain' },
  { id: 'reference', title: 'Reference' },
];

function LayerSwatch({ shape, color }: { shape: LayerDefinition['swatchShape']; color: string }) {
  switch (shape) {
    case 'star':
      return (
        <svg className="layer-swatch" viewBox="0 0 16 16" aria-hidden="true">
          <polygon
            points="8,1.5 9.9,5.6 14.4,6.2 11.1,9.3 12,13.8 8,11.6 4,13.8 4.9,9.3 1.6,6.2 6.1,5.6"
            fill={color}
          />
        </svg>
      );
    case 'dot':
      return (
        <svg className="layer-swatch" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="4.2" fill={color} fillOpacity="0.9" />
          <circle cx="8" cy="8" r="1.8" fill="#f0f9ff" />
        </svg>
      );
    case 'diamond':
      return (
        <svg className="layer-swatch" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.4" fill="none" stroke={color} strokeOpacity="0.55" strokeWidth="1.1" />
          <polygon points="8,3 13,8 8,13 3,8" fill={color} />
        </svg>
      );
    case 'aircraft':
      return (
        <svg className="layer-swatch" viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M8 1.8 L9.3 6.1 L14 8.2 L14 9.7 L9.2 8.7 L9 12.2 L11.1 13.4 L11.1 14.4 L8 13.6 L4.9 14.4 L4.9 13.4 L7 12.2 L6.8 8.7 L2 9.7 L2 8.2 L6.7 6.1 Z"
            fill={color}
          />
        </svg>
      );
    case 'line':
      return (
        <svg className="layer-swatch" viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M2,12 C5,11 5.5,5 8.5,6.5 C11,7.8 11.5,4 14,3.5"
            fill="none"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'range':
      return (
        <svg className="layer-swatch" viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M1.5,12 L5.5,5 L8.5,9 L11,4.5 L14.5,12"
            fill="none"
            stroke={color}
            strokeWidth="1.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'triangle':
      return (
        <svg className="layer-swatch" viewBox="0 0 16 16" aria-hidden="true">
          <polygon points="8,2.5 14,13 2,13" fill={color} />
          <polygon points="8,3.6 10.2,7.6 8,6.7 5.8,7.6" fill="#fff7ed" />
        </svg>
      );
    case 'relief':
      return (
        <span
          className="layer-swatch-relief"
          aria-hidden="true"
        />
      );
    case 'grid':
      return (
        <svg className="layer-swatch" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2.5" y="2.5" width="11" height="11" rx="1" fill="none" stroke={color} strokeWidth="1.1" strokeOpacity="0.7" />
          <line x1="8" y1="2.5" x2="8" y2="13.5" stroke={color} strokeWidth="1" strokeOpacity="0.7" />
          <line x1="2.5" y1="8" x2="13.5" y2="8" stroke={color} strokeWidth="1" strokeOpacity="0.7" />
        </svg>
      );
    case 'polygon':
    default:
      return (
        <svg className="layer-swatch" viewBox="0 0 16 16" aria-hidden="true">
          <polygon
            points="3,5 8.5,2.5 13.5,5.5 12,12 4.5,13"
            fill={color}
            fillOpacity="0.32"
            stroke={color}
            strokeWidth="1.3"
          />
        </svg>
      );
  }
}

function SearchResultWikiLink({ result }: { result: SearchResult }) {
  const candidates =
    result.feature?.kind === 'country'
      ? getCountryFallbackCandidates(result.feature.data)
      : result.feature?.kind === 'city'
        ? getCityFallbackCandidates(result.feature.data)
        : [result.name];

  const url = useVerifiedWikipediaUrl(result.wikipediaUrl, candidates);
  if (!url) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="search-wiki-btn"
      title={`Open ${result.name} on Wikipedia`}
      aria-label={`Open ${result.name} on Wikipedia`}
      onMouseDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onClick={(e) => {
        e.stopPropagation();
      }}
    >
      <ExternalLink size={12} aria-hidden="true" />
    </a>
  );
}

export function LayerPanel({
  data,
  layers,
  aircraft,
  isOpen,
  isMobile,
  onToggleOpen,
  onToggleLayer,
  onSelectSearchResult,
}: LayerPanelProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [searchFocused, setSearchFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const searchIndex = useMemo<SearchResult[]>(() => {
    if (!data) return [];
    const results: SearchResult[] = [];

    for (const c of data.countries) {
      const p = c.properties;
      results.push({
        id: p.id,
        name: p.name,
        subtitle: p.subregion || p.continent || 'Country',
        kind: 'country',
        lat: p.labelLat,
        lon: p.labelLon,
        altitude: 1.45,
        wikipediaUrl: p.wikipediaUrl,
        feature: { kind: 'country', data: p },
      });
    }

    for (const city of data.cities) {
      results.push({
        id: city.id,
        name: city.name,
        subtitle: `${city.country}${city.population > 0 ? ` · ${formatPopulation(city.population)}` : ''}`,
        kind: city.isCapital ? 'capital' : 'city',
        lat: city.lat,
        lon: city.lon,
        altitude: 0.9,
        wikipediaUrl: city.wikipediaUrl,
        feature: { kind: 'city', data: city },
      });
    }

    for (const cp of data.chokepoints) {
      results.push({
        id: cp.id,
        name: cp.name,
        subtitle: cp.connects,
        kind: 'chokepoint',
        lat: cp.lat,
        lon: cp.lon,
        altitude: 0.8,
        feature: { kind: 'chokepoint', data: cp },
      });
    }

    for (const peak of data.peaks) {
      results.push({
        id: peak.id,
        name: peak.name,
        subtitle: `${peak.range} · ${formatElevation(peak.elevationM)}`,
        kind: 'peak',
        lat: peak.lat,
        lon: peak.lon,
        altitude: 0.85,
        feature: { kind: 'peak', data: peak },
      });
    }

    return results;
  }, [data]);

  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const scored: { item: SearchResult; score: number }[] = [];

    for (const item of searchIndex) {
      const nameLower = item.name.toLowerCase();
      const subLower = item.subtitle.toLowerCase();
      if (nameLower === q) {
        scored.push({ item, score: 0 });
      } else if (nameLower.startsWith(q)) {
        scored.push({ item, score: 1 });
      } else if (nameLower.includes(q)) {
        scored.push({ item, score: 2 });
      } else if (subLower.includes(q)) {
        scored.push({ item, score: 3 });
      }
    }

    scored.sort((a, b) => a.score - b.score || a.item.name.localeCompare(b.item.name));
    return scored.slice(0, 9).map((s) => s.item);
  }, [query, searchIndex]);

  const layerCounts: Partial<Record<LayerId, string>> = useMemo(() => {
    if (!data) return {};
    return {
      countries: `${data.countries.length}`,
      capitals: `${data.capitals.length}`,
      majorCities: `${data.majorCities.length}`,
      rivers: `${data.rivers.length.toLocaleString()}`,
      mountainRanges: `${data.mountainRanges.length}`,
      peaks: `${data.peaks.length}`,
      chokepoints: `${data.chokepoints.length}`,
    };
  }, [data]);

  const aircraftClassCounts: Record<AircraftClass, number> = useMemo(() => {
    const counts: Record<AircraftClass, number> = { c2: 0, tanker: 0, other: 0 };
    for (const ac of aircraft) {
      counts[ac.class] += 1;
    }
    return counts;
  }, [aircraft]);

  const handleSelect = (res: SearchResult) => {
    onSelectSearchResult(res);
    setQuery(res.name);
    setSearchFocused(false);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (filteredResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((idx) => (idx + 1) % filteredResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((idx) => (idx - 1 + filteredResults.length) % filteredResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleSelect(filteredResults[Math.min(activeIndex, filteredResults.length - 1)]);
    } else if (e.key === 'Escape') {
      setSearchFocused(false);
      inputRef.current?.blur();
    }
  };

  const activeCount = Object.values(layers).filter(Boolean).length;

  if (!isOpen) {
    return (
      <aside className="side-dock side-dock-left" aria-label="Map Layers">
        <button
          id="btn-expand-layers"
          type="button"
          className="dock-expand-btn"
          onClick={onToggleOpen}
          title="Open Layers & Search"
        >
          <Layers size={15} />
          <span className="dock-label">Layers</span>
          <span className="dock-count">{activeCount}</span>
          <ChevronRight size={14} className="dock-chevron-desktop" />
        </button>
      </aside>
    );
  }

  return (
    <aside className={`panel panel-left ${isMobile ? 'is-mobile-sheet' : ''}`} aria-label="Map Layers and Search">
      {isMobile && <div className="sheet-grabber" aria-hidden="true" />}
      <div className="panel-header">
        <div className="panel-title-wrap">
          <Layers size={14} className="panel-header-icon" aria-hidden="true" />
          <h2 className="panel-title">Layers</h2>
          <span className="panel-badge">{activeCount}/{LAYER_DEFINITIONS.length}</span>
        </div>
        <button
          id="btn-collapse-layers"
          type="button"
          className="icon-btn"
          onClick={onToggleOpen}
          title="Collapse layers panel"
          aria-label="Collapse layers panel"
        >
          {isMobile ? <ChevronDown size={16} /> : <ChevronLeft size={15} />}
        </button>
      </div>

      {/* Search box */}
      <div className="search-section">
        <div className="search-input-wrap">
          <Search size={14} className="search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            id="globe-search-input"
            type="text"
            className="search-input"
            placeholder="Fly to country, city, chokepoint…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
              setSearchFocused(true);
            }}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            aria-label="Search country, city, peak, or strategic chokepoint"
          />
          {query && (
            <button
              id="btn-clear-search"
              type="button"
              className="search-clear-btn"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {searchFocused && query.trim().length > 0 && (
          <div className="search-dropdown" role="listbox">
            {filteredResults.length === 0 ? (
              <div className="search-empty">No matching locations</div>
            ) : (
              filteredResults.map((res, idx) => (
                <div
                  key={`${res.kind}-${res.id}`}
                  role="option"
                  aria-selected={idx === activeIndex}
                  className={`search-option ${idx === activeIndex ? 'is-focused' : ''}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                >
                  <button
                    type="button"
                    className="search-option-hit"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(res);
                    }}
                  >
                    <div className="search-option-main">
                      <span className="search-option-name">{res.name}</span>
                      <span className="search-option-sub">{res.subtitle}</span>
                    </div>
                    <span className={`search-kind-tag kind-${res.kind}`}>
                      {res.kind}
                    </span>
                  </button>
                  {(res.kind === 'country' ||
                    res.kind === 'capital' ||
                    res.kind === 'city') && <SearchResultWikiLink result={res} />}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Independent layer toggles */}
      <div className="panel-scroll">
        {GROUP_META.map((group) => {
          const items = LAYER_DEFINITIONS.filter((l) => l.group === group.id);
          return (
            <section key={group.id} className="layer-group">
              <h3 className="layer-group-title">{group.title}</h3>
              <ul className="layer-list">
                {items.map((layer) => {
                  const checked = layers[layer.id];
                  const count = layerCounts[layer.id];
                  const isMilitaryAir = layer.id === 'militaryAir';
                  return (
                    <li key={layer.id}>
                      <button
                        id={`layer-toggle-${layer.id}`}
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        className={`layer-row ${checked ? 'is-on' : ''}`}
                        onClick={() => onToggleLayer(layer.id)}
                      >
                        <LayerSwatch shape={layer.swatchShape} color={layer.swatchColor} />
                        <div className="layer-meta">
                          <div className="layer-name-row">
                            <span className="layer-name">
                              {layer.label}
                              {isMilitaryAir && (
                                <span className="layer-count-inline">
                                  {' '}
                                  ({aircraft.length.toLocaleString()})
                                </span>
                              )}
                            </span>
                            {!isMilitaryAir && count && (
                              <span className="layer-count">{count}</span>
                            )}
                          </div>
                          <span className="layer-desc">{layer.description}</span>
                        </div>
                        <span className={`toggle-track ${checked ? 'is-on' : ''}`} aria-hidden="true">
                          <span className="toggle-thumb" />
                        </span>
                      </button>

                      {isMilitaryAir && (
                        <ul
                          className={`aircraft-legend ${checked ? '' : 'is-off'}`}
                          aria-label="Military aircraft legend"
                        >
                          {AIRCRAFT_CLASS_ORDER.map((cls) => (
                            <li key={cls} className="aircraft-legend-item">
                              <span className="aircraft-legend-dot-wrap" aria-hidden="true">
                                <span
                                  className={`aircraft-legend-dot ${cls === 'c2' ? 'is-c2' : ''}`}
                                  style={{ backgroundColor: AIRCRAFT_CLASS_COLORS[cls] }}
                                />
                              </span>
                              <span className="aircraft-legend-label">
                                {AIRCRAFT_CLASS_LABELS[cls]}
                              </span>
                              <span className="aircraft-legend-count">
                                {aircraftClassCounts[cls].toLocaleString()}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </aside>
  );
}
