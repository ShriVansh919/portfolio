"""Paints the snake that eats its own tail, for the old poster.

All of its light comes from the black sun in the middle, so the picture still looks right while it turns.
Usage: snake.py [size]"""
import os
import sys

import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'room')
TAU = np.pi * 2
R = .665  # From the middle of the picture to the middle of the body
GROUND = np.array([.030, .0085, .0125])


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def line(x, pts):
    """A soft curve through points."""
    px, py = np.array(pts, 'f').T
    q = np.linspace(px[0], px[-1], 400)
    y = np.interp(q, px, py)
    for _ in range(3):
        y = np.convolve(np.pad(y, 9, 'edge'), np.ones(19) / 19, 'valid')
    return np.interp(x, q, y)


def outline(pts, x, y):
    """Signed distance to a closed shape, positive inside."""
    P = np.array(pts, 'f')
    best, inside = np.full(x.shape, 9., 'f'), np.zeros(x.shape, bool)
    for a, b in zip(P, np.roll(P, -1, 0)):
        ex, ey = b - a
        t = np.clip(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey + 1e-12), 0, 1)
        best = np.minimum(best, np.hypot(x - a[0] - t * ex, y - a[1] - t * ey))
        inside ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    return np.where(inside, best, -best)


def puff(d, soft):
    """Turns a distance into a rounded height."""
    k = np.clip(d / soft, 0, 1)
    return np.sqrt(1 - (1 - k) ** 2) * soft


def lattice(p, q):
    """Diamond cells. Gives the distance to the edge, how far along the scale we are, and a number for each cell."""
    a, b = p + q, p - q
    ia, ib = np.floor(a), np.floor(b)
    fa, fb = a - ia, b - ib
    edge = np.minimum(np.minimum(fa, 1 - fa), np.minimum(fb, 1 - fb))
    return edge, (fa + fb) / 2, fa - fb, ia, ib


