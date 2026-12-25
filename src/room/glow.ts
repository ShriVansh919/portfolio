/** Lamps you can see: bulbs, neon and the soft haze around them. */
import * as THREE from 'three';
import { on, type Mood } from './mood';
import type { World } from './world';
import { calm, damp, type Engine, festive, V } from './engine';
import { Facing, Flat } from './flat';

/** Blurs a grid of numbers: three passes of a sliding average are close to a real soft blur. */
function blur(from: Float32Array, w: number, h: number, size: number) {
  let a = from.slice(),
    b = new Float32Array(a.length);
  const r = Math.max(1, Math.round((Math.sqrt(4 * size * size + 1) - 1) / 2)),
    span = 2 * r + 1;
  const pass = (n: number, lines: number, step: number, next: number) => {
    for (let l = 0; l < lines; l++) {
      let sum = 0;
      const o = l * next;
      for (let i = -r; i <= r; i++) if (i >= 0 && i < n) sum += a[o + i * step]!;
      for (let i = 0; i < n; i++) {
        b[o + i * step] = sum / span;
        if (i + r + 1 < n) sum += a[o + (i + r + 1) * step]!;
        if (i - r >= 0) sum -= a[o + (i - r) * step]!;
      }
    }
    [a, b] = [b, a];
  };
  for (let i = 0; i < 3; i++) {
    pass(w, h, 1, w);
    pass(h, w, w, 1);
  }
  return a;
}

/** A haze in the shape of the tube itself. */
function haze(m: THREE.Mesh) {
  const pos = m.geometry.attributes.position!,
    box = new THREE.Box3(),
    p = V(),
    pts: number[] = [],
    inv = new THREE.Matrix4().copy(m.parent!.matrixWorld).invert().multiply(m.matrixWorld);
  for (let i = 0; i < pos.count; i += 3) {
    p.fromBufferAttribute(pos, i).applyMatrix4(inv);
    box.expandByPoint(p);
    pts.push(p.x, p.y);
  }
  const pad = 0.6,
    w = box.max.x - box.min.x + pad * 2,
    h = box.max.y - box.min.y + pad * 2,
    W = 160,
    H = Math.round((W * h) / w),
    k = W / w,
    dots = new Float32Array(W * H),
    sum = new Float32Array(W * H),
    px = new Uint8Array(W * H * 4).fill(255);
  for (let i = 0; i < pts.length; i += 2)
    dots[Math.floor((pts[i + 1]! - box.min.y + pad) * k) * W + Math.floor((pts[i]! - box.min.x + pad) * k)]!++;
  for (const [r, a] of [
    [0.46, 0.0035],
    [0.2, 0.011],
    [0.08, 0.03],
  ] as const) {
    const s = r / 2.45,
      soft = blur(dots, W, H, s * k),
      gain = a * r * s * 2.507 * k * k;
    for (let i = 0; i < sum.length; i++) sum[i]! += soft[i]! * gain;
  }
  // A little noise hides the steps between shades.
  for (let i = 0; i < sum.length; i++)
    px[i * 4 + 3] = Math.min(255, Math.max(0, Math.min(1, sum[i]!) * 255 + (sum[i]! > 0.002 ? Math.random() - 0.5 : 0)));
  const map = new THREE.DataTexture(px, W, H);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const mat = new Flat({ map, add: true, color: 0, settle: false }),
    q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  q.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, box.max.z + 0.012);
  q.renderOrder = 4;
  m.parent!.add(q);
  return mat;
}

/** A soft shadow under the whole room, so it stands on the page instead of hanging in the air. */
function shadow(w: World) {
  const { min, max } = w.boxes.slab!,
    pad = 3.2,
    W = 128,
    H = 96,
    wide = max.x - min.x + pad * 2,
    deep = max.z - min.z + pad * 2,
    dots = new Float32Array(W * H),
    px = new Uint8Array(W * H * 4).fill(255);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      dots[y * W + x] = +(Math.abs(x / W - 0.5) * wide < wide / 2 - pad && Math.abs(y / H - 0.5) * deep < deep / 2 - pad);
  const near = blur(dots, W, H, 3),
    far = blur(dots, W, H, 11);
  for (let i = 0; i < dots.length; i++) px[i * 4 + 3] = 255 * (near[i]! * 0.45 + far[i]! * 0.55);
  const map = new THREE.DataTexture(px, W, H);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2),
    new Flat({ map, color: '#3f1606', glass: true, settle: false }),
  );
  m.position.set((min.x + max.x) / 2 + 0.25, min.y - 0.02, (min.z + max.z) / 2 + 0.25);
  w.root.add(m);
  return m.material;
}

