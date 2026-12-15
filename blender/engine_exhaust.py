"""Native exhaust: 4-2-1 titanium headers, collector, catalyst, pre-silencer box, link pipe and the hexagonal
titanium silencer with carbon end cap. Replaces the imported meshes of parts `headers`, `presil`, `can`.

Positions are bike-local glTF metres from refs/MEASUREMENTS.md (traced from P90572599):
  pre-silencer box x 0.37 -> 0.66, y 0.125 -> 0.222, ~220 mm wide; upper chamber x 0.51 -> 0.645 to y 0.26
  catalyst tube dia 60 mm, x 0.66 -> 0.85 at y ~0.186
  silencer: hex, axis (0.35, 0.343) -> (-0.035, 0.575), ~30 deg up, across flats ~170 mm
Header ports at x 1.118, y 0.515, z = +-0.034 / +-0.100 (cylinder spacing of src/exhaust.js)."""
import math
from mathutils import Vector
import lib
from lib import tube, lathe, subd_loft, ring, octagon, heat

PORT_Z = (-0.100, -0.034, 0.034, 0.100)


def bolt(name, pos, axis, r=0.006, material='alu'):
    """Flanged hex bolt head: a 6-step lathe is a true hexagon."""
    head = lathe(name, [(0.0, 0.0), (r * 1.25, 0.0), (r * 1.25, 0.0012), (r, 0.0018), (r, r * 0.8), (r * 0.8, r), (0.0, r)],
                 pos, axis, material, steps=6, sharp=30)
    return head


def headers():
    objs = []
    for z in PORT_Z:
        side = 1 if z > 0 else -1
        zs = side * 0.062                                         # each side pair merges (4 -> 2)
        pts = [(1.118, 0.515, z), (1.122, 0.44, z * 0.98), (1.104, 0.36, z * 0.95), (1.078, 0.282, z * 0.9),
               (1.045, 0.222, (z + zs) / 2), (1.0, 0.193, zs)]
        rad = [0.0172, 0.0176, 0.018, 0.0186, 0.0195, 0.0205]   # primaries open up toward the merge
        objs.append(tube(f'hdr{z:+.3f}', pts, rad, 'ti', colors=lambda t: heat(t * 0.62)))
        # port flange (lathe) and two studs
        objs.append(lathe(f'fl{z:+.3f}', [(0.0185, -0.004), (0.027, -0.004), (0.028, 0.003), (0.0185, 0.004)],
                          (1.1185, 0.51, z), (0.03, 1, 0), 'steel', steps=32))
        for dz in (-0.024, 0.024):
            objs.append(bolt(f'st{z:+.3f}{dz}', (1.1185, 0.515, z + dz), (0.03, 1, 0), 0.0045, 'steel'))
    for side in (1, -1):                                          # secondaries (2 -> 1)
        zs = side * 0.062
        pts = [(1.02, 0.2, zs * 1.02), (0.985, 0.186, zs), (0.95, 0.172, zs * 0.75), (0.915, 0.163, zs * 0.4), (0.885, 0.165, 0.012)]
        objs.append(tube(f'sec{side}', pts, [0.0215, 0.024, 0.025, 0.026, 0.027], 'ti', colors=lambda t: heat(0.55 + t * 0.12)))
    # collector into the catalyst: one smooth Bezier with growing radius, plus a pressed shell over the merge
    objs.append(tube('coll', [(0.9, 0.163, 0.012), (0.875, 0.172, 0.018), (0.845, 0.186, 0.025)], [0.03, 0.0315, 0.031], 'ti',
                     colors=lambda t: heat(0.67 + t * 0.1)))
    sec = [subd_sec(x, y, w, h) for x, y, w, h in ((0.935, 0.168, 0.05, 0.034), (0.9, 0.164, 0.083, 0.044), (0.87, 0.172, 0.06, 0.038), (0.845, 0.184, 0.036, 0.034))]
    objs.append(subd_loft('collShell', sec, 'tiShell', crease={'rings': {0: 0.6, 3: 0.6}}))
    objs.append(lathe('o2', [(0.0, 0.0), (0.008, 0.0), (0.008, 0.012), (0.011, 0.013), (0.011, 0.022), (0.0055, 0.024), (0.0055, 0.04), (0.0, 0.04)],
                      (0.905, 0.186, 0.035), (0.1, 0.35, 1.0), 'steel', steps=6, sharp=30))   # lambda sensor boss (hex)
    return objs


