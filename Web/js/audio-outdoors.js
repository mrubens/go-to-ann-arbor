// Lamp: the sound of outdoors, kept apart from the city's own voices (audio-system.js) and fed into its mix: rain
// hissing on the street, pattering on the car's roof and dripping under trees, a hiss on the water; thunder after the
// lightning, late by the strike's distance at 343 m/s; the Huron murmuring along its banks and rushing over the Argo
// Cascades' weirs and the Argo and Barton dams' spillways, louder with the USGS flow; the wind in the leaves with
// KARB's wind; and the insects of the season: spring peepers, the dog-day cicadas of hot summer afternoons, crickets and
// katydids on late-summer nights. outdoors.js says what's around the listener.
//
// It plays only while the city's sound does (on, unlocked, the page shown), through the city's mix, so muting, a
// hidden page and a teleport's fade all reach it. Few voices: one looping bed of each kind, made when first needed;
// at most two thunderclaps at once (one on a phone or a slower computer, which also keep one
// insect chorus at a time and plain stereo panning)

import { TIER } from './device-tier.js';
import { setControlRate } from './audio-synthesis.js';
import { log } from '../lamp-game.js';

const SMALL = TIER.name === 'phone' || TIER.name === 'slow';
const PANNING = SMALL ? 'equalpower' : 'HRTF';
const RATE = 22050; // the beds' own buffers: nothing in them is above 10 kHz
const TAU = Math.PI * 2;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : 0));

