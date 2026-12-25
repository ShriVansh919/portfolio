"""Modelling kit for the room.

One unit is half a metre. x is right, y goes into the room, z is up.
Furniture is modelled facing -y, then turned into place.
Every part knows its colour, its fine surface pattern, and which way its grain runs.
"""
import math
import random

import bpy  # First, since it brings bmesh and mathutils with it.
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector

RND = random.Random(11)
TAU = math.tau

# The fine patterns the site draws on surfaces, by number.
PLAIN, WOOD, CLOTH, PLASTER, CANE, FELT, LEATHER, BRUSHED, PRINT, KNIT = range(10)

# name: colour, pattern, roughness, metalness
MATS = {
    'green': ('#4a765d', PLASTER, .95, 0), 'green_d': ('#3f6851', PLASTER, .85, 0), 'cream': ('#f3e4cb', PLAIN, .6, 0),
    'walnut': ('#8f5b3c', WOOD, .55, 0), 'walnut_d': ('#6b432c', WOOD, .6, 0), 'oak': ('#cda170', WOOD, .6, 0), 'willow': ('#e8cb9c', WOOD, .55, 0),
    'brass': ('#e6b062', BRUSHED, .27, 1), 'steel': ('#cfc4b8', BRUSHED, .32, 1), 'ink': ('#26151c', PLAIN, .45, 0), 'charcoal': ('#38272c', PLAIN, .6, 0),
    'coral': ('#d9774c', CLOTH, .92, 0), 'coral_p': ('#dc7f55', PLAIN, .45, 0), 'mustard': ('#d9a24c', CLOTH, .92, 0), 'wine': ('#5b1730', CLOTH, .9, 0), 'wine_p': ('#5b1730', PLAIN, .5, 0),
    'linen': ('#f1e2c8', CLOTH, .95, 0), 'print': ('#f6ead4', PRINT, .95, 0), 'knit': ('#d6a255', KNIT, .95, 0), 'white': ('#fdf6e8', PLAIN, .5, 0), 'paper': ('#fff8ea', PLAIN, .85, 0), 'red': ('#d3372b', PLAIN, .33, 0), 'cane': ('#e6c188', CANE, .7, 0),
    'leaf': ('#3d8549', PLAIN, .5, 0), 'leaf_l': ('#62a654', PLAIN, .5, 0), 'leaf_d': ('#2c6a3e', PLAIN, .5, 0), 'soil': ('#3b1f12', FELT, 1, 0), 'clay': ('#d0693f', PLASTER, .85, 0),
    'felt': ('#7b2338', FELT, 1, 0), 'leather': ('#8c4a2b', LEATHER, .55, 0), 'rubber': ('#2a1d22', PLAIN, .8, 0), 'yellow': ('#ffc531', PLAIN, .35, 0), 'pink': ('#eb9a90', PLAIN, .6, 0), 'map': ('#ffffff', PLAIN, .8, 0),
}


def shade(c, k):
    """The same colour, darker."""
    return '#' + ''.join('%02x' % round(int(c[i:i + 2], 16) * k) for i in (1, 3, 5))


def lin(c):
    """Hex to linear colour."""
    if not isinstance(c, str):
        return tuple(c)
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)


def mix(a, b, t):
    a, b = lin(a), lin(b)
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def step(x, a, b):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def place(p=(0, 0, 0), r=(0, 0, 0)):
    return Matrix.Translation(p) @ Euler([math.radians(a) for a in r]).to_matrix().to_4x4()


# ---------- Outlines ----------
def circle(r, n=40, sx=1, sy=1):
    return [(r * sx * math.cos(i / n * TAU), r * sy * math.sin(i / n * TAU)) for i in range(n)]


def rrect(w, d, r, n=6):
    r = min(r, w / 2 - 1e-4, d / 2 - 1e-4)
    out = []
    for cx, cy, a in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a + 90 * i / n)), cy + r * math.sin(math.radians(a + 90 * i / n))) for i in range(n + 1)]
    return out


