import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { workCounter } = await import('../../Web/js/counter-staff.js');
const { H0, D0, staffSpan } = await import('../../Web/js/shop-kit-core.js');
const { shopKit, kitVariants, KIT_NAMES } = await import('../../Web/js/shop-kits.js');

let trips = 0,
  stations = 0,
  clerks = 0,
  sales = 0,
  stances = 0;
for (const type of KIT_NAMES) {
  for (let i = 0; i < kitVariants(type); i++) {
    const name = type + (i ? '~' + i : '');
    const { spots } = shopKit(name);
    for (const [halfW, depth] of [
      [H0, D0],
      [2.4, 3.5],
      [4.3, 8],
      [2.6, 6]
    ]) {
      const aisles = spots.map((sp) => ({
        x: sp.x + sp.ax * (halfW - H0),
        z: sp.z + sp.az * (depth - D0),
        width: sp.roam ? staffSpan(sp, spots, halfW, depth) : 0,
        sp
      }));
      for (const a of aisles) {
        if (!a.sp.roam) continue;
        const { sp, x, z, width } = a;
        stations++;
        if (!width) continue;
        assert(width <= sp.roam * 2 + 1e-5);
        // Check all combinations of endpoints, including when two clerks close in.
        for (const offset of [-width / 2, 0, width / 2]) {
          const px = x + sp.fz * offset,
            pz = z - sp.fx * offset;
          assert(Math.abs(px) < halfW - 0.25 && pz > 0.25 && pz < depth - 0.25, name + ' at a wall');
          for (const b of aisles) {
            if (a === b) continue;
            for (const other of [-b.width / 2, 0, b.width / 2]) {
              const d = Math.hypot(px - b.x - b.sp.fz * other, pz - b.z + b.sp.fx * other);
              assert(d >= Math.min(0.54, Math.hypot(x - b.x, z - b.z)) - 0.001, name + ' staff overlap');
            }
          }
        }
        if (halfW !== H0) continue;
        const rig = new PersonRig({ seed: 13.713 + clerks, scale: 0.95, female: !!(clerks % 2) });
        const spot = {
          ...sp,
          x: x + 17,
          z: z - 481,
          y: 22.3,
          yaw: Math.atan2(sp.fx, sp.fz),
          rx: sp.fz,
          rz: -sp.fx,
          roam: width
        };
        const person = { spot, phase: 0.32, rig };
        const previous = [null, null];
        let swing = false;
        for (let f = 0; f < 360; f++) {
          const w = workCounter(person, 1 / 30, f / 30);
          assert(rig.pose.every(Number.isFinite), name + ' invalid pose');
          assert(Math.abs(w.offset) <= width / 2 + 0.001);
          if (w.rest > 0.7) assert(Math.cos(spot.yaw - rig.yaw) > 0.97);
          for (const [side, foot] of rig.feet.entries()) {
            if (foot.swing) swing = true;
            if (!foot.swing && foot.contact > 0.9) {
              const p = previous[side];
              if (p) {
                assert(Math.hypot(p.x - foot.px, p.z - foot.pz) < 0.02, name + ' planted foot moved');
                stances++;
              }
              previous[side] = { x: foot.px, z: foot.pz };
            } else previous[side] = null;
          }
        }
        assert(swing && person.walk.stops >= 2, name + ' failed to take steps');
        trips += person.walk.stops;
        if (sp.h == null) sales++;
        clerks++;
      }
    }
  }
}
assert(sales > 0 && clerks > 40 && stances > 1000);
console.log({ stations, clerks, sales, trips, stances });
