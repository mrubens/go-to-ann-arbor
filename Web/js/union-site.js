// The 1919 shell and the present-day interior share these cuts. The
// north entrance is a flight below the State Street side.
export const EAST = { x: 602.52, z: 492.55, nx: 1, nz: 0 },
  NORTH = { x: 568, z: 454.4, nx: 0, nz: -1 };
export const LEVEL = 41.3,
  PLAZA = 39.34;
export const COURT = { x: 554, z: 481, X: 580, Z: 505 };
export const HALL = { left: 563, right: 573, near: 488.75, far: 496.35 };

// The two halves of the ground floor cut from the surveyed outline.
// Keep the ordinary, raised mass of the building above the passage.
export function unionWings(edges) {
  const { left, right, near, far } = HALL;
  const { x, z, X, Z } = COURT;
  const state = edges.find((e) => e.ax > 600 && e.az <= near && e.az + e.L * e.tz >= far);
  const plaza = edges.find((e) => e.az < 461 && e.ax < left && e.ax + e.L * e.tx > right);
  if (!state || !plaza) throw new Error('Michigan Union entrances missing from outline');
  const gap = new Map([
    [state, [(near - state.az) / state.tz, (far - state.az) / state.tz]],
    [plaza, [(left - plaza.ax) / plaza.tx, (right - plaza.ax) / plaza.tx]]
  ]);
  // From the far jamb to the next near jamb, clockwise on the outside.
  function arc(a, b) {
    const at = (e, u) => [e.ax + e.tx * u, e.az + e.tz * u];
    const pts = at(a, gap.get(a)[1]);
    for (let i = edges.indexOf(a); edges[i] !== b; i = (i + 1) % edges.length) pts.push(...at(edges[i], edges[i].L));
    return pts.concat(at(b, gap.get(b)[0]));
  }
  const wings = [
    arc(state, plaza).concat(left, z, x, z, x, Z, X, Z, X, far),
    arc(plaza, state).concat(X, near, X, z, right, z)
  ];
  return { gap, wings };
}
