import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { parkedLift, trafficLift } = await import('../../Web/js/camera-traffic.js');

const width = 0.19;
const p = { x: 0, y: 0, z: 0 };
const player = { position: p, speed: 0, type: 'car' };
let frames = 0,
  inside = 0,
  fastest = 0;
for (const hz of [15, 24, 30, 60, 120]) {
  const dt = 1 / hz;
  for (const [cameraRoof, half, halfWidth] of [
    [1.48, 2.26, 0.87],
    [1.82, 2.47, 0.92],
    [2.87, 2.97, 0.98],
    [3.32, 6.1, 1.3]
  ]) {
    const v = { yaw: Math.PI / 2, yawOffset: 0, edge: true, speed: 12, x: 0, z: 0, half, halfWidth, cameraRoof };
    const traffic = { vehicles: [v], rideHeight: () => 0 };
    for (const [x0, z0, vx, vz, y] of [
      [-19, -6, 12, 0, 1.81],
      [-19, -4, 14, 0, 1.9],
      [-21, -6, 17, 0, 1.6],
      [1, -19, 0, 9, 1.83],
      [3.5, -19, 0, 12, 1.83],
      [1.7, -19, 0, 11, 1.95],
      [2.35, -18, 0, 10, 1.87],
      [17, -6, -14, 0, 1.94]
    ]) {
      v.speed = Math.hypot(vx, vz);
      v.yaw = Math.atan2(vx, vz);
      let lift = 0;
      const eye = { x: 0, y, z: -6.5 };
      for (let i = 0; i < 5 * hz; i++) {
        v.x = x0 + vx * dt * i;
        v.z = z0 + vz * dt * i;
        const h = trafficLift(traffic, player, eye, width, dt);
        assert(Number.isFinite(h) && h >= 0 && h <= 2.4);
        if (x0 === 3.5) assert.equal(h, 0, 'no camera swing for parallel traffic');
        if (i) fastest = Math.max(fastest, (h - lift) * hz);
        if (
          Math.abs(v.x + vx * dt) < (vx ? half : halfWidth) + width &&
          Math.abs(v.z + vz * dt - eye.z) < (vx ? halfWidth : half) + width &&
          y + h < cameraRoof + 0.13
        )
          inside++;
        lift = h;
        frames++;
      }
    }
    v.x = 0;
    v.z = -6;
    v.speed = 0;
    v.edge = null;
    assert.equal(trafficLift(traffic, player, { x: 0, y: 1, z: -6 }, width, dt), 0);
    v.edge = true;
    for (const ay of [5, -6]) {
      v.ay = ay;
      assert.equal(trafficLift(traffic, player, { x: 0, y: 1, z: -6 }, width, dt), 0, 'another level of the street');
    }
  }
}
// A phone-size orbit behind a stationary dog on State St. The camera
// sweeps through a creeping sedan while it is below the window line.
const dog = { type: 'dog', position: { x: 627.05, y: 39.49, z: 170.7 } };
const sedan = {
  x: 624.95,
  z: 165.9,
  yaw: 0.025,
  speed: 0.42,
  edge: true,
  half: 2.25,
  halfWidth: 0.92,
  cameraRoof: 1.45
};
const road = { vehicles: [sedan], rideHeight: () => 39.48 };
for (const hz of [15, 24, 30, 60, 120]) {
  for (let i = 0; i < 3 * hz; i++) {
    const a = (2.1 * i) / hz;
    const eye = { x: dog.position.x - 4.6 * Math.sin(a), y: 40.75, z: dog.position.z - 4.6 * Math.cos(a) };
    const h = trafficLift(road, dog, eye, 0.106, 1 / hz);
    if (Math.abs(eye.x - sedan.x) < 0.93 && Math.abs(eye.z - sedan.z) < 2.25) {
      assert(eye.y + h > 39.48 + sedan.cameraRoof + 0.1);
    }
  }
  const van = {
    x: -15,
    z: -3.59,
    yaw: Math.PI / 2,
    speed: 9,
    edge: true,
    half: 2.98,
    halfWidth: 0.95,
    cameraRoof: 2.31
  };
  const eye = { x: 0, y: 0.61, z: -4.7 };
  const cross = { vehicles: [van], rideHeight: () => 0 };
  let rise = 0;
  for (let i = 0; i < 3 * hz; i++) {
    van.x = -15 + (van.speed * i) / hz;
    const h = trafficLift(cross, { ...dog, position: p }, eye, 0.106, 1 / hz);
    if (Math.abs(van.x + van.speed / hz) < van.half) {
      const nearest = (-van.z - van.halfWidth) / -eye.z;
      assert(0.45 + nearest * (eye.y + h - 0.45) > van.cameraRoof, 'dog hidden by van roof');
    }
    fastest = Math.max(fastest, (h - rise) * hz);
    rise = h;
  }
}
// A low orbit on S Main. The camera goes right past the SUV on the
// curb, where guarding only the lens used to lose the yellow car.
const suv = {
  obb: { cx: -15.185, cz: 110.785, hx: 0.95, hz: 2.585, cs: -0.999327, sn: 0.036681 },
  parked: { pitch: -0.00416, roll: 0.00015 },
  minY: 28.456,
  maxY: 30.056,
  cameraRoof: 1.765
};
for (const [type, x, z, dx, dz, y, focus] of [
  ['car', -19.2, 106.425, 5.019, 5.958, 0.67, 0.82],
  ['cyclist', -16.98, 109.33, 4.38, 0, 0.62, 1.27],
  ['person', -17, 110.4, 3.6, 1.6, 0.79, 1.27]
]) {
  const e = { type, position: { x, y: 28.45, z }, speed: 0 };
  const eye = { x: x + dx, y: e.position.y + y, z: z + dz };
  const h = parkedLift(suv, e, eye, 0.61);
  assert(h > 0 && h <= 3.6);
  let hits = 0;
  const o = suv.obb;
  for (let i = 1; i <= 100; i++) {
    const t = i / 100,
      u = x + dx * t - o.cx,
      v = z + dz * t - o.cz;
    const a = u * o.cs - v * o.sn,
      b = u * o.sn + v * o.cs;
    if (Math.abs(a) > o.hx || Math.abs(b) > o.hz) continue;
    const at = e.position.y + focus + t * (y + h - focus);
    assert(at > suv.minY + suv.cameraRoof + b * suv.parked.pitch - a * suv.parked.roll, type);
    hits++;
  }
  assert(hits > 0);
  assert.equal(parkedLift({ ...suv, maxY: -Infinity }, e, eye, 0.61), 0);
  assert.equal(parkedLift({ ...suv, minY: 33, maxY: 35 }, e, eye, 0.61), 0);
  assert.equal(parkedLift({ ...suv, minY: 22, maxY: 24 }, e, eye, 0.61), 0);
}
// A vehicle partway along the sight line can wait while the camera
// rises. A roof at the actual lens can't, even on the first frame.
const block = {
  obb: { cx:0, cz:-3.5, hx:1, hz:1.1, sn:0, cs:1 },
  minY:0, maxY:2.1, cameraRoof:2.1
};
const bus = { edge:true, x:0, z:-3.5, yaw:0, halfWidth:1, half:1.1, cameraRoof:2.1, speed:0 };
const roadTest = { vehicles:[bus], rideHeight:()=>0 };
const cap = 3.8 / 60;
for (const z of [-8, -3.5]) {
  const eye = { x:0, y:1.7, z };
  const a = parkedLift(block, player, eye, width, 0, 0, cap);
  const b = trafficLift(roadTest, player, eye, width, 1/60, 0, 0, cap);
  for (const h of [a,b]) {
    if (z === -8) assert.equal(h, cap);
    else assert(h + eye.y > block.cameraRoof);
  }
}
console.log({ frames, inside, fastest });
assert.equal(inside, 0);
assert(fastest < 7.5);
