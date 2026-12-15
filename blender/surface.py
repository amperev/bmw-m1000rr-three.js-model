"""The fairing surface, ported from src/surface.js so Blender and the three.js build share one definition.

At each height y the plan-view outline is z = Wf(x, y), closing to the centreline at the nose profile xn(y)
traced from the studio side photo P90572599. s is arc length from the centreline, so panels are drawn flat in
(s, y), extruded with Bezier-filleted outlines and bevels, and bent onto the lofted surface without stretching
(`pskin`). Livery textures are painted in this (s, y) space: UV = (|s| / FS, (y - FY0) / (FY1 - FY0))."""
import math
import bisect
import bmesh
from mathutils import Vector, geometry
import lib

FS, FY0, FY1 = 1.25, 0.25, 1.15


def clamp(v, a, b):
    return max(a, min(b, v))


def sstep(a, b, x):
    t = clamp((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def smooth_fn(K, n=480, passes=5, rad=7):
    """Monotone 1-D function through [x, y] knots: linear, then box-filtered (src/core.js smoothFn)."""
    a, b = K[0][0], K[-1][0]
    ys = []
    for i in range(n):
        x = a + (b - a) * i / (n - 1); k = 0
        while k < len(K) - 2 and K[k + 1][0] < x:
            k += 1
        ys.append(lerp(K[k][1], K[k + 1][1], clamp((x - K[k][0]) / (K[k + 1][0] - K[k][0]), 0, 1)))
    for _ in range(passes):
        c = ys[:]
        for i in range(n):
            s = 0.0
            for j in range(-rad, rad + 1):
                s += c[clamp(i + j, 0, n - 1)]
            ys[i] = s / (2 * rad + 1)

    def f(x):
        u = clamp((x - a) / (b - a), 0, 1) * (n - 1); i = min(int(u), n - 2)
        return lerp(ys[i], ys[i + 1], u - i)
    return f


xn = smooth_fn([[0.06, 1.28], [0.30, 1.42], [0.50, 1.50], [0.62, 1.54], [0.69, 1.565], [0.72, 1.578], [0.755, 1.585], [0.79, 1.573], [0.83, 1.546],
                [0.866, 1.517], [0.90, 1.493], [0.938, 1.468], [0.975, 1.445], [1.03, 1.408], [1.10, 1.36], [1.28, 1.24]])


def Wside(x, y):
    w = 0.214 - 0.058 * sstep(0.5, 0.18, y) - 0.02 * sstep(0.84, 1.12, y)
    w -= 0.042 * sstep(1.04, 0.70, x)
    d = (x - 1.25) * 0.6 - (y - 0.60) * 0.8                                  # character crease
    w += 0.007 * math.exp(-((d / 0.022) ** 2)) * sstep(0.98, 1.12, x) * sstep(1.42, 1.32, x)
    return w


def Wf(x, y):
    u = (xn(y) - x) / 0.3
    if u <= 0:
        return 0.0
    return Wside(x, y) * (1 if u >= 1 else math.sin(u * math.pi / 2) ** 0.6)


SY0, SY1, SNY, SK, SLX = 0.06, 1.28, 123, 280, 1.55
ST = []
for j in range(SNY):
    y = SY0 + (SY1 - SY0) * j / (SNY - 1); x0 = xn(y)
    xs, ss = [], []
    px, pz, s = x0, 0.0, 0.0
    for k in range(SK + 1):
        x = x0 - SLX * (k / SK) ** 2; z = Wf(x, y)
        if k:
            s += math.hypot(x - px, z - pz)
        xs.append(x); ss.append(s); px, pz = x, z
    ST.append((xs, [-v for v in xs], ss))             # negated xs is ascending, for bisect


def row_s(r, x):
    xs, nxs, ss = r; n = len(xs) - 1
    if x >= xs[0]:
        return 0.0
    if x <= xs[n]:
        return ss[n] + (xs[n] - x)
    hi = bisect.bisect_left(nxs, -x); lo = hi - 1
    return lerp(ss[lo], ss[hi], (xs[lo] - x) / (xs[lo] - xs[hi]))


def row_x(r, s):
    xs, _, ss = r; n = len(ss) - 1
    if s <= 0:
        return xs[0]
    if s >= ss[n]:
        return xs[n] - (s - ss[n])
    hi = bisect.bisect_left(ss, s); lo = hi - 1
    return lerp(xs[lo], xs[hi], (s - ss[lo]) / (ss[hi] - ss[lo]))


def rows(y):
    f = clamp((y - SY0) / (SY1 - SY0) * (SNY - 1), 0, SNY - 1.0001); j = int(f)
    return ST[j], ST[j + 1], f - j


def toS(x, y):
    a, b, t = rows(y)
    return lerp(row_s(a, x), row_s(b, x), t)


def F(s, y):
    a, b, t = rows(y); A = abs(s)
    x = lerp(row_x(a, A), row_x(b, A), t)
    return Vector((x, y, math.copysign(1, s) * Wf(x, y) if s else 0.0))


def FN(s, y, e=0.0015):
    """Outward unit normal."""
    dy = F(s, y + e) - F(s, y - e); ds = F(s + e, y) - F(s - e, y)
    return dy.cross(ds).normalized()


def XY(pts, sg=1, closed=True, maxL=0.02):
    """Side-view (x, y[, r]) outline -> (s, y, r) surface outline, densified like src/geom.js subdiv."""
    out, n = [], len(pts)
    for i in range(n):
        a = pts[i]; out.append(a)
        if not closed and i == n - 1:
            break
        b = pts[(i + 1) % n]; L = math.hypot(b[0] - a[0], b[1] - a[1]); k = int(L / maxL)
        for j in range(1, k):
            out.append((lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k), 0))
    return [(sg * toS(p[0], p[1]), p[1], p[2] if len(p) > 2 else None) for p in out]


def mirS(pts):
    return [(-p[0], p[1], p[2] if len(p) > 2 else None) for p in pts]


def onF(x, y, sd=1):
    return F(sd * toS(x, y), y)


def onFN(x, y, sd=1):
    return FN(sd * toS(x, y), y)


# ---------------------------------------------------------------- 2-D outline tools
def fillet(pts, r=0.015, seg=5):
    """Polygon with quadratic-Bezier fillets; a point may carry its own radius as (x, y, r) (src/geom.js rshape)."""
    out, n = [], len(pts)
    for i in range(n):
        p0, p1, p2 = pts[i - 1], pts[i], pts[(i + 1) % n]
        rr = p1[2] if len(p1) > 2 and p1[2] is not None else r
        ax, ay = p0[0] - p1[0], p0[1] - p1[1]; l1 = math.hypot(ax, ay) or 1e-9
        bx, by = p2[0] - p1[0], p2[1] - p1[1]; l2 = math.hypot(bx, by) or 1e-9
        k1, k2 = min(rr, l1 * 0.45), min(rr, l2 * 0.45)
        a = (p1[0] + ax / l1 * k1, p1[1] + ay / l1 * k1); b = (p1[0] + bx / l2 * k2, p1[1] + by / l2 * k2)
        if rr > 0:
            for k in range(seg + 1):
                t = k / seg
                out.append(((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * p1[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * p1[1] + t * t * b[1]))
        else:
            out.append((p1[0], p1[1]))
    clean = [out[0]]
    for p in out[1:]:
        if math.hypot(p[0] - clean[-1][0], p[1] - clean[-1][1]) > 1e-6:
            clean.append(p)
    if math.hypot(clean[0][0] - clean[-1][0], clean[0][1] - clean[-1][1]) < 1e-6:
        clean.pop()
    return clean


def area(P):
    return sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))) / 2


