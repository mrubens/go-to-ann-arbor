import * as THREE from 'three/webgpu';
import { fitPole } from './tree-contact.js';

// Keep only the profile on standing lamps. Build the tyre contacts on
// impact, in the same world coordinates as the original instances.
// Rows are height above the terrain and radius, in metres.
const plinth = [[.06,.217], [.24,.217], [.37,.15], [1.05,.15], [1.23,.095], [2.5,.08]];
const single = [...plinth, [3.64,.063], [3.83,.135], [4.02,.23]];
const twin = [...plinth, [4.15,.063], [4.47,.126], [4.90,.045]];
const cobra = Array.from({ length: 8 }, (_, i) => [.1 + 1.2*i,.12]);
const park = [[0,.2], [.7,.15], [.8,.085], [2.25,.07], [3.8,.055], [3.95,.13], [4.17,.27]];
const walk = [[0,.065], [1.05,.095], [1.4,.11], [2.52,.065], [2.75,.23], [2.96,.23], [3.3,.065]];

export const lampBodies = {
  single: { height: 4.25, trunk: .15, profile: single, fall: tipLamp },
  twin: { height: 5.07, trunk: .15, profile: twin, fall: tipLamp },
  cobra: { height: 8.5, trunk: .12, profile: cobra, fall: tipLamp },
  park: { height: 4.44, trunk: .17, profile: park, fall: tipLamp },
  walk: { height: 3.3, trunk: .065, profile: walk, fall: tipLamp }
};

// Once the mounting yields, the bumper can push the foot forward
// while the pole tips. Spend the breakaway energy first, then share
// the remaining normal momentum with the post. These are effective
// masses in kg for the two sizes of street furniture.
export function breakLamp(lamp, speed, give, mass) {
  const load = lamp.profile === cobra ? 210 : 120;
  const exit = Math.sqrt(Math.max(0, speed * speed - give * give)) * mass / (mass + load);
  lamp.spin = Math.min(7, 1.6 + 1.65 * speed / lamp.height);
  // The mounting drags along the pavement as the shaft comes down.
  // Match speed at bumper height, limiting travel on very fast hits.
  lamp.travel = Math.min(.36 * lamp.height, Math.max(0, exit / lamp.spin - .36));
  return Math.min(exit, (lamp.travel + .36) * lamp.spin);
}

function tipLamp(floor) {
  const { x, z, g, parts, profile } = this;
  let yaw = 0;
  const point = (h, r, w = 0) => Object.assign(
    new THREE.Vector3(x + w * Math.cos(yaw), g + h, z - w * Math.sin(yaw)), { r });
  const stem = profile.map(([h, r]) => point(h, r));
  let arm = null;
  if (profile === twin) {
    // The bulbs are on opposite sides of a narrow iron brace.
    const m = new THREE.Matrix4();
    parts[0].getMatrixAt(parts[1], m);
    yaw = Math.atan2(-m.elements[2], m.elements[0]);
    arm = [point(4.86,.21,-.48), point(4.5,.04,-.48), point(4.5,.04,.48), point(4.86,.21,.48)];
  } else if (profile === cobra && this.arm) {
    yaw = Math.atan2(z - this.arm.z, this.arm.x - x);
    arm = [point(8.2,.12), point(8.2,.045,2.05), point(8.2,.29,2.72)];
  }
  const travel = this.travel || 0;
  const log = fitPole(this, stem, (a, b) => floor(a + this.dx * travel, b + this.dz * travel), arm, yaw);
  if (log) {
    log.travel = travel;
    log.width = profile === walk ? .23 : .22;
    log.reach = this.height * Math.sin(log.rest);
  }
  return log;
}
