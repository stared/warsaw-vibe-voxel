// Mesh the actual 1 m files directly, including boundaries between buildings.
// No running viewer, browser, GPU or previous triangle budget is required.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decode, meshTile } from '../src/mesher.worker.ts';

const dir = new URL('../public/data/', import.meta.url);
const read = file => readFileSync(new URL(file, dir));
const { W, D, tiles } = JSON.parse(read('meta.json'));
const { nx, ny } = tiles.levels.find(l => l.s === 1);
const N = tiles.N;
const zones = gunzipSync(read('zones.bin'));
if (zones.byteLength !== W * D * 4) throw Error('zones.bin dimensions disagree with meta.json');
const buildings = new Uint16Array(zones.buffer, zones.byteOffset + W * D * 2, W * D);
const rows = [];
for (let ty = 0; ty < ny; ty++) for (let tx = 0; tx < nx; tx++) {
  const x = tx * N, y = ty * N;
  const ids = new Uint16Array(N * N);
  for (let r = 0; r < N && y + r < D; r++) {
    const start = (y + r) * W + x;
    ids.set(buildings.subarray(start, start + Math.min(W - x, N)), r * N);
  }
  const raw = gunzipSync(read(`tiles/1/${tx}_${ty}.bin`));
  const cols = decode(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), N);
  const mesh = meshTile(N, 1, x, y, cols, ids, null);
  const bytes = mesh.pos.byteLength + mesh.attr.byteLength + mesh.pal.byteLength + mesh.bld.byteLength;
  const dataB = cols.counts.byteLength + cols.ground.byteLength + cols.runs.byteLength + (cols.counts.length + 1) * 4;
  rows.push({ tx, ty, tris: mesh.quads * 2, bytes, dataB });
}
const json = JSON.stringify({ rows });
if (process.argv[2]) writeFileSync(process.argv[2], json);
else process.stdout.write(json);
