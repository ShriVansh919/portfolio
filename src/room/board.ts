/** CollabBoard: draw something and a second pen joins in. */
import * as THREE from 'three';
import { keep } from '../env';
import { make } from '../ui';
import { calm, clamp, coarse, lerp, TAU, V } from './engine';
import { HAND, paper, pill } from './papers';
import type { Room, Stop } from './types';

const W = 1600,
  H = 1024,
  INKS = ['#d3372b', '#2f6f57', '#e8743d', '#5b1730'],
  NAMES = ['Red', 'Green', 'Orange', 'Wine'];
type P = [number, number];
interface Line {
  c: number;
  w: number;
  p: P[];
}
const circle = (x: number, y: number, r: number, from = 0, to = TAU, n = 26): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = lerp(from, to, i / n);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
const along = (...p: P[]): P[] =>
  p.slice(1).flatMap((q, i) => Array.from({ length: 9 }, (_, k): P => [lerp(p[i]![0], q[0], k / 8), lerp(p[i]![1], q[1], k / 8)]));

/** What you drew, roughly, and what a friend would add to it. */
export function answer(p: P[]): { what: string; lines: P[][] } {
  const [x0, y0] = p[0]!,
    [x1, y1] = p[p.length - 1]!;
  let len = 0,
    area = 0,
    ax = 1e9,
    ay = 1e9,
    bx = -1e9,
    by = -1e9;
  p.forEach(([x, y], i) => {
    const [px, py] = p[(i || p.length) - 1]!;
    if (i) len += Math.hypot(x - px, y - py);
    area += px * y - x * py;
    ax = Math.min(ax, x);
    ay = Math.min(ay, y);
    bx = Math.max(bx, x);
    by = Math.max(by, y);
  });
  const w = bx - ax,
    h = by - ay,
    cx = (ax + bx) / 2,
    cy = (ay + by) / 2,
    size = Math.max(w, h),
    gap = Math.hypot(x1 - x0, y1 - y0),
    whole = len + gap,
    round = (4 * Math.PI * Math.abs(area / 2)) / (whole * whole);
  if (size < 26)
    return {
      what: 'dot',
      lines: Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * TAU;
        return along([cx + Math.cos(a) * 26, cy + Math.sin(a) * 26], [cx + Math.cos(a) * 58, cy + Math.sin(a) * 58]);
      }),
    };
  if (gap < size * 0.45 && size > 60) {
    const r = Math.min(w, h) / 2,
      thin = Math.min(w, h) / size;
    if (round > 0.8 && thin > 0.55)
      return {
        what: 'smile',
        lines: [
          circle(cx - r * 0.36, cy - r * 0.22, r * 0.08, 0, TAU, 10),
          circle(cx + r * 0.36, cy - r * 0.22, r * 0.08, 0, TAU, 10),
          circle(cx, cy, r * 0.55, 0.25, Math.PI - 0.25, 18),
        ],
      };
    if (thin > 0.35 && ay > size * 0.45)
      return {
        what: 'house',
        lines: [
          along([ax - w * 0.1, ay], [cx, ay - Math.min(h, w) * 0.6], [bx + w * 0.1, ay]),
          along([cx - w * 0.1, by], [cx - w * 0.1, by - h * 0.45], [cx + w * 0.1, by - h * 0.45], [cx + w * 0.1, by]),
          along(
            [bx - w * 0.3, ay + h * 0.2],
            [bx - w * 0.12, ay + h * 0.2],
            [bx - w * 0.12, ay + h * 0.42],
            [bx - w * 0.3, ay + h * 0.42],
            [bx - w * 0.3, ay + h * 0.2],
          ),
        ],
      };
    return { what: 'heart', lines: [heart(cx, cy, Math.min(w, h) * 0.24)] };
  }
  if (gap > len * 0.93) {
    const a = Math.atan2(y1 - y0, x1 - x0);
    if (Math.abs(Math.sin(a)) > 0.88) {
      const [tx, ty, bY] = y1 < y0 ? [x1, y1, y0] : [x0, y0, y1],
        k = clamp(gap * 0.13, 16, 40);
      return {
        what: 'flower',
        lines: [
          ...Array.from({ length: 5 }, (_, i) =>
            circle(tx + Math.cos(i * 1.257 - 1.57) * k, ty + Math.sin(i * 1.257 - 1.57) * k, k * 0.62, i * 1.257, i * 1.257 + TAU, 14),
          ),
          along([tx, bY - gap * 0.25], [tx + gap * 0.2, bY - gap * 0.45], [tx + gap * 0.04, bY - gap * 0.22]),
        ],
      };
    }
    const l = clamp(len * 0.16, 26, 70);
    return {
      what: 'arrow',
      lines: [
        along(
          [x1 + Math.cos(a + 2.55) * l, y1 + Math.sin(a + 2.55) * l],
          [x1, y1],
          [x1 + Math.cos(a - 2.55) * l, y1 + Math.sin(a - 2.55) * l],
        ),
      ],
    };
  }
  const s = clamp(size * 0.1, 20, 42),
    hx = bx + s * 2.2 < W - 40 ? bx + s * 1.8 : ax - s * 1.8;
  return { what: 'heart', lines: [heart(hx, clamp(ay + s, 70, H - 70), s)] };
}
const heart = (x: number, y: number, s: number): P[] =>
  Array.from({ length: 29 }, (_, i) => {
    const t = Math.PI + (i / 28) * TAU;
    return [
      x + (16 * Math.sin(t) ** 3 * s) / 16,
      y - ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s) / 16,
    ];
  });

