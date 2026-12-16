// Keep the editable tiles in public/. In the published build, group 4 × 4
// neighbours so the browser can share a request across meshing workers.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

export function packMap(source, dist) {
  const input = join(source, 'data'), output = join(dist, 'data');
  mkdirSync(join(output, 'packs'), { recursive: true });
  copyFileSync(join(source, 'preview.jpg'), join(dist, 'preview.jpg'));
  const skip = new Set(['meta.json', 'tiles', 'traffic.json', 'qa_roadmask.bin.gz', 'trees.json']);
  for (const file of readdirSync(input)) {
    if (!skip.has(file)) copyFileSync(join(input, file), join(output, file));
  }
  const meta = JSON.parse(readFileSync(join(input, 'meta.json')));
  const traffic = gzipSync(readFileSync(join(input, 'traffic.json')), { level: 9 });
  writeFileSync(join(output, 'traffic.bin'), traffic);
  meta.trafficGzip = true;
  const packs = {};
  for (const { s, nx, ny } of meta.tiles.levels) {
    for (const layer of s === 1 ? ['1', '1f'] : [String(s)]) {
      for (let y = 0; y < ny; y += 4) for (let x = 0; x < nx; x += 4) {
        const offsets = [0], chunks = [];
        for (let i = 0; i < 16; i++) {
          const tx = x + i % 4, ty = y + Math.floor(i / 4);
          const bytes = tx < nx && ty < ny
            ? readFileSync(join(input, 'tiles', layer, `${tx}_${ty}.bin`)) : Buffer.alloc(0);
          chunks.push(bytes);
          offsets.push(offsets[i] + bytes.length);
        }
        const data = Buffer.concat(chunks);
        const id = createHash('sha256').update(data).digest('hex').slice(0, 16);
        writeFileSync(join(output, 'packs', id + '.bin'), data);
        packs[`${layer}/${x / 4}_${y / 4}`] = { id, offsets };
      }
    }
  }
  meta.tiles.packs = packs;
  writeFileSync(join(output, 'meta.json'), JSON.stringify(meta));
}
