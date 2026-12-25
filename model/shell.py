"""Walls, floor, window and everything fixed to them."""
from kit import *

X0, X1, Y0, Y1, H, T = -5.2, 7.3, -4.2, 3.6, 5.2, .28
WIN = (-.55, 2.35, 1.6, 4.2)  # the window: y from, y to, z from, z to
SUN = Vector((-0.824, 0.368, 0.431)).normalized()  # Where the late sun stands. It falls through the window, over the rug and the floor.
NOOK = (5.3, 7.25, 4.34)  # the hole behind the bookcase: x from, x to, height
PLANKS = ['#c49767', '#bb8d5d', '#cba272', '#b68857', '#c79b6b', '#c09262']


def plate(k, us, vs, hole, t, mat, M, **kw):
    """An upright wall with one hole, facing -y."""
    bm = bmesh.new()
    V = [[[bm.verts.new((u, y, v)) for v in vs] for u in us] for y in (0, t)]
    cells = [(i, j) for i in range(len(us) - 1) for j in range(len(vs) - 1) if (i, j) != hole]
    for i, j in cells:
        bm.faces.new((V[0][i][j], V[0][i + 1][j], V[0][i + 1][j + 1], V[0][i][j + 1]))
        bm.faces.new((V[1][i][j], V[1][i][j + 1], V[1][i + 1][j + 1], V[1][i + 1][j]))
        for (di, dj), (a, b) in {(0, -1): ((i, j), (i + 1, j)), (1, 0): ((i + 1, j), (i + 1, j + 1)), (0, 1): ((i + 1, j + 1), (i, j + 1)), (-1, 0): ((i, j + 1), (i, j))}.items():
            if (i + di, j + dj) not in cells:
                bm.faces.new((V[0][b[0]][b[1]], V[0][a[0]][a[1]], V[1][a[0]][a[1]], V[1][b[0]][b[1]]))
    k.add(bm, M, mat, **kw)


def dress(k, a, b, M, gaps=()):
    """Skirting, panels and rails along a wall from a to b, facing -y."""
    def put(fn, *q, p=(0, 0, 0), **kw):
        n = len(k.v)
        fn(*q, p=p, **kw)
        k.v[n:] = [tuple(M @ Vector(v)) for v in k.v[n:]]
    runs, x = [], a
    for g0, g1 in gaps:
        runs.append((x, g0))
        x = g1
    runs.append((x, b))
    for x0, x1 in runs:
        w, c = x1 - x0, (x0 + x1) / 2
        if w < .1:
            continue
        put(k.box, (w, .05, 1.5), p=(c, .012, .75), mat='green_d', b=0)
        put(k.box, (w, .07, .25), p=(c, -.03, .125), mat='cream', b=.012)
        put(k.box, (w, .045, .05), p=(c, -.025, .275), mat='cream', b=.018)
        put(k.box, (w, .09, .05), p=(c, -.035, 1.52), mat='green', b=.02, col='#5a876d')
        put(k.box, (w, .05, .05), p=(c, -.02, 1.47), mat='green', b=.02, col='#527e65')
        n = max(1, round(w / 1.3))
        pw = w / n
        for i in range(n):
            put(k.frame, pw - .22, .92, .05, .035, p=(x0 + pw * (i + .5), -.016, .86), mat='green_d', col='#4a755c', b=.012)
    put(k.box, (b - a, .06, .06), p=((a + b) / 2, -.03, 4.98), mat='green', b=.02, col='#5a876d')


