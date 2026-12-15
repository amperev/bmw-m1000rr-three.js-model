# Geometry and proportion diff: model vs. BMW press photos

Measured on orthographic captures (`tools/capture.js`) against the studio right-side photo P90572599
(same framing, see `refs/MEASUREMENTS.md`), the head-on stand photo P90572495 and the user's close-ups.
Coordinates are bike-local metres: x forward from the rear axle, y up from the ground, z to the rider's right.
"Photo-only" and "model-only" refer to the silhouette XOR in `review/before/silhouette-right.png`
(red = photo has material the model lacks, blue = model has material the photo lacks).

Baseline silhouette IoU against P90572599: **0.823** (73,541 px photo-only, 43,173 px model-only at 1600 x 1131).

| # | Area | What the photo shows | What the model had | Fix |
|---|------|---------------------|--------------------|-----|
| 1 | Pre-silencer / catalyst box | Low pressed-titanium box under the engine, x 0.33 → 0.60, y 0.125 → 0.225 (270 x 100 mm), flat bottom, faceted chamfered edges, front face tapering into a Ø 60 mm catalyst tube that runs forward to x 0.80 at y ≈ 0.19 | Upright slab x 0.38 → 0.665, y 0.11 → 0.305 (285 x 195 mm): **95 mm too tall, 45 mm too far forward, bottom 15 mm too low**, flat sides, no catalyst tube | Octagonal chamfered loft with the photo's footprint, tapered nose, lathed catalyst tube with weld bands |
| 2 | Exhaust link pipe | Rises from the box's rear-top (0.37, 0.22) up and back into the silencer nose (0.33, 0.36) | Started at (0.44, 0.285), 70 mm forward and 65 mm high, floating above the box | Re-routed spline from box outlet to silencer inlet |
| 3 | Silencer | Hex can axis at ~30°, carbon cap ending at x ≈ −0.035, top corner y ≈ 0.585 | Same angle but **25 mm too high** and 10 mm too far back | Can lowered 25 mm, outlet moved forward 10 mm |
| 4 | Lower side fairing | Black lower fairing panel (race-number panel) covers the front of the engine from x 0.64 to the front wheel, y 0.12 → 0.60, meeting the belly pan | Side panel stopped on the line (0.86, 0.59) → (1.055, 0.34); engine and headers exposed underneath; 30–60 mm photo-only strip ahead of the engine | New Bezier-outlined lower panel bent onto its own surface (half-width 176 mm, tucked under at the bottom) |
| 5 | Clutch cover | Round cover centred ≈ (0.675, 0.53), r ≈ 70 mm, above the lower panel | Centred (0.722, 0.49), r 84 mm, where the lower panel must go | Moved and resized |
| 6 | Crankcase top / cylinder back | Engine mass fills x 0.72 → 0.88 up to y ≈ 0.62 under the frame spar | Crankcase top at y 0.52: a 100 mm photo-only gap under the spar | Crankcase profile raised to 0.62 behind the cylinder block |
| 7 | Frame rear section | Spar deepens to ~100 mm where it drops to the swingarm pivot; solid dark mass at x 0.40 → 0.66, y 0.52 → 0.74 (pivot plates, battery box, inner rear fender) | Spar depth 50 mm at the pivot; open daylight under the seat | Spar depth 50 → 95 mm at the rear, new under-seat box loft |
| 8 | Seat-unit side covers | Lower edge runs on the line y = 0.875 − 0.567 x from the tail (x 0.0) to x 0.45 | Covers started at x 0.22 and sat ~50 mm too high along the whole diagonal | Covers re-lofted from x 0.0 to 0.62 on the photo's lower edge |
| 9 | Tail | Top 15 mm higher at the rear tip (−0.12 → 0.0); underside rises more steeply at x 0.1 → 0.2 | Tail top low, underside 15–25 mm too low/bulky | Tail sections re-lofted |
| 10 | Number-plate hanger | Steeper (≈ 66° from horizontal), top at (−0.10, 0.95), foot at (−0.24, 0.70); arm with lights reaching x −0.20 at y 0.96 | Shallower (≈ 57°), top at (−0.04, 0.92): **~50 mm too far forward at the top** | New hanger outline and light arm |
| 11 | Rear hugger | Barely visible above the tyre, below the can | Arc 20 mm too high, reads as a separate fender | Radius 341 → 334 mm, depth 28 → 22 mm |
| 12 | Tyres | Loaded radii from the photo: front ≈ 297 mm, rear ≈ 320 mm | Nominal unloaded radii 300 / 326 mm: 3–8 mm blue ring round both tyres | RF 0.297, RR 0.320 |
| 13 | Front fender | Carbon fender tip at (1.62, 0.55), crest 20 mm lower than the model | Arc started at 30° and reached x 1.66, y 0.45; crest too high | Arc 40° → 122°, R 305 mm |
| 14 | M Winglet sweep | Side view: upper blade's outer leading edge at (1.57, 0.715), endplate leading edge **rakes back ≈ 35°** down to (1.43, 0.56); lower blade returns into the fairing at x ≈ 1.39 | Endplate nearly vertical (≈ 10° rake) at x ≈ 1.48; lower blade ran back to x 1.26, a 130 mm overrun into the side panel | New spline: endplate path swept back 70 mm over 110 mm of drop, lower blade shortened to x 1.385, chord tapers 130 → 70 mm |
| 15 | Winglet / carbon finish | Matt-ish carbon weave, dark in every view | Carbon read as chrome under RoomEnvironment (metalness 0.2 + bright room) | Carbon metalness 0, roughness 0.48, env intensity 0.7, clearcoat kept at 1.0 |
| 16 | Ram-air intake | Front view: U-shaped intake ~100 mm wide at the top, 60 mm at the bottom | 50 mm wide: half the photo's width | Mouth and mesh widened ×1.8 |
| 17 | Mirrors | Housing centre ≈ (1.21, 1.07), white painted top | Centre (1.29, 1.132): **80 mm too far forward, 60 mm too high**, all black | Moved, stalk re-swept, painted shell |
| 18 | Tank cover front | Rises to meet the screen: top y ≈ 0.985 at x 1.0 and 0.965 at x 1.08 | 0.968 / 0.935: 17–30 mm low at the front | Front sections raised |
| 19 | Sump | Dark cast sump hidden behind the lower panel and pre-silencer | Bright polished finned sump standing out between pre-silencer and headers | Darker cast finish, kept behind the panel |

