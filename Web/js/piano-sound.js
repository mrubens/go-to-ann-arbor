// One hammer strike per key press. The five isolated recordings aren't
// exactly at concert pitch. Use measured Hz (including the strong second
// partial in the bass) so even the keys between samples stay in tune.
const roots = [54.53, 65.37, 220.1, 440.03, 1052.05];
const hz = (pitch) => 440 * 2 ** ((pitch - 69) / 12);

// Blend adjacent takes at their geometric midpoint over at most
// eight semitones. A note near a recorded pitch needs just one source.
function strings(clips, f) {
  const layer = (i, level) => ({ buffer: clips[i], rate: f / roots[i], level });
  for (let i = 1; i < roots.length; i++) {
    const a = roots[i - 1],
      b = roots[i];
    const span = Math.min(8 / 12, Math.log2(b / a));
    const t = 0.5 + Math.log2(f / Math.sqrt(a * b)) / span;
    if (t <= 0.005) return [layer(i - 1, 1)];
    if (t < 0.995) return [layer(i - 1, Math.cos((t * Math.PI) / 2)), layer(i, Math.sin((t * Math.PI) / 2))];
  }
  return [layer(roots.length - 1, 1)];
}

// An immediate local sound for a slow or failed download. A short
// hammer transient and damped, slightly stretched partials. No
// background work and no replay of old presses when the file arrives.
function fallback(ctx, pitch) {
  const rate = 24000,
    f = hz(pitch);
  const decay = Math.min(1.6, 0.86 * (260 / f) ** 0.65);
  const buffer = ctx.createBuffer(1, Math.ceil(rate * Math.max(1, decay * 5)), rate);
  const wave = buffer.getChannelData(0);
  function add(frequency, level, life) {
    const omega = (2 * Math.PI * frequency) / rate;
    const r = Math.exp(-1 / (life * rate));
    const a = 2 * r * Math.cos(omega),
      b = r * r;
    const n = Math.min(wave.length, Math.ceil(life * rate * 7));
    let prev = (-level * Math.sin(omega)) / r,
      y = 0;
    for (let j = 0; j < n; j++) {
      wave[j] += y;
      const next = a * y - b * prev;
      prev = y;
      y = next;
    }
  }
  for (let i = 1; i <= 12; i++) {
    const mode = f * i * Math.sqrt(1 + 0.00011 * (i * i - 1));
    if (mode > 10500) break;
    const level = Math.sin(0.38 * i) / i ** 1.4 / Math.sqrt(1 + (94 / mode) ** 4);
    const life = decay / (1 + 0.16 * (i - 1));
    add(mode, level, life);
    add(mode * 1.001, level * 0.5, life * 0.73);
    add(mode * 0.997, level * (0.24 + i * 0.2), 0.065);
  }
  let max = 0;
  for (let i = 0; i < wave.length; i++) {
    wave[i] *= Math.min(1, i / 120, (wave.length - i - 1) / 3000);
    max = Math.max(max, Math.abs(wave[i]));
  }
  for (let i = 0; i < wave.length; i++) wave[i] *= 0.75 / max;
  return buffer;
}

export function pianoSound(audio) {
  const generated = new Map(),
    voices = new Set(),
    tails = new Set();
  let pedal = false;
  function warm() {
    if (audio.enabled && audio.ready) return audio.resources?.samples?.get('piano')?.piano;
  }
  function release(v, tau) {
    const now = v.gain.context.currentTime;
    const end = now + tau * 8;
    if (v.end <= end) return;
    v.end = end;
    v.gain.gain.setTargetAtTime(0, now, tau);
    for (const source of v.sources) source.stop(end);
    voices.delete(v);
    tails.add(v);
  }
  function damp(v) {
    // Leave the high undamped strings ringing and let a bass damper
    // settle more slowly. Even a tap keeps the hammer transient.
    if (v.pitch < 89) release(v, 0.046 + 0.047 * Math.max(0, (60 - v.pitch) / 39));
  }
  return {
    warm,
    strike(pitch, force = 1) {
      if (!audio.enabled || !audio.ready || document.hidden) return;
      if (audio.context?.state !== 'running') audio.unlock();
      const ctx = audio.context;
      if (!ctx || !audio.mix || ctx.state === 'closed') return;
      const clips = warm(),
        f = hz(pitch);
      let layers;
      if (clips) {
        generated.clear();
        layers = strings(clips, f);
      } else {
        const root = Math.round(pitch / 3) * 3;
        if (!generated.has(root)) generated.set(root, fallback(ctx, root));
        layers = [{ buffer: generated.get(root), rate: f / hz(root), level: 1 }];
      }
      // Re-striking and fast slides release old voices with a short ramp.
      for (const v of tails) if (v.pitch === pitch) release(v, 0.021);
      for (const v of voices) if (v.pitch === pitch) release(v, 0.021);
      if (voices.size >= 18) release(voices.values().next().value, 0.018);
      const gain = ctx.createGain(),
        filter = ctx.createBiquadFilter(),
        pan = ctx.createStereoPanner();
      pan.pan.value = (pitch - 64) * 0.009;
      filter.type = 'lowpass';
      filter.Q.value = -3;
      filter.frequency.value = Math.min(0.47 * ctx.sampleRate, f * 1.9 + 4600 * force ** 2.7);
      gain.gain.value = 0.38 * force * 2 ** ((60 - pitch) / 156);
      filter.connect(gain).connect(pan).connect(audio.mix);
      if (audio.reflections) pan.connect(audio.reflections);
      const voice = { pitch, sources: new Set(), gain, held: true, end: Infinity };
      voices.add(voice);
      const at = ctx.currentTime;
      for (const { buffer, rate, level } of layers) {
        const source = ctx.createBufferSource(),
          weight = ctx.createGain();
        source.buffer = buffer;
        source.playbackRate.value = rate;
        weight.gain.value = level;
        source.connect(weight).connect(filter);
        voice.sources.add(source);
        source.onended = () => {
          source.disconnect();
          weight.disconnect();
          voice.sources.delete(source);
          if (voice.sources.size) return;
          voices.delete(voice);
          tails.delete(voice);
          filter.disconnect();
          gain.disconnect();
          pan.disconnect();
        };
        source.start(at);
      }
    },
    lift(pitch) {
      for (const v of voices)
        if (v.pitch === pitch && v.held) {
          v.held = false;
          if (!pedal) damp(v);
        }
    },
    sustain(on) {
      pedal = on;
      if (!on) for (const v of voices) if (!v.held) damp(v);
    },
    stop(tau = 0.025) {
      for (const v of tails) release(v, tau);
      for (const v of voices) release(v, tau);
      pedal = false;
    },
    dispose() {
      this.stop();
      generated.clear();
    }
  };
}
