"""Small things."""
from kit import *
from shell import ANCHORS, X0, X1, Y0, Y1

DECALS = Kit('map_decals')  # Little printed things. They share one picture, 4 cells by 4.
CELLS = ANCHORS['decals'] = []


def decal(name, w, h, p, r=(0, 0, 0), at=(0, 0, 0), turn=0):
    i = CELLS.index(name) if name in CELLS else len(CELLS)
    if i == len(CELLS):
        CELLS.append(name)
    n, m, M = len(DECALS.v), len(DECALS.uv), place(at, (0, 0, turn))
    DECALS.quad(w, h, p, r)
    DECALS.v[n:] = [tuple(M @ Vector(v)) for v in DECALS.v[n:]]
    DECALS.uv[m:] = [((i % 4 + .02 + u * .96) / 4, 1 - (i // 4 + .98 - v * .96) / 4) for u, v in DECALS.uv[m:]]


KEYS = [
    ('Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace', [1] * 13 + [2]),
    ('Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash', [1.5] + [1] * 12 + [1.5]),
    ('CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter', [1.75] + [1] * 11 + [2.25]),
    ('ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight', [2.25] + [1] * 10 + [2.75]),
    ('ControlLeft MetaLeft AltLeft Space AltRight MetaRight ContextMenu ControlRight', [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]),
]


def computer():
    at = dict(at=(1.15, 3.17, 1.68))
    k = Kit('monitor')
    k.slab(rrect(.74, .42, .06), .026, mat='charcoal', b=.01)
    k.box((.17, .06, .66), (0, .1, .34), 'charcoal', (-4, 0, 0), b=.02)
    k.box((2.36, .06, 1.37), (0, 0, .86), 'ink', b=.026, seg=3)
    k.box((1.5, .1, .8), (0, .06, .86), 'charcoal', b=.045, seg=3)
    k.box((.24, .06, .06), (0, -.005, 1.575), 'ink', b=.02)
    k.cyl(.018, .01, (0, -.034, 1.575), 'steel', (90, 0, 0), seg=10, b=0)
    k.done(**at)
    k = Kit('map_screen')
    k.quad(2.27, 1.277, (0, -.0315, .872), col='#2a0d1c')
    k.done(bake=False, **at)

    at, U, names, i = dict(at=(1.13, 2.4, 1.517), tilt=(5, 0)), .0865, [], 0
    k = Kit('keyboard')
    k.box((15 * U + .09, 5 * U + .1, .05), (0, 0, .04), 'coral_p', b=.022, seg=3)
    k.box((15 * U + .02, 5 * U + .03, .02), (0, 0, .06), 'ink', b=.006)
    k.tube([(.3, .26, .04), (.32, .42, .0), (.2, .62, -.05), (.0, .8, -.1)], .012, 'coral_p', 6, 5)
    k.done(**at)
    k = Kit('keys')
    for r, (codes, widths) in enumerate(KEYS):
        x = -7.5
        for code, w in zip(codes.split(), widths):
            c = '#e8743d' if code in ('Enter', 'Backquote') else '#7a2338' if w not in (1, 6.25) else '#fbeed6'
            h, taper = .05 - .004 * abs(r - 2.4), lambda v: Vector((v.x - math.copysign(.011, v.x) * (v.z > .0), v.y - math.copysign(.011, v.y) * (v.z > 0) + (.004 if v.z > 0 else 0), v.z))
            k.box((w * U - .008, U - .008, h), ((x + w / 2) * U, (2 - r) * U, .068 + h / 2), 'cream', b=.009, seg=1, col=c, warp=taper, tag=i)
            names.append(code)
            x += w
            i += 1
    k.done(**at)
    ANCHORS['keys'] = names

    k = Kit('mouse')
    k.cushion((.19, .32, .15), (0, 0, .045), 'cream', e=.72, ez=.62, seg=18, warp=lambda c: Vector((c.x * (1 - .5 * c.y), c.y, max(c.z, -.045) * (1 + .7 * c.y))))
    k.cyl(.026, .022, (.011, -.085, .09), 'coral_p', (0, -90, 0), seg=18, b=.005)
    k.done(at=(2.1, 2.4, 1.518), turn=-6, loose=True)

    d = Kit('')
    d.ball(.15, (0, .02, .11), s=(.92, 1.2, .78), seg=20).ball(.105, (0, -.1, .3), seg=18).ball(.07, (0, .19, .2), s=(.8, 1.3, .7), r=(35, 0, 0), seg=14)
    for s in (-1, 1):
        d.ball(.08, (s * .11, .05, .14), s=(.5, 1.2, .75), r=(12, 0, 0), seg=14)
    k = Kit('duck')
    k.mesh(fuse(d, .014, 6, 800), mat='yellow')
    k.cushion((.1, .09, .035), (0, -.215, .29), 'coral_p', e=.8, seg=16).cushion((.085, .07, .02), (0, -.2, .27), 'coral_p', e=.8, seg=14)
    for s in (-1, 1):
        k.ball(.016, (s * .05, -.185, .335), 'ink', seg=10)
    k.done(at=(2.66, 3.1, 1.5), turn=24)

    # Phone on its stand
    k, lean = Kit('phone'), -14
    k.slab(rrect(.4, .36, .05), .03, (0, .06, 0), 'brass', b=.01)
    k.box((.2, .03, .56), (0, .11, .28), 'brass', (lean, 0, 0), b=.012)
    k.box((.36, .1, .03), (0, -.03, .07), 'brass', (lean, 0, 0), b=.01)
    k.box((.46, .05, .94), (0, .055, .56), 'ink', (lean, 0, 0), b=.024, seg=4)
    k.box((.012, .02, .1), (.233, .04, .66), 'steel', (lean, 0, 0), b=.004)
    k.done(at=(-.1, 2.38, 1.5), turn=17)
    k = Kit('map_phone')
    M = place((0, .055, .56), (lean, 0, 0)) @ place((0, -.0262, 0))
    k.quad(.425, .9, col='#5a7a4a')
    k.v = [tuple(M @ Vector(v)) for v in k.v]
    k.done(at=(-.1, 2.38, 1.5), turn=17, bake=False)

    # Lamp
    A = (3.0, 3.2, 1.5)
    k = Kit('lamp')
    k.lathe([(0, 0), (.2, 0), (.205, .015), (.19, .035), (.05, .05), (.03, .07), (0, .07)], mat='brass', seg=28)
    P, Q, R = (0, 0, .06), (.16, .1, .82), (-.42, -.1, 1.36)
    k.rod(P, Q, .017).rod(Q, R, .015)
    for p in (Q, R):
        k.cyl(.04, .07, (p[0], p[1] - .035, p[2]), 'coral_p', (-90, 0, 0), seg=22)
    k.done(at=A)
    k = Kit('lamp_head')
    head = (14, -16, 0)
    k.lathe([(0, .17), (.05, .168), (.07, .155), (.085, .12), (.12, .085), (.175, .03), (.22, -.05), (.246, -.14), (.25, -.155), (.24, -.155), (.21, -.05), (.16, .02), (.1, .07), (0, .09)], mat='coral_p', seg=32)
    k.cyl(.03, .07, (0, 0, .15), 'brass', seg=18)
    k.done(at=(A[0] + R[0], A[1] + R[1], A[2] + R[2] - .16), tilt=head[:2])
    k = Kit('glow_lamp')
    k.ball(.075, (0, 0, -.03), 'yellow', s=(1, 1, 1.2), seg=12)
    k.done(at=(A[0] + R[0], A[1] + R[1], A[2] + R[2] - .16), tilt=head[:2], bake=False)

    # Tea in a cutting glass, with biscuits
    k = Kit('chai')
    rib = lambda c: Vector((c.x, c.y, c.z)) * 1 if c.z < .02 or c.z > .17 else Vector((c.x * (1 + .035 * math.cos(math.atan2(c.y, c.x) * 12)), c.y * (1 + .035 * math.cos(math.atan2(c.y, c.x) * 12)), c.z))
    k.lathe([(0, 0), (.062, 0), (.07, .012), (.072, .05), (.08, .1), (.088, .15), (.094, .18), (.097, .225), (.09, .225), (.085, .19), (0, .19)], mat='white', seg=36, warp=rib, col=lambda c: '#c47a3c' if c.z < .182 and c.xy.length > .01 or c.xy.length < .086 and c.z > .18 else '#f3dcc0')
    k.lathe([(0, 0), (.13, 0), (.14, .008), (.13, .016), (0, .016)], (0, 0, -.017), 'walnut_d', seg=24)
    for i, (x, y, z, a) in enumerate(((.2, -.05, -.006, 24), (.215, -.03, .018, 47))):
        k.box((.15, .1, .022), (x, y, z), 'willow', (0, 0, a), b=.007, col='#dfa55c')
    k.done(at=(2.56, 2.5, 1.518))

def boards():
    # AeroLink: threads on felt
    at = dict(at=(1.35, Y1, 4.03))
    k = Kit('aeroboard')
    k.frame(3.3, 1.26, .1, .12, (0, -.06, 0), 'walnut', b=.02)
    k.quad(3.14, 1.1, (0, -.03, 0), mat='felt', uv=lambda c: (c.x, c.z), col='#4a1328')
    pins = [(-1.36, .30 - i * .12) for i in range(5)]
    for i in range(16):
        x, z = -.5 + (i % 4) * .46 + (i * 29 % 7) * .025, .43 - (i * 37 % 16) / 16 * .82
        if x > .28 and z < -.08:
            x -= .75
        if i > 11:
            x, z = 1.44, .44 - (i - 12) * .13
        pins.append((round(x, 3), round(z, 3)))
    for x, z in pins:
        k.lathe([(0, .055), (.018, .05), (.026, .035), (.02, .02), (.009, .012), (.009, 0)], (x, -.032, z), 'brass', (90, 0, 0), 8)
    k.box((1.06, .1, .36), (.96, -.075, -.33), 'ink', b=.03, seg=3)
    k.box((1.0, .02, .3), (.96, -.124, -.33), 'charcoal', b=.02)
    k.done(**at)
    ANCHORS['pins'] = pins
    ANCHORS['flap'] = [.96, -.136, -.33]
    decal('link', .5, .13, (-1.24, Y1 - .066, 4.03 + .47), (0, 3, 0), at=(1.35 + SHIFT['aeroboard'], 0, 0))

    # CollabBoard
    at = dict(at=(-2.55, Y1, 2.97))
    k = Kit('whiteboard')
    k.frame(2.92, 1.92, .08, .09, (0, -.045, 0), 'oak', b=.018)
    k.box((1.7, .17, .03), (0, -.12, -.96), 'oak', b=.01).box((1.7, .02, .06), (0, -.2, -.945), 'oak', b=.008)
    k.done(**at)
    k = Kit('map_whiteboard')
    k.quad(2.78, 1.78, (0, -.03, 0))
    k.done(**at)
    for i, c in enumerate(('#d3372b', '#2f6f57', '#e8743d', '#5b1730')):
        k = Kit('marker_%d' % i)
        k.rod((-.15, 0, 0), (.06, 0, 0), .024, 'white', seg=8, b=0).rod((.06, 0, 0), (.15, 0, 0), .026, 'white', seg=8, col=c)
        k.done(at=(-2.55 - .62 + i * .34, Y1 - .12 - .01 * (i % 2), 2.97 - .92), turn=(3, -5, 2, 6)[i])
    k = Kit('eraser')
    k.box((.26, .09, .05), (0, 0, .05), 'walnut', b=.014).box((.25, .085, .035), (0, 0, .018), 'felt', b=.006)
    k.done(at=(-2.55 + .68, Y1 - .125, 2.97 - .945))

def sideboard_things():
    Z = 1.15
    k = Kit('printer')
    k.cushion((.98, .72, .38), (0, 0, .2), 'cream', e=.14, ez=.2, seg=32)
    k.cushion((.9, .62, .1), (0, .02, .4), 'cream', e=.14, ez=.4, seg=28, col='#ead4b2')
    k.box((.62, .05, .03), (0, .1, .447), 'ink', b=.006)
    k.box((.6, .02, .09), (0, -.352, .13), 'ink', b=.008)
    k.box((.58, .2, .02), (0, -.42, .09), 'cream', (6, 0, 0), b=.008, col='#ead4b2')
    k.box((.26, .015, .1), (.27, -.355, .28), 'charcoal', (-8, 0, 0), b=.01)
    k.cyl(.03, .02, (-.33, -.352, .29), 'coral_p', (90, 0, 0), seg=14).cyl(.017, .016, (-.23, -.352, .29), 'yellow', (90, 0, 0), seg=10)
    k.box((.66, .03, .46), (0, .26, .6), 'cream', (-16, 0, 0), b=.012, col='#ead4b2')
    for i in range(3):
        k.box((.52, .006, .62), (.004 * i, .24 - i * .008, .64 + .01 * i), 'paper', (-16, 0, 0), b=0)
    k.done(at=(-2.32, 3.06, Z))
    k = Kit('map_sheet')  # Slides out of the printer. Its texture is the resume.
    k.quad(.56, .79, (0, 0, .395), n=10)
    k.done(at=(-2.32, 3.16, Z + .45), tilt=(-10, 0), bake=False)

    # A red letter box, and a paper plane ready to go
    k = Kit('postbox')
    k.lathe([(0, 0), (.2, 0), (.2, .05), (.19, .06), (0, .06)], mat='ink', seg=28)
    k.lathe([(.18, .05), (.18, .52), (.212, .527), (.218, .535), (.22, .55), (.216, .567), (.2, .58), (.188, .592), (.17, .607), (.145, .625), (.115, .642), (.08, .658), (.045, .669), (.02, .674), (0, .676)], mat='red', seg=36)
    k.ring(.182, .008, (0, 0, .47), 'red', seg=28, sides=4)
    k.box((.22, .05, .045), (0, -.165, .43), 'red', b=.012, col='#b52a20').box((.18, .02, .018), (0, -.187, .428), 'ink', b=.003)
    k.cyl(.014, .02, (.09, -.16, .17), 'brass', (90, 0, 0), seg=12)
    k.done(at=(-3.4, 3.12, Z), turn=14)
    decal('post', .2, .14, (0, -.186, .29), at=(-3.4 + SHIFT['postbox'], 3.12, Z), turn=14)
    k = Kit('plane')
    L, w = .52, .2
    for s in (-1, 1):
        bm = bmesh.new()
        q = [bm.verts.new(p) for p in ((0, -L / 2, .03), (s * .018, L / 2, .075), (s * w, L / 2, .1), (0, L / 2, -.02), (s * .13, L / 2, .093))]
        for f in ((0, 2, 1), (0, 1, 3)) if s > 0 else ((0, 1, 2), (0, 3, 1)):
            bm.faces.new([q[i] for i in f])
        k.add(bm, None, 'paper', col='#fff6e4' if s > 0 else '#ffeccf')
    k.done(at=(-3.5, 2.78, Z + .025), turn=52, sharp=10, bake=False)
def cabinet_things():
    Z, x = 1.2, -4.6
    k = Kit('globe_stand')
    k.lathe([(0, 0), (.27, 0), (.285, .02), (.27, .045), (.12, .07), (.05, .1), (.035, .16), (.05, .2), (.03, .25), (0, .25)], mat='brass', seg=28)
    k.tube([(.6 * math.cos(math.radians(a)), 0, .85 + .6 * math.sin(math.radians(a))) for a in np.linspace(66.6, -113.4, 33)], .02, 'brass', 7, 1)
    for s in (-1, 1):
        d = Euler((0, math.radians(23.4), 0)).to_matrix() @ Vector((0, 0, s))
        k.rod(tuple(Vector((0, 0, .85)) + d * .51), tuple(Vector((0, 0, .85)) + d * .64), .016, 'brass', seg=12)
    k.done(at=(x, .36, Z), turn=90)
    ANCHORS['globe'] = [x, Z + .85, -.36, .52]
    # Standing fan
    A, T = (-4.4, -1.24, 0), 62
    k = Kit('fan')
    k.lathe([(0, 0), (.32, 0), (.33, .02), (.3, .05), (.08, .08), (.045, .12), (0, .12)], mat='coral_p', seg=30)
    k.rod((0, 0, .08), (0, 0, 1.2), .026, 'steel').rod((0, 0, 1.1), (0, 0, 1.75), .018, 'steel').cyl(.04, .1, (0, 0, 1.12), 'coral_p', seg=20)
    k.done(at=A, turn=T)
    H = (A[0], A[1], 1.86)
    k = Kit('fan_head')
    k.cyl(.1, .3, (0, .3, 0), 'coral_p', (90, 0, 0), top=.085, b=.035, seg=28).box((.06, .08, .16), (0, .1, -.09), 'coral_p', b=.02)
    for y, q in ((-.07, 1), (.06, 1), (-.005, 1.02)):
        k.ring(.44 * q, .01, (0, y, 0), 'steel', (90, 0, 0), seg=32, sides=5)
    for s, y in ((-1, -.125), (1, .1)):
        k.ring(.22, .006, (0, y, 0), 'steel', (90, 0, 0), seg=20, sides=3)
        for i in range(18):
            a = i / 18 * TAU
            c, q = math.cos(a), math.sin(a)
            k.tube([(c * .06, y + s * .012, q * .06), (c * .22, y, q * .22), (c * .37, y - s * .02, q * .37), (c * .44, s * .06 - .005, q * .44)], .0062, 'steel', 3, 1)
    k.lathe([(0, .02), (.05, .018), (.065, 0), (0, 0)], (0, -.137, 0), 'coral_p', (90, 0, 0), 24)
    k.done(at=H, turn=T, tilt=(4, 0))
    k = Kit('fan_blades')
    for i in range(3):
        def blade(u, v, a=i * TAU / 3):
            q, t = .05 + v * .34, a + (u - .5) * (1.5 * math.sin(math.pi * min(1, .25 + v * .72)) + .1) + v * .5
            return (math.cos(t) * q, -.012 + (u - .5) * .12 * (1 - v * .4), math.sin(t) * q)
        k.sheet(blade, 5, 5, 'mustard', thick=.008, col='#f2b557')
    k.cyl(.055, .07, (0, .03, 0), 'coral_p', (90, 0, 0), seg=16)
    k.done(at=H, turn=T, tilt=(4, 0), loose=True)


def corner():
    # Television and console
    A = dict(at=(-4.64, -3.08, .62), turn=88)
    k, W, D, Z = Kit('tv'), 1.12, .72, .92
    k.cushion((W, D, Z), (0, .02, Z / 2 + .05), 'coral_p', e=.13, ez=.14, seg=36, warp=lambda c: Vector((c.x * (1 - .12 * step(c.y, .0, .36)), c.y, c.z * (1 - .14 * step(c.y, .0, .36)))))
    k.box((W - .1, .03, Z - .1), (0, -.335, Z / 2 + .05), 'cream', b=.014)
    k.frame(.82, .7, .045, .05, (-.08, -.352, Z / 2 + .06), 'ink', b=.014)
    for z in (.72, .54):
        k.lathe([(0, .05), (.042, .046), (.055, .03), (.055, 0)], (.43, -.35, z), 'brass', (90, 0, 0), 14)
    for i in range(6):
        k.box((.12, .012, .012), (.43, -.352, .2 + i * .034), 'ink', b=.003)
    for s in (-1, 1):
        k.rod((s * .3, -.2, 0), (s * .28, -.18, .09), .03, 'walnut', seg=14).rod((s * .3, .2, 0), (s * .28, .18, .09), .03, 'walnut', seg=14)
        k.rod((s * .03, .05, Z + .05), (s * .34, .1, Z + .62), .008, 'steel', .005, seg=8).ball(.018, (s * .34, .1, Z + .62), 'steel', seg=10)
    k.lathe([(0, 0), (.09, 0), (.08, .04), (0, .05)], (0, .05, Z + .035), 'ink', seg=24)
    k.done(**A)
    k = Kit('map_tv')
    k.quad(.75, .63, (-.08, -.352, Z / 2 + .06), bend=.03, n=8, col='#2a0d1c')
    k.done(bake=False, **A)
    # The old poster. The snake is a round piece of its own, so it can turn.
    wall = dict(at=(X0, -2.8, 3.42), turn=90)
    k = Kit('poster')
    k.frame(1.62, 2.16, .06, .07, (0, -.035, 0), 'walnut_d', b=.012, col='#5a2c1a')
    k.done(**wall)
    k = Kit('map_poster')
    k.quad(1.52, 2.06, (0, -.02, 0))
    k.done(**wall)
    k = Kit('map_snake')
    k.lathe([(0, .024), (.68, .024)][::-1], mat='map', r=(90, 0, 0), seg=64, uv=lambda c: (c.x / 1.36 + .5, c.y / 1.36 + .5))
    k.done(pivot=(0, 0, 0), **wall)


def floor_things():
    # Cricket
    k = Kit('bat')
    k.slab(rrect(.23, 1.06, .05, 5), .075, (0, .0375, .55), 'willow', (90, 0, 0), b=.018, seg=3)
    k.slab([(-.1, -.4), (0, -.46), (.1, -.4), (.03, .36), (-.03, .36)], .05, (0, -.03, .52), 'willow', (90, 0, 0), b=.02, seg=2)
    k.rod((0, 0, 1.02), (0, 0, 1.6), .035, 'coral_p', .032, seg=18)
    k.done(at=(X0 + .35, -1.8, .012), tilt=(-9.6, 2), turn=86)
    k = Kit('ball')
    k.ball(.085, (0, 0, 0), 'red', seg=22, col='#b52a26')
    k.ring(.0855, .005, (0, 0, 0), 'white', (0, 0, 0), seg=28, sides=4)
    k.done(at=(.62, -3.0, .086), tilt=(30, 40), loose=True)

    # On the round table
    T, turn = (2.097, -1.431, .915), 24
    k = Kit('notebook')
    k.box((1.32, .96, .02), (0, 0, .011), 'wine_p', b=.008, col='#a32c4d')
    for s in (-1, 1):
        k.cushion((.625, .9, .06), (s * .325, 0, .046), 'paper', e=.06, ez=.3, seg=20)
    for i in range(17):
        k.ring(.032, .005, (0, -.4 + i * .05, .062), 'brass', (90, 0, 0), seg=10, sides=3)
    k.tube([(.2, .45, .05), (.22, .52, .04), (.23, .62, .004)], .01, 'coral_p', 6, 4)
    k.done(at=T, turn=turn)
    k = Kit('map_notebook')
    def leaf(u, v):
        x = (u - .5) * 1.25
        q = abs(x) / .625
        return (x, (v - .5) * .89, .0775 - .012 * (1 - step(q, 0, .12)) - .004 * step(q, .9, 1))
    k.sheet(leaf, 16, 2, 'map')
    top = max(u for u, v in k.uv)
    k.uv = [(u / top, min(1, v / .89)) for u, v in k.uv]
    k.done(at=T, turn=turn)
    for n, c in (('pencil_a', '#e8743d'), ('pencil_b', '#2f6f57')):
        k = Kit(n)
        k.rod((0, 0, 0), (0, 0, .025), .001, 'ink', .008, seg=6, b=0).rod((0, 0, .025), (0, 0, .11), .008, 'willow', .027, seg=6, b=0).rod((0, 0, .11), (0, 0, .7), .027, 'white', seg=6, col=c, b=.002).rod((0, 0, .7), (0, 0, .75), .028, 'brass', seg=16, b=.004).rod((0, 0, .75), (0, 0, .82), .026, 'pink', seg=16, b=.01)
        k.done(at=(T[0] + (.2 if n[-1] == 'b' else -.4), T[1], T[2] + .08), tilt=(-28, 32), loose=True)
    k = Kit('samosas')
    k.lathe([(0, .012), (.2, .012), (.235, .035), (.25, .036), (.245, .026), (.2, 0), (0, 0)], mat='coral_p', seg=32, col='#2f6f57')
    def samosa(p, a):
        d = Kit('')
        d.lathe([(0, -.01), (.125, 0), (.125, .015), (.02, .17), (0, .175)], seg=3)
        k.mesh(fuse(d, .009, 7, 420), place(p, (0, 0, a)), 'clay', col=lambda c: mix(mix('#c97a2a', '#eebb66', step(c.z, .01, .15)), '#a85a1c', .55 * step(math.sin(c.x * 71 + c.z * 40) * math.sin(c.y * 63 + 1), .55, .95)))
    for p, a in (((-.08, .06, .02), 10), ((.08, .08, .02), 75), ((.0, -.07, .02), 40)):
        samosa(p, a)
    k.lathe([(0, .01), (.05, .01), (.062, .05), (.055, .05), (.048, .035), (0, .035)], (.14, -.07, .012), 'steel', seg=24).cyl(.05, .006, (.14, -.07, .044), 'leaf_l', seg=20, b=0)
    k.done(at=(T[0] + .596, T[1] - .6, .917), turn=20)

    # The tall plant
    at = dict(at=(-4.48, 3.08, 0))
    k = Kit('planter')
    k.lathe([(0, .06), (.24, .06), (.33, .6), (.36, .62), (.36, .68), (.34, .7), (.31, .69), (.3, .6), (0, .6)], mat='white', seg=32, col=lambda c: '#c9502b' if .3 < c.z < .42 and c.xy.length > .2 else '#f8ead0')
    for i in range(3):
        a = i / 3 * TAU + .5
        k.rod((math.cos(a) * .24, math.sin(a) * .24, 0), (math.cos(a) * .2, math.sin(a) * .2, .1), .025, 'walnut', .035)
    k.lathe([(0, .63), (.2, .635), (.31, .62)][::-1], mat='soil', seg=24)
    k.done(**at)
    k = Kit('plant')
    def monstera(M, s, c, flex):
        def f(u, v):
            q = abs(u - .5) * 2
            w = math.sin(math.pi * (.07 + .93 * v) ** .72) ** .75 * (1 - .15 * v) * .52
            cut = max(0, math.sin(v * TAU * 3.1 - q * 1.6)) ** 5 * step(v, .16, .26) * (1 - step(v, .78, .92))
            w *= 1 - .5 * cut * step(q, .35, 1)
            return ((u - .5) * 2 * w * s, (v - .1 * (1 - q) * (v < .1)) * s, -.3 * s * v * v + .11 * s * q * q - .04 * s * math.sin(v * TAU * 3.1) * q)
        k.sheet(f, 6, 26, c, M, vary=.1, sway=flex)
    leaves = 12
    for i in range(leaves):
        a, t = i * 2.399 + .7, i / leaves
        reach, h = .28 + .62 * (1 - t) ** .8 * (.8 + .3 * RND.random()), 1.15 + 1.75 * t + RND.uniform(-.1, .1)
        c, s = math.cos(a), math.sin(a)
        c, s = c * (.55 if c < 0 else .8 if h > 2.1 else .5), (s * .45 if s > 0 else s)  # Leans away from the walls and the letter box.
        tip = (c * reach, s * reach, h)
        k.tube([(c * .05, s * .05, .62), (c * reach * .35, s * reach * .35, h * .72), tip], lambda q: .017 - .007 * q, 'leaf', 5, 3, sway=.25)
        yaw = math.degrees(math.atan2(s, c)) - 90
        monstera(place(tip, (0, 0, yaw)) @ place(r=(18 - 46 * (1 - t), 0, 0)), RND.uniform(.62, .84) * (1 - .25 * t), ('leaf', 'leaf_d', 'leaf_l', 'leaf')[i % 4], .8)
    k.done(sharp=180, two=True, **at)
