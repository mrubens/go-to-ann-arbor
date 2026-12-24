// Flat east / south metres about Main and Liberty. These are the surveyed
// playground, court and Pauline drive, shared by the render and placement
// passes. The 2026 orthophoto shows the accessible bays on the spur, cars
// only on the outside of the loop and two tables south of Nature Play.
// https://www.a2gov.org/media/l0sbsppp/rfp_24-56_plans.pdf#page=7
import { bleacherPads, infieldEdges, standApproach } from './allmendinger-fields.js';

// Keep grass out of the clay, concrete landings and shelter floor.
// Each pad is specified by the two ends of its centre line and width.
function padOutline([a,b,c,d,w]) {
  const f = .5*w/Math.hypot(c-a,d-b), x = (b-d)*f, z = (c-a)*f;
  return [a+x,b+z, c+x,d+z, c-x,d-z, a-x,b-z];
}
export const concretePads = [...bleacherPads.map(padOutline), [
  -602.29,1304.52, -590.88,1303.95, -590.03,1318.84, -592.87,1319.96,
  -595.77,1320.53, -598.62,1320.32, -601.53,1319.34,
]];
export const parkSurfaces = [...infieldEdges, ...concretePads];

export const onHutchins = (x,z) => Math.abs(x+686)<1 && Math.abs(z-1298)<1;
export const greenCourt = (x,z) => Math.abs(x+565.5)<.5 && Math.abs(z-1297)<.5;
export const paulineLoop = ring => Math.abs(ring[0].x+605.7)<.5 && Math.abs(ring[0].z-1295.1)<.5;
// Parallel to the outside of the one-way loop. The accessible spur
// needs to stay clear of the game's automatic perpendicular stall rows.
export const paulineBays = [
  { x:-600.2, z:1293.55, yaw:1.57 },
  { x:-591.94, z:1292.8, yaw:1.83 },
  { x:-576.73, z:1274.52, yaw:2.86 },
];

export function groveTree(t) {
  if (t.x < -709 || t.x > -573 || t.z < 1258 || t.z > 1319) return true;
  // Earlier inventory points now in the regraded loop and access aisle.
  if (t.x === -581.5 && t.z === 1290.5 || t.x === -608 && t.z === 1285) return false;
  // Close-grown oaks in the Hutchins grove keep their surveyed heights.
  // The extra-wide model for an isolated street tree crowds the footpaths.
  if (t.surveyedPark && t.x <= -654 && t.height && !t.spread) t.spread = Math.min(12.6, t.height*.56);
  return true;
}

// Move the amenity itself (seat, occupant, collision and shadow together).
// A few older points land inside the new play strip or against a trunk.
const moved = [
  [-689.7,1310.6, -694.07,1313.48,3.07], // bench facing the stump trail
  [-674.2,1314.7, -672.52,1314.89,5.71], // picnic table south of the slides
  [-662.9,1304.7, -665.82,1302.21,.68],  // accessible picnic place north of the sand
  [-665.6,1303, -663.9,1301.95,.62],
  [-688.2,1295.4, -685.7,1294.56,.32],
  [-706.6,1318.8, -705.38,1318.73,1.11],
  [-691.7,1281.4, -692.43,1281.99,5.25], // bin on the verge by the play area
  [-601.1,1318.6, -602.18,1320.44,3.31],
  [-595.8,1320.1, -595.8,1319.29,6.14], // fountain on the projecting part of the apron
  [-590.8,1318.5, -589.42,1317.08,3.15],
  [-560.9,1339.7, -561.53,1338.25,3.95], // waste bin by the east bench
];
export function parkSeat(x,z) {
  if (x < -708 || x > -560 || z < 1281 || z > 1340) return null;
  return moved.find(([a,b]) => Math.abs(a-x)<.13 && Math.abs(b-z)<.13);
}

// The path widens at the shelter and bends around the drinking fountain.
// Keep the junctions with the park and bleacher walks in the shared network.
// Sheet 7, https://www.a2gov.org/media/l0sbsppp/rfp_24-56_plans.pdf
export function allmendingerWalk(t) {
  if (t[2] === -705.3 && t[3] === 1258.7 && t.at(-2) === -601.7 && t.at(-1) === 1316.3) {
    return [2,2, -705.3,1258.7, -703.2,1269, -692.7,1279.6, -672.2,1294.5,
      -662.9,1299.61, -659.2,1301.52, -655.86,1303.03, -652.8,1303.79,
      -645.4,1305.28, -635.2,1307.16, -631.17,1308.32, -627.88,1310.14, -626.1,1311.84,
      -624,1313.27, -620.82,1314.71, -617.5,1315.4, -612,1316.98,
      -608.3,1318, -605.96,1317.45, -602,1316.14];
  }
  if (t[2] === -608.3 && t[3] === 1318 && t.at(-2) === -553.4 && t.at(-1) === 1296) {
    return [0,1.8, -608.3,1318, -604.74,1318.15, -601.28,1319.13,
      -598.98,1320.24, -597.67,1320.78, -596.22,1321.04, -594.7,1320.98,
      -593.32,1320.65, -590.24,1319.35, -588.92,1319.14, -587.65,1319.4,
      -586.48,1320.1, -585.12,1321.94, -583.7,1323.5, -581.9,1324.2,
      -572.8,1324.2, -569.83,1323.84, -568,1322.7, -565.5,1320.4, -564,1317.9,
      -563.4,1310.2, -554.16,1310, -554.4,1296, -553.4,1296];
  }
  return standApproach(t);
}

// The crawl-through in the north sand hollow. The dog's lead is short:
// send a walking handler round the nearer side before the dog enters it.
export const hollowLog = {x:-666.42, z:1306.64, half:1.08};
export function besideLog(pos,pet,goal) {
  const {x,z,half} = hollowLog;
  const u = pos.x-x, v = pos.z-z, w = pet.z-z;
  if (Math.abs(u)>2.5 || Math.abs(v)>4.6 || Math.abs(pet.x-x)>1.33 || Math.abs(w)>4.5 ||
      (v>half+.36 && w>half+.36) || (v<-half-.36 && w<-half-.36)) return false;
  goal.x = x + (u<0?-1:1)*1.56;
  const direction = Math.sign(w-v) || 1;
  goal.z = z + (Math.abs(u)<1.4 && Math.abs(v)>half ? Math.sign(v)*(half+.5)
    : direction * Math.min(half+.55, Math.max(0, direction*w)));
  return true;
}
