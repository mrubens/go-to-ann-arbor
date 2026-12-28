// Generate the optional program list for a first visit on the phone tier.
// NODE_PATH=... node Assets/Tools/pack-phone-programs.mjs
// Only regeneration needs Playwright and an installed Chrome. Everything
// the browser reads comes from Web or the two Lamp host stubs below.
// A change to a material just misses in the old list. Rebuild to pick up
// new shaders after changing the renderer or the view on Main Street.
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const web = fileURLToPath(new URL('../../Web/', import.meta.url));
const origin = 'https://game.invalid';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--disable-background-networking'] });
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm', '.woff2': 'font/woff2'
};
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block'
  });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const name = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
    const file = resolve(web, name);
    if (!file.startsWith(resolve(web) + sep) || name === 'data/phone-programs.json.gz') return route.fulfill({ status: 404 });
    let body;
    if (name === 'lamp-device.js') body = 'export default {}';
    else if (name === 'lamp-build.js') body = 'export default "local"';
    else body = await readFile(file).catch(() => null);
    if (!body) return route.fulfill({ status: 404 });
    await route.fulfill({ body, contentType: types[extname(name)] || 'application/octet-stream' });
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    // Fix the date for reproducible seasonal material selection.
    const base = Date.UTC(2026, 11, 27, 16);
    Date.now = () => base + Math.floor(performance.now());
    const proto = WebGL2RenderingContext.prototype, attach = proto.attachShader, link = proto.linkProgram;
    const shader = proto.shaderSource, sources = new WeakMap(), pairs = new WeakMap();
    window.programs = [];
    proto.shaderSource = function (stage, text) {
      sources.set(stage, text);
      return shader.call(this, stage, text);
    };
    proto.attachShader = function (program, stage) {
      if (!pairs.has(program)) pairs.set(program, []);
      pairs.get(program).push(sources.get(stage));
      return attach.call(this, program, stage);
    };
    proto.linkProgram = function (program) {
      const time = performance.now();
      if (!window.recording && document.getElementById('loading-status')?.textContent.startsWith('Preparing reflections')) window.recording = true;
      if (window.recording) window.programs.push([time, ...pairs.get(program)]);
      return link.call(this, program);
    };
  });
  await page.goto(origin + '/?tier=phone');
  await page.waitForFunction(() => performance.getEntriesByName('first-frame').length, null, { timeout: 180000 });
  assert.deepEqual(errors, []);
  const scene = await page.evaluate(() => {
    const start = performance.getEntriesByName('first-frame')[0].startTime;
    return window.programs.filter(([t]) => t <= start).map(([, ...pair]) => pair);
  });
  // The fork attaches the fragment stage first. The sky and environment
  // are already being rendered when the background links can start.
  assert.ok(scene.length > 90 && scene.length < 260);
  for (const [frag, vert] of scene) {
    assert.ok(frag.startsWith('#version 300 es') && vert.includes('gl_Position'));
    assert.ok(!frag.includes('gl_Position'));
  }
  const lines = [...new Set(scene.flatMap(pair => pair.flatMap(source => source.split('\n'))))].sort();
  const numbers = new Map(lines.map((line, i) => [line, i]));
  const pairs = scene.map(pair => pair.map(source => source.split('\n').map(line => numbers.get(line))));
  const bytes = gzipSync(JSON.stringify({ version: 1, lines, pairs }), { level: 9 });
  await writeFile(resolve(web, 'data/phone-programs.json.gz'), bytes);
  console.log(`Saved ${pairs.length} programs in ${bytes.length} bytes.`);
} finally {
  await browser.close();
}
