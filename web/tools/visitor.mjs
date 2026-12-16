// Run after pnpm build. Set OUT to keep the screenshots in a chosen directory.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const out = process.env.OUT ?? mkdtempSync(join(tmpdir(), 'warsaw-views-'));
mkdirSync(out, { recursive: true });
const meta = JSON.parse(readFileSync('dist/data/meta.json'));
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const base = server.resolvedUrls.local[0];
const errors = [];
let browser;
async function pageFor(width, height, touch = false) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(15000);
  return page;
}
const open = async (page, view, hour = 9) => {
  await page.goto(`${base}?view=${view}&date=10-12&hour=${hour}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ready && window.__three.city().complete, null, { timeout: 90000 });
};
async function capture(page, name) {
  await page.waitForFunction(() => {
    const s = window.__streamer;
    return s.inflight === 0 && !s.queue.length && window.__three.city().settled;
  }, null, { timeout: 60000 });
  await page.waitForTimeout(650);
  assert.equal(await page.locator('#recovery').count(), 0);
  assert.ok(await page.evaluate(() => window.__three.renderer.info.render.triangles > 10000));
  await page.screenshot({ path: join(out, name + '.jpg'), quality: 93 });
}
async function selected(page, key) {
  await page.waitForFunction(target => window.__three.controls.target.toArray()
    .every((x, i) => Math.abs(x - target[i]) < .02), meta.views[key].target);
}
async function inFrame(page, points) {
  const coords = await page.evaluate(points => points.map(p => {
    const c = window.__three.camera;
    return c.position.clone().fromArray(p).project(c).toArray();
  }), points);
  for (const [x, y, z] of coords)
    assert.ok(Math.abs(x) < .98 && Math.abs(y) < .98 && z < 1, JSON.stringify(coords));
}

async function originalControls(page) {
  await page.getByPlaceholder('Search Warsaw…').waitFor();
  await page.locator('#bar > .sky').waitFor();
  await page.locator('body > #perf input').waitFor();
  const time = page.getByRole('slider', { name: 'Warsaw time' });
  assert.equal(await time.getAttribute('min'), '4');
  assert.equal(await time.getAttribute('max'), '23.5');
  assert.equal(await page.locator('#bar .tools, #scene, #help, #bar .walk, #labels button, #labels a').count(), 0);
}

try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
  const page = await pageFor(1200, 750);
  await page.route('**/data/places.json', async route => {
    const response = await route.fetch();
    const json = await response.json();
    json.places.push(['Sample <b>shop</b>', 'cafe', 750, 2510, 20, '']);
    await route.fulfill({ response, json });
  });
  await open(page, 'overview');
  await capture(page, 'overview');
  await originalControls(page);
  const input = page.getByRole('combobox');
  await input.fill('Sample <b>');
  await page.getByRole('option', { name: /Sample <b>shop<\/b>/ }).waitFor();
  assert.equal(await page.locator('#places b').count(), 0);
  await input.press('Escape');
  for (const [key, query] of Object.entries({ pkin: 'pkin', zlota44: 'zlota 44', station: 'centralna', vistula: 'vistula', stadium: 'pge narodowy' })) {
    await input.fill(query);
    await page.keyboard.press('Enter');
    await selected(page, key);
    assert.equal(new URL(page.url()).searchParams.get('view'), key);
    await capture(page, key);
    if (key === 'station') {
      const station = page.locator('.label.near .txt').filter({ hasText: 'Warszawa Centralna' });
      // Check the original close-up click without contacting the external site.
      await page.evaluate(() => { window.open = (...args) => { window.openArgs = args; return null; }; });
      await station.evaluate(el => el.click());
      const site = meta.labels.find(l => l.name === 'Warszawa Centralna').site;
      assert.deepEqual(await page.evaluate(() => window.openArgs), [site, '_blank', 'noopener,noreferrer']);
    }
    if (key === 'pkin') await inFrame(page, [[749, 280, 2509], [749, 44, 2509]]);
    if (key === 'zlota44') await inFrame(page, [[486, 233, 2501], [486, 41, 2501]]);
    if (key === 'vistula') {
      await inFrame(page, [[3000, 100, 2080]]);
      await page.getByRole('slider', { name: 'Vistula water level' }).waitFor();
      await page.locator('#bar > .row:not(.off) input[aria-label="Vistula water level"]').waitFor();
    }
  }
  const detail = page.getByRole('slider', { name: 'Render size' });
  await detail.press('Home');
  await page.waitForFunction(() => window.__three.level() === 0 && window.__streamer.nodes.size < 100);
  assert.ok(await page.evaluate(() => window.__three.city().realTris > 0));
  await capture(page, 'minimum');
  await page.setViewportSize({ width: 390, height: 844 });
  await originalControls(page);
  await page.close();

  const mobile = await pageFor(390, 844, true);
  const palacePack = '**/packs/' + meta.tiles.packs['1/1_4'].id + '.bin';
  let tries = 0;
  await mobile.route(palacePack, route => ++tries === 1 ? route.abort() : route.continue());
  await open(mobile, 'pkin');
  assert.equal(tries, 2);
  assert.ok(await mobile.evaluate(() => !!window.__streamer.nodes.get('1/5_19')?.mesh));
  await capture(mobile, 'portrait');
  await inFrame(mobile, [[749, 280, 2509], [749, 44, 2509]]);
  await originalControls(mobile);
  await mobile.evaluate(() => window.__three.nav.setWalk());
  await mobile.waitForFunction(() => window.__three.nav.mode === 'walk');
  await mobile.waitForTimeout(1000);
  await capture(mobile, 'street');
  await mobile.keyboard.press('Escape');
  await mobile.waitForFunction(() => window.__three.nav.mode === 'orbit');
  await mobile.getByRole('button', { name: 'Rain' }).tap();
  await mobile.getByRole('combobox').tap();
  await mobile.getByRole('option', { name: /Złota 44/ }).tap();
  await selected(mobile, 'zlota44');
  await capture(mobile, 'portrait-rain');
  await mobile.unroute(palacePack);

  await mobile.route('**/data/places.json', route => route.abort());
  await mobile.reload({ waitUntil: 'domcontentloaded' });
  await mobile.waitForFunction(() => window.__ready && window.__three.city().complete);
  await selected(mobile, 'zlota44');
  assert.equal(new URL(mobile.url()).searchParams.get('weather'), 'rain');
  const search = mobile.getByRole('combobox');
  await search.fill('nowhere-unknown');
  await mobile.getByText('Only landmarks are available.', { exact: false }).waitFor();
  await search.fill('centralna');
  await mobile.getByRole('option', { name: /Warszawa Centralna/ }).first().waitFor();
  await mobile.route(palacePack, route => route.abort());
  await mobile.goto(base + '?view=pkin&date=invalid&hour=bad&weather=constructor', { waitUntil: 'domcontentloaded' });
  await mobile.getByRole('button', { name: 'Reload map' }).waitFor();
  assert.equal(await mobile.evaluate(() => window.__streamer.nodes.get('1/5_19')?.state), 'failed');
  assert.equal(await mobile.evaluate(() => window.__three.city().complete), false);
  assert.ok(await mobile.evaluate(() => {
    const { day, hour, weather } = window.__three.daylight;
    return [day, hour, weather.cloud].every(Number.isFinite);
  }));
  assert.deepEqual(errors, []);
  const unavailable = await browser.newPage();
  await unavailable.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl2' ? null : original.call(this, kind, ...args);
    };
  });
  await unavailable.goto(base, { waitUntil: 'domcontentloaded' });
  await unavailable.getByRole('alert').filter({ hasText: 'WebGL 2' }).waitFor();
  assert.equal(await unavailable.locator('#loading').isVisible(), false);
  console.log('Visitor checks passed. Screenshots in', out);
} finally {
  await browser?.close();
  await server.close();
}
