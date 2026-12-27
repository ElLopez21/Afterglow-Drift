"""Small modelling kit for the riders. Points use the game's axes: +x left, +y up, +z forward."""

import math

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt
from shapely.geometry import MultiPolygon, Point, Polygon

TAU = math.tau

# What the shader does with a part (stored in the second UV channel).
# FACE is flat too, but still catches a little contact shadow under the fringe.
MATTE, HAIR, FACE, FLAT = 0.0, 0.5, 0.8, 1.0


def rgb(code):
    return np.array([int(code[i : i + 2], 16) / 255 for i in (1, 3, 5)])


def mix(a, b, k):
    k = np.clip(np.asarray(k, float), 0, 1)[..., None]
    return a * (1 - k) + b * k


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def spline(points, count):
    """Smooth curve through points, evenly spaced. Works for positions and radii alike."""
    p = np.asarray(points, float)
    if len(p) == 1:
        return np.repeat(p, count, 0)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    dense = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1 : i + 3]
        for u in np.linspace(0, 1, 24, endpoint=False):
            dense.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u**2 + (3 * b - a - 3 * c + d) * u**3))
    dense.append(p[-2])
    return np.array(dense), count


def curve(points, count):
    dense, _ = spline(points, count)
    steps = np.r_[0, np.cumsum(np.linalg.norm(np.diff(dense, axis=0), axis=1))]
    want = np.linspace(0, steps[-1], count)
    return np.stack([np.interp(want, steps, dense[:, k]) for k in range(dense.shape[1])], 1), steps[-1]


def svg(path, steps=14):
    """Outline of an SVG path with absolute M, L, H, V, C, Q and Z commands."""
    import re

    out, at = [], np.zeros(2)
    for command, args in re.findall(r"([MLHVCQZ])([^MLHVCQZ]*)", path):
        n = [float(v) for v in re.findall(r"-?\d+\.?\d*", args)]
        if command == "H":
            n, command = [n[0], at[1]], "L"
        if command == "V":
            n, command = [at[0], n[0]], "L"
        n = np.array(n).reshape(-1, 2)
        if command in "ML":
            for p in n:
                out.append(p)
                at = p
        size = {"C": 3, "Q": 2}.get(command)
        if size:
            for k in range(0, len(n), size):
                c = [at, *n[k : k + size]]
                for u in np.linspace(0, 1, steps + 1)[1:]:
                    layer = c
                    while len(layer) > 1:
                        layer = [a * (1 - u) + b * u for a, b in zip(layer, layer[1:])]
                    out.append(layer[0])
                at = c[-1]
    return Polygon(out).buffer(0)


def triangulate(shape, spacing):
    """Fill a 2D shape with evenly sized triangles, so it can be bent around a surface."""
    verts, faces = [], []
    for poly in shape.geoms if isinstance(shape, MultiPolygon) else [shape]:
        if poly.is_empty or poly.geom_type != "Polygon":
            continue
        ring = np.array(poly.segmentize(spacing).exterior.coords)[:-1]
        inner = poly.buffer(-spacing * 0.45)
        x0, y0, x1, y1 = poly.bounds
        grid = [
            (x, y)
            for r, y in enumerate(np.arange(y0, y1, spacing * 0.87))
            for x in np.arange(x0 + (r % 2) * spacing / 2, x1, spacing)
            if inner.contains(Point(x, y))
        ]
        pts = [Vector(p) for p in [*ring, *grid]]
        n = len(ring)
        co, _, tris, *_ = delaunay_2d_cdt(pts, [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-6)
        base = len(verts)
        verts += [tuple(c) for c in co]
        faces += [tuple(i + base for i in f) for f in tris]
    return np.array(verts), faces


def contact_shadow(verts, faces, kinds, rays=40, reach=0.42):
    """Soft shade where parts meet, worked out by casting rays and painted into the colours."""
    tree = BVHTree.FromPolygons([Vector(p) for p in verts], faces)
    normal = np.zeros_like(verts)
    for f in faces:
        p = verts[list(f)]
        normal[list(f)] += np.cross(p[1] - p[0], p[2] - p[0]) if len(f) == 3 else np.cross(p[2] - p[0], p[3] - p[1])
    normal = unit(normal)
    i = np.arange(rays) + 0.5
    z = 1 - i / rays
    a = i * math.pi * (3 - 5**0.5)
    dome = np.stack([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z], 1)
    open_sky = np.ones(len(verts))
    for v in np.flatnonzero(kinds < 0.9):
        n = normal[v]
        # Parts may be wound either way round, so test which side is outside.
        x = unit(np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0)))
        y = np.cross(n, x)
        best = 0
        for sign in (1, -1):
            start = Vector(verts[v] + n * sign * 0.012)
            hit = 0.0
            for d in dome:
                found = tree.ray_cast(start, Vector((x * d[0] + y * d[1] + n * sign * d[2])), reach)
                if found[0] is not None:
                    hit += 1 - 0.75 * found[3] / reach
            best = max(best, 1 - hit / rays)
        open_sky[v] = best
    k = np.clip((open_sky - 0.12) / 0.6, 0, 1)
    k = np.where((kinds > 0.75) & (kinds < 0.9), 0.72 + 0.28 * k, k)[:, None]
    return np.array([0.68, 0.48, 0.6]) * (1 - k) + k


