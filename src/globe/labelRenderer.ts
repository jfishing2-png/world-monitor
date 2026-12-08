import * as THREE from 'three';
import type {
  Chokepoint,
  CityPlace,
  GeoDataset,
  MountainRange,
  PeakPoint,
  SelectedFeature,
} from '../types/geo';
import type { LayerVisibility } from '../types/layers';
import {
  AIRCRAFT_CLASS_COLORS,
  getAircraftPointAltitude,
  type Aircraft,
} from '../types/aircraft';
import { SEVERITY_COLORS, type WorldEvent } from '../types/worldEvent';
import { type CoordsResolver, smoothstep } from './geoMath';

export interface ProjectedHitTarget {
  x: number;
  y: number;
  radius: number;
  priority: number;
  feature: SelectedFeature;
  labelBox?: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  };
}

interface ProjectedPoint {
  x: number;
  y: number;
  alpha: number;
  visible: boolean;
}

interface PlacedBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface PrecomputedPoint {
  vec: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface PrecomputedLabelData {
  capitals: { item: CityPlace; pos: PrecomputedPoint }[];
  majorCitiesNonCap: { item: CityPlace; pos: PrecomputedPoint }[];
  majorCitiesBigCap: { item: CityPlace; pos: PrecomputedPoint }[];
  peaks: { item: PeakPoint; pos: PrecomputedPoint; rank: number }[];
  chokepoints: { item: Chokepoint; pos: PrecomputedPoint }[];
  mountainRanges: { item: MountainRange; pos: PrecomputedPoint }[];
}

function makePrecomputed(
  lat: number,
  lon: number,
  altitude: number,
  getCoords: CoordsResolver
): PrecomputedPoint {
  const c = getCoords(lat, lon, altitude);
  const vec = new THREE.Vector3(c.x, c.y, c.z);
  const normal = vec.clone().normalize();
  return { vec, normal };
}

export function precomputeLabelPositions(
  data: GeoDataset,
  getCoords: CoordsResolver
): PrecomputedLabelData {
  const capitals = data.capitals
    .slice()
    .sort((a, b) => b.population - a.population)
    .map((item) => ({
      item,
      pos: makePrecomputed(item.lat, item.lon, 0.01, getCoords),
    }));

  const majorCitiesNonCap = data.majorCities
    .filter((c) => !c.isCapital)
    .sort((a, b) => b.population - a.population)
    .map((item) => ({
      item,
      pos: makePrecomputed(item.lat, item.lon, 0.0085, getCoords),
    }));

  const majorCitiesBigCap = data.majorCities
    .filter((c) => c.isCapital)
    .sort((a, b) => b.population - a.population)
    .map((item) => ({
      item,
      pos: makePrecomputed(item.lat, item.lon, 0.0085, getCoords),
    }));

  const peaks = data.peaks.map((item, idx) => ({
    item,
    pos: makePrecomputed(item.lat, item.lon, 0.011, getCoords),
    rank: idx,
  }));

  const chokepoints = data.chokepoints.map((item) => ({
    item,
    pos: makePrecomputed(item.lat, item.lon, 0.013, getCoords),
  }));

  // Deduplicate mountain ranges with identical display names keeping lowest scalerank
  const seenRanges = new Set<string>();
  const mountainRanges: { item: MountainRange; pos: PrecomputedPoint }[] = [];
  for (const item of data.mountainRanges) {
    const key = item.name.toLowerCase();
    if (seenRanges.has(key)) continue;
    seenRanges.add(key);
    mountainRanges.push({
      item,
      pos: makePrecomputed(item.lat, item.lon, 0.006, getCoords),
    });
  }

  return {
    capitals,
    majorCitiesNonCap,
    majorCitiesBigCap,
    peaks,
    chokepoints,
    mountainRanges,
  };
}

const tmpVec = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

function projectToScreen(
  pos: PrecomputedPoint,
  camera: THREE.Camera,
  camPos: THREE.Vector3,
  width: number,
  height: number
): ProjectedPoint {
  // Check horizon occlusion: angle between surface normal and vector toward camera
  tmpDir.subVectors(camPos, pos.vec).normalize();
  const facing = pos.normal.dot(tmpDir);
  if (facing <= 0.1) {
    return { x: 0, y: 0, alpha: 0, visible: false };
  }

  tmpVec.copy(pos.vec).project(camera);
  if (tmpVec.z > 1 || tmpVec.z < -1) {
    return { x: 0, y: 0, alpha: 0, visible: false };
  }

  const x = (tmpVec.x * 0.5 + 0.5) * width;
  const y = (-tmpVec.y * 0.5 + 0.5) * height;
  if (x < -120 || x > width + 120 || y < -40 || y > height + 40) {
    return { x, y, alpha: 0, visible: false };
  }

  const limbAlpha = smoothstep(0.1, 0.28, facing);
  return { x, y, alpha: limbAlpha, visible: true };
}

function boxesOverlap(a: PlacedBox, b: PlacedBox): boolean {
  return !(a.x2 < b.x1 || a.x1 > b.x2 || a.y2 < b.y1 || a.y1 > b.y2);
}

function tryPlaceBox(placed: PlacedBox[], box: PlacedBox): boolean {
  for (let i = 0; i < placed.length; i++) {
    if (boxesOverlap(placed[i], box)) return false;
  }
  placed.push(box);
  return true;
}

export interface LabelRenderContext {
  canvas: HTMLCanvasElement;
  camera: THREE.Camera;
  globeRadius: number;
  layers: LayerVisibility;
  precomputed: PrecomputedLabelData;
  events: WorldEvent[];
  selectedAircraft: Aircraft | null;
  hoveredAircraft: Aircraft | null;
  getCoords: CoordsResolver;
  selectedId: string | null;
  hoveredId: string | null;
}

/**
 * Renders crisp HiDPI, zoom-faded, horizon-occluded, collision-free labels
 * and returns screen-space hit targets for interactive marker hover/click.
 */
export function renderLabelsOverlay(
  ctxParams: LabelRenderContext
): ProjectedHitTarget[] {
  const {
    canvas,
    camera,
    globeRadius,
    layers,
    precomputed,
    events,
    selectedAircraft,
    hoveredAircraft,
    getCoords,
    selectedId,
    hoveredId,
  } = ctxParams;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width === 0 || height === 0) return [];

