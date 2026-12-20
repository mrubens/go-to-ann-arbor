// Flat east / south metres about Main and Liberty. These are the surveyed
// playground, court and Pauline drive, shared by the render and placement
// passes. The 2026 orthophoto shows the accessible bays on the spur, cars
// only on the outside of the loop and two tables south of Nature Play.
// https://www.a2gov.org/media/l0sbsppp/rfp_24-56_plans.pdf#page=7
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
  if (t.surveyedPark && t.x < -655 && t.height && !t.spread) t.spread = Math.min(12.6, t.height*.56);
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
];
export function parkSeat(x,z) {
  if (x < -708 || x > -662 || z < 1293 || z > 1320) return null;
  return moved.find(([a,b]) => Math.abs(a-x)<.13 && Math.abs(b-z)<.13);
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
