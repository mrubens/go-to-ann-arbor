// One schedule for the invitation, the people, the stalls and the space
// vacated after closing. Test the actual meshes on Ann Arbor terrain.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three/webgpu');
const { loadTerrain, groundHeight } = await import('../../Web/js/terrain.js');
const { marketSession, marketLayout, MARKET_SHEDS, MARKET_TIE_HEIGHT, shedSlope } = await import('../../Web/js/market-site.js');
const { buildFarmersMarket } = await import('../../Web/js/farmers-market.js');
const { setCalendarTime, detroitInstant } = await import('../../Web/js/game-clock.js');
const { setStreetLife, LIFE } = await import('../../Web/js/street-life.js');
const { onThisDay } = await import('../../Web/js/ann-arbor-events.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

for(const {a,b,w} of MARKET_SHEDS) {
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const slope=shedSlope(a,b,groundHeight), tx=(b[0]-a[0])/len, tz=(b[1]-a[1])/len;
  for(let u=0;u<len;u+=.5) for(const v of [-w/2,0,w/2]) {
    const floor=groundHeight(a[0]+u*tx-v*tz,a[1]+u*tz+v*tx);
    const room=groundHeight(...a)+MARKET_TIE_HEIGHT+slope*u-floor;
    assert(room>2.94 && room<3.85, 'Market truss clearance '+room);
  }
}

const town = new THREE.Group(), walls = [];
const market = buildFarmersMarket(town, walls), group = town.children[0];
const here = { x:148, z:-500 }, away = { x:400, z:-900 };
const out = () => walls.filter(b => b.maxY > b.minY);
function visit(date, hour, season, kind='fair') {
  setCalendarTime(detroitInstant(date,hour));
  setStreetLife('now', {kind});
  assert.equal(marketSession(LIFE)?.season, season, date+' '+hour);
  const entry = onThisDay(date).find(e => e.type === 'market');
  if (season) assert.equal(entry?.time,'10:00');
  market.update(.02, here);
  assert.equal(group.visible, !!season);
  if (!season) {
    assert.equal(out().length,0);
    return;
  }
  const table = group.children.find(m => m.name === 'Farmers Market '+season);
  assert.ok(table);
  let points=0, trays=0;
  table.traverse(m=>{
    for(const a of Object.values(m.geometry.attributes)) assert(a.array.every(Number.isFinite),a.name);
    const n=m.geometry.attributes.position.count;
    points+=n;
    assert(m.geometry.index.array.every(i=>i<n));
    if(m.isInstancedMesh) {
      assert.equal(m.material,table.material);
      assert(m.instanceMatrix.array.every(Number.isFinite));
      trays+=m.count;
    }
  });
  assert.equal(trays,market.tables.length);
  assert(points<170000,'share produce between similar tables');
  assert(table.children.length<market.tables.length);
  assert.equal(group.children.length,5);
  assert.ok(group.getObjectByName('Market totes').count>0);
  assert(out().length>10);
  const people = group.children.filter(m=>m.name.startsWith('People')).reduce((n,m)=>n+(m.visible?m.count:0),0);
  assert(people>10 && people<128);
  return {people,table};
}

visit('2026-01-03','07:59');
visit('2026-01-03','08:00','winter');
visit('2026-04-29','10:00');
visit('2026-05-06','06:59');
visit('2026-05-06','07:00','spring');
const peak = visit('2026-07-18','10:00','summer');
assert(peak.table.getObjectByName('Market peaches'));
assert(!peak.table.getObjectByName('Market pumpkins'));
const rainy = visit('2026-07-18','10:00','summer','rain');
assert(peak.people > rainy.people);
const wed = visit('2026-07-22','10:00','summer');
assert(peak.people > wed.people);
assert.equal(peak.table,wed.table);
for(const aisle of marketLayout().aisles) {
  for(let u=1;u<aisle.end;u+=.3) for (const v of [-1.6,0,1.6]) {
    const [x,z]=aisle.at(u,v);
    for(const {obb:b} of out()) {
      const dx=x-b.cx,dz=z-b.cz;
      assert(Math.abs(dx*b.cs-dz*b.sn) > b.hx+.26 || Math.abs(dz*b.cs+dx*b.sn) > b.hz+.26, 'Blocked aisle '+aisle.index);
    }
  }
}
market.update(.02,away);
assert.equal(group.visible,false);
visit('2026-07-22','14:59','summer');
visit('2026-07-22','15:00');
let disposed=0;
for (const tray of peak.table.children) tray.addEventListener('dispose',()=>disposed++);
const autumn=visit('2026-10-03','14:00','fall');
assert.equal(disposed,peak.table.children.length);
assert(autumn.table.getObjectByName('Market pumpkins'));
assert(autumn.table.getObjectByName('Market cider'));
const winter=visit('2026-12-23','12:00','winter');
assert(!winter.table.getObjectByName('Market flowers'));
assert(winter.table.getObjectByName('Market maple'));
visit('2026-12-30','10:00');
assert(!onThisDay('2026-12-30').some(e=>e.type==='market'));
assert(!onThisDay('2026-01-07').some(e=>e.type==='market'));
assert(onThisDay('2026-01-03').some(e=>e.place.includes('8 AM')));
console.log('Market OK', { saturday:peak.people, wednesday:wed.people, vertices:peak.table.geometry.attributes.position.count });
