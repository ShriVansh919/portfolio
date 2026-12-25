/** What this visitor's device is like. */
const asks = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches;
export const calm = asks('(prefers-reduced-motion: reduce)');
export const coarse = asks('(pointer: coarse)');
export const phone = typeof innerWidth === 'number' && Math.min(innerWidth, innerHeight) < 600;
/** Remembers small things between visits. Works without storage too. */
export const keep = {
  get<T>(k: string, or: T): T {
    try {
      const v = localStorage.getItem('room.' + k);
      return v === null ? or : (JSON.parse(v) as T);
    } catch {
      return or;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem('room.' + k, JSON.stringify(v));
    } catch {
      /* Private window: fine. */
    }
  },
};