Not changed (checked and within ~10 mm): wheelbase, steering head angle, nose profile x_n(y), screen tip, seat
height, tank length, side-panel front edge round the wheel, fork angle and clamp heights.

## Result

All 19 items were changed; `review/before/` and `review/after/` hold the orthographic sets
(`ortho-right/left/front/rear/top.png`, 500 px per metre), the photo-framed render and the silhouette diff.

| Metric (vs. P90572599) | Before | After |
|------------------------|--------|-------|
| Silhouette IoU | 0.823 | **0.842** |
| Photo-only pixels (model missing material) | 73,541 | 65,304 |
| Model-only pixels (model too big) | 43,173 | 37,709 |
| Triangles | 691,630 | 720,878 |

Still open, by size of the remaining red/blue areas:
1. Rear wheel sits 10–15 mm forward of the photo's; this is the photo's perspective, not the published wheelbase, so it is left.
2. Shock linkage and rearset hanger area (x 0.42 → 0.62, y 0.25 → 0.42) is busier in the photo than in the model.
3. Cockpit gap behind the screen (x 1.30 → 1.37, y 0.85 → 1.0): the photo shows fork caps, reservoir and inner trim more solidly.
4. Wheel spokes do not line up with the photo because the wheel's rotation is arbitrary (not a shape error).


## Native Blender parts (session 2)

Masks rendered by `blender/build_and_export.py --mask` (Cycles, P90572599 framing), compared with `tools/mask_diff.py`.

| Build | IoU | Notes |
|-------|-----|-------|
| Imported procedural model (`--native none`) | 0.8424 | matches the three.js figure (0.842) |
| + native exhaust and wheels, first pass | 0.8413 | spokes ~12 mm narrow (Bevel cuts in), pre-silencer Sub-D shrank, upper chamber too low |
| spokes pre-inflated 5.8 mm, box creases 1.0 at the floor and ends, upper chamber to y 0.278, floor to 0.121 | 0.8436 | pre-silencer now covers the photo's box and chamber better than before |
| + native engine, slab outlines pre-inflated by 0.85 x bevel | 0.8438 | remaining losses are 1–2 px rings at the front tyre edge |
| + native front end (fork, carbon fender, calipers, winglets) | 0.8444 | winglet chord enlarged to the photo's wide carbon blade |
| + native nose (ported fairing surface, angular headlights, black intake) | 0.8444 | |
| + native panels (side, lower, belly, tank, seat, tail, plate, hugger) | 0.8445 | |
| + native chassis (frame spars, swingarm, shock, subframe, rearsets, chain) | 0.8445 | |
| + native cockpit (3 mm screen, mirrors, TFT dash): **every assembly native** | **0.8446** | |

`tools/silhouette.py` (the project's reference tool, photo resolution): imported **0.843** → fully native **0.846**.
Silhouette diff: `review/blender/silhouette-native.png`.

Fixed on the way: rear brake hose ran along the floor (src/wheels.js), now under the swingarm.

### Session 3: front-end look against P90572495 / P90572593 / P90572501
- Headlights were two round projector pods per side (read as robot eyes). Now one slim angular lens per side sloping
  down to the intake, a single small projector and a light guide along the lower edge hooking up at the outer end.
- Mirrors were white (`shell`, follows the livery) and read oversized; the press photos show black housings on every
  livery, so they are `gloss` now (variant mappings 9 → 7).
- TFT dash was portrait (152 mm up the face, taller than its housing) in the JS source; now landscape 152 × 89 mm with
  the texture the right way up.
- Carbon (fender, winglets) still reads mid-grey under the studio floor reflections; the base is near-black
  (weave 0.066 × tint 0.30), which matches the daylight photo.
- Still open: lower panel reads boxy from the front 3/4; headlights could be ~10% larger; tyre tread normal map.
