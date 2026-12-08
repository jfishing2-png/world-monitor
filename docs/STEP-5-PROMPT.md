# World Monitor — Step 5 Prompt: Remove event pins from the globe

Paste-ready prompt for Antigravity / OpenCode. Decision (Jason, Dec 8,
2026): news stories plotted where they take place isn't working — the
pins come off the globe. The news itself stays: the Live Feed panel and
the emergency ticker remain as text streams; they just no longer put
markers on the map or fly the globe anywhere.

Server side: no change. /data/events.json and /data/telegram.json keep
publishing for the panel and ticker.

---

Step 5: remove news event pins from the globe in World Monitor. Work on
top of the current main branch — do not undo the mobile bottom-sheet
layout, the Wikipedia links, the Step 3 emergency ticker, or the Step 4
Military Air layer.

Changes:

1. The globe no longer renders event markers of any kind: no points,
   pins, rings, or heat spots for items from /data/events.json or
   /data/telegram.json. Remove the event layer from the globe rendering
   entirely (including any event-related layer toggle in the layers
   panel). The Military Air layer and all geography layers (countries,
   capitals, cities, rivers, peaks, chokepoints, graticule) are
   untouched.

2. LiveFeedPanel stays and keeps working as a pure news list: both
   streams still load and poll as before, merged, deduped, newest
   first, with severity chips, source, relative time, and placeName
   shown as text. Clicking an item still selects it and shows its
   details (including Telegram full text) in the FeatureInspector —
   but it must NOT fly the globe to the event or highlight anything on
   the map. Remove the fly-to behavior for events everywhere it exists
   (panel clicks and ticker clicks included).

3. Emergency ticker stays as-is (rotation, severity styling, dismiss
   and reappear behavior), except clicking a ticker item now just
   selects the event in the inspector like a panel click — no globe
   movement.

4. Event data types, fetching, and validation stay in place — only the
   map rendering and fly-to go away. Clean up any now-unused
   event-rendering code and props rather than leaving dead code.

Quality bar: npm run build passes, no console errors, no dead
event-layer toggle in the UI, and all other features (geography layers,
search with fly-to for places, Wikipedia links, Military Air, feeds,
ticker, mobile sheets) still work. Commit and push to main when done.
