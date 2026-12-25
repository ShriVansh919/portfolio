/** Kisan Bazaar: a small copy of the app that takes an order with no signal. */
import { make } from '../ui';
import { clamp } from './engine';
import { Flat } from './flat';
import { dot, paper, pill, SANS } from './papers';
import type { Room, Stop } from './types';

const W = 480,
  H = 1016,
  ROW = 128,
  TOP = 214;
type G = CanvasRenderingContext2D;
const leaf = (g: G, x: number, y: number, a: number, l: number, c: string) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(l * 0.5, -l * 0.35, l, 0);
  g.quadraticCurveTo(l * 0.5, l * 0.35, 0, 0);
  g.fill();
  g.restore();
};
const goods: { name: string; price: number; unit: string; draw(g: G): void }[] = [
  {
    name: 'Tomatoes',
    price: 30,
    unit: 'kg',
    draw(g) {
      dot(g, -13, 6, 21, '#d8402c');
      dot(g, 14, 9, 19, '#ea5a37');
      dot(g, -19, -1, 6, '#f58a68');
      for (let i = 0; i < 5; i++) leaf(g, -12, -13, i * 1.26 - 1.6, 13, '#4f8f4a');
    },
  },
  {
    name: 'Potatoes',
    price: 22,
    unit: 'kg',
    draw(g) {
      g.fillStyle = '#c99a5b';
      g.beginPath();
      g.ellipse(-9, 4, 26, 19, -0.3, 0, 7);
      g.fill();
      g.fillStyle = '#ddb478';
      g.beginPath();
      g.ellipse(14, 10, 20, 15, 0.4, 0, 7);
      g.fill();
      for (const [x, y] of [
        [-16, -2],
        [-2, 8],
        [18, 8],
        [10, 15],
      ] as const)
        dot(g, x, y, 2.4, '#9b7038');
    },
  },
  {
    name: 'Mangoes',
    price: 90,
    unit: 'kg',
    draw(g) {
      g.fillStyle = '#f7b32f';
      g.beginPath();
      g.moveTo(-8, -20);
      g.bezierCurveTo(26, -30, 34, 18, 4, 28);
      g.bezierCurveTo(-30, 30, -30, -8, -8, -20);
      g.fill();
      g.fillStyle = 'rgba(226,82,40,.5)';
      g.beginPath();
      g.ellipse(13, -4, 11, 17, 0.4, 0, 7);
      g.fill();
      leaf(g, -7, -20, -0.4, 26, '#4f8f4a');
    },
  },
  {
    name: 'Wheat',
    price: 28,
    unit: 'kg',
    draw(g) {
      for (const [x, a] of [
        [-13, -0.2],
        [0, 0],
        [13, 0.2],
      ] as const) {
        g.save();
        g.translate(x, 28);
        g.rotate(a);
        g.strokeStyle = '#b98632';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -34);
        g.stroke();
        for (let i = 0; i < 4; i++) {
          leaf(g, 0, -22 - i * 8, -0.8, 13, '#e0a940');
          leaf(g, 0, -22 - i * 8, -2.34, 13, '#d29a35');
        }
        g.restore();
      }
    },
  },
  {
    name: 'Milk',
    price: 60,
    unit: 'litre',
    draw(g) {
      g.fillStyle = '#fffdf6';
      g.strokeStyle = '#d9b48a';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-9, -27);
      g.lineTo(9, -27);
      g.lineTo(9, -13);
      g.quadraticCurveTo(18, -6, 18, 4);
      g.lineTo(18, 26);
      g.lineTo(-18, 26);
      g.lineTo(-18, 4);
      g.quadraticCurveTo(-18, -6, -9, -13);
      g.closePath();
      g.fill();
      g.stroke();
      pill(g, -10, -33, 20, 8, 3, '#c9502b');
      pill(g, -18, 4, 36, 13, 0, '#5b9150');
    },
  },
];

