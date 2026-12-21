import * as THREE from 'three/webgpu';
import { color, mix, positionWorld, texture, uv } from 'three/tsl';
import { bumpNormal, gravel, surfaceGrain } from './surface-tile.js';
import { drawOver } from './terrain.js';
import { LIFT } from './ground-lifts.js';

// Trace each worn edge round the pitcher's rubber, then lay the rings
// on the same ground triangles as the surrounding lawn (setOnTerrain).
// UVs store distance in from the grass and how scuffed the dirt is.
export function infields(group,fields) {
  if (!fields.length) return;
  const positions = [], wear = [], triangles = [];
  const {rand,noise} = surfaceGrain(1936);
  const segments = 128, rings = 18;
  for (const {plate:[hx,hz,h],pitch,base,edge} of fields) {
    const s = Math.sin(h), c = Math.cos(h);
    const mx = hx+pitch*s, mz = hz+pitch*c;
    const outline = new THREE.CatmullRomCurve3(edge.map(([x,z])=>new THREE.Vector3(x,0,z)),true);
    const border = outline.getSpacedPoints(segments);
    const start = positions.length/3;
    positions.push(mx,LIFT.lawn+.015,mz);
    wear.push(1,1);
    for (let r=1;r<=rings;r++) for (let j=0;j<segments;j++) {
      const p = border[j], t = r/rings + (rand()-.5)*.012;
      const x = mx+(p.x-mx)*t, z = mz+(p.z-mz)*t;
      const a = (x-hx)*s+(z-hz)*c, b = -(x-hx)*c+(z-hz)*s;
      // Distance to the square between the bags. The home area and
      // pitcher's spot are darker than the sun-bleached perimeter.
      const u = Math.abs((a+b)*Math.SQRT1_2-base/2)-base/2;
      const v = Math.abs((a-b)*Math.SQRT1_2-base/2)-base/2;
      const lane = Math.max(u,v);
      const spot = Math.min((a-pitch)**2+b*b,a*a+b*b);
      const scuffs = .36*Math.exp(-lane*lane*.43)+.6*Math.exp(-spot*.17);
      const patch = .58*noise(x/38,z/38,8)+.22*noise(x/38,z/38,32)-.23;
      positions.push(x,LIFT.lawn+.015,z);
      wear.push(r===rings ? 0 : 1, THREE.MathUtils.clamp(patch+scuffs,0,1));
      const i = start+1+(r-1)*segments+j, next = j+1===segments ? i+1-segments : i+1;
      if (r===1) triangles.push(start,next,i);
      else triangles.push(i-segments,next,i, i-segments,next-segments,next);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(wear,2));
  g.setIndex(triangles);
  g.computeVertexNormals();
  const mat = drawOver(new THREE.MeshStandardNodeMaterial({roughness:.98,alphaTest:.5}));
  const chips = texture(gravel(),positionWorld.xz.mul(1.13));
  const soil = texture(gravel(),positionWorld.xz.mul(.09));
  const clay = mix(color(0x957b60),color(0x674734),uv().y);
  const grain = chips.r.mul(.42).add(chips.b.mul(.6)).add(soil.g.mul(.78)).add(.11);
  mat.colorNode = clay.mul(grain);
  mat.normalNode = bumpNormal(chips.r.mul(.002).add(chips.b.mul(.0012)));
  mat.opacityNode = uv().x.mul(1.8).add(chips.b.mul(.55)).add(soil.g.mul(.46)).sub(.27);
  mat.userData.snowSurface = 'dirt';
  const mesh = new THREE.Mesh(g,mat);
  mesh.name = 'AllmendingerInfields';
  mesh.receiveShadow = true;
  group.add(mesh);
}
