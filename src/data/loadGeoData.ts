import type {
  Chokepoint,
  CityPlace,
  CountriesCollection,
  GeoDataset,
  MountainRange,
  PeakPoint,
  RiverFeature,
} from '../types/geo';

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load ${url} (${res.status} ${res.statusText})`);
  }
  return (await res.json()) as T;
}

export async function loadGeoData(): Promise<GeoDataset> {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const [countriesCol, cities, rivers, mountainRanges, peaks, chokepoints] =
    await Promise.all([
      fetchJson<CountriesCollection>(`${base}/data/countries.geojson`),
      fetchJson<CityPlace[]>(`${base}/data/cities.json`),
      fetchJson<RiverFeature[]>(`${base}/data/rivers.json`),
      fetchJson<MountainRange[]>(`${base}/data/mountain-ranges.json`),
      fetchJson<PeakPoint[]>(`${base}/data/peaks.json`),
      fetchJson<Chokepoint[]>(`${base}/data/chokepoints.json`),
    ]);

  const capitals = cities.filter((c) => c.isCapital);
  const majorCities = cities.filter((c) => c.population >= 1_000_000);

  return {
    countries: countriesCol.features,
    cities,
    capitals,
    majorCities,
    rivers,
    mountainRanges,
    peaks,
    chokepoints,
  };
}
