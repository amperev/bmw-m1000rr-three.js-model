"""Native bodywork on the ported fairing surface (blender/surface.py).

nose: upper fairing panel (livery in (s, y) UV space), gloss spine, tall ram-air intake with mesh, and slim
angular LED headlights redesigned from the front press photos (P90572495, P90572593): one projector in a
narrow lens that tucks under the intake, LED brow along the top edge and a light strip along the bottom
(the procedural build had two round projectors in a rounded pod)."""
import math
import lib
from surface import pskin, skin, XY, mirS, onF, onFN, circle, band, sstep

UPPER = [(1.445, 0.975), (1.40, 1.006), (1.34, 1.04), (1.27, 1.07), (1.20, 1.09), (1.15, 1.10, 0.012), (1.148, 1.072, 0.01),
         (1.22, 1.05), (1.30, 1.02), (1.345, 0.986), (1.366, 0.93, 0.05), (1.352, 0.872, 0.04), (1.30, 0.84), (1.20, 0.826), (1.08, 0.812), (1.0, 0.802, 0.012),
         (0.986, 0.776, 0.01), (1.06, 0.754), (1.20, 0.738), (1.33, 0.721), (1.41, 0.712), (1.47, 0.703), (1.52, 0.696), (1.556, 0.69)]


def sym(half):
    """Closed outline from a right half whose ends sit on the centreline."""
    return half + mirS(half[1:-1])[::-1]


def side(pts, sd):
    return pts if sd > 0 else mirS(pts)


def nose():
    from surface import xn
    o = []
    up = XY(UPPER + [(xn(0.69) - 0.0005, 0.69)], 1, False)
    up[0] = (0.0, up[0][1], 0.02); up[-1] = (0.0, up[-1][1], 0.01)
    o.append(pskin('noseUpper', sym(up), 'paint', r=0.012))
    spine = [(0.0, 0.692, 0.01), (0.04, 0.694), (0.062, 0.722), (0.07, 0.775), (0.068, 0.85), (0.052, 0.905), (0.034, 0.952), (0.014, 0.968, 0.006), (0.0, 0.97, 0.006)]
    o.append(pskin('spine', sym(spine), 'gloss', off=0.0012, depth=0.0012, bev=0.0016, color=False))
    mouth = [(0.0, 0.724, 0.006), (0.03, 0.73), (0.046, 0.78), (0.05, 0.85), (0.031, 0.888), (0.0, 0.894, 0.006)]   # ~100 mm wide at the top, 60 at the bottom
    o.append(pskin('mouth', sym(mouth), 'hole', off=0.003, depth=0.001, bev=0.0012, r=0.01, color=False))
    grill = [(0.0, 0.742), (0.022, 0.748), (0.034, 0.79), (0.038, 0.842), (0.022, 0.872), (0.0, 0.876)]
    o.append(pskin('grill', sym(grill), 'hole', off=0.0032, depth=0.0008, bev=0.0008, r=0.008, color=False))   # deep black ram-air duct
    for sd in (1, -1):
        # slim angular eye sloping down towards the intake (press photos P90572495/P90572593): one small projector
        # and a light guide along the lower edge that hooks up at the outer end, not two round projector pods
        surround = [(0.062, 0.704, 0.005), (0.08, 0.692, 0.006), (0.152, 0.702, 0.012), (0.206, 0.727, 0.008), (0.214, 0.77, 0.006),
                    (0.19, 0.784, 0.006), (0.126, 0.766, 0.012), (0.071, 0.743, 0.005)]
        lens = [(0.07, 0.708, 0.004), (0.085, 0.699, 0.005), (0.15, 0.709, 0.01), (0.199, 0.732, 0.007), (0.206, 0.766, 0.005),
                (0.188, 0.776, 0.005), (0.13, 0.758, 0.01), (0.08, 0.736, 0.004)]
        o.append(pskin(f'hlSurround{sd}', side(surround, sd), 'gloss', off=0.001, depth=0.001, bev=0.0015, color=False))
        o.append(pskin(f'hlLens{sd}', side(lens, sd), 'steel', off=0.0035, depth=0.0015, bev=0.002, color=False))
        proj = [(0.147, 0.733, 0.005), (0.182, 0.744, 0.005), (0.182, 0.762, 0.005), (0.147, 0.752, 0.005)]
        ring = [(0.143, 0.729, 0.007), (0.186, 0.741, 0.007), (0.186, 0.766, 0.007), (0.143, 0.756, 0.007)]
        o.append(pskin(f'projRing{sd}', side(ring, sd), 'dark', off=0.0052, depth=0.001, bev=0.001, color=False))
        o.append(pskin(f'proj{sd}', side(proj, sd), 'proj', off=0.0068, depth=0.001, bev=0.0012, color=False))
        o.append(pskin(f'drl{sd}', side(band([(0.08, 0.708), (0.115, 0.709), (0.152, 0.716), (0.186, 0.733), (0.198, 0.75), (0.2, 0.765)], 0.0045), sd),
                       'led', off=0.0062, depth=0.0008, bev=0.0012, r=0.002, color=False))
        p, n = onF(1.39, 0.735, sd), onFN(1.39, 0.735, sd)
        o.append(lib.lathe(f'nbolt{sd}', [(0.0, 0.0), (0.006, 0.0), (0.006, 0.001), (0.005, 0.0015), (0.005, 0.004), (0.004, 0.005), (0.0, 0.005)], tuple(p), tuple(n), 'alu', steps=6, sharp=30))
    # inner cowl so the cockpit opening shows dark trim rather than daylight
    o.append(lib.se_loft('cowl', [(1.43, 0.75, 0.95, 0.07, 0.05, 2.6), (1.40, 0.72, 0.985, 0.15, 0.11, 3), (1.34, 0.72, 0.99, 0.16, 0.12, 3.2),
                                  (1.30, 0.75, 0.975, 0.14, 0.1, 3), (1.285, 0.78, 0.95, 0.09, 0.06, 2.6)], 'satin', seg=24, ring=36))
    return o


