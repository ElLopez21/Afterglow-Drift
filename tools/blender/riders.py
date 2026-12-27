"""
The three riders as chibis, about two heads tall. Each function returns a finished Model.

They share a big soft head, a tiny bell-shaped body, tube legs and hair made of a few fat locks.
"""

import math

import numpy as np
from kit import FACE, FLAT, HAIR, MATTE, TAU, Model, curve, mix, rgb, svg
from shapely.affinity import scale as flip
from shapely.geometry import Point

WHITE = rgb("#fbfaff")
HEAD = np.array([0.575, 0.5, 0.5])


def head_shape(p):
    """Wide and squashy: full cheeks that sit low, then a small soft chin."""
    p = p.copy()
    low = np.clip(-p[:, 1], 0, 1)
    front = np.clip(p[:, 2], 0, 1)
    p[:, 0] *= 1 + 0.1 * low - 0.36 * low**3.2
    # The front is fuller than a ball, so the mouth sits on the face and not under it.
    around = np.clip(p[:, 0] ** 2 + p[:, 1] ** 2, 0, 1)
    full = 0.97 * np.sqrt(np.clip(1 - around ** (1 + 1.6 * low), 0, 1))
    p[:, 2] = np.where(p[:, 2] > 0, full, p[:, 2] * (1 - 0.25 * low))
    p[:, 1] = np.where(p[:, 1] < 0, -(low**1.12) * 0.86 - 0.05 * front * np.exp(-((p[:, 0] / 0.22) ** 2)) * low, p[:, 1])
    return p


class Head:
    """Places hair and faces around a head."""

    def __init__(self, model, at, skin):
        self.m, self.at, self.skin = model, np.array(at, float), skin
        self.mesh = model.blob(self.at, HEAD, skin, warp=head_shape, kind=FACE, detail=52)
        model.shine = self.at

    def on(self, az, el, r):
        """Point around the head. Angles in degrees: az 0 is forward, 90 is her left. el 90 is up."""
        a, e = math.radians(az), math.radians(el)
        d = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
        return self.at + d * HEAD * r

    def lock(self, stops, width, thick, color, sway=0.0, **more):
        """Stops are (azimuth, height angle, radius) on the head, or points in space as arrays."""
        path = [s if isinstance(s, np.ndarray) else self.on(*s) for s in stops]
        return self.m.puff(path, width, thick, color, self.at, sway, **more)

    def place(self, sx, sy):
        return self.at[0] - (sx - 300) / 258, self.at[1] - 0.075 - (sy - 345) / (258 if sy < 345 else 285)

    def draw(self, path, color, lift=0.004, both=False, clip=None):
        lift = lift * 1.5 + 0.002
        shape = path if not isinstance(path, str) else svg(path)
        if clip is not None:
            shape = shape.intersection(clip)
        # Work in units close to the head's size so triangle spacing means the same everywhere.
        for mirrored in (False, True) if both else (False,):
            s = flip(shape, -1, 1, origin=(300, 0)) if mirrored else shape
            small = flip(s, 1 / 258, 1 / 258, origin=(0, 0))
            self.m.decal(small, self.mesh, lambda x, y: self.place(x * 258, y * 258), color, lift)


def ellipse(x, y, rx, ry):
    return flip(Point(x, y).buffer(1, 24), rx, ry, origin=(x, y))


