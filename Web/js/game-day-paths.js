// In city metres. Each lane follows a pedestrian approach to a plaza,
// then turns back along the other side of the path. No traffic lanes.
export const ENTRANCES = {
  'Michigan Stadium': {
    center:[-29,1529], radius:174,
    paths:[
      [-36,1337,-36,1400,5], [-28,1337,-28,1399,4],
      [-108,1375,-63,1398,3], [42,1364,14,1401,3],
      [-155,1358,-155,1477,2], [-151,1664,-151,1514,2],
      [-104,1671,-45,1667,4], [40,1686,-17,1666,3],
      [49,1376,73,1419,2], [79,1676,78,1626,2]
    ],
    groups:[[-42,1389],[-54,1398],[-33,1402],[-22,1393],[-4,1398],[8,1394],
      [-142,1448],[-143,1538],[-115,1643],[-61,1661],[-43,1660],[-26,1667],[10,1672],[62,1654],[91,1532]]
  },
  'Crisler Center': {
    center:[145,1625],radius:115,
    paths:[[78,1696,140,1696,4],[236,1693,149,1693,4],[216,1674,185,1671,2],[82,1628,83,1670,3]],
    groups:[[128,1690],[140,1688],[145,1691],[170,1683],[182,1675],[192,1675],[89,1685],[80,1657]]
  },
  'Yost Ice Arena': {
    center:[607,1337],radius:80,
    paths:[[636,1249,637,1307,1],[638.3,1411,638.3,1337,1],[626,1269,611,1279,2],[577,1263,594,1277,2],
      [633,1400,619,1392,2]],
    groups:[[605,1272],[591,1269],[630,1277],[636,1309],[634.8,1333],[630,1396],[596,1397],[580,1284]]
  },
  'Ray Fisher Stadium': {
    center:[525,1290],radius:77,
    paths:[[489,1267,530,1271,2],[574,1264,548,1270,2],[569,1320,568,1288,2]],
    groups:[[513,1272],[526,1261],[532,1274],[558,1276],[562,1307]]
  },
  'Hutchins Stadium': {
    center:[447,1460],radius:75,
    paths:[[549,1418,489,1419,2],[486,1412,470,1417,2],[494,1425,496,1476,2]],
    groups:[[462,1414],[469,1412],[477,1417],[491,1456],[491,1470]]
  }
};

export const mixSeed = n => { const t = Math.sin(n*34.41+53.68)*10291.73; return t-Math.floor(t); };

// People on the same track have the same pace but uneven gaps. Keep
// their phase on the loop as we cull or add fans throughout a game.
export function approach(entrance, seed, small) {
  const lanes = [], clusters = [];
  let id = seed;
  for (const [x,z,a,b,n] of entrance.paths) {
    const len = Math.hypot(a-x,b-z), dx = (a-x)/len, dz = (b-z)/len;
    const r = n === 1 ? .43 : .32, half = len + Math.PI*r;
    for (let i=0; i<n; i++) {
      const offset = (i-(n-1)/2)*1.25, count = Math.floor(2*half/(small ? 6.2 : 3.7));
      const lane = { x:x-dz*offset, z:z+dx*offset, dx,dz,len,r,half,
        yaw:Math.atan2(dx,dz), pace:1.08+.38*mixSeed(id+113), people:[] };
      for (let j=0; j<count; j++,id++) {
        lane.people.push({id, phase:(j+.83*mixSeed(id+921))/count, present:mixSeed(id+42)});
      }
      lanes.push(lane);
    }
  }
  for (const [x,z] of entrance.groups) {
    const n = 2 + Math.floor(mixSeed(id+5)*(small ? 2 : 3)), phase = mixSeed(id)*6.28;
    const present = mixSeed(id+438);
    for (let j=0; j<n; j++,id++) {
      const yaw = phase + j*2*Math.PI/n, offset = .62+.21*mixSeed(id+21);
      clusters.push({id, x:x-Math.sin(yaw)*offset, z:z-Math.cos(yaw)*offset,
        phase:mixSeed(id+314), yaw, present, spot:{pose:'talk'}});
    }
  }
  return { lanes, clusters };
}

export function followLane(lane, phase, seconds, leaving, out) {
  const { x,z,dx,dz,len,r,half,yaw,pace } = lane;
  const u = (2*half*phase + seconds*pace) % (2*half);
  const back = (u>=half) !== leaving, t = u%half;
  const turn = Math.max(0,t-len)/r;
  const d = Math.min(t,len) + Math.sin(turn)*r, along = back ? len-d : d;
  const side = (back ? r : -r)*Math.cos(turn);
  out.x = x + dx*along - dz*side;
  out.z = z + dz*along + dx*side;
  out.yaw = yaw - turn + (back ? Math.PI : 0);
}
