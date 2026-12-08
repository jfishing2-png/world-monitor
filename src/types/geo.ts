import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { Aircraft } from './aircraft';
import type { WorldEvent } from './worldEvent';

export interface CountryProperties {
  id: string;
  name: string;
  admin: string;
  iso2: string;
  iso3: string;
  continent: string;
  subregion: string;
  population: number;
  labelLat: number;
  labelLon: number;
  wikipediaUrl?: string | null;
}

export type CountryFeature = Feature<Polygon | MultiPolygon, CountryProperties>;
export type CountriesCollection = FeatureCollection<Polygon | MultiPolygon, CountryProperties>;

export interface CityPlace {
  id: string;
  name: string;
  country: string;
  iso2: string;
  lat: number;
  lon: number;
  population: number;
  isCapital: boolean;
  scalerank: number;
  wikipediaUrl?: string | null;
}

export interface RiverFeature {
  id: string;
  name: string;
  scalerank: number;
  lines: [number, number][][];
}

export interface MountainRange {
  id: string;
  name: string;
  region: string;
  scalerank: number;
  lat: number;
  lon: number;
  rings: [number, number][][];
}

export interface PeakPoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  elevationM: number;
  prominenceM: number;
  range: string;
  country: string;
}

export interface Chokepoint {
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
  type: string;
  connects: string;
  widthKm: number;
  significance: string;
  corridor: [number, number][];
}

export interface GeoDataset {
  countries: CountryFeature[];
  cities: CityPlace[];
  capitals: CityPlace[];
  majorCities: CityPlace[];
  rivers: RiverFeature[];
  mountainRanges: MountainRange[];
  peaks: PeakPoint[];
  chokepoints: Chokepoint[];
}

export type SearchResultKind = 'country' | 'capital' | 'city' | 'chokepoint' | 'peak';

export interface SearchResult {
  id: string;
  name: string;
  subtitle: string;
  kind: SearchResultKind;
  lat: number;
  lon: number;
  altitude: number;
  wikipediaUrl?: string | null;
  feature?: SelectedFeature;
}

export type SelectedFeature =
  | { kind: 'country'; data: CountryProperties }
  | { kind: 'city'; data: CityPlace }
  | { kind: 'peak'; data: PeakPoint }
  | { kind: 'chokepoint'; data: Chokepoint }
  | { kind: 'event'; data: WorldEvent }
  | { kind: 'aircraft'; data: Aircraft };

export interface CameraTarget {
  lat: number;
  lng: number;
  altitude: number;
  nonce: number;
}