def build_nose():
    lib.replace_part('nose', nose())


# ---------------------------------------------------------------- side panels with gills
FA = (1.458, 0.297)


def side_outline():
    pts = [(1.425, 0.701, 0.008), (1.33, 0.711), (1.20, 0.727), (1.06, 0.742), (0.975, 0.748, 0.01), (0.88, 0.714), (0.76, 0.686), (0.665, 0.664, 0.006),
           (0.69, 0.646), (0.79, 0.622), (0.862, 0.594, 0.02), (0.92, 0.52), (0.975, 0.44), (1.025, 0.376), (1.055, 0.337, 0.01), (1.10, 0.334), (1.142, 0.333, 0.006)]
    for i in range(1, 11):
        t = i / 10; th = math.radians(174 + (112 - 174) * t); r = 0.318 + (0.352 - 0.318) * t
        pts.append((FA[0] + r * math.cos(th), FA[1] + r * math.sin(th), 0))
    return pts + [(1.372, 0.655), (1.405, 0.68)]


def gills():
    out = []
    for k in range(3):
        a = (1.197 - 0.052 * k, 0.607 - 0.004 * k); b = (1.103 - 0.045 * k, 0.49 + 0.022 * k); w = 0.015 - 0.0015 * k
        nx, ny = -(b[1] - a[1]), b[0] - a[0]; l = math.hypot(nx, ny); ox, oy = nx / l * w, ny / l * w
        m = ((a[0] + b[0]) / 2 + 0.012, (a[1] + b[1]) / 2 - 0.006)
        out.append([(a[0] + ox, a[1] + oy, 0.004), (m[0] + ox, m[1] + oy, 0), (b[0] + ox, b[1] + oy, 0.006), (b[0] - ox, b[1] - oy, 0.006),
                    (m[0] - ox, m[1] - oy, 0), (a[0] - ox, a[1] - oy, 0.004)])
    return out


def bolt_on(name, x, y, sd, r=0.006):
    p, n = onF(x, y, sd), onFN(x, y, sd)
    return lib.lathe(name, [(0.0, 0.0), (r * 1.25, 0.0), (r * 1.25, 0.0012), (r, 0.0018), (r, r * 0.8), (r * 0.8, r), (0.0, r)], tuple(p), tuple(n), 'alu', steps=6, sharp=30)


