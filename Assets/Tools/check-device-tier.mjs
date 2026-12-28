// Exercise module-load selection with the same hints available to the game.
import { checkTier } from './offline-scene.mjs';
import assert from 'node:assert/strict';

let id = 0;
const saved = new Map();
globalThis.localStorage = {
  getItem: key => saved.get(key) ?? null,
  setItem: (key, value) => saved.set(key, value),
  removeItem: key => saved.delete(key)
};
async function boot({ ua = 'Chrome', touch = 0, memory, cores = 8, nativeGB, tier } = {}) {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    userAgent: ua, platform: 'MacIntel', maxTouchPoints: touch, deviceMemory: memory, hardwareConcurrency: cores
  } });
  window.LampNative = nativeGB ? { available: true, call: async () => nativeGB } : undefined;
  location.search = tier ? '?tier=' + tier : '';
  return import('../../Web/js/device-tier.js?boot=' + ++id);
}
const desktop = await boot();
assert.equal(desktop.TIER.name, 'light');
assert.equal(desktop.QUALITY_CHOOSABLE, true);
assert.equal((await boot({ nativeGB: 32 })).TIER.name, 'full');
assert.equal((await boot({ nativeGB: 16 })).TIER.name, 'light');
assert.equal((await boot({ cores: 4 })).TIER.name, 'slow');
assert.equal((await boot({ memory: 4 })).TIER.name, 'slow');
for (const tier of ['full', 'light', 'slow', 'phone']) {
  const current = await boot({ tier });
  assert.equal(current.TIER.name, tier);
  assert.equal(current.MOBILE, tier === 'phone');
  assert.equal(current.richLights(), tier === 'full');
}
for (const tier of ['retired', 'constructor', '__proto__']) {
  assert.deepEqual((await boot({ tier })).TIER, desktop.TIER);
  assert.equal((await boot({ tier, ua: 'Firefox/141' })).TIER.bloom, false);
}
const args = process.argv;
try {
  process.argv = [...args.slice(0, 2), 'retired'];
  assert.throws(() => checkTier(), /Unknown quality tier/);
} finally { process.argv = args; }
desktop.setQualityChoice('full');
assert.equal((await boot({ cores: 4 })).TIER.name, 'full');
for (const hints of [{ ua: 'iPhone' }, { ua: 'Android' }, { touch: 5 }]) {
  const mobile = await boot(hints);
  assert.equal(mobile.TIER.name, 'phone');
  assert.equal(mobile.QUALITY_CHOOSABLE, false);
}
desktop.setQualityChoice('lighter');
assert.equal((await boot({ nativeGB: 32 })).TIER.name, 'slow');
assert.equal((await boot({ tier: 'light' })).TIER.name, 'light');
desktop.setQualityChoice('auto');
assert.deepEqual((await boot()).TIER, desktop.TIER);

// The web canvas and camera must also follow non-16:9 displays.
const { fillWindow } = await import('../../Web/js/stage.js');
let resize;
window.addEventListener = (name, cb) => { if (name === 'resize') resize = cb; };
window.removeEventListener = (name, cb) => { if (name === 'resize' && cb === resize) resize = null; };
const sizes = [];
const renderer = { domElement: { style: {} }, setPixelRatio() {}, setSize(w, h) { this.size = [w, h]; } };
Object.assign(window, { innerWidth: 1000, innerHeight: 600, devicePixelRatio: 1 });
const stop = fillWindow(renderer, (w, h) => sizes.push([w, h]));
assert.deepEqual(renderer.size, [1000, 600]);
Object.assign(window, { innerWidth: 390, innerHeight: 844 });
resize();
assert.deepEqual(renderer.size, [390, 844]);
assert.deepEqual(sizes, [[1000, 600], [390, 844]]);
stop();
assert.equal(resize, null);
console.log('Checked all four quality presets, device hints, overrides and resize.');