function random(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// A looping buffer, its level evened out (rms) and its ends joined
function loopBuffer(ctx, seconds, fill, rms = 0.2) {
  const buffer = ctx.createBuffer(1, Math.round(seconds * RATE), RATE);
  const d = buffer.getChannelData(0);
  fill(d, RATE);
  let mean = 0;
  for (let i = 0; i < d.length; i++) mean += d[i];
  mean /= d.length;
  let e = 0;
  for (let i = 0; i < d.length; i++) { d[i] -= mean; e += d[i] * d[i]; }
  const k = e > 0 ? rms / Math.sqrt(e / d.length) : 0;
  for (let i = 0; i < d.length; i++) d[i] = Math.max(-0.98, Math.min(0.98, d[i] * k));
  return buffer;
}

// Each call of `one(d, start, n)` lays one sound into d at a sample, wrapping round the loop's end
function lay(d, start, n, at) {
  for (let j = 0; j < n; j++) d[(start + j) % d.length] += at(j);
}

const SYNTH = {
  // Dry wood. A low uneven rush with groups of tiny crackles and
  // occasional deeper snaps, damped quickly after their first attack.
  fire(ctx) {
    return loopBuffer(ctx, 8, (d,r) => {
      const rnd = random(71);
      let lo = 0, swell = 0;
      for (let i=0; i<d.length; i++) {
        lo += (rnd()*2-1-lo)*.042;
        swell += (lo-swell)*.002;
        d[i] = lo * (.36+Math.min(.24,Math.abs(swell)*12));
      }
      for (let i=0;i<148;i++) {
        const start = Math.floor(d.length*rnd()), size = rnd()**3;
        for (let k=0;k<1+size*4;k++) {
          const n = Math.round(r*(.004+size*.027)*(.68+.57*rnd()));
          const level = (.052+.78*size)/(k+1);
          let body = 0;
          lay(d,start+Math.floor(k*rnd()*r*.066),n,j=>{
            body += (rnd()*2-1-body)*(.7-.32*size);
            return body*level*(1-j/n)**5;
          });
        }
      }
    },.115);
  },

  // A whole carriageway at a distance. Shaped tire noise rising and falling
  // with each vehicle, with an occasional lower, pitch-bending truck motor.
  freeway(ctx) {
    return loopBuffer(ctx, 13, (d, r) => {
      const rnd = random(96);
      for (let i = 0; i < 27; ++i) {
        const heavy = i % 6 === 1, n = Math.floor((2 + rnd() * 3 + (heavy ? 2 : 0)) * r);
        const amp = 0.4 + rnd() * 0.6, freq = TAU * (64 + rnd() * 57) / r;
        let tire = 0, body = 0, bass = 0, phase = 0;
        lay(d, Math.floor(rnd() * d.length), n, j => {
          const u = j / n, a = 4 * u * (1 - u);
          tire += (rnd() * 2 - 1 - tire) * 0.39;
          body += (tire - body) * 0.088;
          bass += (body - bass) * 0.047;
          let voice = 0.42 * tire + body + bass;
          if (heavy) {
            phase += freq * (1.08 - 0.16 * u + 0.016 * body);
            voice += 0.11 * Math.sin(phase) + 0.045 * Math.sin(phase * 2.01) + bass;
          }
          return voice * a * a * amp;
        });
      }
    });
  },

  // rain falling all round: a soft wash (noise, its highs eased off) under a dense crackle of tiny drop impacts, each a
  // millisecond or two of noise, most of them faint, a few big; a slow swell and ebb as the shower thickens and thins
  // (Lamp: noise only, no tones: drops rung as little sine pings sounded like a dripping tap, or beeps)
  rain(ctx) {
    return loopBuffer(ctx, 8, (d, r) => {
      const rnd = random(71);
      let lp = 0;
      for (let i = 0; i < d.length; i++) {
        const w = rnd() * 2 - 1;
        lp += (w - lp) * 0.18;
        d[i] = lp * 0.9 + w * 0.12;
      }
      const count = 8 * 1100;
      for (let i = 0; i < count; i++) {
        const start = Math.floor(rnd() * d.length), decay = 1800 + rnd() * 3500, n = Math.floor(r * 0.004);
        const a = rnd() ** 3 * (rnd() < 0.03 ? 3 : 1) * 1.6;
        let f = 0;
        const k = 0.35 + rnd() * 0.5; // (some drops dull, some bright)
        lay(d, start, n, (j) => { f += ((rnd() * 2 - 1) - f) * k; return a * f * Math.exp(-j / r * decay); });
      }
      for (let i = 0; i < d.length; i++) {
        const t = i / d.length;
        d[i] *= 0.82 + 0.12 * Math.sin(TAU * t) + 0.06 * Math.sin(TAU * 3 * t + 1.3);
      }
    }, 0.2);
  },
  // rain on a car's roof, heard inside: a close, dull drumming, hundreds of soft thumps a second on the sheet metal,
  // each a few hundredths of a second of muffled noise, with a low rumble under it
  roof(ctx) {
    return loopBuffer(ctx, 6, (d, r) => {
      const rnd = random(23);
      let br = 0;
      for (let i = 0; i < d.length; i++) { br = br * 0.995 + (rnd() * 2 - 1) * 0.06; d[i] = br * 0.5; }
      const count = 6 * 520;
      for (let i = 0; i < count; i++) {
        const start = Math.floor(rnd() * d.length), decay = 140 + rnd() * 260, n = Math.floor(r * 0.03);
        const a = (0.25 + rnd() ** 2 * 0.75) * (rnd() < 0.05 ? 2.2 : 1);
        const k = 0.06 + rnd() * 0.1;
        let f = 0;
        lay(d, start, n, (j) => { f += ((rnd() * 2 - 1) - f) * k; return a * f * Math.exp(-j / r * decay) * Math.min(1, j / 12); });
      }
    }, 0.18);
  },
  // drops off the leaves under the trees: scattered soft ticks, now and then a fat one
  patter(ctx) {
    return loopBuffer(ctx, 5, (d, r) => {
      const rnd = random(31);
      const count = 5 * 70;
      for (let i = 0; i < count; i++) {
        const start = Math.floor(rnd() * d.length), decay = 400 + rnd() * 900, n = Math.floor(r * 0.012);
        const a = rnd() ** 2 * (rnd() < 0.1 ? 2.4 : 1);
        const k = 0.2 + rnd() * 0.4;
        let f = 0;
        lay(d, start, n, (j) => { f += ((rnd() * 2 - 1) - f) * k; return a * f * Math.exp(-j / r * decay); });
      }
    }, 0.16);
  },
  // dog-day cicadas: a few insects each buzzing a whine around 5 kHz, pulsed fast, swelling up and dying away
  cicada(ctx) {
    return loopBuffer(ctx, 12, (d, r) => {
      const rnd = random(5);
      for (let k = 0; k < 6; k++) {
        const f = 4300 + rnd() * 1600, pulse = 90 + rnd() * 60, start = Math.floor(rnd() * d.length);
        const len = Math.floor((5 + rnd() * 5) * r), rise = 1.6 + rnd(), fall = 1.4 + rnd();
        let phase = 0, jitter = 0;
        lay(d, start, len, (j) => {
          const t = j / r, end = len / r;
          const env = Math.min(1, t / rise) ** 2 * Math.min(1, (end - t) / fall) * (0.8 + 0.2 * Math.sin(TAU * 0.7 * t));
          jitter += ((rnd() * 2 - 1) - jitter) * 0.05;
          phase += TAU * (f + jitter * 300) / r;
          const am = Math.abs(Math.sin(Math.PI * pulse * t)) ** 3;
          return Math.sin(phase) * am * env * (0.6 + rnd() * 0.4);
        });
      }
    }, 0.16);
  },
  // field crickets: chirps of three or four quick pulses near 4.5 kHz, each insect at its own pitch and pace
  cricket(ctx) {
    return loopBuffer(ctx, 6, (d, r) => {
      const rnd = random(9);
      for (let k = 0; k < 9; k++) {
        const f = 3900 + rnd() * 1100, per = 6 / (9 + Math.floor(rnd() * 8)), offset = rnd() * per, pulses = 3 + (rnd() < 0.4 ? 1 : 0);
        const a = 0.35 + rnd() * 0.65;
        for (let t0 = offset; t0 < 6; t0 += per) {
          for (let p = 0; p < pulses; p++) {
            const start = Math.floor((t0 + p * 0.032) * r), n = Math.floor(0.02 * r);
            lay(d, start, n, (j) => { const t = j / r; return a * Math.sin(TAU * f * t) * Math.sin(Math.PI * t / 0.02); });
          }
        }
      }
    }, 0.14);
  },
  // true katydids: the rasping ka-ty-did, two or three bursts of fast clicks a little apart, from the treetops
  katydid(ctx) {
    return loopBuffer(ctx, 6, (d, r) => {
      const rnd = random(13);
      for (let k = 0; k < 6; k++) {
        const per = 6 / (5 + Math.floor(rnd() * 3)), offset = rnd() * per, centre = 3200 + rnd() * 1800, a = 0.4 + rnd() * 0.6;
        for (let t0 = offset; t0 < 6; t0 += per) {
          const bursts = rnd() < 0.5 ? 3 : 2;
          for (let b = 0; b < bursts; b++) {
            const s = t0 + b * 0.14;
            for (let c = 0; c < 9; c++) {
              const start = Math.floor((s + c * 0.0065) * r), n = Math.floor(0.004 * r);
              lay(d, start, n, (j) => { const t = j / r; return a * Math.exp(-t * 900) * Math.sin(TAU * (centre + rnd() * 800) * t); });
            }
          }
        }
      }
    }, 0.14);
  },
  // spring peepers: a chorus of little frogs, each a short whistle rising from about 2.8 to 3.2 kHz once a second
  peeper(ctx) {
    return loopBuffer(ctx, 6, (d, r) => {
      const rnd = random(17);
      for (let k = 0; k < 14; k++) {
        const per = 6 / (5 + Math.floor(rnd() * 3)), offset = rnd() * per, f0 = 2650 + rnd() * 300, a = 0.25 + rnd() ** 2 * 0.75;
        for (let t0 = offset; t0 < 6; t0 += per) {
          const n = Math.floor(0.13 * r), start = Math.floor(t0 * r);
          let phase = 0;
          lay(d, start, n, (j) => {
            const t = j / r, u = t / 0.13;
            phase += TAU * (f0 + 420 * u) / r;
            return a * Math.sin(phase) * Math.sin(Math.PI * u) ** 1.5;
          });
        }
      }
    }, 0.15);
  },
  // thunder: near, a ripping crack then the long rumble; far, only the rumble, rolling in swells as the sound comes in
  // from the whole length of the bolt
  thunderNear: (ctx) => thunder(ctx, 3, true),
  thunderFar: (ctx) => thunder(ctx, 11, false),
  thunderFar2: (ctx) => thunder(ctx, 23, false)
};

function thunder(ctx, seed, near) {
  const seconds = near ? 8 : 9;
  const buffer = ctx.createBuffer(1, Math.round(seconds * RATE), RATE);
  const d = buffer.getChannelData(0), r = RATE, rnd = random(seed);
  // swells: when each part of the bolt is heard, louder the nearer it is
  const swells = [];
  for (let i = 0; i < 9; i++) swells.push({ t: (near ? 0.25 : 0.2) + rnd() ** 1.4 * (seconds - 2.5), a: 0.3 + rnd() * 0.7, w: 0.25 + rnd() * 0.8 });
  let lo = 0, lo2 = 0, hi = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / r, n = rnd() * 2 - 1;
    let env = 0;
    for (const s of swells) { const x = (t - s.t) / s.w; env += s.a * (x < 0 ? Math.exp(-x * x * 6) : Math.exp(-x * 1.3)); }
    env *= Math.min(1, t / 0.08) * Math.min(1, (seconds - t) / 1.5);
    // the rumble: noise filtered down to below 200 Hz, with a little more body
    const c = 0.018 + 0.012 * Math.sin(t * 1.7 + seed);
    lo += (n - lo) * c; lo2 += (lo - lo2) * c;
    let v = lo2 * 9 * env;
    if (near) {
      // the crack: a sharp, bright tear in the first fraction of a second, crackling as it fades
      hi += (n - hi) * 0.5;
      const crack = Math.exp(-Math.max(0, t - 0.02) * 9) * Math.min(1, t / 0.004);
      const crackle = rnd() < 0.004 * Math.exp(-t * 3) ? (rnd() * 2 - 1) * 3 : 0;
      v += (hi * 1.4 + crackle) * crack + lo * 3 * Math.exp(-t * 2.5);
    }
    d[i] = v;
  }
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (let i = 0; i < d.length; i++) d[i] *= 0.9 / (peak || 1);
  return buffer;
}

