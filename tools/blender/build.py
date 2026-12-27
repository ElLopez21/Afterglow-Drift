"""
Build every rider asset the game uses.

    pip install bpy==5.3.1 shapely pillow      (Python 3.13)
    python tools/blender/build.py [models] [portraits] [emblems] [blend]

models     src/assets/riders.glb           low-poly riders for the game
portraits  src/assets/portrait-*.webp      busts for the line-up and the badge
           src/assets/full-*.webp          whole figures for the paused and results screens
emblems    src/assets/emblem-*.webp        ability icons
blend      riders.blend                    all three side by side, for editing in Blender
"""

import math
import os
import sys

import bpy
import numpy as np
import toon
from kit import FLAT, MATTE, TAU, Model, mix, rgb, svg
from PIL import Image
from riders import RIDERS, WHITE, flip

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "src", "assets")
KEEP = 0.3
ACCENTS = [(0.65, 1, 0.94, 1), (1, 0.93, 0.72, 1), (1, 0.75, 0.55, 1)]


def models():
    toon.reset()
    for draw in RIDERS:
        obj = draw().build()
        # Thin out everything except the faces.
        mesh = obj.data
        uv = np.empty(len(mesh.loops) * 2)
        mesh.uv_layers["Data"].data.foreach_get("uv", uv)
        loops = np.empty(len(mesh.loops), int)
        mesh.loops.foreach_get("vertex_index", loops)
        kind = np.zeros(len(mesh.vertices))
        kind[loops] = uv[1::2]
        group = obj.vertex_groups.new(name="reduce")
        group.add(np.flatnonzero(kind < 0.75).tolist(), 1.0, "REPLACE")
        mod = obj.modifiers.new("Decimate", "DECIMATE")
        mod.ratio = KEEP
        mod.vertex_group = group.name
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        print(obj.name, sum(len(p.vertices) - 2 for p in obj.data.polygons), "triangles")
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, "riders.glb"),
        export_format="GLB",
        export_yup=True,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_animations=False,
        export_skins=False,
    )


def save(png, name, size):
    image = Image.open(png).convert("RGBA").resize(size, Image.LANCZOS)
    image.save(os.path.join(OUT, name), quality=88, method=6)
    os.remove(png)


def portraits():
    # angle, distance, look-at height, sideways shift, lens
    views = [(20, 5.0, 1.62, 0.04, 76), (20, 5.0, 1.43, 0.04, 76), (22, 5.0, 1.37, 0.1, 76)]
    for index, draw in enumerate(RIDERS):
        toon.reset().cycles.samples = 48
        obj = draw().build()
        obj.data.materials.append(toon.toon("toon", ACCENTS[index]))
        a, d, h, x, lens = views[index]
        a = math.radians(a)
        z = 0.12 if index == 2 else 0
        toon.camera((x + math.sin(a) * d, -z - math.cos(a) * d, h + 0.25), (x, -z, h), lens)
        png = os.path.join(HERE, "_tmp.png")
        toon.shoot(png, (760, 960))
        save(png, f"portrait-{index}.webp", (608, 768))
        # The whole figure, trimmed to what is there.
        toon.camera((math.sin(a) * 8, -math.cos(a) * 8, 1.7), (0, 0, 1.3), 72)
        toon.shoot(png, (1300, 1100))
        image = Image.open(png)
        image = image.crop(image.getbbox())
        k = 820 / max(image.size)
        image.save(png)
        save(png, f"full-{index}.webp", (round(image.width * k), round(image.height * k)))


def wave():
    m = Model("wave")
    teal, deep, foam = rgb("#35d6c1"), rgb("#1c4fa0"), WHITE
    body = svg("M-1.1 -0.8C-1.05 0.1 -0.6 0.85 0.15 0.9C0.7 0.9 1.0 0.5 0.92 0.15C0.75 0.42 0.35 0.42 0.25 0.1C0.15 -0.3 0.6 -0.5 1.1 -0.5L1.1 -0.8Z")
    place = lambda x, y: (x, y, 0)
    m.sheet(body, place, 0.5, lambda p: mix(deep, teal, p[:, 1] * 0.7 + 0.5), spacing=0.09)
    m.loft([(-0.86, 0.12, 0.27), (-0.5, 0.62, 0.27), (0.12, 0.82, 0.27), (0.62, 0.72, 0.27)], [0.05, 0.07, 0.05], foam, kind=FLAT)
    m.loft([(-0.72, -0.62, 0.27), (-0.46, 0.0, 0.27), (-0.1, 0.34, 0.27)], [0.03, 0.06, 0.02], rgb("#a9fff0"), kind=FLAT)
    for x, y, r in ((0.98, 0.0, 0.13), (1.12, 0.62, 0.1), (0.78, 1.05, 0.08)):
        m.blob((x, y, 0.1), (r, r, r), foam)
    return m


