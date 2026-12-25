import { expect, it } from 'vitest';
import { covers, fit, isPhone } from '../src/frame';

const screens = [
  [3440, 1440],
  [2560, 1440],
  [1920, 1080],
  [1440, 900],
  [1366, 657],
  [1280, 800],
  [1024, 768],
  [820, 1180],
  [430, 932],
  [390, 844],
  [360, 640],
  [844, 390],
  [667, 375],
] as const;

it.each(screens)('shows the whole room on %i by %i', (w, h) => {
  const size = Math.min(99, Math.max(48, w * 0.055)),
    tall = size * 2.6,
    corner: [number, number] = [w * 0.03 + size * 4.3, h - tall - 30],
    { box } = fit(w, h, { tall, corners: [corner] }, 0);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.w).toBeLessThanOrEqual(w);
  expect(box.y + box.h).toBeLessThanOrEqual(isPhone(w, h) ? h - tall : h);
  // Close enough to feel full, on every shape of screen.
  expect(Math.max(box.w / w, box.h / h)).toBeGreaterThan(0.68);
});

it('takes a still picture with room for the soft shadow', () => {
  const box = { x: 100, y: 80, w: 1000, h: 600 },
    all = covers(box);
  expect(all.x).toBeLessThan(box.x);
  expect(all.y).toBeLessThan(box.y);
  expect(all.x + all.w).toBeGreaterThan(box.x + box.w);
  // The shadow falls below the room, so that is where the picture is longest.
  expect(all.y + all.h - (box.y + box.h)).toBeGreaterThan(box.y - all.y);
  // It stays in the middle, or the still picture would jump when the live room takes over.
  expect(all.x + all.w / 2).toBeCloseTo(box.x + box.w / 2);
});
