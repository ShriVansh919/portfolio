/** Small shapes that float up and fade: hearts, notes, stars, sleepy letters and loose paper. */
import * as THREE from 'three';
import { calm, V, type Engine } from './engine';
import { Facing } from './flat';
import { paper, pill, SANS } from './papers';
import type { Puff } from './types';

const ART: Record<Puff, (g: CanvasRenderingContext2D) => void> = {
  heart(g) {
    g.fillStyle = '#ff5c52';
    g.beginPath();
    g.moveTo(64, 108);
    g.bezierCurveTo(-6, 58, 22, 10, 64, 42);
    g.bezierCurveTo(106, 10, 134, 58, 64, 108);
    g.fill();
  },
  note(g) {
    g.fillStyle = '#2a0d1c';
    g.beginPath();
    g.ellipse(40, 96, 20, 15, -0.4, 0, 7);
    g.ellipse(92, 84, 20, 15, -0.4, 0, 7);
    g.fill();
    g.fillRect(52, 24, 8, 70);
    g.fillRect(104, 12, 8, 70);
    g.beginPath();
    g.moveTo(52, 24);
    g.lineTo(112, 10);
    g.lineTo(112, 34);
    g.lineTo(52, 48);
    g.fill();
  },
  star(g) {
    g.fillStyle = '#ffcf4d';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283 - 1.571,
        q = i % 2 ? 24 : 56;
      g.lineTo(64 + Math.cos(a) * q, 66 + Math.sin(a) * q);
    }
    g.fill();
  },
  z(g) {
    g.fillStyle = '#fff1da';
    g.font = `700 112px ${SANS}`;
    g.textAlign = 'center';
    g.fillText('z', 64, 96);
  },
  paper(g) {
    pill(g, 26, 14, 76, 100, 4, '#fffaf0');
    g.fillStyle = '#d9b48a';
    for (let i = 0; i < 5; i++) g.fillRect(38, 32 + i * 15, i % 2 ? 40 : 52, 5);
  },
};
interface One {
  at: THREE.Vector3;
  v: THREE.Vector3;
  life: number;
  long: number;
  size: number;
  spin: number;
  swirl: number;
  cell: number;
}
const KINDS = Object.keys(ART) as Puff[],
  MOST = 46;

export class Puffs {
  private pool: One[] = Array.from({ length: MOST }, () => ({ at: V(), v: V(), life: 0, long: 1, size: 0.2, spin: 0, swirl: 0, cell: 0 }));
  constructor(e: Engine) {
    // All five drawings side by side in one picture
    const p = paper(
      128 * KINDS.length,
      128,
      (g) =>
        KINDS.forEach((k, i) => {
          g.save();
          g.translate(i * 128, 0);
          ART[k](g);
          g.restore();
        }),
      { clear: true, full: true },
    );
    p.map.flipY = true;
    const all = new Facing(MOST, { map: p.map, cells: KINDS.length, glass: true, settle: false });
    all.renderOrder = 8;
    all.visible = false;
    e.scene.add(all);
    e.each((dt, t) => {
      let n = 0;
      for (const p of this.pool) {
        if (p.life <= 0 || (p.life -= dt) <= 0) continue;
        const q = p.at;
        if (p.swirl) {
          const a = Math.atan2(q.z, q.x + 0.4),
            d = Math.hypot(q.x + 0.4, q.z);
          q.x += (-Math.sin(a) * p.swirl - q.x * (d > 3.4 ? 1.4 : 0)) * dt;
          q.z += (Math.cos(a) * p.swirl - q.z * (d > 3 ? 1.4 : 0)) * dt;
          q.y += Math.sin(t * 2.2 + p.spin * 9) * dt * 1.1;
        } else {
          q.addScaledVector(p.v, dt);
          p.v.multiplyScalar(Math.exp(-0.8 * dt));
          p.v.y += dt * 0.22;
          q.x += Math.sin(t * 2.6 + p.spin * 20) * dt * 0.12;
        }
        const grow = Math.min(1, (1 - p.life / p.long) * 7),
          size = p.size * (grow + Math.sin(grow * Math.PI) * 0.3);
        all.put(n++, q, size, size, {
          turn: p.swirl ? p.spin * t * 3 : Math.sin(t * 2 + p.spin * 9) * 0.22,
          alpha: Math.min(1, p.life / (p.long * 0.35)),
          cell: p.cell,
        });
      }
      all.count = n;
      all.visible = n > 0;
    });
  }
  add(kind: Puff, at: THREE.Vector3, n = 1) {
    for (let i = 0; i < n; i++) {
      const p = this.pool.find((q) => q.life <= 0);
      if (!p) return;
      const loose = kind === 'paper';
      p.cell = KINDS.indexOf(kind);
      p.life = p.long = loose ? 3.6 + Math.random() * 1.6 : kind === 'z' ? 2.4 + Math.random() : 1.5 + Math.random() * 0.8;
      p.size = loose ? 0.42 : kind === 'z' ? 0.2 : 0.24;
      p.spin = Math.random() - 0.5;
      p.swirl = loose && !calm ? 3.4 + Math.random() * 2.6 : 0;
      p.at
        .copy(at)
        .add(V((Math.random() - 0.5) * (loose ? 5 : 0.4), loose ? Math.random() * 2.6 : 0, (Math.random() - 0.5) * (loose ? 4 : 0.3)));
      p.v.set((Math.random() - 0.5) * 0.5, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.5).multiplyScalar(kind === 'z' ? 0.6 : 1);
    }
  }
}
