import * as THREE from 'three/webgpu';
import {
  uv,
  vec3,
  float,
  sqrt,
  dot,
  smoothstep,
  max,
  mix,
  vec2,
  uniform,
  texture,
  atan,
  asin,
  fwidth,
  normalize,
  positionWorld,
  cameraPosition
} from 'three/tsl';
import { texture as loadTexture } from '../lamp-game.js';
import { gameMoment } from './game-clock.js';
import { lunarOrbit } from './lunar-orbit.js';
import { cloudOpening } from './clouds.js';

const smooth = THREE.MathUtils.smoothstep;
const DISTANCE = 30000;

// The fallback has the same colour space and sampling as the small
// global mosaic. Only the texture binding changes as the file arrives.
function nearSide() {
  const pale = new THREE.DataTexture(new Uint8Array([142, 141, 137, 255]), 1, 1);
  pale.minFilter = pale.magFilter = THREE.LinearFilter;
  pale.needsUpdate = true;
  const lunar = texture(pale);
  (async () => {
    try {
      const map = await loadTexture('assets/lroc_color_poles_1k.jpg');
      if (map) {
        lunar.value = map;
        pale.dispose();
      }
    } catch {
      /* A missing photograph still leaves the phase and earthshine. */
    }
  })();
  return lunar;
}

export function createMoon(group) {
  group.name = 'Moon';
  const light = uniform(new THREE.Vector3()),
    prime = uniform(new THREE.Vector3()),
    east = uniform(new THREE.Vector3());
  const uDay = uniform(0),
    uWarm = uniform(0),
    uFade = uniform(0);
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  // Pad the billboard outside the limb for antialiasing at street scale.
  const pad = 1.35;
  const p = uv().mul(2).sub(1).mul(pad);
  const r2 = dot(p, p);
  const pixel = fwidth(r2).mul(0.51).clamp(0.002, 0.8);
  const disc = smoothstep(float(1).sub(pixel), pixel.add(1), r2).oneMinus();
  const n = vec3(p.x, p.y, sqrt(max(float(0), float(1).sub(r2))));
  const phase = dot(n, light);
  const edge = fwidth(phase).mul(0.45).clamp(0.022, 0.26);
  const lit = smoothstep(edge.negate(), edge, phase);
  // Longitude zero is in the middle of the LROC mosaic. The up axis
  // of the billboard is lunar north projected into the sky.
  const longitude = atan(dot(n, east), dot(n, prime));
  const latitude = asin(dot(n, prime.cross(east)).clamp(-1, 1));
  const at = vec2(longitude.mul(0.5 / Math.PI), latitude.mul(1 / Math.PI)).add(0.5);
  const ground = nearSide().sample(at).rgb;
  const tint = mix(vec3(0.99, 1, 1.04), vec3(1, 0.61, 0.32), uWarm);
  const relief = phase.max(0).sqrt().mul(0.49).add(0.51);
  const face = ground.mul(ground).mul(tint);
  const dir = normalize(positionWorld.sub(cameraPosition));
  mat.colorNode = face.mul(mix(float(0.048), relief.mul(1.96), lit));
  mat.opacityNode = disc
    .mul(uFade)
    .mul(mix(float(1), lit, uDay))
    .mul(cloudOpening(dir));

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * pad, 2 * pad), mat);
  mesh.name = 'LunarDisc';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.visible = false;
  group.add(mesh);
  const inverse = new THREE.Quaternion();
  let orbit, observed;
  function setPhase(ms = gameMoment()) {
    observed = ms;
    orbit = lunarOrbit(ms);
  }
  setPhase();

  function update(camera, { night = 0, cover = 0 } = {}) {
    const now = gameMoment();
    if (Math.abs(now - observed) >= 500) setPhase(now);
    const { pole, dir, lit, radius } = orbit;
    const sky = 1 - smooth(cover, 0.45, 0.86);
    const darkness = smooth(night, 0.05, 0.67);
    const clear = smooth(dir.y, 0, 0.073) * smooth(lit, 0.005, 0.032) * sky;
    uFade.value = clear * (0.38 + 0.62 * darkness);
    mesh.visible = !!camera && uFade.value > 0.002;
    if (!mesh.visible) return;
    uDay.value = 1 - darkness;
    uWarm.value = 1 - smooth(dir.y, 0.02, 0.26);
    const distance = Math.min(DISTANCE, (camera.far || DISTANCE) * 0.9);
    mesh.scale.setScalar(distance * Math.tan(radius));
    mesh.position.copy(camera.position).addScaledVector(dir, distance);
    mesh.up.copy(pole);
    mesh.lookAt(camera.position);
    inverse.copy(mesh.quaternion).invert();
    light.value.copy(orbit.sun).applyQuaternion(inverse);
    prime.value.copy(orbit.zero).applyQuaternion(inverse);
    east.value.copy(orbit.east).applyQuaternion(inverse);
  }
  return {
    update,
    setPhase,
    // The binoculars may inspect only the same disc the renderer drew.
    get disc() {
      return mesh.visible && uFade.value > 0.14 ? orbit : null;
    },
    // On a bright sky the pale daylit face disappears into much
    // thinner clouds than those needed to hide it at midnight.
    get minOpening() {
      return 0.19 + uDay.value * 0.65;
    },
    get lit() {
      return orbit.lit;
    }
  };
}
