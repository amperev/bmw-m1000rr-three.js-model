"""Published 2025 BMW M 1000 RR figures (refs/MEASUREMENTS.md). 1 unit = 1 metre.
Bike-local axes as in the viewer/glTF: x forward from the rear axle, y up, +z = rider's right (exhaust side).
Blender is Z-up: glTF (x, y, z) -> Blender (x, -z, y)."""
import math

WHEELBASE = 1.458          # BMW tech data 2025 (prompt quoted 1.457; BMW publishes 1,458 mm)
SEAT_HEIGHT = 0.832
HEAD_ANGLE = 66.3          # deg -> rake 23.7 deg from vertical
RAKE = math.radians(90 - HEAD_ANGLE)
TRAIL = 0.1008
R_FRONT = 0.297            # 120/70 ZR17, loaded radius
R_REAR = 0.320             # 200/55 ZR17, loaded radius
ROOT_X = -0.72             # BIKE root sits at world x = -0.72 so the bike is centred

# Explode timeline (baked into the "Explode" animation)
FPS = 24
FRAMES = 60                # frame 1 = assembled, frame 60 = exploded
STAGGER = 0.3              # same easing/stagger as the three.js viewer: t = ease(clamp(E*1.3 - delay))
LIFT = 0.3                 # whole bike rises 0.3 m when exploded so low parts clear the floor


def gl_to_bl(v):
    """glTF/three (x, y, z) -> Blender (x, -z, y)."""
    x, y, z = v
    return (x, -z, y)


def ease(t):
    return 4 * t ** 3 if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2


# Camera presets in world glTF coordinates (position, target), shared with public/index.html
VIEWS = {
    'front34': ((2.6, 1.15, 2.9), (0.03, 0.55, 0)),
    'side': ((0.03, 0.66, 4.8), (0.03, 0.56, 0)),
    'rear34': ((-2.9, 1.3, -2.7), (0, 0.55, 0)),
    'front': ((3.8, 0.85, 0.01), (0, 0.6, 0)),
    'top': ((0.02, 4.9, 0.06), (0.02, 0.45, 0)),
}
