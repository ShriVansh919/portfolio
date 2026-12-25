/** SyncNote: you write, another pencil writes, both on the same page at the same moment. */
import type * as THREE from 'three';
import { make } from '../ui';
import { calm, coarse, damp, V } from './engine';
import { HAND, paper } from './papers';
import type { Room, Stop } from './types';

const W = 1400,
  H = 996,
  LINE = 78,
  TOP = 150,
  SIZE = 50,
  WIDE = 540;
const LIST = [
  'Things to pack',
  '1. Laptop',
  '2. Charger',
  '3. The other charger',
  '4. Samosas',
  '5. Good shoes',
  '6. One clean shirt',
  '7. More samosas',
  '8. This notebook',
];
/** What the other pencil says to some of your words. */
const REPLIES: [RegExp, string][] = [
  [/\b(hi|hey|hello|namaste)\b/i, 'Oh, hello!'],
  [/chai|tea|coffee/i, 'Two cups, please'],
  [/cat|billi/i, 'She is asleep. Shh'],
  [/samosa|food|hungry/i, 'Leave me one'],
  [/hire|job|work|offer/i, 'Yes. When do we start?'],
  [/bug|error|broken/i, 'It works on my page'],
  [/\blol\b|haha/i, 'Haha'],
  [/\?/, 'Good question'],
  [/love|great|nice|cool|wow/i, 'Thank you!'],
];

class Writer {
  /** Words still to be written. */
  queue = '';
  x: number;
  line = 0;
  busy = 0;
  tip = V();
  lift = 1;
  private word = 0;
  constructor(
    private g: CanvasRenderingContext2D,
    readonly left: number,
    private ink: string,
    private speed: number,
    private pencil: THREE.Object3D,
    private clean: () => void,
  ) {
    this.x = left;
  }
  say(text: string) {
    this.queue += text;
  }
  wipe() {
    this.x = this.left;
    this.line = 0;
    this.word = 0;
    this.clean();
  }
  /** Writes the letters that are due. True when the page changed. */
  step(dt: number, at: (x: number, y: number) => THREE.Vector3, t: number) {
    const g = this.g;
    let changed = false;
    this.busy = this.queue ? 0.35 : Math.max(0, this.busy - dt);
    this.word += dt * (this.speed + this.queue.length * 1.2);
    if (calm) this.word = 99;
    if (!this.queue) this.word = 0;
    while (this.queue && this.word >= 1) {
      this.word--;
      const c = this.queue[0]!,
        ahead = this.queue.split(/[\s]/)[0]!;
      g.font = `400 ${SIZE}px ${HAND}`;
      this.queue = this.queue.slice(1);
      if (c === '\n' || (c !== ' ' && this.x > this.left && this.start && this.x + g.measureText(ahead).width > this.left + WIDE)) {
        this.x = this.left;
        this.line++;
        if (this.line > 9) this.wipe();
        if (c === '\n') {
          this.start = true;
          continue;
        }
      }
      if (c === ' ' && this.x === this.left) continue;
      this.start = c === ' ';
      g.fillStyle = this.ink;
      g.textBaseline = 'alphabetic';
      g.textAlign = 'left';
      g.fillText(c, this.x, TOP + this.line * LINE);
      this.x += g.measureText(c).width;
      changed = true;
    }
    const writing = this.busy > 0,
      y = TOP + this.line * LINE - 14,
      wob = writing ? 9 : 0;
    this.lift = damp(this.lift, writing ? 0 : 1, 9, dt);
    this.tip.copy(at(this.x + Math.sin(t * 27) * wob * 0.7, y + Math.sin(t * 19) * wob - 6));
    this.tip.y += 0.004 + this.lift * 0.09;
    this.pencil.position.lerp(this.tip, calm ? 1 : 1 - Math.exp(-22 * dt));
    return changed;
  }
  private start = true;
}