def offset(P, d):
    """Offset a closed polygon outward (away from its interior) by d, mitred."""
    n = len(P); sg = 1 if area(P) > 0 else -1; out = []
    for i in range(n):
        (x0, y0), (x1, y1), (x2, y2) = P[i - 1], P[i], P[(i + 1) % n]
        e1 = Vector((x1 - x0, y1 - y0)); e2 = Vector((x2 - x1, y2 - y1))
        if e1.length < 1e-9 or e2.length < 1e-9:
            out.append((x1, y1)); continue
        n1 = Vector((e1.y, -e1.x)).normalized() * sg; n2 = Vector((e2.y, -e2.x)).normalized() * sg
        m = (n1 + n2); m = m.normalized() if m.length > 1e-9 else n1
        k = d / max(0.35, m.dot(n1))
        out.append((x1 + m.x * k, y1 + m.y * k))
    return out


def circle(cx, cy, r, n=28):
    return [(cx + math.cos(i / n * math.tau) * r, cy + math.sin(i / n * math.tau) * r, 0) for i in range(n)]


def band(path, w):
    L, R = [], []
    for i, p in enumerate(path):
        a, b = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
        nx, ny = -(b[1] - a[1]), b[0] - a[0]; l = math.hypot(nx, ny); nx /= l; ny /= l
        L.append((p[0] + nx * w / 2, p[1] + ny * w / 2, 0)); R.append((p[0] - nx * w / 2, p[1] - ny * w / 2, 0))
    return L + R[::-1]