// Give nearby clusters a single voice. The crowd already keeps the
// posed people it actually drew within 28 m. Weight their heads by
// distance, so passing a walker won't flip the stereo image left/right.
export function crowdVoices(groups, ear) {
  let x = 0, y = 0, z = 0, sum = 0, best = 0;
  for (const group of groups) {
    const people = group?.contacts;
    if (!people) continue;
    for (const rig of people) {
      // Only a perched pose stores its head. The walking rig can
      // still have a cached seat position after it gets to its feet.
      const p = rig.perched ? rig.headPosition : rig;
      if (!p || rig.ragdolling) continue;
      const height = rig.perched ? p.y : rig.pelvisY + .63 * rig.s;
      const r2 = (p.x - ear.x) ** 2 + (height - ear.y) ** 2 + (p.z - ear.z) ** 2;
      if (!(r2 < 22 * 22)) continue;
      const w = (1 - r2 / (22 * 22)) ** 3;
      x += w * p.x;
      y += w * height;
      z += w * p.z;
      best = Math.max(best, w);
      sum += w;
    }
  }
  // One person walking by isn't a crowd. Give groups on the far
  // sidewalk a quieter presence than people passing the listener.
  if (sum <= best) return null;
  return { x: x / sum, y: y / sum, z: z / sum, level: .147 * Math.sqrt(clamp((sum - best) / 13)) * Math.sqrt(best) };
}

