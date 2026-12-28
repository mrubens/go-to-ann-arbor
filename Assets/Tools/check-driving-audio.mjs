// node Assets/Tools/check-driving-audio.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { ThirdPersonControllerManager: Controller } = await import('../../Web/js/controllers.js');
const { createEventResources } = await import('../../Web/js/audio-events.js');
const { CityAudioSystem } = await import('../../Web/js/audio-system.js');
globalThis.__menorahWatch?.unref();

// Force the most eager possible exhaust. A gentle lift, downshift or
// short tap between lights should still be silent, on every device.
const saved = Math.random;
try {
  Math.random = () => 0;
  for (const hz of [15,30,60,120]) {
    for (const kind of ['muscle','coupe','supercar','gt','roadster','sports','sportbike','superbike']) {
      let flashes = 0;
      const car = { speed:13, nosFlames:{userData:{pop(){flashes++;},update(){}}} };
      const cm = { carLook:{kind}, entities:{} };
      const run = (seconds,gas) => {
        for (let j=0; j<Math.round(seconds*hz); j++) Controller.prototype.overrun.call(cm,car,1/hz,gas);
      };
      const pull = seconds => { run(seconds,1); run(.3,0); };
      pull(3);
      assert.equal(flashes,0,kind+' at city speeds');
      car.speed = 30;
      pull(1);
      for (let i=0;i<8;i++) { run(.4,1); run(.12,0); }
      assert.equal(flashes,0,kind+' on short lifts');
      pull(2.4);
      assert.equal(flashes,1,kind+' after a sustained pull');
      pull(2.4);
      assert.equal(flashes,1,kind+' on a second lift too soon');
      run(5,0);
      car.nos = {closed:true};
      run(1/hz,1);
      car.nos.closed = false;
      run(.4,1);
      assert.equal(flashes,2,'closing nitrous at speed');
      assert.equal(car.pops,flashes,'sound and tailpipe must stay in sync');
    }
  }
} finally { Math.random = saved; }

// Check both browser sample rates and all six takes. Keep the low
// note, with quiet endpoints and no sharp single-sample spikes.
for (const sampleRate of [44100,48000]) {
  const ctx = { sampleRate, createBuffer(_,length,rate) {
    const samples = new Float32Array(length);
    return { length, sampleRate:rate, duration:length/rate, getChannelData:()=>samples };
  } };
  const { pops } = createEventResources(ctx,{});
  for (const buffer of [...pops.rowdy,...pops.crisp]) {
    const samples = buffer.getChannelData(0);
    let power = 0, step = 0;
    for (let i=1; i<samples.length; i++) {
      power += samples[i]**2;
      step = Math.max(step,Math.abs(samples[i]-samples[i-1]));
    }
    assert(samples[0]===0 && samples.at(-1)===0);
    assert(Math.sqrt(power/samples.length)>.07 && step<.1);
  }
}
// A passing car can startle a whole flock in one frame. It should
// leave room for street sounds and never steal a playing voice.
const ctx = { state:'running', currentTime:10 };
const mix = Object.assign(Object.create(CityAudioSystem.prototype), {
  enabled:true, ready:true, context:ctx, collisionSequence:0, events:[], releasing:[],
  emit(kind, at, opts) {
    this.events.push({ kind, start:ctx.currentTime, priority:opts.priority, clip:opts.clip });
  }
});
const bird = { x:3, y:.1, z:1 };
for (let i=0; i<12; i++) {
  mix.cue('chirp',bird);
  mix.cue('wingbeat',bird);
}
assert.deepEqual(mix.events.map(e=>e.kind),['chirp','wingbeat']);
assert(mix.events.every(e=>!e.priority));
ctx.currentTime += .2;
mix.cue('chirp',bird);
mix.cue('door',bird);
assert.equal(mix.events.length,4);
assert(mix.events.at(-1).priority);

// The preload may finish in the middle of an entry. Never play a
// delayed handle, and preserve the synthesized close when offline.
mix.events = [];
let loaded = false;
mix.resources = { samples: { take(name, action) {
  assert.equal(name, 'carDoor');
  return loaded ? action : null;
} } };
for (const state of ['loading','ready','muted']) {
  loaded = state !== 'loading';
  mix.enabled = state !== 'muted';
  mix.carDoor(bird, 'open');
  mix.carDoor(bird, 'shut');
}
assert.deepEqual(mix.events.map(e=>[e.kind,e.clip]), [['door',undefined],['local','open'],['local','shut']]);
mix.enabled = true;

// A signal changing phase or a crash taking the last slot needs
// the slot immediately. The old emitter must last through release.
const disposed = [];
const emitter = { dispose(){ disposed.push('disconnected'); } };
const voice = { endTime:11, dispose(hard) {
  disposed.push(hard ? 'cut' : 'fade');
  this.endTime = ctx.currentTime + .04;
} };
mix.events = [{ voice, emitter }];
mix.removeEvent(0);
assert.equal(mix.events.length,0);
mix.finishReleases(ctx.currentTime+.03);
assert.deepEqual(disposed,['fade']);
mix.finishReleases(ctx.currentTime+.1);
assert.deepEqual(disposed,['fade','disconnected']);
assert.equal(mix.releasing.length,0);
ctx.currentTime++;
mix.events.push({ voice, emitter });
mix.removeEvent(0);
assert.deepEqual(disposed.slice(-2),['cut','disconnected']);
console.log('Driving audio passed at 15, 30, 60 and 120 Hz, including flock bursts and voice handoff.');
