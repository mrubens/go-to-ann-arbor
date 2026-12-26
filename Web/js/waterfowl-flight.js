// Time the launch, level flight and flare as a single flight. Precompute
// the vertical profile once, so a high bank ahead changes the climb over
// the river rather than lifting the bird at the instant it crosses shore.
import { deckTop, footbridgeTop, riverbedHeight, riverDepth, waterLevel } from './terrain.js';

const lerp = (a, b, t) => a + (b - a) * t;

// Integral of smoothstep. Both ends of the transition have zero
// acceleration. 'slow' is the fraction of cruising speed at that end.
function run(time, ramp, slow) {
  const k = time / ramp;
  return time * (slow + (1 - slow) * k * k * (1 - 0.5 * k));
}

function progress(f, time) {
  if (time < f.launch) return run(time, f.launch, f.start) / f.cruise;
  const left = f.dur - time;
  if (left < f.flare) return 1 - run(left, f.flare, 0.08) / f.cruise;
  return (time - 0.5 * f.launch * (1 - f.start)) / f.cruise;
}

// If the chosen pond is ahead of a fast-moving rider, launching in a
// straight line leaves the bird directly in the rider's path. Initially
// bank to the open side and join the line after the first few strokes.
function sideStep(f, from, entry, length) {
  f.dx = f.dz = 0;
  if (!from || from.air || length < 0.4) return entry;
  const speed = Math.hypot(from.vx, from.vz);
  if (speed < 0.48) return entry;
  const ux = from.vx / speed,
    uz = from.vz / speed;
  const x = f.x0 - from.x,
    z = f.z0 - from.z;
  const ahead = ux * x + uz * z;
  const side = x * uz - z * ux;
  const margin = from.bike ? 1.03 : from.foot || from.dog ? 0.94 : Math.max(1.18, 0.77 * from.r);
  if (ahead < -0.1 || ahead > speed * 2.7 + from.r || Math.abs(side) > margin + 0.42) return entry;
  const tx = (f.x1 - f.x0) / length,
    tz = (f.z1 - f.z0) / length;
  const eta = (ahead - from.r) / speed;
  const exit = tx * uz - tz * ux;
  const urgent = eta < 1 && Math.abs(side) > 0.14;
  const turn = Math.sign(urgent || Math.abs(exit) < 0.28 ? side || exit : exit) || 1;
  const sign = eta > 0.75 && tx * ux + tz * uz < 0 ? -1 : 1;
  f.dx = sign * 0.39 * ux + turn * 0.92 * uz - tx;
  f.dz = sign * 0.39 * uz - turn * 0.92 * ux - tz;
  f.clear = from.foot || from.dog || from.bike ? 1.86 : 2.65;
  const required = (margin - turn * side) / Math.max(0.1, eta);
  return Math.max(entry, 1.12 * required + 0.4);
}

function offset(f, u) {
  const d = f.length * u;
  const blend = 1 - Math.min(1, d / f.turn);
  return d * blend * blend;
}

// A low span can keep an otherwise safe flight over the path of an
// approaching boat. In that case launch along the other bank.
function crossesLow(f, from) {
  if (!f.clear || f.length < 1) return false;
  const speed = Math.hypot(from.vx, from.vz);
  const reach = Math.max(0.83, from.r + 0.18);
  const width = from.foot || from.dog ? 0.69 : from.bike ? 0.8 : Math.max(0.74, 0.62 * from.r);
  const end = Math.min(2.6, f.dur);
  const headStart = Math.hypot(f.x0 - from.x, f.z0 - from.z) - from.r;
  // A close call at the starting point is better handled by launching
  // immediately. Only compare routes for the part after the first beat.
  for (let t = headStart < 0.4 ? 0.58 : 0.32; t < end; t += 0.08) {
    if (heightAt(f, t / f.dur) > from.y + f.clear) continue;
    const u = progress(f, t),
      bend = offset(f, u);
    const x = lerp(f.x0, f.x1, u) + f.dx * bend - (from.x + from.vx * t);
    const z = lerp(f.z0, f.z1, u) + f.dz * bend - (from.z + from.vz * t);
    if (Math.abs(x * from.vx + z * from.vz) < speed * reach && Math.abs(x * from.vz - z * from.vx) < speed * width)
      return true;
  }
  return false;
}

// Decide once per crossing. A high bridge can swallow the top of an
// otherwise clear arc. Leave headroom beneath it, or climb early to
// cross the railing of a low bridge.
function clearSpans(y, spans, climb) {
  const n = y.length - 1;
  for (const span of spans) {
    const { first, last, high, low, floor } = span;
    const cap = Math.min(y[0] + first * climb, y[n] + (n - last) * climb);
    const above = high + 1.56;
    // A duck can leave from beneath a footbridge. Skim the water
    // there until its first full wingbeat fits.
    const below = Math.max(low - 2.18 - climb, Math.min(low - 1.82, floor + 0.6));
    if (cap < above && below < floor + 0.5) return false;
    if (cap >= above && (below < floor + 0.5 || y[(first + last) >> 1] > low - 1)) {
      for (let i = first; i <= last; i++) y[i] = Math.max(y[i], above);
    } else {
      for (let i = first; i <= last; i++) y[i] = Math.min(y[i], below);
      for (let i = first - 1; i > 0; i--) y[i] = Math.min(y[i], below + climb * (first - i));
      for (let i = last + 1; i < n; i++) y[i] = Math.min(y[i], below + climb * (i - last));
    }
  }
  return true;
}

