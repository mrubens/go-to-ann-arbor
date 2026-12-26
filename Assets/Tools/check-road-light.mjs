// node Assets/Tools/check-road-light.mjs
import assert from 'node:assert/strict';
import { roadLightGrid } from '../../Web/js/road-light.js';

const origin = {
  set(x, y, z) {
    Object.assign(this, { x, y, z });
  }
};
const road = { power: 1, vehicles: [] };
const eye = { x: -675.36, y: 55.4, z: 1248.12 };
const headlight = [0.64, 0.75],
  taillight = [0.62, 0.78];
const car = {
  x: -674.25,
  z: 1251.25,
  _gy: 54,
  _tp: 0,
  _tr: 0,
  _camDistSq: 14,
  _sinY: 0,
  _cosY: 1,
  _lampSpec: { headlight, taillight, zFront: 2.35, zRear: -2.31 },
  _braking: 0,
  _signals: 0
};
for (const n of [128, 192])
  for (const clustered of [true, false]) {
    const grid = roadLightGrid(n, clustered);
    const draw = (...vehicles) => grid.update({ ...road, vehicles }, eye, origin);
    const at = (side, run) => {
      const x = car.x + side * car._cosY + run * car._sinY;
      const z = car.z - side * car._sinY + run * car._cosY;
      const slot = 4 * (Math.floor((x - origin.x) * 2) + n * Math.floor((z - origin.z) * 2));
      return grid.data.slice(slot, slot + 4);
    };
    assert.equal(draw(), false);
    assert.equal(draw({ ...car, air: {} }), false);
    assert.equal(draw({ ...car, curb: true }), false);
    assert.equal(draw({ ...car, onTrail: true }), false);
    assert.equal(draw({ ...car, _camDistSq: 3000 }), false);
    assert.equal(draw({ ...car, _gy: 4 }), false);
    road.power = 0;
    assert.equal(draw(car), false);
    road.power = 1;
    for (let i = 0; i < 16; i++) {
      const yaw = (i * Math.PI) / 8;
      car._sinY = Math.sin(yaw);
      car._cosY = Math.cos(yaw);
      assert(draw(car));
      const steady = at(0.62, -3.5);
      assert(steady[0] > 4 && steady[0] < 42 && steady[1] < 2);
      assert.equal(steady[3], 124);
      assert.equal(at(5, -3.5)[0], 0);
      assert.equal(at(0, 0)[0], 0);
      assert.equal(at(0.6, -8.5)[0], 0);
      if (clustered) assert.equal(at(0.62, 6.5)[0], 0, 'real headlights receive no duplicate wash');
      else {
        const low = at(0.62, 6.5);
        assert(low[0] > 65 && low[0] > low[2] && low[2] > 55, 'low beam missing');
        assert.equal(at(5, 5)[0], 0);
        assert(at(0, 14)[0] > 0);
        draw({ ...car, gap: 3 });
        assert.equal(at(0.6, 9)[0], 0, 'shine through a queue');
        assert(at(0.6, 4.8)[0] > 0);
      }
      draw({ ...car, _braking: 1 });
      assert(at(0.62, -3.5)[0] > steady[0] * 4);
      for (const signals of [1, 2, 3]) {
        draw({ ...car, _signals: signals });
        assert.equal(at(0.6, -3.5)[1] > 4, !!(signals & 1));
        assert.equal(at(-0.6, -3.5)[1] > 4, !!(signals & 2));
      }
      draw({ ...car, _tp: 0.15, _tr: 0.05 });
      assert(Math.abs(at(0.62, -3.5)[3] - 122) <= 1);
      const bridge = { ...car, _gy: 61, _braking: 1 };
      for (const pair of [
        [bridge, car],
        [car, bridge]
      ]) {
        draw(...pair);
        assert.deepEqual(at(0.62, -3.5), steady);
      }
    }
    const plane = new Uint8Array(grid.data);
    const moved = { ...eye, x: eye.x + 0.08, z: eye.z + 0.12 };
    grid.update({ power: 1, vehicles: [car] }, eye, origin);
    plane.set(grid.data);
    grid.update({ power: 1, vehicles: [car] }, moved, origin);
    assert.deepEqual(grid.data, plane, 'grid stays fixed under small head motions');
  }
console.log('Traffic headlamp, brake and indicator pools, queue cutoff, slope and deck checks passed');
