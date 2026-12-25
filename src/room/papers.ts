/** Everything in the room that is printed, painted or written. */
import * as THREE from 'three';
import { phone } from '../env';
import type { RoomData } from './surface';
import { TAU } from './engine';

export const SANS = '"Familjen Grotesk Variable", sans-serif',
  HAND = 'Kalam, cursive',
  MONO = 'ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';
type G = CanvasRenderingContext2D;
export interface Paper {
  map: THREE.CanvasTexture;
  g: G;
  w: number;
  h: number;
  redo(): void;
}

/**
 * Draws on the processor. By default browsers draw these small pictures on the graphics card, one job at a time, just when it is
 * busy with the room, and then everything waits. A picture without see-through parts also gets there faster.
 */
export const pen = (c: HTMLCanvasElement, clear = false) => c.getContext('2d', { willReadFrequently: true, alpha: clear })!;

interface Kind {
  /** Parts of it can be seen through. */ clear?: boolean;
  /** Keeps its full size on phones, because it is seen from close by. */ full?: boolean;
}

/**
 * A canvas that covers a surface in the room. You always paint on it as if it were `w` by `h`. On phones it is really half of that:
 * there it is seen at about a third of its size, so it still looks sharp and takes a quarter of the memory.
 */
export function paper(w: number, h: number, paint: (g: G, w: number, h: number) => void = () => {}, { clear, full }: Kind = {}): Paper {
  const c = document.createElement('canvas'),
    k = phone && !full ? 0.5 : 1;
  c.width = w * k;
  c.height = h * k;
  const g = pen(c, clear),
    map = new THREE.CanvasTexture(c);
  g.scale(k, k);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 8;
  const p = {
    map,
    g,
    w,
    h,
    redo() {
      g.save();
      paint(g, w, h);
      g.restore();
      map.needsUpdate = true;
    },
  };
  p.redo();
  return p;
}
export const pill = (g: G, x: number, y: number, w: number, h: number, r: number, c?: string) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  if (c) {
    g.fillStyle = c;
    g.fill();
  }
};
export const dot = (g: G, x: number, y: number, r: number, c: string) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
};
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const CLAY = '#bd6a4c',
  OAT = '#eedcbb',
  ROSE = '#9d4f45',
  HONEY = '#dba761';

/** Soft wool: a light ground with a pattern in clay and honey, so the sun shows on it and the cat does too. */
const rug = () =>
  paper(
    1024,
    1024,
    (g) => {
      const ring = (r: number, c: string) => dot(g, 512, 512, r * 512, c),
        around = (n: number, r: number, draw: (i: number) => void, turn = 0) => {
          for (let i = 0; i < n; i++) {
            g.save();
            g.translate(512, 512);
            g.rotate(((i + turn) / n) * TAU);
            g.translate(0, -r * 512);
            draw(i);
            g.restore();
          }
        };
      const leaf = (w: number, h: number, c: string) => {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, -h);
        g.quadraticCurveTo(w, 0, 0, h);
        g.quadraticCurveTo(-w, 0, 0, -h);
        g.fill();
      };
      ring(1, CLAY);
      ring(0.935, OAT);
      ring(0.92, CLAY);
      ring(0.905, OAT);
      around(48, 0.852, (i) => {
        g.fillStyle = i % 2 ? HONEY : CLAY;
        g.beginPath();
        g.moveTo(-23, 18);
        g.lineTo(0, -18);
        g.lineTo(23, 18);
        g.fill();
      });
      ring(0.792, CLAY);
      ring(0.778, OAT);
      around(20, 0.655, () => {
        leaf(44, 52, ROSE);
        leaf(23, 33, OAT);
        dot(g, 0, 0, 7, HONEY);
      });
      around(20, 0.722, () => dot(g, 0, 0, 7, HONEY), 0.5);
      around(20, 0.59, () => dot(g, 0, 0, 6, CLAY), 0.5);
      ring(0.532, CLAY);
      around(16, 0.43, (i) => {
        leaf(50, 42, i % 2 ? OAT : HONEY);
        leaf(24, 22, ROSE);
      });
      ring(0.328, HONEY);
      ring(0.312, OAT);
      around(8, 0.172, () => leaf(42, 62, CLAY));
      around(8, 0.172, () => leaf(20, 36, OAT));
      around(8, 0.235, () => dot(g, 0, 0, 7, ROSE), 0.5);
      ring(0.075, HONEY);
      ring(0.04, OAT);
    },
    { full: true },
  );

/** The paper the snake lies on. Its ground is the same as the rim of the round picture in model/snake.py. */
export const GROUND = '#30171b';
const poster = () =>
  paper(
    608,
    824,
    (g, w, h) => {
      g.fillStyle = GROUND;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#8d5f33';
      for (const [inset, wide] of [
        [26, 3],
        [36, 1.2],
      ] as const) {
        g.lineWidth = wide;
        g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      }
      // The moon comes and goes under the snake, and over it.
      for (const y of [82, h - 82])
        for (let i = -2; i <= 2; i++) {
          const x = w / 2 + i * 44,
            r = 11 - Math.abs(i) * 1.6;
          dot(g, x, y, r, '#a8743d');
          if (i) dot(g, x + Math.sign(i) * r * (0.35 + (2 - Math.abs(i)) * 0.45), y, r * 1.02, GROUND);
        }
    },
    { full: true },
  );

