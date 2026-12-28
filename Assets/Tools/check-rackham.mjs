// node Assets/Tools/check-rackham.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { visit } from './walk-campus.mjs';
import {
  CENTRE as X,
  FLOOR as F,
  FRONT,
  LOBBY,
  ORIGIN as Z,
  at,
  round,
  aisles,
  frontAisle,
  STAGE,
  BASE,
  LEVEL,
  stagePoint,
  ARCHES,
  BAYS,
  SIDES,
  banks,
  height as rake
} from '../../Web/js/rackham-site.js';
const { projectorAt } = await import('../../Web/js/rackham-slides.js');
const { TRAILS } = await import('../../Web/js/hiking-trails.js');
const { sp, cm, walk, group, seats, point, room, clear, height, tick, trace, stride, finish } = visit('Rackham', 58000, {
  deferred: true
});
const here = ([x, z]) => [X + x, z];
const both = (ps, a = 0, b = a, inside = true) => {
  const path = ps.map(here);
  assert(Math.abs(trace(path, F + a, inside) - F - b) < 0.06);
  assert(Math.abs(trace(path.reverse(), F + b, inside) - F - a) < 0.06);
};
const step = (a, b) => {
  const u = [X + a[0], F + a[1], a[2]],
    v = [X + b[0], F + b[1], b[2]];
  stride(...u, ...v);
  stride(...v, ...u);
};

assert.equal(sp.doors.length, 6);
for (const x of BAYS) {
  tick(X + x, F, FRONT);
  const pair = walk.roomAt(X, F, -109).shop.doors.filter((d) => Math.abs(d.x - X - x) < 0.01);
  assert(pair.length === 2 && pair.every((d) => d.t === 1));
  const outside = height(X + x, F, -93) - F;
  both(
    [
      [x, -93],
      [x, -109]
    ],
    outside,
    0,
    false
  );
}
step([0, height(X, F, -93) - F, -93], [0, 0, -109]);
for (const x of ARCHES)
  both([
    [x, -113],
    [x, -119]
  ]);
for (const s of SIDES) {
  both(
    [
      [0, -113.97],
      [s * 23, -113.97],
      [s * 23, -108.6],
      [s * 14.7, -108.6],
      [s * 14.7, -111.2],
      [0, -111.2]
    ],
    0,
    LEVEL
  );
  step([s * 14.7, 0, -113.97], [s * 23, LEVEL / 2, -113.97]);
  step([s * 23, LEVEL / 2, -108.6], [s * 14.7, LEVEL, -108.6]);
  for (const a of aisles) both([at(s * a, 29.75), at(s * a, 14.85)], 0, rake(14.85));
  both(
    [at(s * frontAisle, 14.85), at(s * frontAisle, 7.25), stagePoint(s, 3.95, 0), [s * 3, Z + 1.27], [0, Z + 1.19]],
    rake(14.85),
    STAGE
  );
  const stage = (r, y) => {
    const [x, z] = stagePoint(s, r, 0);
    return [x, y, z];
  };
  step(stage(7.25, BASE), stage(3.95, STAGE));
}
for (const r of [29.75, 27.19, 14.9, 7.25]) both(round(r, -1.43, 1.43, 107), rake(r));
for (const [x, z] of [
  [0, -132],
  [0, -145],
  [10, -113],
  [-26, -137],
  [8, -150]
]) {
  assert.equal(walk.entranceAt(X + x, z)?.key, 'Rackham', 'Missed the landing from ' + [x, z]);
}
let joins = 0;
for (const t of TRAILS)
  for (let i = 2; i < t.length; i += 2) {
    if (t[i] === 826.9 && t[i + 1] === -93.2) joins++;
    assert(!(Math.abs(t[i] - X) < 16 && t[i + 1] > -111 && t[i + 1] < -96), 'Street walkers in the foyer');
  }
assert(joins >= 2);
assert(!clear(X - 0.74, F + STAGE, Z + 2.74));
assert(!clear(X + 5.55, F + LEVEL, -108.37));
const counts = Array(8).fill(0);
for (const b of banks()) counts[b.section - 1] += b.n;
assert.deepEqual(counts, [66, 107, 81, 123, 170, 174, 170, 149]);
const chairs = group.getObjectByName('Rackham auditorium seats');
assert.equal(
  chairs.count,
  counts.reduce((n, v) => n + v, 0)
);
assert.equal(seats.filter((s) => s.indoor && room(s.x, s.y, s.z)).length, 174);
assert.equal(sp.people.filter((p) => p.book).length, 3);

const atBooth = () => projectorAt(point(X, F, -118), walk);
const projector = atBooth();
assert(projector && !group.getObjectByName('Rackham projection'));
assert.equal(projectorAt(point(X, F + STAGE, Z + 1.6), walk), projector);
for (const p of [point(X, F, -115), point(X + 6, F, -118), point(X, F + LEVEL, -118), point(X, F + BASE, Z + 7)])
  assert(!projectorAt(p, walk));
