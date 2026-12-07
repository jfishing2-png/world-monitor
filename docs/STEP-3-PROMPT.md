# World Monitor — Step 3 Prompt: Telegram stream + emergency ticker

Paste-ready prompt for Antigravity (Gemini Neon). Server side is already
live: the VPS publishes a second event stream at /data/telegram.json
(Telegram public-channel posts, geocoded rules-first, refreshed every
minute), alongside the RSS stream at /data/events.json.

---

Step 3: add the Telegram stream and an emergency ticker to World Monitor.
Work on top of the current main branch — do not undo the mobile
bottom-sheet layout, the Wikipedia links, or the Step 2 RSS wiring.

The server now publishes a SECOND live stream at /data/telegram.json (same
origin, refreshed every minute). Same bare-array WorldEvent shape as
/data/events.json, with these fields: id (prefixed "tg-"), title, text
(full post text, up to ~600 chars), category, severity, timestamp,
source (e.g. "Telegram · OSINTdefender"), link (t.me post URL), lat, lon,
precision, placeName.

Changes:

1. src/types/worldEvent.ts — add optional field: text?: string.

2. src/App.tsx — fetch /data/telegram.json on the same load + 60-second
   poll cycle as events.json (same defensive validation; on failure keep
   last good data, no error UI, no console errors). Merge both streams
   into the single events state the globe and LiveFeedPanel already
   consume, deduped by id, sorted newest-first. If one stream fails the
   other must still load.

3. LiveFeedPanel — items from the Telegram stream show their full text in
   the FeatureInspector when selected (use the text field when present,
   fall back to title). Source labels render as provided in the data.

4. NEW: Emergency ticker component.
   - A slim bar fixed at the bottom of the screen (above the mobile
     bottom-sheets — it must not fight or cover them; on mobile it sits
     above the collapsed sheet handle).
   - Content: events with severity "high" or "critical" from BOTH
     streams, newest first, rotating one at a time every ~6 seconds with
     a subtle slide/fade. Each item shows: severity color chip, source
     name, and title. Telegram items are single-source OSINT — prefix
     their ticker text with the source exactly as given (e.g.
     "Telegram · OSINTdefender — <title>").
   - Styling: dark bar; when any "critical" event is under 1 hour old,
     the bar's left edge and chip go red and the bar gets a thin red top
     border. No flashing/blinking animations (respect
     prefers-reduced-motion).
   - Clicking a ticker item selects that event through the existing
     selectedFeature state and flies the globe to it (same mechanism as
     feed clicks from Step 2).
   - A small close button hides the ticker for the session; it reappears
     when a NEW high/critical event arrives that wasn't in the previous
     poll. If there are no high/critical events, the ticker is not
     rendered at all.

Quality bar: npm run build passes, no console errors, globe renders fine
with either stream empty or unreachable, and all Step 1/2 features
(layers, search, Wikipedia links, live RSS feed, mobile sheets) still
work. Commit and push to main when done.
