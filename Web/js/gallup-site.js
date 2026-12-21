// The three separate play areas are registered to the city's 2026
// spring flight. Metres east and south of Main and Liberty.
// https://a2maps.a2gov.org/a2arcgis/rest/services/CachedAerials/2026Color/MapServer
// https://www.a2gov.org/parks-and-recreation/parks-and-places/gallup-park/
export const liveryYard = [3986,306,43.7,14.4,.413];
export const bridgePlay = [3831.1,482.7,20.5,10.5,.65];
export const riverPlay = [4015,270.4,31.5,15.8,.7];
export const rotaryPlay = [4515.9,664.8,62.8,32.1,-.23];
export const gallupSwings = [3824.3,478.25,.65];
export const gallupPlayAt = (x,z) => {
  if (x<3829 || x>4517 || z<269 || z>666) return null;
  for (const p of [bridgePlay,riverPlay,rotaryPlay]) {
    if (Math.abs(x-p[0])<.25 && Math.abs(z-p[1])<.25) return p;
  }
  return null;
};

// The three play surfaces at Rotary wrap around the existing tree islands.
export const playMats = [
  [4495,665.1,6.05,4.9,-.39,0xbfaa83],
  [4496.5,674.5,4.35,3.3,-.33,0x887761],
  [4502.5,678.15,4.02,3.84,0,0x8b6964],
  [4516.36,656.36,10.24,5.32,-.18,0x696661],
  [4535.4,655.7,6.9,5.77,-.39,0x9c6046],
  [4543.9,648.9,8.02,6.21,-.15,0x86684f],
  [4555.28,650.6,3.75,3.48,0,0x464a46],
  [4554.15,641.36,4.25,2.97,0,0x677951],
  [4013.2,269.52,12.57,5.99,.694,0x467c92],
  [4024.92,275.3,4.68,3.29,.21,0x69939e],
  [3831.42,482.95,10.05,4.635,.631,0x967557]
];

// One former bicycle rack falls inside the east wing. Several surveyed
// benches predate the universally accessible play equipment. Keep them
// by the paths, with a view of the play area and room for a swing arc.
const moves = [
  [4001,312.5,4003.48,319.72,1.17],
  [4542.9,646.6,4547.55,657.1,3.28],
  [4534.9,658.9,4534.36,662.82,3.05],
  [4500.7,663.2,4502.33,661.7,4.43],
  [4512.4,665.6,4513.8,668.85,.06],
  [4013.1,261.6,4015,260.96,.2],
  [4020.2,268.8,4022.3,264.12,-.54],
  [3832.1,480.7,3835.94,478.35,-.78]
];
export function gallupFixture(x,z) {
  if (x>3800 && x<4560 && z>255 && z<690) return moves.find(p=>Math.abs(x-p[0])<.12 && Math.abs(z-p[1])<.12);
}
