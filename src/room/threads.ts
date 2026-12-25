/** AeroLink: every thread is a link. Pluck them, or send a click and watch it land. */
import * as THREE from 'three';
import { make } from '../ui';
import { calm, clamp, coarse, lerp, V } from './engine';
import { Flat } from './flat';
import { pen, SANS } from './papers';
import type { Room, Stop } from './types';

const N = 26,
  COLOURS = ['#ffcf6b', '#ff9a4a', '#ff6a3d', '#f4506a', '#e0457c'],
  NOTES = [220, 247, 294, 330, 370, 440, 494, 587, 659, 740, 880];
export function threads(r: Room): Stop {
  const { pins, flap } = r.w.data.anchors,
    board = new THREE.Group();
  board.position.copy(r.w.boxes.aeroboard!.getCenter(V())).setZ(-3.6);
  r.w.root.add(board);
  const list = pins.slice(5).map((p, i) => ({
    a: pins[i % 5]!,
    b: p,
    z: 0.05 + i * 0.0016, // Each at its own height, or they flicker where they cross.
    c: new THREE.Color(COLOURS[i % 5]!),
    off: new Float32Array(N),
    v: new Float32Array(N),
    awake: 1,
    hot: 0,
  }));
  const count = list.length,
    geo = new THREE.BufferGeometry(),
    pos = new Float32Array(count * N * 6),
    col = new Float32Array(count * N * 6),
    idx: number[] = [];
  list.forEach((_, i) => {
    for (let j = 0; j < N - 1; j++) {
      const q = (i * N + j) * 2;
      idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  const yarn = new THREE.Mesh(geo, new Flat({ own: true, side: THREE.DoubleSide })),
    shade = new THREE.Mesh(geo, new Flat({ color: '#12030a', glass: true, alpha: 0.4, side: THREE.DoubleSide }));
  shade.position.set(0.016, -0.028, -0.014);
  yarn.frustumCulled = shade.frustumCulled = false;
  board.add(shade, yarn);
  // The clicks that travel along the threads, and after them the pins that hold the threads.
  const MOST = 24,
    beads = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.027, 14, 10),
      new Flat({ color: '#fff3d6', many: true }),
      MOST + pins.length,
    ),
    M = new THREE.Matrix4();
  pins.forEach(([x, y], i) => beads.setMatrixAt(MOST + i, M.makeScale(0.72, 0.72, 0.72).setPosition(x!, y!, 0.074)));
  beads.frustumCulled = false;
  board.add(beads);
  const run: { i: number; u: number; speed: number; mine: boolean }[] = [];
  let clicks = 128,
    auto = 1.5,
    light = 1,
    order = 0;

  // ---------- Split-flap counter ----------
  const D = 5,
    cw = 0.176,
    ch = 0.236,
    gap = 0.014,
    atlas = document.createElement('canvas');
  atlas.width = 1280;
  atlas.height = 192;
  const ag = pen(atlas);
  ag.fillStyle = '#1d0f14';
  ag.fillRect(0, 0, 1280, 192);
  ag.font = `700 176px ${SANS}`;
  ag.textAlign = 'center';
  ag.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) {
    ag.fillStyle = '#2f1c23';
    ag.fillRect(i * 128 + 3, 0, 122, 192);
    ag.fillStyle = '#ffe9c4';
    ag.fillText(String(i), i * 128 + 64, 104);
  }
  ag.fillStyle = 'rgba(0,0,0,.4)';
  ag.fillRect(0, 94, 1280, 4);
  const map = new THREE.CanvasTexture(atlas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const fgeo = new THREE.BufferGeometry(),
    fp = new Float32Array(D * 3 * 4 * 3),
    fu = new Float32Array(D * 3 * 4 * 2),
    fi: number[] = [];
  for (let q = 0; q < D * 3; q++) fi.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
  fgeo.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  fgeo.setAttribute('uv', new THREE.BufferAttribute(fu, 2));
  fgeo.setIndex(fi);
  const flapMat = new Flat({ map, side: THREE.DoubleSide }),
    counter = new THREE.Mesh(fgeo, flapMat);
  counter.position.set(flap[0], flap[2], -flap[1] + 0.004);
  counter.frustumCulled = false;
  board.add(counter);
  const cells = Array.from({ length: D }, () => ({ now: 0, to: 0, k: 1 }));
  /** Two still halves, and one that falls from the new top to the new bottom. */
  function drawFlaps() {
    cells.forEach((c, i) => {
      const x0 = (i - (D - 1) / 2) * (cw + gap) - cw / 2,
        x1 = x0 + cw,
        h = ch / 2,
        quad = (q: number, y0: number, z0: number, y1: number, z1: number, digit: number, top: boolean) => {
          fp.set([x0, y0, z0, x1, y0, z0, x1, y1, z1, x0, y1, z1], q * 12);
          const u0 = digit / 10 + 0.003,
            u1 = (digit + 1) / 10 - 0.003,
            v0 = top ? 0.5 : 0,
            v1 = top ? 1 : 0.5;
          fu.set([u0, v0, u1, v0, u1, v1, u0, v1], q * 8);
        };
      const a = c.k * Math.PI,
        up = c.k < 0.5;
      quad(i * 3, 0, 0, h, 0, c.to, true);
      quad(i * 3 + 1, -h, 0, 0, 0, c.k >= 1 ? c.to : c.now, false);
      if (up) quad(i * 3 + 2, 0, 0.002, Math.cos(a) * h, 0.002 + Math.sin(a) * h, c.now, true);
      else quad(i * 3 + 2, Math.cos(a) * h, 0.002 + Math.sin(a) * h, 0, 0.002, c.to, false);
    });
    fgeo.attributes.position!.needsUpdate = fgeo.attributes.uv!.needsUpdate = true;
  }
  const said = make('<span class="sr" role="status"></span>');
  function count1(mine: boolean) {
    clicks++;
    const s = String(clicks).padStart(D, '0');
    cells.forEach((c, i) => {
      const n = +s[i]!;
      if (n !== c.to) {
        c.now = c.to;
        c.to = n;
        c.k = calm ? 1 : 0;
      }
    });
    if (r.at() === 'aero') r.sound.flap();
    if (mine) said.textContent = `${clicks} clicks`;
    drawFlaps();
  }
  cells.forEach((c, i) => (c.to = c.now = +String(clicks).padStart(D, '0')[i]!));
  drawFlaps();

  const place = (i: number, u: number) => {
    const s = list[i]!,
      k = u * (N - 1),
      j = Math.min(N - 2, Math.floor(k)),
      f = k - j;
    return V(lerp(s.a[0], s.b[0], u), lerp(s.a[1], s.b[1], u) + lerp(s.off[j]!, s.off[j + 1]!, f), s.z);
  };
  function send(mine: boolean) {
    if (run.length > 22) return;
    const i = mine ? (order = (order + 7) % count) : Math.floor(Math.random() * count);
    run.push({ i, u: 0, speed: mine ? 1.15 : 0.6, mine });
    if (mine) {
      hit(i, 0.08, 1.4);
      r.sound.pluck(NOTES[i % NOTES.length]!, 0.7);
    }
  }
  function hit(i: number, u: number, force: number) {
    const s = list[i]!;
    for (let j = 1; j < N - 1; j++) s.v[j]! += force * Math.exp(-(((j / (N - 1) - u) / 0.13) ** 2));
    s.awake = 1;
  }
  let was: THREE.Vector3 | null = null;
  function comb(p: THREE.Vector3) {
    const q = board.worldToLocal(p.clone()),
      old = was ?? q;
    was = q;
    const dy = q.y - old.y,
      dx = q.x - old.x;
    if (Math.hypot(dx, dy) > 0.9) return;
    list.forEach((s, i) => {
      const side = (x: number, y: number) => (s.b[0] - s.a[0]) * (y - s.a[1]) - (s.b[1] - s.a[1]) * (x - s.a[0]);
      if (side(old.x, old.y) * side(q.x, q.y) >= 0) return;
      const u = (q.x - s.a[0]) / (s.b[0] - s.a[0]);
      if (u < 0.03 || u > 0.97) return;
      const f = clamp(Math.hypot(dx, dy) * 22, 0.5, 2.6);
      hit(i, u, Math.sign(dy || 1) * f);
      r.sound.pluck(NOTES[(i * 3) % NOTES.length]!, clamp(f / 2.4, 0.25, 1));
    });
  }

  return {
    controls() {
      const el = make(
        `<div><div class="row"><button class="btn hot">Send a click</button></div><p class="tip">${coarse ? 'Or slide a finger' : 'Or run your pointer'} across the threads.</p></div>`,
      );
      el.append(said);
      el.querySelector('button')!.onclick = () => send(true);
      return el;
    },
    enter() {
      setTimeout(() => send(false), 500);
    },
    tap(h) {
      if (h.id !== 'aeroboard') return false;
      const q = board.worldToLocal(h.at.clone());
      let best = 0,
        d = 9;
      list.forEach((s, i) => {
        const u = clamp((q.x - s.a[0]) / (s.b[0] - s.a[0]), 0, 1),
          e = Math.abs(lerp(s.a[1], s.b[1], u) - q.y);
        if (e < d) {
          d = e;
          best = i;
        }
      });
      hit(best, clamp((q.x - list[best]!.a[0]) / (list[best]!.b[0] - list[best]!.a[0]), 0.1, 0.9), 2.4);
      send(true);
      return true;
    },
    hover(h) {
      if (h?.id === 'aeroboard') comb(h.at);
      else was = null;
    },
    grab(h) {
      if (h.id !== 'aeroboard' || !coarse) return null;
      was = null;
      return {
        move: (x, y) => {
          const p = r.w.pick(x, y);
          if (p?.id === 'aeroboard') comb(p.at);
        },
        end: () => (was = null),
      };
    },
    cursor: (id) => (id === 'aeroboard' ? 'pointer' : ''),
    step(dt, _t, here) {
      const dim = 0.34 + 0.66 * (1 - r.mood.dark) + 0.24 * r.mood.glow.strings * r.mood.dark;
      light += (dim - light) * Math.min(1, dt * 4);
      flapMat.color.setScalar(light);
      beads.material.color.set('#fff3d6').multiplyScalar(0.5 + 0.5 * light);
      if (!calm && (auto -= dt) < 0) {
        auto = here ? 2.4 : 3.6;
        send(false);
      }
      let moved = false;
      list.forEach((s, i) => {
        if (!s.awake && s.hot < 0.01) return;
        moved = true;
        s.hot *= Math.exp(-3 * dt);
        if (s.awake) {
          const n = Math.max(1, Math.ceil(dt / 0.006)),
            h = dt / n;
          for (let q = 0; q < n; q++) {
            for (let j = 1; j < N - 1; j++) s.v[j]! += ((s.off[j - 1]! + s.off[j + 1]! - 2 * s.off[j]!) * 3600 - s.v[j]! * 2.7) * h;
            for (let j = 1; j < N - 1; j++) s.off[j] = clamp(s.off[j]! + s.v[j]! * h, -0.2, 0.2);
          }
          let e = 0;
          for (let j = 1; j < N - 1; j++) e += Math.abs(s.v[j]!) + Math.abs(s.off[j]!) * 9;
          if (e < 0.02) {
            s.awake = 0;
            s.off.fill(0);
            s.v.fill(0);
          }
        }
        const dx = s.b[0] - s.a[0],
          dy = s.b[1] - s.a[1],
          l = Math.hypot(dx, dy),
          w = 0.0085,
          nx = (-dy / l) * w,
          ny = (dx / l) * w;
        for (let j = 0; j < N; j++) {
          const u = j / (N - 1),
            x = s.a[0] + dx * u,
            y = s.a[1] + dy * u + s.off[j]!,
            k = (i * N + j) * 6,
            b = light * (0.92 + s.hot);
          pos[k] = x + nx;
          pos[k + 1] = y + ny;
          pos[k + 2] = s.z;
          pos[k + 3] = x - nx;
          pos[k + 4] = y - ny;
          pos[k + 5] = s.z;
          for (let q = 0; q < 2; q++) {
            const m = q ? 0.72 : 1.08;
            col[k + q * 3] = s.c.r * b * m;
            col[k + q * 3 + 1] = s.c.g * b * m;
            col[k + q * 3 + 2] = s.c.b * b * m;
          }
        }
      });
      if (moved || Math.abs(dim - light) > 0.004) {
        geo.attributes.position!.needsUpdate = geo.attributes.color!.needsUpdate = true;
      }
      if (Math.abs(dim - light) > 0.02) list.forEach((s) => (s.awake = 1));
      for (let k = run.length - 1; k >= 0; k--) {
        const b = run[k]!;
        b.u += b.speed * dt;
        if (b.u >= 1) {
          hit(b.i, 0.9, 1);
          list[b.i]!.hot = 0.8;
          list[b.i]!.awake = 1;
          run.splice(k, 1);
          count1(b.mine);
        }
      }
      for (let i = 0; i < MOST; i++) {
        const b = run[i];
        if (b) {
          const p = place(b.i, b.u);
          M.makeTranslation(p.x, p.y, p.z + 0.012);
        } else M.makeScale(0, 0, 0);
        beads.setMatrixAt(i, M);
      }
      beads.instanceMatrix.needsUpdate = true;
      if (cells.some((c) => c.k < 1)) {
        cells.forEach((c, i) => {
          if (c.k < 1) c.k = Math.min(1, c.k + dt * (3.4 - i * 0.12));
          if (c.k >= 1) c.now = c.to;
        });
        drawFlaps();
      }
    },
  };
}
