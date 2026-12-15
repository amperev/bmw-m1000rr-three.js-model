# Handoff: BMW M 1000 RR three.js viewer

State on 2026-12-15 (commit after `3c4210f`). Everything below is built procedurally in the browser by
`src/*.js`; `index.html` holds only the page, the UI markup and the import map. The goal of the next
phase is to move the **geometry** into headless Blender (`bpy`) exported as `.glb`, while keeping
**every** viewer feature listed here.

Live preview (private artifact): https://claude.ai/artifact/HUsuSBk2tLiBEqsVxAcvr3

## 1. Page and runtime

| Item | Detail |
|------|--------|
| Libraries | three.js **0.160.0** via import map from `cdn.jsdelivr.net` (`three`, `three/addons/`). Addons: `OrbitControls`, `RoomEnvironment`, `TessellateModifier`, `BufferGeometryUtils` (`toCreasedNormals`, `mergeGeometries`) |
| Font | Saira Semi Condensed 400/500/700 from Google Fonts |
| Entry | Inline module in `index.html` dynamically imports `./src/main.js` and calls `start({ stage, canvas, tagsEl, statusEl })` |
| Status text | `#status`: "Loading three.js…" → "Building the bike…" → removed. Errors: "The 3D library could not load…" (import failed) or "This browser could not start WebGL…" (build threw) |
| Needs HTTP | ES modules do not load from `file://`; use `python3 -m http.server` |
| Storage | None. No localStorage, cookies, IndexedDB or service worker |
| Build time | ~4–9 s in SwiftShader; ~721k triangles, 414 meshes |

### Layout / CSS
- `#stage` hero (min(94vh, 960px), min 560px) with `#view` (canvas + `#tags` label layer + `.hud` title "M 1000 RR", subtitle, M-colour bar).
- `.dock` control bar overlaid at the bottom with a dark gradient; below 700px it becomes static under the canvas (`#view` min(62vh,540px)).
- `.specs` section: 218 hp (160 kW, +6 hp for 2025), 999 cc ShiftCam inline-four, 314 km/h, 1,458 mm wheelbase, 66.3° head angle / 100.8 mm trail, ~194 kg; note on sources, illustrative exploded layout, no logos, **"Not affiliated with BMW"** (must stay).
- Colours: `--lb #1d8ed8`, `--db #262f6b`, `--red #d8232d`; buttons ≥44px tall, `aria-pressed` toggles, focus-visible outlines, `prefers-reduced-motion` honoured.

## 2. UI controls (ids and behaviour)

| Control | Element | Behaviour |
|---------|---------|-----------|
| Livery | `button[data-liv=white]` "Light white", `button[data-liv=black]` "Blackstorm" | Swaps `M.paint.map` (fairing texture) and `M.body.map` (tank/tail texture), sets paint/body metalness+roughness (white 0/0.26, black 0.55/0.34), recolours `M.shell` (mirror housings) `#eceef0` / `#1b1d22`. Toggles `aria-pressed` |
| View | `button[data-view=front34|side|rear34|front|top|cockpit]` | `go(name)`: 1.1 s eased camera tween (instant with reduced motion); respects current explode zoom/aim; marks the pressed button |
| Explode | `#explode` | Toggles `Etarget` 0↔1; text "Explode"/"Assemble"; `aria-pressed`. Turning on auto-enables labels (and turns them back off on assemble if it was the one that enabled them) |
| Spread | `#spread` range 0–100 | Sets `E = Etarget = value/100` directly (scrub); syncs Explode button text/state at 50% |
| Spin | `#spin` | `controls.autoRotate` (speed 0.55); default on unless reduced motion or capture mode; any pointerdown on the canvas turns it off |
| Labels | `#lbl` | Shows/hides part tags |
| Lights | `#lights` | LED DRL/headlight strips `M.led` → RGB (7,7.4,8), tail `M.red` → (6,0.25,0.2), `M.amber` brighter, projector `M.proj.emissive` (3,3.1,3.3), floor spotlight `beam` intensity 30. Off restores dim values |
| Steer | `#steer` range −28…28° | Rotates the `steer` group about the steering axis `DIR` through pivot `S0 = steerPt(0.6)`: fork, front wheel, discs, calipers, fender turn |
| Orbit | OrbitControls on the canvas | Damping 0.08, distance 0.8–12, max polar 0.495π; dragging cancels any tween |

## 3. Liveries and materials

Canvas textures painted in code (`src/materials.js`):
- `fairTex(base, dark)` 2048×1536, painted in fairing (s, y) space so graphics wrap the nose: M stripes beside the nose spine, red tongue, navy/red/light-blue side blocks, tank-side covers.
- `bodyTex(base, dark)` 2048×1190 in side-view (x, y) space for tank cover and tail: dark knee recess, three slanted M bars, dark tail underside, tail pinstripes.
- `LIV.white` = base `#eceef0`; `LIV.black` (Blackstorm) = base `#1b1d22`, metallic.
- Others: carbon twill, tyre tread bump, radiator fins, intake mesh, brushed-titanium roughness, TFT dash screen ("0 km/h", "N", "RACE PRO 1").

