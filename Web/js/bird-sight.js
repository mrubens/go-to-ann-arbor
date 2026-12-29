import * as THREE from 'three/webgpu';
import { abs, floor, mod, perspectiveDepthToViewZ, reference, step, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import { animalCenter, animalSize } from './wildlife-focus.js';
import { cloudOpening } from './clouds.js';

// The collision grid cannot see leaves, the panel of a sign or the
// roof of a moving bus. Sample the depth the city has already drawn in
// a small patch around the subject, six times per second once locked. Use
// a single row for both WebGL and WebGPU. Never stall the game on it.
export function sightProbe(camera, scenePass) {
  const target=new THREE.RenderTarget(64,1,{depthBuffer:false,generateMipmaps:false});
  const center=uniform(new THREE.Vector2()), extent=uniform(new THREE.Vector2());
  const distance=uniform(0), slack=uniform(0);
  const depth=texture(scenePass.getTexture('depth'));
  const index=floor(uv().x.mul(64));
  const offset=vec2(mod(index,8),floor(index.div(8))).sub(3.5).div(3.5);
  const sample=depth.sample(center.add(offset.mul(extent))).level(0).r;
  const z=perspectiveDepthToViewZ(sample,reference('near','float',camera),reference('far','float',camera));
  const delta=z.add(distance);
  const material=new THREE.NodeMaterial();
  material.depthTest=material.depthWrite=material.toneMapped=false;
  // The quad has its own camera. Use the player's eye for the same
  // opening in the clouds as the sky, in the spare blue channel.
  const skyRay=uniform(new THREE.Vector3(0,1,0));
  material.fragmentNode=vec4(step(abs(delta),slack),step(delta,slack),cloudOpening(skyRay,uniform(camera.position)),1);
  const quad=new THREE.QuadMesh(material), v=new THREE.Vector3();
  let pending=false, last=-Infinity, previous=null, disposed=false;
  return {
    check(renderer,b,done) {
      this.checkPoint(renderer,b,animalCenter(b,v),animalSize(b),done);
    },
    checkPoint(renderer,b,point,size,done,sky=null,opening=false) {
      const now=performance.now();
      // A swipe can cross the next bird before the previous bird's
      // regular check would come due. Still allow only one read in flight.
      if (disposed || pending || now-last<(b===previous ? 165 : 48)) return;
      last=now;
      previous=b;
      if (sky) skyRay.value.copy(sky);
      v.copy(point).applyMatrix4(camera.matrixWorldInverse);
      const d=distance.value=-v.z;
      if (!(d>camera.near)) return;
      slack.value=.67*size+.025;
      v.applyMatrix4(camera.projectionMatrix);
      center.value.set(.5+.5*v.x,.5-.5*v.y);
      const radius=.095*size/d;
      extent.value.set(radius*camera.projectionMatrix.elements[0],radius*camera.projectionMatrix.elements[5]);
      const prev=renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(target);
        quad.render(renderer);
      } finally {
        renderer.setRenderTarget(prev);
      }
      pending=true;
      renderer.readRenderTargetPixelsAsync(target,0,0,64,1).then(data=>{
        if (disposed) return;
        let found=0, uncovered=0;
        for (let i=0;i<64;i++) {
          if (data[i*4]>127) found++;
          if (data[i*4+1]>127) uncovered++;
        }
        // A few holes in a crown can show a very distinct silhouette.
        // Require actual pixels at the animal's depth, not just sky
        // behind the branches. A solid obstruction fails both tests.
        if (sky) done(uncovered>=40,data[2]/255);
        // Looking into an open door, the pixels can be metres
        // behind its threshold. Check only for cover in front.
        else if (opening) done(uncovered>=36);
        else done(found>=5 || (found>=2 && uncovered>=20));
      },()=>{ if (!disposed) done(null); }).finally(()=>{
        pending=false;
        if (disposed) target.dispose();
      });
    },
    dispose() {
      disposed=true;
      if (!pending) target.dispose();
      material.dispose();
    }
  };
}
