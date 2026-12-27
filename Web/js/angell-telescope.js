// A fixed eyepiece on Angell's observing deck. The scene stays live.
// Point at the *rendered* disc, catalogue stars and carillon clock.
import { Vector3 } from 'three/webgpu';
import { DECK } from './angell-site.js';
import { LAT, LON, siderealDegrees } from './sky-coordinates.js';
import { gameMoment } from './game-clock.js';
import { phaseName } from './moon-sight.js';

const RAD = Math.PI / 180;
const latitude = LAT * RAD;
const stars = [
  ['Pleiades', 56.72, 24.11, 2.46],
  ['Orion’s Belt', 84.05, -1.2, 5.11],
  ['Mizar & Alcor', 201.14, 54.97, 1.13]
];

// The same J2000 equatorial to local rotation as sky-stars.js. Use
// east, up and south axes, including the local hour angle at the date
// chosen in the calendar.
export function starDirection(ms, ra, dec) {
  const h = (siderealDegrees(ms) + LON - ra) * RAD;
  const x = Math.cos(dec * RAD) * Math.cos(h),
    z = Math.sin(dec * RAD);
  return new Vector3(
    -Math.cos(dec * RAD) * Math.sin(h),
    x * Math.cos(latitude) + z * Math.sin(latitude),
    x * Math.sin(latitude) - z * Math.cos(latitude)
  );
}

export function telescope({ x, z }, moon, clock, { night, cover }) {
  const eye = new Vector3(x, DECK + 1.82, z);
  const targets = [];
  const highEnough = (dir) => dir.y > 0.22;
  if (moon?.disc && highEnough(moon.disc.dir) && cover < 0.52) {
    const { dir, radius } = moon.disc;
    targets.push({ name: phaseName(moon.disc), field: (radius / RAD) * 4.55, dir });
  }
  if (night > 0.62 && cover < 0.46) {
    const ms = gameMoment();
    for (const [name, ra, dec, field] of stars) {
      const dir = starDirection(ms, ra, dec);
      if (highEnough(dir)) targets.push({ name, dir, field });
    }
  }
  if (clock) targets.push({ name: 'Burton Tower', dir: new Vector3().subVectors(clock, eye).normalize(), field: 3.56 });
  if (!targets.length) return null;

  let index = 0;
  function point(glass, step) {
    index = (index + step + targets.length) % targets.length;
    const { dir, field, name } = targets[index];
    glass.field = field;
    glass.pitch = Math.asin(dir.y);
    glass.yaw = Math.atan2(dir.x, dir.z);
    glass.root.querySelector('.scope-name').textContent = name;
  }
  return { eye, point, count: targets.length };
}