  const targetW = Math.round(width * dpr);
  const targetH = Math.round(height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const camPos = camera.position;
  const altitude = Math.max(0.05, (camPos.length() - globeRadius) / globeRadius);
  const reliefMode = layers.elevationRelief;

  const placed: PlacedBox[] = [];
  const hitTargets: ProjectedHitTarget[] = [];

  const haloColor = reliefMode ? 'rgba(6, 10, 16, 0.92)' : 'rgba(5, 8, 14, 0.9)';

  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  // Helper to draw crisp haloed text
  const drawText = (
    text: string,
    x: number,
    y: number,
    font: string,
    fill: string,
    alpha: number,
    strokeWidth = 3.2
  ) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = font;
    ctx.strokeStyle = haloColor;
    ctx.lineWidth = strokeWidth;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.restore();
  };

  // 0. ACTIVE AIRCRAFT HIGHLIGHT (reticle + callsign for selected/hovered plane only)
  if (layers.militaryAir && (selectedAircraft || hoveredAircraft)) {
    const activePlanes: { ac: Aircraft; isSelected: boolean }[] = [];
    if (selectedAircraft) {
      activePlanes.push({ ac: selectedAircraft, isSelected: true });
    }
    if (hoveredAircraft && hoveredAircraft.id !== selectedAircraft?.id) {
      activePlanes.push({ ac: hoveredAircraft, isSelected: false });
    }

    const acFont = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
    for (const { ac, isSelected } of activePlanes) {
      const pre = makePrecomputed(ac.lat, ac.lon, getAircraftPointAltitude(ac), getCoords);
      const proj = projectToScreen(pre, camera, camPos, width, height);
      if (!proj.visible) continue;

      const color = AIRCRAFT_CLASS_COLORS[ac.class] ?? AIRCRAFT_CLASS_COLORS.other;
      const ringRadius = ac.class === 'c2' ? 9 : 7;

      ctx.save();
      ctx.globalAlpha = proj.alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = isSelected ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const label = ac.callsign || ac.type || 'MIL';
      ctx.font = acFont;
      const tw = ctx.measureText(label).width;
      const lx = proj.x + ringRadius + 5;
      const ly = proj.y;
      placed.push({ x1: lx - 3, y1: ly - 8, x2: lx + tw + 4, y2: ly + 8 });
      drawText(label, lx, ly, acFont, color, proj.alpha, 3.4);
    }
  }

