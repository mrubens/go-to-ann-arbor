// node Assets/Tools/check-river-soak.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { PersonRig, PersonCrowd } = await import('../../Web/js/pedestrians.js');
const { dogRig, COAT_WATER } = await import('../../Web/js/dog-stride.js');
const { dressAs } = await import('../../Web/js/dog-walking.js');
const { clearRiverContact, riverContact, soakClothes, soakDog } = await import('../../Web/js/river-soak.js');
globalThis.__menorahWatch?.unref();

const makeRig = () => new PersonRig({ scale: 1, seed: 4.2 });
const player = makeRig(),
  visitor = makeRig();
const dog = { active: true, rig: dressAs(dogRig(3), 3) };
const cm = { entities: { person: { rig: player }, kayak: {}, cyclist: {} }, dog, activeMode: 'cyclist' };
soakClothes(player, 0, false, 0.12);
assert.equal(player.damp, undefined, 'dry figures need no water state');
for (let i = 0; i < 15; i++) soakClothes(player, 0.1, false, 1 / 30);
assert(player.damp.x > 0.96);
assert.deepEqual(player.damp.toArray().slice(1), [0, 0, 0]);
soakClothes(player, 0.48, false, 0.25);
assert(player.damp.y > 0.59 && player.damp.z === 0 && player.damp.w === 0);
const { cyclist, kayak } = cm.entities;
cyclist.riderRig = makeRig();
kayak.paddlerRig = makeRig();
riverContact(cm, 0.05);
assert.equal(cyclist.riderRig.damp, player.damp);
assert.equal(kayak.paddlerRig.damp, player.damp);
const base = player.damp.y;
cm.entities.person.rig = visitor;
dog.walk = { rig: player };
riverContact(cm, 0.1);
assert(player.damp.y < base && player.damp.y > base * 0.98);
assert(!visitor.damp);
cm.entities.person.rig = player;
dog.walk = null;

// Mirror draws can include a second person. The wetness uniform always
// belongs to the first, and is explicitly cleared if a dry walker takes over.
const mirror = new PersonCrowd(2, { player: true, farDistance: Infinity });
mirror.begin();
mirror.add(player);
mirror.add(visitor);
mirror.end();
assert(mirror.lods[0].soak.value.equals(player.damp));
mirror.begin();
mirror.add(visitor);
mirror.end();
assert.equal(mirror.lods[0].soak.value.length(), 0);
assert.equal(new PersonCrowd(1, { farDistance: Infinity }).lods[0].soak, null);

let reference;
for (const hz of [15, 24, 30, 60, 120]) {
  clearRiverContact(cm);
  assert.equal(player.damp.length() + dog.rig.pose[COAT_WATER], 0);
  const dt = 1 / hz;
  dog.swim = true;
  for (let i = 0; i < hz; i++) {
    soakClothes(player, 1, true, dt);
    soakDog(dog, dt);
  }
  assert(player.damp.x > 0.99 && player.damp.y > 0.99 && player.damp.z > 0.99);
  assert(player.damp.w > 0.24 && player.damp.w < 0.34);
  assert(dog.rig.pose[COAT_WATER] > 0.99);
  dog.swim = false;
  for (let i = 0; i < hz; i++) {
    dog.shake = 1 - i * dt;
    soakDog(dog, dt);
  }
  const coat = dog.rig.pose[COAT_WATER];
  assert(coat < 0.55 && coat > 0.48);
  for (let i = 0; i < hz * 12; i++) soakClothes(player, 0, false, dt);
  const dry = player.damp.toArray();
  if (reference) assert(dry.every((v, i) => Math.abs(v - reference[i]) < 1e-7));
  reference = dry;
  assert(player.damp.x < player.damp.y && player.damp.y < player.damp.z && player.damp.z < 0.7);
  for (let i = 0; i < hz * 180; i++) soakClothes(player, 0, false, dt);
  assert.equal(player.damp.length(), 0);
  dressAs(dog.rig, 1);
  assert.equal(dog.rig.pose[COAT_WATER], 0, 'a new dog should start dry');
}
console.log('Waterline, drying, shaking, changing modes, shared draw and resets pass at 15–120 Hz.');
