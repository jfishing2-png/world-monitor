import { useEffect, useState } from 'react';
import type { CityPlace, CountryFeature, CountryProperties } from '../types/geo';

/**
 * Verified canonical English Wikipedia URLs for microstates, island nations,
 * territories, and alternate country names referenced by cities/peaks that are
 * not separate 110m polygons in countries.geojson.
 */
const EXTRA_COUNTRY_WIKIPEDIA_URLS: Record<string, string> = {
  'Andorra': 'https://en.wikipedia.org/wiki/Andorra',
  'Antarctica': 'https://en.wikipedia.org/wiki/Antarctica',
  'Antigua and Barbuda': 'https://en.wikipedia.org/wiki/Antigua_and_Barbuda',
  'Bahrain': 'https://en.wikipedia.org/wiki/Bahrain',
  'Barbados': 'https://en.wikipedia.org/wiki/Barbados',
  'Bermuda': 'https://en.wikipedia.org/wiki/Bermuda',
  'Cape Verde': 'https://en.wikipedia.org/wiki/Cape_Verde',
  'Comoros': 'https://en.wikipedia.org/wiki/Comoros',
  'Congo (Brazzaville)': 'https://en.wikipedia.org/wiki/Republic_of_the_Congo',
  'Congo (Kinshasa)': 'https://en.wikipedia.org/wiki/Democratic_Republic_of_the_Congo',
  'DR Congo': 'https://en.wikipedia.org/wiki/Democratic_Republic_of_the_Congo',
  'Dominica': 'https://en.wikipedia.org/wiki/Dominica',
  'Federated States of Micronesia': 'https://en.wikipedia.org/wiki/Federated_States_of_Micronesia',
  'Grenada': 'https://en.wikipedia.org/wiki/Grenada',
  'Guinea Bissau': 'https://en.wikipedia.org/wiki/Guinea-Bissau',
  'Hong Kong S.A.R.': 'https://en.wikipedia.org/wiki/Hong_Kong',
  'Kiribati': 'https://en.wikipedia.org/wiki/Kiribati',
  'Liechtenstein': 'https://en.wikipedia.org/wiki/Liechtenstein',
  'Maldives': 'https://en.wikipedia.org/wiki/Maldives',
  'Malta': 'https://en.wikipedia.org/wiki/Malta',
  'Marshall Islands': 'https://en.wikipedia.org/wiki/Marshall_Islands',
  'Mauritius': 'https://en.wikipedia.org/wiki/Mauritius',
  'Monaco': 'https://en.wikipedia.org/wiki/Monaco',
  'Palau': 'https://en.wikipedia.org/wiki/Palau',
  'Saint Kitts and Nevis': 'https://en.wikipedia.org/wiki/Saint_Kitts_and_Nevis',
  'Saint Lucia': 'https://en.wikipedia.org/wiki/Saint_Lucia',
  'Saint Vincent and the Grenadines': 'https://en.wikipedia.org/wiki/Saint_Vincent_and_the_Grenadines',
  'Samoa': 'https://en.wikipedia.org/wiki/Samoa',
  'San Marino': 'https://en.wikipedia.org/wiki/San_Marino',
  'Sao Tome and Principe': 'https://en.wikipedia.org/wiki/S%C3%A3o_Tom%C3%A9_and_Pr%C3%ADncipe',
  'Seychelles': 'https://en.wikipedia.org/wiki/Seychelles',
  'Singapore': 'https://en.wikipedia.org/wiki/Singapore',
  'The Gambia': 'https://en.wikipedia.org/wiki/The_Gambia',
  'Tonga': 'https://en.wikipedia.org/wiki/Tonga',
  'Tuvalu': 'https://en.wikipedia.org/wiki/Tuvalu',
  'Vatican': 'https://en.wikipedia.org/wiki/Vatican_City',
};

export type CountryWikipediaIndex = Map<string, string | null>;

/**
 * Builds a case-insensitive country-name -> verified Wikipedia URL index
 * combining countries.geojson properties and microstate/alias entries.
 */
export function buildCountryWikipediaIndex(
  countries: CountryFeature[]
): CountryWikipediaIndex {
  const index: CountryWikipediaIndex = new Map();

  for (const [name, url] of Object.entries(EXTRA_COUNTRY_WIKIPEDIA_URLS)) {
    index.set(name.toLowerCase(), url);
  }

  for (const feat of countries) {
    const p = feat.properties;
    if (p.wikipediaUrl !== undefined) {
      index.set(p.name.toLowerCase(), p.wikipediaUrl);
      if (p.admin) {
        index.set(p.admin.toLowerCase(), p.wikipediaUrl);
      }
    }
  }

  return index;
}