export function phone(r: Room): Stop {
  const p = paper(W, H),
    g = p.g,
    cart = goods.map(() => 0),
    bump = goods.map(() => 0);
  let done = 0,
    orders = 0,
    signal = false,
    spin = 0,
    dirty = true,
    tip: HTMLElement | null = null,
    was = 0,
    minute = -1;
  const skin = (r.w.meshes.map_phone!.material = new Flat({ map: p.map, settle: false }));
  const count = () => cart.reduce((a, b) => a + b, 0),
    total = () => cart.reduce((a, n, i) => a + n * goods[i]!.price, 0),
    text = (s: string, x: number, y: number, size: number, c: string, weight = 600, align: CanvasTextAlign = 'left', max?: number) => {
      g.font = `${weight} ${size}px ${SANS}`;
      g.fillStyle = c;
      g.textAlign = align;
      g.fillText(s, x, y, max);
    };

  function draw() {
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#fff6e4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#2f6b45';
    g.fillRect(0, 0, W, 186);
    const d = new Date();
    text(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, 34, 46, 25, '#fff3d6', 700);
    pill(g, 186, 20, 108, 30, 15, '#1b3f2a');
    for (let i = 0; i < 4; i++) {
      g.fillStyle = signal ? '#fff3d6' : 'rgba(255,243,214,.35)';
      g.fillRect(398 + i * 11, 46 - 6 - i * 5, 7, 6 + i * 5);
    }
    if (!signal) {
      g.strokeStyle = '#ffb07a';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(394, 23);
      g.lineTo(442, 49);
      g.stroke();
    }
    text('Kisan Bazaar', 32, 116, 43, '#fff', 700);
    text(signal ? 'Fresh from the farm' : 'No signal, still open', 34, 156, 25, '#d9ecc9', 500);
    if (done > 0) return receipt();
    goods.forEach((it, i) => {
      const y = TOP + i * ROW,
        k = 1 + bump[i]! * 0.22;
      pill(g, 20, y - 8, W - 40, ROW - 14, 24, '#fffdf6');
      g.save();
      g.translate(76, y + 49);
      dot(g, 0, 0, 43, '#fbe6bf');
      g.scale(k, k);
      it.draw(g);
      g.restore();
      text(it.name, 136, y + 44, 31, '#2a0d1c', 700);
      text(`₹${it.price} a ${it.unit}`, 136, y + 78, 24, '#7a3b20', 500);
      if (cart[i]) text(`×${cart[i]}`, 352, y + 59, 30, '#a63c12', 700, 'right');
      dot(g, 406, y + 49, 34 * k, '#ff8a4c');
      g.strokeStyle = '#2a0d1c';
      g.lineWidth = 5.5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(392, y + 49);
      g.lineTo(420, y + 49);
      g.moveTo(406, y + 35);
      g.lineTo(406, y + 63);
      g.stroke();
    });
    const n = count();
    pill(g, 20, 880, W - 40, 104, 30, n ? '#2a0d1c' : '#ecd9b6');
    if (n) {
      text(`₹${total()}`, 52, 945, 38, '#fff3d6', 700);
      pill(g, 226, 896, 222, 72, 24, '#ff8a4c');
      text('Place order', 337, 942, 30, '#2a0d1c', 700, 'center');
    } else text('Your basket is empty', W / 2, 942, 29, '#7a5632', 600, 'center');
  }
  function receipt() {
    const k = clamp(done * 2.4, 0, 1),
      s = 1 + Math.sin(k * Math.PI) * 0.14;
    dot(g, W / 2, 410, 96 * k * s, '#4f8f4a');
    if (k > 0.5) {
      g.strokeStyle = '#fff';
      g.lineWidth = 15;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(198, 412);
      g.lineTo(230, 446);
      g.lineTo(286, 376);
      g.stroke();
    }
    text('Order saved', W / 2, 588, 46, '#2a0d1c', 700, 'center');
    text(signal ? 'It is in your order history.' : 'On this phone, with no signal.', W / 2, 634, 27, '#7a3b20', 500, 'center');
    text(`₹${was}`, W / 2, 742, 78, '#a63c12', 700, 'center');
    pill(g, 90, 880, W - 180, 96, 34, '#ff8a4c');
    text('Shop again', W / 2, 939, 32, '#2a0d1c', 700, 'center');
  }
  const add = (i: number) => {
    cart[i]!++;
    bump[i] = 1;
    dirty = true;
    r.sound.add();
    say();
  };
  function order() {
    if (!count()) return;
    was = total();
    cart.fill(0);
    done = 0.001;
    orders++;
    dirty = true;
    r.sound.pop();
    r.bounce('phone');
    if (tip) tip.textContent = `Order ${orders} is saved on the phone.`;
  }
  function again() {
    done = 0;
    dirty = true;
    r.sound.tap();
    say();
  }
  function say() {
    if (tip) tip.textContent = count() ? `${count()} in the basket, ₹${total()}.` : 'Tap a plus on the phone. Prices are samples.';
  }

  return {
    controls() {
      const el = make(
        `<div><div class="row"><button class="btn hot" data-add>Add something</button><button class="btn" data-order>Place order</button></div><button class="toggle" role="switch" aria-checked="${signal}">Phone signal<i></i></button><p class="tip" role="status"></p></div>`,
      );
      tip = el.querySelector('.tip');
      el.querySelector<HTMLElement>('[data-add]')!.onclick = () => {
        if (done) again();
        add(spin++ % goods.length);
      };
      el.querySelector<HTMLElement>('[data-order]')!.onclick = () => {
        if (count()) order();
        else if (tip) tip.textContent = 'Add something first.';
      };
      const t = el.querySelector<HTMLElement>('.toggle')!;
      t.onclick = () => {
        signal = !signal;
        t.setAttribute('aria-checked', String(signal));
        dirty = true;
        r.sound.tap();
      };
      say();
      return el;
    },
    leave() {
      tip = null;
    },
    tap(h) {
      if (!/phone/.test(h.id)) return false;
      const q = r.w.uv('map_phone', h.x, h.y);
      if (!q) {
        r.bounce('phone');
        return true;
      }
      const y = q.y * H;
      if (done) {
        if (y > 840) again();
      } else if (y > 860) {
        if (q.x > 0.4) order();
      } else {
        const i = Math.floor((y - TOP + 14) / ROW);
        if (i >= 0 && i < goods.length) add(i);
      }
      return true;
    },
    cursor: (id) => (/phone/.test(id) ? 'pointer' : ''),
    step(dt) {
      const m = new Date().getMinutes();
      if (m !== minute) {
        minute = m;
        dirty = true;
      }
      bump.forEach((b, i) => {
        if (b > 0) {
          bump[i] = Math.max(0, b - dt * 4);
          dirty = true;
        }
      });
      if (done > 0 && done < 1) {
        done = Math.min(1, done + dt);
        dirty = true;
      }
      skin.color.setScalar(0.62 + 0.38 * (1 - r.mood.dark * 0.5));
      if (dirty) {
        dirty = false;
        draw();
        p.map.needsUpdate = true;
      }
    },
  };
}
