"""Shared modelling kit for the native bpy parts.

All coordinates handed to these helpers are bike-local glTF metres (x forward from the rear axle, y up,
+z = rider's right) and converted to Blender (x, -z, y) here, so the numbers match src/*.js and
refs/MEASUREMENTS.md one to one. Every helper returns a plain mesh object with its modifiers applied, so
parts can be joined and exported. Building blocks are the native Blender ones the project rules ask for:
Bezier curves with per-point radius and round bevel (sweeps), bmesh spin (lathe), Sub-D cages with edge
creases (lofts), Bevel / Solidify / Boolean modifiers."""
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, kdtree


def gl(p):
    """glTF (x, y, z) -> Blender (x, -z, y)."""
    return Vector((p[0], -p[2], p[1]))


def srgb_lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


HEAT = [(0, '#c7c9cc'), (0.1, '#d6b46a'), (0.24, '#b0773e'), (0.38, '#7d4f86'), (0.52, '#4a68b0'), (0.7, '#8fa0b8'), (1, '#b9bcc0')]


def heat(t):
    """Titanium heat-tint ramp (same stops as src/exhaust.js), linear RGB."""
    t = min(1.0, max(0.0, t))
    for i in range(1, len(HEAT)):
        if t <= HEAT[i][0]:
            k = (t - HEAT[i - 1][0]) / (HEAT[i][0] - HEAT[i - 1][0])
            a, b = srgb_lin(HEAT[i - 1][1]), srgb_lin(HEAT[i][1])
            return [a[j] + (b[j] - a[j]) * k for j in range(3)]
    return srgb_lin(HEAT[-1][1])


def mat(name):
    """Material by its M key (imported from the procedural build), created plain if missing."""
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
    return m


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def bake(ob):
    """Apply all modifiers (and curve evaluation) into a new mesh object; removes the source."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    out = link(bpy.data.objects.new(ob.name, me))
    out.matrix_world = ob.matrix_world.copy()
    if ob.type == 'MESH' and ob.data.materials and not me.materials:
        for m in ob.data.materials:
            me.materials.append(m)
    old = ob.data
    bpy.data.objects.remove(ob)
    if old is not None and getattr(old, 'users', 1) == 0:
        (bpy.data.curves if isinstance(old, bpy.types.Curve) else bpy.data.meshes).remove(old)
    return out


def smooth(ob, angle=35):
    """Smooth shading with sharp edges above `angle` (Blender 4.1+ replacement for auto smooth)."""
    me = ob.data
    me.shade_smooth()
    bm = bmesh.new(); bm.from_mesh(me)
    lim = math.radians(angle)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim:
            e.smooth = False
    bm.to_mesh(me); bm.free()
    return ob


def from_bmesh(name, bm, material):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    me.materials.append(mat(material) if isinstance(material, str) else material)
    return link(bpy.data.objects.new(name, me))


def set_colors(ob, fn):
    """Point colour attribute 'Color' from fn(vertex_index, co) -> rgb (what the vertex-coloured materials read)."""
    me = ob.data
    a = me.color_attributes.get('Color') or me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices):
        r, g, b = fn(i, v.co)
        a.data[i].color = (r, g, b, 1.0)
    me.color_attributes.active_color = a


def set_uv(ob, fn):
    """UV map from fn(co, normal) -> (u, v) per face corner."""
    me = ob.data
    uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            uv.data[li].uv = fn(me.vertices[vi].co, poly.normal)


def uv_cyl(axis_o, axis_d, scale=1.0):
    """Cylindrical UV about an axis (glTF coords): u around, v along, in metres * scale."""
    o, d = gl(axis_o), gl(axis_d).normalized()
    ref = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    e1 = (ref - d * ref.dot(d)).normalized(); e2 = d.cross(e1)

    def f(co, n):
        p = co - o
        a = math.atan2(p.dot(e2), p.dot(e1))
        return ((a / math.tau + 0.5) * 0.6 * scale, p.dot(d) * scale)
    return f


def uv_box(scale=1.0):
    def f(co, n):
        ax = max(range(3), key=lambda i: abs(n[i]))
        a, b = [(1, 2), (0, 2), (0, 1)][ax]
        return (co[a] * scale, co[b] * scale)
    return f


# ---------------------------------------------------------------- sweeps (Bezier curves)
def tube(name, pts, radii, material, bevel_res=6, res=10, caps=True, colors=None):
    """Bezier curve through `pts` (glTF) with per-point radius and a round bevel, converted to mesh.
    colors(t) -> rgb paints vertices by their position t (0..1) along the curve."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'; cu.resolution_u = res
    cu.bevel_mode = 'ROUND'; cu.bevel_depth = 0.0; cu.bevel_resolution = bevel_res
    cu.use_fill_caps = caps
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p, r in zip(sp.bezier_points, pts, radii):
        bp.co = gl(p); bp.handle_left_type = bp.handle_right_type = 'AUTO'; bp.radius = r
    ob = link(bpy.data.objects.new(name, cu))
    # centre line first (no bevel) to know where each tube vertex sits along the curve
    dg = bpy.context.evaluated_depsgraph_get()
    cl = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    line = [v.co.copy() for v in cl.vertices]; bpy.data.meshes.remove(cl)
    cu.bevel_depth = 1.0                         # radius = bevel_depth * point radius
    ob.data.materials.append(mat(material))
    ob = bake(ob)
    if colors:
        kd = kdtree.KDTree(len(line))
        for i, c in enumerate(line):
            kd.insert(c, i)
        kd.balance(); n = max(1, len(line) - 1)
        set_colors(ob, lambda i, co: colors(kd.find(co)[1] / n))
    smooth(ob, 60)
    return ob


