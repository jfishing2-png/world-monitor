import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  Radio,
} from 'lucide-react';
import { SEVERITY_COLORS, type WorldEvent } from '../types/worldEvent';
import { formatRelativeTime } from '../globe/geoMath';

interface LiveFeedPanelProps {
  events: WorldEvent[];
  lastUpdatedAt: number | null;
  selectedEventId: string | null;
  isOpen: boolean;
  isMobile: boolean;
  onToggleOpen: () => void;
  onSelectEvent: (event: WorldEvent) => void;
}

function getEventTimestampMs(event: WorldEvent): number {
  const parsed = Date.parse(event.timestamp);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}

export function LiveFeedPanel({
  events,
  lastUpdatedAt,
  selectedEventId,
  isOpen,
  isMobile,
  onToggleOpen,
  onSelectEvent,
}: LiveFeedPanelProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isOpen || (events.length === 0 && lastUpdatedAt === null)) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(id);
  }, [isOpen, events.length, lastUpdatedAt]);

  const effectiveNowMs = lastUpdatedAt !== null ? Math.max(nowMs, lastUpdatedAt) : nowMs;

  const sortedEvents = useMemo(() => {
    return events
      .map((event, idx) => ({ event, idx, ts: getEventTimestampMs(event) }))
      .sort((a, b) => b.ts - a.ts || a.idx - b.idx)
      .map((entry) => entry.event);
  }, [events]);

  const countLabel = `${events.length} ${events.length === 1 ? 'event' : 'events'}`;
  const updatedRel =
    lastUpdatedAt !== null ? formatRelativeTime(lastUpdatedAt, effectiveNowMs) : '';
  const statusText = updatedRel
    ? `${countLabel} · updated ${updatedRel}`
    : `${countLabel} · standby`;

  if (!isOpen) {
    return (
      <aside className="side-dock side-dock-right" aria-label="Live Feed">
        <button
          id="btn-expand-feed"
          type="button"
          className="dock-expand-btn"
          onClick={onToggleOpen}
          title="Open Live Feed panel"
        >
          <ChevronLeft size={14} className="dock-chevron-desktop" />
          <Radio size={14} />
          <span className="dock-label">Live Feed</span>
          {events.length > 0 && <span className="dock-count">{events.length}</span>}
        </button>
      </aside>
    );
  }

  return (
    <aside
      className={`panel panel-right ${isMobile ? 'is-mobile-sheet' : ''}`}
      aria-label="Live Feed"
    >
      {isMobile && <div className="sheet-grabber" aria-hidden="true" />}
      <div className="panel-header">
        <div className="panel-title-wrap">
          <Radio size={14} className="panel-header-icon" aria-hidden="true" />
          <h2 className="panel-title">Live Feed</h2>
        </div>
        <button
          id="btn-collapse-feed"
          type="button"
          className="icon-btn"
          onClick={onToggleOpen}
          title="Collapse live feed panel"
          aria-label="Collapse live feed panel"
        >
          {isMobile ? <ChevronDown size={16} /> : <ChevronRight size={15} />}
        </button>
      </div>

      <div className="feed-status-bar" role="status" aria-live="polite">
        <span
          className={`feed-status-dot ${events.length > 0 ? 'is-live' : ''}`}
          aria-hidden="true"
        />
        <span className="feed-status-text">{statusText}</span>
      </div>

      {sortedEvents.length === 0 ? (
        <div className="feed-empty-body">
          <div className="feed-standby">
            <div className="feed-standby-icon" aria-hidden="true">
              <Radio size={20} strokeWidth={1.5} />
            </div>
            <p className="feed-standby-title">Event stream standby</p>
            <p className="feed-standby-copy">
              Waiting for live RSS events. Incoming timestamped reports will stream
              here and plot onto the globe&apos;s Events layer.
            </p>
            <div className="feed-schema-note">
              <span className="feed-schema-label">Events layer</span>
              <span className="feed-schema-status">{statusText}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="panel-scroll feed-scroll">
          <ul className="feed-list" aria-label="Live world events">
            {sortedEvents.map((ev) => {
              const color = SEVERITY_COLORS[ev.severity] ?? '#38bdf8';
              const relTime = formatRelativeTime(ev.timestamp, effectiveNowMs);
              const isSelected = selectedEventId === ev.id;

              return (
                <li
                  key={ev.id}
                  className={`feed-item ${isSelected ? 'is-selected' : ''}`}
                >
                  <button
                    type="button"
                    className="feed-item-hit"
                    onClick={() => onSelectEvent(ev)}
                    aria-pressed={isSelected}
                  >
                    <div className="feed-item-top">
                      <span
                        className="feed-severity-chip"
                        style={{ color }}
                      >
                        <span
                          className="feed-severity-dot"
                          style={{ backgroundColor: color }}
                          aria-hidden="true"
                        />
                        <span>{ev.severity}</span>
                      </span>
                      {ev.placeName && (
                        <span className="feed-item-place" title={ev.placeName}>
                          <MapPin size={10} aria-hidden="true" />
                          <span>{ev.placeName}</span>
                        </span>
                      )}
                      {relTime && (
                        <time
                          className="feed-item-time"
                          dateTime={ev.timestamp}
                          title={ev.timestamp}
                        >
                          {relTime}
                        </time>
                      )}
                    </div>

                    <span className="feed-item-title">{ev.title}</span>

                    <div className="feed-item-meta">
                      <span className="feed-item-source">{ev.source}</span>
                      {ev.category && (
                        <>
                          <span className="feed-item-sep" aria-hidden="true">·</span>
                          <span className="feed-item-category">{ev.category}</span>
                        </>
                      )}
                    </div>
                  </button>

                  {ev.link && (
                    <a
                      href={ev.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="feed-item-link"
                      title={`Open article on ${ev.source}`}
                      aria-label={`Open article: ${ev.title}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </aside>
  );
}
