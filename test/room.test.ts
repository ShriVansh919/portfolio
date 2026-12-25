import { beforeAll, describe, expect, it, vi } from 'vitest';
import { cities, find, HOME, km, slips } from '../src/room/cities';

const names = (text: string) => find(text).map((c) => c.name);

describe('city search', () => {
  it('knows airport codes', () => {
    expect(names('BOM')[0]).toBe('Mumbai');
    expect(names('jfk')[0]).toBe('New York');
  });
  it('forgives slips of the finger', () => {
    expect(names('mumbia')[0]).toBe('Mumbai');
    expect(names('kanpr')[0]).toBe('Kanpur');
    expect(slips('delhi', 'dehli')).toBe(1);
  });
  it('finds nothing in nonsense', () => {
    expect(names('')).toEqual([]);
    expect(names('xqzvw')).toEqual([]);
  });
  it('measures distance', () => {
    const delhi = find('delhi')[0]!;
    expect(km(HOME, delhi)).toBeGreaterThan(350);
    expect(km(HOME, delhi)).toBeLessThan(450);
    expect(km(HOME, HOME)).toBe(0);
  });
  it('has real places only', () => {
    for (const c of cities) {
      expect(Math.abs(c.lat), c.name).toBeLessThan(90);
      expect(Math.abs(c.lon), c.name).toBeLessThanOrEqual(180);
    }
  });
});

describe('the second pen on the whiteboard', () => {
  let answer: typeof import('../src/room/board').answer;
  beforeAll(async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    ({ answer } = await import('../src/room/board'));
  });
  const path = (...p: [number, number][]) =>
    p
      .slice(1)
      .flatMap((q, i) =>
        Array.from({ length: 12 }, (_, k): [number, number] => [
          p[i]![0] + ((q[0] - p[i]![0]) * k) / 11,
          p[i]![1] + ((q[1] - p[i]![1]) * k) / 11,
        ]),
      );
  const ring = Array.from({ length: 40 }, (_, i): [number, number] => [
    500 + Math.cos((i / 39) * 6.283) * 150,
    500 + Math.sin((i / 39) * 6.283) * 150,
  ]);
  it('gives a circle a face', () => expect(answer(ring).what).toBe('smile'));
  it('gives a box a roof', () => expect(answer(path([300, 400], [600, 400], [600, 700], [300, 700], [300, 400])).what).toBe('house'));
  it('turns a flat line into an arrow', () => expect(answer(path([200, 500], [700, 510])).what).toBe('arrow'));
  it('turns an upright line into a flower', () => expect(answer(path([500, 800], [505, 300])).what).toBe('flower'));
  it('makes a dot shine', () =>
    expect(
      answer([
        [500, 500],
        [503, 502],
      ]).what,
    ).toBe('dot'));
});
