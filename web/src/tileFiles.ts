import type { Meta } from './types';

async function download(path: string, size?: number) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(path, { signal: AbortSignal.timeout(15000), cache: attempt ? 'reload' : 'default' });
      if (!response.ok) throw new Error(`${response.status} ${path}`);
      const data = await response.arrayBuffer();
      if (size !== undefined && data.byteLength !== size) throw new Error(`Incomplete map pack ${path}`);
      return data;
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 400 * 4 ** attempt));
    }
  }
}

// The main thread shares in-flight requests. Each worker receives just its
// own gzip member, which it can decompress and mesh independently.
export class TileFiles {
  private cache = new Map<string, Promise<ArrayBuffer>>();

  constructor(private packs: Meta['tiles']['packs']) {}

  async read(layer: string, x: number, y: number) {
    if (!this.packs) return download(`data/tiles/${layer}/${x}_${y}.bin`);
    const { id, offsets } = this.packs[`${layer}/${x >> 2}_${y >> 2}`];
    const i = (y % 4) * 4 + x % 4;
    const pending = this.cache.get(id) ?? download(`data/packs/${id}.bin`, offsets[16]);
    this.cache.delete(id);
    this.cache.set(id, pending);
    if (this.cache.size > 80) this.cache.delete(this.cache.keys().next().value!);
    try {
      const buffer = await pending;
      return buffer.slice(offsets[i], offsets[i + 1]);
    } catch (error) {
      if (this.cache.get(id) === pending) this.cache.delete(id);
      throw error;
    }
  }
}
