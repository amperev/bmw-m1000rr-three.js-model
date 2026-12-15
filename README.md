# BMW M 1000 RR (2025) in three.js

A procedural, fan-made three.js model of the 2025 BMW M 1000 RR with an animated exploded view.
Nothing is downloaded but three.js itself: every part is generated in the browser.

**Not affiliated with BMW.** Logos, sponsor text and race numbers are left off on purpose.

## Run it

ES modules need an HTTP server:

```bash
python3 -m http.server 8000
```

then open http://localhost:8000. Controls: orbit/zoom, view presets, Light White / Blackstorm liveries,
lights, steering, Explode/Assemble with a Spread slider and part labels.

## Layout

| File | Contents |
|------|----------|
| `index.html` | Page, UI dock, spec strip, import map (three 0.160 from jsDelivr) |
| `src/main.js` | Renderer, `RoomEnvironment` reflections via `PMREMGenerator`, lights, camera presets, exploded-view animation, labels, UI |
| `src/core.js` | Math helpers, the bike root group, exploded-view part registry |
| `src/dims.js` | Key dimensions (wheelbase, rake, trail, tyre radii, discs, rims, fork geometry) |
| `src/geom.js` | Geometry kit: lofts, spline sweeps, aerofoil sweep, lathe profiles, Bezier-filleted extrusions, fasteners |
| `src/surface.js` | The fairing surface (photo-traced nose profile, arc-length parametrisation) and `pskin` panels |
| `src/materials.js` | Canvas textures (livery graphics, carbon, tread, radiator, dash) and `MeshPhysicalMaterial`s |
| `src/wheels.js` | Wheels, tyres, discs, calipers, sprocket |
| `src/frontend.js` | Fork, triple clamps, clip-ons, controls, brake lines, front fender |
| `src/bodywork.js` | Nose fairing, screen, M Winglets, mirrors, dash, side and lower panels, tank cover, seat, tail, plate hanger |
| `src/chassis.js` | Frame, swingarm, shock, subframe, rearsets, chain |
| `src/engine.js` | Engine, covers, throttle bodies, radiator, oil cooler, airbox |
| `src/exhaust.js` | Headers, catalyst, pre-silencer, link pipe, silencer |
| `refs/` | Sources, measurements, and a script that downloads the BMW press photos |
| `tools/` | Headless review tools (Playwright): captures, photo overlays, silhouette diff |
| `review/` | Before/after orthographic captures and the geometry diff list |

## Geometry rules

- No `BoxGeometry`, `CylinderGeometry`, `SphereGeometry` or `TorusGeometry` anywhere in `src/`.
- `TubeGeometry` over `CatmullRomCurve3`: exhaust headers, link pipe, brake and clutch lines, subframe tubes,
  shock spring, mirror stalks, levers. Frame spars and swingarm beams use the same splines with a
  swept rounded-rectangle section (`sweep`).
- `LatheGeometry` from measured profiles: fork tubes, seals and caps, wheel rims, tyres, hubs, axles,
  engine covers, footpegs, bolts, silencer outlet, catalyst tube, steering head.
- Lofted superellipse/polygon sections and Bezier-filleted extrusions: fairings, tank cover, seat, tail,
  pre-silencer, silencer, radiators. Fairing panels are Bezier outlines bent onto the lofted fairing surface.
- M Winglets: a cambered NACA-style aerofoil swept along a Catmull-Rom spline with varying chord and twist.
- Lighting: `RoomEnvironment` prefiltered by `PMREMGenerator`, ACES tone mapping, PCF soft shadows.
  Paint, carbon, lacquered frame, fork tubes and calipers are `MeshPhysicalMaterial` with `clearcoat: 1.0`.

## Review loop

```bash
cd tools && npm install            # three 0.160.0 + playwright (Chromium)
bash ../refs/fetch_refs.sh         # reference photos into refs/photos/
node capture.js ortho ../review/current      # right, left, front, rear, top orthographic at 500 px/m
node capture.js photo ../review/current      # right ortho framed exactly like press photo P90572599
node capture.js mask ../review/current       # flat black silhouette, same frame
python3 silhouette.py ../refs/photos/side-right-1600.jpg ../review/current/mask-right.png ../review/current/silhouette-right.png
python3 compare.py ../refs/photos/side-right-1600.jpg ../review/current/photo-right.png ../review/current/compare-front.jpg 1.0 1.75 0.25 1.25
```

`review/DIFF.md` lists the 19 geometric and proportion errors found this way and what changed.
Silhouette IoU against the studio side photo went from 0.823 to 0.842.
