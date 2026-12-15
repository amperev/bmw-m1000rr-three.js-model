"""Native chassis: aluminium bridge frame (deep spars swept along the traced spline), steering head, swingarm
pivot; underslung swingarm (upper beam + lower brace sweeps, axle blocks, adjusters); full-floater shock with a
helical spring (Bezier tube) and remote reservoir; tubular subframe and battery box; rearsets with knurled pegs;
525 chain with figure-eight link plates and rollers around both sprockets. Follows src/chassis.js."""
import math
import bmesh
from mathutils import Vector
import lib
from lib import gl, lathe, tube, sweep
from wheels_brakes import plate, inflate, ring_profile, RA, RR
from front import pbarrel, fk, OFS, DIR, RAKE

PIV = (0.615, 0.43, 0.0)
SPAR = [(1.205, 0.815), (1.10, 0.775), (0.96, 0.732), (0.84, 0.697), (0.745, 0.664), (0.685, 0.61), (0.652, 0.52), (0.63, 0.42), (0.632, 0.355)]


def sstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def frameW(x):
    return 0.06 + 0.125 * sstep(1.22, 0.98, x) - 0.02 * sstep(0.80, 0.64, x)


def steer_pt(L):
    BACK = Vector((-math.cos(RAKE), -math.sin(RAKE), 0))
    return Vector(fk(0, L, 0)) + BACK * OFS


def hexbolt(name, pos, axis, r=0.006, material='alu'):
    return lathe(name, [(0.0, 0.0), (r * 1.25, 0.0), (r * 1.25, 0.0012), (r, 0.0018), (r, r * 0.8), (r * 0.8, r), (0.0, r)], pos, axis, material, steps=6, sharp=30)


def frame():
    o = []
    for sd in (-1, 1):
        pts = [(x, y, sd * frameW(x)) for x, y in SPAR]
        o.append(sweep(f'spar{sd}', pts, lambda t: (0.015, 0.086 + (0.05 - 0.086) * sstep(0, 0.5, t) + 0.045 * sstep(0.55, 0.9, t), 4.5), 'frame', seg=90, ring=36))
        h = steer_pt(0.46) + Vector((0, 0, sd * 0.03))
        o.append(tube(f'hanger{sd}', [tuple(h), (1.17, 0.73, sd * 0.11), (1.13, 0.70, sd * 0.155)], [0.018] * 3, 'frame', bevel_res=4))
        o.append(hexbolt(f'fb{sd}', (0.64, 0.6, sd * (frameW(0.64) + 0.016)), (0, 0, sd), 0.008))
    a, b = steer_pt(0.42), steer_pt(0.68); L = (b - a).length
    o.append(lathe('head', [(0.012, 0.0), (0.033, 0.0), (0.037, 0.008), (0.035, 0.03), (0.034, L - 0.03), (0.037, L - 0.008), (0.033, L), (0.012, L), (0.012, 0.0)],
                   tuple(a), tuple(DIR), 'frame', steps=36))
    o.append(lathe('pivbolt', pbarrel(0.012, -0.21, 0.21, 0.002), PIV, (0, 0, 1), 'alu', steps=20))
    for sd in (-1, 1):
        o.append(lathe(f'ecc{sd}', ring_profile(0.012, 0.028, 0.178 if sd > 0 else -0.2, 0.2 if sd > 0 else -0.178, 0.002), PIV, (0, 0, 1), 'frame', steps=32))
        o.append(lathe(f'pnut{sd}', ring_profile(0.0, 0.019, 0.2 if sd > 0 else -0.208, 0.208 if sd > 0 else -0.2, 0.0015), PIV, (0, 0, 1), 'alu', steps=6, sharp=30))
    return o


