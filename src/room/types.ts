import type * as THREE from 'three';
import type { Spot } from '../content';
import type { UI } from '../ui';
import type { Engine } from './engine';
import type { Mood } from './mood';
import type { Sound } from './sound';
import type { SecretId } from '../secrets';
import type { World } from './world';

export type Puff = 'heart' | 'note' | 'star' | 'z' | 'paper';
/** What every part of the room can use. */
export interface Room {
  e: Engine;
  w: World;
  mood: Mood;
  ui: UI;
  sound: Sound;
  at(): Spot | null;
  visit(p: Spot): void;
  home(): void;
  /** A speech bubble over a thing or a point. */
  say(text: string, over: string | THREE.Vector3, ms?: number): void;
  /** Makes a thing hop. */
  bounce(name: string, power?: number): void;
  /** Little things that float up: hearts, notes, stars, sleepy letters. */
  puff(kind: Puff, at: THREE.Vector3, n?: number): void;
  secret(id: SecretId): void;
  openResume(): void;
  openSecrets(): void;
}
export interface Hit {
  id: string;
  at: THREE.Vector3;
  x: number;
  y: number;
}
export interface Drag {
  move(x: number, y: number): void;
  end?(): void;
}
/** One place on the tour and what you can do there. */
export interface Stop {
  controls?(): HTMLElement;
  enter?(): void;
  leave?(): void;
  /** Runs every frame. `here` is true while the visitor is at this place. */
  step?(dt: number, t: number, here: boolean): void;
  tap?(h: Hit): boolean;
  grab?(h: Hit): Drag | null;
  hover?(h: Hit | null, x: number, y: number, dx: number, dy: number): void;
  key?(e: KeyboardEvent): boolean;
  cursor?(id: string): string;
}
