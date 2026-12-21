// One draw for all the stalls. Reuse the texture atlas across visits and
// change just the vertex data when the harvest changes.
import * as THREE from 'three/webgpu';
import { parkModel, ink, timber } from './park-model.js';
import { metalwork, print } from './metalwork.js';
import { TIER, XBOX } from './device-tier.js';

const light = TIER.name === 'phone' || XBOX;
const cloth = { rough: .94, metal: 0 };
const linens = [0x395f78, 0xa44135, 0xe0c993, 0x587354, 0x873b4b, 0xf5e5bf];
const harvest = {
  spring: ['greens', 'asparagus', 'flowers', 'bread', 'honey', 'greens', 'asparagus'],
  summer: ['tomatoes', 'flowers', 'bread', 'greens', 'honey', 'peaches', 'squash'],
  fall: ['pumpkins', 'apples', 'bread', 'honey', 'flowers', 'squash', 'apples'],
  winter: ['apples', 'bread', 'honey', 'greens', 'squash', 'bread', 'apples']
};
const labels = {
  greens: 'Greens', asparagus: 'Asparagus', flowers: 'Cut flowers', bread: 'Fresh bread',
  honey: 'Local honey', tomatoes: 'Tomatoes', peaches: 'Peaches', squash: 'Squash',
  pumpkins: 'Pumpkins', apples: 'Apples'
};
const colors = {
  tomatoes: [0xc53420, 0xf57628, 0xe74c20], greens: [0x6c9b3f, 0x97b344, 0x508443],
  apples: [0xc43a28, 0xab2821, 0xb1be39], peaches: [0xfe9743, 0xe87539, 0xf8b347],
  pumpkins: [0xc95315, 0xf48817, 0xea6c14], squash: [0xe4b547, 0x597235, 0xe39a23]
};

function goods(site, f, u, crop, seed) {
  const long = crop === 'bread', big = crop === 'pumpkins', count = big ? 2 : (light || long ? 3 : 4);
  const rows = big || long || light ? 2 : 3;
  // Turned baskets, glass jars, bouquets rising above the other stalls.
  if (crop === 'flowers' || crop === 'asparagus') {
    const flowers = crop === 'flowers';
    f.rod([u,.81,0],[u,1.08,0],.163,flowers ? 0x6d8281 : 0xa67a49,timber,9,.218);
    for (let j = 0; j < (light ? 6 : 10); j++) {
      const t = j * 2.4 + seed, x = u + .205 * Math.cos(t), z = .19 * Math.sin(t);
      const h = (flowers ? 1.41 : 1.27) + .14 * Math.sin(j*7 + seed);
      f.rod([u+(x-u)*.55,1.07,z*.55],[x,h,z],flowers ? .014 : .037,0x508543,cloth,4);
      f.rod([x,h-.026,z],[x,h+.04,z],.025, flowers ? [0xf3a81b,0xfede6c,0xc93b56,0xe5d5ed][(seed+j)%4] : 0x7fa33e,cloth,6,flowers ? .085 : .021);
    }
    return;
  }
  f.box(.71,.13,.62,u,.87,0,0xa77545,timber);
  f.box(.72,.038,.635,u,.945,0,0xc29966,timber);
  for (let j = 0; j < rows; j++) for (let k = 0; k < count; k++) {
    const n = k+3*j+seed, y = .949 + .016*Math.sin(3*n);
    const x = u + .64 * ((k+.5)/count-.5)+.014*Math.cos(n*3), z = .55*((j+.5)/rows-.5)+.018*Math.sin(n*7);
    if (crop === 'honey') {
      f.rod([x,.946,z],[x,1.142,z],.068,0xb86e1f,undefined,6);
      f.rod([x,1.142,z],[x,1.17,z],.06,0xf4cd68,undefined,6);
      if (j === rows-1) f.box(.091,.072,.01,x,1.04,z+.066,0xf4e4bc);
      continue;
    }
    const w = (long ? .093 : big ? .16 : .316/count) * (1 + .084*Math.cos(n));
    const h = big ? .233 : long ? .128 : crop === 'squash' ? .16 : .119;
    const d = long ? .14 : w, sides = light ? 5 : 7;
    const color = long ? [0xb37132,0xe1a651][n%2] : colors[crop][n%3];
    const rings = [[0,.6], [.39,1], [.89,.74], [1,.09]].map(([b,r]) =>
      Array.from({length:sides}, (_,i) => {
        const a = n - i * Math.PI * 2 / sides;
        return f.point(x + Math.cos(a)*w*r,y + h*b,z + Math.sin(a)*d*r);
      }));
    site.b.skin(rings,color,cloth);
    site.b.cap(rings.at(-1),color,cloth);
    if (long) for (const dz of [-.047,.039]) {
      f.rod([x-.041,y+h*.94,z+dz],[x+.041,y+h*.94,z+dz+.021],.012,0xf3cd87,cloth,4);
    }
    if (big) f.rod([x,y+h-.015,z],[x+.02,y+h+.058,z],.022,0x536439,timber,5);
  }
}