def swingarm():
    o = []
    for sd in (-1, 1):
        z = sd * 0.153
        o.append(sweep(f'upper{sd}', [(0.635, 0.455, z * 0.96), (0.48, 0.43, z), (0.28, 0.395, z), (0.09, 0.358, z), (0.0, 0.343, z)],
                       lambda t: (0.019, 0.04 + (0.026 - 0.04) * t, 4), 'frame', seg=60, ring=32))
        o.append(sweep(f'lower{sd}', [(0.61, 0.39, z * 0.96), (0.46, 0.315, z), (0.3, 0.278, z), (0.16, 0.285, z), (0.05, 0.315, z)],
                       lambda t: (0.017, 0.026 + (0.018 - 0.026) * t, 4), 'frame', seg=50, ring=28))
        o.append(plate(f'ablock{sd}', inflate([(-0.055, 0.29), (0.075, 0.30), (0.08, 0.372), (-0.04, 0.37)], 0.005), (0, 0, 0), z - 0.021, z + 0.021, 'frame', bevel=0.006))
        z0 = 0.175 if sd > 0 else -0.181
        o.append(plate(f'adj{sd}', inflate([(-0.06, 0.34), (0.07, 0.345), (0.07, 0.3), (-0.06, 0.296)], 0.0013), (0, 0, 0), z0, z0 + 0.006, 'alu', bevel=0.0015))
        o.append(lathe(f'anut{sd}', ring_profile(0.0, 0.026, 0.176 if sd > 0 else -0.186, 0.186 if sd > 0 else -0.176, 0.002), RA, (0, 0, 1), 'alu', steps=6, sharp=30))
        o.append(tube(f'adjbolt{sd}', [(0.085, 0.322, sd * 0.176), (0.14, 0.322, sd * 0.176)], [0.006] * 2, 'alu', bevel_res=2))
    o.append(lathe('pivhouse', ring_profile(0.012, 0.03, -0.172, 0.172, 0.004), PIV, (0, 0, 1), 'frame', steps=32))
    o.append(sweep('cross', [(0.525, 0.415, -0.16), (0.525, 0.42, 0.0), (0.525, 0.415, 0.16)], lambda t: (0.04, 0.028, 4), 'frame', seg=12, ring=28, side=(1, 0, 0)))
    o.append(plate('rocker', inflate([(0.56, 0.37), (0.50, 0.33), (0.52, 0.30), (0.58, 0.33)], 0.003), (0, 0, 0), -0.04, 0.04, 'dark', bevel=0.004))
    return o


def shock():
    A, B = Vector((0.53, 0.36, 0)), Vector((0.47, 0.66, 0)); d = B - A; L = d.length; dn = d.normalized()
    prof = [(0.0, 0.0), (0.012, 0.0), (0.014, 0.02), (0.0085, 0.03), (0.0085, 0.13 * L), (0.02, 0.13 * L), (0.04, 0.10 * L + 0.012), (0.04, 0.14 * L),
            (0.02, 0.14 * L + 0.004), (0.02, 0.55 * L), (0.026, 0.58 * L), (0.026, L - 0.025), (0.02, L - 0.012), (0.014, L), (0.0, L)]
    o = [lathe('damper', prof, tuple(A), tuple(d), 'dark', steps=32)]
    o.append(lathe('preload', ring_profile(0.02, 0.04, 0.1 * L, 0.14 * L, 0.003), tuple(A), tuple(d), 'gold', steps=32))
    n = Vector((d.y, -d.x, 0)).normalized(); bz = Vector((0, 0, 1)); pts = []
    for i in range(121):
        t = i / 120; a = t * 7.5 * math.tau
        pts.append(tuple(A + dn * (L * (0.145 + 0.42 * t)) + n * (math.cos(a) * 0.034) + bz * (math.sin(a) * 0.034)))
    o.append(tube('spring', pts, [0.0048] * len(pts), 'spring', bevel_res=2, res=3))
    o.append(lathe('reservoir', pbarrel(0.022, 0.03, 0.09, 0.003), (0.42, 0.62, 0.0), (0, 0, 1), 'dark', steps=24))
    o.append(lathe('rescap', pbarrel(0.016, 0.09, 0.1, 0.002), (0.42, 0.62, 0.0), (0, 0, 1), 'gold', steps=20))
    o.append(tube('reshose', [(0.465, 0.64, 0.02), (0.44, 0.645, 0.04), (0.42, 0.62, 0.04)], [0.006] * 3, 'rubber', bevel_res=3))
    return o