def face(h, iris, deep, glow, line, brow, pupil, lid=314, tilt=0, mouth="flat"):
    """
    Low, wide-set eyes with a heavy lid, thin brows and a tiny mouth.
    `lid` is how far down the lid sits, and `tilt` drops its inner corner for a sharper look.
    """
    line, outer, inner = rgb(line), lid - tilt * 0.4, lid + tilt
    white = svg(f"M186 {outer + 14}C196 {outer - 2} 216 {lid - 6} 238 {lid - 4}C258 {lid - 2} 272 {inner + 2} 279 {inner + 14}C284 352 272 384 236 386C204 386 184 362 186 {outer + 14}Z")
    h.draw(white, WHITE, 0.003, both=True)
    h.draw(ellipse(236, 344, 31, 40), rgb(deep) * 0.8, 0.008, True, white)
    h.draw(ellipse(236, 346, 27, 35), lambda p: mix(rgb(deep), rgb(iris), (p[:, 1] * 258 - 318) / 40), 0.011, True, white)
    h.draw(ellipse(236, 368, 17, 10), rgb(glow), 0.014, True, white)
    h.draw(pupil, line, 0.017, True, white)
    shade = svg(f"M170 280H300V{inner + 22}C260 {lid + 8} 220 {lid + 8} 170 {outer + 26}Z")
    h.draw(shade.intersection(white), lambda p: rgb(deep) * 0.55 + 0.1, 0.0185, True)
    lash = svg(f"M160 {outer - 6}L182 {outer + 2}C200 {lid - 18} 224 {lid - 20} 244 {lid - 16}C264 {lid - 12} 278 {inner} 285 {inner + 20}C268 {inner + 4} 250 {lid + 2} 232 {lid + 1}C212 {lid + 1} 198 {outer + 8} 190 {outer + 26}L170 {outer + 16}L178 {outer + 9}Z")
    h.draw(lash, line, 0.022, True)
    if lid > 318:  # Only the sleepy one gets a line under her eyes.
        h.draw(f"M208 383C224 391 246 391 262 381C248 386 224 387 208 383Z", mix(line, h.skin, 0.35), 0.008, True)
    for x in (224, 352):
        h.draw(ellipse(x, max(334, lid + 16), 8, 9), WHITE, 0.024)
    top = lid - 40
    h.draw(f"M198 {top + 6 - tilt * 0.6}C216 {top - 6} 240 {top - 4 + tilt * 0.4} 260 {top + 5 + tilt}L259 {top + 11 + tilt}C240 {top + 3 + tilt * 0.4} 218 {top + 2} 199 {top + 11 - tilt * 0.6}Z", rgb(brow), 0.008, True)
    h.draw(ellipse(206, 402, 22, 9), mix(h.skin, rgb("#ff8f8a"), 0.55), 0.012, True)
    h.draw(ellipse(300, 386, 3.2, 2.4), h.skin * [0.86, 0.62, 0.58], 0.008)
    if mouth == "smirk":
        h.draw("M284 412C294 420 312 419 322 406L326 409C316 426 292 427 281 415Z", line, 0.008)
        h.draw("M309 418L314 428L320 412Z", WHITE, 0.01)
    if mouth == "cat":
        h.draw("M282 411L286 409C289 418 297 418 300 409C303 418 311 418 314 409L318 411C314 424 303 424 300 417C297 424 286 424 282 411Z", line, 0.008)
    if mouth == "grin":
        h.draw("M270 404C290 411 312 410 331 400C330 422 317 432 301 432C284 432 272 422 270 404Z", line, 0.006)
        h.draw("M276 409C292 414 311 413 325 406C323 419 313 427 301 427C288 427 278 420 276 409Z", rgb("#96203f"), 0.01)
        h.draw("M276 409C292 414 311 413 325 406L322 415C311 420 291 421 279 417Z", WHITE, 0.014)
        h.draw("M311 412L317 425L323 408Z", WHITE, 0.0145)


def shades(base, dark, light):
    """Hair colour along a lock: deep at the root, soft in the middle, dipped at the tip."""
    b, d, l = rgb(base), rgb(dark), rgb(light)
    return lambda t: mix(mix(mix(d, b, 0.45), b, t * 3), l, (t - 0.62) * 2.6)


def leg(m, hip, foot, color, toe=(0, 0, 1)):
    """A tube that ends in a rounded foot, with no ankle. `color(t)` paints it from hip to toe."""
    hip, foot, toe = (np.array(p, float) for p in (hip, foot, toe))
    m.loft([hip, hip * 0.45 + foot * 0.55, foot], [0.115, 0.108, 0.112, 0.12], color, rows=30, sides=18)
    m.blob(foot + toe * 0.035 - [0, 0.0, 0], (0.128, 0.1, 0.15), color(np.ones(1))[0], tilt=(0, math.atan2(toe[0], toe[2]), 0))


def arm(m, shoulder, elbow, wrist, color, skin, width=0.105, cuff=0.15):
    """A sleeve as thick as the arm is short, with a mitten of a hand peeking out."""
    s, e, w = (np.array(p, float) for p in (shoulder, elbow, wrist))
    d = (w - e) / np.linalg.norm(w - e)
    m.loft([s, e, w], [width, width * 1.02, (width + cuff) / 2, cuff, cuff * 0.96], color, ref=(0.05, 1, 0.1), rows=34, caps=(1, 0.35))
    if skin is not None:
        m.loft([w, w + d * 0.1, w + d * 0.16], [0.07, 0.062, 0.035], skin, ref=(0.05, 1, 0.1), rows=10, sides=14)