def clip(poly, x0, y0, x1, y1):
    """Cuts a flat shape to a rectangle."""
    for axis, lim, keep in ((0, x0, 1), (0, x1, -1), (1, y0, 1), (1, y1, -1)):
        out = []
        for i, a in enumerate(poly):
            b = poly[(i + 1) % len(poly)]
            da, db = (a[axis] - lim) * keep, (b[axis] - lim) * keep
            if da >= 0:
                out.append(a)
            if da * db < 0:
                t = da / (da - db)
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        poly = out
        if len(poly) < 3:
            return []
    return poly


def inset(poly, d):
    n, out = len(poly), []
    for i in range(n):
        p, a, b = Vector(poly[i]), Vector(poly[i - 1]), Vector(poly[(i + 1) % n])
        e1, e2 = (p - a).normalized(), (b - p).normalized()
        n1, n2 = Vector((-e1.y, e1.x)), Vector((-e2.y, e2.x))
        k = 1 + n1.dot(n2)
        out.append(tuple(p + (n1 + n2) * (d / max(k, .3))))
    return out


def curve(prof, sub=6):
    """Rounds off a (radius, height) profile."""
    return [(max(0, p.x), p.y) for p in spline([(r, z, 0) for r, z in prof], sub)]


def spline(pts, sub=8, closed=False):
    P = [Vector(p) for p in pts]
    n, out = len(P), []
    for i in range(n if closed else n - 1):
        a, b, c, d = (P[(i + j) % n] for j in (-1, 0, 1, 2)) if closed else (P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, n - 1)])
        for s in range(sub):
            t = s / sub
            out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(P[-1])
    return out


NODES = {}
# How far each corner of the room stands from where it was first drawn, left to right.
MOVE = {
    .45: 'whiteboard map_whiteboard marker_0 marker_1 marker_2 marker_3 eraser neon_ship neon_mount sideboard printer map_sheet postbox plane',
    1.0: 'desk chair monitor map_screen keyboard keys mouse duck phone map_phone lamp lamp_head glow_lamp chai aeroboard',
    .4: 'rug map_rug cat_sleep',
    .95: 'table notebook map_notebook pencil_a pencil_b samosas',
    1.55: 'daybed quilt throw stool glow_shade slippers',
}
SHIFT = {name: dx for dx, names in MOVE.items() for name in names.split()}