def subframe():
    o = []
    for sd in (-1, 1):
        o.append(tube(f'sfu{sd}', [(0.64, 0.745, sd * 0.1), (0.42, 0.80, sd * 0.088), (0.2, 0.86, sd * 0.075), (-0.02, 0.92, sd * 0.065)], [0.012] * 4, 'frame', bevel_res=4))
        o.append(tube(f'sfl{sd}', [(0.60, 0.52, sd * 0.115), (0.45, 0.63, sd * 0.1), (0.3, 0.75, sd * 0.088), (0.17, 0.85, sd * 0.08)], [0.011] * 4, 'frame', bevel_res=4))
        o.append(tube(f'sfs{sd}', [(0.42, 0.79, sd * 0.088), (0.39, 0.73, sd * 0.094), (0.36, 0.67, sd * 0.1)], [0.009] * 3, 'frame', bevel_res=3))
    o.append(tube('sfx', [(0.1, 0.9, -0.07), (0.1, 0.905, 0.0), (0.1, 0.9, 0.07)], [0.01] * 3, 'frame', bevel_res=3))
    o.append(lib.se_loft('battery', [(0.66, 0.60, 0.755, 0.075, 0.085, 3.4), (0.56, 0.60, 0.77, 0.085, 0.095, 3.6), (0.46, 0.62, 0.775, 0.08, 0.09, 3.4), (0.38, 0.66, 0.78, 0.06, 0.07, 2.8)],
                         'satin', seg=20, ring=36))
    return o


def rearset(sd):
    o = []
    z0 = 0.174 if sd > 0 else -0.186
    o.append(plate(f'rsplate{sd}', inflate([(0.625, 0.515), (0.56, 0.49), (0.47, 0.432), (0.43, 0.405), (0.45, 0.375), (0.53, 0.39), (0.615, 0.40)], 0.0017),
                   (0, 0, 0), z0, z0 + 0.012, 'alu', bevel=0.002))
    kn = [(0.0, 0.0), (0.009, 0.0)]
    for i in range(6):
        kn += [(0.011, 0.006 + i * 0.012), (0.0095, 0.012 + i * 0.012)]
    kn += [(0.011, 0.075), (0.008, 0.078), (0.0, 0.078)]
    o.append(lathe(f'peg{sd}', kn, (0.445, 0.405, sd * 0.18), (0, 0, sd), 'alu', steps=20))
    z1 = 0.188 if sd > 0 else -0.192
    o.append(plate(f'heel{sd}', inflate([(0.51, 0.47), (0.44, 0.445), (0.425, 0.425), (0.50, 0.435)], 0.001), (0, 0, 0), z1, z1 + 0.004, 'alu', bevel=0.001, bevel_segs=1))
    o.append(tube(f'link{sd}', [(0.45, 0.398, sd * 0.19), (0.585, 0.36, sd * 0.196)], [0.0065] * 2, 'dark', bevel_res=3))
    o.append(tube(f'lever{sd}', [(0.585, 0.36, sd * 0.196), (0.592, 0.36, sd * 0.235)], [0.008] * 2, 'alu', bevel_res=3))
    if sd < 0:
        o.append(tube('shiftrod', [(0.60, 0.385, -0.2), (0.69, 0.43, -0.175)], [0.004] * 2, 'alu', bevel_res=2))
    return o