def side_panel(sd):
    o = [pskin(f'side{sd}', XY(side_outline(), sd), 'paint', r=0.012, holes=[XY(g, sd) for g in gills()], hr=0.004)]
    o.append(pskin(f'sideIn{sd}', XY([(1.22, 0.62), (1.12, 0.62), (1.0, 0.52), (1.02, 0.46), (1.08, 0.47), (1.21, 0.58)], sd), 'satin', off=-0.018, depth=0.002, bev=0.002, r=0.02, color=False))
    o += [bolt_on(f'sb{sd}{x}', x, y, sd) for x, y in ((1.03, 0.48), (0.80, 0.63), (1.33, 0.68))]
    return o


# ---------------------------------------------------------------- lower (race-number) panels
def Wlow(x, y):
    """176 mm half-width, tucked under at the bottom, stepped out behind x 0.8, rear edge curled in; plus a
    vertical crown and a rolled leading edge so it no longer reads as a flat plate from the front (HANDOFF 8.5)."""
    w = 0.176 + 0.022 * sstep(0.85, 0.75, x) - 0.032 * sstep(0.71, 0.645, x) - 0.05 * sstep(0.22, 0.12, y) - 0.02 * sstep(1.06, 1.15, x)
    w += 0.012 * math.sin(math.pi * min(1, max(0, (y - 0.12) / 0.47)))        # crown
    w -= 0.012 * sstep(1.09, 1.15, x) * sstep(0.2, 0.32, y)                    # rolled leading edge
    return w


LOWER = [(0.84, 0.585), (0.905, 0.515), (0.96, 0.44), (1.01, 0.375), (1.05, 0.33), (1.10, 0.325), (1.14, 0.322, 0.01), (1.15, 0.24), (1.125, 0.17), (1.075, 0.132, 0.02),
         (1.0, 0.124), (0.88, 0.12), (0.77, 0.128, 0.02), (0.705, 0.17), (0.668, 0.25), (0.65, 0.33), (0.655, 0.42, 0.02), (0.70, 0.468), (0.77, 0.52)]


def lower_panel(sd):
    o = [skin(f'low{sd}', LOWER, Wlow, sd, 'gloss', r=0.03, depth=0.0025, bev=0.003)]
    for x, y in ((0.70, 0.30), (0.99, 0.16), (0.92, 0.5)):
        o.append(lib.lathe(f'lb{sd}{x}', [(0.0, 0.0), (0.0075, 0.0), (0.0075, 0.0012), (0.006, 0.0018), (0.006, 0.0048), (0.0048, 0.006), (0.0, 0.006)],
                           (x, y, sd * (Wlow(x, y) + 0.001)), (0, 0, sd), 'alu', steps=6, sharp=30))
    return o


def tank_side(sd):
    return [pskin(f'tcov{sd}', XY([(0.556, 0.797, 0.008), (0.585, 0.75), (0.66, 0.712), (0.78, 0.706), (0.90, 0.733), (0.986, 0.758), (1.0, 0.786, 0.01), (0.93, 0.80), (0.75, 0.80)], sd), 'paint', r=0.012)]


# ---------------------------------------------------------------- lofted bodywork
def belly():
    o = [lib.se_loft('belly', [(1.165, 0.22, 0.34, 0.07, 0.09, 2.4), (1.145, 0.15, 0.36, 0.125, 0.14, 3), (1.08, 0.13, 0.39, 0.148, 0.158, 3.4), (0.98, 0.125, 0.43, 0.152, 0.165, 3.6),
                                (0.90, 0.135, 0.47, 0.148, 0.165, 3.4), (0.86, 0.165, 0.48, 0.13, 0.15, 2.8), (0.848, 0.2, 0.47, 0.08, 0.1, 2.2)], 'plastic', seg=40, ring=44)]
    for sd in (-1, 1):
        o.append(lib.lathe(f'bb{sd}', [(0.0, 0.0), (0.0075, 0.0), (0.0075, 0.0012), (0.006, 0.0018), (0.006, 0.0048), (0.0048, 0.006), (0.0, 0.006)], (1.06, 0.33, sd * 0.157), (0, 0, sd), 'alu', steps=6, sharp=30))
    return o