# ---------------------------------------------------------------- lathe (bmesh spin)
def lathe(name, prof, origin, axis, material, steps=48, angle=math.tau, start=0.0, sharp=40):
    """Revolve a (r, h) profile about `axis` through `origin` (glTF) with bmesh spin."""
    bm = bmesh.new()
    vs = [bm.verts.new((r * math.cos(start), r * math.sin(start), h)) for r, h in prof]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    full = abs(angle - math.tau) < 1e-6
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1),
                   angle=angle, steps=steps, use_merge=full)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    d = gl(axis).normalized()
    R = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bm.transform(Matrix.Translation(gl(origin)) @ R)
    ob = from_bmesh(name, bm, material)
    return smooth(ob, sharp)


# ---------------------------------------------------------------- Sub-D lofts
def subd_loft(name, sections, material, levels=2, crease=None, cap=True, bevel=None):
    """Bridge closed section rings (lists of glTF points, same count) into a cage, crease the
    longitudinal edges whose ring index is in `crease` (dict index -> 0..1), Sub-D it and apply."""
    bm = bmesh.new()
    rings = [[bm.verts.new(gl(p)) for p in s] for s in sections]
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if cap:
        bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if crease:
        cl = bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge')
        idx = {v: (ri, vi) for ri, r in enumerate(rings) for vi, v in enumerate(r)}
        for e in bm.edges:
            (r0, i0), (r1, i1) = idx[e.verts[0]], idx[e.verts[1]]
            if i0 == i1 and i0 in crease:
                e[cl] = crease[i0]
            elif r0 == r1 and r0 in (crease.get('rings') or {}):
                e[cl] = crease['rings'][r0]
    ob = from_bmesh(name, bm, material)
    if bevel:
        m = ob.modifiers.new('bevel', 'BEVEL'); m.width = bevel; m.segments = 2; m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(50)
    s = ob.modifiers.new('subd', 'SUBSURF'); s.levels = s.render_levels = levels
    ob = bake(ob)
    return smooth(ob, 70)


def ring(c, u, v, pts2d):
    """Place 2-D section points (a, b) on the plane spanned by u, v through c (all glTF tuples)."""
    return [tuple(c[k] + a * u[k] + b * v[k] for k in range(3)) for a, b in pts2d]


def octagon(w, h, ch=0.35):
    """Chamfered-rectangle (8-point) section, half-width w, half-height h, chamfer fraction ch."""
    return [(w, -h * (1 - ch)), (w, h * (1 - ch)), (w * (1 - ch), h), (-w * (1 - ch), h),
            (-w, h * (1 - ch)), (-w, -h * (1 - ch)), (-w * (1 - ch), -h), (w * (1 - ch), -h)]


# ---------------------------------------------------------------- assembly
def join(objs, name):
    objs = [o for o in objs if o is not None]
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs):
        if len(objs) > 1:
            bpy.ops.object.join()
    ob = objs[0]; ob.name = ob.data.name = name
    return ob


