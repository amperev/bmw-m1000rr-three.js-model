# CLAUDE.md: project rules

Fan-made, procedural model of the **2025 BMW M 1000 RR** with a three.js viewer and an animated exploded
view. Read `HANDOFF.md` first: it is the feature inventory the viewer must keep.

## Current task: migrate geometry to headless Blender + .glb

Move mesh generation from `src/*.js` into Blender Python run headless, export one `.glb`, and load it
in the existing viewer. **No viewer feature may be lost.** Done means every item in `HANDOFF.md`
sections 2–6 still works, checked in headless Chromium.

### Direction (decided 2026-12-15, user request)
The deliverable is now a **static `<model-viewer>` site in `public/`** hosted on Vercel (configurator style, like
BMW's own), not the three.js viewer. The three.js build in `src/` stays as the geometry source and must keep working.
See README "The asset pipeline". Status after the first session:
- Done: `build.sh` pipeline (traced JS geometry → headless bpy 5.3 → glTF-Transform), `public/` site with liveries
  (KHR_materials_variants), baked Explode clip + Spread slider, 6 camera presets, auto-rotate, hotspots that follow
  the explode, `vercel.json`, Playwright test `tools/test_site.js` (desktop + mobile, zero errors), Cycles CPU renders.
- Session 2: model-viewer self-hosted in `public/vendor/` (no runtime CDN for the viewer); native bpy modules
  `blender/lib.py`, `engine_exhaust.py` (headers, presil, can, engine) and `wheels_brakes.py` (fwheel, rwheel) replace
  the imported meshes. Silhouette IoU from Blender masks (`--mask`, Cycles; Workbench/EEVEE need a GPU): 0.8424 imported
  → **0.8438** native. Blender's Bevel cuts into an outline where three.js extrude bevels grow it: pre-inflate traced
  outlines (`wheels_brakes.inflate`) or the silhouette shrinks.
- Next (in priority order):
  1. Continue native modules: `fairings.py` (nose, side/lower panels, winglet aerofoil, screen with thickness),
     `chassis.py` (frame spars and swingarm as bevelled curves, shock, subframe), `cockpit.py` (mirrors, levers, dash),
     front calipers. Re-model assemblies natively in bpy (Sub-D + creases, Mirror, Solidify, Bevel, Booleans; bevelled Bezier curves
     with variable radius for headers/link pipe/frame spars/swingarm), one module per group (`fairings.py`,
     `chassis.py`, `engine_exhaust.py`, `wheels_brakes.py`, `cockpit.py`), replacing the imported mesh of the same
     part name. Start with the known weak spots in HANDOFF §8: engine castings (4), lower panel (5), screen
     thickness (9), winglet section (8), mirrors/levers (10), drilled discs.
  2. Bake livery textures in Blender at 4k for the variants; tyre tread normal map (bump was lost in export).
  3. Lights toggle via model-viewer materials API (`led`, `red`, `amber`, `proj` emissive); optional Steer clip.
  4. Check silhouette IoU (≥ 0.842) after every geometry change, from Blender orthographic renders.
- Old migration contract below still describes part names, hierarchy and material names; keep them.

### Pipeline (original migration plan)
- `blender/build_bike.py` run as `blender --background --factory-startup --python blender/build_bike.py -- --out assets/m1000rr.glb`
  (or the `bpy` PyPI module if a matching Python is available). Never depend on a GUI or a running Blender.
- Check Blender 4.x API names against current docs before using them (Principled BSDF socket names
  such as `Coat Weight`, `Transmission Weight`; `shade_smooth_by_angle` / auto-smooth changes in 4.1+).
- Port dimensions from `src/dims.js` and the traced outlines from `src/surface.js`, `src/bodywork.js`,
  etc. into a shared `data/` JSON (or Python module) so both sides use the same numbers.
- Export with `bpy.ops.export_scene.gltf(export_format='GLB', export_yup=True, export_apply=True, export_extras=True)`.
  Units: metres. Blender is Z-up; the glTF exporter converts to Y-up. After export the bike must sit in
  three.js exactly where it does now: bike-local x forward from the rear axle, y up, **+z = rider's right
  (exhaust side)**, root at world x = −0.72. Verify with `tools/capture.js photo` + `tools/silhouette.py`.
- Keep the procedural JS build working until the `.glb` path reaches parity; then switch `main.js` to
  `GLTFLoader` (add Draco or meshopt compression if the file exceeds ~15 MB).

### Contract between the .glb and the viewer
- Node names = part names in `HANDOFF.md` §5 (`nose`, `screen`, `wingR`, `wingL`, … `rcal`), one node per
  exploded assembly, each with its origin at the assembled position.
- Hierarchy: `BIKE` → parts; front end under `steer` → `steerIn` (`fork`, `fender`, `fwheel`, `fcalR`, `fcalL`)
  with the steering pivot `S0` and axis `DIR` preserved, so the Steer slider still works.
- Store explode offset, delay and label (text, anchor, normal, exploded-only) as glTF extras on each part
  node (custom properties in Blender) or in a sidecar `parts.json`; the viewer must read them, not hard-code new ones.
- Material names = keys of `M` in `src/materials.js` (`paint`, `body`, `carbon`, `shell`, `ti`, `glass`, …).
  The viewer keeps owning: livery swaps (fair/body textures, metalness/roughness, `shell` colour), Lights
  (`led`, `red`, `amber`, `proj` emissive, beam), and may replace imported materials by name.
- Livery textures are painted in UV space: keep fairing UVs in the (s, y) layout described in `src/surface.js`
  (`FS = 1.25`, `FY0 = 0.25`, `FY1 = 1.15`) and tank/tail UVs in side-view (x, y) space (`X0..X1`, `Y0..Y1` in `src/core.js`),
  or bake new textures and switch them per livery (KHR_materials_variants is acceptable).
- Vertex colours used by `paint` (inner-face darkening), `glass` (black frit) and `ti` (heat tint) must survive export
  (or be replaced by textures with the same look).
- Scene objects `floor` and `blob`, lights, RoomEnvironment and the camera stay in the viewer, not in the .glb.

## Standing rules
- Geometry: no raw boxes, cylinders, spheres or tori. Use lofts/skins over curves, sweeps along splines
  (exhaust headers, swingarm, frame spars, brake lines, subframe), lathe/screw profiles (fork tubes, rims,
  tyres, silencer end caps, covers, bolts) and Bezier-filleted extrusions. In Blender, primitives may only
  be starting points that are fully reshaped (bevel, curve, modifiers applied).
- Rendering: three.js `RoomEnvironment` via `PMREMGenerator`, `MeshPhysicalMaterial` with `clearcoat: 1.0`
  on paint, carbon and lacquered parts, ACES tone mapping, soft shadows.
- Accuracy: dimensions come from `refs/MEASUREMENTS.md`. Any geometric change must be checked with
  `tools/capture.js` (ortho + photo + mask) and `tools/silhouette.py`; silhouette IoU against P90572599
  must not drop below **0.842**. Record findings in `review/DIFF.md`, captures in `review/`.
- UI: keep every control, id, ARIA state, keyboard focus style, reduced-motion behaviour, label overlap
  logic, mobile layout (<700px) and the `window.__bike` / `window.__capture` hooks used by `tools/`.
- Content: no BMW roundel, M logo lettering, "RR" lettering, sponsor text or race numbers; plain M-colour
  stripes are fine. Keep "Not affiliated with BMW" on the page.
- Reference photos are BMW press images: download with `refs/fetch_refs.sh` into `refs/photos/` (git-ignored).
  Never commit them or embed them in the page; the repo is public.
- Don't break the build for SwiftShader: test in headless Chromium (Playwright) with
  `--use-angle=swiftshader --enable-unsafe-swiftshader`; zero page errors is a requirement.

## Commands
```bash
python3 -m http.server 8000                          # view
cd tools && npm install                              # three 0.160.0 + playwright
bash refs/fetch_refs.sh                              # reference photos (local only)
node tools/capture.js ortho review/current           # also: photo, mask, views, explode
python3 tools/silhouette.py refs/photos/side-right-1600.jpg review/current/mask-right.png review/current/silhouette-right.png
```
`tools/capture.js` serves the repo over HTTP and maps the jsDelivr three.js URLs to `tools/node_modules/three`.

## Environment notes (cloud container)
- Chromium + Playwright are preinstalled; don't run `playwright install`.
- Network is allowlisted: PyPI, npm, GitHub, Ubuntu archives, jsDelivr-mapped locally. `download.blender.org`
  may be blocked; options are the Ubuntu `blender` package (check its version is ≥ 4.0) or the `bpy`
  wheel from PyPI (needs the Python version that wheel targets). Ask before adding hosts.
- Suggested plugins for the new session (the user enables them with `/plugin`): `playwright@claude-plugins-official`
  (drive the viewer UI), `context7@claude-plugins-official` (current bpy / three.js docs),
  `frontend-design@claude-plugins-official` (UI refactors).

## Git
- Commit to a branch and push; keep commits focused. Don't commit `node_modules`, `refs/photos/`, or
  generated `.blend` files; commit the exported `.glb` only if it is under ~25 MB (otherwise use a release asset).
