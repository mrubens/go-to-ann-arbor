import { asset } from './city-asset.js';

// One local mono file per activity. Each WAV has equally spaced takes.
// Split on the decoded sample grid so a 44.1 kHz device gets the same cuts.
export const TAKES = {
  steps: { pavement: 6, grass: 5, snow: 5, dirt: 5, boards: 5, chips: 3 },
  paddle: { paddle: 4 },
  yard: { yard: 3 },
  brake: { brake: 2 },
  chains: { chains: 3 }
};

// The MP3s have a crossfaded loop and a copy of its seam at each end.
// Keep only this many seconds from the middle after browser decoding.
export const LOOPS = {
  river: 11, falls: 8, freeway: 13, mower: 8, patio: 12, bus: 4, hub: 3,
  playground: 10.03,
  leafblower: 6.14, snowblower: 5.45,
  rainRoof: 9.64, slush: 4.92, blade: 4.16,
  pant: 6.17, gallery: 7.54, roomTone: 18.6, cooler: 5.6,
  stands: 5.4, picnic: 10.2, market: 12, rail: 5.38
};

// The compressed effects have the same guards around the entire file.
// Slot length in seconds, followed by the number of variations of each sound.
export const PACKS = {
  tennis: [.59, { tennis: 2 }],
  hoops: [.55, { hoops: 5 }],
  bat: [1.08, { bat: 3 }],
  crunch: [.52, { crunch: 7 }],
  garage: [6.42, { garage: 1 }],
  pickup: [9.2, { pickup: 1 }],
  saw: [6.24, { saw: 1 }],
  plowhit: [.72, { plowhit: 2 }],
  relay: [.235, { tick: 1, tock: 1 }],
  wipers: [.93, { sweep: 1, return: 1 }],
  shopbell: [1.52, { shopbell: 1 }],
  scoop: [.93, { scoop: 3 }],
  espresso: [3, { espresso: 1 }],
  carDoor: [.72, { open: 2, shut: 2 }],
  piano: [6.6, { piano: 5 }],
  shopdoor: [1.48, { shopdoor: 2 }],
  collar: [.44, { collar: 3 }],
  leash: [.39, { leash: 2 }],
  paws: [.28, { paws: 5 }],
  cheer: [10.8, { cheer: 1 }],
  cornhole: [.47, { cornhole: 4 }],
  stall: [1.28, { paper: 2, crate: 3 }],
  bogie: [.65, { bogie: 3 }]
};

// The arcade recording ends with a very distinct laugh. Only use the
// distant conversation in its middle for the study rooms. Blend the tail
// into the opening so the edit loops cleanly even on a resampled device.
function conversation(ctx, gallery) {
  const rate = gallery.sampleRate, start = Math.round(.26 * rate);
  const length = Math.round(4.67 * rate), fade = Math.round(.64 * rate);
  const loop = ctx.createBuffer(1, length, rate);
  const src = gallery.getChannelData(0), out = loop.getChannelData(0);
  out.set(src.subarray(start, start + length));
  for (let i = 0; i < fade; i++) {
    const f = i / fade;
    out[i] = Math.sqrt(f) * out[i] + Math.sqrt(1 - f) * src[start + length + i];
  }
  return loop;
}

export class CitySamples {
  constructor(context, read = asset) {
    this.context = context;
    this.read = read;
    this.files = new Map();
    this.last = new Map();
  }

  // undefined while in flight, null if unavailable. Never stall the frame,
  // retry every tick or play a missed event when the request finishes.
  get(name) {
    if (!this.files.has(name)) {
      if (name === 'study') {
        const gallery = this.get('gallery');
        if (!gallery) return gallery;
        const loop = conversation(this.context, gallery);
        this.files.set(name, loop);
        return loop;
      }
      this.files.set(name, undefined);
      this.load(name).then(buffer => this.files.set(name, buffer), error => {
        this.files.set(name, null);
        console.warn('[audio] Sample unavailable', name, error);
      });
    }
    return this.files.get(name);
  }

  async load(name) {
    const ctx = this.context;
    const groups = TAKES[name] || PACKS[name]?.[1];
    const count = groups && Object.values(groups).reduce((a, b) => a + b, 0);
    const seconds = LOOPS[name] || (PACKS[name] && PACKS[name][0] * count);
    const buffer = await ctx.decodeAudioData(await this.read('assets/sounds/' + name + (seconds ? '.mp3' : '.wav')));
    let wave = buffer.getChannelData(0);
    if (seconds) {
      const n = Math.round(seconds * buffer.sampleRate);
      const start = Math.floor((wave.length - n) / 2);
      if (start < 0) throw Error('Incomplete compressed sample');
      wave = wave.subarray(start, start + n);
      if (!groups) {
        const loop = ctx.createBuffer(1, n, buffer.sampleRate);
        loop.getChannelData(0).set(wave);
        return loop;
      }
    }
    if (wave.length < count) throw Error('Incomplete sample bank');
    const stride = wave.length / count;
    const takes = {};
    let index = 0;
    for (const [kind, n] of Object.entries(groups)) {
      takes[kind] = Array.from({ length: n }, () => {
        const start = Math.round(index * stride);
        const end = Math.round(++index * stride);
        const clip = ctx.createBuffer(1, end - start, buffer.sampleRate);
        clip.getChannelData(0).set(wave.subarray(start, end));
        return clip;
      });
    }
    return takes;
  }

  take(name, kind = name, random = Math.random) {
    const choices = this.get(name)?.[kind];
    if (!choices) return null;
    if (choices.length === 1) return choices[0];
    const last = this.last.get(kind);
    let i = Math.floor(random() * (choices.length - (last == null ? 0 : 1)));
    if (last != null && i >= last) i++;
    this.last.set(kind, i);
    return choices[i];
  }
}
