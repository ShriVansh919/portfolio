/** The printer that prints the resume. */
import type * as THREE from 'three';
import { me } from '../content';
import { resume } from '../resume';
import { make } from '../ui';
import { V } from './engine';
import { paper, SANS } from './papers';
import type { Room, Stop } from './types';

export function printer(r: Room): Stop {
  const sheet = paper(720, 1016, (g, w, h) => {
    const L = 60;
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a0d1c';
    g.textBaseline = 'alphabetic';
    g.font = `700 78px ${SANS}`;
    g.letterSpacing = '-3px';
    g.fillText(me.name, L, 122);
    g.letterSpacing = '0px';
    g.font = `600 30px ${SANS}`;
    g.fillText(resume.title, L, 166);
    g.font = `500 21px ${SANS}`;
    g.fillStyle = '#7a3b20';
    g.fillText(me.email, L, 198);
    let y = 262;
    const line = (t: string, x: number, size: number, c: string, weight = 500) => {
      g.font = `${weight} ${size}px ${SANS}`;
      g.fillStyle = c;
      g.fillText(t, x, y, w - x - L);
    };
    line('Projects', L, 34, '#2a0d1c', 700);
    y += 46;
    for (const p of resume.projects) {
      line(p.name, L, 27, '#2a0d1c', 700);
      g.textAlign = 'right';
      g.font = `500 21px ${SANS}`;
      g.fillText(p.year, w - L, y);
      g.textAlign = 'left';
      y += 29;
      line(p.stack, L, 20, '#a63c12');
      y += 28;
      for (const q of p.points.slice(0, 2)) {
        let s = q;
        while (s.length > 66) s = s.slice(0, s.lastIndexOf(' '));
        g.fillStyle = '#c2693a';
        g.beginPath();
        g.arc(L + 6, y - 6, 3, 0, 7);
        g.fill();
        line(s, L + 20, 19, '#4a2a30');
        y += 25;
      }
      y += 15;
    }
    line('Skills', L, 34, '#2a0d1c', 700);
    y += 38;
    line(resume.skills[0]![1]!.split(', ').slice(0, 7).join(', '), L, 20, '#4a2a30');
    y += 27;
    line(resume.skills[0]![1]!.split(', ').slice(7).join(', '), L, 20, '#4a2a30');
  });
  const paperMesh = r.w.meshes.map_sheet!,
    group = r.w.things.map_sheet!,
    up = group.position.clone(),
    light = r.w.lit(['map_sheet'], { picture: sheet.map, rough: 0.85 });
  group.visible = false;
  let out = 0,
    going = false;
  /** Feeds the page out in short pushes, like a real one. */
  const place = () => {
    const k = Math.min(1, out),
      steps = 13,
      s = Math.min(1, (Math.floor(k * steps) + Math.min(1, ((k * steps) % 1) * 1.7)) / steps),
      d = V(0, 1, 0).applyQuaternion(group.quaternion);
    group.position.copy(up).addScaledVector(d, (s - 1) * 0.8);
  };
  function print() {
    if (going) return;
    going = true;
    out = 0;
    group.visible = true;
    r.sound.printer(2.2);
    r.e.play(
      2.3,
      (k) => {
        out = k;
        place();
        r.e.shadows();
      },
      () => {
        going = false;
        r.bounce('printer', 0.4);
      },
    );
  }
  return {
    controls() {
      const el = make(
        `<div class="row"><button class="btn hot" data-read>Read it</button><a class="btn" href="${me.pdf}" download>Download PDF</a></div>`,
      );
      el.querySelector<HTMLElement>('[data-read]')!.onclick = r.openResume;
      return el;
    },
    enter() {
      if (out < 1) setTimeout(print, 650);
    },
    tap(h) {
      if (h.id === 'map_sheet') {
        r.openResume();
        return true;
      }
      if (h.id === 'printer') {
        print();
        return true;
      }
      return false;
    },
    cursor: (id) => (/sheet|printer/.test(id) ? 'pointer' : ''),
    step() {
      if (group.visible) light(paperMesh.getWorldPosition(P).setY(up.y + 0.4));
    },
  };
}
const P = V() as THREE.Vector3;
