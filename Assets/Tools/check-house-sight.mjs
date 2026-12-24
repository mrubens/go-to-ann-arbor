// node Assets/Tools/check-house-sight.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './offline-scene.mjs';
const {Vector3}=await import('three/webgpu');
const {REAL_BUILDINGS}=await import('../../Web/js/building-geodata.js');
const {ThirdPersonControllerManager}=await import('../../Web/js/controllers.js');
const {loadAddressBook}=await import('../../Web/js/street-addresses.js');
const {addressOf,firstSurface,houseEdges}=await import('../../Web/js/house-sight.js');
globalThis.__menorahWatch?.unref();

// The map and lenses share the same lazy download, including the
// capitalisation of numbered streets and directional prefixes.
const pending=loadAddressBook();
assert.equal(loadAddressBook(),pending);
const book=await pending;
const homeAt=(x,z,n)=>{
  const b=REAL_BUILDINGS.find(h=>h.cx===x && h.cz===z);
  return {...b,polygon:b.polygons[0],houseNumber:n};
};
const cm=Object.assign(Object.create(ThirdPersonControllerManager.prototype),{colliders:[]});
const home=homeAt(-747.25,965.5,814);
assert.equal(addressOf(home,book,cm),'814 Hutchins Ave');
assert.equal(addressOf(homeAt(-738.75,1049.25,801),book,cm),'801 W Davis Ave');
assert.equal(addressOf(homeAt(-743.5,978.75,816),book,cm),'816 Hutchins Ave');
assert.equal(addressOf(home,null,cm),'');
assert.equal(addressOf({...home,houseNumber:816},book,cm),'');
assert.equal(addressOf(home,{streets:['A St'],a:[-747,964,814,0,-747,966,816,0]},cm),'');
const box=(x,z)=>({minX:x-4,maxX:x+4,minZ:z-5,maxZ:z+5,minY:0,maxY:7,
  polygon:{outer:[{x:x-4,z:z-5},{x:x+4,z:z-5},{x:x+4,z:z+5},{x:x-4,z:z+5}],holes:[]}});
const h={...box(0,25),houseNumber:24}, next=box(12,25);
const nearby={streets:['A St'],a:[6,25,24,0]};
assert.equal(addressOf(h,nearby,{nearColliders:()=>[h]}),'24 A St');
assert.equal(addressOf(h,nearby,{nearColliders:()=>[h,next]}),'','shared gap');
assert.equal(addressOf(h,{streets:['A St'],a:[6,25,24,0,-6,25,28,0]},cm),'','two candidates');

const eye=new Vector3(0,2,0), forward=new Vector3(0,0,1), point=new Vector3();
const wall=box(0,10);
cm.nearColliders=()=>[h,wall];
assert.equal(firstSurface(cm,eye,forward,point,()=>0),wall,'a shop in front blocks the house');
assert.equal(firstSurface(cm,eye,forward,point,()=>3),null,'hills block the readout');
assert.equal(firstSurface(cm,eye,new Vector3(0,1,0),point,()=>0),null);
assert.equal(point.y,122,'retain a distant aim point when lowering the glass');
for (const type of ['flat','gable','gambrel','shed','hip']) {
  const roof={cx:0,cz:25,ax:1,az:0,bx:0,bz:1,ha:7,hb:5,top:5,rh:2,high:1,type};
  const vertices=houseEdges({...h,roofs:[roof]});
  assert(vertices.length>=8*6 && vertices.length%6===0 && vertices.every(Number.isFinite),type);
  const heights=vertices.filter((_,i)=>i%3===1);
  assert.equal(Math.max(...heights),type==='flat'?5.35:7);
  assert.equal(Math.min(...heights),h.minY);
}
// A house with more than one gable. Its side walls meet the underside
// of an eave, even though its collision model extends above the trim.
const {renderSpec}=await import('../../Web/js/drafted/spec-render.js');
const drafts=JSON.parse(readFileSync(new URL('../../Web/data/drafted-houses.json',import.meta.url)));
const draft=drafts.buildings.find(h=>h.address==='916 Hutchins Avenue');
const outline=[];
renderSpec(draft.spec,{yard:false,outline});
assert(outline.length && outline.length%2===0);
assert(outline.every(v=>Number.isFinite(v.x+v.y+v.z)));
const main=draft.spec.masses[0];
const corners=[];
for(let i=0;i<outline.length;i+=2) {
  const a=outline[i], b=outline[i+1];
  if(a.x===b.x && a.z===b.z && b.y>a.y) corners.push(b);
}
assert(corners.length>=4);
assert(corners.slice(0,4).every(v=>v.y<main.wall_h),'corner strokes stay below the eaves');
console.log('Passed house address matches, ambiguous lots, sightlines, five roof types and drafted eaves');
