import * as THREE from 'three/webgpu';
import { carTipZ } from './cars.js';
import { createCarFlareMaterial } from './tsl-materials.js';

// The glass is emissive already. A little light scatters beyond the glass,
// especially when an approaching car points its headlights down the street.
// Leave depth testing on so a corner or a passing bus will hide the lamps.
export function trafficGlow(capacity) {
  const positions = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 8), 4);
  const colors = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 8), 4);
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute('flarePos', positions);
  geo.setAttribute('flareCol', colors);
  const mesh = new THREE.Mesh(geo, createCarFlareMaterial());
  mesh.name = 'StreetLampFlares';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  const turn = new THREE.Euler(0, 0, 0, 'YXZ');
  const point = new THREE.Vector3();
  const tail = [1.04, 1.04];
  const { smoothstep } = THREE.MathUtils;
  const fields = [positions, colors];
  function update(lamps, x, y, z) {
    let count = 0;
    if (lamps.power > 0.001)
      for (const v of lamps.vehicles) {
        if (v.air || v.curb || v.onTrail) continue;
        const dx = x - v.x,
          dz = z - v.z;
        const along = dx * v._sinY + dz * v._cosY;
        const front = along > 0;
        if (!front && v.tr) continue;
        const spec = v._lampSpec;
        const lens = front ? spec.headlight : v.bus ? tail : spec.taillight;
        if (!lens) continue;
        const face =
          spec.noseRake || spec.tailRake ? carTipZ(spec, lens[1], front, lens[0]) : front ? spec.zFront : spec.zRear;
        const ahead = Math.abs(along) - Math.abs(face);
        if (ahead < 0.16) continue;
        const side = dx * v._cosY - dz * v._sinY;
        const high = y - v._gy - lens[1];
        const d = Math.sqrt(v._camDistSq);
        const fade = (1 - smoothstep(d, 68, 106)) * smoothstep(ahead, 0.16, 2) * Math.min(lamps.power, 1);
        if (fade < 0.002) continue;
        turn.set((v.pitch || 0) - v._tp, v.yaw + (v.yawOffset || 0), (v.roll || 0) - v._tr);
        for (let sign = -1; sign <= 1; sign += 2) {
          const horizontal = side - sign * lens[0];
          const facing = ahead / Math.sqrt(ahead * ahead + horizontal * horizontal + high * high);
          const angle = smoothstep(facing, 0.34, 0.965);
          if (!angle) continue;
          const signal = v._signals & (sign > 0 ? 1 : 2);
          const red = front ? 0 : v._braking ? 0.17 : 0.036;
          const intensity = fade * angle * (front ? 0.061 + 0.163 * angle : red);
          const amber = signal ? 0.1 * fade * angle : 0;
          const size = (front ? 0.615 : 0.47) + d * 0.009;
          point.set(sign * lens[0], lens[1], face + (front ? 0.042 : -0.042)).applyEuler(turn);
          positions.setXYZW(count, v.x + point.x, v._gy + point.y, v.z + point.z, size);
          colors.setXYZW(
            count,
            intensity + amber,
            (front ? 0.93 : 0.032) * intensity + amber * 0.25,
            (front ? 0.81 : 0.01) * intensity + amber * 0.009,
            0
          );
          count++;
          if (!lens[0]) break;
        }
      }
    mesh.visible = count > 0;
    mesh.count = count;
    if (count)
      for (const attr of fields) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, count * 4);
        attr.needsUpdate = true;
      }
  }
  return { mesh, update };
}
