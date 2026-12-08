import { Fragment } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { CityPlace, CountryProperties, SelectedFeature } from '../types/geo';
import {
  getCityFallbackCandidates,
  getCountryFallbackCandidates,
  lookupCountryNameWikipediaUrl,
  useVerifiedWikipediaUrl,
  type CountryWikipediaIndex,
} from '../data/wikipedia';
import { SEVERITY_COLORS } from '../types/worldEvent';
import {
  formatElevation,
  formatLatLon,
  formatPopulation,
  formatRelativeTime,
} from '../globe/geoMath';

interface FeatureInspectorProps {
  hoveredCountry: CountryProperties | null;
  hoveredMarker: SelectedFeature | null;
  selectedFeature: SelectedFeature | null;
  countryWikiIndex: CountryWikipediaIndex | null;
  onClearSelection: () => void;
}

function CountryTitleLink({ country }: { country: CountryProperties }) {
  const url = useVerifiedWikipediaUrl(
    country.wikipediaUrl,
    getCountryFallbackCandidates(country)
  );

  if (!url) {
    return <span className="inspector-primary">{country.name}</span>;
  }

  return (
    <a
      id="inspector-country-wiki-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inspector-primary inspector-wiki-link"
      title={`Open ${country.name} on Wikipedia`}
    >
      <span>{country.name}</span>
      <ExternalLink size={11} className="wiki-link-icon" aria-hidden="true" />
    </a>
  );
}

function CityTitleLink({ city }: { city: CityPlace }) {
  const url = useVerifiedWikipediaUrl(
    city.wikipediaUrl,
    getCityFallbackCandidates(city)
  );

  if (!url) {
    return <span className="inspector-card-title">{city.name}</span>;
  }

  return (
    <a
      id="inspector-city-wiki-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inspector-card-title inspector-wiki-link"
      title={`Open ${city.name} on Wikipedia`}
    >
      <span>{city.name}</span>
      <ExternalLink size={11} className="wiki-link-icon" aria-hidden="true" />
    </a>
  );
}

function CountryMetaLink({
  name,
  countryWikiIndex,
}: {
  name: string;
  countryWikiIndex: CountryWikipediaIndex | null;
}) {
  const preverified = lookupCountryNameWikipediaUrl(name, countryWikiIndex);
  const url = useVerifiedWikipediaUrl(preverified, [name]);

  if (!url) {
    return <span>{name}</span>;
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inspector-meta-link"
      title={`Open ${name} on Wikipedia`}
    >
      <span>{name}</span>
      <ExternalLink size={10} className="wiki-link-icon" aria-hidden="true" />
    </a>
  );
}

function CountryListLinks({
  countriesText,
  countryWikiIndex,
}: {
  countriesText: string;
  countryWikiIndex: CountryWikipediaIndex | null;
}) {
  const parts = countriesText
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <span>
      {parts.map((part, idx) => (
        <Fragment key={part}>
          {idx > 0 && <span className="inspector-sep"> / </span>}
          <CountryMetaLink name={part} countryWikiIndex={countryWikiIndex} />
        </Fragment>
      ))}
    </span>
  );
}

export function FeatureInspector({
  hoveredCountry,
  hoveredMarker,
  selectedFeature,
  countryWikiIndex,
  onClearSelection,
}: FeatureInspectorProps) {
  // Prioritize hovered marker > pinned selection > hovered country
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
        <CountryTitleLink country={c} />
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
            id="btn-close-inspector"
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
          <CityTitleLink city={city} />
          {isPinned && (
            <button
              id="btn-close-inspector"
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
          <CountryListLinks
            countriesText={city.country}
            countryWikiIndex={countryWikiIndex}
          />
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
              id="btn-close-inspector"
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
          <CountryListLinks
            countriesText={pk.country}
            countryWikiIndex={countryWikiIndex}
          />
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
              id="btn-close-inspector"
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

  // WorldEvent inspector
  const ev = active.data;
  const sevColor = SEVERITY_COLORS[ev.severity] ?? '#38bdf8';
  const relTime = formatRelativeTime(ev.timestamp);
  const bodyText = ev.text?.trim();
  const showEventBody = Boolean(bodyText && bodyText !== ev.title.trim());

  return (
    <div className="inspector-card inspector-card-wide" role="status" aria-live="polite">
      <div className="inspector-card-head">
        <span
          className="inspector-tag inspector-tag-event"
          style={{ color: sevColor, backgroundColor: `${sevColor}26` }}
        >
          {ev.severity.toUpperCase()}
        </span>
        {ev.link ? (
          <a
            id="inspector-event-link"
            href={ev.link}
            target="_blank"
            rel="noopener noreferrer"
            className="inspector-card-title inspector-wiki-link"
            title={`Open post on ${ev.source}`}
          >
            <span>{ev.title}</span>
            <ExternalLink size={11} className="wiki-link-icon" aria-hidden="true" />
          </a>
        ) : (
          <span className="inspector-card-title">{ev.title}</span>
        )}
        {isPinned && (
          <button
            id="btn-close-inspector"
            type="button"
            className="inspector-close"
            onClick={onClearSelection}
            aria-label="Close inspector"
          >
            <X size={13} />
          </button>
        )}
      </div>
      {showEventBody && (
        <p className="inspector-card-body inspector-event-body">{bodyText}</p>
      )}
      <div className="inspector-card-meta">
        <span>{ev.source}</span>
        <span className="inspector-sep">·</span>
        <span>{ev.category}</span>
        {ev.placeName && (
          <>
            <span className="inspector-sep">·</span>
            <span>{ev.placeName}</span>
          </>
        )}
        <span className="inspector-sep">·</span>
        <span className="inspector-mono" title={ev.timestamp}>
          {relTime || ev.timestamp}
        </span>
      </div>
    </div>
  );
}