export function planFlight(f, entrySpeed, y1, draft, from) {
  const d = Math.hypot(f.x1 - f.x0, f.z1 - f.z0);
  f.length = d;
  f.turn = Math.max(0.1, Math.min(d, 19));
  entrySpeed = sideStep(f, from, entrySpeed, d);
  // Carry speed round the turn without sprinting out of a sharp bank.
  const curve = Math.hypot(f.dx, f.dz);
  f.cruise = Math.max(f.dur * (1 + 0.43 * Math.max(0, curve - 0.98)), 0.98, Math.abs(f.y0 - y1) * 0.42);
  f.start = Math.min(0.88, entrySpeed / Math.max(0.1, d / f.cruise));
  f.launch = Math.min(0.88, f.cruise * 0.46);
  f.flare = Math.min(1.12, f.cruise * 0.49);
  f.dur = f.cruise + 0.5 * f.launch * (1 - f.start) + 0.46 * f.flare;
  f.avoid = 0;
  // Never climb five metres just to land on the other side of the path.
  f.top = Math.min(f.top, f.dur * 0.89, d < 0.4 ? 2.2 : 0.72 + d * 0.19);
  const n = Math.max(22, Math.ceil(d / 0.74));
  const y = (f.heights = new Float32Array(n + 1));
  const floor = new Float32Array(n + 1);
  y[0] = f.y0;
  y[n] = y1;
  const step = f.dur / n;
  const spans = [];
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const u = progress(f, k * f.dur);
    const bend = offset(f, u);
    const x = lerp(f.x0, f.x1, u) + f.dx * bend,
      z = lerp(f.z0, f.z1, u) + f.dz * bend;
    // Sample the bed, not a bridge's surface over the channel.
    let bottom = riverbedHeight(x, z);
    if (riverDepth(x, z) > 0.05) bottom = Math.max(bottom, (waterLevel(x, z) ?? bottom) - draft);
    floor[i] = bottom;
    const deck = Math.max(deckTop(x, z), footbridgeTop(x, z));
    if (deck > bottom + 1.05) {
      const span = spans[spans.length - 1];
      if (!span || i - span.last > 2) spans.push({ first: i, last: i, low: deck, high: deck, floor: bottom });
      else {
        span.last = i;
        span.low = Math.min(span.low, deck);
        span.high = Math.max(span.high, deck);
        span.floor = Math.max(span.floor, bottom);
      }
    }
    const arc = Math.sin(Math.PI * k);
    const flare = Math.min(1, ((n - i) * step) / 0.46);
    const rise = arc * f.top * flare * (2 - flare);
    const margin = Math.min(0.96, arc * 2.4);
    // A low destination on the water can be well below a trail.
    // Clear the approaching person or car before descending to it.
    const safe =
      f.clear && k < 0.77 ? f.y0 + Math.min(f.clear, 2.93 * i * step) - Math.max(0, i * step - 1.94) * 2.3 : -Infinity;
    y[i] = Math.max(bottom + margin, safe, lerp(f.y0, y1, u) + rise);
  }
  // Carry a crest back into the approach and forward into the glide.
  // Limit the grade at both ends, including a very short trip to water.
  const climb = step * 3.35;
  if (!clearSpans(y, spans, climb)) return false;
  for (let i = n - 1; i > 0; i--) y[i] = Math.max(y[i], y[i + 1] - climb);
  for (let i = 1; i < n; i++) y[i] = Math.max(y[i], y[i - 1] - climb);
  for (let i = 1; i < n; i++) y[i] = Math.min(y[i], f.y0 + i * climb, y1 + (n - i) * climb);
  for (let pass = 0; pass < 5; pass++) {
    let prev = y[0];
    for (let i = 1; i < n; i++) {
      const h = y[i];
      y[i] = (prev + 2 * h + y[i + 1]) * 0.25;
      prev = h;
    }
  }
  // An underpass only works if we can reach it over the river bank.
  // Waders deliberately arrive with their legs in the shallows.
  const allowance = f.onto === 'wade' ? 0.4 : 0.02;
  for (let i = 1; i < n; i++) if (y[i] < floor[i] - allowance) return false;
  for (const { first, last, low, high } of spans) {
    for (let i = first; i <= last; i++) {
      if (y[i] > low - 1.8 && y[i] < high + 1) return false;
    }
  }
  return !crossesLow(f, from);
}

function heightAt(f, k) {
  const p = k * (f.heights.length - 1);
  const i = Math.min(f.heights.length - 2, Math.floor(p));
  return lerp(f.heights[i], f.heights[i + 1], p - i);
}

export function flyTo(b, f, dt) {
  f.t = Math.min(f.dur, f.t + dt);
  const u = progress(f, f.t);
  const bend = offset(f, u);
  const x = lerp(f.x0, f.x1, u) + f.dx * bend,
    z = lerp(f.z0, f.z1, u) + f.dz * bend;
  if ((f.dx || f.dz) && dt > 0) b.heading = Math.atan2(x - b.x, z - b.z);
  b.x = x;
  b.z = z;
  const k = f.t / f.dur;
  b.y = heightAt(f, k);
  if (f.avoid) b.y += Math.sin(Math.PI * k) * f.avoid;
  return k;
}
