/** The cat. Sleeps on the rug, wakes up if you pet her enough, then goes where you click. */
import * as THREE from 'three';
import { calm, clamp, damp, ease, lerp, smoothstep, Spring, TAU, V } from './engine';
import { Flat } from './flat';
import { pen } from './papers';
import { cube, dress, probeAt, shadowOf, surface } from './surface';
import type { Hit, Room } from './types';

/** Round things on the floor to walk around: x, z, size. */
export const BLOCKS: [number, number, number][] = [
  [2.05, -1.15, 0.7],
  [-4.4, 1.24, 0.46],
  [6.17, 0.7, 1.08],
  [6.17, 2, 1.08],
  [6.17, 3.3, 1.08],
  [4.82, 0.4, 0.42],
  [-4.6, -1.6, 0.8],
  [-4.6, -0.3, 0.8],
  [-4.6, 3.1, 0.72],
  [-4.48, -3.08, 0.46],
  [-3.05, -3.1, 0.75],
  [-1.85, -3.1, 0.75],
  [3.66, -2.8, 0.8],
  [6.28, -3.3, 1.1],
];
/** How high the floor is. The rug is a little thicker. */
export const floorAt = (x: number, z: number) => (Math.hypot(x + 0.35, z - 1) < 2.06 ? 0.05 : 0);
const BED = V(-1.02, 0.05, 1.25),
  HOP_FROM = V(0.98, 0, -1.42),
  KEYS_AT = V(2.13, 1.5, -2.2);
type Mode = 'sleep' | 'sit' | 'go' | 'hop' | 'type';

/** A soft dark patch under something that moves. */
export function blob(r: Room, w: number, d: number, power = 0.42) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = pen(c, true),
    k = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  k.addColorStop(0, `rgba(28,10,6,${power})`);
  k.addColorStop(0.5, `rgba(28,10,6,${power * 0.45})`);
  k.addColorStop(1, 'rgba(28,10,6,0)');
  g.fillStyle = k;
  g.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new Flat({ map, glass: true, lies: true }));
  m.renderOrder = 1;
  r.w.root.add(m);
  return m;
}

export class Cat {
  mode: Mode = 'sleep';
  readonly at = BED.clone();
  private root = new THREE.Group();
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private legs: THREE.Group[];
  private lids: THREE.Object3D;
  private bed: THREE.Group;
  private shade: ReturnType<typeof blob>;
  private probe = cube();
  private lightAt: ReturnType<typeof probeAt>;
  private tail!: THREE.Mesh;
  private facing = 0.6;
  private goal = BED.clone();
  private then: (() => void) | null = null;
  private speed = 0;
  private pace = 1.5;
  private phase = 0;
  private sit = new Spring(0, 0, 90, 14);
  private stretch = 0;
  private blink = 2;
  private tired = 0;
  private pets = 0;
  private snore = 3;
  private yaw = 0;
  private nod = 0;
  private hop = { from: V(), to: V(), k: 1, up: 0 };
  private pawAt = 0;
  private follow: (() => THREE.Vector3 | null) | null = null;
  private grow = new Spring(1, 1, 190, 13);
  /** Presses a key on the keyboard. */
  onKey: (i: number) => void = () => {};

  constructor(private r: Room) {
    const t = r.w.things,
      parts = ['cat_body', 'cat_head', 'cat_eyes', 'cat_lids', 'cat_leg_fl', 'cat_leg_fr', 'cat_leg_bl', 'cat_leg_br'];
    this.lightAt = probeAt(r.w.data);
    this.bed = t.cat_sleep!;
    this.lids = t.cat_lids!;
    for (const n of parts) {
      const m = r.w.meshes[n]!;
      m.material = surface({ probe: this.probe, unit: 1 / V().setFromMatrixScale(m.matrixWorld).x });
    }
    // Everything hangs from the hip, so sitting is one turn.
    this.torso.position.copy(HIP);
    this.head.position.copy(HEAD).sub(HIP);
    for (const n of ['cat_head', 'cat_eyes', 'cat_lids']) {
      t[n]!.position.set(0, 0, 0);
      this.head.add(t[n]!);
    }
    t.cat_body!.position.copy(HIP).negate();
    this.torso.add(t.cat_body!, this.head);
    this.legs = parts.slice(4).map((n) => t[n]!);
    this.root.add(this.torso, ...this.legs);
    this.root.visible = false;
    r.w.root.add(this.root);
    this.makeTail();
    this.shade = blob(r, 0.75, 1.15);
    this.shade.visible = false;
  }
  get awake() {
    return this.mode !== 'sleep';
  }