// A shared canvas bag with greens and a baguette. Hang each one from
// the hand after the walk pose is solved, allowing for height and stride.
export function marketBags(group) {
  const b = metalwork(), canvas = 0xe4cf9d, seam = 0x52695c;
  b.box(.165,.29,.32,0,-.30,0,canvas,cloth);
  b.box(.167,.036,.323,0,-.394,0,seam,cloth);
  for (const s of [-1,1]) {
    for (const z of [-.097,.097]) {
      b.rod([0,0,0],[s*.07,-.16,z],.011,seam,cloth,5);
      b.box(.008,.285,.021,s*.083,-.297,z,seam,cloth);
    }
  }
  b.rod([0,-.17,.07],[0,.04,.199],.045,0xc48640,cloth,7,.033);
  for (const s of [-1,1]) b.rod([0,-.16,-.072],[s*.04,-.04,-.14],.04, s<0 ? 0x4e7935 : 0x7e9942,cloth,6,.056);
  const bags = new THREE.InstancedMesh(b.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}),64);
  bags.name='Market totes';
  bags.frustumCulled=false;
  bags.receiveShadow=true;
  group.add(bags);
  return bags;
}

export function marketStalls(group) {
  const site = parkModel(group, [], 'Farmers Market');
  const header = site.art.tile(896,160,(ctx,w,h) => {
    ctx.fillStyle='#184f41'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#eac778'; ctx.lineWidth=4; ctx.strokeRect(7,7,w-14,h-14);
    print(ctx,'A N N   A R B O R',w/2,h*.25,w*.36,h*.16,'#f3cf82');
    print(ctx,'FARMERS MARKET',w/2,h*.63,w*.86,h*.36,'#fff5d4','bold 84px Georgia');
  });
  const tags = {};
  for (const [crop, label] of Object.entries(labels)) {
    tags[crop] = site.art.tile(256,92,(ctx,w,h) => {
      ctx.fillStyle='#223832'; ctx.fillRect(0,0,w,h);
      print(ctx,label,w*.5,h*.49,w*.81,h*.48,'#fff4ce','italic bold 70px Georgia');
    });
  }
  let mesh;
  return (stalls, aisles, season) => {
    if (mesh) {
      group.remove(mesh);
      mesh.geometry.dispose();
    }
    for (const aisle of aisles.slice(0,2)) {
      const [x,z] = aisle.at(.32,0), f = site.frame(x,z,aisle.angle + Math.PI/2);
      // Suspend the sign across the truss facing out into the street.
      for (const u of [-1.76,1.76]) f.rod([u,2.79,0],[u,3.3,0],.015,0x2d4741);
      f.box(4.45,.78,.058,0,2.48,0,0x184f41);
      for (const s of [-1,1]) {
        f.face([-2.21*s,2.11,.031*s],[2.21*s,2.11,.031*s],[2.21*s,2.85,.031*s],[-2.21*s,2.85,.031*s],0xffffff,ink,header);
      }
    }
    for (const stall of stalls) {
      const {x,z,angle,width,id} = stall, f = site.frame(x,z,angle);
      const menu = harvest[season], crop = menu[(id*3+stall.index)%menu.length], hue = linens[(id*7+stall.index)%linens.length];
      for (const u of [width*.42,-width*.42]) for (const v of [-.31,.31]) {
        const foot = f.level(u,v);
        f.box(.069,.8-foot,.068,u,(.8+foot)/2,v,0x71665a);
      }
      f.box(width,.096,.92,0,.76,0,hue,cloth);
      f.box(width,.37,.036,0,.532,.45,hue,cloth);
      f.box(width,.045,.038,0,.392,.45,0xf4e9c8,cloth);
      const n = Math.floor(width/.82);
      for (let i=0; i<n; i++) goods(site,f,(i-(n-1)/2)*.813,crop,id*7+i);
      f.box(.74,.293,.035,0,.66,.48,0xb38659,timber);
      f.face([-.34,.543,.499],[.34,.543,.499],[.34,.777,.499],[-.34,.777,.499],0xffffff,ink,tags[crop]);
    }
    site.flush(season,200);
    mesh = group.children.at(-1);
    mesh.material.userData.snow = 0;
  };
}