def smock(m, color, hem=0.42, bottom=0.56, sides=64, fold=0.045, middle=0.0):
    """Bell-shaped top that hides the hips. The whole body is about as tall as the head."""
    folds = lambda a, y: 1 + fold * np.sin(a * 8 + 0.6) * np.clip((0.86 - y) * 3, 0, 1)
    profile = [(0.08, 1.24), (0.17, 1.2), (0.225, 1.12), (0.24, 1.0), (0.265, 0.88), (0.31, 0.76), (0.365, 0.65), (hem, bottom), (hem - 0.015, bottom - 0.035), (hem - 0.09, bottom - 0.01), (0.2, 0.7)]
    dense = []
    for a, b in zip(profile, profile[1:] + profile[:1]):
        dense += [np.array(a) * (1 - u) + np.array(b) * u for u in (0, 1 / 3, 2 / 3)]
    m.lathe((0, 0, middle), dense, color, (1, 0.9), folds, sides)


def beads(m, radius, y, size, color, count, squash=0.9, middle=0.0):
    """A chunky gathered hem."""
    for i in range(count):
        a = i / count * TAU
        wob = 1 + 0.14 * math.sin(i * 2.7)
        m.blob((math.sin(a) * radius, y + 0.008 * math.sin(i * 1.9), middle + math.cos(a) * radius * squash), (size * 1.15 * wob, size * wob, size), color, (0, a, 0), detail=12)


def bow(m, at, color, size=1.0):
    at, c = np.array(at, float), rgb(color)
    for s in (1, -1):
        m.loft([at, at + np.array([s * 0.1, 0.035, 0.0]) * size, at + np.array([s * 0.18, 0.01, -0.03]) * size],
               [(0.035 * size, 0.035 * size), (0.08 * size, 0.05 * size), (0.085 * size, 0.045 * size)], c, ref=(0, 0, 1), rows=12)
        m.puff([at, at + np.array([s * 0.05, -0.1, 0.03]) * size, at + np.array([s * 0.1, -0.22, 0.02]) * size],
               0.05 * size, 0.022 * size, c * 0.9, at - [0, 0, 1], 0.1, kind=MATTE, rows=12, tip=5)
    m.blob(at + [0, 0, 0.03 * size], np.array([0.045, 0.05, 0.045]) * size, rgb("#ffd84d"), detail=14)


def strand_loop(h, start, color, size=1.0, side=1):
    """The big silly loop of hair on top."""
    root = h.on(*start)
    m = h.m
    m.puff([root - [0, 0.05, 0], root + np.array([side * 0.06, 0.2, 0.02]) * size, root + np.array([side * 0.3, 0.33, 0.06]) * size, root + np.array([side * 0.5, 0.2, 0.1]) * size, root + np.array([side * 0.46, 0.02, 0.12]) * size],
           0.055 * size, 0.04 * size, color, h.at, 0.4, rows=26, root=0.8, full=0.3, tip=2.2)