# ---------------------------------------------------------------- panel skin
def _prism(bm, loops2d, layers, flat=False):
    """Stack offset copies of outer + hole loops at heights h (layers = [(d, h)]), close caps by triangulation."""
    rings = []
    for d, h in layers:
        rl = []
        for li, L in enumerate(loops2d):
            P = offset(L, d if li == 0 else -d) if abs(d) > 1e-9 else L
            rl.append([bm.verts.new((x, y, h)) for x, y in P])
        rings.append(rl)
    for a, b in zip(rings, rings[1:]):
        for la, lb in zip(a, b):
            n = len(la)
            for i in range(n):
                bm.faces.new((la[i], la[(i + 1) % n], lb[(i + 1) % n], lb[i]))
    for rl, top in ((rings[0], False), (rings[-1], True)):
        _cap(bm, rl, top)


def _inside(P, x, y):
    c = False; n = len(P)
    for i in range(n):
        (x0, y0), (x1, y1) = P[i - 1], P[i]
        if (y0 > y) != (y1 > y) and x < x0 + (y - y0) * (x1 - x0) / (y1 - y0):
            c = not c
    return c


def _cap(bm, rl, top, step=0.012):
    """Cap face: constrained Delaunay of the boundary loops plus an interior grid (even ~12 mm triangles,
    so the panel bends smoothly onto the surface without the sliver explosion of repeated edge splits)."""
    loops = [[(v.co.x, v.co.y) for v in L] for L in rl]
    h = rl[0][0].co.z
    xs = [p[0] for p in loops[0]]; ys = [p[1] for p in loops[0]]
    pts, edges, flat = [], [], []
    for L, Lv in zip(loops, rl):
        b = len(pts)
        for i, p in enumerate(L):
            pts.append(Vector(p)); flat.append(Lv[i]); edges.append((b + i, b + (i + 1) % len(L)))
    faces = [list(range(sum(len(L) for L in loops[:k]), sum(len(L) for L in loops[:k + 1]))) for k in range(len(loops))]
    gx = int((max(xs) - min(xs)) / step); gy = int((max(ys) - min(ys)) / step)
    for i in range(1, gx):
        for j in range(1, gy):
            x = min(xs) + i * step + (step * 0.5 if j % 2 else 0); y = min(ys) + j * step * 0.866
            if not _inside(loops[0], x, y) or any(_inside(Hl, x, y) for Hl in loops[1:]):
                continue
            if min((x - p[0]) ** 2 + (y - p[1]) ** 2 for L in loops for p in L) < (step * 0.45) ** 2:
                continue
            pts.append(Vector((x, y))); flat.append(None)
    out_v, _, out_f, orig_v, _, _ = geometry.delaunay_2d_cdt(pts, edges, faces, 2, 1e-7)
    vmap = []
    for i, co in enumerate(out_v):
        src = orig_v[i][0] if orig_v[i] else None
        v = flat[src] if src is not None else None
        if v is None:
            v = bm.verts.new((co.x, co.y, h))
            if src is not None:
                flat[src] = v
        vmap.append(v)
    for f in out_f:
        vs = [vmap[i] for i in f]
        try:
            bm.faces.new(vs if top else vs[::-1])
        except ValueError:
            pass


