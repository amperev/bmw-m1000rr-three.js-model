"""Native wheels and brakes: lathed tyres (120/70 ZR17, 200/55 ZR17) and carbon rims, split 5-spoke
carbon spokes (extruded Bezier outline + Bevel), drilled 320 mm floating front discs and 220 mm rear disc
(Boolean-drilled), carriers, bobbins, hubs, axles, sprocket. Replaces parts `fwheel` and `rwheel`;
the calipers (`fcalR`, `fcalL`, `rcal`) stay as they are.

Dimensions: refs/MEASUREMENTS.md and src/dims.js (loaded radii, rim half-widths, disc radii)."""
import math
import bmesh
import bpy
from mathutils import Vector
import lib
from lib import gl, lathe

WB, RF, RR = 1.458, 0.297, 0.320
FA, RA = (WB, RF, 0.0), (0.0, RR, 0.0)
RIM_F, RIM_R = 0.0445, 0.0762
DISC_F, DISC_R = 0.160, 0.110
AX = (0, 0, 1)                                    # wheel axis (glTF z, across the bike)


def lerp(a, b, t):
    return a + (b - a) * t


def tire_profile(R, sw, bw):
    rb, rc = 0.2159, R - sw * 0.9
    P = [(rb - 0.003, -bw)]
    for i in range(9):
        t = i / 8; P.append((lerp(rb, rc, t), -lerp(bw, sw, math.sin(t * math.pi / 2)) - (0.0025 if i == 2 else 0)))
    for i in range(1, 48):
        f = -math.pi / 2 + math.pi * i / 48; P.append((rc + (R - rc) * math.cos(f), sw * math.sin(f)))
    for i in range(8, -1, -1):
        t = i / 8; P.append((lerp(rb, rc, t), lerp(bw, sw, math.sin(t * math.pi / 2)) + (0.0025 if i == 2 else 0)))
    P += [(rb - 0.003, bw), (rb - 0.003, -bw)]
    return P


def rim_profile(hw):
    return [(0.200, -hw - 0.006), (0.2235, -hw - 0.006), (0.2248, -hw - 0.002), (0.218, -hw + 0.002), (0.2155, -hw + 0.012),
            (0.199, -hw + 0.026), (0.197, 0), (0.199, hw - 0.026), (0.2155, hw - 0.012), (0.218, hw - 0.002), (0.2248, hw + 0.002),
            (0.2235, hw + 0.006), (0.200, hw + 0.006), (0.188, hw - 0.01), (0.186, 0), (0.188, -hw + 0.01), (0.200, -hw - 0.006)]


def ring_profile(r0, r1, z0, z1, c=0.0):
    """Closed rectangular section with chamfer c: a lathed ring / disc / barrel."""
    return [(r0, z0 + c), (r0 + c, z0), (r1 - c, z0), (r1, z0 + c), (r1, z1 - c), (r1 - c, z1), (r0 + c, z1), (r0, z1 - c), (r0, z0 + c)]


def hub_profile(hr, z0, z1):
    return [(0.019, z0), (0.03, z0), (0.032, z0 + 0.004), (0.034, z0 + 0.012), (hr * 0.8, z0 + 0.02), (hr, z0 + 0.03), (hr, z1 - 0.03),
            (hr * 0.8, z1 - 0.02), (0.034, z1 - 0.012), (0.032, z1 - 0.004), (0.03, z1), (0.019, z1), (0.019, z0)]


def wpt(c, x, y, z):
    """Wheel-plane point: radial x / tangential y about centre c, z across the bike (glTF)."""
    return (c[0] + x, c[1] + y, c[2] + z)


def bez2(p0, p1, p2, n=10):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1])
            for t in (i / n for i in range(1, n + 1))]


def spoke_outline():
    """Split spoke, Y-shaped at the rim (radial x, tangential y), Bezier segments as in src/wheels.js."""
    P = [(0.046, -0.019)]
    P += bez2(P[-1], (0.095, -0.012), (0.128, -0.017)); P += bez2(P[-1], (0.168, -0.034), (0.2, -0.058))
    P.append((0.203, -0.03)); P += bez2(P[-1], (0.17, -0.016), (0.152, 0.0)); P += bez2(P[-1], (0.17, 0.016), (0.203, 0.03))
    P.append((0.2, 0.058)); P += bez2(P[-1], (0.168, 0.034), (0.128, 0.017)); P += bez2(P[-1], (0.095, 0.012), (0.046, 0.019))
    return P


