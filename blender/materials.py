"""Material clean-up after import. Names stay the keys of M in src/materials.js so the web viewer can
find them. Principled BSDF socket names are the Blender 4.x/5.x ones (Coat Weight, Transmission Weight,
Sheen Weight, Emission Color/Strength)."""
import bpy

VERTEX_COLOURED = {'paint', 'glass', 'ti'}       # inner-face darkening, black frit, heat tint
EMISSIVE = {'led': ((0.35, 0.37, 0.40), 1.0), 'amber': ((0.35, 0.16, 0.02), 1.0), 'red': ((0.30, 0.02, 0.02), 1.0)}
COAT = {'paint', 'body', 'carbon', 'carbonDS', 'shell', 'gloss', 'frame', 'platinum', 'fork', 'blue', 'lens'}


def bsdf_of(mat):
    if not mat.use_nodes:
        return None
    return next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)


def wire_vertex_colour(mat, bsdf):
    """Multiply base colour by the 'Color' attribute so the exporter keeps COLOR_0 (export_vertex_color='MATERIAL')."""
    nt = mat.node_tree
    if any(n.type == 'VERTEX_COLOR' for n in nt.nodes):
        return
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Color'
    base = bsdf.inputs['Base Color']
    src = base.links[0].from_socket if base.is_linked else None
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    if src is not None:
        nt.links.new(src, mix.inputs['A'])
    else:
        mix.inputs['A'].default_value = base.default_value[:]
    nt.links.new(attr.outputs['Color'], mix.inputs['B'])
    nt.links.new(mix.outputs['Result'], base)


CARBON_TINT = (0.30, 0.31, 0.34)   # real lacquered carbon reads near-black with a faint weave


def darken_carbon(mat, b):
    """Multiply the weave texture by a dark tint (exported as baseColorFactor) and make it a dielectric."""
    nt = mat.node_tree
    base = b.inputs['Base Color']
    if base.is_linked and base.links[0].from_node.type == 'TEX_IMAGE':
        src = base.links[0].from_socket
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        nt.links.new(src, mix.inputs['A']); mix.inputs['B'].default_value = (*CARBON_TINT, 1.0)
        nt.links.new(mix.outputs['Result'], base)
    b.inputs['Metallic'].default_value = 0.0
    b.inputs['Roughness'].default_value = 0.42


def tidy():
    for mat in bpy.data.materials:
        b = bsdf_of(mat)
        if b is None:
            continue
        name = mat.name.split('.')[0]
        if name in VERTEX_COLOURED:
            wire_vertex_colour(mat, b)
        if name in ('carbon', 'carbonDS'):
            darken_carbon(mat, b)
        if name in COAT:
            b.inputs['Coat Weight'].default_value = 1.0
            b.inputs['Coat Roughness'].default_value = 0.03 if name in ('paint', 'body', 'shell', 'lens') else 0.12
        if name == 'glass':
            b.inputs['Transmission Weight'].default_value = 0.92
            b.inputs['Roughness'].default_value = 0.03
        if name == 'tire':
            b.inputs['Roughness'].default_value = 0.85


def count_used():
    used = {}
    for ob in bpy.data.objects:
        if ob.type == 'MESH':
            for s in ob.material_slots:
                if s.material:
                    used[s.material.name] = used.get(s.material.name, 0) + 1
    return used