export function notes(r: Room): Stop {
  const page = r.w.papers.map_notebook!,
    sheet = paper(W, H),
    g = sheet.g,
    book = r.w.things.map_notebook!;
  const blank = (x: number, w: number) => {
    g.fillStyle = '#fffaf0';
    g.fillRect(x, 0, w, H);
    g.fillStyle = 'rgba(190,120,80,.3)';
    for (let i = 0; i < 10; i++) g.fillRect(x + (x ? 40 : 50), TOP + 16 + i * LINE, w - 90, 2.5);
    const k = g.createLinearGradient(640, 0, 760, 0);
    k.addColorStop(0, 'rgba(120,60,30,0)');
    k.addColorStop(0.5, 'rgba(120,60,30,.2)');
    k.addColorStop(1, 'rgba(120,60,30,0)');
    g.save();
    g.beginPath();
    g.rect(x, 0, w, H);
    g.clip();
    g.fillStyle = k;
    g.fillRect(640, 0, 120, H);
    g.restore();
  };
  blank(0, 700);
  blank(700, 700);
  const mat = book.children[0] as THREE.Mesh;
  r.w.repaint(mat, sheet.map);
  page.map.dispose();
  const them = new Writer(g, 72, '#1f6a4d', 8, r.w.things.pencil_b!, () => blank(0, 700)),
    you = new Writer(g, 764, '#c2481d', 14, r.w.things.pencil_a!, () => blank(700, 700));
  const at = (x: number, y: number) => book.localToWorld(V((x / W - 0.5) * 1.25, 0.078, (y / H - 0.5) * 0.89));
  let field: HTMLTextAreaElement | null = null,
    had = '',
    next = 0,
    pause = 0.4,
    quiet = 0,
    asked = '',
    seen = false;
  // A few words are already there when you first look around.
  for (const l of LIST.slice(0, 3)) {
    them.say((next ? '\n' : '') + l);
    next++;
  }
  you.say('Your turn');
  while (them.queue || you.queue) {
    them.step(0.5, at, 0);
    you.step(0.5, at, 0);
  }
  sheet.map.needsUpdate = true;

  function typed(now: string) {
    if (!seen) {
      seen = true;
      you.queue = '';
      you.wipe();
    }
    let same = 0;
    while (same < had.length && same < now.length && had[same] === now[same]) same++;
    if (same === had.length) you.say(now.slice(same));
    else {
      you.queue = '';
      you.wipe();
      you.say(now);
    }
    had = now;
    quiet = 0;
    r.sound.key();
  }
  return {
    controls() {
      const el = make(
        `<label>Write something<textarea rows="2" maxlength="220" placeholder="${coarse ? 'Tap and type' : 'Just start typing'}"></textarea></label>`,
      );
      field = el.querySelector('textarea')!;
      field.value = had;
      field.oninput = () => typed(field!.value);
      return el;
    },
    leave() {
      field?.blur();
      field = null;
    },
    key(e) {
      if (
        !field ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.activeElement === field ||
        e.key.length !== 1 ||
        (e.key === ' ' && document.activeElement?.closest('button,a'))
      )
        return false;
      field.focus({ preventScroll: true });
      return true;
    },
    tap(h) {
      if (!/notebook|pencil/.test(h.id)) return false;
      field?.focus({ preventScroll: true });
      return true;
    },
    cursor: (id) => (/notebook/.test(id) ? 'text' : ''),
    step(dt, t, here) {
      if (here) {
        if (!them.queue && (pause -= dt) < 0) {
          if (next >= LIST.length) {
            next = 0;
            them.wipe();
          }
          them.say((next ? '\n' : '') + LIST[next++]!);
          pause = 1.1 + Math.random() * 1.6;
        }
        quiet += dt;
        if (seen && quiet > 0.9 && had !== asked && had.trim()) {
          const said = had.slice(asked.length && had.startsWith(asked) ? asked.length : 0);
          asked = had;
          const hit = REPLIES.find(([q]) => q.test(said));
          if (hit) {
            them.queue = '';
            them.say('\n' + hit[1]);
            pause = 3;
          }
        }
      }
      const a = them.step(dt, at, t),
        b = you.step(dt, at, t + 3);
      if (a || b) sheet.map.needsUpdate = true;
      if (here && (them.busy > 0 || you.busy > 0)) r.e.shadows();
    },
  };
}