class Kit:
    def __init__(self, name):
        self.name = name
        self.v, self.f, self.col, self.mat, self.uv, self.tag = [], [], [], [], [], []

    # ---------- Joining parts ----------
    def add(self, bm, M=None, mat='walnut', col=None, vary=0., scale=1., uv=None, sway=0., warp=None, dye=None, tag=255, crisp=False):
        base_hex, layer, rough, metal = MATS[mat]
        base = lin(col if col is not None and not callable(col) else base_hex)
        k = 1 + RND.uniform(-vary, vary)
        base = tuple(c * k for c in base)
        M = M or Matrix()
        if warp:
            for v in bm.verts:
                v.co = warp(v.co.copy())
        if all(len(e.link_faces) == 2 for e in bm.edges):
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)  # Closed shapes always face outwards.
            if bm.calc_volume(signed=True) < 0:  # Flat ones, like pillows, can still come out inside out.
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.normal_update()
        co = [v.co.copy() for v in bm.verts]
        for i, v in enumerate(bm.verts):
            v.index = i
        lo = [min(c[a] for c in co) for a in range(3)]
        hi = [max(c[a] for c in co) for a in range(3)]
        size = [h - l for h, l in zip(hi, lo)]
        grain = size.index(max(size))
        off = (RND.uniform(0, 9), RND.uniform(0, 9))
        start = len(self.v)
        self.v += [tuple(M @ c) for c in co]
        flip = M.determinant() < 0
        ul = bm.loops.layers.uv.get('u')
        for f in bm.faces:
            loops = list(f.loops)[::-1] if flip else list(f.loops)
            n = [abs(a) for a in f.normal]
            d = n.index(max(n))
            axes = [a for a in range(3) if a != d]
            if axes[1] == grain or (grain == d and size[axes[1]] > size[axes[0]]):
                axes.reverse()
            self.f.append([l.vert.index + start for l in loops])
            self.mat.append((layer, rough, metal, sway))
            mid = [sum(l[ul].uv[a] for l in loops) / len(loops) for a in (0, 1)] if dye and crisp else None
            for l in loops:
                c = co[l.vert.index]
                self.uv.append(tuple(l[ul].uv) if ul else (uv(c) if uv else (c[axes[0]] * scale + off[0], c[axes[1]] * scale + off[1])))
                self.tag.append(tag / 255)
                self.col.append(tuple(x * k for x in lin(dye(*(mid or l[ul].uv)))) if dye else tuple(x * k for x in lin(col(c))) if callable(col) else base)
        bm.free()
        return self

    # ---------- Shapes ----------
    def box(self, s, p=(0, 0, 0), mat='walnut', r=(0, 0, 0), b=.02, seg=2, **kw):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
        b = min(b, min(s) * .48)
        if b > .001:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
        return self.add(bm, place(p, r), mat, **kw)

    def slab(self, outline, h, p=(0, 0, 0), mat='walnut', r=(0, 0, 0), b=.01, seg=2, bottom=True, **kw):
        """A flat outline, given thickness upwards."""
        bm = bmesh.new()
        lo, hi = [bm.verts.new((x, y, 0)) for x, y in outline], [bm.verts.new((x, y, h)) for x, y in outline]
        n = len(outline)
        bm.faces.new(hi)
        if bottom:
            bm.faces.new(lo[::-1])
        for i in range(n):
            bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        if b > .001:
            es = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6 and (bottom or e.verts[0].co.z > h / 2)]
            bmesh.ops.bevel(bm, geom=es, offset=min(b, h * .48), segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
        return self.add(bm, place(p, r), mat, **kw)

    def lathe(self, prof, p=(0, 0, 0), mat='brass', r=(0, 0, 0), seg=40, M=None, **kw):
        """Spins a profile of (radius, height) pairs."""
        bm = bmesh.new()
        rings = [[bm.verts.new((0, 0, z))] if abs(q) < 1e-6 else [bm.verts.new((q * math.cos(i / seg * TAU), q * math.sin(i / seg * TAU), z)) for i in range(seg)] for q, z in prof]
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
                q = [v for n, v in enumerate(q) if v not in q[:n]]
                if len(q) > 2:
                    bm.faces.new(q)
        return self.add(bm, M or place(p, r), mat, **kw)

    def cyl(self, rad, h, p=(0, 0, 0), mat='brass', r=(0, 0, 0), top=None, b=.012, seg=36, M=None, **kw):
        t = rad if top is None else top
        b = min(b, h * .45, rad * .45, max(t, .001) * .45)
        s = b * .3
        prof = [(0, 0), (rad - b, 0), (rad - s, s), (rad, b), (t, h - b), (t - s, h - s), (t - b, h), (0, h)]
        return self.lathe(prof, p, mat, r, seg, M, **kw)

    def rod(self, start, end, r1, mat='brass', r2=None, seg=16, **kw):
        start, end = Vector(start), Vector(end)
        M = Matrix.Translation(start) @ (end - start).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        return self.cyl(r1, (end - start).length, mat=mat, top=r2, M=M, seg=seg, **kw)

    def ball(self, rad, p=(0, 0, 0), mat='brass', s=(1, 1, 1), r=(0, 0, 0), seg=28, **kw):
        n = max(6, seg // 2)
        prof = [(rad * math.sin(i / n * math.pi), -rad * math.cos(i / n * math.pi)) for i in range(n + 1)]
        return self.lathe(prof, mat=mat, seg=seg, M=place(p, r) @ Matrix.Diagonal((*s, 1)), **kw)

    def cushion(self, s, p=(0, 0, 0), mat='coral', r=(0, 0, 0), e=.35, ez=None, seg=48, bulge=0., **kw):
        """A soft block. A smaller e is more square."""
        bm, n = bmesh.new(), seg // 2
        ez = ez or e
        pw = lambda x, q: math.copysign(abs(x) ** q, x)
        rings = []
        for i in range(n + 1):
            u = -math.pi / 2 + math.pi * i / n
            cu, su = pw(math.cos(u), ez), pw(math.sin(u), ez)
            if i in (0, n):
                rings.append([bm.verts.new((0, 0, su * s[2] / 2 * (1 + bulge)))])
                continue
            ring = []
            for j in range(seg):
                v = TAU * (j + .5) / seg
                x, y = cu * pw(math.cos(v), e), cu * pw(math.sin(v), e)
                ring.append(bm.verts.new((x * s[0] / 2, y * s[1] / 2, su * s[2] / 2 * (1 + bulge * (1 - x * x) * (1 - y * y)))))
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
                q = [v for m, v in enumerate(q) if v not in q[:m]]
                if len(q) > 2:
                    bm.faces.new(q)
        return self.add(bm, place(p, r), mat, **kw)

    def pillow(self, w, h, t, p=(0, 0, 0), mat='coral', r=(0, 0, 0), n=20, **kw):
        bm = bmesh.new()
        def pt(i, j, side):
            x, y = i / n * 2 - 1, j / n * 2 - 1
            z = t / 2 * max(0, (1 - x * x) * (1 - y * y)) ** .42 * (1 + .05 * math.sin(x * 5 + y * 3))
            return (x * w / 2 * (1 - .07 * (1 - y * y)), y * h / 2 * (1 - .07 * (1 - x * x)), z * side)
        top = [[bm.verts.new(pt(i, j, 1)) for j in range(n + 1)] for i in range(n + 1)]
        bot = [[top[i][j] if i in (0, n) or j in (0, n) else bm.verts.new(pt(i, j, -1)) for j in range(n + 1)] for i in range(n + 1)]
        for i in range(n):
            for j in range(n):
                bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
                bm.faces.new((bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]))
        return self.add(bm, place(p, r), mat, **kw)

    def plump(self, w, h, t, p=(0, 0, 0), mat='linen', r=(0, 0, 0), n=16, dent=.2, sag=.22, **kw):
        """A well-filled pillow, a little heavier at its lower edge (its -y side)."""
        bm = bmesh.new()
        def pt(i, j, side):
            x, y = math.sin((i / n - .5) * math.pi), math.sin((j / n - .5) * math.pi)
            z = t / 2 * (max(0, 1 - x ** 4) * max(0, 1 - y ** 4)) ** .5 * (1 - sag * y)
            z *= 1 - dent * math.exp(-3.2 * (x * x + (y - .15) ** 2)) * (side > 0)
            z += .012 * math.sin(x * 4 + y * 7) * (1 - x * x) * (1 - y * y) + .01 * math.sin((x + y) * 11) * abs(x * y) * (1 - x ** 4) * (1 - y ** 4)
            pinch = 1 - .1 * (1 - abs(y) ** 2.2), 1 - .1 * (1 - abs(x) ** 2.2)
            return (x * w / 2 * pinch[0] * (1 - .05 * abs(y) ** 6), y * h / 2 * pinch[1] * (1 - .05 * abs(x) ** 6), z * side)
        top = [[bm.verts.new(pt(i, j, 1)) for j in range(n + 1)] for i in range(n + 1)]
        bot = [[top[i][j] if i in (0, n) or j in (0, n) else bm.verts.new(pt(i, j, -1)) for j in range(n + 1)] for i in range(n + 1)]
        for i in range(n):
            for j in range(n):
                bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
                bm.faces.new((bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]))
        return self.add(bm, place(p, r), mat, **kw)

    def tube(self, pts, rad, mat='brass', seg=10, sub=8, closed=False, M=None, **kw):
        """Sweeps a circle along a smooth line. rad may be a function of 0 to 1."""
        P = spline(pts, sub, closed) if sub > 1 else [Vector(p) for p in pts]
        n = len(P)
        T = [((P[(i + 1) % n] - P[i - 1]) if closed else (P[min(i + 1, n - 1)] - P[max(i - 1, 0)])).normalized() for i in range(n)]
        up = Vector((0, 0, 1)) if abs(T[0].z) < .9 else Vector((1, 0, 0))
        N = (up - T[0] * up.dot(T[0])).normalized()
        frames = [N]
        for i in range(1, n):
            N = N - T[i] * N.dot(T[i])
            N.normalize()
            frames.append(N)
        twist = 0
        if closed:
            back = frames[-1] - T[0] * frames[-1].dot(T[0])
            back.normalize()
            twist = math.atan2(back.cross(frames[0]).dot(T[0]), back.dot(frames[0]))
        bm, rings = bmesh.new(), []
        for i in range(n):
            q = rad(i / max(1, n - 1)) if callable(rad) else rad
            B, a0 = T[i].cross(frames[i]), twist * i / n
            rings.append([bm.verts.new(P[i] + (frames[i] * math.cos(a0 + j / seg * TAU) + B * math.sin(a0 + j / seg * TAU)) * q) for j in range(seg)])
        ul = bm.loops.layers.uv.new('u')
        run = 0
        for i in range(n if closed else n - 1):
            a, b = rings[i], rings[(i + 1) % n]
            ln = (P[(i + 1) % n] - P[i]).length
            for j in range(seg):
                f = bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
                for l, uv in zip(f.loops, ((run, j / seg * .3), (run, (j + 1) / seg * .3), (run + ln, (j + 1) / seg * .3), (run + ln, j / seg * .3))):
                    l[ul].uv = uv
            run += ln
        if not closed:
            bm.faces.new(rings[0][::-1])
            bm.faces.new(rings[-1])
        return self.add(bm, M, mat, **kw)

    def ring(self, R, rad, p=(0, 0, 0), mat='brass', r=(0, 0, 0), seg=40, sides=10, arc=TAU, **kw):
        full = arc >= TAU - 1e-3
        pts = [(R * math.cos(arc * i / seg), R * math.sin(arc * i / seg), 0) for i in range(seg if full else seg + 1)]
        return self.tube(pts, rad, mat, sides, 1, full, place(p, r), **kw)

    def frame(self, w, h, t, d, p=(0, 0, 0), mat='walnut', r=(0, 0, 0), b=.012, **kw):
        """A mitred picture frame, standing up and facing -y."""
        for a, ln, off in ((0, w, h), (180, w, h), (90, h, w), (270, h, w)):
            shape = [(-ln / 2, 0), (ln / 2, 0), (ln / 2 - t, t), (-ln / 2 + t, t)]
            M = place(p, r) @ place(r=(90, 0, 0)) @ place(r=(0, 0, a)) @ Matrix.Translation((0, -off / 2, -d / 2))
            bm = bmesh.new()
            lo, hi = [bm.verts.new((x, y, 0)) for x, y in shape], [bm.verts.new((x, y, d)) for x, y in shape]
            bm.faces.new(hi), bm.faces.new(lo[::-1])
            for i in range(4):
                bm.faces.new((lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]))
            if b:
                es = [e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-6 and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
                bmesh.ops.bevel(bm, geom=es, offset=b, segments=2, profile=.5, affect='EDGES', clamp_overlap=True)
            self.add(bm, M, mat, **kw)
        return self

    def quad(self, w, h, p=(0, 0, 0), r=(0, 0, 0), mat='map', bend=0., n=1, **kw):
        """A picture surface facing -y. Its texture runs 0 to 1. bend bulges it towards the viewer."""
        bm = bmesh.new()
        ul = bm.loops.layers.uv.new('u')
        V = [[bm.verts.new(((i / n - .5) * w, -bend * (1 - (i / n * 2 - 1) ** 2) * (1 - (j / n * 2 - 1) ** 2), (j / n - .5) * h)) for j in range(n + 1)] for i in range(n + 1)]
        for i in range(n):
            for j in range(n):
                f = bm.faces.new((V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]))
                for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    l[ul].uv = (a / n, b / n)
        return self.add(bm, place(p, r), mat, **kw)

    def sheet(self, fn, nu, nv, mat='linen', M=None, thick=0., flip=False, **kw):
        """Any surface: fn(u, v) gives a point, with u and v from 0 to 1."""
        bm = bmesh.new()
        ul = bm.loops.layers.uv.new('u')
        V = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
        ln_u = sum((V[i + 1][0].co - V[i][0].co).length for i in range(nu))
        ln_v = sum((V[0][j + 1].co - V[0][j].co).length for j in range(nv))
        for i in range(nu):
            for j in range(nv):
                f = bm.faces.new((V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]))
                for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    l[ul].uv = (a / nu * ln_u, b / nv * ln_v)
        if thick:
            bm.normal_update()
            back = {v: bm.verts.new(v.co - v.normal * thick) for v in list(bm.verts)}
            faces = list(bm.faces)
            rim = [e for e in bm.edges if len(e.link_faces) == 1]
            for f in faces:
                g = bm.faces.new([back[v] for v in f.verts][::-1])
                for l, s in zip(g.loops, list(f.loops)[::-1]):
                    l[ul].uv = s[ul].uv
            for e in rim:
                l = e.link_loops[0]
                a, b = l.vert, l.link_loop_next.vert
                g = bm.faces.new((b, a, back[a], back[b]))
                for m in g.loops:
                    m[ul].uv = l[ul].uv
        if flip:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        return self.add(bm, M, mat, **kw)

    def mesh(self, me, M=None, mat='linen', **kw):
        bm = bmesh.new()
        bm.from_mesh(me)
        return self.add(bm, M, mat, **kw)

    # ---------- Finishing ----------
    def done(self, at=(0, 0, 0), turn=0, pivot=None, sharp=42, bake=True, tilt=(0, 0), **props):
        M = Matrix.Translation((SHIFT.get(self.name, 0), 0, 0)) @ place(at, (*tilt, turn))
        o = M @ Vector(pivot or (0, 0, 0))
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([M @ Vector(p) - o for p in self.v], [], self.f)
        for u in ('detail', 'light', 'mat'):
            me.uv_layers.new(name=u, do_init=False)
        uv = np.array(self.uv, 'f')
        # Kept inside 0 to 1 so it packs small. The site multiplies it back.
        if not self.name.startswith('map_'):
            uv = np.mod(uv, 1024) / 64 + .02 if uv.max() > 60 else (uv + 16) / 64
        me.uv_layers['detail'].data.foreach_set('uv', uv.ravel())
        counts = [len(f) for f in self.f]
        m = np.repeat(np.array(self.mat, 'f'), counts, axis=0)
        me.uv_layers['mat'].data.foreach_set('uv', np.stack([(m[:, 0] + .03 + m[:, 1] * .94) / 16, np.where(m[:, 3] > 0, .5 + .48 * m[:, 3], m[:, 2] * .25)], 1).ravel())
        c = np.array(self.col, 'f').clip(0, 1) ** .5  # Kept as a square root, for clean dark tones.
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        ca.data.foreach_set('color', np.concatenate([c, np.array(self.tag, 'f')[:, None]], 1).ravel())
        me.color_attributes.active_color = ca
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(sharp))
        ob = bpy.data.objects.new(self.name, me)
        ob.location = o
        bpy.context.scene.collection.objects.link(ob)
        w = ob.modifiers.new('w', 'WEIGHTED_NORMAL')
        w.keep_sharp = True
        ob['bake'] = bake
        # Where it stands and which way it faces, in the site's axes.
        q = (C := Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))) @ M.to_3x3().normalized() @ C.transposed()
        q = q.to_quaternion()
        NODES[self.name] = [round(v, 4) for v in (o.x, o.z, -o.y, q.x, q.y, q.z, q.w)]
        for k, v in props.items():
            ob[k] = v
        return ob


def fuse(k, voxel=.02, smooth=8, faces=3000):
    """Melts the overlapping shapes in a kit into one soft shape."""
    me = bpy.data.meshes.new('fuse')
    me.from_pydata(k.v, [], k.f)
    ob = bpy.data.objects.new('fuse', me)
    bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new('r', 'REMESH')
    m.mode, m.voxel_size = 'VOXEL', voxel
    m = ob.modifiers.new('s', 'SMOOTH')
    m.factor, m.iterations = .5, smooth
    dg = bpy.context.evaluated_depsgraph_get()
    have = len(ob.evaluated_get(dg).data.polygons) * 2
    if have > faces:
        m = ob.modifiers.new('d', 'DECIMATE')
        m.ratio = faces / have
        dg = bpy.context.evaluated_depsgraph_get()
    out = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    return out
