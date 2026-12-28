// Geometry and controller checks shared by the walkable U-M buildings.
// Use the real city survey, terrain, people and doors on every quality tier.
import assert from 'node:assert/strict';
import { checkTier } from './offline-scene.mjs';

location.search = '?tier=' + checkTier();
globalThis.Path2D = class extends Path2D {
  roundRect() {}
  arc() {}
};
const THREE = await import('three/webgpu');
const { GEO } = await import('../../Web/js/city-geodata.js');
const { buildCampusLandmarks } = await import('../../Web/js/campus-landmarks.js');
const { buildMoreLandmarks, buildWalkIns } = await import('../../Web/js/more-landmarks.js');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { setStreetLife } = await import('../../Web/js/street-life.js');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { TIER } = await import('../../Web/js/device-tier.js');
const { createSeats } = await import('../../Web/js/seats.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

export function visit(key, triangleLimit, { deferred = false } = {}) {
  const colliders = [],
    seats = [],
    specs = [],
    covered = [],
    group = new THREE.Group();
  buildCampusLandmarks(group, colliders, GEO.landmarks);
  buildMoreLandmarks(group, colliders, seats, specs, [], covered);
  const sp = specs.find((s) => s.key === key);
  assert(sp, 'Building missing ' + key);
  const walk = buildWalkIns(group, specs, covered);
  if (deferred) {
    assert(!group.getObjectByName(sp.name), 'Furnished at startup ' + key);
    const { x, y, z } = walk.entrances().find(e => e.key === key).door;
    walk.update(.05, x, y, z, true);
  }
  const hall = group.getObjectByName(sp.name);
  assert(hall?.geometry, 'Missing interior ' + key);
  const attributes = deferred ? ['position', 'color', 'uv'] : ['position', 'normal', 'color', 'uv', 'finish'];
  for (const k of attributes)
    assert(hall.geometry.getAttribute(k).array.every(Number.isFinite), 'Invalid ' + k);
  const triangles = hall.geometry.index.count / 3;
  assert(triangles > 0 && triangles <= triangleLimit, key + ' interior geometry budget ' + triangles);
  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  const p = {
    type: 'person',
    position: point(),
    cameraTargetOffset: point(),
    speed: 0,
    heading: 0,
    chaseDistance: 2,
    chaseHeight: 2,
    grounded: true
  };
  const cm = Object.assign(Object.create(ThirdPersonControllerManager.prototype), {
    walkIns: walk,
    stairAt: walk.stairAt,
    nearColliders: () => colliders,
    rampTop: () => -Infinity,
    isPointOnSidewalk: () => true,
    activeMode: 'person',
    entities: { person: p },
    keys: { forward: 1 },
    groundShadow() {},
    meetOwnCar() {}
  });
  const clear = (x, y, z) => cm.canStandAt(point(x, y, z));
  const height = (x, y, z) => cm.getGroundHeight(x, z, 'person', y);
  const room = (x, y, z) => walk.roomAt(x, y, z)?.shop?.sp === sp;
  const bells = [];
  const tick = (x, y, z) => {
    for (let i = 0; i < 18; i++) walk.update(0.05, x, y, z, true, (k) => bells.push(k));
  };
  setStreetLife('midday');
  const entrances = walk.entrances().filter((e) => e.key === key || sp.otherEntrances?.some((a) => a.key === e.key));
  for (const e of entrances) {
    const { x, y, z, nx, nz, halfWidth } = e.door;
    tick(0, 0, 0);
    bells.length = 0;
    tick(x, y, z);
    assert.deepEqual(bells, [key]);
    assert(walk.followDoor(point(x + nx * 4, y + 2.35, z + nz * 4), point(x, y, z)));
    assert(room(x - nx, y, z - nz), 'No inner landing ' + [key, x, z]);
    assert(clear(x, y, z), 'Blocked door ' + [key, x, z]);
    assert(Math.abs(height(x, y, z) - y) < 0.06, 'Check sill ' + [x, y, z]);
    for (const s of [-1, 1]) {
      const u = halfWidth + 0.2;
      assert(!clear(x + s * nz * u, y, z - s * nx * u), 'Missed jamb ' + [key, x, z]);
    }
    assert(e.arrive && clear(e.arrive.x, groundHeight(e.arrive.x, e.arrive.z), e.arrive.z));
  }
  for (const c of colliders)
    if (c.keepsSurvey && c.solid)
      assert(c.minX < c.maxX && c.minZ < c.maxZ && (c.minY ?? 0) < c.maxY, 'Bad dimensions ' + [c.minX, c.minZ, c.minY]);
  function trace(route, initial, indoor = true) {
    let y = initial;
    for (let i = 1; i < route.length; i++) {
      const [x, z] = route[i - 1],
        [X, Z] = route[i];
      const n = Math.ceil(Math.hypot(X - x, Z - z) / 0.073);
      for (let j = 0; j <= n; j++) {
        const a = x + ((X - x) * j) / n,
          b = z + ((Z - z) * j) / n;
        const v = height(a, y, b);
        assert(Math.abs(y - v) < 0.202, 'Height change ' + [a, b, y, v]);
        y = v;
        assert(clear(a, y, b), 'Obstruction ' + [a, y, b]);
        if (indoor) assert(room(a, y, b), 'Lost room ' + [a, y, b]);
      }
      const eye = point(X - ((X - x) * 3) / (0.073 * n), y + 2.327, Z - ((Z - z) * 3) / (0.073 * n));
      if (indoor) {
        assert(walk.keepIndoors(eye, point(X, y + 1.58, Z), point(X, y, Z)));
        assert(room(eye.x, eye.y, eye.z), 'Escaped camera ' + [X, y, Z, ...eye.toArray()]);
      }
    }
    return y;
  }
  // Start with both feet planted. Run the actual stride integration at
  // different time steps, including a sprint down every staircase.
  function stride(x, y, z, X, Y, Z) {
    for (const sprint of [true, false])
      for (const fps of [25, 60, 120]) {
        p.position.set(x, y, z);
        p.heading = Math.atan2(X - x, Z - z);
        p.speed = p.verticalVel = 0;
        p.grounded = true;
        const floor = (owner, u, v) => owner.personFloor(u, v, true);
        p.rig ??= new PersonRig({ seed: 7, scale: 1 });
        p.rig.soleFloor = (u, v) => floor(cm, u, v);
        p.rig.reset(x, z, p.heading, floor, cm);
        const limit = fps * (3 + Math.hypot(X - x, Z - z) * 1.59);
        for (let i = 0; i < limit; i++) {
          cm.movePerson(p, 1 / fps, sprint);
          // Matching feet alone misses a leg reaching through a flight
          // to the terrain below it. Check the visible body on every frame.
          const pos = p.position;
          p.rig.update(1 / fps, pos.x, pos.z, p.heading, floor, cm);
          const hips = p.rig.pelvisY - cm.personFloor(pos.x, pos.z, true);
          assert(hips > 0.32 && hips < 1.45, 'Lost body on stairs ' + [fps, sprint, ...pos.toArray(), hips]);
          if (Math.hypot(p.position.x - x, p.position.z - z) >= Math.hypot(X - x, Z - z)) break;
        }
        assert(
          Math.hypot(p.position.x - X, p.position.z - Z) < 0.46 && Math.abs(p.position.y - Y) < 0.2,
          'Missed landing ' + [fps, sprint, x, z, X, Y, Z, ...p.position.toArray()]
        );
      }
  }
  function checkSeats() {
    const local = seats.filter((s) => s.indoor && room(s.x, s.y, s.z));
    cm.seats = createSeats({ seats: local });
    p.rig = new PersonRig({ seed: 9.21, scale: 1 });
    for (const s of local) {
      const y = s.baseY;
      if (s.busy?.()) {
        assert(walk.peopleContact(point(s.x, y, s.z)));
        cm.sitDown(s);
        assert(!p.sitting);
        continue;
      }
      let ok = false;
      for (let i = 0; i < 16 && !ok; i++) {
        const a = s.yaw + (i * Math.PI) / 8,
          x = s.x + Math.sin(a) * 1.05,
          z = s.z + Math.cos(a) * 1.05;
        if (!clear(x, y, z) || cm.seats.nearest(x, z, 1.5, y)?.seat !== s || Math.abs(height(x, y, z) - y) > 0.19) continue;
        p.position.set(x, y, z);
        p.heading = a + Math.PI;
        cm.sitDown(s);
        assert(s.taken === p);
        cm.standUp();
        assert(!p.sitting && !s.taken && cm.canStandAt(p.position));
        ok = true;
      }
      assert(ok, 'No approach to ' + [s.x, y, s.z]);
    }
    return local.length;
  }
  function finish() {
    const e = entrances[0].door;
    for (const when of ['midnight', 'midday']) {
      setStreetLife(when);
      tick(e.x, e.y, e.z);
      const busy = sp.people.filter((q) => q.here);
      const life = { hour: when === 'midday' ? 12 : 0 };
      const expected = sp.open(life) ? sp.people.filter((q) => !sp.present || sp.present(q, life)) : [];
      assert.deepEqual(busy, expected);
      for (const q of busy) {
        // A server walks away from the centre of the counter.
        const at = q.roam ? walk.roomAt(q.x, q.y, q.z).shop.folk.find((p) => p.spot === q).rig : q;
        assert(walk.peopleContact(point(at.x, q.y, at.z)));
      }
      checkSeats();
    }
    tick(0, 0, 0);
    assert(!walk.roomAt(e.x - e.nx, e.y, e.z - e.nz).shop.near);
    console.log(sp.name, TIER.name, triangles, 'triangles. Entrances, walking, camera, seats, visitors and return passed.');
  }
  return { sp, cm, walk, group, colliders, seats, point, room, clear, height, tick, entrances, trace, stride, checkSeats, finish };
}
