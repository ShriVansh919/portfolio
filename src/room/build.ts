/** Puts the room together piece by piece, and takes it apart again. */
import * as THREE from 'three';
import { clamp, smoothstep, type Engine } from './engine';
import { air } from './surface';
import type { World } from './world';

const SHELL = /^(slab|floor|walls|nook|turntable)/,
  FIRST = /^(window|sash|map_view|curtain|desk|sideboard|cabinet|bench|daybed|rug|map_rug|table|sockets)/,
  SECOND =
    /^(chair|throw|quilt|stool|beanbag|monitor|map_screen|tower|glow_tower|tv|map_tv|planter|fan$|whiteboard|map_whiteboard|aeroboard|backpack)/;
const pop = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2);

export class Builder {
  private items: { at: number; set(s: number): void }[] = [];
  constructor(
    private e: Engine,
    w: World,
  ) {
    const when = (name: string, x: number, z: number) =>
      SHELL.test(name)
        ? name === 'slab'
          ? 0
          : 0.08
        : (FIRST.test(name) ? 0.34 : SECOND.test(name) ? 0.72 : 1.05) + clamp((x + 5.2) / 10.8 + (z + 3.6) / 7.8, 0, 2) * 0.24;
    w.data.groups.forEach(([name], i) => {
      const p = w.pivot(i);
      this.items.push({ at: when(name, p.x, p.z), set: (s) => w.scale(i, s) });
    });
    for (const o of w.root.children) {
      if ((o as THREE.Mesh).isMesh && o.name === 'static') continue;
      const p = o.position,
        size = o.scale.clone(),
        loose = p.lengthSq() < 0.01,
        shown = o.visible;
      this.items.push({
        at: loose ? 1.5 : when(o.name, p.x, p.z),
        set: (s) => {
          if (loose) {
            if (shown) o.visible = s > 0.5;
          } else o.scale.copy(size).multiplyScalar(Math.max(s, 0.0001));
        },
      });
    }
  }
  all(s: number) {
    for (const i of this.items) i.set(s);
    this.e.shadows();
  }
  show(then?: () => void) {
    const len = 2.15;
    this.e.play(
      len,
      (k) => {
        for (const i of this.items) i.set(k === 1 ? 1 : pop((k * len - i.at) / 0.42));
        air.uBare.value = 0.76 * (1 - smoothstep(k, 0.42, 1));
        this.e.shadows();
      },
      then,
    );
  }
  hide(then?: () => void) {
    const len = 1.7;
    this.e.play(
      len,
      (k) => {
        for (const i of this.items) i.set(k === 1 ? 0 : 1 - clamp((k * len - (2 - i.at) * 0.62) / 0.3, 0, 1) ** 2);
        air.uBare.value = 0.76 * smoothstep(k, 0, 0.35);
        this.e.shadows();
      },
      then,
    );
  }
}
