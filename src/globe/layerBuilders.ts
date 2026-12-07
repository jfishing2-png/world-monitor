import * as THREE from 'three';
import type { Chokepoint, CityPlace, MountainRange, PeakPoint, RiverFeature } from '../types/geo';
import { SEVERITY_COLORS, type WorldEvent } from '../types/worldEvent';
import type { CoordsResolver } from './geoMath';

/**
 * Generates crisp HiDPI procedural canvas textures for point marker symbols.
 */
function createMarkerTexture(
  shape: 'star' | 'city' | 'peak' | 'chokepoint' | 'event'
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  if (shape === 'star') {
    // Soft golden radial aura
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
    grad.addColorStop(0, 'rgba(245, 197, 66, 0.55)');
    grad.addColorStop(0.55, 'rgba(245, 197, 66, 0.12)');
    grad.addColorStop(1, 'rgba(245, 197, 66, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    // Crisp 5-point star with dark contrast outline
    const spikes = 5;
    const outerR = 38;
    const innerR = 16;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#f8d05a';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(7, 11, 17, 0.9)';
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.fill();
  } else if (shape === 'city') {
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
    grad.addColorStop(0, 'rgba(125, 211, 252, 0.45)');
    grad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#7dd3fc';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(7, 11, 17, 0.92)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#f0f9ff';
    ctx.fill();
  } else if (shape === 'peak') {
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 50);
    grad.addColorStop(0, 'rgba(251, 146, 60, 0.42)');
    grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 50, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, cy - 36);
    ctx.lineTo(cx + 34, cy + 28);
    ctx.lineTo(cx - 34, cy + 28);
    ctx.closePath();
    ctx.fillStyle = '#fb923c';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(7, 11, 17, 0.92)';
    ctx.stroke();

    // Snow-cap summit chevron
    ctx.beginPath();
    ctx.moveTo(cx, cy - 31);
    ctx.lineTo(cx + 12, cy - 8);
    ctx.lineTo(cx, cy - 13);
    ctx.lineTo(cx - 12, cy - 8);
    ctx.closePath();
    ctx.fillStyle = '#fff7ed';
    ctx.fill();
  } else if (shape === 'chokepoint') {
    // High-contrast tactical coral-crimson diamond reticle
    const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 60);
    grad.addColorStop(0, 'rgba(244, 63, 94, 0.55)');
    grad.addColorStop(0.55, 'rgba(244, 63, 94, 0.16)');
    grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 60, 0, Math.PI * 2);
    ctx.fill();

    // Outer tactical ring
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
    ctx.stroke();

    // Inner diamond
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.lineTo(cx + 30, cy);
    ctx.lineTo(cx, cy + 30);
    ctx.lineTo(cx - 30, cy);
    ctx.closePath();
    ctx.fillStyle = '#f43f5e';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(7, 11, 17, 0.95)';
    ctx.stroke();

    // Bright tactical center pip
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#fff1f2';
    ctx.fill();
  } else {
    // WorldEvent marker (tinted via vertex colors in PointsMaterial)
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Natural Earth 10m rivers merged into a single LineSegments draw call for zero-lag toggling.
 */
export function buildRiversGroup(
  rivers: RiverFeature[],
  getCoords: CoordsResolver
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wm-layer-rivers';

  const positions: number[] = [];
  const colors: number[] = [];

  const majorColor = new THREE.Color('#38bdf8');
  const midColor = new THREE.Color('#0ea5e9');
  const minorColor = new THREE.Color('#0284c7');

  for (const river of rivers) {
    const col =
      river.scalerank <= 3
        ? majorColor
        : river.scalerank <= 6
          ? midColor
          : minorColor;

    for (const line of river.lines) {
      for (let i = 0; i < line.length - 1; i++) {
        const [lon1, lat1] = line[i];
        const [lon2, lat2] = line[i + 1];
        // Skip antimeridian wrap artifacts
        if (Math.abs(lon2 - lon1) > 180) continue;

        const p1 = getCoords(lat1, lon1, 0.0045);
        const p2 = getCoords(lat2, lon2, 0.0045);

        positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });

  const segments = new THREE.LineSegments(geometry, material);
  group.add(segments);
  return group;
}

/**
 * Natural Earth 10m Mountain Ranges rendered as crisp ochre-amber range boundaries
 * merged into one LineSegments draw call.
 */
export function buildMountainRangesGroup(
  ranges: MountainRange[],
  getCoords: CoordsResolver
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wm-layer-mountain-ranges';

  const positions: number[] = [];
  const colors: number[] = [];

  const primaryColor = new THREE.Color('#d4a36a');
  const secondaryColor = new THREE.Color('#a87d4a');

  for (const range of ranges) {
    const col = range.scalerank <= 2 ? primaryColor : secondaryColor;

    for (const ring of range.rings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const [lon1, lat1] = ring[i];
        const [lon2, lat2] = ring[i + 1];
        if (Math.abs(lon2 - lon1) > 180) continue;

        const p1 = getCoords(lat1, lon1, 0.0055);
        const p2 = getCoords(lat2, lon2, 0.0055);

        positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  group.add(new THREE.LineSegments(geometry, material));
  return group;
}

/**
 * Builds a single-draw-call Points group for capitals (star markers).
 */
export function buildCapitalsGroup(
  capitals: CityPlace[],
  getCoords: CoordsResolver
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wm-layer-capitals';

  const positions: number[] = [];
  for (const cap of capitals) {
    const p = getCoords(cap.lat, cap.lon, 0.009);
    positions.push(p.x, p.y, p.z);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    size: 13.5,
    sizeAttenuation: false,
    map: createMarkerTexture('star'),
    transparent: true,
    alphaTest: 0.04,
    depthWrite: false,
  });

  group.add(new THREE.Points(geometry, material));
  return group;
}

/**
 * Builds two sub-groups for Major Cities (>= 1M):
 * - nonCapitalCities: always shown when majorCities is ON
 * - capitalCitiesOver1M: shown when majorCities is ON AND capitals is OFF
 */
export function buildMajorCitiesGroups(
  majorCities: CityPlace[],
  getCoords: CoordsResolver
): { nonCapitalGroup: THREE.Group; capitalFallbackGroup: THREE.Group } {
  const texture = createMarkerTexture('city');

  const makePoints = (items: CityPlace[], name: string) => {
    const g = new THREE.Group();
    g.name = name;
    const positions: number[] = [];
    for (const c of items) {
      const p = getCoords(c.lat, c.lon, 0.0075);
      positions.push(p.x, p.y, p.z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      size: 9,
      sizeAttenuation: false,
      map: texture,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false,
    });
    g.add(new THREE.Points(geometry, material));
    return g;
  };

  const nonCapitals = majorCities.filter((c) => !c.isCapital);
  const bigCapitals = majorCities.filter((c) => c.isCapital);

  return {
    nonCapitalGroup: makePoints(nonCapitals, 'wm-layer-major-cities'),
    capitalFallbackGroup: makePoints(bigCapitals, 'wm-layer-major-cities-cap-fallback'),
  };
}

/**
 * Builds a single-draw-call Points group for the ~55 major world peaks by prominence.
 */
export function buildPeaksGroup(
  peaks: PeakPoint[],
  getCoords: CoordsResolver
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wm-layer-peaks';

  const positions: number[] = [];
  for (const peak of peaks) {
    const p = getCoords(peak.lat, peak.lon, 0.01);
    positions.push(p.x, p.y, p.z);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    size: 13.5,
    sizeAttenuation: false,
    map: createMarkerTexture('peak'),
    transparent: true,
    alphaTest: 0.04,
    depthWrite: false,
  });

  group.add(new THREE.Points(geometry, material));
  return group;
}

/**
 * Builds the Strategic Chokepoints layer: tactical coral-crimson diamond reticles
 * plus maritime corridor vectors and subtle surface beacons.
 */
export function buildChokepointsGroup(
  chokepoints: Chokepoint[],
  getCoords: CoordsResolver
): { group: THREE.Group; pulseRings: THREE.Mesh[] } {
  const group = new THREE.Group();
  group.name = 'wm-layer-chokepoints';

  const positions: number[] = [];
  const corridorPositions: number[] = [];
  const pulseRings: THREE.Mesh[] = [];

  const ringGeo = new THREE.RingGeometry(1.15, 1.55, 32);

  for (const cp of chokepoints) {
    const p = getCoords(cp.lat, cp.lon, 0.012);
    positions.push(p.x, p.y, p.z);

    // Subtle surface pulse ring oriented tangent to globe surface
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#fb7185',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    const surfPos = getCoords(cp.lat, cp.lon, 0.008);
    ringMesh.position.set(surfPos.x, surfPos.y, surfPos.z);
    ringMesh.lookAt(surfPos.x * 2, surfPos.y * 2, surfPos.z * 2);
    group.add(ringMesh);
    pulseRings.push(ringMesh);

    // Tactical maritime corridor line
    for (let i = 0; i < cp.corridor.length - 1; i++) {
      const [lon1, lat1] = cp.corridor[i];
      const [lon2, lat2] = cp.corridor[i + 1];
      const c1 = getCoords(lat1, lon1, 0.008);
      const c2 = getCoords(lat2, lon2, 0.008);
      corridorPositions.push(c1.x, c1.y, c1.z, c2.x, c2.y, c2.z);
    }
  }

  // Corridor line segments
  if (corridorPositions.length > 0) {
    const corrGeo = new THREE.BufferGeometry();
    corrGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(corridorPositions, 3)
    );
    const corrMat = new THREE.LineBasicMaterial({
      color: '#fb7185',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    group.add(new THREE.LineSegments(corrGeo, corrMat));
  }

  // Reticle beacons
  const pointGeo = new THREE.BufferGeometry();
  pointGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const pointMat = new THREE.PointsMaterial({
    size: 18,
    sizeAttenuation: false,
    map: createMarkerTexture('chokepoint'),
    transparent: true,
    alphaTest: 0.04,
    depthWrite: false,
  });
  group.add(new THREE.Points(pointGeo, pointMat));

  return { group, pulseRings };
}

/**
 * Step 2 Ready Events Layer: renders WorldEvent[] pins colored by severity.
 * When events is empty (Step 1), returns an empty THREE.Group with zero overhead.
 */
export function buildEventsGroup(
  events: WorldEvent[],
  getCoords: CoordsResolver
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wm-layer-world-events';

  if (events.length === 0) return group;

  const positions: number[] = [];
  const colors: number[] = [];

  for (const ev of events) {
    const p = getCoords(ev.lat, ev.lon, 0.015);
    positions.push(p.x, p.y, p.z);
    const c = new THREE.Color(SEVERITY_COLORS[ev.severity] ?? '#38bdf8');
    colors.push(c.r, c.g, c.b);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 20,
    sizeAttenuation: false,
    vertexColors: true,
    map: createMarkerTexture('event'),
    transparent: true,
    alphaTest: 0.05,
    depthWrite: false,
  });

  group.add(new THREE.Points(geometry, material));
  return group;
}

export function disposeGroup(group: THREE.Group | null): void {
  if (!group) return;
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
      obj.geometry.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        if ('map' in mat && mat.map instanceof THREE.Texture) {
          mat.map.dispose();
        }
        mat.dispose();
      }
    }
  });
}