def chain():
    """525 chain (15.875 mm pitch) wrapped round the 16T front and 44T rear sprockets."""
    Fs = (0.705, 0.405, 0.041); R = (0.0, RR, 0.111); Z = -0.125
    dx, dy = Fs[0] - R[0], Fs[1] - R[1]; dd = math.hypot(dx, dy); ph = math.atan2(dy, dx); al = math.acos((R[2] - Fs[2]) / dd)
    tu, tl = ph + al, ph - al
    pt = lambda c, t: (c[0] + math.cos(t) * c[2], c[1] + math.sin(t) * c[2])
    Ls = math.hypot(pt(Fs, tu)[0] - pt(R, tu)[0], pt(Fs, tu)[1] - pt(R, tu)[1])
    segs = [(Ls, lambda s, l: tuple(pt(R, tu)[k] + (pt(Fs, tu)[k] - pt(R, tu)[k]) * s / l for k in range(2))),
            (Fs[2] * (tu - tl), lambda s, l: pt(Fs, tu - s / Fs[2])),
            (Ls, lambda s, l: tuple(pt(Fs, tl)[k] + (pt(R, tl)[k] - pt(Fs, tl)[k]) * s / l for k in range(2))),
            (R[2] * (math.tau - (tu - tl)), lambda s, l: pt(R, tl - s / R[2]))]
    total = sum(l for l, _ in segs)

    def at(s):
        s %= total
        for l, f in segs:
            if s <= l:
                return f(s, l)
            s -= l
        return segs[0][1](0, 1)
    n = round(total / 0.015875); pitch = total / n
    h, r, w = pitch / 2, 0.0058, 0.0045            # figure-eight plate outline
    lp = [(-h + (2 * h) * k / 8, -(r + (w - r) * math.sin(math.pi * k / 8))) for k in range(9)]
    lp += [(h + math.cos(a) * r, math.sin(a) * r) for a in (math.radians(-90 + 22.5 * k) for k in range(1, 8))]
    lp += [(h - (2 * h) * k / 8, (r + (w - r) * math.sin(math.pi * k / 8))) for k in range(9)]
    lp += [(-h + math.cos(a) * r, math.sin(a) * r) for a in (math.radians(90 + 22.5 * k) for k in range(1, 8))]
    bms = {m: bmesh.new() for m in ('gold', 'dark', 'steel')}

    def add_plate(bm, cx, cy, ang, z0, z1):
        c, s = math.cos(ang), math.sin(ang)
        bot = [bm.verts.new(gl((cx + x * c - y * s, cy + x * s + y * c, z0))) for x, y in lp]
        top = [bm.verts.new(gl((cx + x * c - y * s, cy + x * s + y * c, z1))) for x, y in lp]
        bm.faces.new(bot[::-1]); bm.faces.new(top)
        for i in range(len(lp)):
            bm.faces.new((bot[i], bot[(i + 1) % len(lp)], top[(i + 1) % len(lp)], top[i]))

    def add_roller(bm, cx, cy):
        k = 10
        bot = [bm.verts.new(gl((cx + math.cos(i / k * math.tau) * 0.0046, cy + math.sin(i / k * math.tau) * 0.0046, Z - 0.0065))) for i in range(k)]
        top = [bm.verts.new(gl((cx + math.cos(i / k * math.tau) * 0.0046, cy + math.sin(i / k * math.tau) * 0.0046, Z + 0.0065))) for i in range(k)]
        bm.faces.new(bot[::-1]); bm.faces.new(top)
        for i in range(k):
            bm.faces.new((bot[i], bot[(i + 1) % k], top[(i + 1) % k], top[i]))
    for i in range(n):
        a, b = at(i * pitch), at((i + 1) * pitch)
        cx, cy = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; ang = math.atan2(b[1] - a[1], b[0] - a[0])
        off = 0.0045 if i % 2 else 0.0078
        bm = bms['dark' if i % 2 else 'gold']
        for s in (-1, 1):
            add_plate(bm, cx, cy, ang, Z + s * off - 0.0008, Z + s * off + 0.0008)
        add_roller(bms['steel'], a[0], a[1])
    o = []
    for m, bm in bms.items():
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o.append(lib.smooth(lib.from_bmesh(f'chain_{m}', bm, m), 50))
    st = math.tau / 16; teeth = []
    for i in range(16):
        a = i * st
        for rr, th in ((0.039, a), (0.045, a + st * 0.28), (0.045, a + st * 0.52), (0.039, a + st * 0.8)):
            teeth.append((math.cos(th) * rr, math.sin(th) * rr))
    o.append(plate('fsprocket', teeth, (Fs[0], Fs[1], 0.0), Z - 0.003, Z + 0.003, 'steel', bevel=0.0008, bevel_segs=1))
    o.append(plate('slider', inflate([(0.6, 0.47), (0.3, 0.42), (0.3, 0.4), (0.6, 0.45)], 0.0017), (0, 0, 0), -0.135, -0.12, 'rubber', bevel=0.002))
    return o


def build():
    lib.replace_part('frame', frame())
    lib.replace_part('swing', swingarm())
    lib.replace_part('shock', shock())
    lib.replace_part('subframe', subframe())
    lib.replace_part('rsR', rearset(1))
    lib.replace_part('rsL', rearset(-1))
    lib.replace_part('chain', chain())
