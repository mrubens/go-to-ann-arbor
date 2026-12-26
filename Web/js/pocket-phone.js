// A short glance at a message while the light is red or on a bench.
// The walking controller decides when to leave. A green light, an
// approaching car or a conversation always takes precedence.
import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const smooth = THREE.MathUtils.smoothstep;
const frac = (x) => x - Math.floor(x);
const chest = new THREE.Vector3(),
  palm = new THREE.Vector3(),
  axis = new THREE.Vector3();
const angles = new THREE.Euler(0, 0, 0, 'YXZ');
const turn = new THREE.Quaternion(),
  rot = new THREE.Quaternion();
const matrix = new THREE.Matrix4();

function handset(max, fine) {
  const pieces = [],
    tint = new THREE.Color();
  function part(g, hex, screen = false) {
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count;
    const color = new Float32Array(n * 3),
      display = new Float32Array(n * 3);
    tint.setHex(hex);
    for (let i = 0; i < n; i++) tint.toArray(screen ? display : color, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setAttribute('display', new THREE.BufferAttribute(display, 3));
    pieces.push(g);
  }
  part(
    fine ? new RoundedBoxGeometry(0.076, 0.154, 0.01, 1, 0.005) : new THREE.BoxGeometry(0.076, 0.154, 0.01),
    0x343c4a
  );
  if (fine) {
    for (let i = 0; i < 2; i++) {
      const y = 0.059 - i * 0.017;
      part(
        new THREE.CylinderGeometry(0.0074, 0.0074, 0.004, 10).rotateX(Math.PI / 2).translate(-0.022, y, 0.006),
        0x101217
      );
      part(new THREE.CircleGeometry(0.0049, 10).translate(-0.022, y, 0.0081), 0x495c70);
    }
  }
  function line(x, y, w, h, hex, z = 0.00532) {
    part(new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(x, y, -z), hex, true);
  }
  line(0, 0, 0.066, 0.14, 0x263441, 0.00512);
  line(0.003, 0.032, 0.049, 0.016, 0x96b6ce);
  line(-0.008, 0.012, 0.039, 0.017, 0x449ae8);
  line(0.007, -0.01, 0.043, 0.016, 0xa1bfd6);
  line(0, -0.052, 0.052, 0.007, 0x747d8c);

  const geo = mergeGeometries(pieces);
  const wake = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  geo.setAttribute('wake', wake.setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.43 });
  mat.userData.snow = 0;
  mat.emissiveNode = attribute('display', 'vec3').mul(attribute('wake', 'float'));
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.name = 'Pocket phones';
  mesh.frustumCulled = mesh.visible = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

function pose(p, t) {
  const { rig, phone } = p;
  const f = phone.lift,
    read = smooth(f, 0.14, 1);
  const swipe = read * Math.sin(1.27 * t + rig.seed * 5) ** 12;
  rig.chestTransform(chest, turn);
  palm
    .set(
      -0.205 + 0.103 * read - 0.075 * Math.sin(Math.PI * read),
      (p.seat ? -0.062 : -0.257) + (p.seat ? 0.23 : 0.4) * read + 0.009 * Math.sin(t * 1.77) * read,
      (p.seat ? 0.24 : 0.056) + (p.seat ? 0.19 : 0.339) * read + 0.084 * Math.sin(Math.PI * read)
    )
    .multiplyScalar(rig.s)
    .applyQuaternion(turn)
    .add(chest);
  rot.setFromEuler(
    angles.set(
      0.13 + read * (0.51 + 0.035 * Math.cos(t * 2.27)) - 0.042 * swipe,
      -1.2 + 0.91 * read,
      0.07 * read - 0.046 * swipe
    )
  );
  rot.premultiply(turn);
  axis.set(0, 1, 0).applyQuaternion(rot);
  rig.reachHand(1, palm, smooth(f, 0, 0.23), f < 0.12 ? null : axis, 0, 0.29 + 0.19 * swipe);
  rig.handAt(1, palm);
  // Centre the handset above the heel of the hand and turn the
  // display towards the face. Let the knuckles follow the solved arm.
  palm.add(axis.set(0.011, 0.027, -0.011).applyQuaternion(rot));
  return matrix.makeRotationFromQuaternion(rot).setPosition(palm);
}

export function createPocketPhones(max, fine) {
  const mesh = handset(max, fine);
  const wake = mesh.geometry.attributes.wake;
  let n = 0;
  return {
    mesh,
    choose(p, roll) {
      p.phone =
        !p.cup && !p.dog && p.speed < 2 && !p.route?.hike && roll < (p.seat ? 0.48 : 0.31)
          ? { lift: 0, since: null, last: -Infinity, next: 0, until: 0 }
          : null;
    },
    begin() {
      n = 0;
    },
    check(p, clock, dt) {
      const state = p.phone;
      if (!state) return false;
      if (clock - state.last > 0.24) {
        state.lift = state.until = 0;
        state.since = null;
      }
      state.last = clock;
      const { rig } = p;
      const free =
        !p.dog &&
        !p.hold &&
        !p.cup &&
        !p.conversation &&
        !rig.pet &&
        !rig.glanceTime &&
        !(p.heard?.start <= clock && p.heard.end > clock) &&
        Math.abs(rig.crossingLook || 0) < 0.12;
      const stopped = free && !p.toBus && (p.seat || (p.v < 0.12 && (p.waiting || p.pause > 0.45)));
      if (!stopped) {
        state.since = null;
        state.until = 0;
      } else {
        state.since ??= clock + (p.seat ? 4.4 * frac(rig.seed * 2.03) : 0);
        if (clock >= state.next && clock - state.since > 0.39 + 0.81 * frac(rig.seed * 5.31)) {
          state.until = clock + 2.8 + 2.21 * frac(rig.seed * 1.98);
          state.next = state.until + 6.2 + 10 * frac(rig.seed * 5.08);
        }
      }
      const reading = state.until > clock;
      state.lift = THREE.MathUtils.clamp(state.lift + dt * (reading ? 1.46 : stopped ? -1.7 : -2.85), 0, 1);
      if (!free || !reading) return false;
      const look = smooth(state.lift, 0.16, 0.76);
      rig.lookAround(dt, -0.22 * look, 0.5 * look);
      return true;
    },
    add(p, t) {
      if (!p.phone?.lift || p.hold > 0.6 || n >= max) return;
      const mat = pose(p, t);
      if (p.phone.lift < 0.15) return;
      mesh.setMatrixAt(n, mat);
      wake.setX(n++, smooth(p.phone.lift, 0.4, 0.81) * 0.81);
    },
    end() {
      mesh.count = n;
      mesh.visible = n > 0;
      if (!n) return;
      wake.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
