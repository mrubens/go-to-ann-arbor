// node Assets/Tools/check-phone-programs.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import './offline-scene.mjs';
import { preparePhonePrograms, sourceKey, unpackPrograms } from '../../Web/js/phone-programs.js';
const THREE = await import('three/webgpu');
const list = JSON.parse(gunzipSync(readFileSync(new URL('../../Web/data/phone-programs.json.gz', import.meta.url))));
const pairs = unpackPrograms(list);
assert.ok(pairs.length > 90 && pairs.length < 256);
for (const [frag, vert] of pairs) {
  assert.ok(!frag.includes('gl_Position') && vert.includes('gl_Position'));
  assert.ok(frag.includes('void main') && vert.includes('void main'));
}
assert.throws(() => unpackPrograms({ ...list, version: 2 }));
assert.throws(() => unpackPrograms({ ...list, lines: [] }));
assert.equal(sourceKey('fn3(fn5(x)) + fn3(y)'), sourceKey('fn51(fn7(x)) + fn51(y)'));
assert.notEqual(sourceKey('fn3(fn5(x))'), sourceKey('fn5(fn5(x))'));
assert.notEqual(sourceKey('uniform vec3 fn3;'), sourceKey('uniform vec3 fn4;'));

const backend = new THREE.WebGLBackend();
const programs = new Set(), shaders = new Set(), timers = new Map();
let ready = false, failed = null, lost = false, bound = null, ok = true;
backend.gl = {
  FRAGMENT_SHADER: 1, VERTEX_SHADER: 2, LINK_STATUS: 3,
  isContextLost: () => lost,
  createProgram() { const p = { stages: new Set() }; programs.add(p); return p; },
  createShader(type) { if (!ok) return null; const s = { type }; shaders.add(s); return s; },
  shaderSource(s, code) { s.code = code; },
  compileShader(s) { assert.ok(s.code); },
  attachShader(p, s) { p.stages.add(s); },
  detachShader(p, s) { assert.ok(p.stages.delete(s)); },
  linkProgram(p) { assert.equal(p.stages.size, 2); },
  deleteProgram(p) { assert.ok(programs.delete(p)); assert.equal(p.stages.size, 0); },
  deleteShader(s) { assert.ok(shaders.delete(s)); },
  getProgramParameter(p, name) {
    assert.ok(programs.has(p));
    if (name === 4) return ready;
    assert.equal(name, 3);
    assert.ok(ready, 'no synchronous wait for link');
    return p !== failed;
  },
  flush() {}
};
backend.parallel = { COMPLETION_STATUS_KHR: 4 };
backend.releaseShaders = true;
backend.state = { useProgram(p) { bound = p; } };
backend._setupBindings = (bindings, p) => { assert.equal(bound, p); assert.deepEqual(bindings, [42]); };
const tick = () => {
  const callbacks = [...timers.values()];
  timers.clear();
  for (const f of callbacks) f();
};
const original = { setTimeout, clearTimeout };
globalThis.setTimeout = f => { timers.set(f, f); return f; };
globalThis.clearTimeout = f => timers.delete(f);

try {
  const reading = Promise.resolve(list);
  const handle = preparePhonePrograms(backend, reading);
  await reading;
  const [frag, vert] = pairs[0];
  const [first, second] = programs;
  assert.ok(programs.size > 1 && programs.size <= 12);
  assert.equal(handle.take(frag, vert), undefined);
  tick();
  ready = true;
  failed = second;
  tick();
  assert.ok(!programs.has(second));
  assert.equal(handle.take(...pairs[1]), undefined);
  assert.equal(handle.take(frag + ' ', vert), undefined);
  assert.equal(handle.take(frag, vert + ' '), undefined);

  const obj = {
    pipeline: { fragmentProgram: { code: frag }, vertexProgram: { code: vert } },
    getBindings: () => [42]
  };
  const promises = [];
  backend.createRenderPipeline(obj, promises);
  assert.equal(backend.get(obj.pipeline).pipeline, first);
  assert.equal(promises.length, 0);
  assert.equal(handle.take(frag, vert), undefined, 'no link can be taken twice');
  handle.dispose();
  handle.dispose();
  assert.equal(timers.size, 0);
  assert.equal(shaders.size, 0);
  assert.equal(backend.prelinked, null);
  assert.deepEqual([...programs], [first], 'the renderer owns the adopted program');
  backend.destroyPipeline(obj.pipeline);
  assert.equal(programs.size, 0);

  // Optional data may be absent, malformed, late or interrupted. Also
  // exercise an allocation failure and context loss while work is in flight.
  for (const r of [Promise.resolve(null), Promise.resolve({}), Promise.reject(Error('offline')), reading]) {
    ok = false;
    const pending = preparePhonePrograms(backend, r);
    await r.catch(() => {});
    assert.ok(!backend.prelinked);
    pending.dispose();
  }
  ok = true;
  preparePhonePrograms(backend, reading).dispose();
  await reading;
  assert.equal(programs.size, 0);
  const interrupted = preparePhonePrograms(backend, reading);
  await reading;
  lost = true;
  tick();
  assert.ok(!backend.prelinked);
  assert.equal(programs.size + shaders.size + timers.size, 0);
  interrupted.dispose();
} finally {
  Object.assign(globalThis, original);
}
console.log('Checked', pairs.length, 'phone shader pairs, adoption, misses, failed links, cancellation and context loss.');