def subd_sec(x, y, w, h, zc=0.015):
    return ring((x, y, zc), (0, 0, 1), (0, 1, 0), octagon(w, h, 0.4))


def presil():
    objs = []
    # catalyst tube: lathe with weld bands, along the collector axis rearwards
    ct = [(0.0, 0.0), (0.026, 0.0), (0.03, 0.006), (0.031, 0.012), (0.03, 0.018), (0.03, 0.09), (0.0318, 0.095), (0.0318, 0.105),
          (0.03, 0.11), (0.03, 0.18), (0.034, 0.19), (0.0, 0.19)]
    objs.append(lathe('cat', ct, (0.85, 0.186, 0.025), (-1, 0.004, -0.04), 'tiDark', steps=40))
    # pressed box: chamfered octagon cage, flat creased floor, Sub-D
    st = [(0.372, 0.142, 0.196, 0.078), (0.384, 0.124, 0.212, 0.1), (0.42, 0.121, 0.218, 0.11), (0.58, 0.121, 0.222, 0.11),
          (0.632, 0.123, 0.222, 0.106), (0.652, 0.14, 0.214, 0.088), (0.668, 0.16, 0.206, 0.05)]
    sec = [subd_sec(x, (yb + yt) / 2, w, (yt - yb) / 2) for x, yb, yt, w in st]
    cr = {i: 0.8 for i in range(8)}; cr.update({6: 1.0, 7: 1.0, 5: 1.0, 0: 1.0})
    cr['rings'] = {0: 1.0, len(st) - 1: 1.0}
    objs.append(subd_loft('box', sec, 'tiDark', crease=cr))
    # upper chamber on the front half of the box
    up = [(0.47, 0.205, 0.226, 0.05), (0.5, 0.2, 0.27, 0.075), (0.62, 0.2, 0.278, 0.08), (0.655, 0.2, 0.25, 0.058)]
    sec = [subd_sec(x, (yb + yt) / 2, w, (yt - yb) / 2) for x, yb, yt, w in up]
    objs.append(subd_loft('upper', sec, 'tiDark', crease={**{i: 0.8 for i in range(8)}, 2: 1.0, 3: 1.0, 'rings': {0: 1.0, 3: 1.0}}))
    # stamped side ribs and mounting bosses
    for sd in (-1, 1):
        objs.append(tube(f'rib{sd}', [(0.41, 0.17, 0.015 + sd * 0.111), (0.5, 0.169, 0.015 + sd * 0.1115), (0.6, 0.17, 0.015 + sd * 0.111)],
                         [0.0045] * 3, 'tiDark', bevel_res=3))
    for x, y in ((0.40, 0.205), (0.6, 0.21)):
        objs.append(bolt(f'pb{x}', (x, y, 0.124), (0, 0.3, 1), 0.006))
    return objs


