import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { SEVERITY_COLORS, type WorldEvent } from '../types/worldEvent';
import { formatRelativeTime } from '../globe/geoMath';

const ROTATION_INTERVAL_MS = 6_000;
const CRITICAL_RECENCY_MS = 60 * 60 * 1000;

interface EmergencyTickerProps {
  events: WorldEvent[];
  onSelectEvent: (event: WorldEvent) => void;
  onDismiss: () => void;
}

function isTelegramEvent(event: WorldEvent): boolean {
  return (
    event.id.startsWith('tg-') ||
    event.source.trim().toLowerCase().startsWith('telegram')
  );
}

export function EmergencyTicker({
  events,
  onSelectEvent,
  onDismiss,
}: EmergencyTickerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (events.length <= 1 || paused) return;
    const id = window.setInterval(() => {
      setActiveIndex((idx) => (idx + 1) % events.length);
    }, ROTATION_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [events.length, paused]);

  useEffect(() => {
    if (events.length === 0) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, [events.length]);

  if (events.length === 0) return null;

  const safeIndex = activeIndex % events.length;
  const current = events[safeIndex];

  const hasRecentCritical = events.some((ev) => {
    if (ev.severity !== 'critical') return false;
    const ts = Date.parse(ev.timestamp);
    return Number.isFinite(ts) && nowMs - ts < CRITICAL_RECENCY_MS;
  });

  const severityColor = hasRecentCritical
    ? SEVERITY_COLORS.critical
    : (SEVERITY_COLORS[current.severity] ?? SEVERITY_COLORS.high);
  const telegram = isTelegramEvent(current);
  const relTime = formatRelativeTime(current.timestamp, nowMs);

  return (
    <section
      id="emergency-ticker"
      className={`emergency-ticker ${hasRecentCritical ? 'is-critical' : ''}`}
      aria-label="Emergency alerts ticker"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
    >
      <div className="ticker-track" aria-live="polite" aria-atomic="true">
        <button
          key={current.id}
          type="button"
          className="ticker-item-btn"
          onClick={() => onSelectEvent(current)}
          title={
            telegram
              ? `${current.source} — ${current.title}`
              : `${current.source}: ${current.title}`
          }
        >
          <span
            className="ticker-severity-chip"
            style={{
              color: severityColor,
              backgroundColor: `${severityColor}22`,
              borderColor: `${severityColor}55`,
            }}
          >
            <span
              className="ticker-severity-dot"
              style={{ backgroundColor: severityColor }}
              aria-hidden="true"
            />
            <span>{current.severity.toUpperCase()}</span>
          </span>

          <span className="ticker-content">
            {telegram ? (
              <>
                <span className="ticker-source">{current.source}</span>
                <span className="ticker-dash"> — </span>
                <span className="ticker-title">{current.title}</span>
              </>
            ) : (
              <>
                <span className="ticker-source">{current.source}</span>
                <span className="ticker-sep" aria-hidden="true">·</span>
                <span className="ticker-title">{current.title}</span>
              </>
            )}
          </span>

          {relTime && (
            <time
              className="ticker-time"
              dateTime={current.timestamp}
            >
              {relTime}
            </time>
          )}
        </button>
      </div>

      <div className="ticker-controls">
        {events.length > 1 && (
          <span className="ticker-counter" aria-label={`Alert ${safeIndex + 1} of ${events.length}`}>
            {safeIndex + 1}/{events.length}
          </span>
        )}
        <button
          id="btn-close-ticker"
          type="button"
          className="ticker-close-btn"
          onClick={onDismiss}
          title="Hide alerts ticker"
          aria-label="Hide alerts ticker"
        >
          <X size={13} />
        </button>
      </div>
    </section>
  );
}
