"""Furniture and soft things."""
import hashlib
import os

from kit import *
from mathutils.bvhtree import BVHTree
from shell import ANCHORS, X0, X1, Y0, Y1, NOOK, neon


def cloth(name, w, h, n, start, solids, frames=50, stiff=8, pins=None, mass=.35):
    """Drops a sheet of cloth and returns the settled mesh. Texture coordinates run along the sheet."""
    key = hashlib.md5(repr((w, h, n, [tuple(start(i / 5, j / 5)) for i in range(6) for j in range(6)], solids, frames, stiff, mass, 'plain')).encode()).hexdigest()[:10]
    keep = os.path.expanduser(f'~/.cache/portfolio-room-tools/work/{name}-{key}.npz')
    if os.path.exists(keep):
        d, out = np.load(keep), bpy.data.meshes.new(name)
        out.from_pydata(d['v'], [], d['f'])
        out.uv_layers.new(name='u').data.foreach_set('uv', d['uv'].ravel())
        return out
    sc = bpy.context.scene
    m = round(n * h / w)
    bm = bmesh.new()
    ul = bm.loops.layers.uv.new('u')
    V = [[bm.verts.new(start(i / n, j / m)) for j in range(m + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(m):
            f = bm.faces.new((V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]))
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                l[ul].uv = (a / n * w, b / m * h)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    if pins:
        g = ob.vertex_groups.new(name='pin')
        g.add([i * (m + 1) + j for i in range(n + 1) for j in range(m + 1) if pins(i / n, j / m)], 1, 'REPLACE')
    tmp = []
    for s, p, r in solids:
        k = Kit('solid')
        k.box(s, p, r=r, b=min(s) * .3, seg=4)
        so = k.done()
        so.modifiers.clear()
        so.modifiers.new('c', 'COLLISION')
        so.collision.thickness_outer = .015
        so.collision.cloth_friction = 12
        tmp.append(so)
    c = ob.modifiers.new('cloth', 'CLOTH')
    st, co = c.settings, c.collision_settings
    st.quality, st.mass, st.air_damping = 8, mass, 2
    st.tension_stiffness = st.compression_stiffness = st.shear_stiffness = 18
    st.bending_stiffness = stiff
    if pins:
        st.vertex_group_mass = 'pin'
    co.collision_quality, co.distance_min, co.use_self_collision, co.self_distance_min = 4, .015, True, .015
    c.point_cache.frame_start, c.point_cache.frame_end = 1, frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    out = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    sc.frame_set(1)
    for o in (ob, *tmp):
        bpy.data.objects.remove(o)
    uv = np.zeros(len(out.loops) * 2, 'f')
    out.uv_layers[0].data.foreach_get('uv', uv)
    os.makedirs(os.path.dirname(keep), exist_ok=True)
    np.savez(keep, v=[v.co[:] for v in out.vertices], f=[p.vertices[:] for p in out.polygons], uv=uv)
    return out


def thicken(me, t):
    """Gives a settled cloth a back side."""
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.z * f.calc_area() for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.normal_update()
    ul = bm.loops.layers.uv.active
    back = {v: bm.verts.new(v.co - v.normal * t) for v in list(bm.verts)}
    faces, rim = list(bm.faces), [e for e in bm.edges if len(e.link_faces) == 1]
    for f in faces:
        g = bm.faces.new([back[v] for v in f.verts][::-1])
        for l, s in zip(g.loops, list(f.loops)[::-1]):
            l[ul].uv = s[ul].uv
    for e in rim:
        l = e.link_loops[0]
        a, b = l.vert, l.link_loop_next.vert
        g = bm.faces.new((b, a, back[a], back[b]))
        for q in g.loops:
            q[ul].uv = l[ul].uv
    out = bpy.data.meshes.new('t')
    bm.to_mesh(out)
    out.uv_layers[0].name = 'u'
    return out


def desk():
    k, W, D, Z = Kit('desk'), 3.8, 1.55, 1.5
    k.slab(rrect(W, D, .12), .09, (0, 0, Z - .09), 'walnut', b=.03, seg=3)
    k.box((W - .5, .05, .13), (-.05, -D / 2 + .2, Z - .15), 'walnut_d')
    k.box((W - .3, .05, .5), (0, D / 2 - .14, Z - .34), 'walnut_d')
    x = W / 2 - .64
    k.box((1.06, D - .22, 1.14), (x, .03, .84), 'walnut', b=.025, r=(0, 0, 0))
    for z, h in ((1.24, .27), (.92, .31), (.515, .44)):
        k.box((.96, .05, h), (x, -D / 2 + .12, z), 'walnut', b=.018, vary=.06, col='#a35c35')
        k.lathe([(0, 0), (.1, 0), (.1, .02), (.085, .05), (.04, .07), (0, .075)], (x, -D / 2 + .1, z + h * .18), 'brass', (90, 0, 0), 14)
    for sx in (-.42, .42):
        for sy in (-.52, .56):
            k.rod((x + sx, sy, 0), (x + sx, sy, .29), .026, 'brass', .036)
    for sy, ty in ((-.6, -.52), (.6, .52)):
        k.rod((-W / 2 + .2, sy, 0), (-W / 2 + .34, ty, Z - .08), .03, 'brass', .045)
    k.tube([(-W / 2 + .29, -.55, .55), (-W / 2 + .29, 0, .55), (-W / 2 + .29, .55, .55)], .018, 'brass', 8, 2)
    # Low shelf that carries the monitor, with notebooks under it
    k.slab(rrect(1.75, .56, .07), .05, (-.25, .4, Z + .13), 'oak', b=.018)
    for s in (-1, 1):
        k.box((.05, .5, .14), (-.25 + s * .76, .4, Z + .066), 'oak', b=.01)
    for i, (c, w) in enumerate((('#c9502b', .62), ('#f4e1c3', .58), ('#2b6852', .6))):
        k.box((w, .42, .03), (-.75 + i * .02, .36, Z + .02 + i * .031), 'wine_p', (0, 0, -4 + i * 5), b=.008, col=c)
    # Desk mat
    k.slab(rrect(2.35, .8, .06), .016, (-.13, -.36, Z), 'leather', b=.006, col='#4a1a28')
    k.done(at=(1.4, 2.77, 0))


def chair():
    k = Kit('chair')
    for i in range(5):
        a = math.radians(72 * i + 18)
        c, s = math.cos(a), math.sin(a)
        k.tube([(c * .05, s * .05, .19), (c * .3, s * .3, .17), (c * .56, s * .56, .12)], lambda t: .046 - .016 * t, 'brass', 8, 3)
        k.cyl(.055, .05, (c * .56 - s * .025, s * .56 + c * .025, .058), 'ink', (90, 0, math.degrees(a)), seg=10, b=.012)
    k.cyl(.075, .3, (0, 0, .15), 'ink', seg=14)
    k.cyl(.042, .4, (0, 0, .4), 'steel', seg=12)
    k.cyl(.17, .05, (0, 0, .74), 'ink', seg=14)
    # Bent wood shell
    def shell(u, v):
        x = (u - .5) * 1.02
        if v < .5:
            t = v / .5
            return (x, -.46 + t * .86, .8 + .05 * (2 * u - 1) ** 2 + .02 * (1 - t))
        t = (v - .5) / .5
        a = t * 1.0
        return (x * (1 - .16 * t * t), .4 + .13 * math.sin(min(a, .3) / .3 * math.pi / 2) + .16 * t - .16 * (2 * u - 1) ** 2 * step(t, .1, .6), .8 + .05 * (2 * u - 1) ** 2 * (1 - t) + 1.12 * a ** 1.25)
    k.sheet(shell, 14, 18, 'walnut', thick=.035)
    k.cushion((.94, .84, .2), (0, -.05, .94), 'coral', e=.3, ez=.55, bulge=.12, seg=24)
    back = lambda c: Vector((c.x * (1 - .1 * (c.z + .4)), c.y - .16 * (c.x / .45) ** 2 + (c.z + .4) * .17, c.z))
    k.cushion((.9, .19, .82), (0, .41, 1.46), 'coral', e=.32, ez=.4, bulge=.15, seg=24, warp=back)
    for s in (-1, 1):
        k.tube([(s * .47, .3, .84), (s * .6, .32, .98), (s * .61, .18, 1.2), (s * .6, -.22, 1.21), (s * .59, -.34, 1.06), (s * .47, -.3, .83)], .024, 'brass', 8, 4)
        k.slab(rrect(.11, .5, .05), .045, (s * .605, -.02, 1.205), 'walnut', b=.018)
    k.done(at=(1.05, 1.15, 0), turn=196)


def drape(name, w, h, n, start, solids, over=None, **kw):
    """A settled cloth as a smooth surface: at(u, v) gives the point and the way it faces. over: what it must rest on."""
    m = round(n * h / w)
    P = np.array([v.co[:] for v in cloth(name, w, h, n, start, solids, **kw).vertices]).reshape(n + 1, m + 1, 3)
    for _ in range(2):  # Takes out the small creases, keeps the big folds.
        Q = np.pad(P, ((1, 1), (1, 1), (0, 0)), 'reflect', reflect_type='odd')
        P = P * .5 + (Q[:-2, 1:-1] + Q[2:, 1:-1] + Q[1:-1, :-2] + Q[1:-1, 2:]) * .125
    for turn in range(6 if over else 0):  # Lifts it out of whatever lies below, a little more softly each time.
        D = np.zeros_like(P)
        for i, j in np.ndindex(P.shape[:2]):
            q, nm, _, _ = over.find_nearest(Vector(P[i, j]))
            gap = (Vector(P[i, j]) - q).dot(nm)
            D[i, j] = nm * max(0, .03 - gap)
        if turn < 5:
            Q = np.pad(D, ((1, 1), (1, 1), (0, 0)), 'edge')
            D = np.maximum(np.abs(D), np.abs(D * .4 + (Q[:-2, 1:-1] + Q[2:, 1:-1] + Q[1:-1, :-2] + Q[1:-1, 2:]) * .15)) * np.sign(np.where(D == 0, Q[1:-1, 1:-1] + Q[2:, 1:-1] + Q[:-2, 1:-1] + Q[1:-1, 2:] + Q[1:-1, :-2], D))
        P = P + D
    N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))
    N /= np.linalg.norm(N, axis=2, keepdims=True)
    if N[..., 2].sum() < 0:
        N = -N
    def at(u, v):
        x, y = min(1, max(0, u)) * n, min(1, max(0, v)) * m
        i, j = min(n - 1, int(x)), min(m - 1, int(y))
        a, b = x - i, y - j
        mixed = [A[i, j] * (1 - a) * (1 - b) + A[i + 1, j] * a * (1 - b) + A[i, j + 1] * (1 - a) * b + A[i + 1, j + 1] * a * b for A in (P, N)]
        return Vector(mixed[0]), Vector(mixed[1]).normalized()
    return at, m