class Model:
    def __init__(self, name):
        self.name = name
        self.v, self.f, self.c, self.s, self.k = [], [], [], [], []
        self.count = 0
        self.shine = None
        #: Optional function that moves everything added while it is set, to lean a whole body over.
        self.pose = None

    def add(self, verts, faces, color, sway=0.0, kind=MATTE):
        verts = np.asarray(verts, float)
        if self.pose:
            verts = self.pose(verts)
        n = len(verts)
        color = np.broadcast_to(np.asarray(color, float), (n, 3))
        self.v.append(verts)
        self.f += [tuple(i + self.count for i in f) for f in faces]
        self.c.append(color)
        self.s.append(np.broadcast_to(np.asarray(sway, float), (n,)))
        self.k.append(np.full(n, kind))
        self.count += n
        return verts, faces

    # ---- shapes ----

    def loft(self, points, radii, color, sway=0.0, kind=MATTE, ref=(0, 0, 1), rows=22, sides=18, square=1.0, caps=(1, 1)):
        """Tube through points. `radii` are (across, along ref) pairs. `caps` round off each end."""
        path, _ = curve(points, rows)
        r = np.array([(q, q) if np.isscalar(q) else q for q in radii], float)
        r = np.stack([np.interp(np.linspace(0, 1, rows), np.linspace(0, 1, len(r)), r[:, k]) for k in (0, 1)], 1)
        r = np.vstack([r[:1], (r[:-2] + 2 * r[1:-1] + r[2:]) / 4, r[-1:]])
        tangent = unit(np.gradient(path, axis=0))
        param = np.linspace(0, 1, rows)
        for end in (0, 1):
            if not caps[end]:
                continue
            i = -end
            ring_p, ring_r, ring_t, ring_u = [], [], [], []
            for a in np.linspace(0, math.pi / 2, 6)[1:]:
                sign = 1 if end else -1
                ring_p.append(path[i] + tangent[i] * sign * r[i].min() * caps[end] * math.sin(a))
                ring_r.append(r[i] * max(math.cos(a), 0.02))
                ring_t.append(tangent[i])
                ring_u.append(end)
            order = slice(None) if end else slice(None, None, -1)
            blocks = [np.array(b)[order] for b in (ring_p, ring_r, ring_t, ring_u)]
            pair = [path, r, tangent, param]
            path, r, tangent, param = [np.concatenate([p, b] if end else [b, p]) for p, b in zip(pair, blocks)]
        side = unit(np.cross(np.broadcast_to(np.array(ref, float), tangent.shape), tangent))
        for i in range(1, len(side)):
            if side[i] @ side[i - 1] < 0:
                side[i] *= -1
        front = np.cross(tangent, side)
        angle = np.arange(sides) / sides * TAU
        ca, sa = np.cos(angle), np.sin(angle)
        ca, sa = np.sign(ca) * abs(ca) ** square, np.sign(sa) * abs(sa) ** square
        verts = path[:, None] + side[:, None] * (ca[None, :, None] * r[:, :1, None]) + front[:, None] * (sa[None, :, None] * r[:, 1:, None])
        verts = verts.reshape(-1, 3)
        t = np.repeat(param, sides)
        faces = [
            (i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j)
            for i in range(len(path) - 1)
            for j in range(sides)
        ]
        faces += [tuple(range(sides))[::-1], tuple(range((len(path) - 1) * sides, len(path) * sides))]
        c = color(t, verts, np.tile(angle, len(path))) if callable(color) else color
        s = sway(t) if callable(sway) else sway
        return self.add(verts, faces, c, s, kind)

    def clump(self, points, width, thick, color, center, sway=0.0, rows=16, blunt=1.9, root=0.55, kind=HAIR):
        """A lock of hair: a ridged blade that hugs whatever is at `center` and ends in a point."""
        path, _ = curve(points, rows)
        t = np.linspace(0, 1, rows)
        w = np.where(t < 0.4, root + (1 - root) * np.sin(t / 0.4 * math.pi / 2), 1 - np.clip((t - 0.4) / 0.6, 0, 1) ** blunt)
        w = np.maximum(w, 0.015)
        tangent = unit(np.gradient(path, axis=0))
        out = path - np.asarray(center, float)
        out = unit(out - tangent * (out * tangent).sum(1, keepdims=True))
        side = np.cross(tangent, out)
        section = np.array([(-1, 0), (-0.72, 0.42), (-0.3, 0.86), (0, 1.0), (0.3, 0.86), (0.72, 0.42), (1, 0), (0.5, -0.45), (-0.5, -0.45)])
        m = len(section)
        verts = (
            path[:, None]
            + side[:, None] * (section[None, :, :1] * (w * width)[:, None, None])
            + out[:, None] * (section[None, :, 1:] * (w**0.7 * thick)[:, None, None])
        ).reshape(-1, 3)
        faces = [
            (i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(rows - 1) for j in range(m)
        ]
        faces += [tuple(range(m)), tuple(range((rows - 1) * m, rows * m))[::-1]]
        tt = np.repeat(t, m)
        c = color(tt) if callable(color) else color
        return self.add(verts, faces, c, sway * tt**1.6, kind)

    def puff(self, points, width, thick, color, center, sway=0.0, rows=22, sides=14, root=0.6, full=0.42, tip=1.5, kind=HAIR):
        """A soft, fat lock of hair, like modelling clay. Curl the last points outwards for a flicked tip."""
        path, _ = curve(points, rows)
        t = np.linspace(0, 1, rows)
        w = np.where(t < full, root + (1 - root) * np.sin(t / full * math.pi / 2), 1 - np.clip((t - full) / (1 - full), 0, 1) ** tip)
        w = np.maximum(w, 0.02)
        tangent = unit(np.gradient(path, axis=0))
        out = path - np.asarray(center, float)
        out = unit(out - tangent * (out * tangent).sum(1, keepdims=True))
        for i in range(1, rows):  # Keep the lock from twisting where it curls.
            if out[i] @ out[i - 1] < 0:
                out[i] *= -1
        side = np.cross(tangent, out)
        a = np.arange(sides) / sides * TAU
        verts = (
            path[:, None]
            + side[:, None] * (np.cos(a)[None, :, None] * (w * width)[:, None, None])
            + out[:, None] * (np.sin(a)[None, :, None] * (w**0.85 * thick)[:, None, None])
        ).reshape(-1, 3)
        faces = [
            (i * sides + j, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides)
            for i in range(rows - 1)
            for j in range(sides)
        ]
        faces += [tuple(range(sides)), tuple(range((rows - 1) * sides, rows * sides))[::-1]]
        tt = np.repeat(t, sides)
        c = color(tt) if callable(color) else color
        return self.add(verts, faces, c, sway * tt**1.6, kind)

    def blob(self, center, radii, color, tilt=(0, 0, 0), warp=None, sway=0.0, kind=MATTE, detail=20):
        """An ellipsoid. `warp` reshapes the unit sphere before it is scaled."""
        rows, sides = detail // 2 + 2, detail
        th = np.linspace(0, math.pi, rows)
        ph = np.arange(sides) / sides * TAU
        p = np.stack(
            [
                (np.sin(th)[:, None] * np.sin(ph)[None]).ravel(),
                np.repeat(np.cos(th), sides),
                (np.sin(th)[:, None] * np.cos(ph)[None]).ravel(),
            ],
            1,
        )
        local = p.copy()
        if warp:
            p = warp(p)
        p = p * np.asarray(radii, float)
        for axis, a in enumerate(tilt):
            c, s = math.cos(a), math.sin(a)
            i, j = [(1, 2), (2, 0), (0, 1)][axis]
            p[:, i], p[:, j] = c * p[:, i] - s * p[:, j], s * p[:, i] + c * p[:, j]
        faces = [
            (i * sides + j, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides)
            for i in range(rows - 1)
            for j in range(sides)
        ]
        c = color(local) if callable(color) else color
        return self.add(p + np.asarray(center, float), faces, c, sway, kind)

    def shell(self, center, radii, opening, color, thick=0.035, warp=None, kind=HAIR, rows=22, sides=56, sway=0.0):
        """A cap around a head, open towards +z. `opening(phi)` is the half angle of the gap; phi 0 is up."""
        ph = np.arange(sides) / sides * TAU
        start = np.array([opening(a) for a in ph])
        layers = []
        for inner in (0, 1):
            u = np.linspace(0, 1, rows)[:, None]
            th = start[None] + (math.pi - start[None]) * u
            p = np.stack([np.sin(th) * np.sin(ph), np.sin(th) * np.cos(ph), np.cos(th)], -1).reshape(-1, 3)
            if warp:
                p = warp(p)
            layers.append(p * (np.asarray(radii, float) - inner * thick) + np.asarray(center, float))
        n = rows * sides
        faces = []
        for i in range(rows - 1):
            for j in range(sides):
                a, b, c, d = i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j
                faces += [(a, b, c, d), (d + n, c + n, b + n, a + n)]
        faces += [(j, j + n, (j + 1) % sides + n, (j + 1) % sides) for j in range(sides)]
        verts = np.vstack(layers)
        c = color(verts) if callable(color) else color
        self.add(verts, faces, c, sway, kind)
        return layers[0][:sides]

    def lathe(self, center, profile, color, squash=(1, 1), ripple=None, sides=48, tilt=0.0, sway=0.0):
        """Spin a closed (radius, height) profile. `ripple(angle, k)` scales the radius for folds."""
        prof = np.asarray(profile, float)
        rows = len(prof)
        a = np.arange(sides) / sides * TAU
        k = np.repeat(np.arange(rows) / rows, sides)
        aa = np.tile(a, rows)
        r = np.repeat(prof[:, 0], sides)
        y = np.repeat(prof[:, 1], sides)
        if ripple:
            r = r * ripple(aa, y)
        p = np.stack([np.sin(aa) * r * squash[0], y, np.cos(aa) * r * squash[1]], 1)
        c, s = math.cos(tilt), math.sin(tilt)
        p[:, 1], p[:, 2] = c * p[:, 1] - s * p[:, 2], s * p[:, 1] + c * p[:, 2]
        faces = [
            (i * sides + j, ((i + 1) % rows) * sides + j, ((i + 1) % rows) * sides + (j + 1) % sides, i * sides + (j + 1) % sides)
            for i in range(rows)
            for j in range(sides)
        ]
        col = color(k, aa, y) if callable(color) else color
        sw = sway(y) if callable(sway) else sway
        return self.add(p + np.asarray(center, float), faces, col, sw)

    def sheet(self, shape, place, thick, color, sway=0.0, spacing=0.07, kind=MATTE):
        """A flat 2D shape bent into 3D by place(x, y), with some thickness."""
        flat, tris = triangulate(shape, spacing)
        e = 1e-3
        mid = np.array([place(*p) for p in flat], float)
        du = np.array([place(p[0] + e, p[1]) for p in flat], float) - mid
        dv = np.array([place(p[0], p[1] + e) for p in flat], float) - mid
        normal = unit(np.cross(du, dv))
        n = len(flat)
        faces = [f for f in tris] + [tuple(i + n for i in f[::-1]) for f in tris]
        edges = {}
        for f in tris:
            for a, b in zip(f, f[1:] + f[:1]):
                edges[(a, b)] = edges.get((a, b), 0) + 1
        faces += [(b, a, a + n, b + n) for a, b in edges if (b, a) not in edges]
        c = np.tile(color(flat), (2, 1)) if callable(color) else color
        s = np.tile(sway(flat), 2) if callable(sway) else sway
        return self.add(np.vstack([mid + normal * thick / 2, mid - normal * thick / 2]), faces, c, s, kind)

    def decal(self, shape, target, place, color, lift):
        """Lay a 2D shape onto a mesh from the front. Used for faces, so they stay as crisp as drawings."""
        flat, tris = triangulate(shape, 0.03)
        if not len(flat):
            return
        tree = BVHTree.FromPolygons([Vector(p) for p in target[0]], target[1])
        out = []
        for p in flat:
            x, y = place(*p)
            hit, normal, *_ = tree.ray_cast(Vector((x, y, 5)), Vector((0, 0, -1)))
            if hit is None:
                hit, normal, *_ = tree.find_nearest(Vector((x, y, 0.4)))
            if normal.z < 0:
                normal = -normal
            out.append(hit + normal * lift)
        c = color(flat) if callable(color) else color
        out = np.array(out)
        # Every triangle has to face forward, or its outline and lighting come out inside out.
        up = [np.cross(out[b] - out[a], out[c_] - out[a])[2] > 0 for a, b, c_ in tris]
        self.add(out, [f if ok else f[::-1] for f, ok in zip(tris, up)], c, 0.0, FLAT)

    # ---- Blender ----

    def build(self):
        verts = np.vstack(self.v)
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(np.stack([verts[:, 0], -verts[:, 2], verts[:, 1]], 1).tolist(), [], self.f)
        colors = mesh.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        kinds = np.concatenate(self.k)
        paint = np.vstack(self.c) * contact_shadow(verts, self.f, kinds)
        # The painted zigzag shine on hair: how far each point is from the band, stored in alpha.
        band = np.zeros(self.count)
        if self.shine is not None:
            d = verts - np.asarray(self.shine, float)
            turn = np.arctan2(d[:, 0], d[:, 2]) / TAU * 15
            band = np.where(kinds == HAIR, 0.5 + d[:, 1] + 0.055 * (2 * abs((turn % 1) * 2 - 1) - 1), 0)
        colors.data.foreach_set("color", np.c_[paint, np.clip(band, 0, 1)].astype("f4").ravel())
        data = np.c_[np.concatenate(self.s), kinds]
        uv = mesh.uv_layers.new(name="Data")
        loops = np.empty(len(mesh.loops), int)
        mesh.loops.foreach_get("vertex_index", loops)
        uv.data.foreach_set("uv", data[loops].astype("f4").ravel())
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.validate()
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        # Decals have no thickness, so only closed parts can have their normals recalculated.
        import bmesh

        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        layer = bm.loops.layers.uv["Data"]
        closed = [f for f in bm.faces if f.loops[0][layer].uv[1] < 0.75]
        bmesh.ops.recalc_face_normals(bm, faces=closed)
        bm.to_mesh(mesh)
        bm.free()
        return obj
