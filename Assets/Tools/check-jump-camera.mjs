// node Assets/Tools/check-jump-camera.mjs
import assert from 'node:assert/strict';
import { noop } from './offline-scene.mjs';

const THREE = await import('three/webgpu');
const { CameraSystem } = await import('../../Web/js/cameras.js');
window.addEventListener = document.addEventListener = noop;
globalThis.__menorahWatch?.unref();

let frames = 0,
  minSize = 1,
  fastest = 0;
function jump({ fps, speed, table, reverse, view, blocker, cancel }) {
  const yaw = reverse ? -1.19 : 0;
  const car = {
    type: 'car',
    speed: reverse ? -speed : speed,
    heading: yaw,
    position: new THREE.Vector3(0, 120, 0),
    chaseDistance: 6,
    chaseHeight: 2,
    cameraTargetOffset: new THREE.Vector3(0, 1, 0),
    chassisPivot: new THREE.Object3D(),
    cockpit: { layout: { eye: new THREE.Vector3(0.37, 1.17, 0.2) } }
  };
  const cm = {
    getActiveEntity: () => car,
    nearColliders: () => (blocker ? [blocker] : []),
    getGroundHeight: () => 120
  };
  const cam = new THREE.PerspectiveCamera(56, 16 / 9);
  const system = new CameraSystem({ style: {}, addEventListener: noop }, cm, cam);
  const scores = [];
  system.onJumpStats = (s) => scores.push(s);
  system.setCameraPreset(view, true);
  if (view === 'pov') system.onResize(390, 844, true);
  const dt = 1 / fps;
  // Use each end of the road speed range and both profiles in speed-humps.js.
  const lift = (speed - 11) * 0.34 * (table ? 1.15 : 1) + 0.9;
  const flight = (2 * lift) / 9.8;
  const unit = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const look = cam.quaternion.clone();
  const eye = new THREE.Vector3(),
    c = new THREE.Vector3();
  const widths = [];
  let last = false,
    seen = false,
    returned = 0,
    landed = 0,
    rail = false;
  for (let i = -5; i / fps < flight + 1.25; i++) {
    const t = i / fps;
    car.airborne = t > 0 && t < flight;
    car.flightTime = car.airborne ? t : 0;
    car.vy = car.airborne ? lift - 9.8 * t : 0;
    car.position.copy(unit).multiplyScalar(car.speed * t);
    car.position.y = 120 + (car.airborne ? lift * t - 4.9 * t * t : 0);
    if (!landed && t >= flight) landed = car.position.lengthSq() - 120 * 120;
    car.chassisPivot.position.copy(car.position);
    system.update(dt, (i + 6) * dt);
    cam.updateMatrixWorld();
    assert(cam.position.toArray().every(Number.isFinite));
    if (system.jumpCam) {
      seen = true;
      assert(!cm.viewInside);
      if (system.jumpCam.rail) {
        rail = true;
        if (blocker) assert(cam.position.y > blocker.maxY + 0.5);
      }
      if (last) {
        if (system.jumpCam.rail) fastest = Math.max(fastest, ((cam.quaternion.angleTo(look) * 180) / Math.PI) * fps);
        assert(cam.position.distanceTo(eye) < speed * dt);
      }
      look.copy(cam.quaternion);
      eye.copy(cam.position);
      if (!blocker) {
        c.copy(car.position);
        c.y += 0.6;
        c.project(cam);
        assert(Math.abs(c.x) < 0.24 && Math.abs(c.y) < 0.23, 'keep the car near centre');
        let x1 = Infinity,
          x2 = -Infinity;
        for (const side of [-1, 1])
          for (const end of [-2.2, 2.2]) {
            c.copy(car.position).addScaledVector(unit, end);
            c.x += unit.z * side;
            c.z -= unit.x * side;
            const x = c.project(cam).x;
            x1 = Math.min(x1, x);
            x2 = Math.max(x2, x);
          }
        widths.push(0.5 * (x2 - x1));
      }
      frames++;
      last = true;
    } else {
      if (seen && !returned) {
        returned = t;
        assert.equal(cm.viewInside, view === 'pov');
        assert(cam.position.distanceTo(car.position) < 22, 'back at driving distance in one frame');
        if (cancel) {
          system.resetForTeleport();
          car.position.set(0, 120, 0);
          car.airborne = false;
          for (let j = 0; j < 2 * fps; j++) system.update(dt, (i + 7 + j) * dt);
          assert.equal(scores.length, 0, 'discard a flight interrupted by teleport');
          system.release();
          return;
        }
      }
      last = false;
    }
  }
  assert(seen && returned > flight / 2 && returned < flight - 0.42);
  assert.equal(rail, !blocker || blocker.maxY < 160);
  if (!blocker) {
    widths.sort((a, b) => a - b);
    minSize = Math.min(minSize, widths[0]);
    assert(widths[0] > 0.064 && widths[widths.length >> 1] > 0.145 && widths.at(-1) < 0.29);
  }
  assert.equal(scores.length, 1);
  const [s] = scores;
  assert(Math.abs(s.distanceFt - Math.sqrt(landed) * 3.281) < 0.02, 'stop counting distance at touchdown');
  assert(Math.abs(s.heightFt - ((lift * lift) / 19.6) * 3.281) < 0.05);
  assert(Math.abs(s.air - flight) <= dt + 0.00001);
  system.release();
}

for (const fps of [20, 30, 60, 120])
  for (const speed of [67, 75, 94, 117])
    for (const table of [true, false])
      for (const view of ['chase', 'pov']) {
        jump({ fps, speed, table, reverse: fps === 20 || fps === 120, view });
      }
// A roof cuts across the start of the moving camera's path but leaves the
// centre camera clear. A separate test leaves the area before touchdown.
const common = { fps: 30, speed: 75, table: true, view: 'chase' };
jump({ ...common, blocker: { minX: 25.6, maxX: 27, minY: 150, maxY: 158, minZ: 127, maxZ: 147 } });
jump({ ...common, blocker: { minX: 25.6, maxX: 27, minY: 150, maxY: 188, minZ: 127, maxZ: 147 } });
jump({ ...common, cancel: true });
assert(fastest < 55);
console.log(
  `Long jumps: ${frames} frames, minimum width ${(minSize * 100).toFixed(1)}%, fastest travelling pan ${fastest.toFixed(1)} degrees/s`
);