def shell():
    k = Kit('walls')
    left, back = place((X0, 0, 0), (0, 0, 90)), place((0, Y1, 0))
    plate(k, [Y0, WIN[0], WIN[1], Y1 + T], [0, WIN[2], WIN[3], H], (1, 1), T, 'green', left)
    plate(k, [X0 - T, NOOK[0], NOOK[1], X1], [0, NOOK[2], H], (1, 0), T, 'green', back)
    dress(k, Y0, Y1, left)
    dress(k, X0, X1, back, [(NOOK[0] - .06, NOOK[1])])
    # Cream edges where the room is cut open.
    k.box((T + .08, Y1 - Y0 + T, .08), (X0 - T / 2, (Y0 + Y1 + T) / 2, H + .04), 'cream', b=.02)
    k.box((X1 - X0 + T, T + .08, .08), ((X0 + X1 - T) / 2, Y1 + T / 2, H + .04), 'cream', b=.02)
    k.box((T + .08, .06, H + .08), (X0 - T / 2, Y0 - .02, H / 2 + .04), 'cream', b=.02)
    k.box((.06, T + .08, H + .08), (X1 + .02, Y1 + T / 2, H / 2 + .04), 'cream', b=.02)
    # Bookcase surround, and the dark space behind it.
    w, c = NOOK[1] - NOOK[0], (NOOK[0] + NOOK[1]) / 2
    for x in (NOOK[0] - .03, NOOK[1] + .015):
        k.box((.06, .1, NOOK[2] + .03), (x, Y1 - .02, NOOK[2] / 2), 'walnut_d', b=.012)
    k.box((w + .14, .1, .09), (c, Y1 - .02, NOOK[2] + .045), 'walnut_d', b=.012)
    k.done()
    # Only the inside of the hidden space, so it never shows from the front.
    k, d, y = Kit('nook'), 1.3, Y1 - .02
    k.quad(w + .1, 4.6, (c, y + d, 2.2), mat='wine_p', col='#4a1028')
    for x, t in ((NOOK[0], 90), (NOOK[1], -90)):
        k.quad(d, 4.6, (x, y + d / 2, 2.2), (0, 0, t), mat='wine_p', col='#4a1028')
    k.quad(w + .1, d, (c, y + d / 2, NOOK[2] + .02), (90, 0, 0), mat='wine_p', col='#4a1028')
    k.quad(w + .1, d, (c, y + d / 2, .002), (-90, 0, 0), mat='walnut')
    k.done()

    k = Kit('slab')
    k.slab(rrect(X1 - X0 + T, Y1 - Y0 + T, .03), .123, ((X0 + X1 - T) / 2, (Y0 + Y1 + T) / 2, -.13), 'oak', b=.012, col='#dcb585')
    k.slab(rrect(X1 - X0 + T + .05, Y1 - Y0 + T + .05, .06), .33, ((X0 + X1 - T) / 2, (Y0 + Y1 + T) / 2, -.43), 'walnut_d', b=.022)
    k.done()
    floor()
    window()
    lights()


