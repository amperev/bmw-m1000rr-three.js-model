# Measurements

All model units are metres. x forward from the rear axle, y up from the ground, z to the rider's right
(exhaust side). The bike root group sits at world x = −0.72 so the bike is centred.

## Published figures (2025 M 1000 RR)

| Item | Value | In the model |
|------|-------|--------------|
| Wheelbase | 1,458 mm | `WB = 1.458` |
| Steering head angle | 66.3° | `RAKE = 23.7°` from vertical |
| Trail | 100.8 mm | `TRAIL = 0.1008`, fork offset derived: ≈ 27 mm |
| Length | 2,085 mm | front tyre to rear tyre: 2.075 m |
| Front tyre | 120/70 ZR17 | 300 mm nominal, **297 mm loaded** (`RF`) |
| Rear tyre | 200/55 ZR17 | 326 mm nominal, **320 mm loaded** (`RR`) |
| Rims | 3.50 × 17 / 6.00 × 17 | half-widths 44.5 / 76.2 mm |
| Front discs | 2 × 320 mm | `DISC_F = 0.160` |
| Rear disc | 220 mm | `DISC_R = 0.110` |
| Fork | 45 mm USD | 45 mm DLC stanchions, 57.8 mm outer tubes, 210 mm leg spacing |
| Chain | 525 | 15.875 mm pitch, link plates instanced along the run |
| Weight | ~193 kg DIN | (not modelled) |

## Photo scale

P90572599 is a long-lens studio side view, close to orthographic. Its frame maps to world metres as
left −1.222, right 1.287, top 1.470, bottom −0.304 (1600 × 1131 px ⇒ 637 px/m). The scale was fixed by
putting both axle centres at the published 1,458 mm wheelbase and the tyre contact patches on y = 0.
`tools/capture.js photo` renders an orthographic camera with exactly that frame, so photo and render
overlay pixel for pixel (`tools/compare.py`, `tools/silhouette.py`). The residual 10–15 mm offset of
the rear wheel in the overlay is the photo's perspective (the rear wheel is slightly farther from the lens).

## Traced from P90572599 (bike-local metres)

| Feature | Points / size |
|---------|---------------|
| Nose profile x_n(y) | 1.28 @ 0.06 → 1.585 @ 0.755 → 1.24 @ 1.28 (`surface.js`) |
| Screen tip | (1.252, 1.205) |
| Headlight pod | x 1.43–1.55, y 0.70–0.80 |
| Winglet | outer LE (1.57, 0.715); endplate LE to (1.43, 0.56), ≈ 33° rake; lower blade into fairing at x 1.385; span 0.30 per side (front view) |
| Ram-air intake | ≈ 100 mm wide at the top, 60 mm at the bottom (front view) |
| Mirror housing | centre (1.21, 1.07), z ±0.38 |
| Tank cover top | 0.985 @ x 1.0, 1.008 @ x 0.80 |
| Seat | top 0.83–0.87, x 0.22–0.59 |
| Tail | tip (−0.13, 1.01), underside y = 0.922 @ x 0 |
| Seat-unit side covers | lower edge y = 0.875 − 0.567 x for x 0 → 0.45 |
| Plate hanger | (−0.10, 0.95) → (−0.24, 0.70) |
| Swingarm pivot | (0.615, 0.43) |
| Lower (race-number) fairing | x 0.645 → 1.15, y 0.12 → 0.59 |
| Clutch cover | centre (0.675, 0.53), r ≈ 70 mm |
| Pre-silencer box | x 0.37 → 0.66, y 0.125 → 0.222; upper chamber x 0.51 → 0.645 to y 0.26; width ≈ 220 mm |
| Catalyst tube | Ø 60 mm, x 0.66 → 0.85 at y ≈ 0.186 |
| Silencer | hex, axis (0.35, 0.343) → (−0.035, 0.575), ≈ 30° up; across-flats ≈ 170 mm |
| Front fender | arc 40° → 122° about the front axle, inner radius 305 mm |
