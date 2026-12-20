import * as THREE from 'three/webgpu';
import { attribute, dot, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { transparentEffectMRT } from './tsl-materials.js';

const AIR = 448, DUST = 240;
const fade = THREE.MathUtils.smoothstep;

// Small pockets of air break into irregular trails of fine bubbles.
// One batch with the suspended silt, depth-tested against the car.
export function createRiverBubbles(group, night = 0) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(AIR + DUST), 1);
  geo.setAttribute('waterFade', alpha.setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const strength = attribute('waterFade', 'float');
  const p = uv().mul(2).sub(1), r2 = dot(p, p);
  // At chase distance most flecks cover only a pixel or two. Feather
  // them towards zero at the edges and leave the water visible through them.
  const soft = smoothstep(0, 1, r2).oneMinus();
  mat.colorNode = mix(vec3(.31, .46, .37), vec3(.61, .84, .81), smoothstep(0, .25, strength))
    .mul(mix(1, .085, night));
  mat.opacityNode = soft.mul(soft).mul(strength.abs());
  mat.mrtNode = transparentEffectMRT;
  const mesh = new THREE.InstancedMesh(geo, mat, AIR + DUST);
  mesh.name = 'River bubbles and silt';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.count = 0;
  mesh.visible = false;
  group.add(mesh);

  // Local sequence so entering the water never changes street traffic.
  let seed = 4139;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const air = Array.from({ length: AIR }, () => ({ alive: false }));
  const silt = Array.from({ length: DUST }, () => ({
    x: next() * 12, y: next() * 2.7, z: next() * 12, size: .006 + next() ** 2 * .017
  }));
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), scale = new THREE.Vector3();
  let seconds = 0, cursor = 0, carry = 0, active = false;

  function trail(car, level, vx, vz, dt, entering) {
    const { position: at, heading } = car;
    const sn = Math.sin(heading), cs = Math.cos(heading);
    // The first rush of air out of the wheel wells gives way to a
    // thinner stream trailing the exhaust and the seams of the bonnet.
    const speed = Math.min(1, Math.hypot(vx, vz) / 7);
    carry += (entering ? 18 : 0) + dt * (1.7 + 24 * speed);
    for (; carry >= 1; carry--) {
      const rear = next() < .72;
      const side = (car.boxW || .95) * (.94 + next() * .17) * (next() < .5 ? -1 : 1);
      const along = (car.boxL || 2.2) * (rear ? -.88 : .62) + next() * .45 - .225;
      const x = at.x + cs * side + sn * along, z = at.z - sn * side + cs * along;
      const y = at.y + Math.min((level - at.y) * .45, .17 + next() * (rear ? .28 : .65));
      const count = 3 + Math.floor(next() * 7);
      for (let i = 0; i < count; i++) {
        const d = air[cursor];
        cursor = (cursor + 1) % AIR;
        d.x = x + (next() - .5) * .17;
        d.z = z + (next() - .5) * .17;
        d.y = y + (next() - .5) * .13;
        d.surface = level;
        d.size = .006 + next() ** 2 * .019;
        d.vx = vx * .25 + cs * side * .48 + (next() - .5) * .8;
        d.vz = vz * .25 - sn * side * .48 + (next() - .5) * .8;
        d.vy = .32 + d.size * 12 + next() * .31;
        d.phase = 6.28 * next();
        d.opacity = .16 + next() * .38;
        d.age = 0;
        d.alive = active = true;
      }
    }
  }

  function update(dt, camera, lensDepth) {
    if (!camera || (!active && !lensDepth)) { mesh.visible = false; mesh.count = 0; return; }
    seconds += dt;
    const eye = camera.position;
    let count = 0;
    const draw = (x, y, z, size, a) => {
      const d = pos.set(x, y, z).distanceToSquared(eye);
      const opacity = a * fade(d, 1.2, 5) * (1 - fade(d, 81, 196));
      if (Math.abs(opacity) < .01) return;
      alpha.array[count] = opacity;
      scale.set(size, size * (a > 0 ? 1.25 : 1), 1);
      mesh.setMatrixAt(count++, m.compose(pos, camera.quaternion, scale));
    };
    active = false;
    const damp = Math.exp(-2.8 * dt);
    for (const d of air) {
      if (!d.alive) continue;
      d.age += dt;
      d.y += dt * d.vy;
      const left = d.surface - d.y;
      if (left < d.size * .5 || d.age > 3) { d.alive = false; continue; }
      active = true;
      d.vx *= damp; d.vz *= damp;
      d.x += dt * (d.vx + .14 * Math.sin(d.phase + 7 * d.age));
      d.z += dt * (d.vz + .12 * Math.cos(d.phase + 6 * d.age));
      draw(d.x, d.y, d.z, d.size, d.opacity * fade(left, 0, .3) * fade(d.age, 0, .11) * (1 - fade(d.age, 1.1, 2.5)));
    }
    // Wrap in world space so a turn of the head reveals different silt.
    if (lensDepth) {
      const wrap = n => n - 12 * Math.round(n / 12);
      const surface = eye.y + lensDepth;
      for (const s of silt) {
        const x = wrap(s.x + seconds * .13 - eye.x), z = wrap(s.z + seconds * .07 - eye.z);
        const y = surface - s.y + Math.sin(s.x + seconds * .7) * .06;
        if (y > surface - .04) continue;
        draw(eye.x + x, y, eye.z + z, s.size, -.23 * (1 - fade(x*x + z*z, 9, 35)) * fade(lensDepth, 0, .2));
      }
    }
    mesh.visible = !!count;
    mesh.count = count;
    if (count) { mesh.instanceMatrix.needsUpdate = true; alpha.needsUpdate = true; }
  }
  return { trail, update };
}
