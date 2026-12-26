// Each line stays on its own piling. As a rental rocks, only the two
// turns around the grab rail follow the hull fully. Coil the slack back
// onto the post when the boat leaves. All ten slips share one draw.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PEDAL_GRIP } from './pedal-boat.js';

const TAU = 2 * Math.PI,
  sides = 6,
  turns = 32,
  span = 9,
  eye = 25,
  tail = 5;
const stride = 3 * (sides + 1);

function rope(points) {
  // A ring at each sample. Use closer samples around the narrow handrail.
  const curve = new THREE.CatmullRomCurve3(points);
  curve.getPointAt = curve.getPoint;
  curve.getTangentAt = curve.getTangent;
  return new THREE.TubeGeometry(curve, points.length - 1, 0.011, sides);
}

function line(r, posts) {
  const grip = new THREE.Vector3(-r.side * PEDAL_GRIP.x, PEDAL_GRIP.y, PEDAL_GRIP.z);
  const rest = new THREE.Matrix4().makeRotationY(r.yaw).setPosition(r.x, r.y, r.z);
  const handle = grip.clone().applyMatrix4(rest);
  const post = posts.reduce((a, b) => (handle.distanceToSquared(a) < handle.distanceToSquared(b) ? a : b));
  const centre = post.clone().applyMatrix4(rest.clone().invert());
  const dx = grip.x - centre.x,
    dz = grip.z - centre.z;
  // Leave the outer tangent, clear of the edge of the deck.
  const radius = 0.111,
    hand = Math.sign(dz * r.side) || 1;
  const exit = Math.atan2(dz, dx) - hand * Math.acos(Math.min(1, radius / Math.hypot(dx, dz)));
  const wrap = (a, drop) =>
    new THREE.Vector3(centre.x + radius * Math.cos(a), centre.y - drop, centre.z + radius * Math.sin(a));
  const pts = [];
  for (let i = 0; i <= turns; i++) pts.push(wrap(exit + hand * 2 * TAU * (i / turns - 1), 0.077 + (0.051 * i) / turns));
  const coil = pts.slice();
  const loop = (t) =>
    new THREE.Vector3(
      grip.x + r.side * 0.033 * Math.sin(t * 2.5 * TAU),
      grip.y + 0.033 * Math.cos(t * 2.5 * TAU),
      grip.z + hand * r.side * 0.0675 * (t - 0.5)
    );
  const a = pts.at(-1),
    b = loop(0);
  const sag = 0.025 + a.distanceTo(b) * 0.042;
  for (let i = 1; i < span; i++) {
    const t = i / span,
      p = a.clone().lerp(b, t);
    p.y -= 4 * sag * t * (1 - t);
    pts.push(p);
  }
  for (let i = 0; i <= eye; i++) pts.push(loop(i / eye));
  // Finish under the grip with a short, whipped tail over the rail.
  for (let i = 1; i <= tail; i++) {
    const t = i / tail;
    pts.push(
      new THREE.Vector3(
        grip.x - r.side * 0.109 * Math.sin(1.62 * t),
        grip.y - 0.033 - 0.101 * t * t,
        grip.z + hand * r.side * (0.03375 + 0.018 * t)
      )
    );
  }
  let length = 0;
  for (let i = turns + 1; i < pts.length; i++) length += pts[i].distanceTo(pts[i - 1]);
  for (let i = 1; i <= eye + span + tail; i++) {
    const rev = ((i / (eye + span + tail)) * length) / (radius * TAU);
    coil.push(wrap(exit + hand * TAU * rev, 0.128 + 0.026 * rev));
  }
  const g = rope(pts).applyMatrix4(rest),
    stowed = rope(coil).applyMatrix4(rest);
  const colors = [],
    hemp = new THREE.Color(0xcfaa70),
    thread = new THREE.Color(0x43576a);
  for (let i = 0; i < pts.length; i++)
    for (let j = 0; j <= sides; j++) {
      const yarn = i < 2 || i >= pts.length - 2 ? thread : hemp;
      const f = 0.85 + 0.15 * Math.cos((TAU * (i + j)) / 3);
      colors.push(yarn.r * f, yarn.g * f, yarn.b * f);
    }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return { g, stowed, grip, handle };
}

export function moorings(group, rentals, posts) {
  const ties = rentals.filter((r) => r.kind === 'pedal').map((r) => line(r, posts));
  const g = mergeGeometries(ties.map((t) => t.g));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.89 }));
  mesh.name = 'LiveryMoorings';
  mesh.userData.keepArrays = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  const { position, normal } = g.attributes;
  position.setUsage(THREE.DynamicDrawUsage);
  const delta = new THREE.Vector3();
  return {
    mesh,
    set(slot, pose) {
      const tie = ties[slot],
        loose = !pose;
      const offset = slot * tie.g.attributes.position.array.length;
      if (loose !== tie.loose) {
        const src = (loose ? tie.stowed : tie.g).attributes;
        position.array.set(src.position.array, offset);
        normal.array.set(src.normal.array, offset);
        position.needsUpdate = normal.needsUpdate = true;
        tie.loose = loose;
      }
      if (loose) return;
      delta.copy(tie.grip).applyMatrix4(pose).sub(tie.handle);
      const base = tie.g.attributes.position.array,
        p = position.array;
      for (let ring = turns + 1; ring <= turns + span + eye + tail; ring++) {
        const t = Math.min(1, (ring - turns) / span);
        for (let i = ring * stride; i < (ring + 1) * stride; i += 3) {
          p[offset + i] = base[i] + delta.x * t;
          p[offset + i + 1] = base[i + 1] + delta.y * t;
          p[offset + i + 2] = base[i + 2] + delta.z * t;
        }
      }
      position.needsUpdate = true;
    }
  };
}
