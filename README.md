# World Monitor

Interactive 3D situational-awareness globe built with **Vite + React + TypeScript** and **globe.gl (Three.js)**.

> **Step 1 — Interactive Globe & Geography Layers**  
> World Monitor is architected to become a live breaking-news map UI. Step 1 delivers the interactive 3D globe, independent cartographic layers, elevation relief mode, and strategic maritime chokepoints, with the data model (`WorldEvent`) and UI chrome (`Live Feed — coming in Step 2`) ready for live event streaming in Step 2.

---

## Features (Step 1)

- **Interactive 3D Globe**: Smooth rotate, zoom, and pan with gentle auto-rotation that pauses automatically upon user interaction (plus manual play/pause & camera reset in the top HUD).
- **Dark Situational-Awareness Theme**: Country polygons with crisp borders, hover highlighting with country name & population readout, atmospheric limb glow, and live cursor coordinate / orbital altitude telemetry.
- **9 Independent Cartographic Layers** (left collapsible panel):
  - **Countries** — Sovereign country polygons & borders with hover highlight
  - **Capitals** — 200 national capitals rendered with star markers
  - **Major Cities** — Capitals and urban centers ≥ 1M population (600 places total); labels fade in progressively by zoom with screen-space collision avoidance
  - **Chokepoints** — Strategic maritime & naval chokepoints (*Strait of Hormuz, Bab el-Mandeb, Strait of Malacca, Taiwan Strait, Suez Canal, Panama Canal, Bosphorus & Dardanelles, Strait of Gibraltar, GIUK Gap*) with distinct reticle markers, corridor vectors, and tactical notes
  - **Rivers** — Natural Earth 10m river & lake centerlines (1,454 waterways)
  - **Mountain Ranges** — 214 major continental ranges & cordilleras with cartographic labels
  - **Peaks** — 55 major world peaks by topographic prominence, labeled with numeric elevation in meters
  - **Elevation Relief** — Instant swap to Natural Earth cross-blended hypsometric shaded-relief surface with enhanced topographic bump shading
  - **Graticule** — 10° latitude / longitude reference grid
- **Location Search & Verified Wikipedia Links**: Instant fly-to search across countries, capitals, major cities, strategic chokepoints, and prominent peaks; clicking any country or city pins its inspector card with verified Wikipedia links for both cities and countries (plus quick-open Wikipedia link icons in search results).
- **Ready for Step 2**:
  - Right-side collapsible empty panel labeled **Live Feed — coming in Step 2** (no fake data)
  - Typed `WorldEvent { id, lat, lon, title, category, severity, timestamp, source }` model in [`src/types/worldEvent.ts`](src/types/worldEvent.ts)
  - Wired empty Events layer (`buildEventsGroup`) on the globe ready to render timestamped events

---

## Running Locally

No API keys, accounts, or backend services are required. All datasets are bundled locally in `/public/data`.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:5173`).

### Other Scripts

```bash
npm run build   # Type-check (tsc -b) and build production bundle
npm run preview # Preview production build locally
npm run lint    # Run oxlint static analysis
```

---

## Data Sources

All geographic datasets and textures are sourced from free, public-domain cartographic repositories and pre-processed into compact static assets under [`public/data/`](public/data/):

| Layer / Asset | Source | License |
| --- | --- | --- |
| **Countries & Borders** (`countries.geojson`) | [Natural Earth](https://www.naturalearthdata.com/) `ne_110m_admin_0_countries` (`nvkelso/natural-earth-vector`) | Public Domain |
| **Capitals & Major Cities** (`cities.json`) | [Natural Earth](https://www.naturalearthdata.com/) `ne_10m_populated_places_simple` (filtered to all national capitals + cities ≥ 1M pop) | Public Domain |
| **Rivers** (`rivers.json`) | [Natural Earth](https://www.naturalearthdata.com/) `ne_10m_rivers_lake_centerlines` (Douglas-Peucker simplified for 60 FPS WebGL) | Public Domain |
| **Mountain Ranges** (`mountain-ranges.json`) | [Natural Earth](https://www.naturalearthdata.com/) `ne_10m_geography_regions_polys` (`FEATURECLA = Range/mtn`) | Public Domain |
| **Major Peaks** (`peaks.json`) | Curated top 55 world peaks by topographic prominence (cross-referenced with Natural Earth elevation points & WGS84 coordinates) | Public Domain / Open Data |
| **Strategic Chokepoints** (`chokepoints.json`) | Curated geopolitical maritime & naval chokepoints (Hormuz, Bab el-Mandeb, Malacca, Taiwan Strait, Suez, Panama, Bosphorus/Dardanelles, Gibraltar, GIUK Gap) | Open Data |
| **Elevation Relief Surface** (`textures/earth-hypsometric-relief.jpg`) | [Natural Earth](https://www.naturalearthdata.com/) 50m Cross-Blended Hypsometric Tints with Shaded Relief & Water (`HYP_50M_SR_W`, resized to 2048×1024) | Public Domain |
| **Dark Base & Topographic Bump Map** (`textures/earth-dark.jpg`, `textures/earth-topology.png`) | NASA Visible Earth / [`three-globe`](https://github.com/vasturiano/three-globe) example textures | Public Domain / MIT |