/** Downloads what the room needs. Starts right away, while the room's own code is still on its way. */
const PICTURES = ['fill', 'sun', 'lamps'] as const;
export type Picture = (typeof PICTURES)[number];
export interface Files {
  model: Promise<Blob>;
  data: Promise<Blob>;
  pictures: [Picture, Promise<Blob>][];
  /** The snake on the poster. The room opens without it if it is late. */ snake: Promise<Blob>;
}

/** Two pixels, to ask the browser whether it can read the smaller kind of picture. Those from before 2023 cannot. */
const TINY =
  'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAIwAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAK21kYXQSAAoIGAA2iAhoNCAyFRxHh4Xd0000wsAAAJA1jjgwUlxlPw==';
const modern = async () => {
  try {
    const i = new Image();
    i.src = TINY;
    await i.decode();
    return true;
  } catch {
    return false;
  }
};

/** How long a download may be silent before we ask again. Slow is fine, silent is not. */
const QUIET = 10_000;

async function once(url: string): Promise<Blob> {
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const alive = () => {
    clearTimeout(timer);
    timer = setTimeout(() => stop.abort(new Error(`${url} went quiet`)), QUIET);
  };
  alive();
  try {
    const r = await fetch(url, { signal: stop.signal });
    if (!r.ok || !r.body) throw new Error(`${url} answered ${r.status}`);
    const parts: Uint8Array<ArrayBuffer>[] = [];
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new Blob(parts);
      parts.push(value);
      alive();
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Phones on a train lose their connection now and then, so one failure is not the end. */
async function get(url: string, tries = 3): Promise<Blob> {
  for (let i = 1; ; i++) {
    try {
      return await once(url);
    } catch (why) {
      if (i === tries) throw why;
      await new Promise((next) => setTimeout(next, 500 * i));
    }
  }
}

/** Set in vite.config.ts, from the content of public/room. */
declare const __ROOM__: string;

export const address = (name: string) => `/room/${name}?v=${__ROOM__}`;

export function download(small: boolean): Files {
  const file = (name: string) => get(address(name)),
    can = modern(),
    size = small ? '-s' : '';
  const files: Files = {
    model: file('room.bin'),
    data: file('room.json'),
    pictures: PICTURES.map((n) => [n, can.then((yes) => file(yes ? `${n}${size}.avif` : `${n}.jpg`))]),
    snake: can.then((yes) => file(yes ? `snake${size}.avif` : 'snake.jpg')),
  };
  // Whoever waits for a file handles its failure. Until then the browser should not complain.
  for (const f of [files.model, files.data, files.snake, ...files.pictures.map(([, p]) => p)]) f.catch(() => {});
  return files;
}