def marea():
    m = Model("Marea")
    navy, deep, teal, coral = "#3f5fae", "#26397c", "#4fd3c4", "#ff8a78"
    hair = shades(teal, "#2596a8", "#c2fff3")
    skin = rgb("#ffe9de")

    # Side-on on her board, arms out.
    def tights(t, *_):
        c = np.broadcast_to(WHITE, (len(t), 3))
        return mix(mix(c, rgb(navy), ((t > 0.52) & (t < 0.6)).astype(float)), rgb(coral), (t > 0.76).astype(float))
    leg(m, (0.09, 0.8, 0.05), (0.15, 0.42, 0.3), tights, (0.5, 0, 0.8))
    leg(m, (-0.09, 0.8, -0.05), (-0.16, 0.42, -0.32), tights, (-0.8, 0, 0.5))
    m.pose = lambda v: v + [0, 0.17, 0]

    def top(k, a, y):
        c = np.broadcast_to(rgb(navy), (len(y), 3))
        c = mix(c, WHITE, (y < 0.585).astype(float))
        return mix(c, WHITE, ((y > 0.635) & (y < 0.67)).astype(float))
    smock(m, top, 0.44, 0.55)
    # Sailor collar.
    m.lathe((0, 1.1, 0), [(0.1, 0.1), (0.2, 0.07), (0.3, -0.01), (0.325, -0.045), (0.3, -0.055), (0.2, 0.02), (0.1, 0.05)], lambda k, a, y: mix(WHITE, rgb(navy), ((y > -0.025) & (y < 0.0)).astype(float)), (1, 0.9), sides=56)
    bow(m, (0, 1.02, 0.27), coral, 1.15)
    for s, e, w in ((1, (0.42, 1.03, 0.08), (0.66, 1.1, 0.18)), (-1, (-0.42, 1.03, -0.02), (-0.66, 1.16, -0.02))):
        arm(m, (s * 0.17, 1.08, 0), e, w, lambda t, *_: mix(rgb(navy), rgb(coral), (t > 0.84).astype(float)), skin)
        mid = np.array(e) * 0.6 + np.array(w) * 0.4
        m.puff([mid + [0, -0.02, -0.02], mid + [s * -0.02, -0.17, -0.1], mid + [s * -0.1, -0.27, -0.22]], 0.13, 0.03, rgb(coral), mid + [0, 1, 0.6], 0.2, kind=MATTE, rows=14)

    m.pose = None
    h = Head(m, (0, 1.79, 0.06), skin)
    face(h, "#ffc04a", "#b5601f", "#ffe9a0", "#22264f", "#2596a8", svg("M236 328C244 340 249 346 249 354C249 363 243 369 236 369C229 369 223 363 223 354C223 346 228 340 236 328Z"), 308, 5, "smirk")

    # Fat fringe that swings to one side.
    for az, tip, el, flick, w in ((-58, -62, -22, -76, 0.17), (-32, -40, 2, -52, 0.2), (-4, -14, -2, -26, 0.21), (24, 28, 6, 44, 0.2), (52, 60, -20, 76, 0.17)):
        h.lock([(az * 1.2, 98, 1.12), (az * 0.95, 72, 1.21), (az * 0.95, 46, 1.25), (az, 22, 1.25), (tip, el, 1.17), (flick, el - 6, 1.24)], w, 0.085, hair, 0.04)
    for s in (1, -1):
        p = h.on(s * 66, -20, 1.2)
        h.lock([(s * 52, 58, 1.06), (s * 66, 16, 1.2), p, p + [s * 0.0, -0.26, 0.02], p + [s * 0.03, -0.42, 0.06], p + [s * 0.13, -0.47, 0.08]], 0.125, 0.075, hair, 0.18, rows=26)
        # Tails that curl up like breaking waves, each made of three fat locks.
        root = h.on(s * 118, -14, 1.14)
        m.blob(root + [s * 0.02, 0, 0], (0.12, 0.13, 0.12), rgb(coral), detail=18)
        for dx, dy, dz, w, curl in ((0.34, 0.0, -0.1, 0.2, 1), (0.2, -0.14, -0.26, 0.18, 1), (0.42, 0.14, -0.2, 0.14, 1.1)):
            m.puff([root, root + [s * (0.12 + dx * 0.5), 0.05 + dy * 0.4, dz * 0.4], root + [s * (0.16 + dx * 0.9), -0.26 + dy, dz], root + [s * (0.1 + dx * 0.8), -0.58 + dy, dz * 1.5],
                    root + [s * (0.24 + dx * 0.95) * curl, -0.76 + dy, dz * 1.7], root + [s * (0.42 + dx) * curl, -0.68 + dy, dz * 1.6], root + [s * (0.4 + dx) * curl, -0.56 + dy, dz * 1.5]],
                   w, w * 0.72, hair, root + [s * 0.1, -0.4, 0.4], 0.5, rows=34, full=0.35, tip=1.7)

    # The hood is a manta ray pulled over her head: rolled fins, spots, and a cape behind.
    warp = lambda p: np.c_[p[:, 0] * (1 - 0.1 * np.clip(-p[:, 1], 0, 1)), p[:, 1], p[:, 2]]
    gap = lambda a: math.radians(74 - 16 * math.cos(a) + 6 * math.sin(a) ** 2)
    size = np.array([0.735, 0.67, 0.67])
    middle = h.at + [0, 0.03, -0.07]
    rim = m.shell(middle, size, gap, lambda v: mix(rgb(navy), rgb(deep), (h.at[1] - v[:, 1]) * 1.4), 0.06, warp, MATTE)
    m.loft([*rim, rim[0]], [0.05], rgb("#8fb2f5"), ref=(0, 0, 1), rows=72, sides=12, caps=(0, 0))
    for s in (1, -1):
        base = middle + [s * 0.4, 0.46, 0.0]
        m.loft([base, base + [s * 0.17, 0.16, 0.0], base + [s * 0.36, 0.22, 0.03], base + [s * 0.5, 0.2, 0.08], base + [s * 0.56, 0.27, 0.1]],
               [(0.21, 0.11), (0.17, 0.09), (0.1, 0.065), (0.055, 0.045), (0.03, 0.03)], lambda t, *_: mix(rgb(navy), rgb(coral), (t - 0.55) * 5), lambda t: 0.16 * t, ref=(0, -0.4, 1), rows=26)
        for az, el, r in ((126, 38, 0.07), (150, 54, 0.045), (104, 20, 0.045), (152, 16, 0.08), (128, 2, 0.05), (164, -8, 0.05)):
            a, e = math.radians(s * az), math.radians(el)
            d = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
            m.blob(middle + d * size * 0.985, (r, r, r * 0.9), rgb("#b5fff2"), kind=FLAT, detail=14)

    def drape(x, y):
        return (x, 1.2 - y * 0.62 - 0.1 * x * x, -0.24 - 0.34 * y - 0.12 * math.cos(x * 1.8) + 0.12 * abs(x) + 0.03 * math.sin(x * 9) * y)

    m.pose = lambda v: v + [0, 0.17, 0]
    cape = svg("M0 0C22 0 34 10 50 26C66 42 88 52 104 58C78 66 52 74 34 88C22 98 10 104 0 106C-10 104 -22 98 -34 88C-52 74 -78 66 -104 58C-88 52 -66 42 -50 26C-34 10 -22 0 0 0Z")
    m.sheet(flip(cape, 0.0072, 0.0092, origin=(0, 0)), drape, 0.05, lambda p: mix(rgb(navy), rgb(deep), p[:, 1] * 0.9), lambda p: 0.3 * p[:, 1] ** 1.5)
    for x, y, r in ((0.18, 0.4, 0.06), (0.32, 0.5, 0.04), (0.12, 0.6, 0.04)):
        for s in (1, -1):
            m.sheet(Point(s * x, y).buffer(r), drape, 0.065, rgb("#b5fff2"), 0.3 * y**1.5, 0.03, FLAT)
    m.loft([(0, 0.72, -0.62), (0, 0.6, -0.9), (0, 0.66, -1.2), (0.05, 0.86, -1.42)], [0.06, 0.05, 0.04, 0.05], lambda t, *_: mix(rgb(deep), rgb(coral), (t > 0.82).astype(float)), lambda t: 0.2 + 0.5 * t, rows=26, sides=12)
    return m