def paint(n):
    y, x = np.mgrid[1 - 1 / n:-1 + 1 / n:n * 1j, -1 + 1 / n:1 - 1 / n:n * 1j].astype('f')
    r, phi = np.hypot(x, y), np.arctan2(x, y) % TAU  # Clockwise from the top
    d, s = r - R, phi / TAU
    H, tone, keep = np.zeros_like(r), np.zeros_like(r), np.zeros_like(r)

    # ---------- Body ----------
    q = np.linspace(0, 1, 4001)
    wide = line(q, [(0, .082), (.05, .088), (.16, .112), (.36, .126), (.55, .112), (.74, .078), (.88, .048), (.97, .031), (1, .027)])
    run = np.concatenate([[0], np.cumsum((1 / wide[1:] + 1 / wide[:-1]) / 2) / 4000 * TAU * R])
    w, u = np.interp(s, q, wide), np.interp(s, q, run)  # u counts scales, so they shrink with the body
    k = np.clip(d / w, -1, 1)
    body = np.abs(d) < w
    round_ = np.sqrt(1 - k * k)
    a = np.arcsin(k)
    p, v = u * 3.05, a * 2.75
    edge, along, across, ia, ib = lattice(p, v)
    lift = smooth(edge, 0, .16)
    scale = lift * (.55 + .75 * along) + .3 * np.exp(-(across / .085) ** 2) * smooth(along, .12, .4) * (1 - smooth(along, .72, .95))
    # The belly shows along the inside: broad plates instead of scales
    belly = 1 - smooth(k, -.8, -.66)
    f = (u * 3.05 + .22 * np.cos(a * 2)) % 1
    plate = smooth(f, 0, .12) * (1.25 - .55 * f)
    H = np.where(body, w * round_ * 1.15 + w * .125 * (scale * (1 - belly) + plate * belly * .9) * smooth(round_, .02, .35), H)
    # Dark diamonds down the back, each with a pale edge
    m = (p / 10.5) % 1 - .5
    mark = np.abs(m) * 2.25 + np.abs(k - .12) * 1.18
    blot = 1 - smooth(mark, .66, .74)
    rim = np.exp(-((mark - .82) / .07) ** 2)
    heart = 1 - smooth(mark, .2, .3)
    speck = ((np.sin(ia * 12.9898 + ib * 78.233) * 43758.5453) % 1)
    body_tone = .5 + .13 * (speck - .5) - .37 * blot + .42 * rim + .3 * heart
    body_tone = body_tone * (1 - belly) + .74 * belly
    tone = np.where(body, body_tone, tone)
    keep = np.maximum(keep, smooth(w - np.abs(d), 0, .004))

    # ---------- Head, seen from the side. e runs forward from the neck, d outward. ----------
    e = ((TAU - phi) % TAU) * R
    near = (e < .56) & (np.abs(d) < .24)
    x0, y0 = e, d
    back = (phi * R < .12) & (np.abs(d) < .24)
    x0 = np.where(back, -phi * R, x0)
    near |= back
    X, Y = x0[near], y0[near]
    skull = [(-.07, .083), (-.02, .088), (.03, .106), (.075, .132), (.12, .150), (.165, .153), (.205, .144), (.25, .124), (.30, .105), (.35, .092), (.395, .076), (.422, .052), (.430, .024), (.418, .004), (.395, -.004), (.36, .003), (.32, .012), (.27, .010), (.22, -.004), (.17, -.022), (.12, -.036), (.07, -.045), (.0, -.03), (-.07, -.01)]
    jaw = [(-.07, .02), (.0, .0), (.06, -.036), (.115, -.050), (.165, -.062), (.215, -.076), (.27, -.082), (.325, -.080), (.372, -.074), (.392, -.084), (.388, -.102), (.35, -.120), (.29, -.131), (.22, -.135), (.15, -.134), (.09, -.122), (.03, -.100), (-.02, -.088), (-.07, -.083)]
    def soft(pts, sub=5):
        P, out = np.array(pts, 'f'), []
        for i in range(len(P)):
            A, B, C, D = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]
            for j in range(sub):
                t = j / sub
                out.append(.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t ** 3))
        return out
    ds, dj = outline(soft(skull), X, Y), outline(soft(jaw), X, Y)
    h, t, o = H[near].copy(), tone[near].copy(), keep[near].copy()
    neck = smooth(X, -.07, .02)  # The head grows out of the body
    # The tail goes in between the jaws, into the dark
    throat = np.clip(smooth(X, .30, .15), 0, 1) * (X > 0)
    h = np.where((X > .05), h * (1 - .55 * throat), h)
    t = np.where((X > .05), t * (1 - .94 * throat), t)
    hollow = outline(soft([(.1, -.02), (.2, .0), (.3, .02), (.4, .01), (.385, -.075), (.3, -.085), (.2, -.08), (.12, -.055)], 4), X, Y) > 0
    t = np.where(hollow & (o < .5), 0, t)
    o = np.where(hollow, np.maximum(o, smooth(X, .4, .3)), o)

    def part(dist, height, shade, h, t, o):
        on = smooth(dist, 0, .0045)
        blend = on * np.where(X < .02, neck, 1)
        return h * (1 - blend) + height * blend, t * (1 - blend) + shade * blend, np.maximum(o, on)
    # Small scales at the back of the head, larger ones towards the nose
    size = np.interp(X, [-.07, .1, .25, .42], [34, 33, 26, 23])
    e2, al, ac, i2, j2 = lattice(X * size * .82, Y * size)
    grain = smooth(e2, 0, .2) * (.7 + .5 * (1 - al))
    sp = (np.sin(i2 * 12.9898 + j2 * 78.233) * 43758.5453) % 1
    # Lower jaw first, the upper one lies over it
    lip = np.abs((X * 26 + .2) % 1 - .5) * 2
    hj = puff(dj, .046) * 1.2 + .0052 * grain * smooth(dj, .008, .02)
    tj = .60 + .12 * (sp - .5) + .12 * smooth(dj, .02, .004)
    row = (dj < .024) & (Y > -.1) & (X > .1)
    hj = np.where(row, hj - .004 * smooth(lip, .86, 1), hj)
    h, t, o = part(dj, hj, tj, h, t, o)
    hs = puff(ds, .078) * 1.3 + .0062 * grain * smooth(ds, .012, .03) * smooth(X, .44, .30)
    ts = .54 + .14 * (sp - .5)
    # Lip plates along the upper jaw
    low = line(X, [(-.07, -.01), (.0, -.03), (.07, -.045), (.12, -.036), (.17, -.022), (.22, -.004), (.27, .010), (.32, .012), (.36, .003), (.395, -.004), (.43, .01)])
    band = smooth(Y - low, .034, .029) * (X > .06)
    seam = smooth(np.abs((X * 27) % 1 - .5) * 2, .84, .98)
    hs = hs - .0045 * seam * band - .004 * np.exp(-((Y - low - .032) / .0026) ** 2) * (X > .06)
    ts = ts * (1 - band) + (.78 - .2 * seam) * band
    # A dark stripe from the nose through the eye to the neck, and a heavy brow over it
    ex, ey = .228, .070
    mid = line(X, [(-.07, .03), (.05, .035), (.14, .052), (.228, .070), (.30, .060), (.43, .040)])
    stripe = np.exp(-((Y - mid) / line(X, [(-.07, .035), (.1, .036), (.2, .026), (.3, .017), (.43, .008)])) ** 4)
    ts = ts * (1 - .86 * stripe * (1 - band)) + 0
    edge2 = np.exp(-((np.abs(Y - mid) - line(X, [(-.07, .040), (.1, .041), (.2, .031), (.3, .021), (.43, .012)])) / .0042) ** 2)
    ts += .34 * edge2 * (1 - band) * smooth(X, .42, .34)
    brow = outline(soft([(.135, .098), (.19, .116), (.245, .106), (.285, .084), (.292, .074), (.262, .083), (.225, .094), (.18, .099)], 4), X, Y)
    hs += puff(brow, .012) * 1.5
    ts = np.where(brow > 0, .82, ts)
    h, t, o = part(ds, hs, ts, h, t, o)
    # Nostril and the pit in front of the eye
    for cx, cy, q_ in ((.392, .046, .0085), (.318, .044, .0075)):
        g = np.exp(-(((X - cx) / q_) ** 2 + ((Y - cy) / (q_ * .62)) ** 2))
        t, h = t * (1 - .95 * g), h - .010 * g
    # Fangs, in front of the tail
    bone = np.zeros_like(X)
    for x1, y1, ln, wd in ((.374, .006, .074, .0105), (.345, .012, .052, .0085), (.31, .015, .026, .006), (.285, .013, .022, .0055), (.26, .010, .019, .005)):
        c = (y1 - Y) / ln
        wdt = wd * np.clip(1 - c, 0, 1) ** .72
        dx = np.abs(X - x1 + .024 * c * c * (ln / .06))
        g = smooth(wdt - dx, 0, .0022) * (c > 0) * (c < 1)
        bone = np.maximum(bone, g)
        h = h * (1 - g) + (.05 + np.sqrt(np.clip(1 - (dx / np.maximum(wdt, 1e-4)) ** 2, 0, 1)) * .012) * g
    o = np.maximum(o, bone)
    # The eye
    de = np.hypot((X - ex) / 1.12, Y - ey + .0)
    lid = Y < ey + .0145 - (X - ex) * .42
    eye = smooth(.0245 - de, 0, .002) * lid
    H[near], tone[near], keep[near] = h, t, o

    # ---------- Light ----------
    px = 2 / n
    gy, gx = np.gradient(H, px)
    gy = -gy
    nz = 1 / np.sqrt(1 + gx * gx + gy * gy)
    nx, ny = -gx * nz, -gy * nz
    tox, toy = -x / np.maximum(r, 1e-4), -y / np.maximum(r, 1e-4)
    L = np.array([.80, .60])  # Towards the middle, and up
    lit = np.clip((nx * tox + ny * toy) * L[0] + nz * L[1], 0, 1)
    hx, hy, hz = tox * L[0], toy * L[0], L[1] + 1
    ln = np.sqrt(hx * hx + hy * hy + hz * hz)
    shine = np.clip((nx * hx + ny * hy + nz * hz) / ln, 0, 1) ** 38
    rimlight = np.clip(-(nx * tox + ny * toy), 0, 1) ** 2.2 * (1 - nz)  # A last red light on the far side
    ink, rust, gold, pale = (np.array(c) for c in ((.010, .003, .005), (.165, .034, .018), (.62, .29, .085), (.98, .74, .39)))
    T = tone[..., None]
    skin = np.where(T < .35, ink + (rust - ink) * (T / .35), np.where(T < .68, rust + (gold - rust) * ((T - .35) / .33), gold + (pale - gold) * np.clip((T - .68) / .4, 0, 1)))
    c = skin * (lit ** 1.25)[..., None] * 1.5 + pale * (shine * (.10 + .55 * np.clip(tone, 0, 1)))[..., None] + np.array([.34, .035, .02]) * (rimlight * 1.1)[..., None]
    if bone.any():
        full = np.zeros_like(r)
        full[near] = bone
        c = c * (1 - full[..., None]) + (np.array([1., .86, .62]) * (.25 + .9 * lit[..., None])) * full[..., None]
    # Eye: a coal with a slit in it
    E, D = np.zeros_like(r), np.full_like(r, 9.)
    E[near], D[near] = eye, de
    XX = np.where(back, -phi * R, e)
    slit = smooth(np.abs(XX - ex) - .0052 * np.sqrt(np.clip(1 - ((d - ey) / .024) ** 2, 0, 1)), 0, .0018)
    coal = np.array([1.0, .19, .03]) * 1.25 * (1 - smooth(D, .004, .026) * .72)[..., None] + np.array([1., .62, .16]) * np.exp(-(D / .011) ** 2)[..., None] * .55
    coal = coal * slit[..., None] + .9 * np.exp(-(((XX - ex + .007) / .0032) ** 2 + ((d - ey - .009) / .0032) ** 2))[..., None]
    c = c * (1 - E[..., None]) + coal * E[..., None]
    halo = np.exp(-(D / .040) ** 2) * (1 - E)
    c += (np.array([.55, .06, .012]) * (halo * .5 * keep)[..., None])

    # ---------- The black sun ----------
    sun = .195
    rays = np.zeros_like(r)
    rnd = np.random.default_rng(7)
    ang = np.arctan2(x, y)
    for i in range(46):
        at, wd, ln_ = i / 46 * TAU + rnd.normal(0, .035), rnd.uniform(.010, .034), rnd.uniform(.05, .21)
        da = np.abs((ang - at + np.pi) % TAU - np.pi)
        rays = np.maximum(rays, np.exp(-(da / wd) ** 2) * np.exp(-np.clip(r - sun, 0, 9) / ln_) * rnd.uniform(.35, 1))
    out = np.clip(r - sun, 0, 9)
    ring = np.exp(-(np.abs(r - sun) / .0052) ** 1.4)
    glow = np.exp(-out / .030) * .62 + np.exp(-out / .13) * .20 + rays * .30 * np.exp(-out / .16)
    beyond = smooth(r, sun - .002, sun + .002)
    fade = 1 - smooth(r, .80, .985)
    air = GROUND + (np.array([.98, .33, .085]) * (glow * beyond)[..., None] + np.array([1., .80, .48]) * (ring * .95)[..., None]) * fade[..., None]
    air = air * (.22 + .78 * beyond[..., None])
    # The body throws a shadow outwards, away from the light
    gap = np.clip(r - R - w * .75, 0, 1)
    air *= (1 - .55 * np.exp(-gap / .07) * (r > R) * (np.abs(d) > w * .6))[..., None] * 1.
    K = np.clip(keep, 0, 1)[..., None]
    img = air * (1 - K) + c * K
    # Old paper: fine grain, and it returns to plain ground at the rim
    noise = rnd.normal(0, 1, (n // 2, n // 2)).astype('f').repeat(2, 0).repeat(2, 1)[:n, :n]
    img = img * (1 + .055 * noise[..., None])
    out_ = smooth(r, .93, .995)[..., None]
    img = img * (1 - out_) + GROUND * out_
    return np.clip(img, 0, 1)


if __name__ == '__main__':
    size = int(sys.argv[1]) if len(sys.argv) > 1 else 1024
    img = paint(size * 2).reshape(size, 2, size, 2, 3).mean((1, 3))
    rim = round(size * .065)  # the snake fills more of the paper
    img = img[rim:-rim, rim:-rim]
    srgb = np.where(img < .0031308, img * 12.92, 1.055 * np.maximum(img, 1e-9) ** (1 / 2.4) - .055)
    pic = Image.fromarray((srgb * 255 + .5).astype('u1'))
    for px, name in ((size, 'snake'), (size // 2, 'snake-s')):
        q = pic.resize((px, px), Image.LANCZOS)
        q.save(f'{OUT}/{name}.avif', quality=62, speed=2)
        if px != size:
            q.save(f'{OUT}/snake.jpg', quality=84, optimize=True)
        print(name, px, os.path.getsize(f'{OUT}/{name}.avif') // 1024, 'KB')
    if len(sys.argv) > 2:
        pic.save(sys.argv[2])
