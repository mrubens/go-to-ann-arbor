// Bandemer • city course plan (Terry Calhoun & Don Pumo, 2007)
// https://www.a2gov.org/media/04cc3gyn/bandemer_disc_golf_map.jpg
// The three disc golf points in the city's park amenities survey are by
// the lot. Remaining locations are estimates from the plan registered to
// the B2B bends, trails, clearings and visible pads on the city orthophoto.
// Metres east and south. First three columns are red, white, blue.
export const TEES = [
  { name: 'Red', color: 0xd83e30 },
  { name: 'White', color: 0xf4f1df },
  { name: 'Blue', color: 0x2063ba }
];

export const BANDEMER = [
  [[292.7, -2339.7], [287.4, -2358], [299.8, -2371], [323, -2289]],
  [[343, -2288.7], [313, -2299.1], [332, -2319], [331, -2243]],
  [[340, -2127], [346, -2140], [343, -2155], [332, -2075]],
  [[356, -2072], [346, -2056], [334, -2063], [410, -2056]],
  [[397, -2107], [401, -2089], [377, -2085], [395, -2169]],
  [[430, -2129], [414, -2155], [414, -2172], [418, -2077]],
  [[491, -2282], [496, -2262], [503, -2250], [419, -2306]],
  [[411, -2315], [423, -2334], [398, -2356], [356, -2274]],
  [[349, -2302], [361, -2296], [380, -2305], [320, -2356]]
].map(([red, white, blue, pin], i) => ({ number: i + 1, tees: [red, white, blue], pin }));

// Shared by the wirework and the flight's contact test.
export const BASKET = { tray: .34, rim: .81, floor: .62, top: 1.37, chains: .265 };
export const teeAngle = ([x,z], pin) => Math.atan2(pin[0]-x, z-pin[1]);
export const teePads = BANDEMER.flatMap(h => h.tees.map(t => [...t, 1.58, 3.12, teeAngle(t, h.pin)]));
export const BOARD = [300.3, -2374.2];

// Secondary arrivals on foot. Keep the main landmark at the board.
export const jumpBike = { kind:'bmx', hex:0xea6127, x:347, z:-1975.65, yaw:Math.atan2(1,.056), y:0 };
export const southBandemer = [
  { names:['Bandemer Dirt Jumps','Dirt Jumps','Bandemer BMX','BMX Jumps'], x:345.9, z:-1974.8, heading:jumpBike.yaw },
  { names:['Beal Community Boathouse','Ann Arbor Rowing Club','Bandemer Boathouse','Boathouse'],
    x:297.2, z:-1867, heading:Math.atan2(-7.4,-17) }
];
export const feet = m => Math.round(m / .3048);
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Keep the throwing alleys open through the generated understory. Leave
// trunks along the edges and between lines, including the island on 8.
// The little aprons give the player room to stand and the camera to turn.
const clearings = [[...BOARD, 5.3]], lanes = [];
for (const { tees, pin, number } of BANDEMER) {
  clearings.push([...pin, 4.3]);
  for (const [i, [x, z]] of tees.entries()) {
    const dx = pin[0] - x, dz = pin[1] - z;
    // Leave room behind a player as well. The chase camera sits
    // another three metres back, under the low branches on seven.
    clearings.push([x, z, 4.8], [x-3*dx/Math.hypot(dx,dz), z-3*dz/Math.hypot(dx,dz), 3.35]);
    lanes.push({ x, z, dx, dz, length2: dx * dx + dz * dz,
      width: number === 7 ? 6.5 : i === 0 ? 3.6 : 2.45 });
  }
}
export function onFairway(x, z, margin = 0) {
  if (x < 275 || x > 518 || z < -2387 || z > -2042 || (z > -2232 && z < -2184)) return false;
  for (const [cx, cz, r] of clearings) {
    if ((cx - x) ** 2 + (cz - z) ** 2 < (r + margin) ** 2) return true;
  }
  for (const l of lanes) {
    const a = x - l.x, b = z - l.z, t = a * l.dx + b * l.dz;
    if (t >= 0 && t <= l.length2 && (a * l.dz - b * l.dx) ** 2 < (l.width + margin) ** 2 * l.length2) return true;
  }
  return false;
}

// The B2B and the two fairways along it share the same opening
// in the canopy layer. Restore the thin line of trunks between them
// and the edge of the wood on the opposite side of each fairway.
export const bandemerEdges = [
  [285,-2346], [289,-2335], [293,-2329], [296,-2322], [301,-2312], [302,-2306], [307,-2297], [314,-2292],
  [304,-2366], [310,-2356], [311,-2348], [314,-2343], [318,-2338], [319,-2331], [322,-2324], [325,-2317],
  [337,-2153], [336,-2145], [334,-2137], [333,-2125], [331,-2117], [328,-2106], [326,-2099], [322,-2089],
  [350,-2150], [355,-2145], [350,-2135], [348,-2123], [349,-2115], [344,-2106], [343,-2096], [342,-2085]
];

// The blue tee on six runs straight through the city's bin point.
export function bandemerBin(x,z) {
  return Math.hypot(x-414.3,z+2165)<.15 ? [414.3,-2165,408.8,-2171,5.94] : null;
}

// Any of the 27 pads can begin a round. The map at the path entrance
// also starts a round from the short (red) tees.
export function discTeeAt(x, z) {
  if (x < 275 || x > 518 || z < -2382 || z > -2047) return null;
  let best = null, reach = 3.4;
  const here = [x, z];
  for (const [hole, h] of BANDEMER.entries()) {
    for (const [tee, pos] of h.tees.entries()) {
      const d = distance(here, pos);
      if (d < reach) { reach = d; best = { hole, tee }; }
    }
  }
  if (distance(BOARD, here) < Math.min(3.6, reach)) return { hole: 0, tee: 0 };
  return best;
}