  // 1. WORLD EVENTS (Step 2 ready — highest visual priority)
  for (const ev of events) {
    const pre = makePrecomputed(ev.lat, ev.lon, 0.015, getCoords);
    const proj = projectToScreen(pre, camera, camPos, width, height);
    if (!proj.visible) continue;

    const hitTarget: ProjectedHitTarget = {
      x: proj.x,
      y: proj.y,
      radius: 14,
      priority: 100,
      feature: { kind: 'event', data: ev },
    };
    hitTargets.push(hitTarget);

    const font = '600 11px "Inter", system-ui, sans-serif';
    ctx.font = font;
    const text = ev.title.length > 34 ? `${ev.title.slice(0, 33)}…` : ev.title;
    const tw = ctx.measureText(text).width;
    const lx = proj.x + 12;
    const ly = proj.y;
    const box: PlacedBox = { x1: lx - 4, y1: ly - 9, x2: lx + tw + 6, y2: ly + 9 };
    if (tryPlaceBox(placed, box)) {
      hitTarget.labelBox = box;
      const color = SEVERITY_COLORS[ev.severity] ?? '#38bdf8';
      drawText(text, lx, ly, font, color, proj.alpha, 3.6);
    }
  }

  // 2. STRATEGIC CHOKEPOINTS (distinct tactical badges, always legible)
  if (layers.chokepoints) {
    const font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.font = font;

    for (const { item, pos } of precomputed.chokepoints) {
      const proj = projectToScreen(pos, camera, camPos, width, height);
      if (!proj.visible) continue;

      const isActive = item.id === selectedId || item.id === hoveredId;

      const hitTarget: ProjectedHitTarget = {
        x: proj.x,
        y: proj.y,
        radius: 15,
        priority: 90,
        feature: { kind: 'chokepoint', data: item },
      };
      hitTargets.push(hitTarget);

      const label = item.shortName.toUpperCase();
      const tw = ctx.measureText(label).width;
      const padX = 6;
      const pillW = tw + padX * 2 + 5;
      const pillH = 18;
      const lx = proj.x + 12;
      const ly = proj.y;

      const box: PlacedBox = {
        x1: lx - 3,
        y1: ly - pillH / 2 - 2,
        x2: lx + pillW + 3,
        y2: ly + pillH / 2 + 2,
      };

      if (isActive || tryPlaceBox(placed, box)) {
        if (isActive) placed.push(box);
        hitTarget.labelBox = box;
        ctx.save();
        ctx.globalAlpha = proj.alpha;

        // Tactical slate pill with coral left bar
        const rx = lx;
        const ry = ly - pillH / 2;
        ctx.fillStyle = isActive
          ? 'rgba(159, 18, 57, 0.92)'
          : 'rgba(13, 18, 28, 0.86)';
        ctx.strokeStyle = isActive
          ? 'rgba(251, 113, 133, 0.95)'
          : 'rgba(244, 63, 94, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(rx, ry, pillW, pillH, 3);
        ctx.fill();
        ctx.stroke();

        // Left crimson accent bar
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(rx + 1, ry + 2, 2.5, pillH - 4);

        // Label text
        ctx.font = font;
        ctx.fillStyle = '#ffe4e6';
        ctx.fillText(label, rx + 8, ly + 0.5);
        ctx.restore();
      }
    }
  }

