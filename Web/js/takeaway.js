// A paper cup stays with the same walker from the café, through stops
// on the sidewalk and on a bench. The umbrella and the throwing arm use
// the right hand, so the cup rides in the left.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHOP, shopBays, shopOpenShares } from './shop-types.js';

const smooth = THREE.MathUtils.smoothstep;
const frac = (x) => x - Math.floor(x);

// The same interruptions release a cone and a takeaway cup. Sitting
// down, walking the dog and ordinary jumps all leave a hand free.
export function handsBusy(p) {
  return p.fallen || p.riding || p.swimming || p.sled || p.swing || p.chute ||
    p.onBus || p.golf || p.fishing || p.hookGame || p.footing?.vault.active || p.rig.pet?.target;
}

// 12 oz cup. The grip sits just below the middle of the cardboard
// sleeve. All heights and lid contacts use that same origin.
const cupScale = .9, gripOffset = .013;
export const cupBase = .069 * cupScale - gripOffset;
const rim = .071 * cupScale + gripOffset, lipEdge = .039 * cupScale;

export function paperCup(fine, serving = false) {
  const pieces = [];
  const N = fine ? 24 : 9;
  const color = new THREE.Color();
  function part(g, hex, y) {
    color.setHex(hex);
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; ++i) color.toArray(colors, 3 * i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push(g.translate(0, y, 0));
  }
  const white = 0xfff9ea;
  part(new THREE.CylinderGeometry(0.044, 0.03, 0.126, N), white, -0.004);
  // Kraft-paper jacket with a seam and a small printed band.
  part(new THREE.CylinderGeometry(0.0418, 0.0357, 0.054, N, 1, true), 0xb87941, 0);
  part(new THREE.CylinderGeometry(0.0417, 0.0411, 0.005, N, 1, true), 0x34524c, 0.021);
  if (fine) {
    part(new THREE.BoxGeometry(0.004, 0.052, 0.002).rotateX(0.112).translate(0, 0, -0.0387), 0x955734, 0);
    part(new THREE.CylinderGeometry(0.0317, 0.0317, 0.004, N), 0xcfc1b0, -0.067);
    part(new THREE.CylinderGeometry(0.043, 0.046, 0.007, N), 0xdfd5bf, 0.056);
  }
  // A takeaway order has its lid set on after brewing. Leave a dark
  // surface inside the lip while the lid travels in the other hand.
  if (serving) part(new THREE.CircleGeometry(.0405,N).rotateX(-Math.PI/2), 0x69381e, .0595);
  const lid = pieces.length;
  part(new THREE.CylinderGeometry(0.0465, 0.0465, 0.009, N), 0x211e1b, 0.0615);
  part(new THREE.CylinderGeometry(0.039, 0.043, 0.008, N), 0x37322f, 0.07);
  if (fine) {
    part(new THREE.TorusGeometry(0.035, 0.0025, 4, N).rotateX(Math.PI / 2), 0x423f3c, 0.074);
    part(new THREE.BoxGeometry(0.015, 0.002, 0.005).translate(0, 0, -0.032), 0x0b0b0a, 0.075);
  }
  const g = mergeGeometries(pieces).scale(cupScale,cupScale,cupScale).translate(0,gripOffset,0);
  if (serving) g.userData.lid = pieces.slice(0,lid).reduce((n,p) => n+p.index.count,0);
  return g;
}