`MeshPhysicalMaterial` keys in `M` (keep these names in Blender as material names): `paint` (vertexColors + fair map), `body`, `carbon`, `carbonDS`, `shell`, `gloss`, `plastic`, `plasticDS`, `satin`, `hole`, `seat` (sheen), `frame`, `platinum`, `engine`, `mag`, `sump`, `alu`, `steel`, `dark`, `fork`, `dlc`, `gold`, `redAno`, `blue` (calipers), `rubber`, `tire`, `glass` (transmission, vertex-coloured black frit), `lens`, `mirror`, `proj`, `ti` (vertex heat tint), `tiShell`, `tiDark`, `radiator`, `mesh`, `amberLens`, `fluid`, `spring`; unlit `dash`, `led`, `amber`, `red`; `tape.lb/db/rd` rim pinstripes. Clearcoat 1.0 on paint, body, carbon, shell, gloss, frame, platinum, fork, blue, lens, tape.

## 4. Scene and camera presets

- Renderer: antialias, pixel ratio ≤2, ACES Filmic, exposure 0.9, PCF soft shadows. `preserveDrawingBuffer` only in capture mode.
- Background: vertical gradient `#272a31` → `#17191d` → `#0b0c0e`.
- Environment: `RoomEnvironment` through `PMREMGenerator` (sigma 0.04).
- Lights: key directional (1.6, at 1.4/6/2.6, 2048² shadow map, ±2.3 m frustum), rim L `#d6e4ff` 1.1, rim R `#fff4e8` 0.6, headlight `beam` spotlight (0 unless Lights on).
- Floor: radial-alpha disc r 8 m (`name='floor'`) + contact-shadow blob plane (`name='blob'`, fades to 25% when exploded).
- Camera: Perspective fov 30, near 0.05, far 80. Narrow screens (aspect <1.3) push the camera out by `(1.3/aspect)^0.55`, max 1.9×.

| Preset | Position | Target |
|--------|----------|--------|
| front34 (default) | (2.6, 1.15, 2.9) | (0.03, 0.55, 0) |
| side | (0.03, 0.66, 4.8) | (0.03, 0.56, 0) |
| rear34 | (−2.9, 1.3, −2.7) | (0, 0.55, 0) |
| front | (3.8, 0.85, 0.01) | (0, 0.6, 0) |
| top | (0.02, 4.9, 0.06) | (0.02, 0.45, 0) |
| cockpit | (−0.40, 1.42, 0) | (0.80, 0.95, 0) (not affected by explode zoom) |

World axes: three.js Y up; bike-local x forward from the rear axle, y up from the ground, **+z = rider's right (exhaust side)**; root group `BIKE` at world x = −0.72.

## 5. Explode logic

- Every assembly is a `THREE.Group` registered by `part(name, offset[x,y,z], delay, parent, label?)` in `src/core.js` → `PARTS[]`.
- Per frame: `t = ease(clamp(E·(1 + 0.3) − delay, 0, 1))`, `group.position = offset · t` (ease = cubic in-out). Delays 0–0.3 stagger the parts.
- `E` animates toward `Etarget` at `dt / 2.6` per second (full explode ≈ 2.6 s); the slider shows `round(E·100)`.
- Bike lifts `0.3 · ease(E)` m; beam follows; blob opacity `1 − 0.75·ease(E)`.
- Camera keeps framing relative to the current orbit: distance × `zoomOf(E) = 1 + 0.62·ease(E)`, target and camera raised by `aimOf(E) = 0.5·ease(E)`; in-flight tweens are corrected too.
- Reduced motion: explode jumps instantly.
- Front-end parts live under `steerIn` (inside `steer`) so they explode **and** steer.

