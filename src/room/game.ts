/** Cat Run, on the old TV. Jump over things. */
import { keep } from '../env';
import { calm, coarse } from './engine';
import { Flat } from './flat';
import { dot, paper, pen, pill, SANS } from './papers';
import type { Room, Stop } from './types';

const W = 600,
  H = 504,
  GROUND = 410;
interface Thing {
  x: number;
  w: number;
  h: number;
  kind: number;
  past: boolean;
}
export function game(r: Room): Stop {
  const p = paper(W, H, undefined, { full: true }),
    g = p.g,
    mat = new Flat({ map: p.map, settle: false });
  r.w.meshes.map_tv!.material = mat;
  let mode: 'show' | 'play' | 'over' = 'show',
    y = 0,
    v = 0,
    far = 0,
    speed = 360,
    score = 0,
    best = keep.get('best', 0),
    things: Thing[] = [],
    gap = 400,
    due = 0,
    over = 0,
    squash = 0;
  const words = (s: string, x: number, Y: number, size: number, c: string, align: CanvasTextAlign = 'center') => {
    g.font = `700 ${size}px ${SANS}`;
    g.textAlign = align;
    g.fillStyle = c;
    g.fillText(s, x, Y);
  };

  function jump() {
    if (mode === 'play') {
      if (y === 0) {
        v = 740;
        squash = -0.5;
        r.sound.hop();
      }
      return;
    }
    if (mode === 'over' && over < 0.5) return;
    mode = 'play';
    y = v = far = score = 0;
    speed = 360;
    things = [];
    gap = 500;
    r.sound.hop();
  }
  function end() {
    mode = 'over';
    over = 0;
    r.sound.lose();
    if (score > best) {
      best = score;
      keep.set('best', best);
    }
  }

  function cat(x: number, Y: number, run: number, size = 1) {
    g.save();
    g.translate(x, Y);
    g.scale(size * (1 - squash * 0.18), size * (1 + squash * 0.18));
    g.lineCap = 'round';
    g.strokeStyle = '#ef8a3a';
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(-32, -34);
    g.quadraticCurveTo(-62, -40, -58, -70 + Math.sin(run * 0.7) * 6);
    g.stroke();
    g.lineWidth = 10;
    for (const [lx, o] of [
      [-24, 0],
      [-14, 3.1],
      [18, 2],
      [27, 5],
    ] as const) {
      const s = y > 0 ? (lx > 0 ? 14 : -14) : Math.sin(run + o) * 13;
      g.strokeStyle = o > 2.5 ? '#c4601f' : '#ef8a3a';
      g.beginPath();
      g.moveTo(lx, -20);
      g.lineTo(lx + s, y > 0 ? -7 : -2 - Math.max(0, Math.cos(run + o)) * 7);
      g.stroke();
    }
    g.fillStyle = '#ef8a3a';
    g.beginPath();
    g.ellipse(0, -32, 40, 18, 0, 0, 7);
    g.fill();
    g.strokeStyle = '#c4601f';
    g.lineWidth = 5;
    for (const s of [-18, -4, 10]) {
      g.beginPath();
      g.moveTo(s, -49);
      g.lineTo(s - 3, -34);
      g.stroke();
    }
    dot(g, 42, -50, 21, '#ef8a3a');
    g.fillStyle = '#ef8a3a';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(42 + s * 19, -58);
      g.lineTo(42 + s * 15, -84);
      g.lineTo(42 + s * 3, -67);
      g.fill();
    }
    g.fillStyle = '#fbe8cb';
    g.beginPath();
    g.ellipse(50, -43, 12, 8, 0, 0, 7);
    g.fill();
    dot(g, 39, -54, 3.6, '#2a0d1c');
    dot(g, 55, -54, 3.6, '#2a0d1c');
    dot(g, 51, -47, 2.6, '#d9686a');
    g.restore();
  }
  const THINGS = [
    (t: Thing) => {
      g.fillStyle = '#c9502b';
      g.beginPath();
      g.moveTo(t.x, GROUND - 34);
      g.lineTo(t.x + t.w, GROUND - 34);
      g.lineTo(t.x + t.w - 7, GROUND);
      g.lineTo(t.x + 7, GROUND);
      g.fill();
      pill(g, t.x - 4, GROUND - 42, t.w + 8, 11, 4, '#e0673b');
      g.fillStyle = '#5b9150';
      for (const a of [-0.6, 0, 0.6]) {
        g.save();
        g.translate(t.x + t.w / 2, GROUND - 40);
        g.rotate(a);
        g.beginPath();
        g.ellipse(0, -15, 7, 17, 0, 0, 7);
        g.fill();
        g.restore();
      }
    },
    (t: Thing) => {
      pill(g, t.x, GROUND - t.h, t.w, t.h, 10, '#2a0d1c');
      pill(g, t.x + 6, GROUND - t.h - 9, t.w - 12, 13, 5, '#4b2436');
      g.fillStyle = '#4b2436';
      g.fillRect(t.x, GROUND - t.h * 0.66, t.w, 4);
      g.fillRect(t.x, GROUND - t.h * 0.33, t.w, 4);
    },
    (t: Thing) => {
      pill(g, t.x, GROUND - t.h, t.w, t.h, 4, '#d9a05c');
      g.strokeStyle = '#a86a34';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(t.x + 5, GROUND - t.h + 5);
      g.lineTo(t.x + t.w - 5, GROUND - 5);
      g.moveTo(t.x + t.w - 5, GROUND - t.h + 5);
      g.lineTo(t.x + 5, GROUND - 5);
      g.stroke();
    },
  ];

  /** The lines and dark corners of an old screen, painted once. */
  const glass = document.createElement('canvas');
  glass.width = W;
  glass.height = H;
  {
    const c = pen(glass, true),
      e = c.createRadialGradient(W / 2, H / 2, 170, W / 2, H / 2, 420);
    c.fillStyle = 'rgba(30,4,12,.1)';
    for (let i = 0; i < H; i += 6) c.fillRect(0, i, W, 2);
    e.addColorStop(0, 'rgba(30,4,12,0)');
    e.addColorStop(1, 'rgba(30,4,12,.62)');
    c.fillStyle = e;
    c.fillRect(0, 0, W, H);
  }
  function draw(t: number) {
    const sky = g.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#d9502f');
    sky.addColorStop(1, '#ffc978');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    dot(g, 486, 286, 62, '#fff0c8');
    for (const [k, h, c] of [
      [0.16, 120, '#a8423a'],
      [0.38, 78, '#6b2438'],
    ] as const) {
      g.fillStyle = c;
      const o = (far * k) % 220;
      for (let i = -1; i < 5; i++) {
        const x = i * 220 - o,
          b = h * (0.75 + 0.25 * Math.sin((i + Math.floor((far * k) / 220)) * 2.3));
        g.fillRect(x, GROUND - b, 130, b);
        g.fillRect(x + 142, GROUND - b * 0.7, 66, b);
        g.fillRect(x + 26, GROUND - b - 18, 26, 19);
      }
    }
    g.fillStyle = '#3a1220';
    g.fillRect(0, GROUND, W, H);
    g.fillStyle = '#5b2136';
    for (let i = 0; i < 9; i++) g.fillRect(((i * 80 - (far % 80) + 80) % 720) - 80, GROUND + 18 + (i % 2) * 22, 44, 7);
    for (const q of things) THINGS[q.kind]!(q);
    cat(118, GROUND - y, far * 0.055 + (mode === 'show' ? t * 12 : 0));
    if (mode === 'play') words(String(score), W / 2, 84, 74, '#fff6e0');
    if (mode === 'show') {
      words('Cat Run', W / 2, 150, 92, '#fff6e0');
      if (t % 1.1 < 0.75) words(coarse ? 'Tap to play' : 'Press space', W / 2, 200, 32, '#3a1220');
    }
    if (mode === 'over') {
      words(String(score), W / 2, 158, 128, '#fff6e0');
      words(score >= best && score > 0 ? 'Your best yet' : `Best ${best}`, W / 2, 204, 33, '#3a1220');
      if (over > 0.5) words(coarse ? 'Tap to try again' : 'Space to try again', W / 2, 248, 30, '#3a1220');
    }
    g.drawImage(glass, 0, 0);
    p.map.needsUpdate = true;
  }
  return {
    leave() {
      mode = 'show';
      things = [];
      y = 0;
    },
    tap(h) {
      if (!/tv/.test(h.id)) return false;
      jump();
      return true;
    },
    key(e) {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') {
        if (document.activeElement?.closest('button,a') && e.key !== 'ArrowUp') return false;
        jump();
        return true;
      }
      return false;
    },
    cursor: (id) => (/tv/.test(id) ? 'pointer' : ''),
    step(dt, t, here) {
      mat.color.setScalar(0.75 + 0.25 * r.mood.glow.screens);
      squash += (0 - squash) * Math.min(1, dt * 11);
      over += dt;
      if (mode !== 'over') far += dt * (mode === 'play' ? speed : 180);
      if (mode === 'play') {
        speed = Math.min(640, speed + dt * 9);
        v -= 2050 * dt;
        const was = y;
        y = Math.max(0, y + v * dt);
        if (y === 0 && was > 0) squash = 0.8;
        if (y === 0) v = Math.max(0, v);
        gap -= speed * dt;
        if (gap < 0) {
          const kind = Math.floor(Math.random() * 3),
            size = [46, 50, 58][kind]!;
          things.push({ x: W + 20, w: size * (score > 6 && Math.random() < 0.3 ? 1.7 : 1), h: [58, 62, 54][kind]!, kind, past: false });
          gap = speed * (0.82 + Math.random() * 0.75);
        }
        for (const q of things) {
          q.x -= speed * dt;
          if (!q.past && q.x + q.w < 84) {
            q.past = true;
            score++;
            r.sound.add();
            if (score === 10) r.secret('run');
          }
          if (q.x < 150 && q.x + q.w > 100 && y < q.h - 26) {
            end();
            break;
          }
        }
        things = things.filter((q) => q.x > -120);
      }
      if ((due -= dt) < 0) {
        due = here ? 0 : calm ? 9 : 0.4;
        draw(t);
      }
    },
  };
}
