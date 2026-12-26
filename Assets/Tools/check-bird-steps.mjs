// Run with node Assets/Tools/check-bird-steps.mjs. Check the feet that
// are actually drawn, both sides of the skeleton/instance hand-off.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Matrix4, Quaternion, Vector3 } = await import('three/webgpu');
const { createBirdKit, BIRD_FOLDED, drawFarBird, finishBirdBatch } = await import('../../Web/js/animal-birds.js');
const { stepBird, stepDistance, hopDistance, turnOnPerch } = await import('../../Web/js/bird-steps.js');

const height = (x,z) => .042*(x-3980) + .03*(z-317);
const farMatrix = new Matrix4(), world = new Vector3(), delta = new Vector3();
let worst = 0;
for (const [kind,speed] of Object.entries({
  pigeon: .32, crow: .5, robin: 1.25, goose: .55, mallard: .5, woodduck: .51, heron: .3
})) {
  const kit = createBirdKit(kind), model = kit.make(), { mesh, index, bones } = model;
  const b = { kind, spec:kit.spec, p:{...BIRD_FOLDED}, x:3980, z:317, q:new Quaternion(), scale:1.05, seed:.34,
    heading:.36, fresh:true, state:'walk' };
  const L = b.spec.legs;
  // Pick the tip of each foot on the skinned mesh.
  const { position, skinIndex } = mesh.geometry.attributes;
  function toe(side) {
    let tip = -1;
    for (let i=0; i<position.count; ++i) {
      if (skinIndex.getX(i)===index['foot'+side] && (tip<0 || position.getZ(i)>position.getZ(tip))) tip=i;
    }
    assert(tip>=0);
    return { tip, last:new Vector3(), stance:0, lift:0 };
  }
  const toes = {L:toe('L'),R:toe('R')};
  const far = kit.far.B, attr = far.geometry.attributes;
  assert.notEqual(attr.leftStep, kit.far.A.geometry.attributes.leftStep);
  assert(attr.legWeight.array.some(w=>w===1) && attr.legWeight.array.some(w=>w===-1));
  const dt=1/60;
  let pivoted = false;
  for (let i=0; i<300; ++i) {
    b.speed = speed * (i<70 ? .5 : 1);
    b.heading += i===120 ? Math.PI*.84 : .32*b.speed*dt;
    const d = stepDistance(b,dt);
    if (!d && b.turn) pivoted=true;
    b.x += Math.sin(b.bearing)*d;
    b.z += Math.cos(b.bearing)*d;
    b.y = height(b.x,b.z);
    b.p.graze = kind==='goose' ? .5+.5*Math.sin(i*.08) : 0;
    stepBird(b, dt, d, height);
    kit.pose(model, b.p);
    mesh.position.set(b.x,b.y,b.z);
    mesh.scale.setScalar(b.scale);
    mesh.quaternion.copy(b.q);
    mesh.updateMatrixWorld(true);
    far.count=0;
    drawFarBird(b, far);
    finishBirdBatch(far);
    far.getMatrixAt(0,farMatrix);
    for (const side of ['L','R']) {
      const f = b.p.feet[side], t = toes[side];
      const ankle = bones[index['foot'+side]].getWorldPosition(world);
      assert(Number.isFinite(ankle.y));
      t.lift = Math.max(t.lift, ankle.y-b.y-L.ankle*b.scale);
      // Evaluate the baked mesh's step offsets with its (float32) instance matrix.
      delta.set(side==='L'?L.x:-L.x,L.ankle,L.knee[1]-.01).applyMatrix4(farMatrix);
      const move = side==='L' ? attr.leftStep : attr.rightStep;
      delta.add(new Vector3().fromBufferAttribute(move,0));
      assert(delta.distanceTo(ankle)<.00025,kind+' changed foot position with detail level');
      const planted = f.pitch===0;
      if (planted) {
        assert(Math.abs(ankle.y - L.ankle*b.scale - height(ankle.x,ankle.z))<.0001,kind+' off grade');
        mesh.applyBoneTransform(t.tip, world.fromBufferAttribute(position,t.tip)).applyMatrix4(mesh.matrixWorld);
        if (t.planted && t.print===f.px) {
          t.stance++;
          worst = Math.max(worst, world.distanceTo(t.last));
          assert(world.distanceTo(t.last)<.001, kind+' foot drifted during stance');
        }
        t.last.copy(world);
      }
      t.planted=planted;
      t.print=f.px;
    }
  }
  assert(pivoted,kind+' turns before walking back');
  for (const t of Object.values(toes)) assert(t.stance>55 && t.lift>L.hip[0]*.14,kind+' takes steps');
  b.heading=b.bearing;
  b.speed=0;
  const phase=b.p.step;
  for (let i=0;i<30;i++) stepBird(b,dt,stepDistance(b,dt),height);
  assert.equal(b.p.step,phase,kind+' idles');
  assert.equal(b.p.walk,0);
  stepBird(b,dt,1,null);
  assert.equal(b.p.feet,null,kind+' releases feet on takeoff');
  kit.pose(model,b.p);
  assert.equal(bones[index.body].position.y,kit.spec.cy,'no stale waddle on a reused skeleton');
  far.count=0;
  drawFarBird(b,far);
  for (const offset of [attr.leftStep,attr.rightStep]) assert(offset.array.slice(0,3).every(x=>x===0));
  kit.dispose();
}

// Hops cover the same distance at different frame rates, including
// frames spanning a landing. Both feet stay put during the pause.
for (const dt of [1/120,1/30,1/15,.1]) {
  const b = { speed:.38, scale:1, p:{...BIRD_FOLDED} };
  let distance=0, t=0, planted=0, airborne=0;
  while (t<3.1) {
    const next = Math.min(3.1,t+dt);
    const d = hopDistance(b,next-t);
    if (!b.hop && !d) planted++;
    if (b.hop>0 && d>0) airborne++;
    distance+=d; t=next;
  }
  assert(planted && airborne);
  assert(Math.abs(distance-.38*3.1)<1e-6);
}
// The feet should leave the branch during a reversal, even when the
// turn crosses +/- pi, with no change of perch or residual tilt.
for (const dt of [1/120, 1/60, 1/15, .1]) {
  const b = { p:{...BIRD_FOLDED}, q:new Quaternion(), gy:1.2, heading:-1.45,
    perchTurn:{angle:2.85, elapsed:0} };
  let peak=0;
  for (let i=0; i<24 && b.perchTurn; i++) {
    turnOnPerch(b, dt);
    peak = Math.max(peak, b.y-b.gy);
    if (b.perchTurn) assert(b.p.hop>0 && b.y>b.gy);
  }
  assert(peak>.025 && peak<.032);
  assert.equal(b.perchTurn,null);
  assert.equal(b.y,b.gy);
  assert.equal(b.p.hop,0);
  assert(Math.abs(2*Math.atan2(b.q.y,b.q.w)-b.heading)<1e-6);
  b.perchTurn={angle:-2.85, elapsed:0};
  turnOnPerch(b,dt);
  stepBird(b,dt,0,null); // takes off mid-hop
  assert(!b.perchTurn && !b.p.hop);
}
console.log('Seven walking bird rigs, flock detail, stops and songbird hops OK. Worst planted toe drift', (1000*worst).toFixed(3),'mm/frame.');