  // 3. MAJOR PEAKS (point markers labeled with elevation in meters)
  if (layers.peaks) {
    const nameFont = '500 10.5px "Inter", system-ui, sans-serif';
    const elevFont = '500 9.5px "JetBrains Mono", ui-monospace, monospace';

    for (const { item, pos, rank } of precomputed.peaks) {
      const proj = projectToScreen(pos, camera, camPos, width, height);
      if (!proj.visible) continue;

      const isActive = item.id === selectedId || item.id === hoveredId;

      const hitTarget: ProjectedHitTarget = {
        x: proj.x,
        y: proj.y,
        radius: 12,
        priority: 70,
        feature: { kind: 'peak', data: item },
      };
      hitTargets.push(hitTarget);

      // Progressive zoom fade by prominence rank
      let zoomAlpha = 1;
      if (!isActive) {
        if (rank < 14) {
          zoomAlpha = smoothstep(2.9, 2.15, altitude);
        } else if (rank < 32) {
          zoomAlpha = smoothstep(2.05, 1.45, altitude);
        } else {
          zoomAlpha = smoothstep(1.45, 0.95, altitude);
        }
      }
      const alpha = proj.alpha * zoomAlpha;
      if (alpha < 0.08) continue;

      const elevText = `${item.elevationM.toLocaleString()}m`;
      ctx.font = nameFont;
      const nw = ctx.measureText(item.name).width;
      ctx.font = elevFont;
      const ew = ctx.measureText(elevText).width;

      const lx = proj.x + 10;
      const ly = proj.y;
      const totalW = nw + 6 + ew;

      const box: PlacedBox = {
        x1: lx - 3,
        y1: ly - 8,
        x2: lx + totalW + 4,
        y2: ly + 8,
      };

      if (isActive || tryPlaceBox(placed, box)) {
        if (isActive) placed.push(box);
        if (alpha >= 0.2) hitTarget.labelBox = box;
        drawText(
          item.name,
          lx,
          ly,
          nameFont,
          isActive ? '#fff7ed' : '#fed7aa',
          alpha,
          3.4
        );
        drawText(
          elevText,
          lx + nw + 5,
          ly + 0.5,
          elevFont,
          '#fb923c',
          alpha * 0.95,
          3.2
        );
      }
    }
  }

  // 4. CAPITALS (star markers + zoom-faded labels)
  if (layers.capitals) {
    const capFontMajor = '600 11px "Inter", system-ui, sans-serif';
    const capFontStd = '500 10.5px "Inter", system-ui, sans-serif';

    for (const { item, pos } of precomputed.capitals) {
      const proj = projectToScreen(pos, camera, camPos, width, height);
      if (!proj.visible) continue;

      const isActive = item.id === selectedId || item.id === hoveredId;

      const hitTarget: ProjectedHitTarget = {
        x: proj.x,
        y: proj.y,
        radius: 11,
        priority: 65,
        feature: { kind: 'city', data: item },
      };
      hitTargets.push(hitTarget);

      let zoomAlpha = 1;
      if (!isActive) {
        if (item.population >= 6_000_000 || item.scalerank <= 1) {
          zoomAlpha = smoothstep(2.95, 2.2, altitude);
        } else if (item.population >= 1_800_000 || item.scalerank <= 3) {
          zoomAlpha = smoothstep(2.05, 1.4, altitude);
        } else if (item.population >= 400_000) {
          zoomAlpha = smoothstep(1.35, 0.85, altitude);
        } else {
          zoomAlpha = smoothstep(0.9, 0.55, altitude);
        }
      }

      const alpha = proj.alpha * zoomAlpha;
      if (alpha < 0.08) continue;

      const font = item.population >= 5_000_000 ? capFontMajor : capFontStd;
      ctx.font = font;
      const tw = ctx.measureText(item.name).width;
      const lx = proj.x + 10;
      const ly = proj.y;

      const box: PlacedBox = {
        x1: lx - 4,
        y1: ly - 8,
        x2: lx + tw + 5,
        y2: ly + 8,
      };

      if (isActive || tryPlaceBox(placed, box)) {
        if (isActive) placed.push(box);
        if (alpha >= 0.2) hitTarget.labelBox = box;
        drawText(
          item.name,
          lx,
          ly,
          font,
          isActive ? '#fef08a' : '#f8e6a0',
          alpha,
          3.4
        );
      }
    }
  }

