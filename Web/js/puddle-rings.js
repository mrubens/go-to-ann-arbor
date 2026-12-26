// Small capillary waves where a drop, paw or shoe meets standing water.
// Both shading paths use the surface's own puddle mask. There are no
// transparent planes to float off hills or draw over the curb.
import * as THREE from 'three/webgpu';
import { Fn, If, dot, floor, fract, length, max, smoothstep, uniform, uniformArray, vec2, vec3 } from 'three/tsl';
import { hot } from '../lamp-game.js';
import { TIER } from './device-tier.js';

const CAP = 4;
const field = hot(import.meta).keep('streetWaves', () => ({
  clock: uniform(new THREE.Vector3()),
  circles: uniformArray(
    Array.from({ length: CAP }, () => new THREE.Vector4()),
    'vec4'
  )
}));

export function rainOnPaving(amount) {
  field.clock.value.y = amount;
}

export function createPuddleSteps() {
  const plants = new WeakMap();
  const rings = Array.from({ length: CAP }, () => ({ start: -Infinity, weight: 0 }));
  let now = 0,
    wet = false,
    x0 = 0,
    z0 = 0;
  function begin(time, pools, eye) {
    now = time;
    wet = pools;
    x0 = eye.x;
    z0 = eye.z;
  }
  function plant(shoe, x, z, size) {
    if (!wet || (x - x0) ** 2 + (z - z0) ** 2 > 12 ** 2) return;
    let last = plants.get(shoe);
    if (!last) {
      plants.set(shoe, { x, z });
      return;
    }
    const stride = (x - last.x) ** 2 + (z - last.z) ** 2;
    last.x = x;
    last.z = z;
    if (stride < 0.075 ** 2 || stride > 3.5 ** 2) return;
    let oldest = rings[0];
    for (const r of rings) if (r.start < oldest.start) oldest = r;
    // Prefer a recent strong wave to replacing several at once on a
    // busy crossing. A wave is almost gone by the time its slot is used.
    if (now - oldest.start < 0.27) return;
    oldest.start = now;
    oldest.x = x;
    oldest.z = z;
    oldest.weight = Math.min(1.12, size * (0.6 + 0.33 * Math.sqrt(stride)));
  }
  function end() {
    const list = field.circles.array;
    let n = 0;
    for (let i = 0; i < CAP; i++) {
      const r = rings[i];
      const age = (now - r.start) / 0.64;
      if (!wet || age < 0 || age >= 1) {
        r.start = -Infinity;
        list[i].w = 0;
      } else {
        list[i].set(r.x, r.z, 0.05 + age * 0.38, r.weight * (1 - age) ** 2);
        n++;
      }
    }
    field.clock.value.x = now;
    field.clock.value.z = n;
    return n;
  }
  return { begin, plant, end };
}

// Height in metres and two components of slope. Reconstruct the same
// slopes for the screen reflection, which has no pavement normal buffer.
export function puddleWaves(xz, water, px) {
  if (TIER.name !== 'full' && TIER.name !== 'light') return vec3(0);
  const t = field.clock.x,
    rain = field.clock.y,
    steps = field.clock.z;
  return Fn(() => {
    const wave = vec3(0).toVar();
    If(rain.add(steps).greaterThan(0.001).and(water.greaterThan(0.08)).and(px.lessThan(0.04)), () => {
      // Two opposite slopes, with a shallower trough behind the first crest.
      const ring = (v, radius, width, weight) => {
        const d = length(v).max(0.0001);
        const u = d.sub(radius).div(width);
        const u2 = u.add(1.15);
        const amp = u.mul(u).oneMinus().max(0);
        const tail = u2.mul(u2).oneMinus().max(0);
        const h = amp.mul(amp).sub(tail.mul(tail).mul(0.45));
        const slope = amp.mul(u).sub(tail.mul(u2).mul(0.45)).mul(4).div(width);
        const bend = v.mul(slope.div(d));
        wave.addAssign(vec3(bend.x, h, bend.y).mul(weight));
      };
      If(rain.greaterThan(0.001).and(px.lessThan(0.022)), () => {
        // Jitter within cells, leaving room for the entire wave to die
        // before a seam. Each successive drop lands in a different spot.
        const grid = xz.mul(2.35);
        const cell = floor(grid);
        const phase = fract(dot(cell, vec2(0.1723, 0.6431)));
        // Decorrelate adjacent clocks so the drops never march in rows.
        const clock = fract(phase.mul(phase.add(17.53)).mul(11.47));
        const beat = t.mul(clock.mul(0.46).add(1.04)).add(fract(clock.mul(13.95)));
        const age = fract(beat);
        const seed = fract(vec3(cell, floor(beat)).mul(vec3(0.1031, 0.103, 0.0973)));
        const a = seed.add(dot(seed, seed.yzx.add(33.33)));
        const jitter = fract(a.xx.add(a.yz).mul(a.zy)).sub(0.5).mul(0.38);
        const v = fract(grid).sub(0.5).sub(jitter).div(2.35);
        const fade = smoothstep(0.02, 0.12, age)
          .mul(smoothstep(0.12, 0.84, age).oneMinus())
          .mul(smoothstep(0.007, 0.022, px).oneMinus());
        const weight = fade.mul(rain).mul(fract(a.z.mul(2.1)).mul(0.72).add(0.62));
        ring(v, age.mul(0.118).add(0.006), max(0.01, px.mul(1.45)), weight.mul(0.00118));
      });
      If(steps.greaterThan(0.5), () => {
        for (let i = 0; i < CAP; i++) {
          const circle = field.circles.element(i);
          ring(xz.sub(circle.xy), circle.z, max(0.031, px.mul(1.67)), circle.w.mul(0.0039));
        }
      });
      wave.mulAssign(smoothstep(0.08, 0.66, water).mul(smoothstep(0.017, 0.04, px).oneMinus()));
    });
    return wave;
  })();
}
