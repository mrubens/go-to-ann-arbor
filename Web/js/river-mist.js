// The first cold hours after a clear night, when the river is still
// holding yesterday's heat. Use the same seasonal water as the fish and
// the air at the selected hour. This is a visual cue, not an observation.
import * as THREE from 'three/webgpu';
import {
  Fn,
  If,
  Loop,
  float,
  vec3,
  texture,
  texture3D,
  uniform,
  smoothstep,
  exp,
  interleavedGradientNoise,
  screenCoordinate
} from 'three/tsl';
import { waterTempC } from './fishing-data.js';
import { openRiverLevel } from './terrain.js';
import { cloudLayer } from './clouds.js';

const smooth = THREE.MathUtils.smoothstep;
export function dawnMist(ms, { alt, az }, weather) {
  if (!Number.isFinite(weather?.tempF) || alt < -5 || alt > 16 || az >= 180 || weather.amount > 0) return 0;
  const air = (weather.tempF - 32) / 1.8;
  const water = waterTempC(new Date(ms));
  const breeze = Math.hypot(...(weather.wind || [0, 0]));
  const morning = smooth(alt, -5, 2) * (1 - smooth(alt, 5, 16));
  return morning * smooth(water - air, 3.5, 11) * (1 - smooth(breeze, 1.1, 4.5));
}

// A sliding 384 m patch in the horizontal plane, snapped to a fixed
// 3 m lattice. Rebuild only after crossing a cell of the wider grid.
// The entire 112 m ray stays in both patches when this changes.
const N = 128;
const STEP = 3;
const WIDTH = N * STEP;
const PAGE = 32 * STEP;

export function mistPatch(surface = openRiverLevel) {
  const data = new Uint16Array(N * N * 2);
  const tex = new THREE.DataTexture(data, N, N, THREE.RGFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const origin = new THREE.Vector2();
  let loaded = false,
    wet = false,
    low = Infinity,
    high = -Infinity;
  function place(x, z) {
    const left = Math.round(x / PAGE) * PAGE - WIDTH / 2;
    const back = Math.round(z / PAGE) * PAGE - WIDTH / 2;
    if (loaded && origin.x === left && origin.y === back) return wet;
    origin.set(left, back);
    data.fill(0);
    low = Infinity;
    high = -Infinity;
    for (let j = 0, k = 0; j < N; j++) {
      for (let i = 0; i < N; i++, k += 2) {
        const y = surface(left + (i + 0.5) * STEP, back + (j + 0.5) * STEP);
        if (y === null) continue;
        // Premultiply height by the wet fraction so the two sides of a
        // half-wet shore cell still resolve to the same water height.
        data[k] = 0x3c00;
        data[k + 1] = THREE.DataUtils.toHalfFloat(y);
        low = Math.min(y, low);
        high = Math.max(y, high);
      }
    }
    loaded = true;
    wet = low <= high;
    if (wet) tex.needsUpdate = true;
    return wet;
  }
  return {
    tex,
    origin,
    place,
    get low() {
      return low;
    },
    get high() {
      return high;
    }
  };
}

export function riverMist(camera, lighting) {
  const patch = mistPatch();
  const origin = uniform(patch.origin);
  const band = uniform(new THREE.Vector2());
  const power = uniform(0);
  const shift = uniform(new THREE.Vector3());
  let last = 0;
  function update() {
    const strength = lighting.shown?.riverMist;
    const { x, y, z } = camera.position;
    power.value = 0;
    if (!(strength > 0.001) || !patch.place(x, z)) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) * 0.001);
    last = now;
    const [u, v] = lighting.weather?.wind || [0, 0];
    shift.value.x += dt * u * 0.46;
    shift.value.y += dt * 0.079;
    shift.value.z += dt * v * 0.46;
    band.value.set(patch.low - 0.18, patch.high + 3.8);
    power.value = strength * (1 - smooth(y - patch.high, 40, 76));
  }

  // Integrate a few metres of air directly above the water, clipped to
  // the depth buffer. The fast vertical falloff keeps the far bank and
  // the tops of boats visible. Follow the wind in world space.
  const density = Fn(([eye, ray, span]) => {
    const mass = float(0).toVar();
    const y = eye.y.add(ray.y.mul(span));
    If(power.greaterThan(0.001).and(eye.y.max(y).greaterThan(band.x)).and(eye.y.min(y).lessThan(band.y)), () => {
      const n = 28;
      const jitter = interleavedGradientNoise(screenCoordinate).toVar();
      const step = span.div(n).toVar();
      Loop(n, ({ i }) => {
        const t = float(i).add(jitter).mul(step);
        const p = eye.add(ray.mul(t)).toVar();
        const water = texture(patch.tex, p.xz.sub(origin).div(WIDTH)).level(0).rg.toVar();
        const h = p.y.sub(water.y.div(water.x.max(0.001))).toVar();
        If(water.x.greaterThan(0.01).and(h.greaterThan(-0.14)).and(h.lessThan(3.8)), () => {
          const q = vec3(p.x, h, p.z).sub(shift);
          const broad = texture3D(cloudLayer.volume, q.mul(vec3(0.00245, 0.031, 0.00245))).level(0).r;
          const fine = texture3D(cloudLayer.volume, q.zyx.mul(vec3(0.014, 0.096, 0.014)).add(0.217)).level(0).r;
          const plume = broad.mul(0.63).add(fine.mul(0.37)).sub(h.mul(0.154)).toVar();
          const profile = exp(h.max(0).mul(-0.42)).mul(smoothstep(-0.14, 0.12, h));
          const haze = smoothstep(0.38, 0.62, plume).mul(profile).mul(water.x);
          mass.addAssign(haze.mul(smoothstep(0.5, 4, t)));
        });
      });
      mass.mulAssign(power.mul(step).mul(0.032));
    });
    return mass;
  });
  return { density, update, dispose: () => patch.tex.dispose() };
}
