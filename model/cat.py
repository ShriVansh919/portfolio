"""The cat. One curled up asleep, one in parts that can walk."""
from kit import *

FUR, DARK, CREAM = '#ef8a3a', '#c4601f', '#fbe8cb'


def ear(k, M, s=1.):
    k.lathe([(.075, 0), (.066, .03), (.036, .085), (.008, .125), (0, .127)], seg=18, M=M @ Matrix.Diagonal((s, s * .55, s, 1)), mat='felt', col=FUR)
    k.lathe([(.05, 0), (.028, .06), (.004, .1), (0, .1)], seg=14, M=M @ Matrix.Translation((0, -.022, .006)) @ Matrix.Diagonal((s, s * .5, s, 1)), mat='pink')


def head(asleep):
    """Centred on the head, looking along -y."""
    d = Kit('')
    d.ball(.2, s=(1.08, .94, .92), seg=24).ball(.1, (0, -.13, -.055), s=(1.15, .8, .75), seg=18)
    for s in (-1, 1):
        d.ball(.1, (s * .11, -.06, -.05), s=(1, 1, .85), seg=16)
    def paint(c):
        muzzle = step(-(c.y + .1), 0, .035) * step(-c.z, -.005, .03)
        crown = step(c.z, .07, .1) * (abs(math.sin(c.x * 42)) > .62) * (c.y < .06)
        side = step(abs(c.x), .15, .17) * (abs(math.sin(c.z * 40 + 1)) > .72) * step(c.y, -.1, -.02)
        return mix(mix(FUR, DARK, max(crown, side) * .9), CREAM, muzzle)
    k = Kit('')
    k.mesh(fuse(d, .013, 7, 1500), mat='felt', col=paint)
    for s in (-1, 1):
        ear(k, place((s * .115, .01, .125), (-8, s * 20, s * -14)))
        for i in range(3):
            k.tube([(s * .075, -.2, -.05 - i * .016), (s * .19, -.235, -.035 - i * .03), (s * .29, -.215, -.04 - i * .045)], lambda t: .0032 * (1.1 - t), 'cream', 4, 3)
    k.ball(.023, (0, -.213, -.022), 'pink', (1.15, .6, .75), seg=14, col='#d9686a')
    for s in (-1, 1):
        k.tube([(0, -.212, -.042), (s * .016, -.21, -.066), (s * .044, -.198, -.06)], .0045, 'ink', 6, 4)
        if asleep:
            k.tube([(s * .062, -.186, .028), (s * .088, -.184, .012), (s * .116, -.166, .026)], .006, 'ink', 6, 5)
    return k


def sleeper():
    d, R = Kit(''), .33
    for i in range(23):
        t = i / 22
        a = math.radians(-60 + 262 * t)
        q = .17 + .1 * math.sin(math.pi * min(1, .16 + t * .8)) ** .8 + .03 * step(t, .5, .8)
        d.ball(q, (R * math.cos(a), R * math.sin(a) * .9, q * .84), s=(1, 1, .92), seg=16)
    d.ball(.19, (.02, .02, .13), s=(1.2, 1.2, .8), seg=16)
    for x, y, a in ((.14, -.42, 78), (.02, -.4, 100)):  # Front paws under the chin
        d.ball(.075, (x, y, .065), s=(1.7, .9, .8), r=(0, 0, a - 90), seg=14)
    def paint(c):
        a = math.degrees(math.atan2(c.y, c.x))
        out = Vector((c.x, c.y)).length
        band = abs((a + 400) % 24 - 12) < 3.6 + 2.2 * math.sin(c.z * 9) and c.z > .16 + .05 * math.sin(a * .13)
        belly = step(.2 - out, 0, .08) * step(.3 - c.z, 0, .1)
        paw = step(-c.y, .43, .47) * step(.13 - c.z, 0, .03) * (abs(c.x - .08) < .2)
        return mix(mix(FUR, DARK, .85 if band else 0), CREAM, max(belly, paw))
    k = Kit('cat_sleep')
    k.mesh(fuse(d, .02, 9, 2600), mat='felt', col=paint)
    # Tail comes round the front to the nose
    P = [(-.4, .22, .13), (-.6, .0, .1), (-.55, -.3, .085), (-.33, -.5, .08), (-.08, -.56, .085), (.1, -.545, .1)]
    k.tube(P, lambda t: (.078 - .012 * t) * (1 - min(1, max(0, (t - .84) / .16)) ** 2.4) ** .5 + .0005, 'felt', 10, 8, col=lambda c: CREAM if c.x > -.04 else DARK if abs((c.x * .8 - c.y) * 7 % 1 - .5) < .2 else FUR)
    h = head(True)
    M = place((.27, -.33, .2), (8, 14, 34))
    n = len(k.v)
    k.v += [tuple(M @ Vector(v)) for v in h.v]
    k.f += [[i + n for i in f] for f in h.f]
    k.col += h.col
    k.mat += h.mat
    k.uv += h.uv
    k.tag += h.tag
    k.done(at=(-1.42, -1.25, .05), turn=6)


