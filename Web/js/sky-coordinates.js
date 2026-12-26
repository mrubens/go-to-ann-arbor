// Observer and clock shared by the Sun, Moon and star catalogue.
export const LAT = 42.2808, LON = -83.7430;
const RAD = Math.PI / 180;

// Greenwich mean sidereal time (degrees) at a Date's milliseconds
export function siderealDegrees(ms) {
  const d = ms / 864e5 + 2440587.5 - 2451545.0;
  return ((280.46061837 + 360.98564736629 * d) % 360 + 360) % 360;
}

// Altitude and azimuth (degrees; azimuth clockwise from north) of the sun at a moment (ms since 1970)
export function sunPosition(ms) {
  const d = ms / 864e5 + 2440587.5 - 2451545.0; // days since J2000
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const lambda = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = siderealDegrees(ms);
  const h = ((gmst + LON) * RAD - ra);
  const phi = LAT * RAD;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(h));
  const az = Math.atan2(-Math.cos(dec) * Math.sin(h), Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.cos(h) * Math.sin(phi));
  return { alt: alt / RAD, az: ((az / RAD) + 360) % 360 };
}
