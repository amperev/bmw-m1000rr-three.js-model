"""Native bodywork on the ported fairing surface (blender/surface.py).

nose: upper fairing panel (livery in (s, y) UV space), gloss spine, tall ram-air intake with mesh, and slim
angular LED headlights redesigned from the front press photos (P90572495, P90572593): one projector in a
narrow lens that tucks under the intake, LED brow along the top edge and a light strip along the bottom
(the procedural build had two round projectors in a rounded pod)."""
import math
import lib
from surface import pskin, XY, mirS, onF, onFN, circle, band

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
        surround = [(0.064, 0.733, 0.005), (0.077, 0.701, 0.006), (0.184, 0.697, 0.008), (0.207, 0.729, 0.008), (0.2, 0.771, 0.008), (0.163, 0.777, 0.006), (0.082, 0.757, 0.006)]
        lens = [(0.071, 0.724, 0.005), (0.084, 0.707, 0.006), (0.18, 0.703, 0.008), (0.2, 0.728, 0.008), (0.194, 0.763, 0.008), (0.16, 0.768, 0.006), (0.09, 0.749, 0.006)]
        o.append(pskin(f'hlSurround{sd}', side(surround, sd), 'gloss', off=0.001, depth=0.001, bev=0.0015, color=False))
        o.append(pskin(f'hlLens{sd}', side(lens, sd), 'steel', off=0.0035, depth=0.0015, bev=0.002, color=False))
        for cs, cy, cr in ((0.158, 0.736, 0.017), (0.112, 0.73, 0.0105)):
            o.append(pskin(f'projRing{sd}{cs}', side(circle(cs, cy, cr + 0.003), sd), 'dark', off=0.0052, depth=0.001, bev=0.001, r=0, color=False))
            o.append(pskin(f'proj{sd}{cs}', side(circle(cs, cy, cr), sd), 'proj', off=0.0068, depth=0.001, bev=0.0015, r=0, color=False))
        o.append(pskin(f'drl{sd}', side(band([(0.092, 0.752), (0.13, 0.762), (0.165, 0.768), (0.19, 0.762)], 0.0052), sd), 'led', off=0.0062, depth=0.0008, bev=0.0012, r=0.002, color=False))
        o.append(pskin(f'ledLow{sd}', side(band([(0.088, 0.714), (0.14, 0.71), (0.178, 0.709), (0.195, 0.726)], 0.0038), sd), 'led', off=0.0062, depth=0.0008, bev=0.0012, r=0.002, color=False))
        p, n = onF(1.39, 0.735, sd), onFN(1.39, 0.735, sd)
        o.append(lib.lathe(f'nbolt{sd}', [(0.0, 0.0), (0.006, 0.0), (0.006, 0.001), (0.005, 0.0015), (0.005, 0.004), (0.004, 0.005), (0.0, 0.005)], tuple(p), tuple(n), 'alu', steps=6, sharp=30))
    # inner cowl so the cockpit opening shows dark trim rather than daylight
    o.append(lib.se_loft('cowl', [(1.43, 0.75, 0.95, 0.07, 0.05, 2.6), (1.40, 0.72, 0.985, 0.15, 0.11, 3), (1.34, 0.72, 0.99, 0.16, 0.12, 3.2),
                                  (1.30, 0.75, 0.975, 0.14, 0.1, 3), (1.285, 0.78, 0.95, 0.09, 0.06, 2.6)], 'satin', seg=24, ring=36))
    return o


def build_nose():
    lib.replace_part('nose', nose())