def can():
    objs = []
    # link pipe from the box outlet up into the silencer, with a slip-joint band
    lp = [(0.5, 0.235, 0.05), (0.47, 0.268, 0.09), (0.42, 0.295, 0.15), (0.375, 0.322, 0.215), (0.348, 0.343, 0.243)]
    objs.append(tube('link', lp, [0.027] * 5, 'ti', colors=lambda t: heat(0.85 + t * 0.15)))
    A, B = Vector((0.35, 0.343, 0.244)), Vector((-0.035, 0.575, 0.256))
    L = (B - A).length; u = (B - A).normalized()
    v = (Vector((0, 1, 0)) - u * u.y).normalized(); w = u.cross(v)        # w points outboard-ish
    objs.append(lathe('band', [(0.0285, -0.012), (0.031, -0.01), (0.031, 0.01), (0.0285, 0.012)], tuple(A - u * 0.03), tuple(u), 'tiShell', steps=32))
    # regular hexagon, flats top and bottom: 170 mm across flats (side view), slightly narrowed across corners
    hx = [(0.092 * math.cos(math.radians(a)), 0.085 * math.sin(math.radians(a)) / math.sin(math.radians(60))) for a in range(0, 360, 60)]
    hx = [(a, max(-0.085, min(0.085, b))) for a, b in hx]

    def S(t, s):
        c = A + u * t
        return ring(tuple(c), tuple(w), tuple(v), [(a * s, b * s) for a, b in hx])
    body = [S(0.0, 0.36), S(0.028, 0.6), S(0.075, 0.93), S(0.1, 1.0), S(L * 0.6, 1.0), S(L * 0.845, 1.0), S(L * 0.855, 0.985)]
    hexc = {i: 0.97 for i in range(6)}
    objs.append(subd_loft('canBody', body, 'tiShell', crease={**hexc, 'rings': {0: 0.3, len(body) - 1: 0.9}}))
    cap = [S(L * 0.852, 0.975), S(L * 0.865, 1.005), S(L * 0.95, 0.985), S(L * 0.985, 0.93), S(L, 0.86)]
    lib_cap = subd_loft('canCap', cap, 'carbon', crease={**hexc, 'rings': {0: 1.0, len(cap) - 1: 0.8}})
    lib.set_uv(lib_cap, lib.uv_cyl(tuple(A), tuple(u), 6.0))
    objs.append(lib_cap)
    # titanium outlet: rolled lip and bore (lathe), slightly below the can axis like the original
    oc = A + u * (L - 0.012) - v * 0.012
    objs.append(lathe('outlet', [(0.0, -0.032), (0.022, -0.032), (0.022, 0.014), (0.026, 0.018), (0.029, 0.014), (0.027, -0.022), (0.027, -0.032)],
                      tuple(oc), tuple(u), 'tiShell', steps=40))
    # hanger: swept bracket to the subframe and a bolt
    objs.append(tube('hanger', [(0.13, 0.54, 0.2), (0.18, 0.6, 0.17), (0.24, 0.66, 0.13)], [0.009, 0.008, 0.008], 'dark', bevel_res=3))
    objs.append(bolt('hb', (0.24, 0.66, 0.137), (0, 0, 1), 0.007))
    return [o for o in objs if o is not None]


def build():
    lib.replace_part('headers', headers())
    lib.replace_part('presil', presil())
    lib.replace_part('can', can())


# ---------------------------------------------------------------- engine (999 cc ShiftCam inline-four)
CYL_Z = (-0.1, -0.034, 0.034, 0.1)                    # cylinder centre planes (same as the header ports)
CYL_AX = Vector((0.085, 0.135, 0.0)).normalized()     # cylinder axis, ~32 deg forward of vertical (traced block)


def slab(name, outline, z0, z1, material, bevel=0.01, segs=3):
    """Side-view (x, y) outline extruded across the bike with a rounded Bevel: the casting blocks."""
    from wheels_brakes import plate, inflate
    # src/geom.js slab() bevels grow the outline outward; Blender's Bevel cuts in, so pre-inflate
    return plate(name, inflate(outline, bevel * 0.85), (0.0, 0.0, 0.0), z0, z1, material, bevel=bevel, bevel_segs=segs)


def cover(name, x, y, z0, r, depth, sd=1, sx=1.0, sy=1.0, material='engine', steps=56):
    """Domed engine cover (lathe), optionally oval (sx, sy), facing outboard on side sd."""
    prof = [(0.0, 0.0), (r * 1.05, 0.0), (r * 1.02, 0.004), (r * 0.98, depth * 0.55), (r * 0.85, depth * 0.85), (r * 0.55, depth), (0.0, depth)]
    ob = lathe(name, prof, (x, y, z0), (0, 0, sd), material, steps=steps)
    c = lib.gl((x, y, z0))
    for v in ob.data.vertices:                         # glTF x -> Blender x, glTF y -> Blender z
        v.co.x = c.x + (v.co.x - c.x) * sx; v.co.z = c.z + (v.co.z - c.z) * sy
    return ob


