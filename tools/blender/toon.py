"""Soft toon shading in Cycles for the menu renders."""

import bpy
import numpy as np


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import addon_utils

    addon_utils.enable("cycles")
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = 24
    s.cycles.use_denoising = False
    s.cycles.max_bounces = 0
    s.cycles.transparent_max_bounces = 12
    s.render.film_transparent = True
    s.view_settings.view_transform = "Raw"
    s.display_settings.display_device = "sRGB"
    s.render.image_settings.color_mode = "RGBA"
    return s


def toon(name, rim):
    """Soft clay-like shading, a painted zigzag shine on hair and a coloured rim, all worked out in the material."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    new, link = t.nodes.new, t.links.new

    def math_node(op, a, b=0.0):
        n = new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                link(v, n.inputs[i])
        return n.outputs[0]

    def dot(vec):
        n = new("ShaderNodeVectorMath")
        n.operation = "DOT_PRODUCT"
        link(geo.outputs["Normal"], n.inputs[0])
        if isinstance(vec, tuple):
            n.inputs[1].default_value = vec
        else:
            link(vec, n.inputs[1])
        return n.outputs["Value"]

    def blend(fac, a, b, mode="MIX"):
        n = new("ShaderNodeMix")
        n.data_type = "RGBA"
        n.blend_type = mode
        sock = {"f": n.inputs[0], "a": n.inputs[6], "b": n.inputs[7]}
        for key, v in (("f", fac), ("a", a), ("b", b)):
            if isinstance(v, (int, float, tuple)):
                sock[key].default_value = v
            else:
                link(v, sock[key])
        return n.outputs[2]

    geo = new("ShaderNodeNewGeometry")
    col = new("ShaderNodeVertexColor")
    col.layer_name = "Color"
    data = new("ShaderNodeUVMap")
    data.uv_map = "Data"
    split = new("ShaderNodeSeparateXYZ")
    link(data.outputs[0], split.inputs[0])
    kind = split.outputs[1]
    lit = math_node("MULTIPLY", math_node("SUBTRACT", dot((0.42, -0.62, 0.66)), -0.35), 0.95)
    lit = math_node("MINIMUM", math_node("MAXIMUM", lit, 0.0), 1.0)
    flat = math_node("GREATER_THAN", kind, 0.75)
    lit = math_node("MAXIMUM", lit, flat)
    shadow = blend(1.0, col.outputs[0], (0.6, 0.47, 0.68, 1), "MULTIPLY")
    out = blend(lit, shadow, col.outputs[0])
    is_hair = math_node("MULTIPLY", math_node("GREATER_THAN", kind, 0.25), math_node("LESS_THAN", kind, 0.75))
    band = math_node("ABSOLUTE", math_node("SUBTRACT", col.outputs[1], 0.5 + 0.2))
    shine = math_node("MULTIPLY", math_node("LESS_THAN", band, 0.05), is_hair)
    out = blend(math_node("MULTIPLY", shine, 0.32), out, (1, 0.97, 0.94, 1))
    edge = math_node("SUBTRACT", 1.0, math_node("ABSOLUTE", dot(geo.outputs["Incoming"])))
    side = math_node("GREATER_THAN", dot((-0.85, 0.3, 0.3)), 0.25)
    rim_on = math_node("MULTIPLY", math_node("MULTIPLY", math_node("GREATER_THAN", edge, 0.7), side), math_node("SUBTRACT", 1.0, flat))
    out = blend(math_node("MULTIPLY", rim_on, 0.5), out, rim)
    em = new("ShaderNodeEmission")
    link(out, em.inputs[0])
    end = new("ShaderNodeOutputMaterial")
    link(em.outputs[0], end.inputs[0])
    return mat


def camera(at, look, lens=60):
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    from mathutils import Vector

    cam.location = at
    cam.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    return cam


def shoot(path, size):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = size
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
