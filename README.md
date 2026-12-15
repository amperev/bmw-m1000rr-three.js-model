# BMW M 1000 RR (2025): 3D configurator

A fan-made, configurator-style 3D model of the 2025 BMW M 1000 RR. The site in `public/` is plain static
HTML + Google's `<model-viewer>` (no build step, no three.js code of our own) and runs locally.

## Open it locally

```bash
python3 serve.py
```

(Windows: `py serve.py`.) It serves `public/` at http://127.0.0.1:8000 (the next free port if that one is taken) and
opens your browser; stop it with Ctrl+C. Python 3 standard library only: nothing to install, no internet needed, as the
viewer, decoder and model are all in `public/`. Options: `--port 9000`, `--no-browser`, `--three` (the original three.js
viewer from the repo root).

Opening `public/index.html` by double-click does not work: browsers block a `file://` page from loading the model,
so the page then shows the command above. Any static server pointed at `public/` works as well.

**Not affiliated with BMW.** Logos, sponsor text and race numbers are left off on purpose.

## The website (`public/`)

| File | Contents |
|------|----------|
| `public/index.html` | Page, `<model-viewer>` (4.4.0, self-hosted in `public/vendor/`), hotspots, control dock, spec grid |
| `public/app.js` | Liveries (`variantName`), Explode toggle + Spread slider scrubbing the baked `Explode` clip, camera presets, auto-rotate, hotspots that travel with their assemblies |
| `public/style.css` | Dark studio styling; ≥44 px controls, `aria-pressed`, focus rings, reduced motion, mobile layout under 700 px |
| `public/m1000rr.glb` | The model: Draco geometry, WebP textures, `KHR_materials_variants` ("Light white", "Blackstorm"), animation "Explode" (60 frames @ 24 fps) |
| `public/parts.json` | Per-assembly explode offset, delay, origin and label anchor/normal (hotspot positions) |
| `public/draco/` | Self-hosted Draco decoder so the model never depends on gstatic |


## The asset pipeline (`build.sh`)

```
src/*.js (traced procedural geometry) --tools/export_glb.js--> build/raw/raw.glb + parts.json + livery PNGs
   --blender/build_and_export.py (headless bpy 5.3)--> build/m1000rr_blender.glb  (+ Cycles renders)
   --tools/finalize.mjs (glTF-Transform)--> public/m1000rr.glb + public/parts.json
```

1. `tools/export_glb.js` builds the photo-traced model in headless Chromium and exports it with `GLTFExporter`
   (one node per exploded assembly, material names = keys of `M`, explode metadata as extras).
2. `blender/` (run with `blender --background --factory-startup --python` or the `bpy` wheel):
   `materials.py` (Coat/Transmission, vertex colours), mesh join per assembly (411 → 132 primitives),
   `explode.py` (bakes the 60-frame Explode animation), glTF export, `render.py` (Cycles CPU + OpenImageDenoise,
   24 samples: `side.png`, `front.png`, `three_quarter.png`, `engine_exhaust_closeup.png` in `review/blender/`).
   Native modules then replace imported assemblies by part name (`lib.replace_part`), built from Blender
   primitives the project rules allow: Bezier curves with per-point radius and round bevel (sweeps), `bmesh` spin
   (lathes, 6-step spins for hex nuts and bolts), Sub-D cages with edge creases (lofts), Bevel and Boolean modifiers:
   - `blender/engine_exhaust.py`: 4-2-1 titanium headers with heat tint, collector, catalyst, pre-silencer box,
     link pipe, hex silencer with carbon cap (`headers`, `presil`, `can`); engine castings, ShiftCam cover with coil
     caps, fins, covers and throttle bodies (`engine`)
   - `blender/wheels_brakes.py`: tyres, carbon rims, split 5-spoke carbon spokes, Boolean-drilled 320/220 mm discs,
     carriers, bobbins, sprocket (`fwheel`, `rwheel`)
   - `blender/front.py`: fork, clip-ons, levers, carbon fender, radial calipers, NACA-section M winglets
   - `blender/surface.py` + `blender/fairings.py`: the traced fairing surface ported from `src/surface.js`; nose with
     angular headlights, side and lower panels, belly pan, tank, seat, tail, plate, hugger
   - `blender/chassis.py`: frame spars and swingarm swept along splines, shock, subframe, rearsets, chain
   - `blender/cockpit.py`: windscreen with 3 mm Solidify thickness and frit, mirrors, landscape TFT dash
   - `blender/lib.py`: the shared modelling kit. `--native none` builds the pure imported model for comparison.
3. `tools/finalize.mjs` adds the livery variants, converts textures to WebP and Draco-compresses (64 MB → ~1.2 MB).

```bash
pip install bpy==5.3.1          # Python 3.13; or apt/official Blender >= 4.2
(cd tools && npm install --legacy-peer-deps)
bash build.sh                    # RENDER=1 bash build.sh for the Cycles renders
node tools/test_site.js review/site   # Playwright: desktop + mobile, zero console errors
# silhouette check against the studio side photo (bash refs/fetch_refs.sh first; photos stay local)
python3 blender/build_and_export.py -- --no-export --mask review/blender/mask-native.png
python3 tools/silhouette.py refs/photos/side-right-1600.jpg review/blender/mask-native.png review/blender/silhouette-native.png
python3 tools/mask_diff.py refs/photos/side-right-1600.jpg review/blender/mask-none.png review/blender/mask-native.png
```
Debug renders: `--hide lowR,sideR --cam "px,py,pz,tx,ty,tz,lens" --render dir --samples 8` (glTF world coordinates).

---

# Legacy: the procedural three.js viewer (repo root)

## Run it

ES modules need an HTTP server:

```bash
python3 serve.py --three
```

It opens the three.js viewer (the repo root's `index.html`; it loads three.js from jsDelivr, so it needs internet). Controls: orbit/zoom, view presets, Light White / Blackstorm liveries,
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
