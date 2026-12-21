// Allmendinger, west to east. Estimated in city metres from the spring
// 2026 orthophoto (a2maps.a2gov.org, CachedAerials/2026Color). These
// little diamonds open onto the same lawn. No side or outfield fences.
// Each "mapped" pair identifies a feature in the unmodified OSM imports.
import { burnsDiamonds } from './burns-site.js';

const fields = [
  {
    mapped: [-618.74,1325.92], plate: [-620.85,1330.16,-.753], base:19.81, pitch:14.88,
    edge: [
      [-621.9,1323.05], [-617.4,1323.2], [-614,1326.45], [-614.1,1330.45],
      [-614.7,1335.45], [-614.4,1340.7], [-614.75,1345.6], [-616.75,1350.95],
      [-619.95,1355.65], [-625,1359.15], [-630.3,1360.35], [-636.65,1358.95],
      [-642.75,1355.25], [-646.4,1349], [-648.1,1342.05], [-648.55,1335.4],
      [-647.8,1331.25], [-644.8,1326.75], [-639.75,1323.35], [-635.85,1322.5],
      [-630.7,1323.05], [-625.75,1323.45]
    ],
    screen: [[-621.95,1322.8],[-617.05,1322.95],[-613.5,1326.15],[-613.3,1331.3]],
    bench: [-612.04,1336.91,-1.596,3.06],
    mappedStand: [-628.13,1317.12], stand: [-626.94,1317.3,-.031],
    slab: [-630.19,1317.9,-622.73,1318.13,4.48],
    // Concrete off the asphalt junction, joining the front of the stand.
    path: [0,1.54, -617.5,1315.4, -617.52,1316.59, -617.84,1317.68, -618.47,1318.59,
      -619.34,1319.27, -620.3,1319.67, -621.45,1319.66, -623.17,1319.56]
  },
  {
    mapped: [-546.46,1340.34], plate: [-547.65,1343.1,-.676], base:18.29, pitch:14.02,
    edge: [
      [-550.4,1336.25], [-544.75,1335.35], [-542.05,1337.8], [-541.05,1341],
      [-540.9,1344.5], [-541.8,1348.6], [-542.25,1352.3], [-541.75,1358.15],
      [-543.1,1363.95], [-546.8,1369.7], [-551.8,1372.7], [-558.95,1373.1],
      [-565.7,1370.7], [-571.5,1365.7], [-574.6,1359.05], [-575.75,1353.4],
      [-574.65,1347.65], [-570.95,1342.85], [-564.55,1340.1], [-558.7,1339],
      [-555.85,1337.5]
    ],
    screen: [[-549.45,1335.8],[-544.48,1335.27],[-540.92,1338.52],[-540.14,1343.36]],
    bench: [-559.14,1337.32,.16,3.11],
    mappedStand: [-556,1336.08], stand: [-554.41,1332.13,.117],
    slab: [-558.7,1333.27,-551.28,1332.4,4.54],
    path: [0,1.54, -572.8,1324.2, -572.4,1327.06, -571.96,1329.33, -571.17,1331.38,
      -570.07,1333.03, -568.67,1334.28, -566.9,1335.14, -565.18,1335.5, -563.56,1335.55, -558.27,1334.78]
  }
];
const measured = fields.concat(burnsDiamonds);
const near = (x,z,[a,b]) => Math.abs(x-a)<.5 && Math.abs(z-b)<.5;

// Rendering and pickup baseball both read the same plate, heading,
// pitcher's distance and base paths, including on a live scene rebuild.
export function diamondAt(rows,i) {
  const [x,z,h,depth,base] = rows.slice(i,i+5);
  const park = measured.find(f => near(x,z,f.mapped) || near(x,z,f.plate));
  // The rubber at Hutchins is 43 feet from home.
  const pitch = near(x,z,[417.3,1474.1]) ? 13.11 : base>20 ? 18.44 : 14.02;
  return park ? { ...park, depth } : { plate:[x,z,h], depth, base, pitch };
}

export function standAt(x,z) {
  return fields.find(f => near(x,z,f.mappedStand))?.stand;
}

export const bleacherPads = fields.map(f => f.slab);
export const infieldEdges = measured.map(f => f.edge.flat());

export function standApproach(t) {
  if (t[2]===-617.5 && t[3]===1315.4 && t.at(-2)===-624 && t.at(-1)===1317.2) return fields[0].path;
  if (t[2]===-572.8 && t[3]===1324.2 && t.at(-2)===-560.1 && t.at(-1)===1336.2) return fields[1].path;
  return t;
}

// The aluminium seats are built with the fields. Don't add a second
// park bench at an old seat point (including the one on the dirt).
export function fieldSeat(x,z) {
  return near(x,z,[-611.3,1337.9]) || near(x,z,[-634.3,1322]) ||
    near(x,z,[-554,1333.3]) || near(x,z,[-625.8,1318.6]);
}
