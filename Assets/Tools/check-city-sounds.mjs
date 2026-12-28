// node Assets/Tools/check-city-sounds.mjs [--release]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './offline-scene.mjs';
const { CitySamples, TAKES, LOOPS, PACKS } = await import('../../Web/js/audio-samples.js');
const { CityAcoustics } = await import('../../Web/js/audio-acoustics.js');
const { CityAudioSystem, SpatialEmitter } = await import('../../Web/js/audio-system.js');
const { stepSurface, createParkSurface } = await import('../../Web/js/audio-surfaces.js');
const { parkDirt, parkPaving } = await import('../../Web/js/lawn-blades.js');
const { teePads } = await import('../../Web/js/disc-golf-courses.js');
const { boules } = await import('../../Web/js/burns-site.js');
const { yardBounds, inAnyYard } = await import('../../Web/js/lawn-patches.js');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { cityUniforms } = await import('../../Web/js/tsl-materials.js');
const { surfaceAt, SURFACE } = await import('../../Web/js/road-feel.js');
globalThis.__menorahWatch?.unref();

// Moving listeners must change distance by a smooth gain envelope.
{
  const param = () => ({
    cancelScheduledValues() {},
    setValueAtTime(value) { this.snap = value; },
    setTargetAtTime(value, at, time) { this.ramp = { value, at, time }; }
  });
  const node = () => ({
    connect(target) { return target; }, disconnect() { this.disconnected = true; },
    start() {}, stop() {}, setPeriodicWave() {},
    gain: param(), Q: param(), frequency: param(), playbackRate: param()
  });
  const context = {
    createGain: node,
    createBiquadFilter: node,
    createPanner: () => ({ ...node(), positionX: param(), positionY: param(), positionZ: param(), coneOuterAngle: 360 })
  };
  const emitter = new SpatialEmitter(context, node(), node(), { obstruction: () => 0 }, 4);
  const car = { x: 1024, y: 2, z: 900, gain: .8 };
  const ear = { ...car };
  emitter.update(car, ear, 0, 100, true, true);
  assert.equal(emitter.panner.rolloffFactor, 0);
  const gain = emitter.input.gain;
  assert.equal(gain.snap, .8, 'no fade-in on a fresh event');
  for (const [offset, expected] of [[8, .8/2.15], [0, .8], [4, .8], [85, .4*4/(4+1.15*81)], [100, 0]]) {
    ear.x = car.x + offset;
    emitter.update(car, ear, 1, 100);
    assert(Math.abs(gain.ramp.value - expected) < 1e-7);
    assert(gain.ramp.time > 0 && gain.ramp.time <= .06);
    assert.equal(gain.snap, .8);
  }
  {
    // The room is a volume, including the floor where footsteps sound.
    // A gallery spanning two rooms shouldn't muffle a dog in the next bay.
    const museum = {}, shop = {};
    const acoustics = new CityAcoustics({
      nearColliders: () => [],
      walkIns: { roomAt(x,y,z) {
        if (y >= 0 && y < 6 && z > 0) return { shop: x < 15 ? museum : shop, room: x < 4 ? 1 : 2 };
        return null;
      } }
    });
    let t = 0;
    const source = new SpatialEmitter(context, node(), node(), acoustics, 50);
    const hear = (at, origin, fresh = false) => {
      t += .1;
      acoustics.update(at, t);
      source.update(origin, at, t, 150, fresh, fresh);
      return [source.input.gain, source.filter.frequency].map(p => fresh ? p.snap : p.ramp.value);
    };
    const porch = {x:2,y:1,z:-1}, hall = {x:2,y:1,z:1}, bird = {x:2,y:8,z:3};
    assert.equal(hear(porch, bird, true)[0], 1);
    // Walk through a door before the outdoor obstruction cache expires.
    const [behindGlass, high] = hear(hall, bird);
    assert(behindGlass > .05 && behindGlass < .25 && high <= 1600, 'clear street noise through a ceiling');
    assert.equal(hear(porch, bird)[0], 1);
    assert.equal(hear(hall, {x:4,y:0,z:4}, true)[0], 1);
    assert(hear(hall, {x:5,y:.5,z:4}, true)[1] > 12000);
    assert.equal(hear(hall, {x:16,y:1,z:1}, true)[0], behindGlass);
    assert.equal(hear(hall, {...porch, player:true}, true)[0], 1, 'footfall on the threshold');
    assert.equal(hear(hall, {...porch, roomMixed:true}, true)[0], 1, 'pre-mixed local effect');
    assert.equal(hear(hall, {...porch, kind:'car', player:false}, true)[0], behindGlass);
    assert.equal(hear(hall, porch, true)[0], behindGlass, 'street source just across a threshold');
  }

  // The player's motor gets a continuous stereo ramp independent of
  // spatial panner updates. Look over either shoulder, then behind us.
  context.createStereoPanner = () => ({ ...node(), pan: param() });
  const motor = new SpatialEmitter(context, node(), node(), { obstruction: () => 0 }, 4, 0, false, true);
  ear.x = car.x;
  ear.z = car.z + 5;
  for (const [turn, expected] of [[0,0], [Math.PI/4,.5], [-Math.PI/4,-.5], [Math.PI,0]]) {
    const c = Math.cos(turn), s = Math.sin(turn);
    ear.basis = [c,0,-s,0, 0,1,0,0, s,0,c,0];
    motor.update(car, ear, 2, 100);
    const pan = motor.panner.pan;
    assert.equal(pan.snap,undefined);
    assert(pan.ramp.time > 0 && pan.ramp.time <= .06);
    assert(Math.abs(pan.ramp.value - expected) < 1e-6);
  }
  motor.update(car, { ...ear, x:car.x, z:car.z }, 3);
  assert.equal(Math.abs(motor.panner.pan.ramp.value),0);

  // Pan traffic through the real motor pool, including movement on
  // either side of the camera and a siren facing toward and away.
  Object.assign(context, {
    sampleRate:48000, currentTime:0,
    createOscillator:node, createBufferSource:node
  });
  const pool = new Map(), sirens = new Map();
  const scene = Object.assign(Object.create(CityAudioSystem.prototype), {
    context, motorParams:{}, resources:{noise:{ duration:1 }}, mix:node(), reflections:node(),
    listener:{x:0, y:1, z:0, basis:[1,0,0,0, 0,1,0,0, 0,0,1,0]},
    acoustics:{obstruction:()=>0}
  });
  const source = {id:{}, kind:'electric', speed:16, x:-3, y:1, z:-1, heading:Math.PI/2, player:false, range:160};
  function move(time, siren = false) {
    context.currentTime = time;
    const slots = siren ? sirens : pool;
    scene.updatePool(slots, [source], 1, time, .1, siren);
    return slots.get(source.id).emitter;
  }
  const passing = move(0);
  const left = passing.panner.pan.ramp.value;
  assert(left < -.2 && left > -.85);
  source.x = 3;
  assert.equal(move(.1).panner.pan.ramp.value,-left);
  assert.equal(passing.panner.pan.snap,undefined);
  assert(passing.panner.pan.ramp.time >= .015);
  const bright = passing.filter.frequency.ramp.value;
  source.z = 1;
  assert(move(.2).filter.frequency.ramp.value < bright, 'No rear attenuation');

  // A traffic slot changes engine while its old sound is still at
  // full level. Fade to silence, keep the cap and reuse the slot.
  source.kind = 'cyclist';
  source.pedals = false;
  assert.equal(move(.3), passing);
  assert.equal(passing.input.gain.ramp.value,0);
  assert(passing.input.gain.ramp.time > 0);
  assert(!passing.input.disconnected);
  assert.notEqual(move(.4), passing);
  assert(passing.input.disconnected);
  assert.equal(pool.size, 1);

  Object.assign(source, {kind:'siren', x:-3, y:.1, z:0});
  const ambulance = move(.4, true);
  assert(ambulance.panner.pan.ramp.value < 0);
  const ahead = ambulance.input.gain.ramp.value;
  source.x = 3;
  assert(Math.abs(move(.5,true).input.gain.ramp.value/ahead-.6) < 1e-6);
  assert(ambulance.panner.pan.ramp.value > 0);
}

