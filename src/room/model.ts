/** Reads the model. It is in our own small format, written by model/pack.mjs. */
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Name, place, turn, size, points, corners, whether its picture hangs over the edge, and how long each list of numbers is. */
type Part = [string, [number, number, number], [number, number, number, number], number, number, number, 0 | 1, number[]];

export async function readModel(file: Blob): Promise<THREE.Mesh[]> {
  const [raw] = await Promise.all([
      new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
      MeshoptDecoder.ready,
    ]),
    long = new DataView(raw).getUint32(0, true),
    list = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))) as Part[];
  let from = 4 + long;
  return list.map(([name, at, turn, size, points, corners, loose, bytes]) => {
    let i = 0;
    const next = <T extends ArrayBufferView>(into: T, n: number, mode = 'ATTRIBUTES', filter?: string) => {
      const to = new Uint8Array(into.buffer);
      MeshoptDecoder.decodeGltfBuffer(to, n, to.length / n, new Uint8Array(raw, from, bytes[i]), mode, filter);
      from += bytes[i++]!;
      return into;
    };
    const g = new THREE.BufferGeometry(),
      m = new THREE.Mesh(g);
    g.setIndex(new THREE.BufferAttribute(next(new Uint32Array(corners), corners, 'TRIANGLES'), 1));
    g.setAttribute('position', new THREE.BufferAttribute(next(new Int16Array(points * 4), points), 4, true));
    g.setAttribute('normal', new THREE.BufferAttribute(next(new Int8Array(points * 4), points, 'ATTRIBUTES', 'OCTAHEDRAL'), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(next(new (loose ? Float32Array : Uint16Array)(points * 2), points), 2, !loose));
    for (const n of ['uv1', 'uv2']) g.setAttribute(n, new THREE.BufferAttribute(next(new Uint16Array(points * 2), points), 2, true));
    g.setAttribute('color', new THREE.BufferAttribute(next(new Uint8Array(points * 4), points), 4, true));
    m.name = name;
    m.position.set(...at);
    m.quaternion.set(...turn);
    m.scale.setScalar(size);
    m.updateMatrixWorld();
    return m;
  });
}