def bolt_ring(tag, x, y, z, rx, ry, n, sd, r=0.0045, a0=0.0):
    return [bolt(f'{tag}{i}', (x + math.cos(a0 + i / n * math.tau) * rx, y + math.sin(a0 + i / n * math.tau) * ry, z), (0, 0, sd), r) for i in range(n)]


def engine():
    o = []
    # crankcase (traced side profile), castings rounded with a Bevel
    case = [(0.64, 0.40), (0.625, 0.33), (0.66, 0.29), (0.75, 0.285), (1.0, 0.28), (1.035, 0.29), (1.04, 0.31), (1.0, 0.36), (0.93, 0.47),
            (0.88, 0.60), (0.80, 0.625), (0.72, 0.60), (0.66, 0.54)]
    o.append(slab('case', case, -0.14, 0.14, 'engine', 0.014))
    # cylinder block: core plus four lathed barrel castings standing out of the front face
    o.append(slab('block', [(0.861, 0.43), (1.005, 0.34), (1.09, 0.475), (0.946, 0.565)], -0.13, 0.13, 'engine', 0.008))
    n = Vector((CYL_AX.y, -CYL_AX.x, 0))               # forward normal of the front face
    for z in CYL_Z:
        base = Vector((1.005, 0.34, z)) - n * 0.02 + CYL_AX * 0.004
        o.append(lathe(f'barrel{z}', [(0.0, 0.0), (0.034, 0.0), (0.036, 0.006), (0.036, 0.15), (0.034, 0.156), (0.0, 0.156)],
                       tuple(base), tuple(CYL_AX), 'engine', steps=32))
    # cylinder head and ShiftCam cam cover: Sub-D cages over the traced side quads, creased edges
    def box(quad, z0, z1, crease=0.85):
        sec = [[(x, y, z) for x, y in quad] for z in (z0, z0 + 0.012, z1 - 0.012, z1)]
        return sec, {**{i: crease for i in range(len(quad))}, 'rings': {0: 1.0, 3: 1.0}}
    sec, cr = box([(0.942, 0.568), (1.094, 0.472), (1.147, 0.557), (0.995, 0.653)], -0.135, 0.135)
    o.append(subd_loft('head', sec, 'mag', crease=cr))
    sec, cr = box([(1.012, 0.642), (1.13, 0.568), (1.154, 0.606), (1.036, 0.68)], -0.122, 0.122, 0.7)
    o.append(subd_loft('camcover', sec, 'engine', crease=cr))
    top = Vector((1.083, 0.625, 0.0)); up = Vector((0.53, 0.848, 0)).normalized()      # cover top centre and normal
    for z in CYL_Z:                                    # ignition coil caps (lathe) and plug-well bosses
        p = top + up * 0.008; p.z = z
        o.append(lathe(f'coil{z}', [(0.0, 0.0), (0.017, 0.0), (0.017, 0.012), (0.014, 0.018), (0.0, 0.019)], tuple(p), tuple(up), 'plastic', steps=24))
        o.append(lathe(f'well{z}', [(0.017, -0.004), (0.023, -0.004), (0.023, 0.004), (0.017, 0.006)], tuple(p), tuple(up), 'mag', steps=24))
    o.append(tube('camrib', [(1.035, 0.655, -0.11), (1.04, 0.655, 0.0), (1.035, 0.655, 0.11)], [0.006] * 3, 'mag', bevel_res=3))
    for i in range(6):                                 # cooling fins across the head face
        x0, y0 = 1.098 + i * 0.008, 0.49 + i * 0.013
        o.append(slab(f'fin{i}', [(x0, y0), (x0 + 0.004, y0 - 0.002), (x0 + 0.012, y0 + 0.012), (x0 + 0.008, y0 + 0.014)], -0.12, 0.12, 'mag', 0.0015, 1))
    # finned oil sump with a sight glass
    o.append(slab('sump', [(0.655, 0.31), (0.97, 0.30), (0.98, 0.215), (0.70, 0.205)], -0.125, 0.125, 'sump', 0.01))
    for i in range(4):
        y = 0.225 + i * 0.016
        o.append(slab(f'sfin{i}', [(0.70, y - 0.002), (0.92, y - 0.002), (0.92, y + 0.002), (0.70, y + 0.002)], -0.131, 0.131, 'sump', 0.0015, 1))
    o.append(lathe('sight', [(0.0, 0.125), (0.011, 0.125), (0.011, 0.133), (0.0, 0.133)], (0.80, 0.28, 0.0), (0, 0, 1), 'fluid', steps=20))
    # covers: clutch (right, oval), ignition (right), alternator (left), with bolt rings
    o.append(cover('clutch', 0.675, 0.53, 0.138, 0.07, 0.03, 1, 0.85, 1.06))
    o.append(cover('clutchCap', 0.68, 0.535, 0.164, 0.042, 0.01, 1, material='mag'))
    o += bolt_ring('cb', 0.675, 0.53, 0.166, 0.063 * 0.85, 0.063 * 1.06, 11, 1)
    o.append(cover('ign', 0.88, 0.32, 0.138, 0.05, 0.022, 1))
    o += bolt_ring('ib', 0.88, 0.32, 0.16, 0.044, 0.044, 6, 1, 0.004)
    o.append(cover('alt', 0.88, 0.32, -0.138, 0.075, 0.026, -1))
    o += bolt_ring('ab', 0.88, 0.32, -0.162, 0.066, 0.066, 8, -1)
    o.append(slab('sprCover', [(0.79, 0.47), (0.69, 0.48), (0.645, 0.43), (0.66, 0.36), (0.75, 0.34), (0.80, 0.38)], -0.19, -0.17, 'engine', 0.005))
    o.append(slab('lPanel', [(0.79, 0.47), (0.66, 0.465), (0.64, 0.37), (0.70, 0.33), (0.79, 0.36)], -0.168, -0.148, 'satin', 0.006))
    # starter motor, oil filler, water pump, shift shaft
    o.append(lathe('starter', [(0.0, -0.03), (0.03, -0.03), (0.03, 0.1), (0.0, 0.1)], (0.80, 0.545, 0.0), (0, 0, 1), 'mag', steps=24))
    o.append(lathe('filler', [(0.0, 0.14), (0.016, 0.14), (0.016, 0.17), (0.0, 0.17)], (0.83, 0.43, 0.0), (0, 0, 1), 'alu', steps=16))
    o.append(lathe('wpump', [(0.0, -0.17), (0.04, -0.17), (0.04, -0.14), (0.0, -0.14)], (1.0, 0.27, 0.0), (0, 0, 1), 'mag', steps=30))
    o.append(lathe('shift', [(0.0, -0.17), (0.007, -0.17), (0.007, -0.14), (0.0, -0.14)], (0.69, 0.43, 0.0), (0, 0, 1), 'alu', steps=10))
    # throttle bodies with injector rail
    for z in CYL_Z:
        a, b = Vector((0.975, 0.6, z)), Vector((0.945, 0.705, z)); L = (b - a).length
        o.append(lathe(f'tb{z}', [(0.0, 0.0), (0.024, 0.0), (0.024, L * 0.35), (0.027, L * 0.38), (0.027, L * 0.62), (0.024, L * 0.65), (0.026, L - 0.006), (0.024, L), (0.0, L)],
                       tuple(a), tuple(b - a), 'alu', steps=24))
    o.append(tube('rail', [(0.96, 0.64, -0.13), (0.962, 0.642, 0.0), (0.96, 0.64, 0.13)], [0.008] * 3, 'dark', bevel_res=3))
    return o


def build_engine():
    lib.replace_part('engine', engine())
