// Chain link on a grade. Each run stops at the same post for rendering,
// the collision grid and the opening a person or a dog can enter.
import * as THREE from 'three/webgpu';
import { chainLinkMaterial } from './ball-diamonds.js';
import { grade } from './park-model.js';

export function meshFence(group,site,name,hex=0x506a5e) {
  const pos=[],uv=[],index=[];
  function run([x,z],[ex,ez],height,span=3) {
    const dx=ex-x, dz=ez-z, n=Math.ceil(Math.hypot(dx,dz)/span);
    let last;
    for(let i=0;i<=n;i++) {
      const a=x+i*dx/n, b=z+i*dz/n, y=grade(a,b);
      const p=[a,y+.057,b], q=[a,y+height,b];
      site.b.rod([a,y-.09,b],[a,y+height+.055,b],i===0||i===n ? .053 : .041,hex);
      if(last) {
        const [u,v,w]=last, l=Math.hypot(a-u,b-w);
        site.b.rod([u,v+height,w],q,.028,hex);
        site.b.rod([u,v+.065,w],p,.019,hex);
        const j=pos.length/3;
        pos.push(u,v+.067,w,...p,...q,u,v+height,w);
        uv.push(0,0,l,0,l,height,0,height);
        index.push(j,j+1,j+2,j,j+2,j+3);
        const f=site.frame((a+u)/2,(b+w)/2,Math.atan2(b-w,a-u),Math.min(v,y));
        f.solid(0,0,l,.105,-.095,height+Math.abs(v-y));
      }
      last=[a,y,b];
    }
  }
  function finish() {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(index);
    g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,chainLinkMaterial());
    mesh.name=name;mesh.userData.terrain='set';mesh.userData.cullDistance=250;
    mesh.receiveShadow=true;
    group.add(mesh);
  }
  return {run,finish};
}
