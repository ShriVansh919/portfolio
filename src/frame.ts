/** Where the whole room sits on the page. The still picture and the live room both use this, so one can turn into the other. */
export interface Shot {
  from: [number, number, number];
  to: [number, number, number];
  /** How much must fit, in the room's own units. */
  wide: number;
  tall: number;
  /** An exact distance, if we know it. */
  far?: number;
}
export interface Edges {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** The welcome text: how tall it is, and the top right corner of each line. */
export interface Words {
  tall: number;
  corners: [x: number, y: number][];
  /** Space for the bar at the bottom, once the visitor has been somewhere. */
  bar?: number;
}
export interface Fit {
  shot: Shot;
  /** Moves the middle of the picture on the page. */
  room: Edges;
  /** The room on the page, in pixels. */
  box: { x: number; y: number; w: number; h: number };
}
export const FOV = 26;
const SLOPE = Math.tan((FOV * Math.PI) / 360) * 2;

/** The corners of the box that can touch the edge of the picture. The first two are the ends of its lower left edge. */
const BOX = [
  [-5.5, -0.43, 4.22],
  [7.32, -0.43, 4.2],
  [-5.5, 5.28, 4.24],
  [-5.5, 5.28, -3.9],
  [7.34, 5.28, -3.9],
  [7.34, 5.28, -3.58],
  [7.34, 0, -3.58],
  [7.3, -0.43, -3.9],
  [-5.5, -0.43, -3.9],
];
const AIM: Shot['to'] = [1, 1.8, 0];

export const isTall = (w: number, h: number) => w / h < 0.85;
export const isFlat = (h: number) => h <= 480;
export const isPhone = (w: number, h: number) => isTall(w, h) || (w <= 820 && !isFlat(h));

/** The corners on the page, seen from one side, some way off. */
function corners(side: number, up: number, far: number, w: number, h: number) {
  const back = [Math.sin(side) * Math.cos(up), Math.sin(up), Math.cos(side) * Math.cos(up)] as const,
    right = [Math.cos(side), 0, -Math.sin(side)] as const,
    over = [-Math.sin(side) * Math.sin(up), Math.cos(up), -Math.cos(side) * Math.sin(up)] as const,
    k = h / SLOPE;
  return BOX.map((p) => {
    const [x, y, z] = [p[0]! - AIM[0], p[1]! - AIM[1], p[2]! - AIM[2]],
      depth = far - (x * back[0] + y * back[1] + z * back[2]);
    return [w / 2 + ((x * right[0] + z * right[2]) / depth) * k, h / 2 - ((x * over[0] + y * over[1] + z * over[2]) / depth) * k] as const;
  });
}

/** The part of the page the still picture covers: the room, and the soft shadow it stands on. */
export const covers = (b: Fit['box']) => ({ x: b.x - b.w * 0.06, y: b.y - b.h * 0.01, w: b.w * 1.12, h: b.h * 1.09 });

/** The largest whole room that fits on this screen, in the middle of the space there is, and clear of the welcome text. */
export function fit(w: number, h: number, words: Words, foot: number): Fit {
  const tall = isTall(w, h),
    phone = isPhone(w, h),
    flat = isFlat(h),
    side = ((tall ? 52 : 33) * Math.PI) / 180,
    up = ((tall ? 38 : 16.5) * Math.PI) / 180,
    edge: Edges = phone
      ? { left: 5, right: 5, top: 70, bottom: words.tall + 34 + foot }
      : { left: 16, right: 16, top: flat ? 46 : 58, bottom: (words.bar ? words.bar + foot : 0) + (flat ? 8 : 14) };
  const attempt = (far: number) => {
    const at = corners(side, up, far, w, h),
      xs = at.map((p) => p[0]),
      ys = at.map((p) => p[1]),
      x = Math.min(...xs),
      y = Math.min(...ys),
      bw = Math.max(...xs) - x,
      bh = Math.max(...ys) - y,
      spareX = w - edge.left - edge.right - bw,
      spareY = h - edge.top - edge.bottom - bh;
    if (spareX < 0 || spareY < 0) return null;
    let dx = edge.left + spareX / 2 - x,
      dy = edge.top + spareY / 2 - y;
    if (!phone) {
      // The words sit in the corner under the lower left edge. Go up first, then to the right.
      const [a, b] = [at[0]!, at[1]!],
        lean = (b[1] - a[1]) / (b[0] - a[0]),
        over = () => Math.max(0, ...words.corners.map(([tx, ty]) => (tx < a[0] + dx ? 0 : a[1] + dy + lean * (tx - a[0] - dx) + 12 - ty)));
      dy -= Math.min(spareY / 2, over());
      dx += Math.min(spareX / 2, over() / lean);
      if (over() > 0.5) return null;
    }
    return { dx, dy, box: { x: x + dx, y: y + dy, w: bw, h: bh } };
  };
  let near = 12,
    far = 160;
  for (let i = 0; i < 24; i++) {
    const mid = (near + far) / 2;
    if (attempt(mid)) far = mid;
    else near = mid;
  }
  const { dx, dy, box } = attempt(far) ?? { dx: 0, dy: 0, box: { x: 0, y: 0, w, h } },
    from: Shot['from'] = [
      AIM[0] + Math.sin(side) * Math.cos(up) * far,
      AIM[1] + Math.sin(up) * far,
      AIM[2] + Math.cos(side) * Math.cos(up) * far,
    ];
  return { shot: { from, to: AIM, wide: 0, tall: 0, far }, room: { left: 2 * dx, right: 0, top: 2 * dy, bottom: 0 }, box };
}

/** How far back the camera stands to fit a shot into the space. */
export function reach(s: Shot, w: number, h: number, e: Edges) {
  if (s.far) return s.far;
  const fitW = Math.max(0.3, (w - e.left - e.right) / w),
    fitH = Math.max(0.3, (h - e.top - e.bottom) / h);
  return Math.max(s.wide / (SLOPE * (w / h) * fitW), s.tall / (SLOPE * fitH));
}

/** The whole room on the page as it is now. */
export function whole(): Fit {
  const bar = document.querySelector<HTMLElement>('.bar');
  if (bar && document.documentElement.classList.contains('toured')) {
    const under = bar.offsetHeight + parseFloat(getComputedStyle(bar).bottom);
    return fit(innerWidth, innerHeight, { tall: under, corners: [], bar: under }, 0);
  }
  const hello = document.querySelector<HTMLElement>('.hello')!,
    foot = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--foot')) || 0,
    low = innerHeight - parseFloat(getComputedStyle(hello).bottom) - hello.offsetHeight,
    left = parseFloat(getComputedStyle(hello).left);
  // Measured this way because the text may be sliding in or out just now.
  const lines = [...hello.children].filter((el) => (el as HTMLElement).offsetHeight) as HTMLElement[];
  return fit(
    innerWidth,
    innerHeight,
    {
      tall: hello.offsetHeight,
      corners: lines.map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return [left + el.offsetLeft + range.getBoundingClientRect().width, low + el.offsetTop];
      }),
    },
    foot,
  );
}