// Read the actual PCM mono takes. A missing take or bad stride could
// otherwise leave an empty step or the next impact in the previous tail.
const file = path => readFileSync(new URL('../../Web/' + path, import.meta.url));
const ctx = {
  createBuffer(_, n, sampleRate) {
    const data = new Float32Array(n);
    return { length: n, sampleRate, duration: n / sampleRate, getChannelData: () => data };
  },
  decodeAudioData(bytes) {
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.readUInt16LE(22), 1);
    assert.equal(bytes.readUInt16LE(34), 16);
    const buffer = this.createBuffer(1, bytes.readUInt32LE(40) / 2, bytes.readUInt32LE(24));
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = bytes.readInt16LE(i * 2 + 44) / 32768;
    return buffer;
  }
};
// A header check alone passes even when only the first few kilobytes
// were saved. For a release, compare the working files with the commit
// and decode each through the game's own crop and take splitter.
if (process.argv.includes('--release')) {
  const { execFileSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const root = new URL('../../', import.meta.url);
  const names = [...Object.keys(TAKES), ...Object.keys(LOOPS), ...Object.keys(PACKS)];
  const player = new CitySamples({
    ...ctx,
    decodeAudioData(path) {
      const bytes = file(path);
      const asset = 'Web/' + path;
      const saved = execFileSync('git', ['show', 'HEAD:' + asset], { cwd: root, maxBuffer: 16 * 1024 * 1024 });
      assert(bytes.equals(saved), asset + ' differs from the version saved in HEAD');
      const pcm = execFileSync('ffmpeg', [
        '-nostdin', '-v', 'error', '-xerror', '-i', fileURLToPath(new URL(asset, root)),
        '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'
      ], { maxBuffer: 16 * 1024 * 1024 });
      const wave = this.createBuffer(1, pcm.length / 4, 48000);
      wave.getChannelData(0).set(new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4));
      return wave;
    }
  }, path => path);
  let count = 0;
  for (const name of names) {
    const recording = await player.load(name);
    const clips = LOOPS[name] ? [recording] : Object.values(recording).flat();
    for (const [i, clip] of clips.entries()) {
      const data = clip.getChannelData(0);
      assert(data.some(x => Math.abs(x) > .005), name + ' silent take ' + i);
      assert(data.every(x => Math.abs(x) < 1), name + ' invalid or clipped take ' + i);
      count++;
    }
  }
  console.log(names.length + ' sound files match HEAD and ' + count + ' takes decoded successfully.');
}

