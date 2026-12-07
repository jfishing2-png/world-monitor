import { ChevronDown, ChevronLeft, ChevronRight, Radio } from 'lucide-react';
import type { WorldEvent } from '../types/worldEvent';

interface LiveFeedPanelProps {
  events: WorldEvent[];
  isOpen: boolean;
  isMobile: boolean;
  onToggleOpen: () => void;
}

export function LiveFeedPanel({
  events,
  isOpen,
  isMobile,
  onToggleOpen,
}: LiveFeedPanelProps) {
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
        </button>
      </aside>
    );
  }

  return (
    <aside
      className={`panel panel-right ${isMobile ? 'is-mobile-sheet' : ''}`}
      aria-label="Live Feed — coming in Step 2"
    >
      {isMobile && <div className="sheet-grabber" aria-hidden="true" />}
      <div className="panel-header">
        <div className="panel-title-wrap">
          <Radio size={14} className="panel-header-icon" aria-hidden="true" />
          <h2 className="panel-title">Live Feed — coming in Step 2</h2>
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

      <div className="feed-empty-body">
        {events.length === 0 ? (
          <div className="feed-standby">
            <div className="feed-standby-icon" aria-hidden="true">
              <Radio size={20} strokeWidth={1.5} />
            </div>
            <p className="feed-standby-title">Event stream standby</p>
            <p className="feed-standby-copy">
              Timestamped breaking-news events will stream here and plot onto the
              globe&apos;s Events layer in Step 2.
            </p>
            <div className="feed-schema-note">
              <span className="feed-schema-label">Events layer</span>
              <span className="feed-schema-status">0 events · ready</span>
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