  // 5. MAJOR CITIES (>= 1M; labels fade in smoothly by zoom & population tier)
  if (layers.majorCities) {
    const cityFont = '400 10px "Inter", system-ui, sans-serif';
    const cityFontLarge = '500 10.5px "Inter", system-ui, sans-serif';

    const list = layers.capitals
      ? precomputed.majorCitiesNonCap
      : [...precomputed.majorCitiesNonCap, ...precomputed.majorCitiesBigCap].sort(
          (a, b) => b.item.population - a.item.population
        );

    for (const { item, pos } of list) {
      const proj = projectToScreen(pos, camera, camPos, width, height);
      if (!proj.visible) continue;

      const isActive = item.id === selectedId || item.id === hoveredId;

      const hitTarget: ProjectedHitTarget = {
        x: proj.x,
        y: proj.y,
        radius: 9,
        priority: 50,
        feature: { kind: 'city', data: item },
      };
      hitTargets.push(hitTarget);

      let zoomAlpha = 1;
      if (!isActive) {
        if (item.population >= 10_000_000) {
          zoomAlpha = smoothstep(2.25, 1.65, altitude);
        } else if (item.population >= 4_500_000) {
          zoomAlpha = smoothstep(1.6, 1.1, altitude);
        } else if (item.population >= 2_000_000) {
          zoomAlpha = smoothstep(1.1, 0.72, altitude);
        } else {
          zoomAlpha = smoothstep(0.75, 0.45, altitude);
        }
      }

      const alpha = proj.alpha * zoomAlpha;
      if (alpha < 0.08) continue;

      const font = item.population >= 8_000_000 ? cityFontLarge : cityFont;
      ctx.font = font;
      const tw = ctx.measureText(item.name).width;
      const lx = proj.x + 8;
      const ly = proj.y;

      const box: PlacedBox = {
        x1: lx - 4,
        y1: ly - 7.5,
        x2: lx + tw + 5,
        y2: ly + 7.5,
      };

      if (isActive || tryPlaceBox(placed, box)) {
        if (isActive) placed.push(box);
        if (alpha >= 0.2) hitTarget.labelBox = box;
        drawText(
          item.name,
          lx,
          ly,
          font,
          isActive ? '#e0f2fe' : '#bae6fd',
          alpha * 0.92,
          3.1
        );
      }
    }
  }

  // 6. MOUNTAIN RANGES (cartographic tracked uppercase labels)
  if (layers.mountainRanges) {
    const rangeFontPrimary = 'italic 600 10.5px "Inter", system-ui, sans-serif';
    const rangeFontSub = 'italic 500 9.5px "Inter", system-ui, sans-serif';

    for (const { item, pos } of precomputed.mountainRanges) {
      const proj = projectToScreen(pos, camera, camPos, width, height);
      if (!proj.visible) continue;

      let zoomAlpha = 1;
      if (item.scalerank <= 1) {
        zoomAlpha = smoothstep(3.1, 2.25, altitude);
      } else if (item.scalerank === 2) {
        zoomAlpha = smoothstep(2.25, 1.55, altitude);
      } else if (item.scalerank === 3) {
        zoomAlpha = smoothstep(1.45, 0.95, altitude);
      } else {
        zoomAlpha = smoothstep(0.95, 0.6, altitude);
      }

      const alpha = proj.alpha * zoomAlpha * 0.9;
      if (alpha < 0.08) continue;

      const label = item.name.toUpperCase();
      const font = item.scalerank <= 2 ? rangeFontPrimary : rangeFontSub;
      ctx.font = font;
      const tw = ctx.measureText(label).width;
      const lx = proj.x - tw / 2;
      const ly = proj.y;

      const box: PlacedBox = {
        x1: lx - 6,
        y1: ly - 8,
        x2: lx + tw + 6,
        y2: ly + 8,
      };

      if (tryPlaceBox(placed, box)) {
        drawText(label, lx, ly, font, '#e2b980', alpha, 3.6);
      }
    }
  }

  return hitTargets;
}
