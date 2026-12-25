/** The bookcase that turns around when you pull the right book. */
import * as THREE from 'three';
import { damp, smoothstep, V } from './engine';
import { Flat } from './flat';
import { surface } from './surface';
import type { Hit, Room } from './types';

const TMP = V();

export function shelf(r: Room) {
  const { things } = r.w,
    turn = new THREE.Group();
  turn.position.copy(things.bookcase!.position);
  r.w.root.add(turn);
  turn.updateMatrixWorld(true);
  for (const n of ['bookcase', 'books', 'map_spines', 'secretbook', 'map_secretspine', 'neon_hire']) turn.attach(things[n]!);
  // The space behind is dark and hidden until the shelf turns.
  const { nook } = things,
    dark = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 4.42), new Flat({ color: '#1a0710' }));
  dark.position.set(turn.position.x, 2.21, -3.86);
  dark.name = 'dark';
  r.w.root.add(dark);
  nook!.visible = false;
  things.neon_hire!.visible = false;
  const book = [things.secretbook!, things.map_secretspine!],
    z = book.map((b) => b.position.z);
  let open = false,
    busy = false;
  // The sign lights up the side you are not meant to see.
  const sign = things.neon_hire!,
    tube = { a: V(), b: V(), tint: new THREE.Color(0, 0, 0) };
  let glow = 0;
  const middle = r.w.meshes.neon_hire!.position.clone();
  r.w.meshes.bookcase!.material = surface({ tube });
  r.e.each((dt) => {
    glow = damp(glow, open ? 1 : 0, 3, dt);
    if (glow < 0.002 && !open) return;
    tube.tint.set('#ff9a66').multiplyScalar(0.8 * glow);
    sign.updateWorldMatrix(true, false);
    sign.localToWorld(tube.a.copy(middle).add(TMP.set(-0.68, 0, -0.14)));
    sign.localToWorld(tube.b.copy(middle).add(TMP.set(0.68, 0, -0.14)));
  });
  function swing(to: boolean, then?: () => void) {
    if (busy || open === to) return;
    busy = true;
    open = to;
    if (to) {
      nook!.visible = sign.visible = true;
      dark.visible = false;
    }
    const pull = to ? 0.34 : 0;
    if (to) r.sound.paper();
    r.e.play(
      to ? 0.55 : 0.01,
      (k) => {
        if (to) book.forEach((b, i) => (b.position.z = z[i]! + pull * smoothstep(k, 0, 1)));
      },
      () => {
        if (to) r.sound.click();
        setTimeout(
          () => {
            r.sound.printer(0.9);
            r.e.play(
              2.1,
              (k) => {
                const e = k * k * k * (k * (k * 6 - 15) + 10);
                turn.rotation.y = to ? e * Math.PI : Math.PI + e * Math.PI;
                r.e.shadows();
              },
              () => {
                busy = false;
                if (!to) {
                  nook!.visible = sign.visible = false;
                  dark.visible = true;
                  turn.rotation.y = 0;
                  book.forEach((b, i) => (b.position.z = z[i]!));
                }
                then?.();
              },
            );
          },
          to ? 180 : 0,
        );
      },
    );
  }
  return {
    get open() {
      return open;
    },
    /** Also used when you come here by a link or the Back button. */
    show() {
      if (!open) swing(true);
    },
    close() {
      swing(false);
    },
    tap(h: Hit) {
      if (/secret/.test(h.id) && !open) {
        swing(true);
        r.secret('book');
        setTimeout(() => r.visit('nook'), 500);
        return true;
      }
      if (open && /bookcase|neon_hire/.test(h.id)) {
        if (h.at.y < 2.15 && h.at.y > 1.4) {
          r.visit('mail');
          return true;
        }
        r.sound.knock();
        r.puff('star', V(turn.position.x, 2.4, -3), 5);
        return true;
      }
      return false;
    },
  };
}
