// Fan of mist behind each rear tyre on a wet street. Share the skid
// renderer with the player. Follow the contact patches even on a bridge.
import { MathUtils } from 'three/webgpu';
import { BODY_SPECS } from './cars.js';
import { groundNear } from './terrain.js';

const smooth = MathUtils.smoothstep;
const reach = 40;
export function createTrafficSpray(beginPuff, random, height = groundNear) {
  // Keep fractional drops with each axle across frame rates and lane
  // changes. A hard cap keeps a queue from recycling the player's effects.
  const wakes = new WeakMap(),
    nearest = Array(5),
    range = new Float32Array(5);
  return function spray(dt, cars, eye, wet) {
    if (!cars || wet <= 0.3 || dt <= 0) return false;
    range.fill(reach ** 2);
    let n = 0;
    for (const v of cars) {
      if (!v.edge || v.air || v.moto || v.rider || !Number.isFinite(v._gy) || !(v.speed > 6)) continue;
      const d2 = (v.x - eye.x) ** 2 + (v.z - eye.z) ** 2 + (v._gy - eye.y) ** 2;
      if (!(d2 < range[4]) || !BODY_SPECS[v.bodyType]?.wheelZ) continue;
      let i = 4;
      while (i > 0 && d2 < range[i - 1]) {
        range[i] = range[i - 1];
        nearest[i] = nearest[i - 1];
        i--;
      }
      nearest[i] = v;
      range[i] = d2;
      n = Math.min(5, n + 1);
    }
    let added = false;
    for (let i = 0; i < n; i++) {
      const v = nearest[i],
        spec = BODY_SPECS[v.bodyType],
        speed = Math.min(42, v.speed);
      const haze = (1 - smooth(range[i], 14 ** 2, reach ** 2)) * smooth(wet, 0.3, 0.93) * smooth(speed, 6, 15);
      if (haze < 0.015) continue;
      let w = wakes.get(v);
      if (!w) {
        w = { phase: random(), side: 1 };
        wakes.set(v, w);
      }
      // Stagger the two wheels. At low refresh rates distribute births
      // along the distance travelled instead of stacking them at one point.
      const count = dt * (13 + 18 * haze);
      w.phase += count;
      if (w.phase < 1) continue;
      const yaw = v.yaw + v.yawOffset,
        sn = Math.sin(yaw),
        cs = Math.cos(yaw);
      while (w.phase >= 1) {
        w.phase--;
        const side = w.side;
        w.side = -side;
        const back = spec.wheelZ + 0.18 + (speed * dt * w.phase) / count;
        const x = v.x + side * spec.wheelX * cs - back * sn;
        const z = v.z - side * spec.wheelX * sn - back * cs;
        const y = height(x, z, v._gy);
        if (Math.abs(y - v._gy) > 0.8) continue;
        const p = beginPuff();
        p.spray = true;
        p.x = x;
        p.y = y + 0.065;
        p.z = z;
        const along = speed * (0.42 + random() * 0.21),
          out = side * (0.51 + random() * 0.78);
        p.vx = along * sn + out * cs;
        p.vz = along * cs - out * sn;
        p.vy = 0.12 + random() * 0.42 + along * (v._tp || 0);
        p.r = 0.31 + random() * 0.26;
        p.grow = 2.05;
        p.age = 0;
        p.life = 0.4 + random() * 0.27;
        p.k = (0.56 + random() * 0.16) * Math.sqrt(haze);
        added = true;
      }
    }
    return added;
  };
}