def replace_part(part, objs):
    """Swap the imported mesh of an exploded assembly for native geometry (same node name, same parent)."""
    empty = bpy.data.objects[part]
    old = bpy.data.objects.get(f'{part}_mesh')
    if old is not None:
        me = old.data; bpy.data.objects.remove(old)
        if me.users == 0:
            bpy.data.meshes.remove(me)
    ob = join(objs, f'{part}_mesh')
    # vertices are bike-local and the assembly empty sits at its assembled (rest) place in BIKE,
    # so the mesh goes in with an identity local transform
    ob.parent = empty; ob.matrix_parent_inverse.identity(); ob.matrix_basis = Matrix.Identity(4)
    return ob


def se_loft(name, stations, material, seg=40, ring=40, caps=True, a0=0.0, a1=math.tau, planar_uv=False, xform=None):
    """Superellipse loft (src/geom.js loft): stations (x, y_bottom, y_top, half_width_bottom, half_width_top,
    exponent, z_centre) along x, Catmull-Rom resampled. A section lofted along a curve, not a primitive."""
    S = [list(s) + [2.5, 0.0][len(s) - 5:] if len(s) < 7 else list(s) for s in stations]
    m = len(S) - 1
    R = []
    for i in range(seg):
        u = i / (seg - 1) * m; k = min(int(u), m - 1); t = u - k
        a, b, c, d = S[max(k - 1, 0)], S[k], S[k + 1], S[min(k + 2, m)]
        R.append([0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t ** 3) for j in range(7)])
    bm = bmesh.new(); rings = []
    full = abs(a1 - a0 - math.tau) < 1e-6
    cols = ring if full else ring + 1
    for x, yb, yt, wb, wt, n, zc in R:
        ym, hh, e = (yb + yt) / 2, (yt - yb) / 2, 2 / n
        rr = []
        for j in range(cols):
            a = a0 + (a1 - a0) * j / ring; c, s = math.cos(a), math.sin(a)
            u = math.copysign(abs(c) ** e, c); v = math.copysign(abs(s) ** e, s)
            p = (x, ym + v * hh, zc + u * (wb + (wt - wb) * (v + 1) / 2))
            rr.append(bm.verts.new(gl(xform(p) if xform else p)))
        rings.append(rr)
    for A, B in zip(rings, rings[1:]):
        for j in range(ring):
            bm.faces.new((A[j], A[(j + 1) % cols], B[(j + 1) % cols], B[j]))
    if caps and full:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = smooth(from_bmesh(name, bm, material), 50)
    if planar_uv:
        set_uv(ob, uv_side())
    return ob


X0, X1, Y0, Y1 = -0.45, 1.70, 0.0, 1.25          # side-view texture space (src/core.js), tank/tail livery


def uv_side():
    """Planar side-view UVs (src/geom.js puv) in Blender's V convention (glTF v -> 1 - v)."""
    def f(co, n):
        x, y = co.x, co.z                        # Blender (x, -z, y): glTF y is Blender z
        return ((x - X0) / (X1 - X0), 1 - (y - Y0) / (Y1 - Y0))
    return f


def sweep(name, pts, section, material, seg=60, ring=32, side=(0, 0, 1), caps=True):
    """Superellipse section swept along a Catmull-Rom path (glTF points). section(t) -> (a, b, n): half-size along
    `side`, half-size along the in-plane normal, exponent. Frame spars, swingarm beams, cross members."""
    from front import catmull
    Q = catmull(pts, seg)
    sdv = Vector(side).normalized()
    bm = bmesh.new(); rings = []
    for i, q in enumerate(Q):
        T = (Q[min(i + 1, seg - 1)] - Q[max(i - 1, 0)]).normalized()
        S = (sdv - T * sdv.dot(T)).normalized(); N = T.cross(S).normalized()
        a, b, n = section(i / (seg - 1)); e = 2 / n
        rr = []
        for j in range(ring):
            t = j / ring * math.tau; c, s = math.cos(t), math.sin(t)
            u = math.copysign(abs(c) ** e, c); v = math.copysign(abs(s) ** e, s)
            rr.append(bm.verts.new(gl(tuple(q + S * (u * a) + N * (v * b)))))
        rings.append(rr)
    for A, B in zip(rings, rings[1:]):
        for j in range(ring):
            bm.faces.new((A[j], A[(j + 1) % ring], B[(j + 1) % ring], B[j]))
    if caps:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return smooth(from_bmesh(name, bm, material), 45)