let reads = 0;
const bank = new CitySamples(ctx, path => { reads++; return file(path); });
async function check(name, count) {
  const before = reads;
  assert.equal(bank.get(name), undefined);
  assert.equal(bank.get(name), undefined);
  await new Promise(setImmediate);
  const groups = bank.get(name);
  assert.equal(reads - before, 1);
  assert.equal(Object.values(groups).flat().length, count);
  for (const [kind, choices] of Object.entries(groups)) {
    for (const clip of choices) {
      const samples = clip.getChannelData(0);
      assert.ok(samples.some(n => Math.abs(n) > .1), kind);
      assert.ok(samples.every(n => Math.abs(n) < .98), kind);
      assert.equal(samples[0], 0);
      assert.equal(samples.at(-1), 0);
    }
    let prev;
    for (const random of [0, .999, .5, .5, 0, 0]) {
      const hit = bank.take(name, kind, () => random);
      assert.ok(choices.includes(hit));
      assert.notEqual(hit, prev);
      prev = hit;
    }
  }
}
await check('steps', 29);
await check('paddle', 4);
await check('yard', 3);
await check('brake', 2);
await check('chains', 3);

// A browser resampling a whole bank can round its duration by a frame.
const resampled = ctx.createBuffer(1, 29 * 14112 - 1, 44100);
const phone = new CitySamples({ ...ctx, decodeAudioData: () => resampled }, file);
const takes = Object.values(await phone.load('steps')).flat();
assert.equal(takes.reduce((n, take) => n + take.length, 0), resampled.length);
assert.equal(takes.filter(take => take.length === 14112).length, 28);

// Check that each compressed file ships. Model a browser that contributes
// an odd number of padding samples and rounds an individual take by half
// a sample. Neither the leading nor trailing guard belongs to a take.
for (const name of [...Object.keys(LOOPS), ...Object.keys(PACKS)]) {
  const bytes = file('assets/sounds/' + name + '.mp3');
  assert(bytes.length > 1024 && (bytes.toString('ascii',0,3) === 'ID3' || bytes[0] === 0xff), name);
}
const rate = 44100, stride = PACKS.relay[0] * rate;
const padded = ctx.createBuffer(1, Math.round(2*stride) + 2001, rate);
const wave = padded.getChannelData(0);
wave.fill(1, 1000, 1000 + Math.round(stride));
wave.fill(.5, 1000 + Math.round(stride), wave.length - 1001);
const compressed = new CitySamples({ ...ctx, decodeAudioData: () => padded }, file);
const relay = await compressed.load('relay');
assert(relay.tick[0].getChannelData(0).every(n => n === 1));
assert(relay.tock[0].getChannelData(0).every(n => n === .5));
await assert.rejects(compressed.load('rail'), /Incomplete/);

// The shared recording must stay intact. Mark the laugh and both guards
// so we can tell if an edit reads the ends, or clicks across the wrap.
for (const rate of [24000, 44100, 48000]) {
  const n = Math.round(LOOPS.gallery * rate);
  const master = ctx.createBuffer(1, n + 201, rate);
  const data = master.getChannelData(0);
  data.fill(-1);
  data.fill(.25, 100 + rate / 5, 100 + 5.6 * rate);
  let count = 0;
  const rooms = new CitySamples({ ...ctx, decodeAudioData: () => master }, path => {
    count++;
    assert.equal(path, 'assets/sounds/gallery.mp3');
    return file(path);
  });
  assert.equal(rooms.get('study'), undefined);
  assert.equal(rooms.get('gallery'), undefined);
  await new Promise(setImmediate);
  const study = rooms.get('study'), arcade = rooms.get('gallery');
  assert.equal(rooms.get('study'), study);
  assert.equal(count, 1);
  assert.equal(arcade.length, n);
  assert.equal(arcade.getChannelData(0)[rate * 6], -1);
  const quiet = study.getChannelData(0);
  assert(quiet.every(x => x >= .25 && x < .36));
  assert.equal(quiet[0], quiet.at(-1));
  assert(quiet[Math.round(.32 * rate)] > .35);
}