def moon():
    m = Model("moon")
    shape = svg("M0.35 1.0C-0.5 1.0 -1.05 0.45 -1.05 -0.1C-1.05 -0.75 -0.5 -1.1 0.05 -1.1C0.5 -1.1 0.85 -0.85 1.0 -0.5C0.3 -0.6 -0.15 -0.3 -0.15 0.15C-0.15 0.55 0.05 0.85 0.35 1.0Z")
    m.sheet(shape, lambda x, y: (x, y, 0), 0.5, lambda p: mix(rgb("#ff9d5c"), rgb("#ffe2a0"), p[:, 1] * 0.5 + 0.55), spacing=0.09)
    for x, y, r in ((0.55, 0.3, 0.3), (1.0, 0.85, 0.2), (0.25, -0.18, 0.14)):
        for k in range(4):
            a = k * math.pi / 2
            d = np.array([math.sin(a), math.cos(a), 0])
            m.clump([np.array([x, y, 0.2]) - d * r * 0.15, np.array([x, y, 0.2]) + d * r * 0.5, np.array([x, y, 0.2]) + d * r * 1.1], r * 0.3, r * 0.3, WHITE, (x, y, -3), kind=MATTE)
    return m


def needle():
    m = Model("needle")
    steel = rgb("#eef4ff")
    a, b = np.array([0.82, 0.95, 0.15]), np.array([-1.05, -1.1, 0.15])
    m.loft([a, (a + b) / 2, b], [0.14, 0.12, 0.012], steel, rows=26)
    d = (a - b) / np.linalg.norm(a - b)
    n = np.array([-d[1], d[0], 0])
    eye = a + d * 0.12
    m.loft([eye + d * 0.24 * math.cos(t) + n * 0.15 * math.sin(t) for t in np.linspace(0, TAU, 15)], [0.055], steel, ref=(0.1, 0.1, 1), rows=30, sides=10, caps=(0, 0))
    red = rgb("#ff3f5e")
    m.loft([eye, (0.2, 1.05, 0.0), (-0.75, 0.75, -0.1), (-0.95, 0.1, -0.1), (-0.42, -0.1, 0)], [0.07, 0.075, 0.07], red, ref=(0, 0, 1), rows=40, caps=(1, 0.1))
    m.loft([(0.1, -0.3, 0), (0.65, -0.1, -0.1), (1.0, -0.5, -0.1), (0.55, -1.0, 0)], [0.07], red, ref=(0, 0, 1), rows=40, caps=(0.1, 1))
    return m


def emblems():
    for index, draw in enumerate((wave, moon, needle)):
        toon.reset().cycles.samples = 48
        obj = draw().build()
        obj.data.materials.append(toon.toon("toon", (1, 1, 1, 1)))
        toon.camera((1.2, -7, 1.0), (0, 0, -0.03), 85)
        png = os.path.join(HERE, "_tmp.png")
        toon.shoot(png, (384, 384))
        save(png, f"emblem-{index}.webp", (192, 192))


def blend():
    toon.reset()
    for index, draw in enumerate(RIDERS):
        obj = draw().build()
        obj.data.materials.append(toon.toon(obj.name, ACCENTS[index]))
        obj.location.x = (index - 1) * 2.8
    toon.camera((0, -11, 2.6), (0, 0, 1.4), 45)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.getcwd(), "riders.blend"))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    jobs = {"models": models, "portraits": portraits, "emblems": emblems, "blend": blend}
    for name in sys.argv[1:] or ["models", "portraits", "emblems"]:
        jobs[name]()