// There can be thousands of window bays, shared across the whole town.
// Keep only the coffee and bakery frontages. Hours come from the same
// schedule which opens the shops and turns on their lights.
function cafeTraffic() {
  let windows,
    count = -1,
    lastHour = -1,
    hours;
  let cafes = [];
  return function chance(x, z, hour, campus) {
    if (hour < 6 || hour >= 20) return 0;
    const all = shopBays();
    if (windows !== all || count !== all?.length) {
      windows = all;
      count = all?.length;
      cafes = all?.filter((w) => w.type === SHOP.cafe || w.type === SHOP.bakery) ?? [];
    }
    if (lastHour !== hour) {
      hours = shopOpenShares(hour);
      lastHour = hour;
    }
    let near = 0;
    for (const w of cafes) {
      const dx = x - w.x;
      if (Math.abs(dx) > 200) continue;
      const dz = z - w.z,
        d2 = dx * dx + dz * dz;
      if (d2 < 40000) near = Math.max(near, hours[w.type] * (1 - smooth(d2, 36 ** 2, 200 ** 2)));
    }
    const morning = smooth(hour, 6, 7.5) * (1 - smooth(hour, 10.5, 13));
    return (0.36 + 0.64 * morning) * (1 - smooth(hour, 17, 20)) * ((campus ? 0.09 : 0.018) + 0.27 * near);
  };
}

const head = new THREE.Vector3(),
  at = new THREE.Vector3();
const forward = new THREE.Vector3(),
  up = new THREE.Vector3(0, 1, 0);
const elbow = new THREE.Vector3();
const palm = new THREE.Vector3(),
  axis = new THREE.Vector3();
const rotation = new THREE.Quaternion(),
  turn = new THREE.Quaternion(),
  pitch = new THREE.Quaternion();
const matrix = new THREE.Matrix4(),
  rot = new THREE.Matrix4();

// A sip has a lift, a short tip at the rim and a separate descent.
// Work from the posed head, so the rim follows a nod or an uphill step.
export function liftCup(rig, sip, tilt, clock, seated, out, offer, reach = 0, hand = 0, hold = 1) {
  const s = rig.s;
  rig.chestTransform(head, turn);
  // As the drink crosses the chest, lead with the elbow on the
  // drinking side. The hand can then follow the forearm around the cup.
  elbow.set((hand ? -1 : 1)*(.29+.095*sip), -.075+.108*sip-.023*tilt, -.105+.16*sip)
    .multiplyScalar(s).applyQuaternion(turn).add(head);
  at.set(hand ? -0.235 : 0.235, (seated ? 0.116 : 0.055) + 0.014 * Math.sin(clock * 3.9 + rig.seed), 0.327)
    .multiplyScalar(s)
    .applyQuaternion(turn)
    .add(head);
  forward.set(0, 0, 1).applyQuaternion(turn);
  rig.headTransform(head, turn);
  rotation.setFromAxisAngle(up, Math.atan2(forward.x, forward.z)).slerp(turn, sip);
  rotation.multiply(pitch.setFromAxisAngle(axis.set(1, 0, 0), -(0.13 * sip + 0.24 * tilt)));
  axis.copy(up).applyQuaternion(rotation);
  forward.set(0, 0, 1).applyQuaternion(rotation);
  // The near edge of the lid sits at the lower lip. Pull the cup out
  // in a small arc as it comes up to clear the chin and coat.
  palm
    .set(0, 0.032, rig.female ? 0.099 : 0.104)
    .multiplyScalar(s)
    .applyQuaternion(turn)
    .add(head)
    .addScaledVector(axis, -rim)
    .addScaledVector(forward, lipEdge);
  at.lerp(palm, sip).addScaledVector(forward, 0.073 * Math.sin(Math.PI * sip));
  if (offer) at.lerp(offer, reach);
  rig.reachCup(hand, at, hold, axis, 0, 0, elbow);
  rig.handAt(hand, palm);
  return out.makeRotationFromQuaternion(rotation).setPosition(palm);
}

