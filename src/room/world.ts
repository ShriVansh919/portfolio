/** Loads the room and finds out what the pointer is on. */
import * as THREE from 'three';
import type { Files } from '../files';
import { readModel } from './model';
import { cube, lightMaps, parts, patterns, probeAt, shadowOf, surface, type Look, type RoomData } from './surface';
import { fonts, GROUND, paper, pictures, type Paper } from './papers';
import { Beam } from './beam';
import { Flat } from './flat';
import { outside } from './mood';
import { pause, V, type Engine } from './engine';

/** Things that hang loose. The number is how far they sway. */
const SWAY: Record<string, { sway: number; fall?: [number, number] }> = {
  plant: { sway: 0.035 },
  curtain_l: { sway: 0.05, fall: [4.5, 1.4] },
  curtain_r: { sway: 0.05, fall: [4.5, 1.4] },
};
const TWO_SIDED = ['curtain_l', 'curtain_r', 'plant', 'plane'],
  /** The curtains let the sun through, or there would be little left of it. */
  NO_SHADOW = /^(map_|glow|neon|curtain)/;
const BACK_LIT = ['map_screen', 'map_tv', 'map_phone', 'map_view', 'map_glass_l', 'map_glass_r'];

interface Solid {
  id: string;
  pos: Float32Array;
  index: Uint32Array | Uint16Array;
  box: THREE.Box3;
  node: THREE.Object3D | null;
}

export class World {
  /** Every separate thing, turned the way it was modelled. */
  things: Record<string, THREE.Group> = {};
  meshes: Record<string, THREE.Mesh> = {};
  papers: Record<string, Paper> = {};
  boxes: Record<string, THREE.Box3> = {};
  root = new THREE.Group();
  data!: RoomData & { nodes: Record<string, number[]> };
  private solids: Solid[] = [];
  private static!: THREE.Mesh;
  private pivots: THREE.Vector3[] = [];
  private late: (() => void)[] = [];
  private plain: THREE.Material | null = null;
  /** What the graphics card does by itself while we put the room together: its programs, then the light pictures. */
  finished: Promise<unknown> = Promise.resolve();
  view = outside();
  beam = new Beam();

  constructor(private e: Engine) {
    e.scene.add(this.root);
  }

  /** What needs no files: the patterns, and the handful of programs that draw everything. */
  private async prepare() {
    const one = new THREE.PlaneGeometry(),
      all = new THREE.Scene();
    for (const m of [surface(), new Flat(), this.view, this.beam.shaft.material, this.beam.motes.material, shadowOf()]) {
      const o = new THREE.Mesh(one, m);
      o.frustumCulled = false;
      all.add(o);
    }
    const fine = patterns();
    all.add(fine.sheet);
    await this.e.compile(all);
    this.e.firstUse(all);
    fine.draw(this.e.renderer, this.e.camera);
    one.dispose();
  }

  async load(files: Files, step: (done: number) => void) {
    const drawn = this.prepare();
    let n = 0;
    const tick = () => step(++n / 7);
    const light = lightMaps(this.e, files.pictures, drawn, tick);
    // Whoever waits for these handles their failure. Until then the browser should not complain.
    for (const p of [drawn, light]) p.catch(() => {});
    const [data, meshes] = await Promise.all([
      files.data.then((b) => b.text()).then((t) => JSON.parse(t) as World['data']),
      files.model.then(readModel).then((m) => (tick(), tick(), m)),
      fonts().then(tick),
    ]);
    this.data = data;
    await this.assemble(meshes);
    const snake = files.snake
      .then((b) => createImageBitmap(b))
      .then(
        (b) => this.repaint(this.meshes.map_snake!, printed(b)),
        () => {},
      );
    // The room does not wait long for the snake. It can come home later.
    this.finished = Promise.all([drawn.then(tick), light, Promise.race([snake, new Promise((r) => setTimeout(r, 1200))])]);
    this.finished.catch(() => {});
  }

  private async assemble(meshes: THREE.Mesh[]) {
    const { nodes } = this.data,
      paint: Record<string, () => Paper> = { ...pictures(this.data), map_snake: ground };
    let since = performance.now();
    const rest = async () => {
      if (performance.now() - since > 10) {
        await pause();
        since = performance.now();
      }
    };
    for (const m of meshes) {
      await rest();
      const { name } = m,
        unit = 1 / V().setFromMatrixScale(m.matrixWorld).x;
      this.meshes[name] = m;
      if (name === 'static') {
        this.static = m;
        this.root.attach(m);
        continue;
      }
      const g = new THREE.Group(),
        at = nodes[name] ?? [0, 0, 0, 0, 0, 0, 1];
      g.name = name;
      g.position.set(at[0]!, at[1]!, at[2]!);
      g.quaternion.set(at[3]!, at[4]!, at[5]!, at[6]!);
      this.root.add(g);
      g.updateMatrixWorld(true);
      g.attach(m);
      this.things[name] = g;
      let look: Look = { unit };
      if (SWAY[name]) Object.assign(look, SWAY[name]);
      if (TWO_SIDED.includes(name)) look.side = THREE.DoubleSide;
      if (name === 'keys') look.keys = true;
      if (name.startsWith('map_') && !BACK_LIT.includes(name)) {
        const p = (this.papers[name] = (paint[name] ?? blank)());
        look = {
          ...look,
          picture: p.map,
          rough: name === 'map_whiteboard' ? 0.35 : 0.8,
        };
      }
      if (/^(glow|neon|map_glass)/.test(name)) {
        const c = cube(),
          light = probeAt(this.data);
        this.late.push(() => light(g.position, c.value));
        look.probe = c;
      }
      // Plain things share one material, which is much quicker to draw.
      const plain = Object.keys(look).length === 1 && !['keys'].includes(name);
      m.material = plain ? (this.plain ??= surface()) : surface(look);
      if ((m.castShadow = !NO_SHADOW.test(name))) m.customDepthMaterial = shadowOf(look);
    }
    await pause();
    this.prepareStatic();
    await pause();
    for (const m of Object.values(this.meshes))
      if (m !== this.static) {
        this.addSolid(m.name, m);
        await rest();
      }
  }

