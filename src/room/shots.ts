/** Where the camera stands for each place, and how much it must show. */
import type { Spot } from '../content';
import type { Shot } from '../frame';

/** Far enough back to watch a paper plane cross the room and leave. */
export const FLIGHT: Shot = { from: [4.4, 4.5, 6.4], to: [-2.7, 2.6, -0.8], wide: 7.4, tall: 5.2 };
export const SHOTS: Record<Spot, Shot> = {
  me: { from: [2.7, 3, 1.5], to: [2.15, 2.32, -3.1], wide: 3.3, tall: 2.5 },
  aero: { from: [1.9, 3.75, 2], to: [2.35, 3.98, -3.6], wide: 3.7, tall: 1.9 },
  trip: { from: [-0.4, 2.9, 2.6], to: [-4.5, 1.98, -0.4], wide: 2.5, tall: 2 },
  sky: { from: [1.5, 3.2, -0.1], to: [-5.2, 2.85, -0.9], wide: 4.3, tall: 3.4 },
  kisan: { from: [1.62, 2.5, -0.3], to: [0.9, 2.05, -2.36], wide: 1.3, tall: 1.18 },
  note: { from: [3.9, 3.7, 3.5], to: [3.12, 0.95, 1.52], wide: 2.1, tall: 1.6 },
  board: { from: [-1.25, 3.1, 1.5], to: [-2.1, 2.92, -3.55], wide: 3.3, tall: 2.35 },
  resume: { from: [-0.75, 2.6, 0.2], to: [-1.89, 1.86, -3.1], wide: 2, tall: 1.75 },
  mail: { from: [-1.75, 2.4, 0.2], to: [-2.91, 1.5, -3], wide: 1.7, tall: 1.2 },
  tv: { from: [-1.2, 1.7, 2.7], to: [-4.5, 1.14, 3.08], wide: 1.5, tall: 1.2 },
  nook: { from: [5, 2.7, 2.2], to: [6.28, 2.1, -3.5], wide: 2.6, tall: 3.4 },
  snake: { from: [0.6, 3.3, 2.6], to: [-5.2, 3.42, 2.8], wide: 1.9, tall: 2.25 },
};