def miri():
    m = Model("Miri")
    cream, dress, gold, amber = "#fff3e2", "#c0656c", "#ffd98f", "#e58a60"
    hair = shades("#f9dcb0", "#dfa077", "#fff6e2")
    skin = rgb("#fff0e7")
    fluffy = lambda t: mix(rgb("#f2d5bf"), rgb("#fffaf2"), t * 1.8)

    # Sitting down with her feet stuck out in front.
    for s in (1, -1):
        leg(m, (s * 0.11, 0.56, 0.06), (s * 0.14, 0.47, 0.5), lambda t, *_: mix(np.broadcast_to(rgb(cream), (len(t), 3)), rgb(amber), (t > 0.72).astype(float)), (s * 0.2, 0.1, 1))
        m.blob((s * 0.14, 0.6, 0.47), (0.055, 0.045, 0.05), rgb(cream), detail=12)
    m.pose = lambda v: v - [0, 0.08, 0]
    smock(m, lambda k, a, y: mix(np.broadcast_to(rgb(dress), (len(y), 3)), rgb(gold), ((y > 0.64) & (y < 0.675)).astype(float)), 0.52, 0.52, fold=0.06)
    beads(m, 0.52, 0.52, 0.07, rgb(cream), 24)
    m.pose = None

    # Sleeves far too long for her, folded in her lap.
    for s in (1, -1):
        stripe = lambda t, *_: mix(mix(np.broadcast_to(rgb(cream), (len(t), 3)), rgb(amber), ((t > 0.74) & (t < 0.82)).astype(float)), rgb("#e6c2ae"), (t > 0.985).astype(float))
        arm(m, (s * 0.17, 0.98, 0.0), (s * 0.37, 0.8, 0.18), (s * 0.12, 0.76, 0.42), stripe, None, 0.105, 0.155)

    for row, (count, r, y, size) in enumerate(((11, 0.27, 1.05, 0.15), (13, 0.35, 0.97, 0.16))):
        for i in range(count):
            a = (i + row * 0.5) / count * TAU
            d = np.array([math.sin(a), 0, math.cos(a) * 0.9])
            p = np.array([0, y, 0]) + d * r
            wob = 1 + 0.16 * math.sin(i * 2.4 + row)
            m.puff([p - d * 0.14 + [0, 0.05, 0], p + [0, 0.03, 0], p + d * 0.09 * wob + [0, -0.1 * wob, 0], p + d * 0.17 * wob + [0, -0.11 * wob, 0]], size * 0.72, 0.085, fluffy, (0, y - 0.35, 0), 0.05, kind=MATTE, rows=14)

    h = Head(m, (0, 1.5, 0.05), skin)
    crescent = ellipse(236, 352, 15, 19).difference(ellipse(243, 347, 13, 17))
    face(h, "#63cfc4", "#2c7484", "#d3fff5", "#5a3038", "#c98f68", svg("M0 0L1 0L0 1Z"), 322, -3, "cat")
    h.draw(crescent, rgb("#fff3b8"), 0.0168, True)

    # A cloud of wavy hair.
    m.shell(h.at + [0, 0.03, -0.05], (0.63, 0.57, 0.58), lambda a: math.radians(76 + 22 * max(0, -math.cos(a)) - 14 * max(0, math.cos(a))), lambda v: mix(rgb("#dfa077"), rgb("#f9dcb0"), (v[:, 1] - h.at[1] + 0.4) * 1.6), 0.05)
    for az, tip, el, flick, w in ((-60, -62, -20, -78, 0.18), (-36, -36, 1, -46, 0.19), (-12, -10, 3, -20, 0.2), (13, 12, 1, 22, 0.2), (37, 38, 4, 50, 0.19), (61, 64, -20, 80, 0.18)):
        h.lock([(az * 1.2, 100, 1.13), (az * 0.95, 74, 1.23), (az * 0.95, 48, 1.28), (az, 24, 1.28), (tip, el + 6, 1.2), (flick, el, 1.25)], w, 0.1, hair, 0.04)
    for s in (1, -1):
        p = h.on(s * 70, -18, 1.26)
        h.lock([(s * 56, 60, 1.08), (s * 70, 18, 1.24), p, p + [s * 0.03, -0.24, 0.03], p + [s * -0.02, -0.4, 0.08], p + [s * 0.1, -0.5, 0.12]], 0.15, 0.09, hair, 0.15, rows=26)
    for layer, (count, length, w, start) in enumerate(((7, 0.62, 0.23, 92), (6, 0.34, 0.24, 104))):
        for i in range(count):
            az = start + (360 - 2 * start) * i / (count - 1)
            s = math.sin(math.radians(az))
            p = h.on(az, -24, 1.3 + 0.1 * layer)
            wave = 0.07 * (1 if i % 2 else -1)
            out = np.array([s, 0, math.cos(math.radians(az))])
            h.lock([(az, 98, 1.13), (az, 72, 1.22 + 0.02 * layer), (az, 44, 1.27 + 0.05 * layer), (az, 8, 1.33 + 0.07 * layer), p, p + [wave, -length * 0.4, 0] + out * 0.03, p + [-wave, -length * 0.78, 0] + out * 0.02, p + [wave + s * 0.05, -length, 0] + out * 0.14], w, 0.13, hair, 0.35, rows=30)
    strand_loop(h, (14, 84, 1.26), hair, 0.75, -1)

    # Feather antennae.
    for s in (1, -1):
        root = h.on(s * 30, 64, 1.3)
        stem = np.array([root, root + [s * 0.16, 0.26, 0.05], root + [s * 0.42, 0.42, 0.03], root + [s * 0.72, 0.38, -0.06]])
        line, _ = curve(stem, 11)
        m.loft(stem, [0.036, 0.03, 0.02], rgb(cream), lambda t: 0.4 * t**1.5, rows=20, sides=10)
        for i in range(1, 11):
            k = i / 10
            d = line[i] - line[i - 1]
            d = d / np.linalg.norm(d)
            n = np.array([-d[1], d[0], 0]) * s
            size = 0.19 * math.sin((0.2 + 0.72 * k) * math.pi) + 0.03
            for side in (1, -1):
                a, before = line[i], m.count
                m.puff([a, a + n * side * size * 0.55 + d * size * 0.3, a + n * side * size + d * size * 0.75], 0.038, 0.028, rgb(amber if side < 0 else "#f2ad78"), a - [0, 0, 1], 0.0, rows=8, sides=8, kind=MATTE)
                m.s[-1] = np.full(m.count - before, 0.4 * k**1.5)

    # Short round moth wings with eye spots.
    upper = svg("M0 0C10 -34 44 -66 88 -66C108 -64 114 -46 106 -28C94 2 66 18 40 18C20 18 6 12 0 0Z")
    lower = svg("M0 0C24 0 52 8 62 28C70 48 58 62 42 60C20 56 4 32 0 0Z")
    for s in (1, -1):
        def spread(x, y, s=s):
            return (s * (0.12 + x * 0.98), 0.92 - y, -0.42 - 0.34 * x + 0.08 * math.sin(x * 3) - 0.05 * y)
        for base, inner, spot in ((upper, "M12 -4C20 -28 50 -52 84 -54C96 -52 98 -42 94 -30C84 -6 62 6 42 7C28 8 16 5 12 -4Z", (68, -26, 15)), (lower, "M10 7C26 8 44 14 51 28C55 42 48 50 40 48C26 44 14 28 10 7Z", (38, 30, 9))):
            k = 0.0088
            wave = lambda p: 0.5 * np.clip(p[:, 0], 0, 2) ** 1.4
            m.sheet(flip(base, k, k, origin=(0, 0)), spread, 0.06, rgb("#d47a55"), wave)
            m.sheet(flip(svg(inner), k, k, origin=(0, 0)), spread, 0.074, lambda p: mix(rgb("#ffcb8e"), rgb("#ffab7c"), p[:, 0]), wave)
            x, y, r = (v * k for v in spot)
            for scale, c, t in ((1, cream, 0.088), (0.62, "#63cfc4", 0.1), (0.32, "#5a3038", 0.112)):
                m.sheet(Point(x, y).buffer(r * scale), spread, t, rgb(c), wave, 0.04, FLAT)
    return m