  /** The big mesh is one drawing, but every part of it can still move and be clicked. */
  private prepareStatic() {
    const m = this.static,
      g = m.geometry,
      pos = g.attributes.position!,
      col = g.attributes.color!.array,
      index = g.index!.array as Uint32Array,
      list = this.data.groups;
    const unit = 1 / V().setFromMatrixScale(m.matrixWorld).x,
      xyz = points(pos, m.matrixWorld);
    // Near things first and the walls last, so nothing is painted that ends up behind something else.
    const near = list.map(([name, x0, y0, z0, x1, y1, z1]) =>
      /^(walls|slab|floor|window|rug)$/.test(name) ? -1e3 : (x0 + x1) * 0.52 + (y0 + y1) * 0.28 + (z0 + z1) * 0.8,
    );
    const from = index.slice(),
      size = new Uint32Array(list.length),
      start = new Uint32Array(list.length);
    const part = (i: number) => col[from[i]! * 4 + 3]!;
    for (let i = 0; i < from.length; i += 3) size[part(i)]! += 3;
    let next = 0;
    for (const i of list.map((_, i) => i).sort((a, b) => near[b]! - near[a]!)) {
      start[i] = next;
      next += size[i]!;
    }
    const to = start.slice();
    for (let i = 0; i < from.length; i += 3) {
      const g = part(i),
        o = to[g]!;
      index[o] = from[i]!;
      index[o + 1] = from[i + 1]!;
      index[o + 2] = from[i + 2]!;
      to[g] = o + 3;
    }
    m.renderOrder = 1;
    list.forEach(([name, x0, y0, z0, x1, y1, z1], i) => {
      const box = new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1));
      this.boxes[name] = box;
      if (name !== 'fairy')
        this.solids.push({ id: name, pos: xyz, index: index.subarray(start[i], start[i]! + size[i]!), box, node: null });
      const c = box.getCenter(V());
      if (y0 < 0.4) c.y = y0;
      this.pivots.push(c.clone());
      const l = m.worldToLocal(c);
      parts.set(i, l.x, l.y, l.z, 1);
    });
    const look = { grouped: true, unit };
    m.material = surface(look);
    m.customDepthMaterial = shadowOf(look);
    m.castShadow = true;
    m.frustumCulled = false;
    g.boundingSphere = new THREE.Sphere(V(), 1.75); // Its points lie between -1 and 1.
  }
  addSolid(id: string, m: THREE.Mesh) {
    const g = m.geometry,
      xyz = points(g.attributes.position!),
      box = new THREE.Box3().setFromArray(xyz);
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const { min: a, max: b } = box;
    // Neon letters are thin. A click between them means the sign too.
    if (/^neon_/.test(id))
      this.solids.push({
        id,
        pos: new Float32Array([a.x, a.y, b.z, b.x, a.y, b.z, b.x, b.y, b.z, a.x, b.y, b.z]),
        index: new Uint32Array([0, 1, 2, 0, 2, 3]),
        box,
        node: m,
      });
    else this.solids.push({ id, pos: xyz, index: g.index!.array as Uint32Array, box, node: m });
    this.boxes[id] = box.clone().applyMatrix4(m.matrixWorld);
  }

  /** Grows one part of the room. 0 hides it, 1 is its real size. */
  scale(i: number, s: number) {
    parts.size(i, s);
  }
  groupIndex(name: string) {
    return this.data.groups.findIndex((g) => g[0] === name);
  }
  pivot(i: number) {
    return this.pivots[i]!;
  }

  private ray = new THREE.Raycaster();
  private local = new THREE.Ray();
  private inv = new THREE.Matrix4();
  private spot = V();
  /** What is under a point on the page, if anything. */
  pick(x: number, y: number, skip?: (id: string) => boolean): { id: string; at: THREE.Vector3; far: number } | null {
    const e = this.e;
    this.ray.setFromCamera(new THREE.Vector2((x / e.w) * 2 - 1, 1 - (y / e.h) * 2), e.camera);
    let best: { id: string; at: THREE.Vector3; far: number } | null = null;
    for (const s of this.solids) {
      if (skip?.(s.id)) continue;
      const r = this.local.copy(this.ray.ray);
      if (s.node) {
        let n: THREE.Object3D | null = s.node,
          shown = true;
        while (n) {
          shown &&= n.visible;
          n = n.parent;
        }
        if (!shown) continue;
        r.applyMatrix4(this.inv.copy(s.node.matrixWorld).invert());
      }
      if (!r.intersectBox(s.box, this.spot) && !s.box.containsPoint(r.origin)) continue;
      const t = cast(r, s);
      if (t === Infinity) continue;
      const at = r.at(t, V());
      if (s.node) at.applyMatrix4(s.node.matrixWorld);
      const far = at.distanceTo(this.ray.ray.origin);
      if (!best || far < best.far) best = { id: s.id, at, far };
    }
    return best;
  }
  /** Where a point on the page lands on one flat surface, 0 to 1 both ways. */
  uv(name: string, x: number, y: number): THREE.Vector2 | null {
    const e = this.e,
      m = this.meshes[name]!;
    this.ray.setFromCamera(new THREE.Vector2((x / e.w) * 2 - 1, 1 - (y / e.h) * 2), e.camera);
    return this.ray.intersectObject(m, false)[0]?.uv?.clone() ?? null;
  }
  ground(x: number, y: number, height = 0) {
    const e = this.e;
    this.ray.setFromCamera(new THREE.Vector2((x / e.w) * 2 - 1, 1 - (y / e.h) * 2), e.camera);
    return this.ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -height), V());
  }

  /** Keeps the few unbaked things in step with the light. */
  step() {
    for (const light of this.late) light();
  }

  /** Puts another picture on a printed surface. */
  repaint(m: THREE.Mesh, picture: THREE.Texture, rough = 0.8) {
    m.material = surface({ picture, rough, unit: 1 / V().setFromMatrixScale(m.matrixWorld).x });
  }
  /** Lights things by what is around them instead of where they stood, for things that move about. */
  lit(names: string[], look: Look = {}) {
    const c = cube();
    for (const n of names) {
      const m = this.meshes[n]!;
      m.material = surface({ probe: c, unit: 1 / V().setFromMatrixScale(m.matrixWorld).x, ...look });
    }
    const light = probeAt(this.data);
    return (at: THREE.Vector3) => light(at, c.value);
  }
}
/** Where every point is, as plain numbers. The model keeps them squeezed, and unpacking all at once is much quicker than one by one. */
function points(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, to = new THREE.Matrix4()) {
  const { array: a, itemSize: n, count, normalized } = pos,
    k = normalized ? 1 / 32767 : 1,
    m = to.elements,
    out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = a[i * n]! * k,
      y = a[i * n + 1]! * k,
      z = a[i * n + 2]! * k;
    for (let j = 0; j < 3; j++) out[i * 3 + j] = m[j]! * x + m[j + 4]! * y + m[j + 8]! * z + m[j + 12]!;
  }
  return out;
}

