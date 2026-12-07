import { useEffect, useRef } from 'react';
import Globe, { type GlobeInstance } from 'globe.gl';
import * as THREE from 'three';
import type {
  CameraTarget,
  CountryFeature,
  CountryProperties,
  GeoDataset,
  SelectedFeature,
} from '../types/geo';
import type { LayerVisibility } from '../types/layers';
import type { WorldEvent } from '../types/worldEvent';
import {
  buildCapitalsGroup,
  buildChokepointsGroup,
  buildEventsGroup,
  buildMajorCitiesGroups,
  buildMountainRangesGroup,
  buildPeaksGroup,
  buildRiversGroup,
  disposeGroup,
} from './layerBuilders';
import {
  precomputeLabelPositions,
  renderLabelsOverlay,
  type PrecomputedLabelData,
  type ProjectedHitTarget,
} from './labelRenderer';

interface WorldGlobeProps {
  data: GeoDataset | null;
  layers: LayerVisibility;
  events: WorldEvent[];
  autoRotate: boolean;
  cameraTarget: CameraTarget | null;
  selectedFeature: SelectedFeature | null;
  onUserInteract: () => void;
  onHoverCountry: (country: CountryProperties | null) => void;
  onHoverMarker: (feature: SelectedFeature | null) => void;
  onSelectFeature: (feature: SelectedFeature | null) => void;
  onCursorTelemetry: (coords: { lat: number; lon: number } | null, altitude: number) => void;
}

interface GlobeTaggedObject extends THREE.Object3D {
  __globeObjType?: string;
}

interface ManagedLayerGroups {
  rivers: THREE.Group;
  mountainRanges: THREE.Group;
  capitals: THREE.Group;
  majorCitiesNonCap: THREE.Group;
  majorCitiesBigCap: THREE.Group;
  peaks: THREE.Group;
  chokepoints: THREE.Group;
  chokepointRings: THREE.Mesh[];
}

function getFeatureId(feature: SelectedFeature | null): string | null {
  if (!feature) return null;
  return feature.data.id;
}

