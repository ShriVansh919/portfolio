import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { readModel } from '../src/room/model';
import { parts } from '../src/room/surface';

const room = join(import.meta.dirname, '../public/room');
const { groups, nodes } = JSON.parse(readFileSync(join(room, 'room.json'), 'utf8')) as {
  groups: [string, ...number[]][];
  nodes: Record<string, number[]>;
};

describe('the model', () => {
  let meshes: THREE.Mesh[];
  beforeAll(async () => {
    meshes = await readModel(new Blob([readFileSync(join(room, 'room.bin'))]));
  });

  it('has a place for every separate thing', () => {
    for (const { name } of meshes) if (name !== 'static') expect(nodes, name).toHaveProperty(name);
  });

  it('has whole numbers where it should: every corner points at a real point', () => {
    for (const { name, geometry: g } of meshes) {
      const { count } = g.attributes.position!;
      expect(g.index!.count % 3, name).toBe(0);
      expect(
        g.index!.array.every((i) => i < count),
        name,
      ).toBe(true);
    }
  });

  it('fits the table that moves its parts', () => {
    const { array } = meshes.find((m) => m.name === 'static')!.geometry.attributes.color!;
    let last = 0;
    for (let i = 3; i < array.length; i += 4) last = Math.max(last, array[i]!);
    expect(last).toBe(groups.length - 1);
    expect(groups.length).toBeLessThanOrEqual(parts.most);
  });

  it('stays light', () => {
    const triangles = meshes.reduce((n, m) => n + m.geometry.index!.count / 3, 0);
    expect(triangles).toBeLessThan(125_000);
  });
});
