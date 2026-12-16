// Validate both the editable survey and the exact bytes shipped by Vite.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const source = name => readFileSync(new URL('../public/data/' + name, import.meta.url));
const built = name => readFileSync(new URL('../dist/data/' + name, import.meta.url));
const meta = JSON.parse(source('meta.json'));
const { tiles, W, D, H, palette, labels } = meta;
const { packs } = JSON.parse(built('meta.json')).tiles;
const zones = JSON.parse(source('zones.json'));
const digest = createHash('sha256').update(source('zones.bin'));
assert.equal(tiles.N, 128);
assert.ok(palette.length <= 4096);
assert.ok(zones.buildings.length < 16384);
assert.ok(zones.blocks.every(b => Number.isSafeInteger(b[7]) && b[7] > 0));
const inside = (x, y) => x >= 0 && x < W && y >= 0 && y < D;
for (const l of labels) assert.ok(inside(l.x, l.y) && l.z >= 0 && l.z <= H, l.name);
for (const v of Object.values(meta.views)) {
  assert.ok([...v.pos, ...v.target].every(Number.isFinite), v.label);
  assert.ok(inside(v.target[0], v.target[2]), v.label);
}
const cells = W * D, half = Math.floor(W / 2) * Math.floor(D / 2);
for (const [file, size] of Object.entries({
  windows: cells, flood: 2 * cells, foliage: 2 * half, zones: 4 * cells,
  terrain: 2 * Math.ceil(W / 4) * Math.ceil(D / 4) + 3 * half,
})) {
  const data = gunzipSync(built(file + '.bin'));
  assert.equal(data.length, size, file);
  if (file === 'zones') {
    for (let i = 0; i < cells; i++) {
      const block = data.readUInt16LE(i * 2);
      const building = data.readUInt16LE((i + cells) * 2);
      if (!block || block > zones.blocks.length || building > zones.buildings.length)
        throw Error('Invalid zone index at cell ' + i);
    }
  }
}
assert.deepEqual(gunzipSync(built('traffic.bin')), source('traffic.json'));
const crossings = labels.filter(l => ['bridge', 'railway bridge', 'footbridge', 'viaduct'].includes(l.kind));
const cache = new Map();
let count = 0, bytes = 0;
for (const { s, nx, ny } of tiles.levels) {
  assert.equal(nx, Math.ceil(W / (s * tiles.N)));
  assert.equal(ny, Math.ceil(D / (s * tiles.N)));
  for (const layer of s === 1 ? ['1', '1f'] : [String(s)]) {
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const key = `${layer}/${x}_${y}`;
      const { id, offsets } = packs[`${layer}/${x >> 2}_${y >> 2}`];
      if (!cache.has(id)) cache.set(id, built('packs/' + id + '.bin'));
      const i = y % 4 * 4 + x % 4;
      const compressed = cache.get(id).subarray(offsets[i], offsets[i + 1]);
      assert.deepEqual(compressed, source('tiles/' + key + '.bin'), key);
      if (layer === '1') digest.update(compressed);
      if (layer !== '1f') bytes += compressed.length;
      const data = gunzipSync(compressed), columns = (tiles.N + 2) ** 2;
      let runs = 0;
      for (let j = 0; j < columns; j++) runs += data.readUInt16LE(j * 2);
      assert.equal(data.length, 3 * columns + 6 * runs, key);
      for (let j = 3 * columns; j < data.length; j += 6) {
        const z = data.readUInt16LE(j), length = data.readUInt16LE(j + 2);
        if (!length || z + length > Math.ceil(H / s) || data.readUInt16LE(j + 4) >= palette.length)
          throw Error('Invalid run in ' + key);
      }
      if (layer === '1') for (const pin of crossings) {
        if (Math.floor(pin.x / tiles.N) !== x || Math.floor(pin.y / tiles.N) !== y) continue;
        // A one-cell apron surrounds each tile. Runs within a column go bottom to top.
        const cell = (pin.y % tiles.N + 1) * (tiles.N + 2) + pin.x % tiles.N + 1;
        assert.ok(data.readUInt16LE(cell * 2), pin.name);
        let end = 3 * columns;
        for (let j = 0; j <= cell; j++) end += 6 * data.readUInt16LE(j * 2);
        assert.equal(pin.z, data.readUInt16LE(end - 6) + data.readUInt16LE(end - 4), pin.name);
      }
      count++;
    }
  }
}
assert.equal(bytes, tiles.bytes);
assert.equal(digest.digest('hex'), zones.costSource, 'Stale block costs. Run uv run python scripts/costs.py');
console.log(`Verified ${count} tiles in ${cache.size} packs, ${labels.length} labels and ${zones.blocks.length} blocks.`);