def _tessellate(bm, maxL=0.011, it=8):
    for _ in range(it):
        long = [e for e in bm.edges if e.calc_length() > maxL]
        if not long:
            break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=False)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])


def skin(name, outline, W, sd, material, r=0.02, holes=(), hr=0.012, depth=0.003, bev=0.0035, crease=36):
    """Side-view (x, y) outline extruded and bent onto its own surface z = sd * W(x, y) (src/geom.js skin)."""
    outer = fillet(outline, r)
    if area(outer) < 0:
        outer = outer[::-1]
    loops = [outer] + [fillet(h, hr) for h in holes]
    layers = [(bev * 0.8 * math.sin(t * math.pi / 2), -bev * math.cos(t * math.pi / 2) + bev) for t in (0, 0.5, 1)]
    layers += [(bev * 0.8 * math.sin(t * math.pi / 2), depth + bev + bev * math.cos(t * math.pi / 2)) for t in (1, 0.5, 0)]
    bm = bmesh.new()
    _prism(bm, loops, layers)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    hs = depth + 2 * bev
    for v in bm.verts:
        x, y, h = v.co
        v.co = lib.gl((x, y, sd * (W(x, y) + h - hs)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = lib.from_bmesh(name, bm, material)
    lib.set_uv(ob, lib.uv_side())
    return lib.smooth(ob, crease)


def pskin(name, outline, material, r=0.012, holes=(), hr=0.006, depth=0.0025, bev=0.0028, off=0.0, crease=34, maxL=0.011,
          color=True, uv=True):
    """Panel drawn in (s, y): Bezier-filleted outline (+ holes), extruded with a rounded bevel, tessellated,
    bent onto the fairing surface. Vertex colour darkens the inner face (the `paint` material multiplies it),
    UVs are the livery (s, y) layout."""
    outer = fillet(outline, r)
    loops = [outer] + [fillet(h, hr) for h in holes]
    if area(outer) < 0:
        loops[0] = outer[::-1]
    top = depth + bev
    layers = [(bev * 0.85 * math.sin(t * math.pi / 2), -bev * math.cos(t * math.pi / 2) + bev) for t in (0, 0.5, 1)]
    layers += [(bev * 0.85 * math.sin(t * math.pi / 2), depth + bev + bev * math.cos(t * math.pi / 2)) for t in (1, 0.5, 0)]
    layers = [(d, h + 0.0) for d, h in layers]
    bm = bmesh.new()
    _prism(bm, loops, layers)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    hs = top + bev
    uvl = bm.loops.layers.uv.new('UVMap') if uv else None
    col = bm.verts.layers.float_color.new('Color') if color else None
    for v in bm.verts:
        s, y, h = v.co
        if col is not None:
            c = lerp(0.13, 1, sstep(hs * 0.25, hs * 0.8, h)); v[col] = (c, c, c, 1)
    for f in bm.faces:
        for lp in f.loops:
            s, y, h = lp.vert.co
            if uvl is not None:
                lp[uvl].uv = (abs(s) / FS, 1 - (y - FY0) / (FY1 - FY0))   # Blender V is glTF 1 - v
    cache = {}
    for v in bm.verts:
        s, y, h = v.co
        key = (round(s, 7), round(y, 7))
        if key not in cache:
            cache[key] = (F(s, y), FN(s, y))
        Q, N = cache[key]
        v.co = lib.gl(tuple(Q + N * (h - hs + off)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = lib.from_bmesh(name, bm, material)
    return lib.smooth(ob, crease)