def walker():
    """Standing at the origin, facing -y. The site moves the parts."""
    d = Kit('')
    d.ball(.19, (0, -.2, .43), s=(.92, 1.1, 1), seg=20).ball(.185, (0, 0, .43), s=(.95, 1.4, .95), seg=20).ball(.2, (0, .24, .43), s=(.98, 1.1, 1), seg=20).ball(.13, (0, -.34, .5), s=(.9, 1, 1), seg=16)
    for s in (-1, 1):
        d.ball(.11, (s * .09, .27, .36), s=(.75, 1.2, 1.2), seg=14).ball(.09, (s * .085, -.24, .34), s=(.8, 1, 1.2), seg=14)
    def paint(c):
        band = abs((c.y + 2) % .13 - .065) < .019 + .012 * math.sin(c.z * 14) and c.z > .4 + .04 * math.sin(c.y * 21)
        belly = step(.33 - c.z, 0, .06)
        chest = step(-c.y, .36, .42) * step(.5 - c.z, 0, .06)
        return mix(mix(FUR, DARK, .85 if band else 0), CREAM, max(belly, chest))
    k = Kit('cat_body')
    k.mesh(fuse(d, .02, 9, 2400), mat='felt', col=paint)
    k.done(bake=False)
    h = head(False)
    h.name = 'cat_head'
    h.done(at=(0, -.44, .66), bake=False)
    k = Kit('cat_eyes')
    for s in (-1, 1):
        k.ball(.043, (s * .082, -.163, .02), 'yellow', (1, .55, 1.05), (0, 0, s * 22), 14, col='#f4c94f').ball(.03, (s * .084, -.176, .02), 'ink', (.72, .5, 1.12), (0, 0, s * 22), 16, col='#140a0e').ball(.009, (s * .075, -.194, .037), 'white', seg=8)
    k.done(at=(0, -.44, .66), bake=False)
    k = Kit('cat_lids')
    for s in (-1, 1):
        k.ball(.047, (s * .082, -.162, .02), 'felt', (1.04, .58, 1.06), (0, 0, s * 22), 18, col=FUR)
        k.tube([(s * .05, -.19, .012), (s * .084, -.194, .0), (s * .118, -.176, .01)], .005, 'ink', 6, 4)
    k.done(at=(0, -.44, .66), bake=False)
    for n, x, y, front in (('fl', -.095, -.25, 1), ('fr', .095, -.25, 1), ('bl', -.1, .27, 0), ('br', .1, .27, 0)):
        k = Kit('cat_leg_' + n)
        if front:
            k.tube([(0, 0, .02), (0, .005, -.12), (0, -.005, -.26), (0, -.012, -.33)], lambda t: .072 - .024 * min(1, t * 1.3), 'felt', 14, 5, col=lambda c: CREAM if c.z < -.25 else DARK if abs((c.z + 2) % .075 - .037) < .012 else FUR)
        else:
            k.tube([(0, 0, .02), (0, -.03, -.1), (0, .05, -.2), (0, .02, -.33)], lambda t: .092 - .046 * min(1, t * 1.5), 'felt', 14, 5, col=lambda c: CREAM if c.z < -.26 else DARK if abs((c.z + 2) % .075 - .037) < .012 else FUR)
        k.ball(.056, (0, -.035, -.325), 'felt', (.95, 1.3, .72), seg=16, col=CREAM)
        for t in (-.02, .02):
            k.tube([(t, -.1, -.325), (t, -.107, -.34)], .0035, 'felt', 5, 2, col='#c98f62')
        k.done(at=(x, y, .365), bake=False)


def cat():
    sleeper()
    walker()
