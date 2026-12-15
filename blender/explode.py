"""Bake the exploded view into a single 60-frame action set exported as the glTF animation "Explode".
Each assembly empty travels along its disassembly offset with the viewer's stagger and cubic easing;
the BIKE root lifts so belly parts clear the floor."""
import bpy
from dimensions import FRAMES, FPS, STAGGER, LIFT, gl_to_bl, ease


def bake(parts, root):
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, FRAMES
    rest = {n: bpy.data.objects[n].location.copy() for n in parts if n in bpy.data.objects}
    root_rest = root.location.copy()
    for f in range(1, FRAMES + 1):
        E = (f - 1) / (FRAMES - 1)
        for name, meta in parts.items():
            ob = bpy.data.objects.get(name)
            if ob is None:
                continue
            t = ease(min(1.0, max(0.0, E * (1 + STAGGER) - meta['delay'])))
            o = gl_to_bl(meta['offset'])
            ob.location = (rest[name].x + o[0] * t, rest[name].y + o[1] * t, rest[name].z + o[2] * t)
            ob.keyframe_insert('location', frame=f)
        root.location = (root_rest.x, root_rest.y, root_rest.z + LIFT * ease(E))
        root.keyframe_insert('location', frame=f)
    sc.frame_set(1)
