// node Assets/Tools/check-piano.mjs
// The stage, bench and moving key faces are exercised in check-hill.mjs.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { keys, octaves } = await import('../../Web/js/piano-keys.js');
const { pianoSound } = await import('../../Web/js/piano-sound.js');
const { PACKS } = await import('../../Web/js/audio-samples.js');
globalThis.__menorahWatch?.unref();

assert.equal(keys.filter((k) => !k.black).length, 52);
assert.equal(keys.filter((k) => k.black).length, 36);
assert.deepEqual(
  keys.map((k) => k.pitch),
  Array.from({ length: 88 }, (_, i) => 21 + i)
);
assert.equal(keys[0].note, 'A0');
assert.equal(keys[39].note, 'C4');
assert.equal(keys.at(-1).note, 'C8');
assert(keys.every((k, i) => k.id === i && (!i || k.z > keys[i - 1].z)));
assert.deepEqual(new Set(octaves.flatMap((o) => o.controls.map((c) => c.key))), new Set(keys));
for (const { controls } of octaves) {
  assert.equal(new Set(controls.map((c) => c.letter)).size, 13);
  assert.equal(
    controls
      .filter((c) => !c.key.black)
      .map((c) => c.letter)
      .join(''),
    'ASDFGHJK'
  );
}
assert.equal(
  octaves[4].controls
    .filter((c) => c.key.black)
    .map((c) => c.letter)
    .join(''),
  'WETYU'
);

// Stand-ins for the five recordings and the Web Audio graph. Check the
// pitch of every layer, especially the transitions between samples.
const clips = [54.53, 65.37, 220.1, 440.03, 1052.05].map((f) => ({ f }));
assert.equal(PACKS.piano[1].piano, clips.length);
const sources = [],
  nodes = [];
function node() {
  const n = {
    context: ctx,
    gain: {
      setTargetAtTime(v, t, tau) {
        assert.equal(v, 0);
        assert.equal(t, ctx.currentTime);
        assert(tau > 0);
      }
    },
    playbackRate: {},
    frequency: {},
    Q: {},
    pan: {},
    connect(target) {
      this.to = target;
      return target;
    },
    disconnect() {
      this.disconnected = true;
    },
    start(t) {
      assert.equal(t, ctx.currentTime);
      sources.push(this);
    },
    stop(t) {
      assert(t > ctx.currentTime);
      this.stopAt = t;
    }
  };
  nodes.push(n);
  return n;
}
const ctx = {
  state: 'running',
  currentTime: 10,
  sampleRate: 48000,
  createGain: node,
  createBiquadFilter: node,
  createStereoPanner: node,
  createBufferSource: node,
  createBuffer(_, n) {
    const a = new Float32Array(n);
    return { getChannelData: () => a };
  }
};
let requests = 0,
  bank = { piano: clips };
const audio = {
  context: ctx,
  enabled: false,
  ready: true,
  mix: {},
  reflections: {},
  resources: {
    samples: {
      get(name) {
        assert.equal(name, 'piano');
        requests++;
        return bank;
      }
    }
  }
};
const instrument = pianoSound(audio);
function ended() {
  for (const source of sources.splice(0)) source.onended();
  assert(nodes.splice(0).every((n) => n.disconnected));
}
instrument.warm();
instrument.strike(60);
assert(!requests && !sources.length);
audio.enabled = true;
instrument.warm();
assert.equal(requests, 1);
assert(!sources.length);
for (const k of keys) {
  instrument.strike(k.pitch);
  assert(sources.length === 1 || sources.length === 2);
  let power = 0;
  for (const src of sources) {
    assert(Math.abs(src.playbackRate.value * src.buffer.f - 440 * 2 ** ((k.pitch - 69) / 12)) < 0.001);
    power += src.to.gain.value ** 2;
  }
  assert(Math.abs(1 - power) < 1e-6);
  instrument.lift(k.pitch);
  assert(sources.every((s) => !!s.stopAt === k.pitch < 89));
  // Close immediately after lifting. Even the bass strings already
  // fading out need to stop promptly, without a step in the gain.
  instrument.stop(0.01);
  assert(sources.every((s) => s.stopAt <= ctx.currentTime + 0.08));
  ended();
}
instrument.sustain(true);
instrument.strike(60);
instrument.lift(60);
const first = sources.slice();
assert(first.length === 2 && first.every((s) => !s.stopAt));
instrument.strike(60);
assert(first.every((s) => s.stopAt));
instrument.sustain(false);
assert(!sources.at(-1).stopAt, 'Damper cut a held key');
instrument.lift(60);
assert(sources.every((s) => s.stopAt));
ended();
instrument.sustain(true);
for (let i = 0; i < 23; i++) {
  instrument.strike(50 + i);
  instrument.lift(50 + i);
}
assert(sources[0].stopAt && !sources.at(-1).stopAt);
instrument.sustain(false);
assert(sources.every((s) => s.stopAt));
ended();

// A late or unavailable file must never swallow a first strike or
// double it once decoded. The next key should use the loaded recording.
bank = undefined;
instrument.strike(60);
const wave = sources[0].buffer.getChannelData(0);
assert(wave.every(Number.isFinite) && wave.some((v) => Math.abs(v) > 0.5));
assert.equal(wave[0], 0);
assert(Math.abs(wave.at(-1)) < 0.0001);
bank = { piano: clips };
instrument.warm();
assert.equal(sources.length, 1);
instrument.strike(69);
assert.equal(sources.at(-1).buffer, clips[3]);
instrument.dispose();
assert(sources.every((s) => s.stopAt));
ended();
console.log('Hill grand piano. All 88 keys, tuning, pedals, release, fallback and cleanup passed.');
