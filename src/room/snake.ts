/** The old poster. It only moves when nobody is looking at it. */
import * as THREE from 'three';
import { calm, damp, V } from './engine';
import { Flat } from './flat';
import type { Hit, Room, Stop } from './types';

/** How long it can hold still while you stare at it, in seconds. */
const PATIENCE = 4.5;
const SAID = ['while (true)', 'It was here before the room.', 'Look away. Go on.'];

export function snake(r: Room): Stop & { watch(id: string | undefined): void } {
  const disc = r.w.things.map_snake!,
    home = disc.quaternion.clone(),
    Q = new THREE.Quaternion(),
    OUT = V(0, 0, 1);
  const ember = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new Flat({ kind: 'glow', add: true, color: '#ff3a12' }));
  ember.position.set(-0.19, 0.54, 0.035);
  ember.renderOrder = 5;
  disc.add(ember);
  /** The print and its paper take a little more light than they get, most of all in the dark. */
  const inks = [r.w.meshes.map_poster!, r.w.meshes.map_snake!];
  let angle = 0,
    speed = 0,
    stare = 0,
    seen = false,
    said = 0;
  return {
    watch(id) {
      seen = /snake|poster/.test(id ?? '');
    },
    enter() {
      stare = 0;
    },
    tap(h: Hit) {
      if (!/snake|poster/.test(h.id)) return false;
      r.say(SAID[said++ % SAID.length]!, 'poster', 2600);
      return true;
    },
    step(dt, t, here) {
      stare = here ? stare + dt : 0;
      const loose = here && stare > PATIENCE;
      if (loose) r.secret('snake');
      speed = damp(speed, loose ? 0.16 : here || seen ? 0 : 0.05, here ? 1.2 : 4, dt);
      angle += calm ? 0 : speed * dt;
      disc.quaternion.copy(home).multiply(Q.setFromAxisAngle(OUT, angle));
      r.mood.gloom = damp(r.mood.gloom, here ? 1 : 0, here ? 1.6 : 2.4, dt);
      const g = r.mood.gloom,
        gain = 1.5 + 0.7 * r.mood.dark * (1 - g) + 3.6 * g * g;
      for (const m of inks) ((m.material as THREE.RawShaderMaterial).uniforms.uColour!.value as THREE.Color).setScalar(gain);
      ember.material.alpha = (0.12 + 0.5 * g) * (0.4 + 0.6 * Math.max(r.mood.dark, g)) * (calm ? 1 : 0.82 + 0.18 * Math.sin(t * 1.3));
    },
  };
}
