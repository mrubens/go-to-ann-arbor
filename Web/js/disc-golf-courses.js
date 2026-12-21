// Layouts, signage, the collision clearing and the scorecard all use
// these coordinates. The course id is persisted, never a full layout.
// Bandemer • city course plan (Terry Calhoun & Don Pumo, 2007)
// https://www.a2gov.org/media/04cc3gyn/bandemer_disc_golf_map.jpg
// The three disc golf points in the city's park amenities survey are by
// the lot. Remaining locations are estimates from the plan registered to
// the B2B bends, trails, clearings and visible pads on the city orthophoto.
// Metres east and south. First three columns are red, white, blue.
export const teeColors = [
  { name: 'Red', color: 0xd83e30 },
  { name: 'White', color: 0xf4f1df },
  { name: 'Blue', color: 0x2063ba }
];

const north = [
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


// Mary Beth Doyle (formerly Brown Park). Estimated from the city's
// 2023 course map and 2026 orthophoto, especially in the woods by I-94.
// https://www.a2gov.org/media/geiar4ds/mbd20disc20golf_web_082823.jpg
// Red, white, pin. A blue pad is shared by both layouts. Keep a
// single physical position in that case, including for the tree mask.
const south = [
  [[3128.2, 4423.4], [3077.2, 4425.6]],
  [[3050.5, 4430.4], [3102.8, 4448.4]],
  [[3092, 4459], [3142.9, 4448.5]],
  [[3129, 4523.1], [3115, 4495.7], [3144.9, 4596.6]],
  [[3124, 4628], [3140, 4623], [3122, 4681]],
  [[3160.8, 4695], [3143.1, 4693], [3212.7, 4705.3]],
  [[3223, 4690], [3185, 4707], [3187, 4630.5]],
  [[3174, 4564.4], [3174, 4581.6], [3184.2, 4514.2]],
  [[3128.1, 4493.1], [3166.5, 4520], [3115.6, 4441.2]],
  [[3104.3, 4482.4], [3087.7, 4454.5], [3096.6, 4533.5]],
  [[3064.7, 4529], [3070.8, 4529.5], [3052, 4467]],
  [[3036.9, 4461.6], [3048.7, 4462.7], [2984.1, 4456.4]],
  [[2996.6, 4479.1], [3056, 4502]],
  [[3074.5, 4536.4], [3022.3, 4525.1]],
  [[3039.5, 4541.7], [3111, 4566.5]],
  [[3111.8, 4575], [3114.8, 4585.1], [3064.5, 4567.8]],
  [[3045.8, 4569], [3051.6, 4568.4], [2999.2, 4525.3]],
  [[3018.1, 4505.3], [2958.7, 4476.4]]
].map((row, i) => ({
  number: i + 1, shared: row.length === 2, tees: [row[0], row[row.length-2]], pin: row.at(-1)
}));

export const bandemer = {
  id: 'bandemer', name: 'Bandemer Park', holes: north, tees: teeColors,
  board: [300.3,-2374.2], angle: 2.39,
  // The original key keeps existing players' best scores.
  record: 'discGolfBest'
};
export const doyle = {
  id: 'doyle', name: 'Mary Beth Doyle Park', holes: south, tees: teeColors.slice(0,2),
  board: [3134.1,4420.1], angle: -1.74, practice: {number:0, pin:[3133.5,4407], tees:[[3127.4,4407],[3124.4,4407],[3121.3,4407]]},
  record: 'discGolfBestDoyle'
};
export const courses = [bandemer,doyle];
export const feet = m => Math.round(m / .3048);
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const BASKET = { tray: .34, rim: .81, floor: .62, top: 1.37, chains: .265 };
export const teeAngle = ([x,z], pin) => Math.atan2(pin[0]-x, z-pin[1]);

// Keep the throwing alleys and the space behind the player clear of
// generated trunks and bushes. The extra space at each tee is for the camera.
export const teePads = [];
function prepare(course) {
  const clearings = [[...course.board, 5.3]], lanes = [];
  if (course.practice) {
    clearings.push([...course.practice.pin,5]);
    for (const t of course.practice.tees) clearings.push([...t,5]);
  }
  for (const h of course.holes) {
    const {tees,pin,number} = h;
    clearings.push([...pin, 4.3]);
    h.pads = [];
    for (const [i,[x,z]] of tees.entries()) {
      if (i && h.shared) continue;
      const geometry = [x,z,1.58,3.12,teeAngle([x,z],pin)];
      const color = teeColors[h.shared ? 2 : i].color;
      h.pads.push({ geometry, color, length: feet(distance([x,z],pin)) });
      teePads.push(geometry);
      const dx = pin[0]-x, dz = pin[1]-z, d = Math.hypot(dx,dz);
      clearings.push([x,z,4.8], [x-3*dx/d,z-3*dz/d,3.35]);
      lanes.push({ x, z, dx, dz, length2: d*d, width:
        course === bandemer && number === 7 ? 6.5 : i === 0 ? 3.6 : 2.45 });
    }
  }
  const xs = clearings.map(t=>t[0]), zs = clearings.map(t=>t[1]);
  const x0 = Math.min(...xs)-6, x1 = Math.max(...xs)+6;
  const z0 = Math.min(...zs)-6, z1 = Math.max(...zs)+6;
  course.near = (x,z,m=0) => x >= x0-m && x <= x1+m && z >= z0-m && z <= z1+m;
  course.contains = (x,z,m=0) => {
    if (!course.near(x,z,m)) return false;
    for (const [cx,cz,r] of clearings) {
      if ((cx-x)**2+(cz-z)**2 < (r+m)**2) return true;
    }
    for (const l of lanes) {
      const a=x-l.x, b=z-l.z, t=a*l.dx+b*l.dz;
      if (t>=0 && t<=l.length2 && (a*l.dz-b*l.dx)**2 < (l.width+m)**2*l.length2) return true;
    }
    return false;
  };
}
courses.forEach(prepare);

// The canopy survey merges several small groves into the large mown
// opening at Doyle. Restore the lines of trees and brush between holes
// from the city aerial. Keep the paved loop, court and fairways clear.
export const doyleEdges = [
  [2977,4443],[2986,4447],[2995,4444],[3008,4450],[3016,4455],[3021,4447],
  [3036,4448],[3047,4450],[3055,4454],[3067,4446],[3074,4454],
  [3088,4474],[3076,4478],[3082,4487],[3080,4503],[3076,4517],[3078,4524],
  [3108,4463],[3113,4468],[3115,4478],[3127,4485],[3133,4476],
  [3087,4510],[3090,4521],[3088,4533],[3085,4544],[3099,4543],
  [3113,4515],[3116,4526],[3120,4536],[3120,4547],[3129,4566],
  [3142,4509],[3147,4504],[3153,4511],[3157,4530],[3154,4539],
  [3158,4552],[3149,4559],[3147,4540],[3153,4572],[3157,4581],
  [3006,4470],[3016,4474],[3028,4470],[3036,4474],[3040,4481],[3045,4475],
  [2982,4488],[2991,4499],[2972,4492],[2989,4516],[3006,4539],[3017,4545],
  [3025,4554],[3041,4560],[3052,4558],[3064,4550],[3094,4552],[3088,4579]
];

export function onFairway(x,z,margin=0) {
  return bandemer.contains(x,z,margin) || doyle.contains(x,z,margin);
}

// Shared and board starts default to red. The player can change
// layouts on the first throw, including when standing on a blue pad.
export function discTeeAt(x,z) {
  for (const course of courses) {
    if (!course.near(x,z)) continue;
    let best = null, reach = 3.4;
    const here = [x,z];
    for (const [hole,h] of course.holes.entries()) {
      for (const [tee,pos] of h.tees.entries()) {
        const d = distance(here,pos);
        if (d < reach) { reach=d; best={ course:course.id,hole,tee }; }
      }
    }
    if (course.practice) {
      if (distance(course.practice.pin,here)<3.4) return {course:course.id,hole:0,tee:0,practice:true};
      for (const [tee,pos] of course.practice.tees.entries()) {
        const d = distance(here,pos);
        if (d<reach) { reach=d; best={course:course.id,hole:0,tee,practice:true}; }
      }
    }
    if (distance(course.board,here) < Math.min(3.6,reach)) return {course:course.id,hole:0,tee:0};
    return best;
  }
  return null;
}
