"""Headless build: blender --background --factory-startup --python blender/build_and_export.py -- \
       --raw build/raw/raw.glb --parts build/raw/parts.json --out build/m1000rr_blender.glb [--render review/blender]
or with the bpy wheel: python3 blender/build_and_export.py -- ...

Steps: import the traced procedural bike (tools/export_glb.js) -> tidy materials (Coat/Transmission, vertex
colours) -> join meshes per exploded assembly -> bake the 60-frame Explode animation -> export glTF
(Y-up, extras, animation) -> optional Cycles CPU verification renders."""
import os, sys, json, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import materials, explode, render
import engine_exhaust, wheels_brakes, front, fairings, chassis, cockpit

NATIVE = {'exhaust': engine_exhaust.build, 'engine': engine_exhaust.build_engine, 'wheels': wheels_brakes.build, 'front': front.build, 'nose': fairings.build_nose, 'panels': fairings.build_panels, 'chassis': chassis.build, 'cockpit': cockpit.build}   # native bpy modules, each replaces the imported meshes of its parts


def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--raw', default='build/raw/raw.glb')
    p.add_argument('--parts', default='build/raw/parts.json')
    p.add_argument('--out', default='build/m1000rr_blender.glb')
    p.add_argument('--render', default='')
    p.add_argument('--samples', type=int, default=24)
    p.add_argument('--views', default='side,front,three_quarter,engine_exhaust_closeup')
    p.add_argument('--native', default=','.join(NATIVE), help='comma list of native modules to use, or none')
    p.add_argument('--no-export', action='store_true')
    p.add_argument('--mask', default='', help='write the P90572599-framed silhouette mask to this PNG')
    p.add_argument('--hide', default='', help='debug renders: comma list of parts to hide (e.g. lowR,sideR)')
    p.add_argument('--cam', default='', help='debug render: "px,py,pz,tx,ty,tz,lens" in glTF world coords')
    return p.parse_args(argv)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def join_per_part(parts):
    """One mesh object per assembly (multi-material), parented to the assembly empty at its assembled place."""
    owner = {}
    for ob in [o for o in bpy.data.objects if o.type == 'MESH']:
        p = ob.parent
        while p is not None and p.name not in parts:
            p = p.parent
        owner.setdefault(p.name if p else ob.parent.name if ob.parent else '', []).append(ob)
    for pname, obs in owner.items():
        for ob in obs:                                   # detach keeping world transform
            mw = ob.matrix_world.copy(); ob.parent = None; ob.matrix_world = mw
        with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, selected_objects=obs):
            if len(obs) > 1:
                bpy.ops.object.join()
        ob = obs[0]
        target = bpy.data.objects.get(pname)
        ob.name = ob.data.name = f'{pname or "misc"}_mesh'
        if target:
            mw = ob.matrix_world.copy(); ob.parent = target; ob.matrix_parent_inverse.identity(); ob.matrix_world = mw
    # empties that ended up childless (import helpers) are removed; part empties stay
    for ob in [o for o in bpy.data.objects if o.type == 'EMPTY' and not o.children and o.name not in parts]:
        bpy.data.objects.remove(ob)


def main():
    a = args()
    reset()
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(a.raw))
    parts = json.load(open(a.parts))
    root = bpy.data.objects['BIKE']
    print('imported', len(bpy.data.objects), 'objects;', len(bpy.data.materials), 'materials')
    materials.tidy()
    join_per_part(parts)
    for key in filter(None, a.native.split(',')):
        if key in NATIVE:
            NATIVE[key](); print('native:', key)
    for name, meta in parts.items():                     # extras for the web viewer
        ob = bpy.data.objects[name]
        for k, v in meta.items():
            ob[k] = v
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    print('after join:', len(meshes), 'mesh objects,', sum(len(o.data.polygons) for o in meshes), 'faces')
    bpy.context.scene.name = 'Explode'
    explode.bake(parts, root)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    if not a.no_export: bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(a.out), export_format='GLB', export_yup=True, export_apply=True,
        export_extras=True, export_animations=True, export_animation_mode='SCENE',
        export_anim_scene_split_object=False, export_force_sampling=True, export_frame_range=True,
        export_optimize_animation_size=False, export_vertex_color='MATERIAL', export_all_vertex_colors=False,
        export_image_format='AUTO')
    if not a.no_export: print('exported', a.out, os.path.getsize(a.out) / 1e6, 'MB')
    if a.mask:
        bpy.context.scene.frame_set(1)
        os.makedirs(os.path.dirname(os.path.abspath(a.mask)), exist_ok=True)
        render.mask(os.path.abspath(a.mask))
        return
    if a.render:
        os.makedirs(a.render, exist_ok=True)
        bpy.context.scene.frame_set(1)
        for n in filter(None, a.hide.split(',')):
            for ob in [bpy.data.objects[n]] + list(bpy.data.objects[n].children_recursive):
                ob.hide_render = True
        if a.cam:
            v = [float(x) for x in a.cam.split(',')]
            render.setup(a.samples)
            render.shot(os.path.join(os.path.abspath(a.render), 'debug.png'), render.camera('dbg', v[0:3], v[3:6], lens=v[6]), 1280, 800)
            return
        render.standard_set(os.path.abspath(a.render), a.samples, views=a.views.split(','))


main()
