# World Monitor — Step 1 Spec: Interactive Globe

World Monitor will become a live breaking-news map UI. Step 1 is ONLY the
interactive globe + geography layers. Architect for what's coming: later
steps pin timestamped news events (lat/lon, category, severity) onto the
globe and stream them into a side feed. Keep the layer system and the data
model ready for that; do not build the news features yet.

## Stack
- Vite + React + TypeScript
- Globe: globe.gl (Three.js)
- No API keys anywhere — all data from free public sources, loaded at
  runtime or bundled into /public/data

## The globe
- Smooth rotate / zoom / pan; slow auto-rotate until the user interacts
- Dark "situational awareness" UI; country polygons with borders; hovering
  a country highlights it and shows its name
- Atmosphere glow; graticule toggle

## Data (Natural Earth via public CDN GeoJSON/TopoJSON; bundle the file
into /public/data if a source proves unreliable)
- Countries + borders (world-atlas countries-110m or equivalent)
- Capitals (star markers) and major cities (capitals + cities over ~1M;
  labels fade in by zoom so they don't collide)
- Rivers: Natural Earth 10m rivers / lake centerlines
- Mountains: major ranges as labeled lines/polygons, plus ~50 major peaks
  by prominence as point markers labeled with elevation
- Strategic chokepoints: named straits/canals that matter militarily —
  Hormuz, Bab el-Mandeb, Malacca, Taiwan Strait, Suez Canal, Panama Canal,
  Bosphorus/Dardanelles, Gibraltar, GIUK gap — distinct markers with labels

## Layer / filter panel (left side)
Independent toggles for: Countries, Capitals, Major Cities, Rivers,
Mountain Ranges, Peaks, Elevation Relief, Chokepoints, Graticule.
Plus a search box that flies the globe to a named city or country.

## Elevation
An "Elevation Relief" toggle that swaps the globe surface to a
shaded-relief / hypsometric texture (public-domain source) so terrain
reads visually; the peaks layer carries the numeric elevations.

## Reserved for the future
- Right side: a collapsible empty panel labeled "Live Feed — coming in
  Step 2". No fake data.
- Event model stub: TypeScript type
  `WorldEvent { id, lat, lon, title, category, severity, timestamp, source }`
  and an empty events layer ready to render them.

## Quality bar
- `npm run dev` works, `npm run build` passes, no console errors
- Layers toggle without lag; labels stay readable
- README updated: how to run it + data sources

## Out of scope for Step 1
News APIs, accounts, backend, paywalled data, API keys.
