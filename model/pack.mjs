// Step 4: squeeze the model for the web.
import { NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { homedir } from 'node:os';

await MeshoptEncoder.ready;
const doc = await new NodeIO().registerExtensions([KHRMeshQuantization]).read(homedir() + '/.cache/portfolio-room-tools/work/room.glb');
await doc.transform(
  weld(),
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize({
    quantizePosition: 14,
    quantizeNormal: 8,
    quantizeTexcoord: 16,
    quantizeColor: 8,
    quantizeGeneric: 8,
    quantizationVolume: 'mesh',
  }),
  dedup(),
);

// Our own small format, read by src/room/model.ts: how long the list is, the list of parts, then the numbers of each part.
const list = [],
  data = [];
let verts = 0,
  tris = 0;
/** Numbers in fours, because that is what the packer likes. */
const four = (a, size) => {
  const wide = Math.ceil((size * a.BYTES_PER_ELEMENT) / 4) * (4 / a.BYTES_PER_ELEMENT),
    n = a.length / size,
    out = new a.constructor(n * wide);
  for (let i = 0; i < n; i++) for (let j = 0; j < size; j++) out[i * wide + j] = a[i * size + j];
  return new Uint8Array(out.buffer);
};
const pack = (bytes, n, mode = 'ATTRIBUTES') => MeshoptEncoder.encodeGltfBuffer(bytes, n, bytes.length / n, mode);
for (const node of doc.getRoot().listNodes()) {
  if (!node.getMesh()) continue;
  const p = node.getMesh().listPrimitives()[0],
    get = (n) => p.getAttribute(n).getArray(),
    n = p.getAttribute('POSITION').getCount(),
    corners = p.getIndices().getArray(),
    // One picture hangs over the edge of its part, so its place cannot be squeezed.
    loose = +(get('TEXCOORD_0') instanceof Float32Array),
    normals = new Float32Array(n * 4);
  get('NORMAL').forEach((v, i) => (normals[Math.floor(i / 3) * 4 + (i % 3)] = v / 127));
  const parts = [
    pack(new Uint8Array(Uint32Array.from(corners).buffer), corners.length, 'TRIANGLES'),
    pack(four(get('POSITION'), 3), n),
    pack(MeshoptEncoder.encodeFilterOct(normals, n, 4, 8), n),
    ...['TEXCOORD_0', 'TEXCOORD_1', 'TEXCOORD_2'].map((t) => pack(four(get(t), 2), n)),
    pack(four(get('COLOR_0'), 4), n),
  ];
  const tidy = (v) => v.map((x) => +x.toFixed(6));
  list.push([
    node.getName().replace(/\.\d+$/, ''),
    tidy(node.getTranslation()),
    tidy(node.getRotation()),
    node.getScale()[0],
    n,
    corners.length,
    loose,
    parts.map((q) => q.length),
  ]);
  data.push(...parts);
  verts += n;
  tris += corners.length / 3;
}
const names = Buffer.from(JSON.stringify(list)),
  head = Buffer.alloc(4);
head.writeUInt32LE(names.length);
// Zipped here, because not every server zips files like this by itself. The site unpacks it.
const zip = gzipSync(Buffer.concat([head, names, ...data]), { level: 9 });
writeFileSync(new URL('../public/room/room.bin', import.meta.url), zip);
console.log(
  [...list]
    .sort((a, b) => b[4] - a[4])
    .slice(0, 14)
    .map((h) => h[0] + ' ' + h[4])
    .join(', '),
);
console.log('parts', list.length, 'vertices', verts, 'triangles', tris, 'size', (zip.length / 1e6).toFixed(2), 'MB');