def tank():
    o = [lib.se_loft('tank', [(1.105, 0.80, 0.93, 0.16, 0.10, 2.6), (1.08, 0.78, 0.962, 0.195, 0.13, 3.2), (1.0, 0.765, 0.985, 0.205, 0.14, 3.6), (0.90, 0.755, 0.998, 0.2, 0.135, 3.6),
                              (0.80, 0.745, 1.008, 0.185, 0.12, 3.4), (0.70, 0.745, 1.0, 0.165, 0.1, 3.2), (0.62, 0.755, 0.95, 0.14, 0.085, 3.0), (0.575, 0.77, 0.88, 0.12, 0.07, 2.6),
                              (0.555, 0.79, 0.84, 0.09, 0.05, 2.2)], 'body', seg=72, ring=64, planar_uv=True)]
    o.append(lib.lathe('fillerRing', [(0.0, 0.963), (0.033, 0.96), (0.036, 0.963), (0.036, 0.969), (0.033, 0.972), (0.0, 0.972)], (0.985, 0.0, 0.0), (0, 1, 0), 'dark', steps=36))
    o.append(lib.lathe('fillerCap', [(0.0, 0.972), (0.0265, 0.972), (0.028, 0.9735), (0.028, 0.9745), (0.0265, 0.976), (0.0, 0.976)], (0.985, 0.0, 0.0), (0, 1, 0), 'mag', steps=36))
    for i in range(5):
        a = i / 5 * math.tau
        o.append(lib.lathe(f'fcb{i}', [(0.0, 0.0), (0.0035, 0.0), (0.0035, 0.002), (0.0028, 0.003), (0.0, 0.003)], (0.985 + math.cos(a) * 0.032, 0.976, math.sin(a) * 0.032), (0, 1, 0), 'alu', steps=6))
    return o


def seat():
    return [lib.se_loft('seat', [(0.585, 0.79, 0.835, 0.07, 0.05, 2.4), (0.54, 0.775, 0.848, 0.10, 0.085, 3.4), (0.45, 0.77, 0.843, 0.125, 0.115, 3.6), (0.35, 0.775, 0.85, 0.135, 0.125, 3.6),
                                (0.26, 0.79, 0.868, 0.125, 0.11, 3.2), (0.222, 0.81, 0.875, 0.09, 0.07, 2.6)], 'seat', seg=44, ring=44)]


def seat_cover(sd):
    """Lower edge on the photo's line y = 0.875 - 0.567 x, from the tail to the frame: half superellipse loft."""
    st = [(0.64, 0.60, 0.80, 0.11, 0.12, 3), (0.52, 0.585, 0.81, 0.125, 0.13, 3.4), (0.42, 0.632, 0.822, 0.128, 0.13, 3.4), (0.32, 0.69, 0.84, 0.125, 0.128, 3.2),
          (0.22, 0.748, 0.862, 0.115, 0.118, 3), (0.10, 0.818, 0.9, 0.1, 0.1, 2.8), (0.0, 0.872, 0.925, 0.08, 0.08, 2.6)]
    a0, a1 = (-math.pi / 2, math.pi / 2) if sd > 0 else (math.pi / 2, math.pi * 1.5)
    o = [lib.se_loft(f'scov{sd}', st, 'plasticDS', seg=48, ring=40, caps=False, a0=a0, a1=a1)]
    o.append(lib.lathe(f'scb{sd}', [(0.0, 0.0), (0.0075, 0.0), (0.0075, 0.0012), (0.006, 0.0018), (0.006, 0.0048), (0.0048, 0.006), (0.0, 0.006)], (0.48, 0.74, sd * 0.13), (0, 0, sd), 'alu', steps=6, sharp=30))
    return o