def pinn():
    m = Model("Pinn")
    red, dark, coal, gold = "#f4536a", "#a62548", "#4b3d63", "#ffd45a"
    hair = shades(red, dark, "#ffa99a")
    skin = rgb("#ffe6d9")

    # Leaning into the wind, hands on the needle.
    def lean(v):
        a, c = 0.62, np.array([0, 0.6, -0.42])
        d = v - [0, 0.6, 0]
        return np.stack([d[:, 0], d[:, 1] * math.cos(a) - d[:, 2] * math.sin(a), d[:, 1] * math.sin(a) + d[:, 2] * math.cos(a)], 1) + c

    def thread(t, *_):
        c = np.broadcast_to(WHITE, (len(t), 3))
        c = mix(c, rgb(red), (((t > 0.28) & (t < 0.36)) | ((t > 0.46) & (t < 0.54))).astype(float))
        return mix(c, rgb(coal), (t > 0.72).astype(float))
    for s in (1, -1):
        leg(m, (s * 0.12, 0.64, -0.42), (s * 0.22, 0.4, -0.62), thread, (s * 0.35, 0, 1))
    m.pose = lean
    smock(m, lambda k, a, y: mix(np.broadcast_to(rgb(coal), (len(y), 3)), rgb(red), ((y > 0.66) & (y < 0.7)).astype(float)), 0.42, 0.55)
    beads(m, 0.42, 0.55, 0.058, rgb(red), 22)
    # Cross-stitch on her back.
    for y in (0.78, 0.93):
        for s in (1, -1):
            m.loft([(s * 0.08, y - 0.055, -0.27 - (0.93 - y) * 0.27), (-s * 0.08, y + 0.055, -0.245 - (0.93 - y) * 0.27)], [0.018], rgb(gold), rows=5, sides=8, kind=FLAT)
    # Hood lying on her shoulders.
    m.loft([(0.24, 1.1, 0.12), (0.27, 1.12, -0.12), (0.0, 1.12, -0.3), (-0.27, 1.12, -0.12), (-0.24, 1.1, 0.12)], [(0.07, 0.08), (0.1, 0.12), (0.13, 0.15), (0.1, 0.12), (0.07, 0.08)], rgb("#5d4d78"), ref=(0, 1, 0), rows=30)
    m.pose = None
    for s in (1, -1):
        band = lambda t, *_: mix(np.broadcast_to(rgb(coal), (len(t), 3)), rgb(red), (((t > 0.6) & (t < 0.67)) | (t > 0.86)).astype(float))
        arm(m, (s * 0.18, 0.96, -0.12), (s * 0.4, 0.76, 0.1), (s * 0.24, 0.6, 0.36), band, skin, 0.1, 0.14)

    h = Head(m, (0, 1.42, 0.14), skin)
    face(h, "#9be868", "#3a8a55", "#f0ffb0", "#3c1428", "#a62548", svg("M236 322L242 342L262 350L242 358L236 380L230 358L210 350L230 342Z"), 306, 10, "grin")
    h.draw("M352 398L382 388L386 400L356 411Z", rgb(gold), 0.009)
    h.draw("M363 398L374 394L377 402L366 405Z", rgb("#fff0b0"), 0.011)

    m.shell(h.at + [0, 0.03, -0.05], (0.63, 0.57, 0.58), lambda a: math.radians(76 + 22 * max(0, -math.cos(a)) - 14 * max(0, math.cos(a))), lambda v: mix(rgb(dark), rgb(red), (v[:, 1] - h.at[1] + 0.4) * 1.6), 0.05)
    white = lambda t: mix(np.broadcast_to(rgb("#fff4ee"), (len(t), 3)), rgb("#ffd9cf"), t)
    for az, tip, el, flick, w, c in ((-62, -66, -26, -84, 0.17, hair), (-40, -46, -2, -60, 0.19, hair), (-16, -24, -4, -36, 0.2, hair), (9, 4, 0, 14, 0.13, white), (30, 32, 2, 46, 0.19, hair), (58, 64, -24, 82, 0.17, hair)):
        h.lock([(az * 1.2, 100, 1.13), (az * 0.95, 74, 1.23), (az * 0.95, 48, 1.28), (az, 24, 1.28), (tip, el, 1.2), (flick, el + 2, 1.32)], w, 0.095, c, 0.04, tip=1.25)
    for s in (1, -1):
        p = h.on(s * 72, -18, 1.24)
        h.lock([(s * 58, 58, 1.08), (s * 72, 16, 1.24), p, p + [s * 0.05, -0.2, 0.03], p + [s * 0.2, -0.28, 0.05]], 0.15, 0.09, hair, 0.14, tip=1.25)
    # Choppy layers that flick out like a startled cat.
    for layer, (count, start, drop, kick) in enumerate(((7, 94, -44, 1.95), (6, 104, -16, 1.95), (5, 118, 12, 1.85))):
        for i in range(count):
            az = start + (360 - 2 * start) * i / (count - 1)
            d = 9 if i % 2 else -9
            h.lock([(az, 98, 1.13), (az, 72, 1.22 + 0.02 * layer), (az, 52, 1.26 + 0.05 * layer), (az, drop + 30, 1.3 + 0.06 * layer), (az + d * 0.5, drop, 1.42 + 0.05 * layer), (az + d, drop + 2, kick)], 0.21, 0.125, hair, 0.18, tip=1.25)
    strand_loop(h, (-10, 84, 1.26), hair, 0.95, 1)
    h.lock([(-10, 84, 1.2), (-30, 86, 1.55), (-70, 74, 1.8)], 0.06, 0.05, hair, 0.25)

    # Side ponytail, pinned with a needle through a pincushion.
    knot = h.at + [0.36, 0.44, -0.34]
    for x, y, z, w in ((0.62, 0.34, -0.42, 0.18), (0.78, 0.02, -0.5, 0.2), (0.66, -0.34, -0.5, 0.19), (0.42, 0.1, -0.78, 0.19), (0.36, -0.3, -0.72, 0.18)):
        end = np.array([x, y, z])
        m.puff([knot, knot + end * [0.4, 0.3, 0.4] + [0, 0.16, 0], knot + end * 0.8 + [0, 0.06, 0], knot + end * 1.02 + [0, 0.02, 0], knot + end * 1.12 + [0.05, 0.12, -0.02]], w, w * 0.7, hair, knot + [0, -0.6, 0.3], 0.5, rows=26, tip=1.4)
    plaid = lambda p: mix(rgb(gold), rgb("#ffab52"), (np.abs(np.sin(np.arctan2(p[:, 0], p[:, 2]) * 4)) < 0.25).astype(float))
    m.blob(knot + [0, 0.03, 0.02], (0.2, 0.17, 0.2), plaid, (0.5, 0, -0.5), detail=28)
    a, b = knot + np.array([0.42, 0.42, 0.18]), knot + np.array([-0.5, -0.42, -0.1])
    d = (a - b) / np.linalg.norm(a - b)
    m.loft([a, (a + b) / 2, b], [0.05, 0.042, 0.006], rgb("#eef4ff"), rows=20, sides=12)
    eye = a + d * 0.07
    m.loft([eye + 0.08 * (math.cos(t) * d + 0.62 * math.sin(t) * np.array([-0.65, 0.76, 0])) for t in np.linspace(0, TAU, 13)], [0.026], rgb("#eef4ff"), ref=(0.1, 0.1, 1), rows=26, sides=8, caps=(0, 0))
    m.loft([eye, eye + [0.16, -0.2, -0.3], eye + [0.02, -0.02, -0.7], eye + [0.2, -0.3, -1.05]], [0.022], rgb(gold), lambda t: 0.9 * t**1.3, ref=(0.1, 1, 0.1), rows=34, sides=8, kind=FLAT)
    return m


RIDERS = [marea, miri, pinn]