// No repeated network requests or late effects after a failed read.
let failures = 0;
const unavailable = new CitySamples(ctx, async () => { failures++; throw Error('offline'); });
const warn = console.warn;
try {
  console.warn = () => {};
  assert.equal(unavailable.take('chains'), null);
  await new Promise(setImmediate);
  assert.equal(unavailable.get('chains'), null);
  assert.equal(unavailable.take('chains'), null);
  assert.equal(failures, 1);
} finally {
  console.warn = warn;
}

// The same vehicle may sit in a queue for hundreds of updates. A new
// release needs another run, and recycling a bus mustn't cause a hiss.
const bus = { kind: 'bus', id: {}, x: 0, y: 1, z: 0, speed: 0, load: 0, range: 160 };
const slot = { kind: 'bus', x: 0, y: 1, z: 0, voice: { update() {} }, emitter: { update: () => 12 } };
const pool = new Map([[bus.id, slot]]);
const brakes = [];
const mixer = { motorParams: {}, resources: { samples: bank }, emit: kind => brakes.push(kind) };
function run(...speeds) {
  for (const speed of speeds) {
    bus.speed = speed;
    CityAudioSystem.prototype.updatePool.call(mixer, pool, [bus], 1, 1, .1);
  }
}
run(0, .1, 1, .25, 5, 2.5, .4, 0, 0, 0, 1, 0);
assert.deepEqual(brakes, ['brake']);
run(8, 0, 5);
bus.x = 100;
run(0);
assert.deepEqual(brakes, ['brake', 'brake']);

// Exercise the seam crop after decoding at different device rates, with
// an extra odd sample of codec padding. Check the packaged files too.
for (const [name, seconds] of Object.entries({ river: 11, falls: 8, freeway: 13, mower: 8, patio: 12, bus: 4, hub: 3 })) {
  for (const rate of [44100, 48000]) {
    const n = rate * seconds, edge = Math.round(.12 * rate);
    const raw = ctx.createBuffer(1, n + edge * 2 + 1, rate);
    raw.getChannelData(0).fill(.25, edge, edge + n);
    const loops = new CitySamples({ ...ctx, decodeAudioData(bytes) {
      assert.ok(bytes.length > 10000);
      return raw;
    } }, file);
    const loop = await loops.load(name);
    assert.equal(loop.duration, seconds);
    assert.ok(loop.getChannelData(0).every(x => x === .25));
  }
}

await loadTerrain();
const foot = (x, z) => ({ x, y: groundHeight(x, z) + .18, z });
const field = foot(-632, 1430);
cityUniforms.uSnow.value = 0;
assert.equal(stepSurface(foot(0, 0), {}), 'pavement');
assert.equal(stepSurface(field, {}), 'grass');
assert.equal(stepSurface(field, {}, null, () => true), 'pavement');
const park = createParkSurface([[-693,1299, -690,1299, -690,1302, -693,1302]], parkDirt, parkPaving);
assert.equal(stepSurface(foot(-692, 1300), {}, park), 'chips');
assert.equal(stepSurface(foot(-596, 1312), {}, park), 'pavement'); // Allmendinger shelter
assert.equal(stepSurface(field, {}, park), 'grass');
for (const [x,z] of boules) assert.equal(stepSurface(foot(x, z), {}, park), 'dirt');
for (const [x,z] of teePads) assert.equal(park(x, z), 'pavement');
// The same containment test still respects a hole in a residential lawn.
const lawn = yardBounds([[0,0, 10,0, 10,10, 0,10], [2,2, 8,2, 8,8, 2,8]]);
assert.ok(inAnyYard([lawn], 1, 1));
assert.ok(!inAnyYard([lawn], 5, 5));
cityUniforms.uSnow.value = .4;
assert.equal(stepSurface(field, {}), 'snow');
assert.equal(stepSurface(field, {walkIns: {roomAt: () => true}}), 'pavement');
assert.equal(stepSurface({...field, y: field.y + 1}, {}), 'pavement');
cityUniforms.uSnow.value = 0;
for (let i = 0; i < 50 && surfaceAt(1646.6, -1232.5) !== SURFACE.boards; i++) await new Promise(setImmediate);
assert.equal(stepSurface(foot(1646.6, -1232.5), {}), 'boards');
assert.equal(stepSurface(foot(420.1, -3090.7), {}), 'dirt');
console.log('City sounds, sample cuts, variation, local surfaces and cover passed.');
