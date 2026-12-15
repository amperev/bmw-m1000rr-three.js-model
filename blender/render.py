"""Verification renders: Cycles on CPU with OpenImageDenoise (no GPU in the container), 24 samples."""
import math
import bpy
from mathutils import Vector
from dimensions import gl_to_bl, VIEWS


def setup(samples=24):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 6
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = -0.7          # studio key is strong; keeps black tyres and carbon black
    sc.render.film_transparent = False
    world = bpy.data.worlds.new('studio'); sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.035, 0.038, 0.045, 1); bg.inputs['Strength'].default_value = 1.0
    # studio lights: large soft key overhead, two coloured rims (viewer: key + #d6e4ff left, #fff4e8 right)
    def area(name, loc, size, power, col=(1, 1, 1)):
        d = bpy.data.lights.new(name, 'AREA'); d.size = size; d.energy = power; d.color = col
        o = bpy.data.objects.new(name, d); sc.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 0.6)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        return o
    area('key', (1.4, -2.6, 5.0), 4.0, 2200)
    area('rimL', (-3.0, 3.0, 2.2), 3.0, 900, (0.84, 0.89, 1.0))
    area('rimR', (-2.5, -3.2, 1.8), 3.0, 600, (1.0, 0.96, 0.91))
    area('front', (4.0, -1.0, 1.2), 2.5, 500)
    # floor: a large lathed disc profile (render only, never exported)
    me = bpy.data.meshes.new('floor')
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, segments=96, radius=9.0)
    bm.to_mesh(me); bm.free()
    fl = bpy.data.objects.new('floor', me); sc.collection.objects.link(fl)
    m = bpy.data.materials.new('floorMat'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.02, 0.021, 0.024, 1); b.inputs['Roughness'].default_value = 0.35
    me.materials.append(m)


def camera(name, pos_gl, tgt_gl, lens=50, ortho=None):
    sc = bpy.context.scene
    cd = bpy.data.cameras.new(name)
    if ortho:
        cd.type = 'ORTHO'; cd.ortho_scale = ortho
    else:
        cd.lens = lens
    cd.clip_start, cd.clip_end = 0.05, 80
    cam = bpy.data.objects.new(name, cd); sc.collection.objects.link(cam)
    p, t = Vector(gl_to_bl(pos_gl)), Vector(gl_to_bl(tgt_gl))
    cam.location = p
    cam.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler()
    return cam


def shot(path, cam, w=1280, h=800):
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('rendered', path)


def standard_set(outdir, samples=24, w=1280, h=800, views=None):
    setup(samples)
    fov30 = 0.5 * 24 / math.tan(math.radians(15))   # viewer camera is fov 30 (vertical); 24 mm sensor height equivalent
    shots = {
        'side': camera('cam_side', (0.0, 0.62, 6.0), (0.0, 0.62, 0), ortho=2.7),
        'front': camera('cam_front', (6.0, 0.62, 0.0), (0, 0.62, 0), ortho=1.5),
        'three_quarter': camera('cam_34', VIEWS['front34'][0], VIEWS['front34'][1], lens=fov30 * 1.05),
        'engine_exhaust_closeup': camera('cam_engine', (0.55, 0.42, 1.55), (-0.05, 0.36, 0.05), lens=46),
    }
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = w, h
    for cam in shots.values():
        cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24
    for name, cam in shots.items():
        if views and name not in views:
            continue
        ww, hh = (w, int(w * 0.6)) if name in ('side',) else (int(h * 0.9), h) if name == 'front' else (w, h)
        shot(f'{outdir}/{name}.png', cam, ww, hh)


def mask(path, box=(-1.222, 1.287, 1.470, -0.304), size=(1414, 1000)):
    """Black-on-white orthographic silhouette framed exactly like press photo P90572599
    (refs/MEASUREMENTS.md), for tools/silhouette.py. World coords: BIKE root already at x = -0.72."""
    sc = bpy.context.scene
    # Cycles (Workbench/EEVEE need a GPU context this container lacks): black override material on a white world
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; sc.cycles.use_denoising = False
    sc.render.filter_size = 0.01
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    w = bpy.data.worlds.new('white'); w.use_nodes = True; sc.world = w
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (1, 1, 1, 1); bg.inputs['Strength'].default_value = 1
    blk = bpy.data.materials.new('maskBlack'); blk.use_nodes = True
    nt = blk.node_tree; nt.nodes.clear()
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (0, 0, 0, 1)
    out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0], out.inputs['Surface'])
    bpy.context.view_layer.material_override = blk
    sc.render.film_transparent = False
    l, r, t, b = box
    cam = camera('cam_mask', ((l + r) / 2, (t + b) / 2, 6.0), ((l + r) / 2, (t + b) / 2, 0.0), ortho=r - l)
    cam.data.sensor_fit = 'HORIZONTAL'
    sc.render.resolution_percentage = 100
    shot(path, cam, *size)