export function createTakeaway(max, fine) {
  const mesh = new THREE.InstancedMesh(
    paperCup(fine),
    new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.81 }),
    max
  );
  mesh.name = 'Coffee cups';
  mesh.material.userData.snow = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.receiveShadow = true;
  mesh.frustumCulled = mesh.visible = false;
  const chance = cafeTraffic();
  const dropped = [];
  let n = 0;
  return {
    mesh,
    choose(p, x, z, hour, campus, roll) {
      p.cup = null;
      p.rig.tasting = 0;
      if (p.dog || p.speed >= 2 || p.route?.hike || roll >= chance(x, z, hour, campus)) return;
      const seed = p.rig.seed;
      p.cup = { period: 9 + frac(seed * 3.871) * 9, phase: frac(seed * 8.134), sip: 0, tilt: 0 };
    },
    begin() {
      n = 0;
    },
    // Called before IK. A horn, a conversation or stepping into a
    // crossing interrupts the sip. Don't lose the cup at the curb.
    sip(p, clock, dt) {
      const cup = p.cup;
      const t = (clock + cup.period * cup.phase) % cup.period;
      const interrupted =
        p.node || p.conversation || p.rig.glanceTime > 0 || p.heard?.start <= clock || p.rig.pet || p.v > 2.2;
      if (interrupted) {
        cup.skipped = true;
        cup.tilt = Math.max(0, cup.tilt - 5 * dt);
        cup.sip = Math.max(0, cup.sip - 2.4 * dt);
      } else {
        if (t > 2.5) cup.skipped = false;
        const reach = cup.skipped ? 0 : smooth(t, 0.05, 0.79) * (1 - smooth(t, 1.71, 2.46));
        cup.sip += THREE.MathUtils.clamp(reach - cup.sip, -2.5 * dt, 2.5 * dt);
        cup.tilt = smooth(cup.sip, 0.89, 1) * smooth(t, 0.78, 1.19) * (1 - smooth(t, 1.42, 1.72));
      }
      p.rig.tasting = 0.24 * cup.tilt;
      if (interrupted || cup.sip < 0.01) return false;
      p.rig.lookAround(dt, 0.055 * cup.sip, 0.18 * cup.sip - 0.34 * cup.tilt);
      return true;
    },
    add(p, clock) {
      if (n >= max) return;
      mesh.setMatrixAt(n++, liftCup(p.rig, p.cup.sip, p.cup.tilt, clock, p.seat, matrix));
      (p.cup.at ??= new THREE.Vector3()).copy(palm);
      p.cup.last = clock;
    },
    drop(p, clock) {
      const cup = p.cup;
      p.cup = null;
      p.rig.tasting = 0;
      if (!cup?.at || clock - cup.last > 0.23 || dropped.length >= 12) return;
      const yaw = p.rig.yaw + 0.61,
        speed = 0.82 + Math.min(2, p.v) * 0.5;
      dropped.push({ at: cup.at, yaw, born: clock, speed, vy: 0.5 });
    },
    end(clock, dt, floorAt) {
      for (let i = dropped.length - 1; i >= 0; i--) {
        const it = dropped[i],
          t = clock - it.born;
        if (t >= 10 || t < 0) {
          dropped.splice(i, 1);
          continue;
        }
        // Tip over the wider rim and roll to rest on the tapered side.
        const tip =
          1.46 * smooth(t, 0, 0.53) +
          0.19 * Math.sin((t - 0.53) * 13) * smooth(t, 0.43, 0.55) * (1 - smooth(t, 0.55, 1.32));
        const pos = it.at;
        pos.x += Math.sin(it.yaw) * it.speed * dt;
        pos.z += Math.cos(it.yaw) * it.speed * dt;
        it.vy -= 9.81 * dt;
        pos.y += it.vy * dt;
        const c = Math.cos(tip),
          s = Math.sin(tip);
        const y = floorAt(pos.x, pos.z) + Math.max(cupBase * c + 0.027 * s, 0.040 * s - rim * c);
        if (pos.y <= y) {
          pos.y = y;
          it.vy = it.vy < -0.5 ? -0.32 * it.vy : 0;
          it.speed = Math.max(0, it.speed - 3 * dt);
        }
        if (n >= max) continue;
        matrix.makeRotationY(it.yaw).multiply(rot.makeRotationX(tip)).setPosition(pos);
        mesh.setMatrixAt(n++, matrix.scale(axis.setScalar(1 - smooth(t, 9.6, 10))));
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (!n) return;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, n * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
