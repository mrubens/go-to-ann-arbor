import assert from 'node:assert/strict';
import './offline-scene.mjs';

const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { nearestFreeway } = await import('../../Web/js/city-config.js');
const { createOutdoors } = await import('../../Web/js/outdoors.js');
const { createEventResources } = await import('../../Web/js/audio-events.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const road = nearestFreeway(-2300, -2300);
assert.ok(road.distance > 60 && road.distance < 80 && road.z < -2300);
assert.equal(nearestFreeway(0, 0), null);
assert.equal(nearestFreeway(-2300, -2300, 40), null);
assert.ok(nearestFreeway(road.x, road.z).distance < .01);

const context = {
  state: 'running', currentTime: 0, sampleRate: 24000,
  createBuffer(channels, n, sampleRate) {
    const samples = new Float32Array(n);
    return { length: n, sampleRate, duration: n / sampleRate, getChannelData: () => samples };
  }
};
const calls = [];
const p = new THREE.Vector3(-2300, groundHeight(-2300, -2300) + 2, -2300);
const audioSystem = { context, haveListener: true, enabled: true, ready: true, mix: {},
  listener: p, emit(kind, site, options) { calls.push({ kind, site, options }); return true; } };
const tree = { kind: 'tree', x: p.x + 12, z: p.z, height: 11 };
const roof = { cx: p.x, cz: p.z + 30, ha: 7, hb: 4, bx: 1, bz: 0, type: 'gable' };
const cm = { activeMode: 'person', nearColliders: () => [{ knock: tree }, { roofs: [roof] }] };
const lightingSystem = { activePresetId: 'midday', weather: { tempF: 79 } };
const { update, sound } = createOutdoors({ scene: new THREE.Scene(), lightingSystem, controllerManager: cm, audioSystem });
const levels = {};
sound.setBed = (name, v) => { levels[name] = v; };
function tick() {
  sound.untilDog = sound.untilSong = 0;
  context.currentTime += 1;
  update(.12, context.currentTime, { position: p });
  return calls.splice(0);
}
const pair = tick();
assert.deepEqual(pair.map(e => e.kind), ['song', 'bark']);
assert.equal(pair[0].site.x, tree.x);
assert.ok(pair[0].site.y > groundHeight(tree.x, tree.z) + 3);
assert.equal(pair[1].site.z, roof.cz);
assert.ok(pair[1].options.breed < 32);
const loud = levels.freeway;
assert.ok(loud > .05);
lightingSystem.activePresetId = 'midnight';
assert.deepEqual(tick(), []);
assert.ok(levels.freeway > 0 && levels.freeway < loud);
lightingSystem.activePresetId = 'midday';
cm.activeMode = 'car';
assert.deepEqual(tick(), []);
assert.ok(levels.freeway < loud * .4);
cm.activeMode = 'person';
tree.down = true;
assert.deepEqual(tick().map(e => e.kind), ['bark']);
audioSystem.enabled = false;
assert.deepEqual(tick(), []);
audioSystem.enabled = true;
p.set(0, groundHeight(0, 0) + 2, 0);
assert.deepEqual(tick(), []);
assert.equal(levels.freeway, 0);

sound.buffer('freeway');
await new Promise(resolve => setTimeout(resolve, 40));
const notes = createEventResources(context, {}).animals.song;
assert.ok(notes.length >= 6);
for (const buf of [sound.buffer('freeway'), ...notes]) {
  const d = buf.getChannelData(0);
  assert.ok(d.every(x => Number.isFinite(x) && Math.abs(x) < 1));
  assert.ok(d.some(x => Math.abs(x) > .2));
}
console.log('Positional freeway, house and tree calls, quiet hours, mute, cabin levels and audio samples passed.');
