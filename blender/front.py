"""Native front end (turns with the bars, under steerIn): 45 mm USD fork with DLC stanchions, triple clamps,
clip-ons, levers, master cylinder and braided lines (`fork`); carbon front fender (`fender`); radial M brake
calipers (`fcalR`, `fcalL`); M Winglets with an aerofoil section swept along the traced quarter-chord line
(`wingR`, `wingL`).

Geometry follows src/frontend.js, src/wheels.js and src/bodywork.js (traced from P90572599 / P90572495):
head angle 66.3 deg, trail 100.8 mm, fork leg spacing 210 mm, caliper clock angle 153 deg."""
import math
import bmesh
from mathutils import Vector
import lib
from lib import gl, lathe, tube, subd_loft
from wheels_brakes import plate, ring_profile, inflate, FA, RF

RAKE = math.radians(90 - 66.3)
TRAIL = 0.1008
OFS = RF * math.sin(RAKE) - TRAIL * math.cos(RAKE)
DIR = Vector((-math.sin(RAKE), math.cos(RAKE), 0.0))          # up the fork (glTF)
FORK_Z = 0.105
CAL_T = math.radians(153)
FAv = Vector(FA)


def fk(x, y, z):
    """Fork-frame point (local y up the fork axis, origin at the front axle) -> glTF."""
    c, s = math.cos(RAKE), math.sin(RAKE)
    return (FA[0] + x * c - y * s, FA[1] + x * s + y * c, z)


def fork_pt(L):
    return FAv + DIR * L


def pbarrel(r, h0, h1, c=0.0):
    return [(0.0, h0), (r - c, h0), (r, h0 + c), (r, h1 - c), (r - c, h1), (0.0, h1)]


def fy(name, prof, z, material, steps=40, x=0.0):
    """Lathed tube along the fork axis at lateral z (and fork-frame x)."""
    return lathe(name, prof, fk(x, 0, z), tuple(DIR), material, steps=steps)


def sstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- fork
def clamp_plate(name, y, t, material):
    """Triple clamp: Bezier-filleted plate in the clamp plane (fork-frame x, z), extruded along the fork axis."""
    sh = [(0.036, -0.142), (0.036, 0.142), (-OFS - 0.02, 0.122), (-OFS - 0.05, 0.0), (-OFS - 0.02, -0.122)]
    # round the corners: sample quadratic fillets through each corner
    pts = []
    n = len(sh)
    for i in range(n):
        p0, p1, p2 = Vector(sh[i - 1]), Vector(sh[i]), Vector(sh[(i + 1) % n])
        a, b = p1 + (p0 - p1) * min(0.3, 0.03 / (p0 - p1).length), p1 + (p2 - p1) * min(0.3, 0.03 / (p2 - p1).length)
        for k in range(6):
            u = k / 5
            q = a * (1 - u) ** 2 + p1 * 2 * (1 - u) * u + b * u * u
            pts.append((q.x, q.y))
    bm = bmesh.new()
    vs = [bm.verts.new(gl(fk(x, y, -zz))) for x, zz in pts]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    d = gl(tuple(DIR * t)) - gl((0, 0, 0))
    bmesh.ops.translate(bm, vec=d, verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = lib.from_bmesh(name, bm, material)
    m = ob.modifiers.new('bevel', 'BEVEL'); m.width = 0.003; m.segments = 2; m.limit_method = 'ANGLE'
    return lib.smooth(lib.bake(ob), 40)


def fork():
    o = []
    for z in (-FORK_Z, FORK_Z):
        sd = 1 if z > 0 else -1
        # axle foot, DLC stanchion, dust seal, outer tube with machined collar, top cap and adjusters
        o.append(fy(f'foot{sd}', [(0.0, -0.04), (0.026, -0.04), (0.031, -0.032), (0.031, 0.085), (0.027, 0.105), (0.0235, 0.11), (0.0, 0.11)], z, 'fork'))
        o.append(lathe(f'boss{sd}', ring_profile(0.0, 0.033, -0.03, 0.028, 0.004)[:-1], fk(0, 0, z), (0, 0, sd), 'fork', steps=32))
        o.append(fy(f'stanchion{sd}', pbarrel(0.0225, 0.09, 0.36, 0.002), z, 'dlc', 48))
        o.append(fy(f'seal{sd}', [(0.0226, 0.33), (0.0296, 0.332), (0.0304, 0.345), (0.0296, 0.36), (0.0226, 0.36)], z, 'rubber'))
        o.append(fy(f'outer{sd}', [(0.0226, 0.355), (0.0296, 0.357), (0.0298, 0.38), (0.0289, 0.384), (0.0289, 0.62), (0.0286, 0.70), (0.0215, 0.70)], z, 'fork', 48))
        o.append(fy(f'collar{sd}', ring_profile(0.0289, 0.0297, 0.36, 0.38, 0.0008), z, 'alu', 48))
        o.append(fy(f'cap{sd}', pbarrel(0.0215, 0.70, 0.714, 0.0015), z, 'alu', 6))
        o.append(fy(f'adj{sd}', pbarrel(0.012, 0.714, 0.727, 0.002), z, 'gold' if sd < 0 else 'redAno', 20))
        o.append(fy(f'clipclamp{sd}', ring_profile(0.0289, 0.0335, 0.623, 0.648, 0.002), z, 'dark', 32))
        # radial caliper lug (Bezier outline, Bevel) and amber reflector
        lug = inflate([(0.02, -0.03), (0.022, 0.07), (-0.03, 0.165), (-0.066, 0.198), (-0.092, 0.19), (-0.168, 0.118), (-0.165, 0.086), (-0.09, 0.05), (-0.03, -0.035)], 0.003)
        z0 = 0.106 if sd > 0 else -0.124
        o.append(_fork_plate(f'lug{sd}', lug, z0, z0 + 0.018, 'fork', 0.004))
        o.append(_fork_plate(f'refl{sd}', [(-0.002, 0.105), (0.026, 0.105), (0.026, 0.155), (-0.002, 0.155)], z + sd * 0.031, z + sd * 0.037, 'amberLens', 0.0012))
        # clamp collars
        o.append(fy(f'lcol{sd}', ring_profile(0.0289, 0.034, 0.455, 0.495, 0.003), z, 'fork', 32))
        o.append(fy(f'ucol{sd}', ring_profile(0.0289, 0.034, 0.668, 0.692, 0.003), z, 'mag', 32))
    # axle, nut, clamps, stem nut, steering damper
    o.append(lathe('axle', ring_profile(0.0, 0.012, -0.135, 0.135, 0.002), FA, (0, 0, 1), 'alu', steps=16))
    o.append(lathe('axnut', ring_profile(0.0, 0.02, 0.135, 0.142, 0.0015), FA, (0, 0, 1), 'alu', steps=6, sharp=30))
    o.append(clamp_plate('lclamp', 0.455, 0.036, 'fork'))
    o.append(clamp_plate('uclamp', 0.668, 0.02, 'mag'))
    o.append(fy('stemnut', pbarrel(0.022, 0.688, 0.705, 0.002), 0, 'alu', 6, -OFS))
    o.append(fy('stem', pbarrel(0.016, 0.42, 0.67, 0.002), 0, 'dark', 16, -OFS))
    o.append(tube('damper', [fk(-OFS - 0.03, 0.64, -0.09), fk(-OFS - 0.03, 0.64, 0.07)], [0.011, 0.011], 'gold', bevel_res=4))
    # clip-ons, grips, switch gear, levers, master cylinder, reservoir
    for sd in (-1, 1):
        a = fork_pt(0.636) + Vector((0, 0, sd * FORK_Z)); b = Vector((1.094, 0.848, sd * 0.352)); d = (b - a).normalized()
        L = lambda t: tuple(a.lerp(b, t))
        o.append(tube(f'bar{sd}', [L(0), L(1)], [0.011] * 2, 'dark', bevel_res=4))
        o.append(tube(f'grip{sd}', [L(0.5), L(0.73), L(0.96)], [0.0172, 0.0178, 0.0172], 'rubber', bevel_res=5))
        for i in range(6):
            o.append(lathe(f'rib{sd}{i}', ring_profile(0.0168, 0.0183, 0.0, 0.006, 0.001), L(0.53 + i * 0.07), tuple(d), 'rubber', steps=24))
        o.append(lathe(f'barend{sd}', pbarrel(0.016, 0.0, 0.026, 0.003), tuple(b), tuple(d), 'alu', steps=24))
        c0, c1 = a.lerp(b, 0.33), a.lerp(b, 0.5)                     # switch housing: Sub-D box
        up = Vector((0, 1, 0)); side = d.cross(up).normalized()
        sec = [lib.ring(tuple(c0.lerp(c1, t)), tuple(side), tuple(up), lib.octagon(0.022, 0.02, 0.3)) for t in (0, 0.1, 0.9, 1)]
        o.append(subd_loft(f'switch{sd}', sec, 'satin', crease={'rings': {0: 0.8, 3: 0.8}}))
        pv = a.lerp(b, 0.42) + Vector((0.035, 0, 0)); az = abs(pv.z)
        o.append(tube(f'lever{sd}', [tuple(pv), (pv.x + 0.02, pv.y - 0.01, sd * (az + 0.05)), (pv.x - 0.005, pv.y - 0.02, sd * (az + 0.11)),
                                      (pv.x - 0.045, pv.y - 0.03, sd * (az + 0.16))], [0.0062, 0.0055, 0.005, 0.0045], 'alu', bevel_res=3))
        if sd > 0:
            o.append(tube('mc', [tuple(pv + Vector((-0.005, 0, -0.01))), tuple(pv + Vector((0.07, 0.02, -0.03)))], [0.013, 0.013], 'dark', bevel_res=4))
            o.append(lathe('res', pbarrel(0.017, 0.0, 0.045, 0.002), (1.205, 1.0, 0.118), (0, 1, 0), 'fluid', steps=24))
            o.append(lathe('rescap', pbarrel(0.019, 0.0, 0.013, 0.003), (1.205, 1.045, 0.118), (0, 1, 0), 'dark', steps=24))
            o.append(tube('resline', [(1.205, 1.0, 0.118), (1.215, 0.96, 0.13), tuple(pv + Vector((0.06, 0.02, -0.03)))], [0.004] * 3, 'rubber', bevel_res=3))
    # braided lines: master cylinder -> each caliper
    top = (1.24, 0.905, 0.12)
    for sd in (-1, 1):
        p = (FA[0] + math.cos(CAL_T) * 0.18 + 0.03, FA[1] + math.sin(CAL_T) * 0.18 + 0.12, sd * 0.098)
        f42, f22 = fork_pt(0.42), fork_pt(0.22)
        o.append(tube(f'line{sd}', [top, (1.29, 0.8, sd * 0.07), (f42.x - 0.045, f42.y, sd * 0.08), (f22.x - 0.05, f22.y, sd * 0.1), p],
                      [0.0042] * 5, 'rubber', bevel_res=3))
    return o


def _fork_plate(name, outline, z0, z1, material, bevel):
    """Outline in the fork frame (x, y), extruded across z."""
    bm = bmesh.new()
    vs = [bm.verts.new(gl(fk(x, y, z0))) for x, y in outline]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=gl((0, 0, z1 - z0)), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = lib.from_bmesh(name, bm, material)
    m = ob.modifiers.new('bevel', 'BEVEL'); m.width = bevel; m.segments = 2; m.limit_method = 'ANGLE'
    return lib.smooth(lib.bake(ob), 40)


# ---------------------------------------------------------------- fender (carbon on the M 1000 RR)
def fender():
    """Shell swept round the wheel axis (arc 40 -> 122 deg, inner radius 305 mm) as a Sub-D cage: a domed
    section that tapers at both ends, plus the fork-mounted arms. Carbon, as on the real bike."""
    secs = []
    n = 9
    for i in range(n):
        t = i / (n - 1)
        a = math.radians(40 + (122 - 40) * t)
        taper = 1 - 0.3 * abs(2 * t - 1) ** 2
        hw, h = 0.07 * taper, 0.03 * (0.75 + 0.25 * taper)
        R0 = 0.305
        rad = Vector((math.cos(a), math.sin(a), 0))
        c = FAv + rad * R0
        # section: (lateral, radial) points of a domed channel, wraps over the tyre
        sec2 = [(hw, 0.0), (hw * 0.95, h * 0.7), (hw * 0.6, h), (-hw * 0.6, h), (-hw * 0.95, h * 0.7), (-hw, 0.0),
                (-hw * 0.9, 0.004), (hw * 0.9, 0.004)]
        secs.append(lib.ring(tuple(c), (0, 0, 1), tuple(rad), sec2))
    fe = subd_loft('fenderShell', secs, 'carbon', crease={0: 0.8, 5: 0.8, 'rings': {0: 1.0, n - 1: 1.0}})
    lib.set_uv(fe, lib.uv_cyl(FA, (0, 0, 1), 6.0))
    o = [fe]
    for sd in (-1, 1):
        arm = inflate([(1.405, 0.6), (1.49, 0.618), (1.505, 0.575), (1.47, 0.495), (1.425, 0.462), (1.402, 0.5)], 0.004)
        z0 = 0.07 if sd > 0 else -0.084
        p = plate(f'farm{sd}', arm, (0, 0, 0), z0, z0 + 0.014, 'carbon', bevel=0.004)
        lib.set_uv(p, lib.uv_box(6.0)); o.append(p)
        o.append(lathe(f'fbolt{sd}', [(0.0, 0.0), (0.0075, 0.0), (0.0075, 0.0012), (0.006, 0.0018), (0.006, 0.0048), (0.0048, 0.006), (0.0, 0.006)],
                       (1.44, 0.49, sd * 0.084), (0, 0, sd), 'alu', steps=6, sharp=30))
    return o


# ---------------------------------------------------------------- radial M brake calipers
def caliper_outline(r0, r1, a, n=12):
    pts = [(math.cos(-a + 2 * a * i / n) * r1, math.sin(-a + 2 * a * i / n) * r1) for i in range(n + 1)]
    pts += [(math.cos(-a * 0.86 + 1.72 * a * i / n) * r0, math.sin(-a * 0.86 + 1.72 * a * i / n) * r0) for i in range(n, -1, -1)]
    return pts


def calipers(sd):
    zd, a = sd * 0.076, 0.36
    o = []
    outer = inflate(caliper_outline(0.116, 0.178, a), 0.004)
    inner = inflate(caliper_outline(0.118, 0.176, a * 0.92), 0.004)
    zo = (0.009, 0.027) if sd > 0 else (-0.027, -0.009)
    zi = (-0.025, -0.009) if sd > 0 else (0.009, 0.025)
    o.append(plate(f'cout{sd}', outer, FA, zd + zo[0], zd + zo[1], 'blue', rot=CAL_T, bevel=0.0045))
    o.append(plate(f'cin{sd}', inner, FA, zd + zi[0], zd + zi[1], 'blue', rot=CAL_T, bevel=0.004))
    br = [(math.cos(-a * 0.8 + 1.6 * a * i / 10) * r, math.sin(-a * 0.8 + 1.6 * a * i / 10) * r) for r, rng in ((0.182, range(11)),) for i in rng]
    br += [(math.cos(-a * 0.8 + 1.6 * a * i / 10) * 0.168, math.sin(-a * 0.8 + 1.6 * a * i / 10) * 0.168) for i in range(10, -1, -1)]
    o.append(plate(f'cbr{sd}', br, FA, zd - 0.015, zd + 0.015, 'blue', rot=CAL_T, bevel=0.003))
    for s in (-0.45, 0.45):                                   # piston-bore bulges
        th = CAL_T + s * a
        c = (FA[0] + math.cos(th) * 0.143, FA[1] + math.sin(th) * 0.143, zd + sd * 0.027)
        o.append(lathe(f'pist{sd}{s}', pbarrel(0.016, 0.0, 0.005, 0.002), c, (0, 0, sd), 'blue', steps=24))
    for s in (-1, 1):                                         # radial mount bolts
        th = CAL_T + s * a * 0.88
        p0 = (FA[0] + math.cos(th) * 0.172, FA[1] + math.sin(th) * 0.172, zd + sd * 0.006)
        p1 = (FA[0] + math.cos(th) * 0.21, FA[1] + math.sin(th) * 0.21, zd + sd * 0.006)
        o.append(tube(f'cbolt{sd}{s}', [p0, p1], [0.0055, 0.0055], 'alu', bevel_res=2))
    th = CAL_T + a * 0.7                                      # bleed nipple
    o.append(tube(f'bleed{sd}', [(FA[0] + math.cos(th) * 0.176, FA[1] + math.sin(th) * 0.176, zd + sd * 0.01),
                                 (FA[0] + math.cos(th) * 0.19, FA[1] + math.sin(th) * 0.19, zd + sd * 0.012)], [0.003] * 2, 'alu', bevel_res=2))
    return o


# ---------------------------------------------------------------- M Winglets
def catmull(P, n):
    """Centripetal-ish Catmull-Rom through P, resampled to n points by arc length."""
    P = [Vector(p) for p in P]
    dense = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(20):
            t = k / 20
            dense.append(0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    dense.append(P[-1])
    cum = [0.0]
    for a, b in zip(dense, dense[1:]):
        cum.append(cum[-1] + (b - a).length)
    out, j = [], 0
    for i in range(n):
        s = cum[-1] * i / (n - 1)
        while j < len(cum) - 2 and cum[j + 1] < s:
            j += 1
        f = (s - cum[j]) / max(1e-9, cum[j + 1] - cum[j])
        out.append(dense[j].lerp(dense[j + 1], f))
    return out


def winglet(sd):
    """Quarter-chord line traced from the side and front photos: root under the headlight brow -> outboard ->
    endplate raked back ~33 deg -> lower blade back into the side panel. NACA-like cambered section."""
    path = [(1.515, 0.702, 0.07), (1.512, 0.701, 0.16), (1.505, 0.696, 0.235), (1.495, 0.683, 0.278), (1.482, 0.655, 0.298), (1.465, 0.618, 0.302),
            (1.447, 0.585, 0.294), (1.43, 0.567, 0.276), (1.414, 0.566, 0.256), (1.398, 0.578, 0.236), (1.385, 0.592, 0.222)]
    path = [(x, y, sd * z) for x, y, z in path]
    nseg = len(path) - 1
    N, K = 96, 28
    Q = catmull(path, N + 1)

    def chord(t):
        k = t * nseg
        return 0.16 if k < 3 else (0.16 + (0.105 - 0.16) * (k - 3) / 3 if k < 6 else 0.105 + (0.075 - 0.105) * sstep(6, 9, k))

    def cdir(t):
        k = t * nseg
        pa = 0.3 if k < 3 else 0.3 + (0.1 - 0.3) * min(1, max(0, (k - 3) / 3))
        f = sstep(6.5, 9, k)
        return Vector((-math.cos(pa) + (-0.6 + math.cos(pa)) * f, math.sin(pa) + (0.25 - math.sin(pa)) * f, sd * 0.75 * f))

    foil = []
    for k in range(K):
        a = k / K * math.tau
        x = -0.5 * math.cos(a); xl = x + 0.5
        th = 0.6 * (0.2969 * math.sqrt(max(xl, 0)) - 0.126 * xl - 0.3516 * xl ** 2 + 0.2843 * xl ** 3 - 0.1015 * xl ** 4)
        foil.append((x, -math.copysign(1, math.sin(a) or 1) * th + 0.04 * math.sin(math.pi * xl), k / K))
    bm = bmesh.new()
    uvq = []
    rings = []
    for i in range(N + 1):
        t = i / N
        T = (Q[min(i + 1, N)] - Q[max(i - 1, 0)]).normalized()
        C = cdir(t); C = (C - T * C.dot(T)).normalized()
        Nn = T.cross(C).normalized()
        if sd < 0:
            Nn = -Nn
        c, h = chord(t), (0.0135 + 0.006 * math.sin(math.pi * t)) / 0.12
        ring = []
        for u, v, k in foil:
            p = Q[i] + C * (u * c) + Nn * (v * h)
            ring.append(bm.verts.new(gl(tuple(p))))
            uvq.append((t * 3.0, k))
        rings.append(ring)
    for i in range(N):
        for k in range(K):
            a, b, c, d = rings[i][k], rings[i][(k + 1) % K], rings[i + 1][(k + 1) % K], rings[i + 1][k]
            bm.faces.new((a, b, c, d))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = lib.from_bmesh(f'wing{sd}', bm, 'carbon')
    lib.set_uv(ob, lib.uv_box(7.0))
    lib.smooth(ob, 50)
    # root fillet where the upper blade meets the nose: small Sub-D fairing
    secs = [lib.ring((x, (y0 + y1) / 2, sd * 0.07), (0, 0, 1), (0, 1, 0), lib.octagon(w, (y1 - y0) / 2 + 0.001, 0.4))
            for x, y0, y1, w in ((1.58, 0.692, 0.698, 0.004), (1.54, 0.684, 0.706, 0.022), (1.48, 0.686, 0.704, 0.026), (1.45, 0.692, 0.698, 0.006))]
    fil = subd_loft(f'wroot{sd}', secs, 'carbon')
    lib.set_uv(fil, lib.uv_box(7.0))
    return [ob, fil]


def build():
    lib.replace_part('fork', fork())
    lib.replace_part('fender', fender())
    lib.replace_part('fcalR', calipers(1))
    lib.replace_part('fcalL', calipers(-1))
    lib.replace_part('wingR', winglet(1))
    lib.replace_part('wingL', winglet(-1))