export function lookupCountryNameWikipediaUrl(
  countryName: string,
  index: CountryWikipediaIndex | null
): string | null | undefined {
  const key = countryName.trim().toLowerCase();
  if (!key) return null;
  if (index && index.has(key)) {
    return index.get(key) ?? null;
  }
  const extraKey = Object.keys(EXTRA_COUNTRY_WIKIPEDIA_URLS).find(
    (k) => k.toLowerCase() === key
  );
  if (extraKey) {
    return EXTRA_COUNTRY_WIKIPEDIA_URLS[extraKey];
  }
  return undefined;
}

function titleToWikipediaUrl(title: string): string {
  const slug = title.replace(/ /g, '_');
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(slug)
    .replace(/%2F/g, '/')
    .replace(/%3A/g, ':')
    .replace(/%2C/g, ',')
    .replace(/%28/g, '(')
    .replace(/%29/g, ')')
    .replace(/%27/g, "'")}`;
}

interface MediaWikiQueryResponse {
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages?: Record<
      string,
      {
        title: string;
        missing?: unknown;
        invalid?: unknown;
        pageprops?: { disambiguation?: string };
      }
    >;
  };
}

const runtimeVerificationCache = new Map<string, Promise<string | null>>();

/**
 * Runtime fallback that queries Wikipedia's CORS-enabled Action API (`origin=*`)
 * to verify whether an article actually exists (and is not a disambiguation page)
 * for any dynamically introduced country or city lacking a pre-bundled URL.
 */
export function verifyWikipediaCandidates(
  candidates: string[]
): Promise<string | null> {
  const cleaned = [...new Set(candidates.map((c) => c.trim()).filter(Boolean))];
  if (cleaned.length === 0) return Promise.resolve(null);

  const cacheKey = cleaned.join('|');
  const cached = runtimeVerificationCache.get(cacheKey);
  if (cached) return cached;

  const promise = (async (): Promise<string | null> => {
    try {
      const params = new URLSearchParams({
        action: 'query',
        titles: cleaned.join('|'),
        redirects: '1',
        prop: 'pageprops',
        ppprop: 'disambiguation',
        format: 'json',
        origin: '*',
      });
      const res = await fetch(`https://en.wikipedia.org/w/api.php?${params.toString()}`);
      if (!res.ok) return null;

      const json = (await res.json()) as MediaWikiQueryResponse;
      const q = json.query;
      if (!q?.pages) return null;

      const normMap = new Map<string, string>();
      for (const n of q.normalized ?? []) normMap.set(n.from, n.to);
      const redirMap = new Map<string, string>();
      for (const r of q.redirects ?? []) redirMap.set(r.from, r.to);

      const pagesByTitle = new Map<
        string,
        NonNullable<MediaWikiQueryResponse['query']>['pages'] extends
          | Record<string, infer P>
          | undefined
          ? P
          : never
      >();
      for (const p of Object.values(q.pages)) {
        pagesByTitle.set(p.title, p);
      }

      for (const candidate of cleaned) {
        let cur = normMap.get(candidate) ?? candidate;
        const visited = new Set<string>([cur]);
        while (redirMap.has(cur)) {
          const next = redirMap.get(cur)!;
          if (visited.has(next)) break;
          visited.add(next);
          cur = next;
        }
        const page = pagesByTitle.get(cur);
        if (
          page &&
          page.missing === undefined &&
          page.invalid === undefined &&
          !(page.pageprops && 'disambiguation' in page.pageprops)
        ) {
          return titleToWikipediaUrl(page.title);
        }
      }
      return null;
    } catch {
      return null;
    }
  })();

  runtimeVerificationCache.set(cacheKey, promise);
  return promise;
}

/**
 * Resolves a verified Wikipedia URL:
 * - Returns immediately with zero network overhead when `preverifiedUrl` is a string or null.
 * - Falls back to live Wikipedia API verification when `preverifiedUrl` is undefined.
 */
export function useVerifiedWikipediaUrl(
  preverifiedUrl: string | null | undefined,
  fallbackCandidates: string[]
): string | null {
  const candidatesKey = fallbackCandidates.join('|');
  const [dynamicResult, setDynamicResult] = useState<{
    key: string;
    url: string | null;
  } | null>(null);

  useEffect(() => {
    if (preverifiedUrl !== undefined) return;
    const candidates = candidatesKey ? candidatesKey.split('|') : [];
    if (candidates.length === 0) return;

    let active = true;
    verifyWikipediaCandidates(candidates).then((url) => {
      if (active) {
        setDynamicResult({ key: candidatesKey, url });
      }
    });
    return () => {
      active = false;
    };
  }, [preverifiedUrl, candidatesKey]);

  if (preverifiedUrl !== undefined) {
    return preverifiedUrl;
  }
  return dynamicResult?.key === candidatesKey ? dynamicResult.url : null;
}

export function getCountryFallbackCandidates(country: CountryProperties): string[] {
  const list = [country.admin, country.name].filter(Boolean);
  return [...new Set(list)];
}

export function getCityFallbackCandidates(city: CityPlace): string[] {
  const list = city.country ? [`${city.name}, ${city.country}`, city.name] : [city.name];
  return [...new Set(list.filter(Boolean))];
}