/** A picture we were given, as something to print on a surface. */
function printed(b: ImageBitmap) {
  const t = new THREE.Texture(b);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
const ground = () =>
  paper(8, 8, (g) => {
    g.fillStyle = GROUND;
    g.fillRect(0, 0, 8, 8);
  });
/** Plain paper, until the thing that owns the surface draws on it. */
const blank = () =>
  paper(8, 8, (g) => {
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, 8, 8);
  });

/** Nearest triangle along a ray. */
function cast(r: THREE.Ray, s: Solid) {
  const { pos: p, index: ix } = s,
    ox = r.origin.x,
    oy = r.origin.y,
    oz = r.origin.z,
    dx = r.direction.x,
    dy = r.direction.y,
    dz = r.direction.z;
  let best = Infinity;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i]! * 3,
      b = ix[i + 1]! * 3,
      c = ix[i + 2]! * 3,
      ax = p[a]!,
      ay = p[a + 1]!,
      az = p[a + 2]!;
    const e1x = p[b]! - ax,
      e1y = p[b + 1]! - ay,
      e1z = p[b + 2]! - az,
      e2x = p[c]! - ax,
      e2y = p[c + 1]! - ay,
      e2z = p[c + 2]! - az;
    const hx = dy * e2z - dz * e2y,
      hy = dz * e2x - dx * e2z,
      hz = dx * e2y - dy * e2x,
      det = e1x * hx + e1y * hy + e1z * hz;
    if (det > -1e-12 && det < 1e-12) continue;
    const f = 1 / det,
      sx = ox - ax,
      sy = oy - ay,
      sz = oz - az,
      u = f * (sx * hx + sy * hy + sz * hz);
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y,
      qy = sz * e1x - sx * e1z,
      qz = sx * e1y - sy * e1x,
      v = f * (dx * qx + dy * qy + dz * qz);
    if (v < 0 || u + v > 1) continue;
    const t = f * (e2x * qx + e2y * qy + e2z * qz);
    if (t > 1e-6 && t < best) best = t;
  }
  return best;
}
