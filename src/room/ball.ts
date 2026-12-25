/** A cricket ball that rolls, bounces and gets chased, and the bat it belongs to. */
import * as THREE from 'three';
import { blob, BLOCKS, floorAt, type Cat } from './cat';
import { calm, clamp, lerp, smoothstep, V } from './engine';
import type { Drag, Hit, Room } from './types';
import type { Windows } from './windows';

const SIZE = 0.088,
  HOME = V(0.62, 0.09, 3);
export function ball(r: Room, cat: Cat, windows: Windows) {
  const o = r.w.things.ball!,
    light = r.w.lit(['ball']),
    v = V(),
    axis = V(),
    spin = new THREE.Quaternion(),
    bat = r.w.things.bat!,
    batLight = r.w.lit(['bat']),
    shade = blob(r, 0.42, 0.42, 0.55),
    batHome = { at: bat.position.clone(), turn: bat.quaternion.clone() };
  let rolling = false,
    held = false,
    playing = false,
    lost = 0,
    chased = 0;
  const thud = (k: number) => {
    if (k > 0.7) r.sound.bounce(Math.min(1, k / 5));
  };

  function step(dt: number) {
    const p = o.position;
    light(p);
    batLight(TMP.copy(bat.position).setY(bat.position.y + 0.8));
    shade.visible = o.visible && p.y > -0.1;
    shade.position.set(p.x, floorAt(p.x, p.z) + 0.007, p.z);
    shade.material.alpha = clamp(1 - (p.y - SIZE) * 0.7, 0, 1);
    if (lost > 0 && (lost -= dt) <= 0) {
      p.copy(HOME).setY(4.4);
      v.set(0, 0, 0);
      rolling = true;
      o.visible = true;
    }
    if (held || playing || !rolling) return;
    const n = Math.ceil(dt / 0.008),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      v.y -= 13 * h;
      p.addScaledVector(v, h);
      const off = p.x > 7.45 || p.z > 4.35,
        floor = off ? -99 : floorAt(p.x, p.z) + SIZE;
      if (p.y < floor) {
        p.y = floor;
        if (v.y < -0.5) {
          thud(-v.y);
          v.y *= -0.52;
        } else v.y = 0;
        const drag = Math.exp(-0.75 * h);
        v.x *= drag;
        v.z *= drag;
      }
      if (p.x < -5.1) {
        p.x = -5.1;
        thud(-v.x);
        v.x = Math.abs(v.x) * 0.6;
      }
      if (p.z < -3.5) {
        p.z = -3.5;
        thud(-v.z);
        v.z = Math.abs(v.z) * 0.6;
      }
      if (p.y < 0.6)
        for (const [x, z, s] of BLOCKS) {
          const dx = p.x - x,
            dz = p.z - z,
            d = Math.hypot(dx, dz),
            m = s - 0.12 + SIZE;
          if (d < m && d > 0.001) {
            const nx = dx / d,
              nz = dz / d,
              into = v.x * nx + v.z * nz;
            p.x = x + nx * m;
            p.z = z + nz * m;
            if (into < 0) {
              thud(-into);
              v.x -= 1.55 * into * nx;
              v.z -= 1.55 * into * nz;
            }
          }
        }
      axis.set(v.z, 0, -v.x);
      const w = axis.length();
      if (w > 0.001) o.quaternion.premultiply(spin.setFromAxisAngle(axis.divideScalar(w), (w * h) / SIZE));
    }
    r.e.shadows();
    if (p.y < -7) {
      o.visible = false;
      rolling = false;
      lost = 1.1;
      r.say('Lost ball!', V(6, 0.8, 4), 1700);
    }
    if (v.lengthSq() < 0.004 && p.y < 0.2) {
      rolling = false;
      v.set(0, 0, 0);
    }
    if ((chased -= dt) < 0 && Math.hypot(v.x, v.z) > 0.9 && p.y < 1) {
      chased = 2.5;
      cat.chase(() => (rolling && o.visible && p.y > 0 ? p : null));
    }
    const d = Math.hypot(cat.at.x - p.x, cat.at.z - p.z);
    if (cat.awake && d < 0.5 && p.y < 0.5 && Math.hypot(v.x, v.z) < 1.6 && cat.mode !== 'type') {
      const a = Math.atan2(p.x - cat.at.x, p.z - cat.at.z) + (Math.random() - 0.5);
      v.set(Math.sin(a) * 3.2, 1.5, Math.cos(a) * 3.2);
      r.sound.bounce(0.6);
      chased = 0.4;
    }
  }
  const kick = (x: number, y: number, z: number) => {
    v.set(x, y, z);
    rolling = true;
  };

  /** Toss, swing, and out through the window. */
  function six() {
    if (playing) return;
    playing = true;
    held = false;
    rolling = false;
    o.visible = true;
    lost = 0;
    const from = o.position.clone(),
      hit = V(0.5, 1.02, 1.05),
      glass = V(-5.2, 3.15, -0.32),
      hold = V(0.95, 0.16, 1.25),
      ready = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, -0.6, -0.5)),
      through = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0.9, 1.7));
    let struck = false;
    r.sound.whoosh();
    r.e.play(
      1.15,
      (k) => {
        const a = smoothstep(k, 0, 0.55),
          b = smoothstep(k, 0.68, 0.98);
        bat.position.lerpVectors(batHome.at, hold, a);
        bat.position.y += Math.sin(a * Math.PI) * 0.5 + b * 0.55;
        bat.quaternion
          .copy(batHome.turn)
          .slerp(ready, a)
          .slerp(through, b * b * (3 - 2 * b));
        o.position.lerpVectors(from, hit, Math.min(1, k / 0.86));
        o.position.y += Math.sin(Math.min(1, k / 0.86) * Math.PI) * 1.1;
        if (k > 0.86 && !struck) {
          struck = true;
          r.sound.knock();
          r.puff('star', hit, 4);
        }
        r.e.shadows();
      },
      () =>
        r.e.play(
          0.55,
          (k) => {
            o.position.lerpVectors(hit, glass, k);
            o.position.y += Math.sin(k * Math.PI) * 0.5;
            o.rotateX(0.5);
            r.e.shadows();
          },
          () => {
            const was = windows.open;
            o.visible = false;
            if (!was) {
              r.sound.glass();
              windows.crack(glass);
            }
            r.secret('six');
            r.say(was ? 'Lucky the window was open.' : 'Sorry, aunty!', V(-4.9, 3.7, -0.3), 2400);
            r.e.play(1, (k) => {
              bat.position.lerpVectors(hold, batHome.at, smoothstep(k, 0, 1));
              bat.position.y += Math.sin(k * Math.PI) * 0.8;
              bat.quaternion.copy(through).slerp(batHome.turn, smoothstep(k, 0, 1));
              r.e.shadows();
            });
            setTimeout(
              () => {
                if (!was) r.say('Go and play in the park!', V(-4.9, 3.7, -0.3), 2600);
                o.visible = true;
                o.position.set(-4.9, 3.1, -0.5);
                playing = false;
                kick(3.4, 1, 2.2);
              },
              calm ? 900 : 2700,
            );
          },
        ),
    );
  }
  return {
    step,
    tap(h: Hit) {
      if (h.id === 'bat') {
        six();
        return true;
      }
      if (h.id !== 'ball') return false;
      const d = V().copy(o.position).sub(r.e.camera.position).setY(0).normalize();
      kick(d.x * 4.4 + (Math.random() - 0.5) * 3, 2.6, d.z * 4.4 + (Math.random() - 0.5) * 3);
      r.sound.bounce();
      return true;
    },
    /** Pick it up and throw it. */
    grab(h: Hit): Drag | null {
      if (h.id !== 'ball' || playing) return null;
      held = true;
      const goal = o.position.clone(),
        last = o.position.clone();
      let when = performance.now();
      return {
        move(x, y) {
          const q = r.w.ground(x, y, 0.35);
          if (!q) return;
          goal.set(clamp(q.x, -4.9, 7.1), 0.4, clamp(q.z, -3.3, 4));
          const now = performance.now(),
            dt = Math.max(0.008, (now - when) / 1000);
          when = now;
          last.copy(o.position);
          o.position.lerp(goal, 0.6);
          v.lerp(TMP.copy(o.position).sub(last).divideScalar(dt), 0.4);
          r.e.shadows();
        },
        end() {
          held = false;
          if (performance.now() - when > 90) v.set(0, 0, 0);
          v.clampLength(0, 9);
          v.y = Math.max(v.y, lerp(0, 2.4, Math.min(1, v.length() / 6)));
          rolling = true;
          chased = 0;
        },
      };
    },
    six,
  };
}
const TMP = V();
