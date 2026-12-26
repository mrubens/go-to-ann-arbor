import { Vector3 } from 'three/webgpu';
import { LAT, LON, siderealDegrees, sunPosition } from './sky-coordinates.js';

const { cos, sin, asin, atan2 } = Math;
const RAD = Math.PI / 180;
const phi = LAT * RAD,
  cp = cos(phi),
  sp = sin(phi);
const slope = 5.1454 * RAD;
const tilt = 1.543 * RAD;

// Ann Arbor in Earth radii. At moonrise the difference between looking
// from the city and looking from the Earth's centre is almost two discs.
const e2 = 0.00669438,
  normal = 1 / Math.sqrt(1 - e2 * sp * sp);
const observer = new Vector3(0, normal * (1 - e2 * sp * sp) + 0.26 / 6378, normal * e2 * sp * cp);

// Short lunar series after P. Schlyter, sections 4–9:
// https://stjarnhimlen.se/comp/ppcomp.html
// Angles in radians, epoch 1999 Dec 31. Keep the largest terms of
// the Sun's perturbation of the orbit. No request or table of dates.
export function lunarOrbit(ms) {
  const d = (ms - Date.UTC(1999, 11, 31) + 69000) / 864e5;
  const node = (125.1228 - 0.0529538083 * d) * RAD;
  const peri = (318.0634 + 0.1643573223 * d) * RAD;
  const M = (115.3654 + 13.0649929509 * d) * RAD;
  const earth = (356.047 + 0.9856002585 * d) * RAD;
  const F = peri + M;
  const D = node + F - earth - (282.9404 + 0.0000470935 * d) * RAD;
  const e = 0.0549;
  let E = M;
  for (let i = 0; i < 3; i++) E -= (E - e * sin(E) - M) / (1 - e * cos(E));
  const u = peri + atan2(Math.sqrt(1 - e * e) * sin(E), cos(E) - e);
  const lon =
    node +
    atan2(sin(u) * cos(slope), cos(u)) +
    RAD *
      (-0.186 * sin(earth) +
        0.658 * sin(2 * D) -
        1.274 * sin(M - 2 * D) +
        0.053 * sin(M + 2 * D) -
        0.059 * sin(2 * M - 2 * D) -
        0.057 * sin(M - 2 * D + earth) -
        0.031 * sin(M + earth) +
        0.041 * sin(M - earth) +
        0.046 * sin(2 * D - earth) -
        0.035 * sin(D) -
        0.015 * sin(2 * F - 2 * D) +
        0.011 * sin(M - 4 * D));
  const lat =
    asin(sin(u) * sin(slope)) +
    RAD *
      (0.033 * sin(F + 2 * D) -
        0.173 * sin(F - 2 * D) +
        0.017 * sin(F + 2 * M) -
        0.046 * sin(M + F - 2 * D) -
        0.055 * sin(M - F - 2 * D));
  const r = 60.2666 * (1 - e * cos(E)) - 0.46 * cos(2 * D) - 0.58 * cos(M - 2 * D);
  const eps = (23.4393 - 0.0000003563 * d) * RAD;
  const L = (siderealDegrees(ms) + LON) * RAD;
  const c = cos(L),
    s = sin(L);
  // Ecliptic of date -> equator -> the game's east, up, south axes.
  function local(x, y, z) {
    const yEq = y * cos(eps) - z * sin(eps),
      zEq = z * cos(eps) + y * sin(eps);
    const meridian = c * x + s * yEq;
    return new Vector3(c * yEq - s * x, meridian * cp + sp * zEq, meridian * sp - cp * zEq);
  }
  const displacement = local(r * cos(lat) * cos(lon), r * cos(lat) * sin(lon), r * sin(lat)).sub(observer);
  const range = displacement.length();
  const dir = displacement.multiplyScalar(1 / range);
  const { alt, az } = sunPosition(ms);
  const sun = new Vector3(cos(alt * RAD) * sin(az * RAD), sin(alt * RAD), -cos(alt * RAD) * cos(az * RAD));
  sun.addScaledVector(dir, -range / 23455).normalize();

  // The surface turns at the mean rate while the real Moon speeds up
  // and slows down. This shifts the visible terrain at the limbs. Keep
  // the spin pole tilted slightly away from the orbit's pole.
  const pole = local(-sin(node) * sin(tilt), cos(node) * sin(tilt), cos(tilt));
  const zero = local(-cos(node), -sin(node), 0).applyAxisAngle(pole, F);
  const east = new Vector3().crossVectors(pole, zero);
  return { dir, pole, zero, east, sun, lit: (1 - dir.dot(sun)) / 2, radius: asin(1737.4 / (6378.137 * range)) };
}