  // ---------- Tail: a tube that is bent again every frame ----------
  private makeTail() {
    const g = new THREE.TubeGeometry(new THREE.LineCurve3(V(), V(0, 0, 1)), T, 0.05, 8),
      F = new THREE.Color('#ef8a3a'),
      D = new THREE.Color('#c4601f'),
      C = new THREE.Color('#fbe8cb');
    dress(
      g,
      1,
      (i) => {
        const k = Math.floor(i / 9);
        return k > T - 5 ? C : k % 3 === 1 ? D : F;
      },
      5,
    );
    this.tail = new THREE.Mesh(g, surface({ probe: this.probe }));
    this.tail.frustumCulled = false;
    this.tail.castShadow = true;
    this.tail.customDepthMaterial = shadowOf();
    this.root.add(this.tail);
  }
  private bendTail(t: number, sit: number, move: number) {
    const base = this.torso.localToWorld(TMP.set(0, 0.45, -0.42).sub(HIP));
    this.root.worldToLocal(base);
    const p = base.clone(),
      g = this.tail.geometry,
      pos = g.attributes.position as THREE.BufferAttribute,
      nor = g.attributes.normal as THREE.BufferAttribute,
      side = V(),
      up = V(),
      dir = V(),
      q = V();
    for (let i = 0; i <= T; i++) {
      const s = i / T,
        lift = lerp(lerp(-0.35 + s * 2.1, 1.0 - s * 0.7 + 0.25 * Math.sin(t * 5 + s * 3), move), -0.5 + s * 0.45, sit),
        swing = (Math.sin(t * lerp(1.5, 4, move) - s * 2.4) * 0.7 * s + sit * s * 1.5) * (calm ? 0.4 : 1);
      dir.set(Math.sin(swing) * Math.cos(lift), Math.sin(lift), -Math.cos(swing) * Math.cos(lift));
      side.set(0, 1, 0).cross(dir).normalize();
      up.crossVectors(dir, side);
      const cap = TIP[T - i] ?? 0,
        rad = 0.056 * (1 - s * 0.2) * Math.sqrt(1.0004 - cap * cap);
      for (let j = 0; j <= 8; j++) {
        const a = (j / 8) * TAU;
        q.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        pos.setXYZ(i * 9 + j, p.x + q.x * rad, p.y + q.y * rad, p.z + q.z * rad);
        q.multiplyScalar(Math.sqrt(1.0004 - cap * cap)).addScaledVector(dir, cap);
        nor.setXYZ(i * 9 + j, q.x, q.y, q.z);
      }
      p.addScaledVector(dir, i < T - TIP.length ? 0.062 : ((TIP[T - i - 1] ?? 0) - cap) * 0.046);
      p.y = Math.max(0.06, p.y);
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }

  // ---------- What she does ----------
  tap(h: Hit) {
    if (!h.id.startsWith('cat')) return false;
    const top = (this.awake ? this.at : BED).clone().add(V(0, 0.75, 0));
    this.pets++;
    this.tired = 0;
    this.r.puff('heart', top, 3);
    this.r.secret('pet');
    if (this.mode === 'sleep') {
      this.r.sound.purr();
      if (!calm) this.grow.v = -2.4;
      if (this.pets >= 3) {
        this.wake();
        this.r.say('Fine. I am up.', 'cat', 2400);
        this.r.ui.say('Now click the floor. She will follow.', 6000);
      } else this.r.say(this.pets === 1 ? 'Purr.' : 'Mrrp?', 'cat', 1600);
    } else {
      this.r.sound[Math.random() < 0.5 ? 'purr' : 'meow']();
      this.r.say(['Purr.', 'Meow.', 'Again.', 'A little to the left.'][this.pets % 4]!, 'cat', 1600);
    }
    return true;
  }
  wake() {
    if (this.awake) return;
    this.mode = 'sit';
    this.at.copy(BED);
    this.facing = 0.6;
    this.stretch = 1.4;
    this.sit.x = this.sit.to = 0;
    this.bed.visible = false;
    this.root.visible = this.shade.visible = true;
    this.grow.x = 0.72;
    this.grow.to = 1;
    this.r.sound.meow();
    this.r.e.shadows();
  }
  private sleep() {
    this.mode = 'sleep';
    this.pets = 0;
    this.root.visible = this.shade.visible = false;
    this.bed.visible = true;
    this.grow.x = 0.8;
    this.r.e.shadows();
  }
  /** Walks somewhere on the floor. */
  walk(to: THREE.Vector3, pace = 1.7, then: (() => void) | null = null) {
    if (this.mode === 'sleep' || this.mode === 'hop') return;
    if (this.mode === 'type') {
      this.down();
      return;
    }
    this.goal.set(clamp(to.x, -4, 6.8), 0, clamp(to.z, -3.2, 3.8));
    for (const [x, z, s] of BLOCKS) {
      const dx = this.goal.x - x,
        dz = this.goal.z - z,
        d = Math.hypot(dx, dz) || 0.01;
      if (d < s + 0.3) {
        this.goal.x = x + (dx / d) * (s + 0.32);
        this.goal.z = z + (dz / d) * (s + 0.32);
      }
    }
    this.mode = 'go';
    this.pace = pace;
    this.then = then;
    this.tired = 0;
    this.follow = null;
  }
  /** Runs after something that moves. */
  chase(get: () => THREE.Vector3 | null) {
    if (this.mode !== 'sit' && this.mode !== 'go') return;
    const p = get();
    if (!p) return;
    this.walk(p, 3.3);
    this.follow = get;
  }
  private jump(to: THREE.Vector3, up: number, then: () => void) {
    this.hop = { from: this.at.clone(), to: to.clone(), k: 0, up };
    this.mode = 'hop';
    this.then = then;
    this.sit.to = 0;
  }
  /** Takes over the keyboard when nobody is using it. */
  typing() {
    this.wake();
    this.walk(HOP_FROM, 2.6, () =>
      this.jump(KEYS_AT, 0.7, () => {
        this.mode = 'type';
        this.facing = Math.PI;
        this.sit.to = 1;
        this.pawAt = 0;
      }),
    );
  }
  /** Off the desk and back to bed. */
  down() {
    if (this.mode === 'type')
      this.jump(HOP_FROM, 0.25, () => {
        this.mode = 'sit';
        this.home();
      });
    else if (this.mode === 'go') this.home();
  }
  private home() {
    this.walk(BED, 1.5, () => this.sleep());
    this.goal.set(BED.x, 0, BED.z);
  }

  step(dt: number, t: number) {
    const { r } = this;
    this.grow.to = 1;
    const s = calm ? 1 : this.grow.step(dt);
    if (this.mode === 'sleep') {
      const b = calm ? 0 : Math.sin(t * 1.35) * 0.017;
      this.bed.scale.set(2 - s + b * 0.4, s + b, 2 - s + b * 0.4);
      if (!calm && (this.snore -= dt) < 0) {
        this.snore = 2.6;
        r.puff('z', BED.clone().add(V(0.32, 0.55, 0.25)), 1);
      }
      return;
    }
    const was = this.at.clone();
    this.tired += dt;
    this.stretch = Math.max(0, this.stretch - dt);
    if (this.mode === 'go') {
      if (this.follow) {
        const p = this.follow();
        if (p) this.goal.set(clamp(p.x, -4, 6.8), 0, clamp(p.z, -3.2, 3.8));
        else this.follow = null;
      }
      const dx = this.goal.x - this.at.x,
        dz = this.goal.z - this.at.z,
        far = Math.hypot(dx, dz),
        step = V(dx / (far || 1), 0, dz / (far || 1));
      for (const [x, z, size] of BLOCKS) {
        const ox = this.at.x - x,
          oz = this.at.z - z,
          d = Math.hypot(ox, oz),
          near = size + 0.55 - d;
        if (near > 0 && far > 0.5) {
          const side = Math.sign(ox * step.z - oz * step.x) || 1;
          step.x += (ox / d) * near * 1.6 + (oz / d) * -side * near * 2.2;
          step.z += (oz / d) * near * 1.6 + (ox / d) * side * near * 2.2;
        }
      }
      const want = Math.atan2(step.x, step.z),
        turn = Math.atan2(Math.sin(want - this.facing), Math.cos(want - this.facing));
      this.facing += clamp(turn, -7 * dt, 7 * dt);
      this.speed = damp(
        this.speed,
        this.stretch > 0 ? 0 : this.pace * clamp(Math.cos(turn) * 1.3, 0.12, 1) * clamp(far * 2.2, 0.25, 1),
        8,
        dt,
      );
      this.at.x += Math.sin(this.facing) * this.speed * dt;
      this.at.z += Math.cos(this.facing) * this.speed * dt;
      this.sit.to = 0;
      if (far < (this.follow ? 0.42 : 0.12)) {
        if (this.follow) {
          this.follow = null;
          this.tired = 0;
        }
        this.mode = 'sit';
        const next = this.then;
        this.then = null;
        next?.();
      }
    } else this.speed = damp(this.speed, 0, 10, dt);
    if (this.mode === 'hop') {
      const h = this.hop;
      h.k = calm ? 1 : Math.min(1, h.k + dt / 0.62);
      const e = smoothstep(h.k, 0.12, 0.94);
      this.at.lerpVectors(h.from, h.to, e);
      this.at.y += Math.sin(clamp((h.k - 0.1) / 0.84, 0, 1) * Math.PI) * h.up;
      this.facing = lerpAngle(this.facing, Math.atan2(h.to.x - h.from.x, h.to.z - h.from.z), ease(dt, 12));
      if (h.k === 1) {
        const next = this.then;
        this.then = null;
        this.mode = 'sit';
        next?.();
      }
    } else if (this.mode !== 'type') this.at.y = damp(this.at.y, floorAt(this.at.x, this.at.z), 16, dt);
    if (this.mode === 'sit') {
      this.sit.to = this.stretch > 0 ? 0 : 1;
      if (this.tired > 26) this.home();
    }
    if (this.mode === 'type') {
      this.facing = lerpAngle(this.facing, Math.PI, ease(dt, 10));
      if ((this.pawAt -= dt) < 0) {
        this.pawAt = 0.12 + Math.random() * 0.22;
        this.phase += Math.PI;
        this.onKey(Math.floor(Math.random() * 26));
      }
    }

    // ---------- Pose ----------
    const sit = clamp(calm ? this.sit.to : this.sit.step(dt), -0.1, 1.15),
      run = clamp(this.speed / 3.3, 0, 1),
      move = clamp(this.speed / 0.7, 0, 1),
      air = this.mode === 'hop' ? 1 : 0;
    this.phase += this.speed * dt * lerp(9.4, 6.2, run);
    const long = this.stretch > 0 ? Math.sin((1 - this.stretch / 1.4) * Math.PI) : 0;
    this.torso.rotation.x = -0.49 * sit + 0.34 * long + air * lerp(-0.5, 0.4, this.hop.k) + run * 0.1 * Math.sin(this.phase * 2);
    this.torso.position.set(0, HIP.y - 0.17 * sit + Math.abs(Math.sin(this.phase)) * 0.016 * move + 0.03 * long, HIP.z);
    this.legs.forEach((l, i) => {
      const front = i < 2,
        a = this.phase + (i === 0 || i === 3 ? 0 : Math.PI),
        sw = Math.sin(a) * lerp(0.42, 0.78, run) * move,
        fold = 1 - 0.2 * Math.max(0, Math.cos(a)) * move,
        paw = this.mode === 'type' && front ? Math.max(0, Math.sin(t * 13 + i * Math.PI)) : 0;
      const b = LEGS[i]!;
      if (front) {
        TMP.copy(b)
          .sub(HIP)
          .applyEuler(EUL.set(this.torso.rotation.x, 0, 0))
          .add(this.torso.position);
        l.position.copy(TMP);
        const reach = clamp((TMP.y - 0.0) / 0.365, 0.4, 1.5);
        l.scale.set(1, reach * fold * (1 - paw * 0.16), 1);
        l.rotation.x = -sw - 0.55 * long - paw * 0.35 - air * lerp(0.9, -0.5, this.hop.k);
      } else {
        l.position.set(b.x * (1 + sit * 0.25), b.y - 0.17 * sit + 0.02 * long, b.z + 0.13 * sit);
        l.scale.set(1 + sit * 0.15, (1 - 0.47 * sit) * fold, 1 + sit * 0.35);
        l.rotation.x = -sw - 0.12 * sit + air * lerp(0.7, -0.5, this.hop.k);
      }
    });
    // She looks at your pointer.
    const look = this.mode === 'type' ? null : r.w.ground(((r.e.lookX + 1) / 2) * r.e.w, ((r.e.lookY + 1) / 2) * r.e.h, 0.5);
    let yaw = 0,
      nod = 0.05;
    if (look && this.mode === 'sit') {
      const dx = look.x - this.at.x,
        dz = look.z - this.at.z;
      yaw = clamp(wrap(Math.atan2(dx, dz) - this.facing), -1.05, 1.05);
      nod = clamp(0.35 - Math.hypot(dx, dz) * 0.12, -0.25, 0.3);
    }
    this.yaw = damp(this.yaw, yaw, 5, dt);
    this.nod = damp(this.nod, nod, 5, dt);
    this.head.rotation.set(-this.torso.rotation.x + this.nod - 0.12 * long + (this.mode === 'type' ? 0.32 : 0), this.yaw, 0, 'YXZ');
    this.head.position.copy(HEAD).sub(HIP);
    this.head.position.y += Math.sin(this.phase * 2) * 0.008 * move;
    this.blink -= dt;
    if (this.blink < -0.14) this.blink = 1.6 + Math.random() * 3.4;
    this.lids.visible = this.blink < 0 || long > 0.3;
    this.root.position.copy(this.at);
    this.root.rotation.y = this.facing;
    this.root.scale.set(1 + (1 - s) * 0.4, s, 1 + (1 - s) * 0.4);
    this.root.updateMatrixWorld(true);
    this.bendTail(t, sit, move);
    this.shade.position.set(this.at.x, (this.mode === 'type' ? 1.503 : floorAt(this.at.x, this.at.z)) + 0.006, this.at.z);
    this.shade.rotation.y = this.facing;
    this.shade.material.alpha = clamp(1 - (this.at.y - this.shade.position.y) * 1.4, 0, 1);
    this.lightAt(TMP.copy(this.at).setY(this.at.y + 0.4), this.probe.value);
    if (was.distanceToSquared(this.at) > 1e-7 || !this.sit.still || long > 0) r.e.shadows();
  }
}
/** How far each of the last rings has closed, counted from the tip. */
const TIP = [1, 0.76, 0.38];
const T = 16,
  HIP = V(0, 0.36, -0.27),
  HEAD = V(0, 0.66, 0.44),
  LEGS = [V(-0.095, 0.365, 0.25), V(0.095, 0.365, 0.25), V(-0.1, 0.365, -0.27), V(0.1, 0.365, -0.27)],
  TMP = V(),
  EUL = new THREE.Euler();
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  lerpAngle = (a: number, b: number, k: number) => a + wrap(b - a) * k;
