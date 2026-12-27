import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { PersonRig } = await import('../../Web/js/pedestrians.js');

// Measure travel at the hands, chest and planted feet, including two
// people with the same destination and speed but different carriages.
const hand = new THREE.Vector3(), chest = new THREE.Vector3(), q = new THREE.Quaternion();
function sample(seed, pace, hz) {
  const rig = new PersonRig({ seed, pace });
  const ground = (_, x, z) => z * .07;
  const range = [0,0], low = [Infinity,Infinity], high = [-Infinity,-Infinity];
  let pitch = 0, plants = 0;
  for (let i=0; i<5*hz; ++i) {
    const t = i/hz, z = 1.42 * Math.min(4,t);
    const [a,b] = rig.feet.map(f => f.swing ? null : [f.px,f.pz]);
    rig.update(1/hz,0,z,0,ground);
    if (t < 1 || t >= 4) continue;
    rig.chestTransform(chest,q);
    pitch += new THREE.Euler().setFromQuaternion(q, 'YXZ').x;
    for (let j=0;j<2;++j) {
      const f=rig.feet[j], prev=j ? b : a;
      if (prev && !f.swing) {
        assert(Math.hypot(f.px-prev[0],f.pz-prev[1]) < 1e-6, 'sliding support foot');
        plants++;
      }
      rig.handAt(j,hand);
      low[j]=Math.min(low[j],hand.z-z);
      high[j]=Math.max(high[j],hand.z-z);
      range[j]=high[j]-low[j];
    }
    assert(rig.pose.every(Number.isFinite));
  }
  assert(plants > 2*hz);
  return [pitch/(3*hz),...range];
}
for(const hz of [24,60,120]) {
  const trials=Array.from({length:18},(_,i)=>sample(.13+i*1.6180339,1.22+(i%5)*.1,hz));
  const angles=trials.map(([a])=>a), swings=trials.map(([,a,b])=>(a+b)/2);
  assert(Math.max(...angles)-Math.min(...angles)>.045,'stance varies');
  assert(Math.max(...swings)-Math.min(...swings)>.1,'reach varies');
  assert(trials.some(([,a,b])=>Math.abs(a-b)>.04),'each arm has a bias');
  assert.deepEqual(sample(.13,1.22,hz),trials[0],'no random change after rejoining');
}
assert.equal(new PersonRig().walkStyle,null,'only street walkers opt in');
console.log('Sidewalk gait variety and foot plants passed.');