export function glows(e: Engine, w: World, mood: Mood) {
  const basic = (n: string, own?: 'model') => {
    const m = new Flat({ own });
    w.meshes[n]!.material = m;
    w.meshes[n]!.castShadow = false;
    return m.color;
  };
  const neon = basic('neon_ship'),
    hire = basic('neon_hire'),
    bulb = basic('glow_lamp'),
    shade = basic('glow_shade', 'model');
  const under = shadow(w),
    neonHaze = haze(w.meshes.neon_ship!),
    hireHaze = haze(w.meshes.neon_hire!);
  const at = w.data.anchors.bulbs.map((b) => V(...b)),
    pea = new THREE.InstancedMesh(new THREE.SphereGeometry(0.038, 7, 5).scale(1, 1.25, 1), new Flat({ many: true }), at.length),
    M = new THREE.Matrix4();
  at.forEach((p, i) => pea.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z)));
  pea.frustumCulled = false;
  const fairy = new Facing(at.length, { kind: 'glow', add: true, color: '#ff6a34' }),
    lamps = new Facing(2, { kind: 'glow', add: true, color: '#ffb066' });
  at.forEach((p, i) => fairy.put(i, p, 0.62, 0.62, { twinkle: calm ? 0 : 0.16, forward: 0.12 }));
  lamps.put(0, w.things.glow_lamp!.position.clone().add(V(-0.02, -0.12, 0.02)), 1.9, 1.9, { forward: 0.12 });
  lamps.put(1, w.things.glow_shade!.position.clone().add(V(0, 0.13, 0)), 2.3, 2.3, { forward: 0.3, alpha: 0.9 });
  fairy.renderOrder = lamps.renderOrder = 5;
  w.root.add(pea, fairy, lamps);
  const C = new THREE.Color(),
    D = new THREE.Color();
  const mix = (out: THREE.Color, off: string, lit: string, k: number, power: number) =>
    out
      .set(off)
      .multiplyScalar(0.25 + 0.75 * (1 - mood.dark))
      .lerp(C.set(lit).multiplyScalar(power), k);
  const state = { hire: 0 };
  e.each((dt, t) => {
    const g = mood.glow,
      breath = calm ? 1 : 0.97 + 0.03 * Math.sin(t * 0.9),
      hue = D.setHSL(festive(t), 0.95, 0.6);
    mix(neon, '#f0a89c', '#ff8f92', g.neon, 1.55 * breath);
    if (mood.party > 0) neon.copy(hue).multiplyScalar(1.6);
    neonHaze.color.set('#ff5563').multiplyScalar(g.neon * (0.35 + 0.65 * mood.dark) * 0.9 * breath);
    if (mood.party > 0) neonHaze.color.copy(hue);
    state.hire = damp(state.hire, on.neon ? 1 : 0, 6, dt);
    mix(hire, '#f0a89c', '#ffb07a', state.hire, 1.5 * breath);
    hireHaze.color.set('#ff8a3c').multiplyScalar(state.hire * 0.9 * breath);
    mix(pea.material.color, '#ffe2b0', '#ffc27c', g.strings, 1.5);
    fairy.material.alpha = g.strings * (0.25 + 0.6 * mood.dark);
    if (mood.party > 0) fairy.material.color.copy(hue);
    else fairy.material.color.set('#ff6a34');
    mix(bulb, '#fff0d8', '#ffe6bd', g.lamp, 1.7);
    mix(shade, '#f3e2c6', '#ffe9c8', g.lamp, 0.98 + 0.25 * mood.dark);
    lamps.material.alpha = g.lamp * (0.12 + 0.42 * mood.dark);
    under.alpha = 0.34 + 0.3 * mood.dark;
  });
  return { bulbs: pea };
}