class OutdoorsAudio {
  constructor(audioSystem, callSite, gatherings = []) {
    this.gatherings = gatherings;
    this.callSite = callSite;
    this.audio = audioSystem;
    this.buffers = {};
    this.wanted = new Set();
    this.making = false;
    this.voices = {};
    this.thunders = [];
    this.accumulator = 0;
    this.context = null;
    this.said = '';
    this.untilSong = 1.8;
    this.untilDog = 9 + Math.random() * 10;
    this.reply = null;
  }

  get playing() {
    const a = this.audio;
    return !!(a.ready && a.enabled && a.context && a.context.state === 'running' && !document.hidden && a.mix);
  }

  // The buffers are made one at a time between frames, as they're first wanted
  want(name) {
    if (this.buffers[name] || !this.context) return null;
    this.wanted.add(name);
    if (!this.making) {
      this.making = true;
      const next = () => {
        const [n] = this.wanted;
        if (!n || !this.context) { this.making = false; return; }
        this.wanted.delete(n);
        try { this.buffers[n] = SYNTH[n](this.context); } catch (error) { console.warn('[outdoors] sound', n, error); }
        setTimeout(next, 30);
      };
      setTimeout(next, 0);
    }
    return null;
  }

  buffer(name) { return this.buffers[name] || this.want(name); }

