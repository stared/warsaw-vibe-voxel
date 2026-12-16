// Run after pnpm build. Compare the same camera and detail settings between builds.
// DIST=/path/to/other/dist pnpm bench:map 'view=pkin&date=10-12&hour=9'
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const queries = args.length ? args : ['view=stadium&date=06-10&hour=12'];
const server = await preview({
  build: { outDir: resolve(process.env.DIST || 'dist') },
  preview: { host: '127.0.0.1', port: 0 },
});

async function measure(page, level, traffic) {
  await page.locator('#perf input').evaluate((input, level) => {
    input.value = String(level);
    input.dispatchEvent(new Event('input'));
  }, level);
  // Allow the previous view's meshes to retire (four seconds).
  await page.waitForTimeout(5000);
  await page.waitForFunction(() => {
    const s = window.__streamer;
    return s.queue.length === 0 && !s.inflight && window.__three.city().settled;
  }, null, { timeout: 90000 });
  const metrics = await page.evaluate(async () => {
    const samples = [];
    for (let i = 0; i < 121; i++) samples.push(await new Promise(requestAnimationFrame));
    const intervals = samples.slice(1).map((t, i) => t - samples[i]).sort((a, b) => a - b);
    let base = 0, foliage = 0, columns = 0;
    for (const { mesh, data, foliage: leaf } of window.__streamer.nodes.values()) {
      if (mesh) {
        const a = mesh.geometry.attributes;
        // position (3 x i16), vattr (4 x u8), vpal (u16), optional vbld (u16).
        const bytes = a.position.count * (a.vbld ? 14 : 12);
        if (leaf) foliage += bytes;
        else base += bytes;
      }
      if (data) columns += data.counts.byteLength + data.ground.byteLength + data.runs.byteLength + data.off.byteLength;
    }
    const mb = n => +(n / 1e6).toFixed(1);
    return {
      detail: window.__three.level(),
      baseMB: mb(base), foliageMB: mb(foliage), columnsMB: mb(columns),
      p50ms: +intervals[60].toFixed(1), p90ms: +intervals[108].toFixed(1),
    };
  });
  return { ...metrics, tileRequests: traffic.count, tileMB: +(traffic.bytes / 1e6).toFixed(1) };
}

let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
  for (const query of queries) {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
    // Page response events include worker fetches, unlike window.performance.
    const traffic = { count: 0, bytes: 0 };
    page.on('response', response => {
      if (!/\/data\/(packs|tiles)\//.test(response.url())) return;
      traffic.count++;
      traffic.bytes += Number(response.headers()['content-length']);
    });
    await page.goto(server.resolvedUrls.local[0] + '?' + query, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__ready && window.__three.city().complete, null, { timeout: 120000 });
    console.log(query, 'initial ready (ms)', Math.round(await page.evaluate(() => performance.now())));
    const rows = [await measure(page, 1, traffic), await measure(page, 0, traffic)];
    if (!rows[0].tileMB) throw Error('Could not measure map responses');
    console.table(rows);
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