| Part | Offset (m) | Delay | Parent | Label |
|------|------------|-------|--------|-------|
| nose | 0.46, 0.34, 0 | 0 | BIKE | New 2025 front fairing |
| screen | 0.34, 0.62, 0 | 0.04 | BIKE | |
| wingR / wingL | 0.34, 0.06, ±0.42 | 0.02 | BIKE | M Winglets 3.0, carbon (R) |
| mirR / mirL | 0.22, 0.42, ±0.36 | 0.06 | BIKE | |
| dash | 0.1, 0.5, 0 | 0.16 | BIKE | 6.5-inch TFT dash |
| sideR / sideL | 0.04, −0.02, ±0.54 | 0.08 | BIKE | |
| lowR / lowL | 0.12, −0.16, ±0.46 | 0.06 | BIKE | |
| tcovR / tcovL | −0.02, 0.18, ±0.38 | 0.12 | BIKE | |
| belly | 0.06, −0.3, 0 | 0.1 | BIKE | |
| tank | 0, 0.52, 0 | 0.12 | BIKE | Tank cover |
| seat | −0.06, 0.4, 0 | 0.14 | BIKE | |
| scovR / scovL | −0.04, 0.1, ±0.36 | 0.16 | BIKE | |
| tail | −0.34, 0.5, 0 | 0.1 | BIKE | Tail unit |
| plate | −0.62, 0.06, 0 | 0.12 | BIKE | |
| hugger | −0.26, 0.3, 0 | 0.1 | BIKE | |
| frame | 0.04, 0.26, 0 | 0.3 | BIKE | Aluminium bridge frame (exploded only) |
| swing | −0.3, −0.15, 0 | 0.22 | BIKE | Swingarm (exploded only) |
| shock | −0.05, 0.12, 0.4 | 0.28 | BIKE | Rear shock (exploded only) |
| subframe | −0.28, 0.26, 0 | 0.24 | BIKE | |
| rsR / rsL | 0.02, −0.06, ±0.36 | 0.2 | BIKE | |
| chain | −0.24, 0, −0.34 | 0.18 | BIKE | 525 chain (exploded only) |
| engine | 0, 0, 0 (anchor) | 0 | BIKE | 999 cc ShiftCam inline-four (exploded only) |
| rad | 0.3, 0.05, 0 | 0.2 | BIKE | Radiator and oil cooler (exploded only) |
| airbox | 0.06, 0.34, 0 | 0.22 | BIKE | Airbox (exploded only) |
| headers | 0.1, −0.2, 0 | 0.24 | BIKE | Titanium headers (exploded only) |
| presil | −0.02, −0.3, 0.02 | 0.2 | BIKE | |
| can | −0.36, 0.04, 0.42 | 0.14 | BIKE | Titanium silencer |
| fork | 0.3, 0.14, 0 | 0.22 | steerIn | Fully adjustable USD fork |
| fender | 0.42, 0.42, 0 | 0.15 | steerIn | |
| fwheel | 0.62, −0.02, 0 | 0.1 | steerIn | Forged carbon wheels |
| fcalR / fcalL | 0.2, 0.06, ±0.24 | 0.05 | steerIn | M brake calipers (R) |
| rwheel | −0.6, −0.02, 0 | 0.12 | BIKE | |
| rcal | −0.38, −0.14, 0.2 | 0.08 | BIKE | |

Label anchors and facing normals are the 2nd/3rd label entries in each `part()` call in `src/*.js`.

### Labels
DOM `.tag` elements in `#tags`, projected each frame. Visible when Labels is on, the part is not exploded-only (or E > 0.6), and the camera is on the label's side (`dot > 0.3`, or `> −0.15` when exploded). Overlap avoidance tries vertical offsets 0, +26, −26, +52, −52 px and hides the tag if all collide. Widths are measured once.

## 6. Debug / capture hook

`window.__bike = { go, setSteer, camera, controls, scene, renderer, THREE, BIKE, PARTS, M, setExplode(e), useCam(cam), frame() }`.
Setting `window.__capture = true` before load disables autospin and enables `preserveDrawingBuffer`.
`tools/capture.js` (modes `ortho`, `photo`, `mask`, `views`, `explode`) and `tools/silhouette.py` / `tools/compare.py` depend on this hook, the `floor`/`blob` object names, and the P90572599 framing.

## 7. Geometry: how it is built

See `README.md` "Geometry rules": lofts, Catmull-Rom sweeps, lathe profiles, Bezier-filleted extrusions bent onto a photo-traced fairing surface (`src/surface.js`), NACA-style winglet sweep. No raw boxes/cylinders/spheres/tori. Key dimensions in `src/dims.js` and `refs/MEASUREMENTS.md`.

## 8. Known geometry limitations

Measured (`review/DIFF.md`): silhouette IoU 0.842 against the studio side photo.
1. Shock linkage and rearset hanger region (x 0.42–0.62, y 0.25–0.42) is sparser than the photo.
2. Cockpit gap behind the screen (x 1.30–1.37, y 0.85–1.0): fork caps, reservoir and inner trim too thin.
3. Rear wheel 10–15 mm forward of the photo's (photo perspective; wheelbase kept at the published 1,458 mm).
4. Engine is bevelled extrusions of the side profile plus lathed covers: no real cylinder head/cam cover shapes, fins or castings from front/top.
5. Lower (race-number) panel is a single surface of constant 176 mm half-width; it reads as a flat plate in front/rear views.
6. Livery graphics are simplified hand-placed polygons; no logos, numbers or sponsor text by design.
7. Fairing surface is one analytic surface for both nose and side panels; panel gaps and shut lines are faked by separate thin skins.
8. Winglets: span and rake match; section is a generic cambered aerofoil, not the real profile; carbon reads bright from above under RoomEnvironment.
9. Screen is a single-sided blended surface with no thickness.
10. Mirrors, dash and controls are approximate; levers are simple swept tubes.
11. Nothing moves except steering and explode: wheels and chain do not rotate, suspension does not compress.
12. Tested only in SwiftShader (headless Chromium), never on a real GPU or Safari.
13. Heavy: ~721k triangles, 414 meshes, built on the main thread each load (4–9 s in SwiftShader).
