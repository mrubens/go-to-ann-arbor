import assert from 'node:assert/strict';
import './offline-scene.mjs';

const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { nearestFreeway } = await import('../../Web/js/city-config.js');
const { createOutdoors } = await import('../../Web/js/outdoors.js');
const { crowdVoices } = await import('../../Web/js/audio-outdoors.js');
const { createEventResources } = await import('../../Web/js/audio-events.js');
const { setCalendarTime } = await import('../../Web/js/game-clock.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

// The patio voice is shared by the moving crowds. Use an actual
// listener height and include parties disappearing as the clock changes.
{
  const ear = {x: -30, y: 16.5, z: 32};
  const walker = (dx, dz) => ({x: ear.x + dx, pelvisY: ear.y - .63, s: 1, z: ear.z + dz});
  const fans = { contacts: null };
  const santas = { contacts: [walker(1, 0)] };
  const group = [fans, santas];
  assert.equal(crowdVoices(group, ear), null);
  santas.contacts.push(walker(1, 2), walker(1, -2));
  const near = crowdVoices(group, ear);
  assert.ok(near.level > .04 && Math.abs(near.x + 29) < 1e-6 && Math.abs(near.z - ear.z) < 1e-6);
  assert.ok(crowdVoices(group, { ...ear, x: ear.x - 11 }).level < near.level);
  assert.equal(crowdVoices(group, { ...ear, y: ear.y + 25 }), null);
  fans.contacts = Array.from({length:150}, () => walker(-2, 0));
  assert.equal(crowdVoices(group, ear).level, crowdVoices([santas, fans], ear).level);
  assert.ok(crowdVoices(group, ear).level <= .15);
  fans.contacts = [{perched:true, headPosition: {x: ear.x - 5, y: ear.y, z: ear.z}}];
  assert.ok(crowdVoices(group, ear).x < ear.x);
  fans.contacts[0].perched = false;
  Object.assign(fans.contacts[0], walker(30, 0));
  assert.deepEqual(crowdVoices(group, ear), near);
  fans.contacts = santas.contacts = null;
  assert.equal(crowdVoices(group, ear), null);
}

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
const { update, sound, state } = createOutdoors({ scene: new THREE.Scene(), lightingSystem, controllerManager: cm, audioSystem });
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
p.set(0, groundHeight(0, 0) + 2, 0);
assert.deepEqual(tick(), []);
audioSystem.enabled = true;
// Switch back on before the next half-second neighborhood update.
context.currentTime += .12;
update(.12, context.currentTime, { position: p });
assert.equal(levels.freeway, 0);

// A summer evening near a mapped yard, then the same lawn after
// dark, in rain and under snow. Use a fixed date and sound clock.
lightingSystem.activePresetId = 'now';
setCalendarTime(Date.parse('2026-07-10T22:00:00Z'));
p.set(-326, groundHeight(-326, 1674) + 2, 1674);
roof.cx = p.x;
roof.cz = p.z + 30;
context.currentTime = 10;
const yard = { yard: [{}] };
audioSystem.resources = { samples: { get: name => name === 'yard' ? yard : null } };
const dog = tick().find(call => call.kind === 'bark');
assert.equal(dog.options.yard, true);
assert.equal(sound.reply, null);
const mower = levels.mower;
assert.ok(mower > 0);
cm.walkIns = { roomAt: () => true };
assert.deepEqual(tick(), []);
assert.ok(levels.mower < mower * .2);
cm.walkIns = null;
lightingSystem.weather = { kind: 'rain', amount: .45, tempF: 80 };
tick();
assert.equal(levels.mower, 0);
lightingSystem.weather = { kind: 'snow', tempF: 31 };
tick();
assert.equal(levels.mower, 0);
lightingSystem.weather = { kind: 'fair', tempF: 78 };
setCalendarTime(Date.parse('2026-07-11T05:00:00Z'));
assert.deepEqual(tick(), []);
assert.equal(levels.mower, 0);
setCalendarTime(null);

const chair = { x: p.x + 3, z: p.z, y: p.y - 1, kind: 'chair', box: { knock: {} } };
cm.seats = { within: () => [chair] };
lightingSystem.activePresetId = 'midday';
tick();
assert.equal(levels.patio, 0);
chair.taken = {};
tick();
assert.ok(levels.patio > 0);
chair.box.knock.down = true;
tick();
assert.equal(levels.patio, 0);

// A September afternoon. The listener crosses a door well before the
// next neighborhood lookup. The same chorus returns on stepping out.
lightingSystem.activePresetId = 'now';
setCalendarTime(Date.parse('2026-09-16T18:15Z'));
tick();
const chorus = levels.cricket;
assert.ok(chorus > .001);
audioSystem.acoustics = { shop: {} };
context.currentTime += .12;
update(.12, context.currentTime, { position: p });
assert.equal(state.indoors, true);
assert.equal(levels.cricket, 0);
audioSystem.acoustics.shop = null;
context.currentTime += .12;
update(.12, context.currentTime, { position: p });
assert.equal(levels.cricket, chorus);
delete audioSystem.acoustics;
setCalendarTime(null);
lightingSystem.activePresetId = 'midday';

// A location change while muted cannot rely on the suspended clock to
// fade the river or finish a bark response from the last neighborhood.
const stopped = [];
const param = {
  value: .00029,
  cancelScheduledValues(t) { assert.equal(t, context.currentTime); },
  setValueAtTime(value) { this.value = value; },
  setTargetAtTime(value, t, duration) { this.target = value; assert(duration > 0); }
};
const wind = { level: param.value, gain: { gain: param } };
sound.level(wind, 0, context.currentTime);
assert.equal(param.target, 0, 'fade even when the last step to silence is below the normal deadband');
sound.level(wind, .05, context.currentTime);
sound.voices = {
  river: { local: true, sources: [{ stop: () => stopped.push('source') }],
    nodes: [{ disconnect: () => stopped.push('node') }] },
  wind
};
sound.reply = { x: p.x, z: p.z };
sound.leave();
sound.leave();
assert.deepEqual(stopped, ['source', 'node']);
assert.deepEqual(Object.keys(sound.voices), ['wind']);
assert.equal(wind.level, 0);
assert.equal(param.value, 0);
assert.equal(sound.reply, null);

// Walk the crest. The sound stays on the tailwater and crosses
// smoothly between open gates, including over the two closed bays.
const { bartonXZ, UX, UZ, CREST } = await import('../../Web/js/barton-site.js');
const { ARGO } = await import('../../Web/js/cascades.js');
let from, to;
for (let i = 0; i <= 56; i++) {
  const [x, z] = bartonXZ(i, 6.15);
  p.set(x, CREST + 1.55, z);
  tick();
  const f = state.falls;
  assert.equal(f.ref, 14);
  assert(f.y > 7.7 && f.y < 8.2);
  const along = (f.x + 512.5) * UX + (f.z + 3217.7) * UZ;
  const drop = (f.z + 3217.7) * UX - (f.x + 512.5) * UZ;
  assert(Math.abs(drop - 2.6) < 1e-5);
  if (i) assert(Math.abs(along - to) < 2.4);
  else from = along;
  to = along;
}
assert(to - from > 20);
const normal = state.falls.loud;
cm.riverScale = .5;
tick();
assert(state.falls.loud < normal * .6);
p.set(...ARGO.face.at(ARGO.start + ARGO.pitch * 4, 9.8, 1));
tick();
assert.equal(state.falls.ref, 12);
assert(state.falls.y < p.y);
p.set(0, 0, 0);
tick();
assert.equal(state.falls, null);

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
