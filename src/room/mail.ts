/** Say hi: write a line and it leaves as a paper plane. */
import * as THREE from 'three';
import { me } from '../content';
import { make } from '../ui';
import { calm, V } from './engine';
import { FLIGHT, SHOTS } from './shots';
import type { Room, Stop } from './types';
import type { Windows } from './windows';

export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function mail(r: Room, windows: Windows): Stop {
  const plane = r.w.things.plane!,
    mesh = r.w.meshes.plane!,
    home = plane.position.clone(),
    rest = plane.quaternion.clone(),
    light = r.w.lit(['plane'], { side: THREE.DoubleSide });
  let flying = false;
  mesh.castShadow = true;
  // Once round the room, then out.
  const path = new THREE.CatmullRomCurve3(
      [
        home.clone(),
        V(-2.7, 1.9, -1.4),
        V(-0.6, 2.7, 0.4),
        V(1.2, 3.3, 1.6),
        V(0.2, 3.7, 2.8),
        V(-2.4, 3.5, 1.9),
        V(-4, 3.05, -0.1),
        V(-5.6, 2.98, -0.42),
      ],
      false,
      'centripetal',
    ),
    ahead = V(),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    was = V();
  function fly(then: () => void) {
    if (flying) return;
    flying = true;
    windows.swing(true);
    r.sound.paper();
    if (!calm) r.e.look(FLIGHT, 0.65);
    r.e.play(
      3.4,
      (k) => {
        const e = k < 0.12 ? (k * k) / 0.24 : k - 0.06,
          u = Math.min(1, e / 0.94);
        path.getPointAt(u, plane.position);
        path.getPointAt(Math.min(1, u + 0.012), ahead);
        if (ahead.distanceToSquared(plane.position) > 1e-6) {
          path.getTangentAt(u, was);
          const side = path.getTangentAt(Math.min(1, u + 0.05), V()).cross(was).y;
          M.lookAt(ahead, plane.position, V(side * 9, 1, 0).normalize());
          Q.setFromRotationMatrix(M);
          plane.quaternion.slerp(Q, 0.25);
        }
        plane.scale.setScalar(calm ? 1 : 1 + 0.9 * Math.sin(Math.min(1, k * 1.05) * Math.PI));
        r.e.shadows();
      },
      () => {
        plane.visible = false;
        windows.leave({ x: 0.36, y: 0.5 });
        then();
        setTimeout(() => {
          if (r.at() === 'mail') r.e.look(SHOTS.mail, 0.72);
        }, 1700);
        setTimeout(back, 6500);
      },
    );
  }
  function back() {
    plane.position.copy(home);
    plane.quaternion.copy(rest);
    plane.visible = true;
    flying = false;
    windows.swing(false);
    if (!calm) {
      plane.scale.setScalar(0.01);
      r.e.play(0.6, (k) => {
        plane.scale.setScalar(1 - (1 - k) ** 3 + Math.sin(k * Math.PI) * 0.15);
        r.e.shadows();
      });
    }
  }
  return {
    controls() {
      const el = make<HTMLFormElement>(
          `<form><label>Your message<textarea rows="3" maxlength="1200" placeholder="Hi Vansh, I saw your room and"></textarea></label><div class="row"><button class="btn hot">Send it flying</button><button class="btn" type="button" data-copy>Copy email</button></div><p class="tip" role="status">It opens your email app with the message ready.</p></form>`,
        ),
        box = el.querySelector('textarea')!,
        tip = el.querySelector('.tip')!,
        button = el.querySelector<HTMLElement>('[data-copy]')!;
      el.onsubmit = (e) => {
        e.preventDefault();
        const to = `mailto:${me.email}?subject=${encodeURIComponent('Hello from your room')}&body=${encodeURIComponent(box.value.trim())}`;
        tip.textContent = 'Off it goes.';
        fly(() => {
          tip.textContent = `Your email app should be open. If not, write to ${me.email}`;
          location.href = to;
        });
      };
      button.onclick = async () => {
        const ok = await copy(me.email);
        button.textContent = ok ? 'Copied' : me.email;
        r.sound.tap();
        setTimeout(() => (button.textContent = 'Copy email'), ok ? 1800 : 8000);
      };
      return el;
    },
    tap(h) {
      if (h.id === 'plane') {
        fly(() => {});
        return true;
      }
      if (h.id === 'postbox') {
        r.bounce('postbox');
        r.sound.knock();
        r.ui.panel.querySelector('textarea')?.focus({ preventScroll: true });
        return true;
      }
      return false;
    },
    cursor: (id) => (/plane|postbox/.test(id) ? 'pointer' : ''),
    step() {
      if (plane.visible) light(plane.position);
    },
  };
}