def daybed():
    k, W, L, at = Kit('daybed'), 1.75, 3.8, (4.62, -2.02, 0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.lathe([(0, 0), (.04, 0), (.055, .04), (.05, .3), (.085, .36), (.085, .62), (0, .62)], (sx * (W / 2 - .09), sy * (L / 2 - .1), 0), 'oak', seg=12)
        k.box((.08, L - .1, .24), (sx * (W / 2 - .05), 0, .47), 'oak', b=.025)
    for sy in (-1, 1):
        k.box((W - .1, .08, .24), (0, sy * (L / 2 - .06), .47), 'oak', b=.025)
    for sx in (-1, 1):
        k.lathe([(0, 0), (.06, 0)] + curve([(.056, .02), (.05, .38), (.06, .7), (.038, .765), (.05, .79), (.076, .845), (.06, .905), (0, .935)], 3), (sx * (W / 2 - .09), L / 2 - .08, .55), 'oak', seg=14)
    k.tube([(-W / 2 + .1, L / 2 - .08, 1.27), (0, L / 2 - .08, 1.36), (W / 2 - .1, L / 2 - .08, 1.27)], .045, 'oak', 8, 5)
    for i in range(7):
        x = (i / 6 - .5) * (W - .46)
        k.rod((x, L / 2 - .08, .56), (x, L / 2 - .08, 1.33 - .07 * (2 * i / 6 - 1) ** 2), .021, 'oak', seg=6, b=0)
    k.cushion((W - .16, L - .2, .36), (0, -.02, .7), 'linen', e=.12, ez=.35, seg=20, bulge=.06)
    k.plump(.84, .6, .34, (-.4, 1.46, 1.1), 'linen', (54, 0, 5), n=13, col='#f8eedd')
    k.plump(.84, .6, .34, (.41, 1.43, 1.09), 'print', (50, 0, -6), n=13, col='#f6ead4')
    k.plump(.5, .5, .27, (.02, 1.08, 1.08), 'coral', (46, 5, 9), n=12, col='#c9694a')
    k.done(at=at)

    # The quilt: soft squares, a border in clay, turned back near the pillows
    n, w, h = 36, 2.8, 3.11
    body = [((W - .13, L - .17, .4), (0, -.02, .72), (0, 0, 0)), ((W + .02, L + .02, .3), (0, 0, .46), (0, 0, 0))]
    P, m = drape('quilt', w, h, n, lambda u, v: ((u - .5) * w, -2.29 + v * h, 1.02 + .012 * math.sin(u * 9) * math.sin(v * 7)), body, frames=80, stiff=5, mass=.7)
    SQ, FAT = 4, .034
    def puff(i, j):
        return (abs(math.sin(i / SQ * math.pi)) * abs(math.sin(j / SQ * math.pi))) ** .4
    def top(a, b):
        i, j = a * (n + 2) - 1, b * (m + 2) - 1
        p, q = P(i / n, j / m)
        rim = i < 0 or j < 0 or i > n or j > m
        return p + q * (-FAT if rim else (.0 if i in (0, n) or j in (0, m) else FAT - .012) + .056 * puff(i, j))
    def dye(u, v):
        e = min(u, w - u, v, h - v)
        return '#c67d5e' if e < w / n * SQ else '#f6ead4'
    k = Kit('quilt')
    k.sheet(top, n + 2, m + 2, 'print', dye=lambda u, v: dye(u * w / (w + .2), v * h / (h + .2)), crisp=True)
    under = BVHTree.FromPolygons([Vector(v) for v in k.v], k.f)
    turn, over = 5, 8
    def back(a, b):
        r = b * (turn + over)
        u, lift = a, FAT + .03
        if r <= turn:  # Around the fold
            p, q = P(u, 1)
            e, _ = P(u, 1 - 1 / m)
            out = (p - e).normalized()
            t = r / turn * math.pi
            return p + q * (lift * (1 - math.cos(t)) - FAT * .6) + out * math.sin(t) * (lift + .012)
        s = (r - turn) / over
        p, q = P(u, 1 - s * .155)
        return p + q * (lift * 2 - FAT * .6 + .022 * puff(a * n, 1) - .055 * step(s, .86, 1) + .008 * math.sin(a * 17 + s * 3))
    k.sheet(back, n, turn + over, 'linen', col='#a9b79a', flip=True)
    k.done(at=at, sharp=70)

    # A knitted throw over the foot, with a fringe
    n, w, h = 40, 2.62, 1.18
    lean, bed = Matrix.Rotation(math.radians(-9), 3, 'Z'), [((W + .06, L + .12, .5), (0, -.02, .72), (0, 0, 0)), ((W + .16, L + .18, .3), (0, -.02, .48), (0, 0, 0))]
    # It starts a little bunched up, so it settles in loose folds.
    def bunch(u, v):
        wave = math.sin(v * 8.5 + 1.5 * math.sin(u * 5)) * .05 + math.sin(v * 15 + u * 7) * .018
        return tuple(lean @ Vector(((u - .5) * w * .99 + .09, (v - .5) * h * .84 + .03 * math.sin(u * 7), 0)) + Vector((0, -1.14, 1.1 + wave)))
    T, m = drape('knit', w, h, n, bunch, bed, over=under, frames=52, stiff=1.5, mass=.45)
    k = Kit('throw')
    def knit(a, b):
        i, j = a * (n + 2) - 1, b * (m + 2) - 1
        p, q = T(i / n, j / m)
        rim = i < 0 or j < 0 or i > n or j > m
        return p + q * (-.006 if rim else .022)
    k.sheet(knit, n + 2, m + 2, 'knit', dye=lambda u, v: '#f1dfbd' if min(u, w - u) < .26 and int(min(u, w - u) / .065) % 2 else '#d3a058', crisp=True)
    for u in (0, 1):
        for i in range(13):
            p, q = T(u, (i + .5) / 13)
            e, _ = T(abs(u - .05), (i + .5) / 13)
            d = (p - e).normalized()
            d = (d + Vector((0, 0, -.6))).normalized()
            k.tube([p + q * .008, p + q * .012 + d * .05, p + q * .012 + d * .13 + Vector((0, RND.uniform(-.014, .014), 0))], lambda t: .009 + .008 * t, 'linen', 4, 1, col='#f1dfbd')
    k.done(at=at, sharp=70)
    bedside()


def bedside():
    # A small stool with a lamp and tonight's book
    k = Kit('stool')
    k.lathe([(0, .9), (.33, .9), (.36, .915), (.365, .935), (.35, .96), (0, .962)], mat='oak', seg=30, uv=lambda c: (c.x, c.y))
    for i in range(3):
        a = math.radians(120 * i + 74)
        c, s = math.cos(a), math.sin(a)
        k.rod((c * .3, s * .3, 0), (c * .2, s * .2, .91), .022, 'oak', .036, seg=8)
    k.ring(.225, .012, (0, 0, .36), 'oak', seg=18, sides=6)
    Z = .962
    k.lathe([(0, 0)] + curve([(.085, 0), (.1, .02), (.115, .085), (.085, .17), (.035, .215), (.022, .24), (.022, .3)], 3) + [(0, .3)], (.02, .06, Z), 'clay', seg=20, col='#dcb491')
    k.rod((.02, .06, Z + .28), (.02, .06, Z + .4), .009, 'brass', seg=8, b=0)
    # Inside and outside of the shade are the lamp itself. This is only its rims.
    for r, z in ((.225, .33), (.15, .62)):
        k.ring(r, .007, (.02, .06, Z + z), 'linen', seg=28, sides=4)
    k.box((.27, .2, .035), (-.06, -.17, Z + .018), 'wine_p', (0, 0, -24), b=.008, col='#5f7d66').box((.25, .19, .022), (-.057, -.172, Z + .018), 'paper', (0, 0, -24), b=0)
    k.done(at=(3.27, -.44, 0))
    k = Kit('glow_shade')
    glow = lambda c: mix('#e9a765', '#fff3da', step(c.z, .0, .13) * (1 - .55 * step(c.z, .15, .3)))
    k.lathe([(.224, 0), (.15, .29)], mat='linen', seg=28, col=glow)
    k.lathe([(.146, .288), (.22, .002)], mat='linen', seg=28, col='#fff1d2')
    k.done(at=(3.29, -.38, Z + .33), bake=False)

    # House slippers, left where they were kicked off
    k = Kit('slippers')
    for s, x, y, a in ((-1, -.12, .03, 14), (1, .13, -.05, -7)):
        M = place((x * 1.3, y, 0), (0, 0, a)) @ Matrix.Scale(1.25, 4)
        sole = [(.068 * math.sin(t) * (1 + .22 * math.cos(t)) + s * .012 * math.cos(t), -.185 * math.cos(t)) for t in np.linspace(0, TAU, 22, endpoint=False)]
        for h, z, c in ((.018, 0, '#6b432c'), (.012, .018, '#d9b48a')):
            bm = bmesh.new()
            lo, hi = ([bm.verts.new((px * q, py * q, z0)) for px, py in sole] for q, z0 in ((1, z), (.97, z + h)))
            bm.faces.new(hi)
            for i in range(22):
                bm.faces.new((lo[i], lo[(i + 1) % 22], hi[(i + 1) % 22], hi[i]))
            k.add(bm, M, 'leather', col=c)
        def strap(u, v):
            t = u * math.pi
            return (math.cos(t) * (.076 - .004 * v), -.1 + v * .115 + .02 * math.sin(t), .024 + math.sin(t) ** .8 * (.058 + .018 * v))
        k.sheet(strap, 8, 3, 'coral', M, thick=.008, col='#b75f43', flip=True)
    k.done(at=(2.62, -3.2, 0), turn=24)


def bookcase():
    W, D, Z, cx, cy = NOOK[1] - NOOK[0] - .1, .66, 4.28, (NOOK[0] + NOOK[1]) / 2, Y1 - .05
    at, levels = (cx, cy, .02), [.18, 1.02, 1.84, 2.62, 3.42]
    k = Kit('bookcase')
    for s in (-1, 1):
        k.box((.07, D, Z), (s * (W / 2 - .035), 0, Z / 2), 'walnut', b=.014)
    for z in levels + [Z - .04]:
        k.box((W - .1, D - .05, .07), (0, -.005, z - .035), 'walnut', b=.012)
    k.box((W - .1, .05, Z - .1), (0, .16, Z / 2), 'walnut_d', b=0)
    k.box((W - .1, .05, .13), (0, -D / 2 + .07, .07), 'walnut_d')
    k.box((W + .04, D + .03, .07), (0, 0, Z + .02), 'walnut', b=.02)
    # The secret side
    k.box((W - .1, .03, Z - .1), (0, .2, Z / 2), 'wine_p', b=0)
    k.frame(W - .3, Z - .5, .05, .03, (0, .23, Z / 2 + .1), 'brass', (0, 0, 180))
    k.box((W - .5, .34, .06), (0, .33, 1.45), 'walnut', b=.014)
    for s in (-1, 1):
        k.box((.05, .24, .2), (s * .5, .29, 1.33), 'brass', b=.012)
    k.tube([(.0, .235, 2.55), (.28, .24, 2.35), (.1, .24, 2.05), (0, .235, 1.82)], .02, 'pink', 6, 5)
    k.tube([(-.13, .235, 1.98), (0, .235, 1.8), (.14, .235, 1.96)], .02, 'pink', 6, 2)
    # A gold cup and an envelope wait there
    k.lathe([(0, 0), (.16, 0), (.16, .04), (.05, .08), (.035, .2), (.09, .26), (.19, .42), (.21, .62), (.195, .62), (.17, .44), (.08, .3), (0, .28)], (-.3, .34, 1.48), 'brass', seg=20)
    for s in (-1, 1):
        k.ring(.1, .018, (-.3 + s * .23, .34, 1.98), 'brass', (90, 0, 0), seg=14, sides=6)
    k.box((.52, .03, .34), (.3, .3, 1.65), 'paper', (-14, 0, 0), b=.006)
    k.slab([(-.25, .16), (0, -.04), (.25, .16)], .012, (.3, .33, 1.66), 'cream', (76, 0, 180), b=.003)
    k.cyl(.04, .015, (.3, .345, 1.64), 'red', (-104, 0, 0), seg=18)
    # Two plain boxes and a jar are all it holds besides books
    for s, c in ((-1, '#e6c188'), (1, '#c9502b')):
        k.box((.72, .44, .5), (s * .42, -.04, levels[0] + .25), 'cane' if s < 0 else 'coral', b=.03, col=c)
        k.box((.2, .02, .05), (s * .42, -.265, levels[0] + .36), 'leather', b=.008)
    k.lathe([(0, 0), (.13, 0), (.17, .1), (.17, .24), (.09, .34), (.1, .4), (.085, .4), (0, .36)], (.6, -.08, levels[3]), 'clay', seg=20)
    vines(k, (.62, -.03, Z + .055), -D / 2 - .02, W / 2)
    k.done(at=at)

    tones = ['#e8743d', '#eba63c', '#f4e1c3', '#5b1730', '#2f6f57', '#eb9a90', '#c9502b', '#7a9a5c', '#8c2f45', '#d9b382', '#26151c']
    books, spines, list_ = Kit('books'), Kit('map_spines'), []
    def book(x, z, w, h, d, col, lean=0, flat=False, cell=None):
        i = len(list_) if cell is None else cell
        M = place((x, -D / 2 + .1 + d / 2, z), (0, lean, 0) if not flat else (0, 90, 0))
        n = len(books.v)
        books.box((w, d, h), (0, 0, h / 2), 'wine_p', b=.01, seg=1, col=col)
        books.box((w - .025, d - .02, .012), (0, .012, h - .001), 'paper', b=0)
        books.v[n:] = [tuple(M @ Vector(v)) for v in books.v[n:]]
        n, m = len(spines.v), len(spines.uv)
        spines.quad(w - .012, h - .016, (0, -d / 2 - .002, h / 2))
        spines.v[n:] = [tuple(M @ Vector(v)) for v in spines.v[n:]]
        spines.uv[m:] = [((i % 32 + u) / 32, 1 - (i // 32 + 1 - v) / 2) for u, v in spines.uv[m:]]
        list_.append([round(w, 3), round(h, 3), col])
    def row(x, z, end, hmax=.66):
        while x < end - .06:
            w = min(RND.choice((.075, .09, .1, .12, .15)), end - x)
            c = RND.choice([t for t in tones if not list_ or t != list_[-1][2]])
            book(x + w / 2, z, w, RND.uniform(.5, hmax), RND.uniform(.3, .355), c)
            x += w + .004
        return x
    a = -W / 2 + .09
    x = row(a, levels[1], .28)
    book(.35, levels[1], .1, .6, .42, '#eba63c', 11)
    row(a, levels[2], -.2)
    x = row(.02, levels[2], .4, .6)
    row(-.02, levels[3], .5, .62)
    row(a, levels[4], .12, .6)
    par = dict(parent='bookcase')
    books.done(at=at, **par)
    spines.done(at=at, **par)
    ANCHORS['books'] = list_
    # The odd one out
    k = Kit('secretbook')
    k.box((.17, .5, .68), (0, 0, .34), 'coral_p', b=.012, col='#ff5a26')
    k.box((.145, .48, .012), (0, .012, .679), 'paper', b=0)
    k.done(at=(at[0] - .09, at[1] - .04, at[2] + levels[2]), **par)
    k = Kit('map_secretspine')
    k.quad(.16, .66, (0, -.252, .34))
    k.done(at=(at[0] - .09, at[1] - .04, at[2] + levels[2]), pivot=(0, 0, 0), **par)

    M = place((cx, cy + .27, 0)) @ place(r=(0, 0, 180))
    neon('neon_hire', 'hire me', .222, M @ place((0, 0, 2.97)), .018, pivot=None, parent='bookcase')


def vines(k, pot, front, side):
    """A money plant: a small pot, and strands that hang where they like."""
    x, y, z = pot
    k.lathe([(0, 0), (.1, 0), (.145, .2), (.15, .21), (.15, .235), (.135, .235), (.125, .19), (0, .19)], pot, 'white', seg=22, col=lambda c: '#c9805f' if .07 < c.z < .12 and c.xy.length > .08 else '#f4e8d2')
    def leaf(p, face, down, s, c):
        """One heart-shaped leaf, bent along the middle."""
        face, down = Vector(face).normalized(), Vector(down).normalized()
        across = down.cross(face).normalized()
        face = across.cross(down).normalized()
        out = [(0, .0), (.42, -.14), (.56, .18), (.36, .62), (0, 1)]
        bm = bmesh.new()
        mid = [bm.verts.new(Vector(p) + down * (s * t) + face * (s * .1 * math.sin(t * 3))) for t in (0, .3, .66, 1)]
        for q in (-1, 1):
            r = [bm.verts.new(Vector(p) + down * (s * b) + across * (q * s * a) + face * (s * .2 * a)) for a, b in out[1:4]]
            for f in ((mid[0], r[0], r[1], mid[1]), (mid[1], r[1], r[2], mid[2]), (mid[2], r[2], mid[3])):
                bm.faces.new(f if q > 0 else f[::-1])
        bm.normal_update()
        if sum((f.normal for f in bm.faces), Vector()).dot(face) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        k.add(bm, None, c, vary=.1)
    tones = ('leaf', 'leaf_l', 'leaf', 'leaf_d')
    strands = [
        [(0, -.05, .2), (.02, front * .6 - y, .26), (.03, front - y - .03, .05), (.05, front - y - .05, -.3), (.02, front - y - .03, -.62)],
        [(.05, 0, .2), (.17, front * .6 - y, .2), (.2, front - y - .03, .02), (.215, front - y - .05, -.4), (.19, front - y - .04, -.85), (.22, front - y - .03, -1.22)],
        [(-.05, 0, .2), (-.22, -.06, .22), (-.42, front * .8 - y, .06), (-.52, front - y - .03, -.05), (-.53, front - y - .04, -.36)],
        [(0, .04, .2), (-.12, .1, .36), (-.27, .06, .33)],
        [(.03, .0, .2), (.12, -.02, .38), (.2, -.1, .36)],
        [(0, -.03, .2), (-.05, -.09, .37), (-.1, -.19, .33)],
    ]
    for n, line in enumerate(strands):
        P = spline([(x + a, y + b, z + c) for a, b, c in line], 6)
        k.tube([tuple(p) for p in P], .0075, 'leaf_d', 3, 1)
        run, last = 0, None
        for i in range(2, len(P)):
            run += (P[i] - P[i - 1]).length
            if run < .085 and i < len(P) - 1:
                continue
            run = 0
            last = -last if last else (1 if n % 2 else -1)
            hang = step(z + .1 - P[i].z, 0, .2)
            face = Vector((last * .55, -1, .25 + .9 * (1 - hang)))
            down = Vector((last * RND.uniform(.45, .9), -.25 * (1 - hang), -(.35 + .6 * hang)))
            leaf(P[i], face, down, RND.uniform(.105, .15) * (1 if i < len(P) - 3 else .75), tones[RND.randrange(4)])


def tables():
    # Round table
    k = Kit('table')
    k.lathe([(0, .82), (1.06, .82), (1.13, .845), (1.15, .875), (1.13, .905), (1.1, .915), (0, .915)], (0, 0, 0), 'oak', seg=52, uv=lambda c: (c.x, c.y))
    k.lathe([(.55, .74), (.62, .74), (.62, .82), (.55, .82)], mat='oak', seg=24)
    for i in range(3):
        a = math.radians(120 * i + 40)
        k.rod((math.cos(a) * .88, math.sin(a) * .88, 0), (math.cos(a) * .6, math.sin(a) * .6, .83), .028, 'oak', .05)
    k.ring(.42, .018, (0, 0, .34), 'brass', seg=30, sides=6)
    k.done(at=(2.15, -1.55, 0))
    # Sideboard with ribbed doors
    k, W, D, Z = Kit('sideboard'), 2.3, .95, 1.15
    k.slab(rrect(W, D, .05), .06, (0, 0, Z - .06), 'walnut', b=.02)
    k.box((W - .06, D - .06, .06), (0, 0, .25), 'walnut', b=.015)
    for x in (-W / 2 + .05, 0, W / 2 - .05):
        k.box((.06, D - .06, .82), (x, 0, .67), 'walnut', b=.015)
    k.box((W - .1, .04, .82), (0, D / 2 - .06, .67), 'walnut_d', b=0)
    for i in range(32):
        x = (i + .5) / 32 * (W - .22) - (W - .22) / 2
        if abs(x) > .05:
            k.lathe([(.034, 0), (.034, .78)], (x, -D / 2 + .1, .28), 'walnut', seg=8, col='#a96239', vary=.06)
    for s in (-1, 1):
        k.box((.03, .05, .2), (s * .12, -D / 2 + .05, .7), 'brass', b=.012)
        for y in (-.36, .36):
            k.rod((s * (W / 2 - .16), y, 0), (s * (W / 2 - .2), y * .92, .23), .024, 'brass', .036)
    k.done(at=(-2.85, 3.08, 0))
    # Cane cabinet under the window
    k, W, D, Z = Kit('cabinet'), 2.62, 1.0, 1.2
    k.slab(rrect(W, D, .06), .07, (0, 0, Z - .07), 'walnut', b=.024, seg=3)
    k.box((W - .1, D - .1, .92), (0, .02, .68), 'walnut', b=.02)
    for i in range(3):
        x = (i - 1) * .82
        k.frame(.79, .84, .1, .05, (x, -D / 2 + .035, .68), 'walnut', b=.012, col='#a35c35')
        k.quad(.62, .66, (x, -D / 2 + .028, .68), mat='cane')
        k.ball(.03, (x + (.34 if i < 2 else -.34), -D / 2 - .01, .68), 'brass', seg=14)
    for sx in (-1, 1):
        for y in (-.36, .36):
            k.rod((sx * (W / 2 - .2), y * 1.08, 0), (sx * (W / 2 - .26), y, .23), .026, 'walnut_d', .045)
    k.done(at=(X0 + .06 + .5, .9, 0), turn=90)
    # Low bench for the television
    k, W, D, Z = Kit('bench'), 2.05, 1.05, .62
    k.slab(rrect(W, D, .06), .07, (0, 0, Z - .07), 'oak', b=.022)
    k.slab(rrect(W - .1, D - .1, .05), .05, (0, 0, .16), 'oak', b=.015)
    for x in (-W / 2 + .1, W / 2 - .1):
        k.box((.06, D - .14, .36), (x, 0, .38), 'oak', b=.015)
    k.box((W - .2, .04, .36), (0, D / 2 - .1, .38), 'walnut_d', b=0)
    for sx in (-1, 1):
        for y in (-.38, .38):
            k.rod((sx * (W / 2 - .14), y, 0), (sx * (W / 2 - .18), y, .17), .024, 'brass', .034)
    for i in range(9):
        k.box((.045, .34, .26), (-.72 + i * .055, -.1, .345), 'wine_p', (0, 5 if i == 8 else 0, 0), b=.008, col=['#c9502b', '#eba63c', '#2f6f57', '#f4e1c3', '#8c2f45'][i % 5])
    k.done(at=(X0 + .07 + .525, -3.0, 0), turn=90)


def rug():
    R, at = 2.08, (-.75, -1.0, 0)
    k = Kit('rug')
    k.lathe([(0, .002), (R, .002), (R + .012, .02), (R, .045), (R - .03, .048), (0, .048)], mat='felt', seg=72, col='#bd6a4c')
    for i in range(96):
        a = i / 96 * TAU + RND.uniform(-.008, .008)
        c, s, w = math.cos(a), math.sin(a), RND.uniform(-.03, .03)
        k.tube([(c * (R - .01), s * (R - .01), .03), (c * (R + .07), s * (R + .07), .025), (c * (R + .15) - s * w, s * (R + .15) + c * w, .008)], lambda t: .011 + .006 * t, 'linen', 3, 1, col='#f4e1c3')
    k.done(at=at)
    k = Kit('map_rug')
    k.lathe([(0, .049), (R - .02, .049)][::-1], seg=72, mat='map', col='#d9ae88', uv=lambda c: (c.x / (2 * R) + .5, c.y / (2 * R) + .5))
    k.done(at=at)