  // A looping bed: a buffer (or the city's noise) through the given filters into a gain, then a panner if it has a place
  bed(name, source, filters, { place = false, ref = 10, rate = 1, stereo = false } = {}) {
    let v = this.voices[name];
    if (v) return v;
    const ctx = this.context, now = ctx.currentTime;
    const buf = typeof source !== 'string' ? source : source === 'noise' ? this.audio.resources.noise : this.buffer(source);
    if (!buf) return null;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const nodes = [gain], sources = [];
    let out = gain;
    if (place) {
      const panner = ctx.createPanner();
      setControlRate(panner.positionX, panner.positionY, panner.positionZ);
      panner.panningModel = PANNING; panner.distanceModel = 'inverse';
      panner.refDistance = ref; panner.rolloffFactor = 1; panner.maxDistance = 2000;
      gain.connect(panner);
      nodes.push(panner);
      out = panner;
      v = { panner };
    } else v = {};
    out.connect(this.audio.mix);
    // two of it, a little apart in time and either side, for a wide bed (one on a small device)
    const n = stereo && !SMALL ? 2 : 1;
    v.filters = [];
    for (let i = 0; i < n; i++) {
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      src.playbackRate.value = rate * (i ? 0.97 : 1);
      let chain = src;
      const fs = filters.map(([type, f, q]) => {
        const b = ctx.createBiquadFilter();
        setControlRate(b.frequency, b.detune, b.Q, b.gain);
        b.type = type; b.frequency.value = f; b.Q.value = q ?? 0.7;
        chain.connect(b); chain = b; nodes.push(b);
        return b;
      });
      v.filters.push(fs);
      if (n > 1) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = i ? 0.65 : -0.65;
        chain.connect(pan); chain = pan; nodes.push(pan);
      }
      chain.connect(gain);
      src.start(now, (i * 0.41 + name.length * 0.13) * buf.duration % buf.duration);
      sources.push(src); nodes.push(src);
    }
    Object.assign(v, { gain, sources, nodes, level: 0 });
    this.voices[name] = v;
    return v;
  }

  level(v, value, now, time = 0.6) {
    // Even very faint loops need to reach silence when their source goes away.
    if (!v || value === v.level || (value > 0 && Math.abs(value - v.level) < 0.0004)) return;
    v.level = value;
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setTargetAtTime(value, now, time);
  }

  // A bed asked for (level > 0) is made; one not playing stays silent
  setBed(name, value, now, make, fade) {
    let v = this.voices[name];
    if (!v && value > 0.0005) v = make();
    this.level(v, value, now, fade);
    return v;
  }

  stopBed(name, v) {
    for (const src of v.sources) src.stop();
    for (const node of v.nodes) node.disconnect();
    delete this.voices[name];
  }

  // Called under the mixer's fade on a camera cut, suspension or mute.
  // A suspended audio clock cannot finish fading an old location.
  leave() {
    this.reply = null;
    for (const [name, v] of Object.entries(this.voices)) {
      if (v.local) this.stopBed(name, v);
      else {
        // The mixer is silent now. Keep the shared buffers and loops, but
        // don't let the last street sound again on a teleport into a room.
        const t = this.context.currentTime;
        v.gain.gain.cancelScheduledValues(t);
        v.gain.gain.setValueAtTime(0, t);
        v.level = 0;
      }
    }
  }

  // One voice at the nearest audible site. Keep the decoded buffer, but
  // retire its loop and spatializer after the sound has faded out.
  localBed(name, value, now, site, ref, filters, fallback, fade, synth) {
    const v = this.setBed(name, value, now, () => {
      const bank = this.audio.resources?.samples;
      const sample = synth ?? (bank ? bank.get(name) : null);
      if (sample === undefined) return null;
      if (!sample) return fallback?.();
      return this.bed(name, sample, filters, { place: !!site, ref });
    }, fade);
    if (!v) return;
    v.local = true;
    if (value < .0005 || (!site && v.panner)) {
      v.quietSince ??= now;
      if (now - v.quietSince > 3) this.stopBed(name, v);
      return;
    }
    // A diffuse room tone follows the same fade and retirement as a
    // local emitter, without a point source in the middle of the room.
    if (!v.panner) {
      v.quietSince = null;
      return v;
    }
    const p = v.panner;
    const snap = !v.placed || v.quietSince != null || Math.hypot(site.x - p.positionX.value, site.z - p.positionZ.value) > 60;
    const lag = snap ? 0 : .3;
    p.positionX.setTargetAtTime(site.x, now, lag);
    p.positionY.setTargetAtTime(site.y, now, lag);
    p.positionZ.setTargetAtTime(site.z, now, lag);
    p.refDistance = ref;
    v.placed = true;
    v.quietSince = null;
    return v;
  }

  // Thunder `distance` m away toward (dx, dz) from the listener, `power` 0 to 1; heard after distance / 343 s
  thunder(distance, dx, dz, power = 1) {
    if (!this.playing || !this.context) return 'sound off';
    const ctx = this.context, now = ctx.currentTime;
    const near = distance < 1600;
    const name = near ? 'thunderNear' : Math.random() < 0.5 ? 'thunderFar' : 'thunderFar2';
    const buf = this.buffer(name) || this.buffer('thunderFar') || this.buffer('thunderNear');
    if (!buf) return 'its sound not made yet';
    for (let i = this.thunders.length - 1; i >= 0; i--) if (now > this.thunders[i].end) this.thunders.splice(i, 1);
    if (this.thunders.length >= (SMALL ? 1 : 2)) return 'still rumbling from the last';
    const when = now + distance / 343;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = (near ? 1 : 0.8) * (0.9 + Math.random() * 0.2);
    // the air takes the highs out of a far clap, and the ground and the town's walls muffle it
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass'; low.Q.value = 0.5;
    low.frequency.value = 160 + 7000 * Math.exp(-distance / 1300);
    const gain = ctx.createGain();
    gain.gain.value = clamp(power) * 1.1 / (1 + distance / 1400);
    const panner = ctx.createPanner();
    panner.panningModel = PANNING; panner.distanceModel = 'inverse'; panner.refDistance = 1e5;
    const l = this.audio.listener, m = Math.hypot(dx, dz) || 1;
    panner.positionX.value = l.x + dx / m * 60; panner.positionY.value = l.y + 25; panner.positionZ.value = l.z + dz / m * 60;
    src.connect(low).connect(gain).connect(panner).connect(this.audio.mix);
    src.start(when);
    const end = when + buf.duration / src.playbackRate.value;
    src.onended = () => { for (const node of [src, low, gain, panner]) node.disconnect(); };
    this.thunders.push({ end });
    return '';
  }

  // Calls are world-space events on the normal obstruction and voice budget.
  // Keep a short double bark together, but forget it on leaving the yard.
  calls(dt, s) {
    const a = this.audio, callSite = this.callSite;
    if (!callSite || !a.haveListener || s.altitude > 20 || s.indoors || s.inCar) {
      this.reply = null;
      return;
    }
    const r = Math.random;
    if (this.reply && Math.hypot(a.listener.x - this.reply.x, a.listener.z - this.reply.z) > 55) {
      this.reply = null;
      this.untilDog = 9 + r() * 10;
    }
    if (s.song > 0 && (this.untilSong -= dt * s.song) <= 0) {
      const tree = callSite(false);
      if (tree) a.emit('song', tree, { intensity: 0.6 + 0.35 * r(), seed: r() * 1e6 });
      this.untilSong = tree ? 3 + 5 * r() : 1.75;
    }
    if (!(s.dogs > 0)) { this.reply = null; return; }
    if (this.untilDog < 3) a.resources?.samples?.get('yard');
    if ((this.untilDog -= dt * (this.reply ? 1 : s.dogs)) <= 0) {
      const dog = this.reply || callSite(true);
      const again = !this.reply;
      this.reply = null;
      if (dog) {
        const breed = dog.id % 32;
        const yard = !!a.resources?.samples?.get('yard');
        const heard = a.emit('bark', dog, { breed, yard, size: 0.56 + breed / 75,
          seed: r() * 1e6, intensity: 0.58 + r() * 0.28 });
        if (!yard && heard && again && r() < 0.56) this.reply = dog;
      }
      this.untilDog = this.reply ? 0.35 + 0.3 * r() : dog ? 30 + 40 * r() : 3;
    }
  }

  // Ten times a second, with the surroundings, hour and weather from outdoors.js.
  update(dt, s) {
    if (!this.playing || this.audio.jumping) { this.reply = null; return; }
    this.accumulator += dt;
    if (this.accumulator < 0.1) return;
    this.calls(this.accumulator, s);
    this.accumulator = 0;
    const a = this.audio;
    if (this.context !== a.context) { this.context = a.context; this.voices = {}; this.buffers = {}; this.thunders = []; }
    const ctx = this.context, now = ctx.currentTime;
    // a storm about: its thunder made ahead, so the first clap isn't missed
    if (s.thunder) for (const n of ['thunderNear', 'thunderFar', 'thunderFar2']) this.buffer(n);
    const open = 1 - clamp(a.acoustics?.enclosure) * 0.4;
    const inCar = s.inCar ? 1 : 0, indoors = s.indoors && !inCar ? 1 : 0;
    const high = 1 - clamp((s.altitude - 25) / 120);

    // rain: the hiss of it on everything, muffled inside the car, where the roof's patter is loud instead; under the
    // trees the leaves' drip; a brighter hiss over open water
    const rain = clamp(s.rain);
    // (indoors, in a shop walked into, a faint dull hush of it through the walls and windows)
    const hiss = this.setBed('rainHiss', rain * (0.11 + 0.08 * s.storm) * (1 - inCar * 0.6) * (1 - indoors * 0.75) * high, now,
      () => this.bed('rainHiss', 'rain', [['highpass', 260, 0.5], ['lowpass', 7000, 0.5]], { stereo: true }));
    if (hiss) for (const fs of hiss.filters) fs[1].frequency.setTargetAtTime(inCar ? 1100 : indoors ? 800 : 7000, now, 0.2);
    // Listen through the roof only from the cabin, away from shelter.
    const roof = a.town?.inCabin && !a.acoustics?.space ? rain * high * (.305 + .07 * s.storm) : 0;
    const taps = this.setBed('rainRoof', roof, now, () => {
      const sample = a.resources.samples.get('rainRoof');
      if (sample === undefined) return;
      return this.bed('rainRoof', sample || 'roof', [['lowpass', 3900, .59]], { stereo:true });
    }, .18);
    if (taps) {
      taps.local = true;
      if (roof) taps.quietSince = null;
      else if (now - (taps.quietSince ??= now) > 3) this.stopBed('rainRoof', taps);
    }
    this.setBed('rainPatter', rain * (1 - inCar) * (1 - indoors) * 0.1 * clamp(s.canopy) * high, now,
      () => this.bed('rainPatter', 'patter', [['bandpass', 2000, 0.4]], { stereo: true }));
    const onWater = s.water ? clamp(1 - s.water.distance / 40) : 0;
    this.setBed('rainWater', rain * onWater * 0.05 * (1 - inCar * 0.7) * (1 - indoors), now,
      () => this.bed('rainWater', 'noise', [['highpass', 2600, 0.6], ['lowpass', 9000, 0.4]], { stereo: true, rate: 0.8 }));

    const fire = s.fire;
    const burn = fire ? clamp(1-fire.distance/17)**2 * open * (1-inCar*.8) * (1-indoors*.91) : 0;
    const crackle = this.setBed('fire',burn*.19,now,() =>
      this.bed('fire','fire',[['highpass',120,.65],['lowpass',6800,.5]],{place:true,ref:3}));
    if (crackle && burn>0) {
      crackle.panner.positionX.value = fire.x;
      crackle.panner.positionY.value = fire.g+fire.y;
      crackle.panner.positionZ.value = fire.z;
    }

    // the river along its banks: a murmur from the nearest open water, more of it the faster it runs
    const w = s.water;
    const outside = open * high * (1 - inCar * .7) * (indoors ? .13 : a.acoustics?.room?.street ?? 1);
    const river = w ? clamp(1 - w.distance / 160) ** 1.5 * (.048 + .046 * clamp(w.speed / 2)) : 0;
    this.localBed('river', river * outside, now, w, 12, [],
      () => this.bed('river', 'noise', [['bandpass', 520, 0.6], ['lowpass', 1700, 0.5]], { place: true, ref: 12, rate: 0.7 }));
    // the cascades' weirs and the dams' spillways: a rushing burble where the water drops, with the flow
    const f = s.falls;
    this.localBed('falls', f ? f.loud * .19 * outside : 0, now, f, f?.ref, [], () => {
      const v = this.bed('falls', 'noise', [['lowpass', 2400, 0.4], ['peaking', 380, 0.8]], { place: true, ref: f.ref, rate: 0.85, stereo: true });
      for (const fs of v.filters) fs[1].gain.value = 5;
      return v;
    });

    // The road is a long line of traffic. Distance dulls the tires faster
    // than the rumble. Use our own falloff instead of a point source's.
    const road = s.freeway, distance = road?.distance ?? 1500;
    const traffic = (s.traffic || 0) * 0.115 * clamp((1500 - distance) / 480) / Math.sqrt(1 + distance / 90);
    const roadFilters = [['highpass', 44, .55], ['lowpass', 1000, .55]];
    const freeway = this.localBed('freeway', traffic * outside, now, road, 2000, roadFilters,
      () => this.bed('freeway', 'freeway', roadFilters, { place: true, ref: 2000 }));
    if (freeway && road) {
      const hz = (550 + 3800 / (1 + distance / 115)) * (1 - indoors * 0.48) * (1 - inCar * 0.28);
      freeway.filters[0][1].frequency.setTargetAtTime(hz, now, 0.7);
    }

    const mower = s.mower;
    const mowing = mower ? clamp(1 - mower.distance / 82) * s.mowing : 0;
    this.localBed('mower', mowing * outside * .079, now, mower, 9, [['lowpass', 2300, .6]]);

    const patio = s.patio;
    const tables = patio ? .115 * clamp(1 - patio.distance / 24) * clamp(patio.n / 3) * (1 - rain) : 0;
    // Reuse the patio recording and its voice slot for fans on their
    // way to a game or the walkers on First and Main at SantaCon.
    const crowd = crowdVoices(this.gatherings, a.listener);
    const group = crowd?.level > tables;
    this.localBed('patio', (group ? crowd.level : tables) * outside, now, group ? crowd : patio, group ? 8 : 5, []);

    // the wind in the leaves, once it's blowing more than a breeze: a rustle swelling with the gusts
    const wind = clamp((s.wind - 3.5) / 9);
    const lv = this.setBed('leaves', wind * (0.25 + 0.75 * clamp(s.canopy)) * 0.045 * (1 - inCar * 0.7) * (1 - indoors * .86) * (s.leafy ?? 1), now,
      () => this.bed('leaves', 'noise', [['highpass', 700, 0.5], ['lowpass', 3800, 0.5]], { stereo: true, rate: 0.6 }));
    if (lv && !lv.gust) {
      // the city's slow gust signal moving the rustle's level (audio-events.js gustBuffer)
      const g = ctx.createBufferSource(); g.buffer = a.resources.gusts; g.loop = true; g.playbackRate.value = 2.2;
      const depth = ctx.createGain(); depth.gain.value = 0.8;
      const mod = ctx.createGain(); mod.gain.value = 0.2;
      lv.gain.disconnect(); lv.gain.connect(mod).connect(a.mix);
      g.connect(depth).connect(mod.gain);
      g.start(now);
      lv.gust = g; lv.nodes.push(g, depth, mod);
    }

    // the insects of the season and hour, quiet in a car, high up or among the walls of downtown
    const ins = s.insects || {};
    let kinds = ['peeper', 'cicada', 'cricket', 'katydid'];
    if (SMALL) {
      const loudest = kinds.reduce((b, k) => ((ins[k] || 0) > (ins[b] || 0) ? k : b), 'peeper');
      kinds = kinds.map((k) => (k === loudest ? k : null));
    }
    // Insect calls sit above the rooms' street cutoff. Fade the whole
    // chorus away just inside the door, including the last quiet chirp.
    const quiet = indoors ? 0 : (1 - inCar * 0.75) * high * open;
    const LOUD = { peeper: 0.09, cicada: 0.043, cricket: 0.075, katydid: 0.053 };
    const BAND = { peeper: 3000, cicada: 5000, cricket: 4400, katydid: 4200 };
    for (const k of ['peeper', 'cicada', 'cricket', 'katydid']) {
      const on = kinds.includes(k) ? clamp(ins[k]) : 0;
      const v = this.setBed(k, on * LOUD[k] * quiet, now,
        () => this.bed(k, k, [['bandpass', BAND[k], 0.6]], { stereo: true }), indoors ? .175 : .6);
      // crickets chirp faster the warmer it is (the pitch goes a little with it)
      if (v && k === 'cricket') for (const src of v.sources) src.playbackRate.setTargetAtTime(s.chirpRate || 1, now, 1);
    }

    // snow on the ground hushes the town: the traffic's rumble under it (audio-system.js reads this)
    a.muffle = 1 - clamp(s.snow) * 0.45;

    const said = ['rain', 'water', 'falls', 'leaves', 'fire', ...['peeper', 'cicada', 'cricket', 'katydid']]
      .map((k) => {
        const v = k === 'rain' ? this.voices.rainHiss : k === 'water' ? this.voices.river : this.voices[k];
        return v && v.level > 0.001 ? `${k} ${(v.level * 100).toFixed(1)}` : null;
      }).filter(Boolean).join(', ');
    if (said !== this.said && (!this.saidAt || now - this.saidAt > 5)) {
      this.said = said; this.saidAt = now;
      log(`[outdoors] sound: ${said || 'quiet'}${inCar ? ' (in the car)' : ''}`);
    }
  }
}

export { OutdoorsAudio };