def floor():
    k, L, W = Kit('floor'), 1.5, .3
    turn = Matrix.Rotation(math.radians(-45), 2)
    for a in range(-52, 53):
        for b in range(-10, 11):
            for x, y, w, h in ((0, 0, L, W), (0, W, W, L)):
                q = [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
                q = [turn @ Vector((p[0] + a * W + b * L, p[1] + a * W - b * L)) for p in q]
                q = clip([(p.x, p.y) for p in q], X0, Y0, X1, Y1)
                if len(q) < 3 or abs(sum(q[i - 1][0] * p[1] - p[0] * q[i - 1][1] for i, p in enumerate(q))) < .004:
                    continue
                along = turn @ Vector((1, 0) if w > h else (0, 1))
                off = Vector((RND.uniform(0, 9), RND.uniform(0, 9)))
                bm = bmesh.new()
                # Planks touch each other, with a shallow groove between them. A real gap would be a black line.
                hi = inset(q, .009)
                R = [[bm.verts.new((*p, z)) for p in ring] for ring, z in ((q, -.007), (hi, 0))]
                n = len(q)
                bm.faces.new(R[1])
                for i in range(n):
                    bm.faces.new((R[0][i], R[0][(i + 1) % n], R[1][(i + 1) % n], R[1][i]))
                tone = RND.choice(PLANKS)
                k.add(bm, None, 'oak', col=lambda c, a=tone, b=shade(tone, .5): a if c.z > -.001 else b, vary=.045, uv=lambda c, u=along, o=off: (c.xy.dot(u) + o.x, c.xy.dot(Vector((-u.y, u.x))) + o.y))
    k.done()


def window():
    w, c, z0, z1 = WIN[1] - WIN[0], (WIN[0] + WIN[1]) / 2, WIN[2], WIN[3]
    h, m = z1 - z0, (z0 + z1) / 2
    at = dict(at=(X0, c, 0), turn=90)
    k = Kit('window')
    for s, p in (((.07, T + .06, h), (-w / 2 + .035, T / 2, m)), ((.07, T + .06, h), (w / 2 - .035, T / 2, m)), ((w, T + .06, .07), (0, T / 2, z1 - .035)), ((w, T + .06, .07), (0, T / 2, z0 + .035))):
        k.box(s, p, 'cream', b=.012)
    k.frame(w + .34, h + .34, .2, .07, (0, -.035, m), 'cream', b=.02)
    k.frame(w + .2, h + .2, .05, .1, (0, -.04, m), 'cream', b=.02)
    k.box((w + .5, .28, .08), (0, -.07, z0 - .02), 'cream', b=.03, seg=3)
    k.box((w + .3, .08, .14), (0, -.02, z0 - .13), 'cream', b=.02)
    k.box((.1, .14, h), (0, .1, m), 'cream', b=.015)
    # Curtain rod
    k.rod((-w / 2 - .75, -.22, 4.62), (w / 2 + .75, -.22, 4.62), .032, 'brass')
    for s in (-1, 1):
        k.ball(.075, (s * (w / 2 + .79), -.22, 4.62), 'brass')
        k.rod((s * (w / 2 + .1), 0, 4.62), (s * (w / 2 + .1), -.24, 4.62), .02, 'brass')
        for i in range(7):
            k.ring(.055, .009, (s * (w / 2 - .2 + i * .125), -.22, 4.61), 'brass', (0, 90, 0), seg=10, sides=4)
    k.done(**at)
    sw = (w - .24) / 2
    for s, name in ((-1, 'sash_l'), (1, 'sash_r')):
        k = Kit(name)
        k.frame(sw, h - .14, .1, .07, (s * (sw / 2 + .05), .1, m), 'cream', b=.014)
        k.box((.035, .05, h - .3), (s * (sw / 2 + .05), .1, m), 'cream', b=.012)
        for z in (-1, 1):
            k.box((sw - .16, .05, .035), (s * (sw / 2 + .05), .1, m + z * (h - .3) / 6), 'cream', b=.012)
        k.box((.03, .05, .22), (s * .11, .03, m), 'brass', b=.01)
        k.done(pivot=(s * (w / 2 - .07), .1, m), **at)
        k = Kit('map_glass' + name[4:])
        k.quad(sw - .18, h - .32, (s * (sw / 2 + .05), .11, m))
        k.done(bake=False, **at)
    k = Kit('map_view')
    k.quad(w - .1, h - .1, (0, T - .01, m))
    k.done(bake=False, **at)
    for s, name in ((-1, 'curtain_l'), (1, 'curtain_r')):
        k = Kit(name)
        def fall(u, v, s=s):
            top = 4.55
            z = top - v * (top - .05)
            loose = .55 + .45 * step(v, 0, .5)
            fold = math.sin(u * TAU * 5.5 + math.sin(v * 2.4 + u * 3) * .5) * .085 * loose + math.sin(u * TAU * 2.3 + 1 + v * 2) * .04 * v
            x = (u - .5) * .84 * (1 + .06 * math.sin(v * 3.1)) + .02 * math.sin(v * 9 + u * 7) * v
            # It hangs over the end of the sill, not through it.
            return (s * (w / 2 + .32) + x, -.23 - .13 * (1 - step(z, 1.75, 3.2)) + fold, z)
        def dye(u, v):
            row = int(v / long * 30)
            return '#d99a78' if row in (25, 28) else '#c06a4a' if row in (26, 27) else '#f7e9d2'
        long = sum(math.dist(fall(0, i / 60), fall(0, (i + 1) / 60)) for i in range(60))
        k.sheet(fall, 40, 30, 'linen', flip=True, dye=dye, crisp=True, sway=.6)
        k.done(**at)


LETTERS = {
    's': (.92, [[(.6, .82), (.36, 1), (.08, .82), (.16, .58), (.46, .44), (.62, .2), (.34, 0), (.02, .16)]]),
    'h': (1.0, [[(0, 0), (0, .8), (0, 1.62)], [(0, .58), (.14, .88), (.38, 1), (.62, .84), (.68, .55), (.68, 0)]]),
    'i': (.38, [[(0, 0), (0, .5), (0, 1)], [(0, 1.38), (0, 1.44)]]),
    'p': (1.08, [[(0, 1), (0, .2), (0, -.62)], [(0, .5), (.1, .87), (.4, 1), (.7, .86), (.8, .5), (.7, .14), (.4, 0), (.1, .13), (0, .5)]]),
    't': (.78, [[(.2, 1.42), (.2, .8), (.2, .3), (.32, .04), (.56, .06)], [(-.04, 1), (.2, 1), (.5, 1)]]),
    'r': (.72, [[(0, 0), (0, .5), (0, 1)], [(0, .58), (.16, .88), (.46, 1)]]),
    'e': (1.02, [[(.02, .54), (.4, .54), (.78, .54), (.7, .86), (.4, 1), (.1, .86), (0, .5), (.1, .14), (.42, 0), (.74, .16)]]),
    'm': (1.5, [[(0, 0), (0, .5), (0, 1)], [(0, .6), (.1, .88), (.3, 1), (.5, .88), (.57, .6), (.57, 0)], [(.57, .6), (.67, .88), (.87, 1), (1.07, .88), (1.14, .6), (1.14, 0)]]),
    ' ': (.6, []),
}


def neon(name, text, size, M, rad=.026, **props):
    """Bent glass letters."""
    k, x = Kit(name), 0
    wide = sum(LETTERS[c][0] for c in text) * size - .3 * size
    for c in text:
        adv, lines = LETTERS[c]
        for ln in lines:
            k.tube([tuple(M @ Vector((x + px * size - wide / 2, 0, pz * size))) for px, pz in ln], rad, 'pink', 6, 4)
        x += adv * size
    return k.done(bake=False, **props), wide


def lights():
    # Fairy lights. The site draws the bulbs, so it needs to know where they hang.
    k, path, bulbs = Kit('fairy'), [], []
    def run(a, b, n):
        a, b = Vector(a), Vector(b)
        for i in range(n):
            p, q = a.lerp(b, i / n), a.lerp(b, (i + 1) / n)
            for j in range(6):
                t = j / 6
                path.append(p.lerp(q, t) + Vector((0, 0, -.17 * 4 * t * (1 - t))))
            for t in (.25, .75):
                bulbs.append(p.lerp(q, t) + Vector((0, 0, -.17 * 4 * t * (1 - t))))
            k.ball(.02, tuple(p), 'brass', seg=6)
    run((X0 + .07, Y0 + .15, 5.04), (X0 + .07, Y1 - .08, 5.04), 7)
    run((X0 + .1, Y1 - .07, 5.04), (X1 - .1, Y1 - .07, 5.04), 11)
    path.append(Vector((X1 - .1, Y1 - .07, 5.04)))
    k.tube([tuple(p) for p in path], .011, 'ink', 4, 1)
    for b in bulbs:
        k.lathe([(0, 0), (.02, 0), (.02, .055), (0, .055)], (b.x, b.y, b.z - .06), 'ink', seg=6)
    k.done()
    ANCHORS['bulbs'] = [[round(c, 3) for c in (b.x, b.z - .1, -b.y)] for b in bulbs]
    k = Kit('fairy_glow')
    for b in bulbs:
        k.ball(.036, (b.x, b.y, b.z - .1), 'yellow', s=(1, 1, 1.25), seg=10)
    k.done(bake=False, only='bake')
    _, w = neon('neon_ship', 'ship it', .3, place((-2.55, Y1 - .09, 4.21)))
    k = Kit('neon_mount')
    for x in (-2.55 - w / 2 + .1, -2.55, -2.55 + w / 2 - .1):
        k.rod((x, Y1, 4.3), (x, Y1 - .09, 4.3), .012, 'steel')
    k.tube([(-2.55 + w / 2 - .05, Y1 - .06, 4.22), (-1.62, Y1 - .03, 4.17), (-1.5, Y1 - .016, 4.02), (-1.48, Y1 - .006, 3.8), (-1.48, Y1 - .004, 3.5)], .01, 'ink', 5, 5)
    k.done()


ANCHORS = {}