projector.toggle();
assert.equal(projector.label, 'Stop slides');
walk.update(0.2, X, F, -118, true);
const screen = group.getObjectByName('Rackham projection');
assert(screen.visible && screen.scale.y > 0 && screen.scale.y < 1);
const publishedY = () => screen.matrixWorld.elements[13];
assert.equal(publishedY(), screen.position.y);
const during = publishedY();
projector.toggle();
tick(X, F, -118);
assert(!screen.visible && chairs.material.color.r === 1);
const emitted = [];
const sound = {
  ready: true,
  enabled: true,
  haveListener: true,
  context: {
    state: 'running',
    createBuffer(ch, n, rate) {
      assert(ch === 1 && rate === 24000);
      const a = new Float32Array(n);
      return { getChannelData: () => a };
    }
  },
  acoustics: { shop: { sp } },
  emit(kind, source, opts) {
    assert.equal(kind, 'local');
    assert.equal(source.id, 'projector');
    const data = opts.clip.getChannelData(0);
    assert(data.every((n) => Math.abs(n) < 1) && data.some((n) => Math.abs(n) > 0.1));
    assert(data[0] === 0);
    assert(Math.abs(data.at(-1)) < 0.0001);
    emitted.push(opts.clip);
  }
};
projector.toggle(sound);
for (let i = 0; i < 3; i++) tick(X, F, -118);
assert.equal(screen.scale.y, 1);
assert(publishedY() < during && publishedY() === screen.position.y);
assert.equal(projector.index, 0);
assert(screen.position.y - screen.geometry.parameters.height / 2 > F + STAGE + 2);
assert(chairs.material.color.r < 0.5);
assert.equal(group.getObjectByName(sp.name).material[1].color.r, 1);
assert.equal(emitted.length, 1);
for (let i = 1; i <= 6; i++) {
  sound.enabled = i !== 3;
  const upstairs = i === 5;
  for (let j = 0; j < 160; j++) walk.update(0.05, X, upstairs ? F + LEVEL : F, upstairs ? -111 : -118, true);
  assert.equal(projector.index, i % 6);
  assert.equal(emitted.length, 1 + i - Number(i >= 3) - Number(i >= 5));
  assert.equal(emitted.at(-1), emitted[0]);
}

// Every interactive chair should see all four corners of the screen,
// with the view clear of the two columns that frame the stage.
const { CameraSystem } = await import('../../Web/js/cameras.js');
const { PerspectiveCamera } = await import('three/webgpu');
const noop = () => {};
window.addEventListener = document.addEventListener = noop;
const camera = new PerspectiveCamera(56, 16 / 9);
const cs = new CameraSystem({ style: {}, addEventListener: noop }, cm, camera);
let views = 0;
for (const seat of seats) {
  const v = seat.tableView?.focus;
  if (!v) continue;
  ++views;
  const viewer = { type: 'person', position: point(seat.x, seat.baseY, seat.z), sitting: { seat } };
  cs.currentPos.set(seat.tableView.x, seat.baseY + 1.6, seat.tableView.z);
  cs.currentLookAt.set(X, F + 2, Z + 1);
  camera.position.copy(cs.currentPos);
  camera.lookAt(cs.currentLookAt);
  for (let i = 0; i < 67; i++) assert(cs.updateSwingCam(viewer, 0.05));
  camera.updateMatrixWorld(true);
  const eye = camera.position;
  assert(room(eye.x, eye.y, eye.z));
  for (const s of SIDES)
    for (const k of SIDES) {
      const corner = point(s * 0.5, 0.5 * k, 0).applyMatrix4(screen.matrixWorld);
      for (const side of SIDES) {
        const pillar = point(X + side * 5.12, 0, Z + 0.36);
        const line = corner.clone().sub(eye);
        line.y = 0;
        const delta = pillar.sub(eye);
        delta.y = 0;
        const t = Math.min(1, Math.max(0, delta.dot(line) / line.lengthSq()));
        assert(delta.distanceTo(line.multiplyScalar(t)) > 0.74, 'Obscured screen');
      }
      corner.project(camera);
      assert(Math.abs(corner.x) < 0.94 && Math.abs(corner.y) < 0.94 && corner.z < 1, 'Crop ' + [seat.x, seat.z, corner.x, corner.y]);
    }
  viewer.sitting = null;
  const narrow = camera.fov;
  const prev = camera.quaternion.clone();
  for (let i = 0; i < 32; i++) {
    assert(!cs.updateSwingCam(viewer, 0.05));
    if (cs.seatReturn) {
      camera.position.copy(viewer.position).add(point(0, 1.8, 3));
      camera.lookAt(viewer.position);
      cs.leaveSeatView(0.05);
      assert(prev.angleTo(camera.quaternion) < 0.24, 'Hard camera cut on standing');
      prev.copy(camera.quaternion);
    }
  }
  assert(!cs.seatReturn);
  assert(narrow <= 55 && camera.fov === 56);
}
cs.release();
assert.equal(views, 146);
let retired = 0;
screen.material.map.addEventListener('dispose', () => retired++);
tick(0, 0, 0);
assert.equal(retired, 1);
assert(!sp.projector);
tick(X, F, -118);
assert(atBooth() !== projector && atBooth().label === 'Start slides');
assert(!group.getObjectByName('Rackham projection'));
finish();
