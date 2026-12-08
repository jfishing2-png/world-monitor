# World Monitor — Step 4 Prompt: Military air layer

Paste-ready prompt for Antigravity (Gemini Neon). Server side is already
live: the VPS publishes /data/planes.json (military ADS-B via adsb.lol,
refreshed every minute, pre-classified).

---

Step 4: add a live military aircraft layer to World Monitor. Work on top
of the current main branch — do not undo the mobile bottom-sheet layout,
the Wikipedia links, the Step 2 RSS wiring, or the Step 3 emergency
ticker.

The server publishes /data/planes.json (same origin, refreshed every
minute). Bare JSON array; each item: id (ADS-B hex), callsign (may be
null), type (ICAO designator), typeName (human label), class — one of
"c2" (battlefield control & ISR: AWACS, Hawkeye, JSTARS, RC-135, E-6,
U-2, Global Hawk, P-8), "tanker", or "other" — lat, lon, altFt (null
when onGround is true), onGround, speedKt, heading, reg.

Changes:

1. New type in src/types/worldEvent.ts (or a new src/types/aircraft.ts):
   Aircraft matching the shape above.

2. src/App.tsx — fetch /data/planes.json on load and poll every 30
   seconds (same defensive pattern as the event streams: validate,
   keep last good data on failure, no error UI, no console errors).
   Store in its own state, separate from events.

3. New layer toggle "Military Air" in the existing layers panel,
   default ON, label shows the live count, e.g. "Military Air (144)".
   When off, no aircraft render and polling can pause.

4. Render aircraft on the globe as points (use the globe.gl points
   layer or a comparable built-in — no custom shaders):
   - Color by class: c2 = violet #a855f7, tanker = amber #f59e0b,
     other = pale slate #cbd5e1.
   - C2 points render ~1.6x the radius of the others — battlefield
     control aircraft must stand out at a glance.
   - Point altitude from altFt (scale sensibly; on-ground aircraft at
     surface, rendered dimmer).
   - Add the three classes to the map legend with their colors and
     counts.

5. Clicking an aircraft selects it through the existing selectedFeature
   state with {kind: 'aircraft', data} and the FeatureInspector shows:
   callsign (or "No callsign"), typeName + type code, class label
   ("Battlefield control / ISR", "Tanker", "Military"), altitude in
   feet (or "On ground"), speed in knots, heading in degrees, and
   registration when present. No fly-to needed on click (they move);
   do not chase the aircraft.

Quality bar: npm run build passes, no console errors, globe stays
smooth with ~1,000 aircraft points, and all Step 1–3 features (layers,
search, Wikipedia links, live feeds, ticker, mobile sheets) still work.
Commit and push to main when done.