const TITLES = [
  'Git Happens',
  'Naming Things',
  'Off By One',
  'It Works Here',
  'Undefined',
  'Rubber Ducks',
  'The Last Bug',
  'Merge Conflict',
  'Regex: Regrets',
  'Tabs vs Spaces',
  'Cache Me',
  'Null Island',
  'Semicolon;',
  '404 Pages',
  'Stack Overflown',
  'Friday Deploys',
  'Clean-ish Code',
  'Async, Await, Chai',
  'Dark Mode',
  'Ctrl Z',
  'Sudo Sandwich',
  'Legacy',
  'One More Commit',
  'Sleep Sort',
  'Yak Shaving',
  'Hello, World',
  'Race Condition',
  'Port 3000',
  'The Big O',
  'Pull Request',
  'Localhost',
  'Exit Vim',
  'Kernel Panic',
  'Ship It',
  'Read the Docs',
  'Infinite Loop',
  'Todo: Title',
  'Byte Me',
  'Segfault',
  'Dart Side',
  'Chai and Code',
  'Console Log',
  'Flutter By',
  'Forget Me Node',
];
const pale = (c: string) => {
  const n = parseInt(c.slice(1), 16);
  return ((n >> 16) * 3 + ((n >> 8) & 255) * 6 + (n & 255)) / 10 > 150;
};
const spines = (data: RoomData) =>
  paper(2048, 1024, (g) => {
    const r = random(7);
    data.anchors.books.forEach(([w, , c], i) => {
      const x = (i % 32) * 64,
        y = Math.floor(i / 32) * 512,
        ink = pale(c) ? '#3a1220' : '#fbe8c8';
      g.save();
      g.beginPath();
      g.rect(x, y, 64, 512);
      g.clip();
      g.fillStyle = c;
      g.fillRect(x, y, 64, 512);
      g.fillStyle = ink;
      const s = Math.floor(r() * 4);
      if (s === 0) {
        g.fillRect(x, y + 34, 64, 8);
        g.fillRect(x, y + 470, 64, 8);
      } else if (s === 1) {
        g.globalAlpha = 0.9;
        g.fillRect(x, y + 430, 64, 46);
        g.globalAlpha = 1;
      } else if (s === 2) {
        dot(g, x + 32, y + 462, 13, ink);
      } else g.fillRect(x + 14, y + 30, 36, 5);
      g.translate(x + 32, y + 54);
      g.rotate(Math.PI / 2);
      g.scale(0.62 + (0.1 - Math.min(w, 0.1)) * 3, 1);
      g.textBaseline = 'middle';
      g.font = `700 ${w > 0.11 ? 42 : 38}px ${SANS}`;
      g.fillText(TITLES[i % TITLES.length]!, 0, 3, 560);
      g.restore();
    });
  });
const secretSpine = () =>
  paper(
    128,
    512,
    (g) => {
      g.fillStyle = '#ff5a26';
      g.fillRect(0, 0, 128, 512);
      g.fillStyle = '#ffe9c9';
      g.fillRect(0, 26, 128, 7);
      g.fillRect(0, 476, 128, 7);
      g.translate(64, 52);
      g.rotate(Math.PI / 2);
      g.textBaseline = 'middle';
      g.font = `700 62px ${SANS}`;
      g.fillText('How to hire me', 0, 4, 405);
    },
    { full: true },
  );

/** The little printed things, by name. */
const DECALS: Record<string, (g: G, s: number) => void> = {
  link: (g: G, s: number) => {
    g.fillStyle = '#fff3da';
    g.fillRect(0, 0, s, s);
    g.save();
    g.scale(1, 3.85);
    g.fillStyle = '#3a1220';
    // The frame of the board covers the top of this paper.
    g.font = `700 ${s * 0.088}px ${MONO}`;
    g.fillText('https://a-very-', s * 0.1, s * 0.134, s * 0.8);
    g.fillText('long-link.com/…', s * 0.1, s * 0.222, s * 0.8);
    g.restore();
  },
  post: (g: G, s: number) => {
    g.fillStyle = '#fff3da';
    g.fillRect(0, 0, s, s);
    g.save();
    g.scale(1, 1.43);
    g.fillStyle = '#b52a20';
    g.textAlign = 'center';
    g.font = `700 ${s * 0.3}px ${SANS}`;
    g.fillText('Say hi', s / 2, s * 0.44, s * 0.9);
    g.restore();
  },
};
const decals = (data: RoomData) =>
  paper(1024, 1024, (g) =>
    data.anchors.decals.forEach((n, i) => {
      const s = 256;
      g.save();
      g.translate((i % 4) * s, Math.floor(i / 4) * s);
      g.beginPath();
      g.rect(0, 0, s, s);
      g.clip();
      DECALS[n]?.(g, s);
      g.restore();
    }),
  );

export async function fonts() {
  await Promise.all(
    [`700 40px ${SANS}`, `500 40px ${SANS}`, `400 40px ${HAND}`, `700 40px ${HAND}`].map((f) => document.fonts.load(f, 'Aa')),
  ).catch(() => {});
}

/** Pictures for the surfaces that never change, by the surface's name in the model. */
export const pictures = (data: RoomData): Record<string, () => Paper> => ({
  map_rug: rug,
  map_poster: poster,
  map_spines: () => spines(data),
  map_secretspine: secretSpine,
  map_decals: () => decals(data),
});
