/** The window: two sashes that swing, glass that breaks, kites that can be cut. */
import * as THREE from 'three';
import { calm, damp, lerp, Spring, TAU, V } from './engine';
import { Flat } from './flat';
import type { Mood } from './mood';
import type { Hit, Room } from './types';
import { pen } from './papers';

export interface Windows {
  swing(open?: boolean): void;
  crack(at: THREE.Vector3): void;
  cutKite(h: Hit): boolean;
  leave(at: { x: number; y: number }): void;
  readonly open: boolean;
}

export function windows(r: Room, mood: Mood): Windows {
  const { things, meshes } = r.w,
    kite = mood.view.uniforms.kite!.value as THREE.Vector4,
    dart = mood.view.uniforms.dart!.value as THREE.Vector4,
    sash = [things.sash_l!, things.sash_r!],
    turn = sash.map((s) => s.quaternion.clone()),
    spring = new Spring(0, 0, 60, 9);
  let free = 0,
    fall = 0,
    open = false,
    mend = 0;
  // Glass is only seen once it is cracked.
  const panes = ['map_glass_l', 'map_glass_r'].map((n, i) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1015;
    const map = new THREE.CanvasTexture(c),
      m = meshes[n]!;
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    m.material = new Flat({ map, glass: true, side: THREE.DoubleSide });
    m.castShadow = false;
    m.renderOrder = 3;
    things[n]!.visible = false;
    sash[i]!.attach(things[n]!);
    return { c, map, g: things[n]! };
  });

  function crack(at: THREE.Vector3) {
    const i = at.z > -0.9 ? 0 : 1,
      p = panes[i]!,
      g = pen(p.c, true),
      x = ((i ? -1.04 - at.z : 0.39 - at.z) / 1.15) * 512,
      y = ((4.04 - at.y) / 2.28) * 1015,
      rnd = (a: number, b: number) => a + Math.random() * (b - a);
    g.clearRect(0, 0, 512, 1015);
    g.fillStyle = 'rgba(255,250,240,.13)';
    g.fillRect(0, 0, 512, 1015);
    g.lineCap = 'round';
    const rays = Array.from({ length: 15 }, (_, k) => (k / 15) * TAU + rnd(-0.15, 0.15));
    for (const a of rays) {
      let px = x,
        py = y,
        b = a;
      g.strokeStyle = 'rgba(255,253,246,.95)';
      g.lineWidth = rnd(1.6, 3.6);
      g.beginPath();
      g.moveTo(px, py);
      for (let q = 0; q < 9; q++) {
        b += rnd(-0.16, 0.16);
        px += Math.cos(b) * rnd(30, 74);
        py += Math.sin(b) * rnd(30, 74);
        g.lineTo(px, py);
      }
      g.stroke();
    }
    for (const R of [46, 92, 158, 240]) {
      g.lineWidth = 1.6;
      g.beginPath();
      rays.forEach((a, k) => {
        const q = R * rnd(0.82, 1.14);
        if (k) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
        else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      });
      g.closePath();
      g.stroke();
    }
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    rays.forEach((a) => {
      const q = rnd(24, 44);
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    });
    g.fill();
    g.globalCompositeOperation = 'source-over';
    p.map.needsUpdate = true;
    p.g.visible = true;
    mend = 40;
  }
  r.e.each((dt, t) => {
    spring.to = open ? 1 : 0;
    if (!spring.still || spring.x !== spring.to) {
      const a = calm ? spring.to : spring.step(dt);
      if (calm) spring.x = spring.to;
      sash.forEach((s, i) => s.quaternion.copy(turn[i]!).multiply(Q.setFromAxisAngle(UP, (i ? -1 : 1) * a * 1.15)));
      r.e.shadows();
    }
    if (mend > 0 && (mend -= dt) <= 0) for (const p of panes) p.g.visible = false;
    // The kite dances on its string, or flutters down once it is cut.
    if (free > 0) {
      free -= dt;
      fall += dt;
      kite.x += dt * 0.05;
      kite.y -= dt * (0.05 + fall * 0.045);
      kite.w += dt * 2.2 * Math.cos(fall * 5);
      if (free <= 0) {
        kite.set(-0.25, 0.42, 1, 0.3);
        fall = 0;
      }
    } else if (!calm) {
      const k = 1 - Math.exp(-0.9 * dt);
      kite.x = lerp(kite.x, 0.34 + 0.13 * Math.sin(t * 0.43) + 0.03 * Math.sin(t * 1.7), k);
      kite.y = lerp(kite.y, 0.63 + 0.1 * Math.sin(t * 0.61 + 1), k);
      kite.w = damp(kite.w, 0.32 * Math.sin(t * 0.9), 2, dt);
    }
    if (dart.w > 0) {
      dart.z *= Math.exp(-dt * 0.75);
      dart.x += dt * 0.1;
      dart.y += dt * (0.09 + 0.04 * Math.sin(t * 2));
      dart.w = Math.min(1, Math.max(0, (dart.z - 0.012) * 40));
    }
  });
  return {
    get open() {
      return open;
    },
    swing(to = !open) {
      open = to;
      r.sound.whoosh();
    },
    crack,
    /** The shader draws the kite a little behind the glass, so the pointer has to look there too. */
    cutKite(h) {
      if (free > 0 || h.id !== 'map_view') return false;
      const q = r.w.uv('map_view', h.x, h.y);
      if (!q) return false;
      const d = V().copy(h.at).sub(r.e.camera.position),
        k = (0.4 * 0.33) / Math.max(0.2, -d.x),
        x = q.x - d.z * k,
        y = 1 - q.y + d.y * k;
      if (Math.hypot(x - kite.x, y - kite.y) > 0.095) return false;
      kite.z = 0;
      free = 7;
      fall = 0;
      r.sound.pluck(880, 1);
      return true;
    },
    leave(at) {
      dart.set(at.x, at.y, 0.15, 1);
    },
  };
}
const Q = new THREE.Quaternion(),
  UP = V(0, 1, 0);