export function WorldGlobe({
  data,
  layers,
  events,
  autoRotate,
  cameraTarget,
  selectedFeature,
  onUserInteract,
  onHoverCountry,
  onHoverMarker,
  onSelectFeature,
  onCursorTelemetry,
}: WorldGlobeProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const canvasOverlayRef = useRef<HTMLCanvasElement | null>(null);
  const globeRef = useRef<GlobeInstance | null>(null);

  const layersRef = useRef<LayerVisibility>(layers);
  const eventsRef = useRef<WorldEvent[]>(events);
  const selectedFeatureRef = useRef<SelectedFeature | null>(selectedFeature);

  const hoveredCountryRef = useRef<CountryFeature | null>(null);
  const hoveredMarkerRef = useRef<SelectedFeature | null>(null);

  const groupsRef = useRef<ManagedLayerGroups | null>(null);
  const eventsGroupRef = useRef<THREE.Group | null>(null);
  const precomputedRef = useRef<PrecomputedLabelData | null>(null);
  const hitTargetsRef = useRef<ProjectedHitTarget[]>([]);

  const texturesRef = useRef<{
    dark: THREE.Texture;
    relief: THREE.Texture;
    bump: THREE.Texture;
  } | null>(null);
  const surfaceMatRef = useRef<THREE.MeshPhongMaterial | null>(null);
  const prevReliefRef = useRef<boolean>(layers.elevationRelief);

  // Keep latest callbacks accessible without re-mounting WebGL context
  const callbacksRef = useRef({
    onUserInteract,
    onHoverCountry,
    onHoverMarker,
    onSelectFeature,
    onCursorTelemetry,
  });

  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  useEffect(() => {
    eventsRef.current = events;
  }, [events]);

  useEffect(() => {
    selectedFeatureRef.current = selectedFeature;
  }, [selectedFeature]);

  useEffect(() => {
    callbacksRef.current = {
      onUserInteract,
      onHoverCountry,
      onHoverMarker,
      onSelectFeature,
      onCursorTelemetry,
    };
  }, [
    onUserInteract,
    onHoverCountry,
    onHoverMarker,
    onSelectFeature,
    onCursorTelemetry,
  ]);

  // Helper to apply polygon colors cleanly without re-triangulating geometry
  const applyPolygonColors = (globe: GlobeInstance) => {
    const relief = layersRef.current.elevationRelief;
    const hovered = hoveredCountryRef.current;

    globe
      .polygonCapColor((feat) => {
        const isHovered = feat === hovered;
        if (relief) {
          return isHovered ? 'rgba(56, 189, 248, 0.24)' : 'rgba(10, 16, 26, 0.02)';
        }
        return isHovered ? 'rgba(56, 189, 248, 0.28)' : 'rgba(14, 24, 38, 0.42)';
      })
      .polygonStrokeColor((feat) => {
        const isHovered = feat === hovered;
        if (isHovered) return 'rgba(125, 211, 252, 0.98)';
        return relief ? 'rgba(241, 245, 249, 0.48)' : 'rgba(100, 142, 180, 0.56)';
      });
  };

  // 1. Mount & configure globe.gl once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const base = import.meta.env.BASE_URL.replace(/\/$/, '');
    const loader = new THREE.TextureLoader();

    const darkTex = loader.load(`${base}/data/textures/earth-dark.jpg`);
    darkTex.colorSpace = THREE.SRGBColorSpace;
    const reliefTex = loader.load(`${base}/data/textures/earth-hypsometric-relief.jpg`);
    reliefTex.colorSpace = THREE.SRGBColorSpace;
    const bumpTex = loader.load(`${base}/data/textures/earth-topology.png`);

    texturesRef.current = { dark: darkTex, relief: reliefTex, bump: bumpTex };

    const isRelief = layersRef.current.elevationRelief;
    const surfaceMat = new THREE.MeshPhongMaterial({
      color: new THREE.Color(isRelief ? '#ffffff' : '#bfd6ec'),
      map: isRelief ? reliefTex : darkTex,
      bumpMap: bumpTex,
      bumpScale: isRelief ? 5.5 : 2.4,
      specular: new THREE.Color('#1e293b'),
      shininess: isRelief ? 6 : 12,
    });
    surfaceMatRef.current = surfaceMat;

    const globe = new Globe(container, {
      animateIn: false,
      rendererConfig: {
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      },
    });

    globe
      .width(container.clientWidth)
      .height(container.clientHeight)
      .backgroundColor('rgba(0,0,0,0)')
      .globeMaterial(surfaceMat)
      .showAtmosphere(true)
      .atmosphereColor('#38bdf8')
      .atmosphereAltitude(0.18)
      .showGraticules(layersRef.current.graticule)
      .polygonsTransitionDuration(0)
      .polygonAltitude(0.003)
      .polygonSideColor(() => 'rgba(56, 189, 248, 0.08)')
      .polygonCapCurvatureResolution(4)
      .onPolygonHover((poly) => {
        if (!layersRef.current.countries) {
          if (hoveredCountryRef.current) {
            hoveredCountryRef.current = null;
            callbacksRef.current.onHoverCountry(null);
          }
          return;
        }
        const feature = (poly as CountryFeature | null) ?? null;
        if (hoveredCountryRef.current === feature) return;
        hoveredCountryRef.current = feature;
        applyPolygonColors(globe);
        callbacksRef.current.onHoverCountry(feature ? feature.properties : null);
      });

    // Balanced lighting so both dark theme & hypsometric relief read clearly on all hemispheres
    const ambient = new THREE.AmbientLight(0xe2e8f0, 1.85);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
    keyLight.position.set(160, 110, 180);
    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    rimLight.position.set(-180, -80, -140);
    globe.lights([ambient, keyLight, rimLight]);

    // Configure OrbitControls for silky smooth rotation, zoom & pan
    const controls = globe.controls();
    const radius = globe.getGlobeRadius();
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = true;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.85;
    controls.minDistance = radius * 1.14;
    controls.maxDistance = radius * 5.6;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.35;

    // Starting view centered near Middle East / Europe / Africa (fit full globe width on portrait mobile)
    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    const initialAltitude = aspect < 0.7 ? 3.55 : aspect < 0.9 ? 2.85 : 2.15;
    globe.pointOfView({ lat: 24, lng: 34, altitude: initialAltitude }, 0);

    globeRef.current = globe;

    // Pause auto-rotate on any direct user pointer / wheel interaction
    let pointerDownPos: { x: number; y: number } | null = null;
    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      callbacksRef.current.onUserInteract();
    };
    const handleWheel = () => {
      callbacksRef.current.onUserInteract();
    };
    const handleTouchStart = () => {
      callbacksRef.current.onUserInteract();
    };

    // Hit-test screen-space markers on hover & click + track cursor coordinates
    let lastTelemetryTs = 0;
    const findHitTarget = (clientX: number, clientY: number): ProjectedHitTarget | null => {
      const rect = container.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      let best: ProjectedHitTarget | null = null;
      let bestDist = Infinity;
      for (const t of hitTargetsRef.current) {
        const dx = x - t.x;
        const dy = y - t.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= t.radius) {
          if (
            !best ||
            t.priority > best.priority ||
            (t.priority === best.priority && dist < bestDist)
          ) {
            best = t;
            bestDist = dist;
          }
        }
      }
      return best;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const hit = findHitTarget(e.clientX, e.clientY);
      const prevId = getFeatureId(hoveredMarkerRef.current);
      const nextId = getFeatureId(hit ? hit.feature : null);

      if (prevId !== nextId) {
        hoveredMarkerRef.current = hit ? hit.feature : null;
        callbacksRef.current.onHoverMarker(hoveredMarkerRef.current);
      }

      container.style.cursor = hit
        ? 'pointer'
        : hoveredCountryRef.current
          ? 'grab'
          : 'grab';

      const now = performance.now();
      if (now - lastTelemetryTs > 45) {
        lastTelemetryTs = now;
        const geo = globe.toGlobeCoords(x, y);
        const camDist = globe.camera().position.length();
        const alt = Math.max(0.05, (camDist - radius) / radius);
        callbacksRef.current.onCursorTelemetry(
          geo ? { lat: geo.lat, lon: geo.lng } : null,
          alt
        );
      }
    };

    const handlePointerLeave = () => {
      if (hoveredMarkerRef.current) {
        hoveredMarkerRef.current = null;
        callbacksRef.current.onHoverMarker(null);
      }
      const camDist = globe.camera().position.length();
      const alt = Math.max(0.05, (camDist - radius) / radius);
      callbacksRef.current.onCursorTelemetry(null, alt);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      pointerDownPos = null;
      if (moved > 5) return; // Dragging the globe, not clicking

      const hit = findHitTarget(e.clientX, e.clientY);
      if (hit) {
        callbacksRef.current.onSelectFeature(hit.feature);
        const coords =
          hit.feature.kind === 'city'
            ? { lat: hit.feature.data.lat, lng: hit.feature.data.lon, alt: 0.95 }
            : hit.feature.kind === 'peak'
              ? { lat: hit.feature.data.lat, lng: hit.feature.data.lon, alt: 0.9 }
              : hit.feature.kind === 'chokepoint'
                ? { lat: hit.feature.data.lat, lng: hit.feature.data.lon, alt: 0.85 }
                : hit.feature.kind === 'event'
                  ? { lat: hit.feature.data.lat, lng: hit.feature.data.lon, alt: 0.9 }
                  : null;
        if (coords) {
          globe.pointOfView(
            { lat: coords.lat, lng: coords.lng, altitude: coords.alt },
            950
          );
        }
      } else if (selectedFeatureRef.current) {
        callbacksRef.current.onSelectFeature(null);
      }
    };

    container.addEventListener('pointerdown', handlePointerDown);
    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerup', handlePointerUp);
    container.addEventListener('pointerleave', handlePointerLeave);
    container.addEventListener('wheel', handleWheel, { passive: true });
    container.addEventListener('touchstart', handleTouchStart, { passive: true });

    // Resize observer keeps WebGL canvas & 2D label canvas crisp
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      globe.width(container.clientWidth).height(container.clientHeight);
    });
    resizeObserver.observe(container);

    // Synced RAF loop for HiDPI label overlay + subtle chokepoint pulse rings
    let rafId = 0;
    const tick = (timeMs: number) => {
      rafId = requestAnimationFrame(tick);

      // Gentle chokepoint tactical beacon pulse
      const grp = groupsRef.current;
      if (grp && grp.chokepoints.visible) {
        const phase = (timeMs % 3200) / 3200;
        const scale = 1 + phase * 1.15;
        const opacity = (1 - phase) * 0.55;
        for (const ring of grp.chokepointRings) {
          ring.scale.set(scale, scale, 1);
          const mat = ring.material as THREE.MeshBasicMaterial;
          mat.opacity = opacity;
        }
      }

      const overlay = canvasOverlayRef.current;
      const pre = precomputedRef.current;
      if (overlay && pre) {
        hitTargetsRef.current = renderLabelsOverlay({
          canvas: overlay,
          camera: globe.camera(),
          globeRadius: radius,
          layers: layersRef.current,
          precomputed: pre,
          events: eventsRef.current,
          getCoords: (lat, lng, alt) => globe.getCoords(lat, lng, alt),
          selectedId: getFeatureId(selectedFeatureRef.current),
          hoveredId: getFeatureId(hoveredMarkerRef.current),
        });
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      container.removeEventListener('pointerdown', handlePointerDown);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerup', handlePointerUp);
      container.removeEventListener('pointerleave', handlePointerLeave);
      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('touchstart', handleTouchStart);

      if (groupsRef.current) {
        const scene = globe.scene();
        const g = groupsRef.current;
        [
          g.rivers,
          g.mountainRanges,
          g.capitals,
          g.majorCitiesNonCap,
          g.majorCitiesBigCap,
          g.peaks,
          g.chokepoints,
        ].forEach((layerGroup) => {
          scene.remove(layerGroup);
          disposeGroup(layerGroup);
        });
        groupsRef.current = null;
      }

      if (eventsGroupRef.current) {
        globe.scene().remove(eventsGroupRef.current);
        disposeGroup(eventsGroupRef.current);
        eventsGroupRef.current = null;
      }

      darkTex.dispose();
      reliefTex.dispose();
      bumpTex.dispose();
      surfaceMat.dispose();
      texturesRef.current = null;
      surfaceMatRef.current = null;

      globe._destructor();
      globeRef.current = null;
      container.innerHTML = '';
    };
  }, []);

  // 2. Build Three.js vector/marker layers & load countries once data resolves
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || !data) return;

    const getCoords = (lat: number, lng: number, alt?: number) =>
      globe.getCoords(lat, lng, alt);

    // Load country polygons once
    globe.polygonsData(data.countries);
    applyPolygonColors(globe);

    // Sync initial Countries visibility after polygonsData attaches meshes
    requestAnimationFrame(() => {
      if (!globeRef.current) return;
      globeRef.current.scene().traverse((obj) => {
        if ((obj as GlobeTaggedObject).__globeObjType === 'polygon') {
          obj.visible = layersRef.current.countries;
        }
      });
    });

    // Build dedicated Three.js groups for zero-lag toggling
    const rivers = buildRiversGroup(data.rivers, getCoords);
    const mountainRanges = buildMountainRangesGroup(data.mountainRanges, getCoords);
    const capitals = buildCapitalsGroup(data.capitals, getCoords);
    const { nonCapitalGroup, capitalFallbackGroup } = buildMajorCitiesGroups(
      data.majorCities,
      getCoords
    );
    const peaks = buildPeaksGroup(data.peaks, getCoords);
    const { group: chokepoints, pulseRings } = buildChokepointsGroup(
      data.chokepoints,
      getCoords
    );

    const cur = layersRef.current;
    rivers.visible = cur.rivers;
    mountainRanges.visible = cur.mountainRanges;
    capitals.visible = cur.capitals;
    nonCapitalGroup.visible = cur.majorCities;
    capitalFallbackGroup.visible = cur.majorCities && !cur.capitals;
    peaks.visible = cur.peaks;
    chokepoints.visible = cur.chokepoints;

    const scene = globe.scene();
    scene.add(
      rivers,
      mountainRanges,
      capitals,
      nonCapitalGroup,
      capitalFallbackGroup,
      peaks,
      chokepoints
    );

    groupsRef.current = {
      rivers,
      mountainRanges,
      capitals,
      majorCitiesNonCap: nonCapitalGroup,
      majorCitiesBigCap: capitalFallbackGroup,
      peaks,
      chokepoints,
      chokepointRings: pulseRings,
    };

    precomputedRef.current = precomputeLabelPositions(data, getCoords);

    return () => {
      if (!globeRef.current) return;
      const sc = globeRef.current.scene();
      [
        rivers,
        mountainRanges,
        capitals,
        nonCapitalGroup,
        capitalFallbackGroup,
        peaks,
        chokepoints,
      ].forEach((grp) => {
        sc.remove(grp);
        disposeGroup(grp);
      });
      groupsRef.current = null;
      precomputedRef.current = null;
    };
  }, [data]);

  // 3. Instant zero-lag visibility & texture updates when any layer toggles
  useEffect(() => {
    layersRef.current = layers;
    const globe = globeRef.current;
    if (!globe) return;

    // Graticule toggle
    globe.showGraticules(layers.graticule);

    // Countries visibility toggle without re-triangulating polygons
    globe.scene().traverse((obj) => {
      if ((obj as GlobeTaggedObject).__globeObjType === 'polygon') {
        obj.visible = layers.countries;
      }
    });
    if (!layers.countries && hoveredCountryRef.current) {
      hoveredCountryRef.current = null;
      callbacksRef.current.onHoverCountry(null);
    }

    // Dedicated Three.js group visibility toggles (0.01ms each!)
    const grp = groupsRef.current;
    if (grp) {
      grp.rivers.visible = layers.rivers;
      grp.mountainRanges.visible = layers.mountainRanges;
      grp.capitals.visible = layers.capitals;
      grp.majorCitiesNonCap.visible = layers.majorCities;
      grp.majorCitiesBigCap.visible = layers.majorCities && !layers.capitals;
      grp.peaks.visible = layers.peaks;
      grp.chokepoints.visible = layers.chokepoints;
    }

    // Elevation Relief texture swap + polygon opacity adjustment (only when relief mode changes)
    if (prevReliefRef.current !== layers.elevationRelief) {
      prevReliefRef.current = layers.elevationRelief;
      const tex = texturesRef.current;
      const mat = surfaceMatRef.current;
      if (tex && mat) {
        mat.map = layers.elevationRelief ? tex.relief : tex.dark;
        mat.color.set(layers.elevationRelief ? '#ffffff' : '#bfd6ec');
        mat.bumpScale = layers.elevationRelief ? 5.5 : 2.4;
        mat.shininess = layers.elevationRelief ? 6 : 12;
        mat.needsUpdate = true;
      }
      applyPolygonColors(globe);
    }
  }, [layers]);

  // 4. Step 2 ready: rebuild WorldEvents Three.js layer whenever events[] updates
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;

    const scene = globe.scene();
    if (eventsGroupRef.current) {
      scene.remove(eventsGroupRef.current);
      disposeGroup(eventsGroupRef.current);
      eventsGroupRef.current = null;
    }

    const nextGroup = buildEventsGroup(events, (lat, lng, alt) =>
      globe.getCoords(lat, lng, alt)
    );
    scene.add(nextGroup);
    eventsGroupRef.current = nextGroup;
  }, [events]);

  // 5. Sync auto-rotate control
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    globe.controls().autoRotate = autoRotate;
  }, [autoRotate]);

  // 6. Fly camera smoothly to search target or reset view
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || !cameraTarget) return;
    globe.pointOfView(
      {
        lat: cameraTarget.lat,
        lng: cameraTarget.lng,
        altitude: cameraTarget.altitude,
      },
      1050
    );
  }, [cameraTarget]);

  return (
    <div className="globe-viewport" aria-label="Interactive 3D Earth Globe">
      <div ref={mountRef} className="globe-webgl-mount" />
      <canvas ref={canvasOverlayRef} className="globe-label-canvas" />
    </div>
  );
}
