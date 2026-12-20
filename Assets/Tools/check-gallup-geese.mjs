// Run with node Assets/Tools/check-gallup-geese.mjs. Real Gallup terrain,
// flock, dog rig, leash, controls and threat gathering, without a renderer.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Group, Vector3 } = await import('three/webgpu');
const { setup } = await import('./dog-fixture.mjs');
const { buildAnimals } = await import('../../Web/js/animals.js');
const { normalizeDog } = await import('../../Web/js/dog-looks.js');
const { loadTerrain, groundHeight, riverDepth } = await import('../../Web/js/terrain.js');
const { blockLift } = await import('../../Web/js/wheel-support.js');
const { TELEPORT_LOCATIONS } = await import('../../Web/js/city-config.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

// Check the actual skinned surfaces, including the transition from
// folded wings to flight and back, independently of a particular camera.
{
  const { createBirdKit, BIRD_FOLDED } = await import('../../Web/js/animal-birds.js');
  const kit = createBirdKit('goose'), bird = kit.make();
  const { mesh, index } = bird;
  const { position, normal, skinIndex } = mesh.geometry.attributes;
  const v = new Vector3(), n = new Vector3();
  let count = 0, outward = 0;
  for (let i=0; i<position.count; i++) {
    if (skinIndex.getX(i)!==index.body) continue;
    v.fromBufferAttribute(position,i);
    v.y -= kit.spec.cy;
    if (v.dot(n.fromBufferAttribute(normal,i))>0) outward++;
    count++;
  }
  assert(outward>.95*count,'the torso must face out, including on the near side');

  function extent(pose,part,axis) {
    kit.pose(bird,{...BIRD_FOLDED,...pose});
    mesh.updateMatrixWorld(true);
    mesh.skeleton.update();
    let lo = Infinity, hi = -Infinity;
    for (let i=0; i<position.count; i++) {
      if (skinIndex.getX(i)!==index[part]) continue;
      mesh.applyBoneTransform(i,v.fromBufferAttribute(position,i));
      lo = Math.min(lo,v[axis]); hi = Math.max(hi,v[axis]);
    }
    assert(Number.isFinite(lo+hi));
    return [lo,hi];
  }
  const flight = {fold:0,legsUp:1,glide:1};
  assert(extent(flight,'handL','x')[1]>.78);
  assert(extent(flight,'footL','y')[0]>.15);
  for (const side of ['L','R']) {
    const [foot,heel] = extent({},'foot'+side,'y');
    assert(foot>=-.005 && foot<.006 && extent({},'shin'+side,'y')[0]<heel);
    assert(extent({},'hand'+side,'x').every(x=>Math.abs(x)<.21),'folded primaries');
  }
  assert(Math.abs(extent({graze:1},'jaw','y')[0])<.015,'bill reaches the grass');
  assert(extent({hiss:1},'jaw','z')[1]>.62,'lunge toward the dog');
  kit.dispose();
}

const dt = 1 / 30;
const here = TELEPORT_LOCATIONS.gallup;
const floor = (x,z) => groundHeight(x,z) + blockLift(x,z);
function walk(human = false) {
  const { dog, p, cm } = setup();
  const animals = buildAnimals(new Group());
  dog.animals = animals;
  cm.getGroundHeight = cm.personFloor = floor;
  p.position.set(here.x, floor(here.x,here.z), here.z);
  p.heading = here.heading;
  dog.setFamily(normalizeDog({ base: 'Dolly' }));
  if (!human) cm.setMode('dog');
  dog.position.copy(p.position);
  dog.heading = here.heading;
  dog.teleported(true);
  let now = 0;
  const records = [];
  const cue = dog.sound = (kind, at) => records.push({kind, time:now, x:at.x, z:at.z});
  const ctx = { camera:{position:new Vector3()}, player:human ? p : dog, dog, look:'midday',
    mode:cm.activeMode, colliders:[], cue };
  const flock = animals.riverBirds;
  function step() {
    dog.update(dt);
    p.rig.update(dt,p.position.x,p.position.z,p.heading,dog.ground,null,0,true);
    dog.afterPose(dt);
    ctx.camera.position.copy(dog.position).y++;
    animals.update(dt,now+=dt,ctx);
  }
  step();
  const lawn = flock.birds.filter(b => b.kind === 'goose' && b.mode === 'land');
  assert.equal(lawn.length,7,'all seven intended lawn birds are accessible');
  for (const b of lawn) {
    assert(riverDepth(b.x,b.z) <= 0 && Math.abs(b.y-floor(b.x,b.z)) < .01, 'feet on the actual grass');
  }
  return {dog,p,cm,ctx,animals,flock,lawn,step,events:k=>records.filter(e=>e.kind===k)};
}

// The player deliberately slips the lead, trots up, then presses Zoomies.
// Stay quiet while still, warn while grounded, then run and lift away.
{
  const {dog,cm,ctx,animals,flock,lawn,step,events} = walk();
  const ran = new Set(), launched = new Map();
  let bill = false, spread = false, focus = false;
  for (let i=1; i<300; i++) {
    if (i===38) {
      assert(!events('hiss').length && !events('bark').length && !events('flap').length);
      dog.actionKey();
    }
    cm.keys.forward = +(i>=45 && i<116);
    cm.keys.boost = +(i>=85 && i<116);
    step();
    assert.equal(lawn.filter(b=>flock.birds.includes(b)).length,7);
    if (dog.nose.prey?.kind === 'goose' && dog.rig.play.stalk > .6) focus = true;
    for (const b of lawn) {
      if (b.state === 'display' && b.p.hiss>.6 && b.body) {
        bill ||= b.body.bones[b.body.index.jaw].rotation.x>.26;
        spread ||= b.mode === 'land' && b.p.fold<.32 && b.p.beat>.28;
      }
      if (b.state === 'rush') ran.add(b);
      if (b.mode === 'air' && !launched.has(b)) {
        assert(b.flight.chased && b.flight.onto==='water');
        assert(riverDepth(b.flight.x1,b.flight.z1)>.5);
        launched.set(b,i);
      }
    }
  }
  assert(focus && bill && spread && ran.size>=2);
  assert(launched.size>=2 && new Set(launched.values()).size>=2, 'staggered takeoff');
  assert([...launched.keys()].every(b=>b.mode==='water'));
  assert(events('hiss')[0].time < events('bark')[0].time);
  assert.equal(events('bark').length,2);
  assert(events('honk').length && events('flap').length>=4 && events('splash').length);
  for (const [kind, gap] of [['hiss',.49],['flap',.16],['bark',.55]]) {
    const calls = events(kind);
    for (let i=1; i<calls.length; i++) assert(calls[i].time-calls[i-1].time>=gap-1e-6,kind);
  }
  // Step the same birds with the player out of the way. No reload or respawn.
  const back = new Set();
  for (let i=0; i<700; i++) {
    flock.update(.1,10+i*.1,ctx,[]);
    for (const b of launched.keys()) if (b.flight?.onto==='land') back.add(b);
  }
  assert.equal(back.size,launched.size);
  assert(lawn.every(b=>flock.birds.includes(b) && b.mode==='land'));
  animals.dispose();
}

// On a walk, react to the flock once. Never pull the handler along or
// keep charging at the same geese after returning to heel.
{
  const {dog,p,animals,step,events} = walk(true);
  const start = p.position.clone();
  let pointed = false;
  for (let i=0; i<400; i++) {
    step();
    pointed ||= dog.family.prey?.kind === 'goose' && dog.rig.play.stalk>.65;
    assert(dog.owner.led && dog.owner.distance<2.75 && p.position.equals(start));
  }
  assert(pointed && !dog.family.prey && dog.owner.distance<1.6);
  const replies = events('bark');
  assert(replies.length>=1 && replies.length<=2 && replies.at(-1).time<3,'only during the encounter');
  animals.dispose();
}
console.log('Gallup geese passed. Warning, pursuit, flight, return and leash behavior verified.');
