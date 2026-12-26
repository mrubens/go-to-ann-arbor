import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { workCounter } = await import('../../Web/js/counter-staff.js');

for (const hz of [24, 30, 60, 120]) {
  for (const spot of [
    {x:-158.95,y:23,z:637.3,rx:0,rz:1,yaw:Math.PI/2,roam:4.5,h:.98},
    {x:-312.2,y:27,z:74.35,rx:1,rz:0,yaw:Math.PI,roam:1.5,h:1}
  ]) {
    const rig = new PersonRig({seed:17.66, scale:.96, female:true});
    const person = {spot,phase:.17,rig};
    const v = new THREE.Vector3(), hand = new THREE.Vector3();
    let rest=0, steps=0, lastFoot=false, working=0, walked=0, max=0;
    for (let i=0;i<21*hz;i++) {
      const t=i/hz, dt=1/hz;
      const walk = workCounter(person,dt,t);
      assert(rig.pose.every(Number.isFinite));
      assert(Math.abs(walk.offset) <= spot.roam/2+.001);
      assert(Math.abs(spot.rx ? rig.z - spot.z : rig.x - spot.x)<.001);
      if (Math.abs(walk.speed) > .6) {
        walked+=dt;
        const raised=rig.feet[0].swing;
        if(raised && !lastFoot) steps++;
        lastFoot=raised;
      }
      if (walk.rest>.7) {
        rest+=dt;
        assert(Math.cos(spot.yaw-rig.yaw)>.97, 'faces the customer at rest');
        if(rig.handAt(1,v).y>spot.y+spot.h) working++;
      }
      rig.handAt(1,v);
      if(i>0) max=Math.max(max,v.distanceTo(hand));
      hand.copy(v);
    }
    assert(rest>3 && walked>5 && steps>=5 && working>hz*2,'stops and walks with articulated legs');
    assert(max<.24,'no hand pop at turn ('+max+')');
  }
}
console.log('Staff plant feet in both shops and work the counter between walks.');