def inflate(P, d):
    """Offset a closed 2-D outline outwards by d (three.js ExtrudeGeometry bevelSize grows the outline,
    Blender's Bevel modifier cuts into it, so the traced outline is pre-inflated to keep the silhouette)."""
    n, out = len(P), []
    area = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n))
    sg = 1 if area > 0 else -1
    for i in range(n):
        (x0, y0), (x1, y1), (x2, y2) = P[i - 1], P[i], P[(i + 1) % n]
        tx, ty = x2 - x0, y2 - y0; l = math.hypot(tx, ty) or 1
        out.append((x1 + sg * ty / l * d, y1 - sg * tx / l * d))
    return out


def plate(name, outline, c, z0, z1, material, rot=0.0, bevel=None, bevel_segs=3):
    """Extrude a 2-D outline (wheel plane, rotated by rot) from z0 to z1, optional rounded Bevel modifier."""
    bm = bmesh.new()
    cs, sn = math.cos(rot), math.sin(rot)
    vs = [bm.verts.new(gl(wpt(c, x * cs - y * sn, x * sn + y * cs, z0))) for x, y in outline]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    dz = gl((0, 0, z1 - z0))
    bmesh.ops.translate(bm, vec=dz, verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = lib.from_bmesh(name, bm, material)
    if bevel:
        m = ob.modifiers.new('bevel', 'BEVEL'); m.width = bevel; m.segments = bevel_segs
        m.limit_method = 'ANGLE'; m.angle_limit = math.radians(30); m.harden_normals = False
        ob = lib.bake(ob)
    return lib.smooth(ob, 40)


def drill(ob, cutters, solver='EXACT'):
    """Boolean-difference a joined set of cutter meshes out of ob, then delete the cutters."""
    cut = lib.join(cutters, ob.name + '_cut')
    m = ob.modifiers.new('drill', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = solver; m.object = cut
    cut.hide_render = cut.hide_viewport = True
    ob = lib.bake(ob)
    me = cut.data; bpy.data.objects.remove(cut); bpy.data.meshes.remove(me)
    return lib.smooth(ob, 30)


def hole(name, c, x, y, r, z0, z1, steps=12):
    return lathe(name, [(0.0, z0 - 0.002), (r, z0 - 0.002), (r, z1 + 0.002), (0.0, z1 + 0.002)], wpt(c, x, y, 0), AX, 'steel', steps=steps)


def disc(name, c, z, R, rin, n, t=0.0055):
    """Drilled floating rotor: lathed ring with a chamfered edge, three-hole pattern per sector (Boolean)."""
    d = lathe(name, ring_profile(rin, R, z - t / 2, z + t / 2, 0.0004), c, AX, 'steel', steps=192, sharp=60)
    w, cut = R - rin, []
    for i in range(n):
        a = i / n * math.tau
        for f, da in ((0.22, 0.0), (0.5, 0.5), (0.78, 0.25)):
            b, rr = a + da * math.tau / n, rin + w * f
            cut.append(hole(f'{name}h{i}{f}', c, math.cos(b) * rr, math.sin(b) * rr, 0.0031, z - t, z + t))
    return drill(d, cut)


def carrier(name, c, z, R, n=6, t=0.005):
    cr = lathe(name, ring_profile(0.026, R, z - t / 2, z + t / 2, 0.0012), c, AX, 'dark', steps=96, sharp=60)
    cut = [hole(f'{name}h{i}', c, math.cos(i / n * math.tau + 0.26) * R * 0.62, math.sin(i / n * math.tau + 0.26) * R * 0.62, R * 0.2, z - t, z + t, 24)
           for i in range(n)]
    return drill(cr, cut)


def sprocket(name, c, z, nt=44, ro=0.115, rr=0.108, t=0.006):
    st = math.tau / nt
    out = []
    for i in range(nt):
        a = i * st
        for r, th in ((rr, a), (ro, a + st * 0.28), (ro, a + st * 0.52), (rr, a + st * 0.8)):
            out.append((math.cos(th) * r, math.sin(th) * r))
    sp = plate(name, out, c, z - t / 2, z + t / 2, 'alu', bevel=0.0008, bevel_segs=1)
    cut = [hole(f'{name}c', c, 0, 0, 0.04, z - t, z + t, 32)]
    cut += [hole(f'{name}h{i}', c, math.cos(i / 5 * math.tau) * 0.073, math.sin(i / 5 * math.tau) * 0.073, 0.018, z - t, z + t, 24) for i in range(5)]
    return drill(sp, cut)


def wheel(tag, c, R, sw, hw, hub, hub_r):
    objs = [lathe(f'{tag}tire', tire_profile(R, sw, hw + 0.004), c, AX, 'tire', steps=160, sharp=80)]
    rim = lathe(f'{tag}rim', rim_profile(hw), c, AX, 'carbon', steps=160, sharp=50)
    lib.set_uv(rim, lib.uv_cyl(c, AX, 8.0)); objs.append(rim)
    so = inflate(spoke_outline(), 0.0058)
    for k in range(5):
        s = plate(f'{tag}spk{k}', so, c, -0.015, 0.015, 'carbon', rot=k * math.tau / 5 + 0.31, bevel=0.0065)
        lib.set_uv(s, lib.uv_box(8.0)); objs.append(s)
    objs.append(lathe(f'{tag}hub', hub_profile(hub_r, hub[0], hub[1]), c, AX, 'dark', steps=48))
    objs.append(lathe(f'{tag}axle', ring_profile(0.0, 0.019, hub[0] - 0.03, hub[1] + 0.03, 0.003), c, AX, 'alu', steps=24))
    for z in (hub[0] - 0.03, hub[1] + 0.03):                       # hex axle nuts: a 6-step lathe
        objs.append(lathe(f'{tag}nut{z}', ring_profile(0.0, 0.025, z - 0.006, z + 0.006, 0.002), c, AX, 'dark', steps=6, sharp=30))
    # M-colour pinstripes on both rim flanges (thin lathed sectors)
    segs = [(0.3, 0.62, 'rd'), (0.64, 0.82, 'db'), (0.84, 1.02, 'lb'), (2.6, 2.92, 'rd'), (2.94, 3.12, 'db'), (3.14, 3.32, 'lb'),
            (4.85, 5.17, 'rd'), (5.19, 5.37, 'db'), (5.39, 5.57, 'lb')]
    for sd in (-1, 1):
        z = sd * (hw + 0.0064)
        for a0, a1, col in segs:
            objs.append(lathe(f'{tag}tape{sd}{a0}', [(0.2072, z), (0.2128, z)], c, AX, f'tape_{col}', steps=12, angle=a1 - a0, start=a0))
    return objs


def front():
    objs = wheel('f', FA, RF, 0.062, RIM_F, (-0.065, 0.065), 0.042)
    for z in (-0.076, 0.076):
        objs.append(disc(f'fdisc{z}', FA, z, DISC_F, 0.112, 20))
        objs.append(carrier(f'fcar{z}', FA, z * 0.96, 0.114))
        for i in range(10):                                        # floating bobbins
            a = i / 10 * math.tau
            objs.append(lathe(f'fbob{z}{i}', ring_profile(0.0022, 0.0058, z - 0.0055, z + 0.0055, 0.0012),
                              wpt(FA, math.cos(a) * 0.113, math.sin(a) * 0.113, 0), AX, 'alu', steps=12))
    return objs


def rear():
    objs = wheel('r', RA, RR, 0.102, RIM_R, (-0.12, 0.1), 0.058)
    objs.append(disc('rdisc', RA, 0.102, DISC_R, 0.074, 12))
    objs.append(carrier('rcar', RA, 0.098, 0.076))
    objs.append(sprocket('rspr', RA, -0.125))
    objs.append(lathe('rsprc', ring_profile(0.03, 0.062, -0.126, -0.112, 0.002), RA, AX, 'dark', steps=40))
    return objs


def build():
    lib.replace_part('fwheel', front())
    lib.replace_part('rwheel', rear())
