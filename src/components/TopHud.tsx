import { Compass, Pause, Play, RotateCcw } from 'lucide-react';
import { formatLatLon } from '../globe/geoMath';

interface TopHudProps {
  cursorCoords: { lat: number; lon: number } | null;
  cameraAltitude: number;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  onResetView: () => void;
}

export function TopHud({
  cursorCoords,
  cameraAltitude,
  autoRotate,
  onToggleAutoRotate,
  onResetView,
}: TopHudProps) {
  const approxKm = Math.round(cameraAltitude * 6371);

  return (
    <header className="top-hud" role="banner">
      <div className="top-hud-brand">
        <Compass className="brand-icon" size={16} strokeWidth={1.9} aria-hidden="true" />
        <h1 className="brand-title">WORLD MONITOR</h1>
        <span className="brand-divider" aria-hidden="true" />
        <span className="brand-subtitle">GLOBAL GEOGRAPHY</span>
      </div>

      <div className="top-hud-controls">
        <div className="telemetry-readout" aria-label="Cursor coordinates and orbital altitude">
          <span className="telemetry-coords">
            {cursorCoords ? formatLatLon(cursorCoords.lat, cursorCoords.lon) : '——.——°  ——.——°'}
          </span>
          <span className="telemetry-sep" aria-hidden="true">·</span>
          <span className="telemetry-alt">ALT {approxKm.toLocaleString()} km</span>
        </div>

        <div className="hud-button-group">
          <button
            id="btn-toggle-autorotate"
            type="button"
            className={`hud-btn ${autoRotate ? 'is-active' : ''}`}
            onClick={onToggleAutoRotate}
            title={autoRotate ? 'Pause globe rotation' : 'Resume slow auto-rotation'}
            aria-pressed={autoRotate}
          >
            {autoRotate ? <Pause size={13} /> : <Play size={13} />}
            <span>{autoRotate ? 'Orbiting' : 'Paused'}</span>
          </button>

          <button
            id="btn-reset-view"
            type="button"
            className="hud-btn"
            onClick={onResetView}
            title="Reset globe camera"
          >
            <RotateCcw size={13} />
            <span className="sr-only-sm">Reset</span>
          </button>
        </div>
      </div>
    </header>
  );
}