def tail():
    return [lib.se_loft('tail', [(-0.13, 0.998, 1.012, 0.012, 0.01, 2), (-0.11, 0.975, 1.02, 0.042, 0.036, 2.6), (-0.06, 0.948, 1.024, 0.068, 0.058, 3), (0.0, 0.922, 1.022, 0.088, 0.074, 3.2),
                                (0.08, 0.898, 1.012, 0.106, 0.088, 3.3), (0.15, 0.882, 0.994, 0.118, 0.096, 3.3), (0.20, 0.866, 0.948, 0.122, 0.1, 3.1), (0.235, 0.835, 0.89, 0.12, 0.095, 2.8),
                                (0.255, 0.83, 0.86, 0.1, 0.08, 2.4)], 'body', seg=64, ring=56, planar_uv=True)]


def plate():
    from wheels_brakes import plate as xplate, inflate
    o = [xplate('hanger', inflate([(-0.06, 0.955), (-0.115, 0.958), (-0.235, 0.725), (-0.245, 0.698), (-0.222, 0.695), (-0.207, 0.73), (-0.09, 0.93)], 0.003),
                (0, 0, 0), -0.018, 0.018, 'satin', bevel=0.004)]
    o.append(xplate('larm', inflate([(-0.09, 0.952), (-0.205, 0.962), (-0.212, 0.975), (-0.10, 0.968)], 0.0015), (0, 0, 0), -0.03, 0.03, 'satin', bevel=0.002))
    c, s_ = math.cos(-0.42), math.sin(-0.42)
    o.append(lib.se_loft('board', [(0.006, -0.065, 0.065, 0.08, 0.08, 8, 0.0), (-0.006, -0.065, 0.065, 0.08, 0.08, 8, 0.0)], 'satin', seg=2, ring=40,
                         xform=lambda p: (-0.2 + p[0] * c - p[1] * s_, 0.82 + p[0] * s_ + p[1] * c, p[2])))
    o.append(xplate('refl', [(-0.246, 0.699), (-0.24, 0.699), (-0.24, 0.725), (-0.246, 0.725)], (0, 0, 0), -0.025, 0.025, 'red', bevel=0.001))
    for sd in (-1, 1):
        o.append(lib.tube(f'stalk{sd}', [(-0.2, 0.968, sd * 0.03), (-0.2, 0.968, sd * 0.06)], [0.004, 0.004], 'satin', bevel_res=2))
        o.append(lib.se_loft(f'ind{sd}', [(-0.193, 0.962, 0.974, 0.012, 0.012, 3, sd * 0.07), (-0.223, 0.963, 0.973, 0.01, 0.01, 3, sd * 0.07)], 'amber', seg=4, ring=28))
    return o


def hugger():
    """Carbon rear hugger: Sub-D shell swept round the rear axle (32 -> 84 deg, inner radius 334 mm)."""
    from mathutils import Vector
    RA = Vector((0.0, 0.32, 0.0)); secs = []; n = 7
    for i in range(n):
        t = i / (n - 1); a = math.radians(32 + 52 * t); taper = 1 - 0.3 * abs(2 * t - 1) ** 2
        hw, h = 0.1 * taper, 0.022
        rad = Vector((math.cos(a), math.sin(a), 0)); c = RA + rad * 0.334
        secs.append(lib.ring(tuple(c), (0, 0, 1), tuple(rad), [(hw, 0.0), (hw * 0.95, h * 0.7), (hw * 0.6, h), (-hw * 0.6, h), (-hw * 0.95, h * 0.7), (-hw, 0.0), (-hw * 0.9, 0.004), (hw * 0.9, 0.004)]))
    hg = lib.subd_loft('hugger', secs, 'carbonDS', crease={0: 0.8, 5: 0.8, 'rings': {0: 1.0, n - 1: 1.0}})
    lib.set_uv(hg, lib.uv_cyl((0.0, 0.32, 0.0), (0, 0, 1), 6.0))
    return [hg]


def build_panels():
    for sd, tag in ((1, 'R'), (-1, 'L')):
        lib.replace_part(f'side{tag}', side_panel(sd))
        lib.replace_part(f'low{tag}', lower_panel(sd))
        lib.replace_part(f'tcov{tag}', tank_side(sd))
        lib.replace_part(f'scov{tag}', seat_cover(sd))
    lib.replace_part('belly', belly())
    lib.replace_part('tank', tank())
    lib.replace_part('seat', seat())
    lib.replace_part('tail', tail())
    lib.replace_part('plate', plate())
    lib.replace_part('hugger', hugger())
