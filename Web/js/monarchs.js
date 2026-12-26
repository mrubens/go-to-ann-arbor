// A few summer visitors move between flowering stalks along the river.
// No collision bodies. Use the same approaching people, dogs, bikes and
// paddlers as the other wildlife. A resting butterfly is still observable.
import * as THREE from 'three/webgpu';
import { LIFE } from './street-life.js';
import { flowerOpen, flowerPosition } from './wetlands.js';
import { monarchRig } from './monarch-rig.js';

const span = 42,
  limit = 12;
const tau = Math.PI * 2;
const tip = new THREE.Vector3();
const dist = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function makePatches(flowers) {
  const patches = [];
  for (const head of flowers) {
    if (head.plant.phase > 0.51 || patches.some((b) => dist(b.home, head) < 12 * 12)) continue;
    const buds = flowers.filter((other) => head.tall === other.tall && dist(head, other) < 8 * 8);
    if (buds.length < 2) continue;
    let s = Math.floor(4294967296 * head.plant.phase);
    const random = () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
    patches.push({
      kind: 'monarch',
      mode: 'gone',
      home: head,
      buds,
      random,
      scale: 0.89 + 0.16 * random(),
      yaw: tau * random(),
      fold: 1,
      bank: 0,
      pitch: 0,
      beat: tau * random(),
      remaining: 0,
      from: new THREE.Vector3()
    });
  }
  return patches;
}

function approaching(b, threats) {
  for (const t of threats) {
    if (Math.abs(t.y - b.y) > 3) continue;
    const dx = b.x - t.x,
      dz = b.z - t.z;
    const look = Math.max(0, Math.min(0.39, (dx * t.vx + dz * t.vz) / (1 + t.speed * t.speed)));
    if ((dx - look * t.vx) ** 2 + (dz - look * t.vz) ** 2 < (t.r + 0.82) ** 2) return t;
  }
}

function takeOff(b, threat) {
  let best = -Infinity,
    dest = b.target;
  for (const p of b.buds) {
    if (!flowerOpen(p)) continue;
    const gap = Math.sqrt(dist(b, p));
    const score =
      b.random() * 2.5 + Math.min(gap, 2.5) - gap * 0.29 + (threat ? Math.min(5, Math.sqrt(dist(threat, p))) : 0);
    if (score > best) {
      best = score;
      dest = p;
    }
  }
  b.from.copy(b);
  b.target = dest;
  b.mode = 'air';
  const d = Math.sqrt(dist(b, dest));
  b.leg = (0.87 + d / (1.4 + 0.64 * b.random())) * (threat ? 0.83 : 1);
  b.remaining = b.leg;
  b.height = (threat ? 1.25 : 0.49) + b.random() * 0.43;
  b.side = (b.random() < 0.5 ? -1 : 1) * (0.42 + 0.39 * b.random());
  const dir = d > 0.17 ? Math.atan2(dest.x - b.x, dest.z - b.z) : b.yaw;
  b.tx = Math.sin(dir);
  b.tz = Math.cos(dir);
}

function visit(b, dt, elapsed, threats) {
  b.remaining -= dt;
  if (b.mode === 'rest') {
    const threat = approaching(b, threats);
    if (threat || b.remaining < 0 || !flowerOpen(b.target)) takeOff(b, threat);
  }
  flowerPosition(b.target, tip);
  tip.y += 0.006 * b.scale;
  if (b.mode === 'air') {
    const u = 1 - Math.max(0, b.remaining / b.leg);
    const t = u * u * (3 - 2 * u);
    const arch = Math.sin(Math.PI * u);
    const sway = arch * (b.side + 0.12 * Math.sin(9 * elapsed + b.home.x));
    // Ease in to the next moving flower. Short glides between beats
    // and a little vertical drift keep the flight off a perfect arc.
    const x = b.from.x + (tip.x - b.from.x) * t + b.tz * sway;
    const z = b.from.z + (tip.z - b.from.z) * t - b.tx * sway;
    const y = b.from.y + (tip.y - b.from.y) * t + arch * (b.height + 0.085 * Math.sin(12.3 * elapsed + b.home.z));
    const dx = x - b.x,
      dz = z - b.z;
    const turn = Math.hypot(dx, dz) > 0.0001 ? angle(b.yaw, Math.atan2(dx, dz)) : 0;
    b.yaw += turn * Math.min(1, dt * 9);
    b.bank += (-THREE.MathUtils.clamp(turn * 0.5, -0.56, 0.56) - b.bank) * Math.min(1, dt * 8);
    b.pitch +=
      (((y - b.y) / Math.max(0.01, Math.hypot(dx, dz) + Math.abs(y - b.y))) * 0.31 - b.pitch) * Math.min(1, dt * 9);
    const flap = THREE.MathUtils.smoothstep(Math.cos(elapsed * 5 + b.home.x), -0.97, -0.57);
    b.beat += dt * (36 + 10 * flap);
    b.fold = 0.21 + flap * (0.26 + 0.78 * Math.sin(b.beat));
    b.x = x;
    b.y = y;
    b.z = z;
    if (b.remaining <= 0) {
      b.mode = 'rest';
      b.remaining = 4 + b.random() * 9;
    }
  } else {
    b.x = tip.x;
    b.y = tip.y;
    b.z = tip.z;
    const ease = Math.min(1, dt * 7);
    b.pitch += (-0.05 - b.pitch) * ease;
    b.bank *= 1 - ease;
    const spread = 0.5 + 0.5 * Math.cos(2.4 * elapsed + b.beat);
    b.fold += (1.36 - 1.22 * spread ** 3 - b.fold) * ease;
  }
}

export function createMonarchs(group, flowers = []) {
  const patches = makePatches(flowers);
  const bodies = monarchRig(group, limit);
  const active = [];
  function update(dt, elapsed, ctx, threats) {
    const eye = ctx.camera.position;
    const day =
      LIFE.hour >= 8.5 && LIFE.hour < 19.5 && !LIFE.rain && !LIFE.snow && (LIFE.tempF == null || LIFE.tempF >= 59);
    active.length = 0;
    for (const b of patches) {
      if (
        !day ||
        dist(b.home, eye) > span * span ||
        Math.abs(b.home.y - eye.y) > span ||
        !flowerOpen(b.home) ||
        active.length >= limit
      ) {
        b.mode = 'gone';
        continue;
      }
      if (b.mode === 'gone') {
        b.mode = 'rest';
        b.target = b.home;
        b.remaining = 0.25 + b.random() * 6;
        flowerPosition(b.home, tip);
        b.x = tip.x;
        b.y = tip.y;
        b.z = tip.z;
      }
      visit(b, dt, elapsed, threats);
      active.push(b);
    }
    bodies.draw(active);
  }
  return { active, update, dispose: bodies.dispose };
}