export function board(r: Room): Stop {
  const face = r.w.papers.map_whiteboard!,
    sheet = paper(W, H),
    g = sheet.g,
    plate = r.w.things.map_whiteboard!;
  r.w.repaint(plate.children[0] as THREE.Mesh, sheet.map, 0.35);
  face.map.dispose();
  let lines = keep.get<Line[]>('board', []),
    pen = 2,
    now: Line | null = null,
    wait = -1,
    seen = lines.length > 0,
    wiping = 0,
    swatches: HTMLButtonElement[] = [],
    tip: HTMLElement | null = null,
    hoverAt: P | null = null;
  const jobs: { line: Line; done: number }[] = [];
  const stroke = (l: Line, from = 0, to = l.p.length) => {
    g.strokeStyle = INKS[l.c]!;
    g.lineWidth = l.w;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    for (let i = Math.max(1, from); i < to; i++) {
      const a = l.p[i - 1]!,
        b = l.p[i]!,
        z = l.p[i - 2] ?? a;
      g.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2);
      g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      if (i === l.p.length - 1) g.lineTo(b[0], b[1]);
    }
    if (to === 1) {
      g.moveTo(l.p[0]![0], l.p[0]![1]);
      g.lineTo(l.p[0]![0] + 0.1, l.p[0]![1]);
    }
    g.stroke();
  };
  /** What is on the board before anyone draws. */
  function start() {
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, W, H);
    const word = (s: string, x: number, y: number, size: number, c: number, a = 0) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.font = `700 ${size}px ${HAND}`;
      g.fillStyle = INKS[c]!;
      g.textAlign = 'center';
      g.fillText(s, 0, 0);
      g.restore();
    };
    if (seen) return;
    word('idea', 250, 190, 88, 3, -0.03);
    word('build', 700, 200, 88, 3, 0.02);
    word('ship', 1140, 185, 88, 0, -0.03);
    for (const x of [370, 830]) {
      stroke({ c: 2, w: 9, p: along([x + 10, 172], [x + 150, 166]) });
      stroke({ c: 2, w: 9, p: along([x + 118, 140], [x + 154, 166], [x + 122, 194]) });
    }
    stroke({ c: 1, w: 9, p: circle(1420, 165, 62) });
    stroke({ c: 1, w: 8, p: circle(1398, 148, 5) });
    stroke({ c: 1, w: 8, p: circle(1442, 148, 5) });
    stroke({ c: 1, w: 8, p: circle(1420, 165, 34, 0.3, Math.PI - 0.3) });
    word('Draw here', 800, 640, 150, 2, -0.02);
    word('I will join in', 800, 750, 74, 1, -0.02);
    stroke({ c: 1, w: 8, p: along([560, 795], [1040, 780]) });
    stroke({ c: 0, w: 9, p: heart(250, 820, 60) });
    stroke({ c: 1, w: 9, p: along([1330, 900], [1330, 760]) });
    circle(1330, 715, 34, 0, TAU, 5)
      .slice(0, 5)
      .forEach(([x, y]) => stroke({ c: 2, w: 9, p: circle(x, y, 21, 0, TAU, 14) }));
  }
  const all = () => {
    start();
    lines.forEach((l) => stroke(l));
    sheet.map.needsUpdate = true;
  };
  all();
  const save = () => {
    let n = 0;
    lines = lines
      .slice(-70)
      .reverse()
      .filter((l) => (n += l.p.length) < 6000)
      .reverse();
    keep.set(
      'board',
      lines.map((l) => ({ ...l, p: l.p.map(([x, y]) => [Math.round(x), Math.round(y)]) })),
    );
  };

  // ---------- The pens leave their tray and follow the ink ----------
  const pens = INKS.map((_, i) => {
      const o = r.w.things['marker_' + i]!;
      return { o, at: o.position.clone(), turn: o.quaternion.clone(), to: null as THREE.Vector3 | null };
    }),
    lean = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), V(-0.42, 0.34, -0.84).normalize()),
    back = V(-0.42, 0.34, -0.84).normalize().multiplyScalar(-0.17);
  const world = (p: P) => plate.localToWorld(V((p[0] / W - 0.5) * 2.78, (0.5 - p[1] / H) * 1.78, 0.03)).add(back),
    friend = () => (pen === 1 ? 3 : 1);
  function wipe() {
    if (wiping) return;
    wiping = 0.001;
    now = null;
    jobs.length = 0;
    lines = [];
    seen = true;
    keep.set('board', []);
    r.sound.paper();
    if (tip) tip.textContent = 'All clean.';
  }
  const rubber = r.w.things.eraser!,
    home = rubber.position.clone();
  const pt = (x: number, y: number): P | null => {
    const q = r.w.uv('map_whiteboard', x, y);
    return q && [q.x * W, q.y * H];
  };
  const SAID: Record<string, string> = {
    smile: 'A face! Say hello.',
    house: 'Moving in soon?',
    arrow: 'That way, then.',
    flower: 'It needed some sun.',
    heart: 'Aw.',
    dot: 'Bright idea.',
  };

  return {
    controls() {
      const el = make(
        `<div><p class="tip">${coarse ? 'Draw on the board with a finger.' : 'Draw on the board.'} Try a circle, a line or a box.</p><div class="row">${INKS.map((c, i) => `<button class="swatch" style="--c:${c}" aria-label="${NAMES[i]}" aria-pressed="${i === pen}"></button>`).join('')}<button class="btn" data-clean>Clean it</button></div><p class="sr" role="status"></p></div>`,
      );
      swatches = [...el.querySelectorAll<HTMLButtonElement>('.swatch')];
      tip = el.querySelector('[role=status]');
      swatches.forEach(
        (b, i) =>
          (b.onclick = () => {
            pen = i;
            swatches.forEach((s, j) => s.setAttribute('aria-pressed', String(i === j)));
            r.sound.tap();
          }),
      );
      el.querySelector<HTMLElement>('[data-clean]')!.onclick = wipe;
      return el;
    },
    leave() {
      swatches = [];
      tip = null;
      now = null;
      pens.forEach((p) => (p.to = null));
    },
    grab(h) {
      if (!/whiteboard/.test(h.id)) return null;
      const p = pt(h.x, h.y);
      if (!p || wiping) return null;
      if (!seen) {
        seen = true;
        all();
      }
      now = { c: pen, w: 12, p: [p] };
      lines.push(now);
      wait = -1;
      jobs.length = 0;
      stroke(now);
      sheet.map.needsUpdate = true;
      return {
        move(x, y) {
          const q = pt(x, y);
          if (!q || !now) return;
          const l = now.p[now.p.length - 1]!;
          if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 5) return;
          now.p.push(q);
          stroke(now, now.p.length - 1);
          sheet.map.needsUpdate = true;
        },
        end() {
          wait = 0.45;
        },
      };
    },
    tap(h) {
      const m = /marker_(\d)/.exec(h.id);
      if (m) {
        swatches[+m[1]!]?.click();
        return true;
      }
      if (h.id === 'eraser') {
        wipe();
        return true;
      }
      return h.id === 'whiteboard';
    },
    cursor: (id) => (/whiteboard/.test(id) ? 'crosshair' : /marker|eraser/.test(id) ? 'pointer' : ''),
    step(dt, t, here) {
      if (wait > 0 && (wait -= dt) <= 0 && now) {
        const a = answer(now.p);
        a.lines.forEach((p) => {
          const line: Line = { c: friend(), w: 11, p: p.map(([x, y]) => [clamp(x, 12, W - 12), clamp(y, 12, H - 12)]) };
          jobs.push({ line, done: 0 });
          lines.push(line);
        });
        if (tip) tip.textContent = SAID[a.what] ?? '';
        r.say(SAID[a.what] ?? 'Nice.', world([W * 0.5, 60]).add(V(0, 0.1, 0)), 1900);
        now = null;
        save();
      }
      const j = jobs[0];
      if (j) {
        const was = Math.floor(j.done);
        j.done = calm ? j.line.p.length : Math.min(j.line.p.length, j.done + dt * 46);
        const to = Math.floor(j.done);
        if (to > was) {
          stroke(j.line, was, to);
          sheet.map.needsUpdate = true;
        }
        if (j.done >= j.line.p.length) jobs.shift();
      }
      if (wiping) {
        wiping = calm ? 1 : Math.min(1, wiping + dt * 1.1);
        g.fillStyle = '#fffaf0';
        pill(g, -60, 0, wiping * (W + 160), H, 0, '#fffaf0');
        sheet.map.needsUpdate = true;
        rubber.position.copy(world([wiping * W, H * (0.5 + 0.42 * Math.sin(wiping * 22))])).add(V(0, 0, -0.1));
        if (wiping === 1) {
          wiping = 0;
          rubber.position.copy(home);
        }
        r.e.shadows();
      }
      pens.forEach((p, i) => {
        p.to = null;
        if (here && i === pen && now) p.to = world(now.p[now.p.length - 1]!);
        if (j && i === j.line.c) p.to = world(j.line.p[Math.min(j.line.p.length - 1, Math.floor(j.done))]!);
        if (here && !p.to && hoverAt && i === pen) p.to = world(hoverAt).add(V(0, 0, 0.09));
      });
      for (const p of pens) {
        const goal = p.to ?? p.at,
          k = calm ? 1 : 1 - Math.exp(-(p.to ? 26 : 7) * dt);
        if (p.o.position.distanceTo(goal) > 0.0008) {
          p.o.position.lerp(goal, k);
          p.o.quaternion.slerp(p.to ? lean : p.turn, k);
          if (here) r.e.shadows();
        }
      }
    },
    hover(h) {
      hoverAt = h && /whiteboard/.test(h.id) && !coarse ? pt(h.x, h.y) : null;
    },
  };
}
