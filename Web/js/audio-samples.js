import { asset } from './city-asset.js';

// One local mono file per activity. Each WAV has equally spaced takes.
// Split on the decoded sample grid so a 44.1 kHz device gets the same cuts.
const TAKES = {
  steps: { pavement: 6, grass: 5, snow: 5, dirt: 5, boards: 5, chips: 3 },
  paddle: { paddle: 4 },
  yard: { yard: 3 },
  brake: { brake: 2 },
  chains: { chains: 3 }
};

// The MP3s have a crossfaded loop and a copy of its seam at each end.
// Keep only this many seconds from the middle after browser decoding.
const LOOPS = { river: 11, falls: 8, freeway: 13, mower: 8, patio: 12, bus: 4, hub: 3 };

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
    const seconds = LOOPS[name];
    const buffer = await ctx.decodeAudioData(await this.read('assets/sounds/' + name + (seconds ? '.mp3' : '.wav')));
    const wave = buffer.getChannelData(0);
    if (seconds) {
      const n = Math.round(seconds * buffer.sampleRate);
      const start = Math.floor((wave.length - n) / 2);
      if (start < 0) throw Error('Incomplete loop');
      const loop = ctx.createBuffer(1, n, buffer.sampleRate);
      loop.getChannelData(0).set(wave.subarray(start, start + n));
      return loop;
    }
    const groups = TAKES[name];
    const count = Object.values(groups).reduce((a, b) => a + b, 0);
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
