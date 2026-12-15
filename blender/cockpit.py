"""Native cockpit: windscreen as a blended surface from the fairing lip to the traced tip (1.252, 1.205) with
real thickness (Solidify, HANDOFF 8.9) and the black frit in vertex colour; mirrors (swept stalk, bevelled
pebble housing, glass); 6.5-inch TFT dash housing (superellipse loft) with the dash texture and its mount."""
import math
import bmesh
from mathutils import Vector
import lib
from lib import gl, tube
from surface import F, FN, toS, onF, fillet, offset


def _densify(P, maxL):
    out = []
    for a, b in zip(P, P[1:]):
        k = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / maxL))
        out += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k)]
    return out + [P[-1]]


def screen():
    base = _densify([(1.445, 0.975), (1.40, 1.006), (1.34, 1.04), (1.27, 1.07), (1.20, 1.09), (1.18, 1.094)], 0.005)
    cum = [0.0]
    for a, b in zip(base, base[1:]):
        cum.append(cum[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))

    def Bq(u):
        t = abs(u) * cum[-1]; i = 1
        while i < len(cum) - 1 and cum[i] < t:
            i += 1
        f = (t - cum[i - 1]) / (cum[i] - cum[i - 1])
        x = base[i - 1][0] + (base[i][0] - base[i - 1][0]) * f; y = base[i - 1][1] + (base[i][1] - base[i - 1][1]) * f
        s = math.copysign(1, u) * toS(x, y) if u else toS(x, y) * 0
        return F(s, y) + FN(s, y) * 0.004
    C1, TIP = Bq(1), Vector((1.252, 1.205, 0.0))
    NU, NV = 72, 30
    bm = bmesh.new(); col = bm.verts.layers.float_color.new('Color'); grid = []
    for j in range(NV + 1):
        row = []
        for i in range(NU + 1):
            u, v = -1 + 2 * i / NU, j / NV; B = Bq(u); th = u * math.pi / 2
            T = Vector((C1.x + (TIP.x - C1.x) * math.cos(th) ** 0.9, C1.y + (TIP.y - C1.y) * math.cos(th) ** 0.7, C1.z * math.sin(th)))
            q = B.lerp(T, v); bul = math.sin(math.pi * v) * math.sqrt(max(0.0, 1 - u * u))
            q.x += bul * 0.02; q.y += bul * 0.012; q.z += math.sin(math.pi * v) * u * 0.012
            vt = bm.verts.new(gl(tuple(q))); c = 0.06 if v < 0.1 else 1.0; vt[col] = (c, c, c, 1)
            row.append(vt)
        grid.append(row)
    for j in range(NV):
        for i in range(NU):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = lib.from_bmesh('screen', bm, 'glass')
    m = ob.modifiers.new('thick', 'SOLIDIFY'); m.thickness = 0.003; m.offset = -1.0; m.use_even_offset = True
    ob = lib.bake(ob)
    return [lib.smooth(ob, 60)]


def _pebble(name, outline, pos, rotz, d0, d1, sd, material, bevel=0.0):
    """Outline (sx, sy) extruded along x (d0 -> d1), placed at pos, rotated about z, mirrored by side."""
    c, s = math.cos(rotz), math.sin(rotz)
    P = lambda d, sx, sy: gl((pos[0] + d * c - sy * s, pos[1] + d * s + sy * c, pos[2] - sd * sx))
    bm = bmesh.new()
    bot = [bm.verts.new(P(d0, x, y)) for x, y in outline]
    f = bm.faces.new(bot)
    if d1 != d0:
        ext = bmesh.ops.extrude_face_region(bm, geom=[f])
        top = [v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)]
        bmesh.ops.translate(bm, vec=P(d1, 0, 0) - P(d0, 0, 0), verts=top)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = lib.from_bmesh(name, bm, material)
    if bevel:
        mod = ob.modifiers.new('bevel', 'BEVEL'); mod.width = bevel; mod.segments = 4; mod.limit_method = 'ANGLE'
        ob = lib.bake(ob)
    return lib.smooth(ob, 40)


def mirror(sd):
    base = onF(1.33, 0.99, sd)
    o = [tube(f'stalk{sd}', [tuple(base), (1.29, 1.03, sd * 0.25), (1.245, 1.06, sd * 0.31)], [0.009, 0.008, 0.0075], 'gloss', bevel_res=3)]
    shell = offset(fillet([(-0.07, -0.012), (-0.022, -0.04), (0.068, -0.024), (0.08, 0.02), (0.022, 0.043), (-0.066, 0.018)], 0.016), 0.0068)
    o.append(_pebble(f'housing{sd}', shell, (1.21, 1.072, sd * 0.38), -0.12, -0.009, 0.031, sd, 'gloss', bevel=0.0085))  # black on every livery
    glass = fillet([(-0.062, -0.01), (-0.02, -0.033), (0.06, -0.019), (0.07, 0.017), (0.02, 0.036), (-0.058, 0.015)], 0.012)
    o.append(_pebble(f'glass{sd}', glass, (1.21, 1.072, sd * 0.38), -0.12, -0.0112, -0.0102, sd, 'mirror'))
    return o


def dash():
    ang = math.radians(-42); c, s = math.cos(ang), math.sin(ang); px, py = 1.272, 1.04
    X = lambda p: (px + p[0] * c - p[1] * s, py + p[0] * s + p[1] * c, p[2])
    o = [lib.se_loft('dashHousing', [(0.016, -0.054, 0.054, 0.09, 0.09, 6, 0.0), (0.012, -0.056, 0.056, 0.092, 0.092, 6, 0.0),
                                     (-0.012, -0.056, 0.056, 0.092, 0.092, 6, 0.0), (-0.016, -0.052, 0.052, 0.088, 0.088, 6, 0.0)], 'gloss', seg=6, ring=48, xform=X)]
    # 6.5-inch TFT is landscape: 152 mm across (z), 89 mm up the tilted face (y). The source mapped the long side
    # up the face (a portrait screen taller than its housing). The stored PNG is upside down, so v runs top -> 0.
    rect = fillet([(-0.076, -0.0445), (0.076, -0.0445), (0.076, 0.0445), (-0.076, 0.0445)], 0.006)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    vs = [bm.verts.new(gl(X((-0.0166, sy, sz)))) for sz, sy in rect]
    f = bm.faces.new(vs)
    for lp, (sz, sy) in zip(f.loops, rect):
        lp[uvl].uv = ((sz + 0.076) / 0.152, 1 - (sy + 0.0445) / 0.089)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    scr = lib.from_bmesh('dashScreen', bm, 'dash')
    if scr.data.polygons[0].normal.x > 0:           # face the rider (-x)
        scr.data.flip_normals()
    o.insert(0, scr)                                # first = active in the join, so its UV layer is kept
    o.append(tube('dashMount', [(1.30, 1.0, 0.0), (1.30, 0.9, 0.0)], [0.01, 0.01], 'dark', bevel_res=3))
    return o


def build():
    lib.replace_part('screen', screen())
    lib.replace_part('mirR', mirror(1))
    lib.replace_part('mirL', mirror(-1))
    lib.replace_part('dash', dash())
