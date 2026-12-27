// node Assets/Tools/check-avatar.mjs (Node 22.15+). The avatar creator's looks on the real rigs, material and head
// pieces, offline: saved and edited looks on the person, cyclist and kayak rigs and through JSON, seed -1 keeping
// every other person as they were, feet on the ground and seated hands on their grips at the shortest and tallest
// heights, head pieces under helmets and hidden rigs, and no new shader programs, textures or materials per change.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { ThirdPersonControllerManager } = await import('../../Web/js/controllers.js');
const { PersonRig, PersonCrowd, PERSON_BONES, AVATAR_SEED, AVATAR_FACE_SEED, avatarLook, setAvatarLook, buildPersonGeometry, createPersonMaterial } =
  await import('../../Web/js/pedestrians.js');
const L = await import('../../Web/js/avatar-looks.js');
const A = await import('../../Web/js/avatar-accessories.js');
const { BODY_SPECS, carLayout } = await import('../../Web/js/cars.js');
const { drivingPosition, seatedDriver } = await import('../../Web/js/cockpit-layout.js');
const { outfitCar, driverMaterials } = await import('../../Web/js/cockpit.js');
const { motoRiderPose } = await import('../../Web/js/motorcycles.js');
globalThis.__menorahWatch?.unref();

const near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a} vs ${b}`);
const INFO = 34 * 4; // the look vec4 at the end of a rig's pose (STRIDE - 1)

// Editing a custom swatch can leave the name of its preset untouched.
// The face needs the same new tint as the ears, neck, hair and hands.
{
  const { paintPortrait, eyeFit } = await import('../../Web/js/avatar-skin.js');
  const look = { ...L.DEFAULT_LOOK };
  const tile = paintPortrait(L.resolveLook(look));
  for (const key of ['irisHex','hairColorHex','skinHex']) {
    const before = tile.version;
    look[key] = '#875531';
    assert.equal(paintPortrait(L.resolveLook(look)), tile);
    assert.equal(tile.version, before+1, key);
    paintPortrait(L.resolveLook(look));
    assert.equal(tile.version, before+1, 'reused tile');
  }
  // Check the lid sweep against the artwork at the two extremes. The
  // painted iris and closed eyelids occupy disjoint parts of one tile.
  const fit = fields => {
    assert.equal(paintPortrait(L.resolveLook({ ...look, ...fields })), tile);
    return eyeFit.value.clone();
  };
  const small = fit({ age: 81, eyes: 'hooded', eyeSize: -50 });
  const big = fit({ age: 8, eyes: 'round', eyeSize: 50 });
  const tilt = fit({ age: 8, eyes: 'upturned', eyeSize: 50 });
  assert.ok(small.x < 1 && small.y < small.x && big.x > 1 && big.y > big.x);
  assert.ok(big.w > small.w && tilt.z > big.z);
  for (const eye of [small, big, tilt]) {
    assert.ok(eye.x * 19 + 32.3 < 80 - 14, 'blink strip stays clear of iris');
    assert.ok(eye.y * (8.1 + 19 * eye.z) < 16, 'tilted lid stays within the closed eye strip');
  }
}

// A manager with the player's three rigs and their head pieces, as controllers.js makes them
function player() {
  const scene = new THREE.Group();
  const rig = () => new PersonRig(L.PLAYER_LOOK);
  const cm = Object.create(ThirdPersonControllerManager.prototype);
  cm.scene = scene;
  cm.entities = {
    person: { rig: rig(), avatar: A.makeAccessories(scene, 'person', 1) },
    cyclist: { riderRig: rig(), avatar: A.makeAccessories(scene, 'cyclist', 1) },
    kayak: { paddlerRig: rig(), avatar: A.makeAccessories(scene, 'kayak', 1) }
  };
  const rigs = () => [cm.entities.person.rig, cm.entities.cyclist.riderRig, cm.entities.kayak.paddlerRig];
  return { cm, scene, rigs };
}

const looks = Array.from({ length: 32 }, (_, i) => L.normalizeLook({
  ...Object.fromEntries(Object.entries(L.LOOK_FIELDS).map(([key, items]) => [key, items[i % items.length].id])),
  height: i % 2 ? .81 : 1.06, age: 8 + i * 2, nose: i - 13, eyeSpacing: i, gray: i * 3, hips: i - 15, freckles: 50
}));

// 1. Round trips, including actual first-version fields and partially corrupted data
{
  const { cm, rigs } = player();
  // A bare rig still supports the original seed before the player is dressed.
  cm.applyAvatar(null);
  for (const r of rigs()) {
    assert.deepEqual([...r.pose.slice(INFO, INFO + 4)].map((v) => +v.toFixed(5)), [4.2, 0, 1.02, 0.18]);
    assert.equal(r.s, 1);
    assert.equal(r.female, 0);
  }
  assert.equal(L.isCustom(null), false);
  assert.equal(L.isCustom(L.DEFAULT_LOOK), true);
  assert.deepEqual(L.rigLook(null), { ...L.PLAYER_LOOK, female: false });

  const storage = new Map();
  const store = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) };
  for (const [i, look] of [L.DEFAULT_LOOK, ...looks, ...L.STARTERS.map(s => s.look)].entries()) {
    const note = 'look ' + i;
    cm.applyAvatar(look);
    const want = L.rigLook(look);
    for (const r of rigs()) {
      assert.equal(r.seed, want.seed, note);
      assert.equal(r.pose[INFO], Math.fround(want.seed), note);
      assert.equal(r.pose[INFO + 1] % 2, want.female ? 1 : 0, note);
      near(r.pose[INFO + 2], want.girth, 1e-6, note + ' girth');
      near(r.pose[INFO + 3], want.hair, 1e-6, note + ' hair');
      assert.equal(r.s, want.scale);
      assert.equal(r.bind, new PersonRig({ female: want.female }).bind, note + ' bind');
    }
    {
      assert.equal(want.seed, AVATAR_SEED);
      const r = L.resolveLook(look);
      assert.equal(avatarLook.top.value.getHex(), new THREE.Color().setHex(r.top).getHex());
      assert.deepEqual(avatarLook.cut.value.toArray(), [r.bald, r.tailored, r.hood, r.quilt]);
      assert.deepEqual(avatarLook.wear.value.toArray(), [r.maizeBlue, r.sneaker, r.hasPack, r.stubble]);
      assert.deepEqual(avatarLook.trim.value.toArray(), [r.coatTrim, r.stripes, r.bootTrim]);
      assert.deepEqual(avatarLook.hems.value.toArray(), [Number(r.look.top === 'tee'), Number(r.look.legwear === 'shorts')]);
      // worn by every rig's set
      for (const set of [cm.entities.person.avatar, cm.entities.cyclist.avatar, cm.entities.kayak.avatar]) {
        assert.equal(set.worn.headwear, r.headwear === 'none' ? null : r.headwear);
        assert.equal(set.worn.eyes, r.eyewear === 'none' ? null : r.eyewear);
        assert.equal(set.worn.costume, r.costume === 'none' ? null : r.costume);
        assert.equal(set.worn.hair, r.hairAddOn === 'none' ? null : r.hairAddOn);
      }
    }
    assert.ok(L.saveLook(look, store));
    assert.ok(L.sameLook(L.loadLook(store), look), note + ' round trip');
  }
  const old = { height: .77, shape: 'narrow', hairStyle: 'wavy', hairColor: 'lavender', headwear: 'catEars',
    top: 'hoodie', topColor: 'rose', bottom: 'denim', shoes: 'white', bag: 'backpack', accent: 'teal' };
  storage.set(L.AVATAR_KEY, JSON.stringify({ v: 1, look: old }));
  assert.deepEqual(L.loadLook(store), { ...L.DEFAULT_LOOK, ...old });
  const original = L.normalizeLook({ ...old, age: 68, facial: 'goatee', eyewear: 'frames', jaw: 12, fixedHeight: true });
  const dressed = { ...original };
  for (const id of ['santa', 'elf']) {
    L.editLook(dressed, 'outfit', id);
    assert.deepEqual(dressed, { ...original, ...L.OUTFITS[id] }, id + ' changes clothing only');
    assert.deepEqual(L.rigLook(dressed), L.rigLook(original));
    assert.ok(L.saveLook(dressed, store));
    assert.deepEqual(L.loadLook(store), dressed);
    const resolved = L.resolveLook(dressed);
    assert.equal(resolved.top, resolved.accent);
    assert.deepEqual([resolved.coatTrim, resolved.stripes, resolved.bootTrim], id === 'santa' ? [1, 0, 1] : [2, 1, 2]);
  }
  L.editLook(dressed, 'headwear', 'santaHat');
  L.editLook(dressed, 'accent', 'teal');
  L.editLook(dressed, 'shoes', 'santaBoots');
  L.editLook(dressed, 'costume', 'santaBeard');
  const mixed = L.resolveLook(dressed);
  assert.deepEqual([mixed.coatTrim, mixed.stripes, mixed.bootTrim, mixed.costume], [2, 1, 1, 'santaBeard']);
  assert.equal(mixed.accent, L.resolveLook(old).accent);
  assert.equal(dressed.facial, original.facial);
  assert.equal(L.heightLabel(L.HEIGHT_MIN), `4'5"`);
  assert.equal(L.heightLabel(L.HEIGHT_MAX), `6'3"`);
  assert.equal(L.resolveLook({ shoes: 'chestnut' }).sneaker, 0);
  assert.equal(L.resolveLook({ shoes: 'maize' }).sneaker, 1);
  assert.equal(L.growth(8), .78);
  assert.equal(L.growth(65), 1);
  const draft = L.normalizeLook(null);
  L.editLook(draft, 'age', 8);
  assert.equal(draft.height, L.growth(8));
  L.editLook(draft, 'height', L.growth(12));
  L.editLook(draft, 'gray', L.graying(50));
  L.editLook(draft, 'age', 12);
  L.saveLook(draft, store);
  const resumed = L.loadLook(store);
  L.editLook(resumed, 'age', 50);
  L.editLook(resumed, 'age', 72);
  assert.equal(resumed.height, L.growth(12), 'keep chosen height when crossing the same suggested value');
  assert.equal(resumed.gray, L.graying(50), 'keep chosen gray amount through age changes');
  assert.deepEqual(L.normalizeLook({ ...old, age: 190, nose: NaN, gray: -1, iris: 'constructor' }),
    { ...L.DEFAULT_LOOK, ...old, age: 85 });
  // stale or broken saves fall back without throwing
  storage.set(L.AVATAR_KEY, '{not json');
  assert.equal(L.loadLook(store), null);
  storage.set(L.AVATAR_KEY, JSON.stringify({ v: 1, look: { skin: 'plaid', height: 9, headwear: 'cap' } }));
  const stale = L.loadLook(store);
  assert.equal(stale.skin, L.DEFAULT_LOOK.skin);
  assert.equal(stale.height, L.HEIGHT_MAX);
  assert.equal(stale.headwear, 'cap');
  L.saveLook(null, store);
  assert.equal(storage.has(L.AVATAR_KEY), false);
  const full = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('denied'); } };
  assert.equal(L.saveLook(old, full), false);
  assert.equal(L.loadLook(full), null);

  // A guest belongs to the current game. All everyday starters have an
  // equal chance and a full reset cannot repeat the last one.
  const everyday = L.STARTERS.filter(s => s.guestId);
  assert.deepEqual(everyday.map(s => s.name), ['Game Day', 'Explorer', 'Downtown', 'Snow Day']);
  for (const previous of [null, ...everyday]) {
    const choices = everyday.filter(s => s !== previous);
    for (const [i, next] of choices.entries()) {
      const players = new L.AvatarProfiles(store, () => (i + .5) / choices.length);
      if (previous) {
        players.restoreGuest(previous.guestId);
        assert.equal(players.resetGuest(), next);
      }
      assert.equal(players.guest, next);
    }
  }
  const unsaved = new L.AvatarProfiles(store);
  for (const { guestId, look } of everyday) {
    unsaved.restoreGuest(guestId);
    assert.equal(unsaved.playLook, look);
    cm.applyAvatar(unsaved.playLook);
    for (const r of rigs()) assert.equal(r.s, look.height);
    unsaved.resetGuest();
    assert.notEqual(unsaved.guest.guestId, guestId);
    const resumed = new L.AvatarProfiles(store, () => assert.fail('resuming a guest must not reroll'));
    resumed.restoreGuest(unsaved.guest.guestId);
    assert.equal(resumed.playLook, unsaved.playLook);
    assert.equal(resumed.active, -1);
    assert.deepEqual(resumed.profiles, []);
  }
  for (const stale of [undefined, null, 'elf', 'santa', 'retired', 1]) {
    unsaved.restoreGuest(stale);
    assert.ok(everyday.includes(unsaved.guest));
    assert.equal(unsaved.playLook, unsaved.guest.look);
  }
  assert.equal(storage.has(L.AVATAR_KEY), false);

  // A starter is an editable copy. The saved player needs no template id
  // and a second player can start from the original again.
  assert.equal(new Set(L.STARTERS.map(s => s.name)).size, L.STARTERS.length);
  for (const name of ['Santa', 'Elf']) {
    const { look } = L.STARTERS.find(s => s.name === name);
    assert.deepEqual({ ...look, ...L.OUTFITS[name.toLowerCase()] }, look, name + ' wears the complete outfit');
  }
  for (const { name, look } of L.STARTERS) {
    const original = { ...look };
    const draft = L.normalizeLook(look);
    assert.deepEqual(draft, original, name + ' uses only supported editor values');
    L.editLook(draft, 'age', 9);
    assert.equal(draft.height, L.growth(9));
    L.editLook(draft, 'age', 73);
    assert.equal(draft.gray, L.graying(73));
    L.editLook(draft, 'hairColor', 'mint');
    L.editLook(draft, 'top', 'hoodie');
    L.editLook(draft, 'headwear', 'none');
    assert.deepEqual(look, original);
    const family = new L.AvatarProfiles(store);
    assert.ok(family.save(-1, 'Alex', draft));
    assert.ok(family.save(-1, 'Sam', look));
    const reopened = new L.AvatarProfiles(store);
    assert.deepEqual(reopened.profiles.map(({name,look})=>({name,look})), [{ name: 'Alex', look: draft }, { name: 'Sam', look: original }]);
    assert.deepEqual(reopened.profiles, family.profiles);
    assert.notEqual(reopened.profiles[0].id,reopened.profiles[1].id);
    storage.clear();
  }

  // The first save stays put on upgrade and new players get independent slots.
  for (const v of [1, 2]) {
    const original = JSON.stringify({ v, look: old });
    storage.set(L.AVATAR_KEY, original);
    const family = new L.AvatarProfiles(store);
    family.restoreGuest('explorer');
    assert.equal(family.resetGuest(), null);
    assert.equal(family.guest, null);
    assert.deepEqual(family.playLook, L.normalizeLook(old));
    assert.equal(storage.get(L.AVATAR_KEY), original, 'opening the editor preserves the original save');
    assert.equal(family.active, 0);
    assert.deepEqual(family.profiles[0], { id:'old-0', name: 'Player 1', look: L.normalizeLook(old) });
    const draft = { ...looks[0] };
    assert.ok(family.save(-1, '  Alex   J. ', draft));
    draft.hairStyle = 'different';
    assert.ok(family.save(-1, '', looks[1]));
    assert.ok(family.select(1));
    const copy = new L.AvatarProfiles(store);
    assert.deepEqual(copy.profiles.map(p => p.name), ['Player 1', 'Alex J.', 'Player 3']);
    assert.deepEqual(copy.look, looks[0]);
    assert.deepEqual(JSON.parse(storage.get(L.AVATAR_KEY)).look, copy.look);
    assert.ok(copy.save(1, 'Riley', looks[2]));
    assert.deepEqual(copy.profiles[0].look, L.normalizeLook(old));
    assert.deepEqual(copy.profiles[2].look, looks[1]);
    assert.equal(copy.select(-1), false);
    assert.equal(copy.remove(9), false);
    assert.ok(copy.remove(0));
    assert.equal(copy.active, 0);
    assert.deepEqual(L.loadLook(store), looks[2]);
    assert.ok(copy.remove(0));
    assert.deepEqual(L.loadLook(store), looks[1]);
    assert.ok(copy.remove(0));
    assert.equal(copy.active, -1);
    assert.equal(copy.look, null);
    assert.ok(everyday.includes(copy.guest));
    assert.equal(storage.has(L.AVATAR_KEY), false);
  }
  const guest = new L.AvatarProfiles(full);
  assert.equal(guest.save(-1, 'Sam', looks[3]), false);
  assert.equal(guest.saved, false);
  assert.equal(guest.save(-1, 'Sam', looks[4]), false);
  guest.select(0);
  assert.equal(guest.resetGuest(), null);
  assert.equal(guest.guest, null);
  assert.deepEqual(guest.playLook, looks[3], 'a session-only choice also survives reset');
  assert.deepEqual(guest.look, looks[3], 'even without storage, same-name players have independent slots');
  storage.set(L.AVATAR_KEY, JSON.stringify({ v: 3, active: 2, profiles: [
    { name: 'A', look: looks[0] }, null, { name: 'B', look: looks[1] }, { look: 'broken' }
  ] }));
  const recovered = new L.AvatarProfiles(store);
  assert.deepEqual(recovered.profiles.map(p => p.name), ['A', 'B']);
  assert.deepEqual(recovered.look, looks[1], 'a corrupt sibling does not change the active player');
}

// 2. Seed -1 alone wears the uniforms: no NPC, rider, shop or bus person has a seed
// that low. Every PersonRig the town makes takes a seed of i * k + c from positive numbers.
{
  const isCustom = (seed) => (seed <= AVATAR_SEED + 0.5 ? 1 : 0); // the material's step(info.x, -0.5)
  assert.equal(isCustom(-1), 1);
  assert.equal(isCustom(0), 0); // the crowd's warm-up zeros
  assert.equal(isCustom(L.PLAYER_LOOK.seed), 0);
  assert.equal(AVATAR_FACE_SEED, L.PLAYER_LOOK.seed);
  const web = new URL('../../Web/js/', import.meta.url);
  for (const f of readdirSync(web).filter((n) => n.endsWith('.js'))) {
    const src = readFileSync(new URL(f, web), 'utf8');
    for (const m of src.matchAll(/new PersonRig\(\{\s*seed:\s*([^,}]+)/g)) assert.ok(!/^\s*-/.test(m[1]), `${f}: a negative seed ${m[1]}`);
  }
}

// 3. Feet on the ground at the shortest and tallest, standing and walking; hands on their grips seated
{
  const ground = () => 0;
  const at = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const scale of [L.HEIGHT_MIN, L.HEIGHT_MAX]) {
    const rig = new PersonRig(L.PLAYER_LOOK);
    rig.update(1 / 60, 0, 0, 0, ground);
    rig.applyLook({ ...L.rigLook({ ...L.DEFAULT_LOOK, height: scale, headwear: 'cap' }) });
    assert.equal(rig.placed, false, 'a new height stands them again');
    let z = 0;
    for (let i = 0; i < 240; i++) rig.update(1 / 60, 0, 0, 0, ground);
    for (const bone of [PERSON_BONES.FOOT_L, PERSON_BONES.FOOT_R]) {
      rig.boneTransform(bone, at, q);
      near(at.y, 0.08 * scale, 0.012, `standing ankle at ${scale}`);
    }
    let lowest = Infinity, highest = -Infinity;
    for (let i = 0; i < 300; i++) {
      z += 1.3 / 60;
      rig.update(1 / 60, 0, z, 0, ground);
      for (const bone of [PERSON_BONES.TOE_L, PERSON_BONES.TOE_R]) {
        rig.boneTransform(bone, at, q);
        lowest = Math.min(lowest, at.y);
      }
      rig.boneTransform(PERSON_BONES.FOOT_L, at, q);
      highest = Math.max(highest, at.y);
    }
    assert.ok(lowest > -0.01 && lowest < 0.04, `walking toes reach the ground at ${scale}: ${lowest}`);
    assert.ok(highest < 0.3 * scale + 0.08, `a walking foot stays low at ${scale}`);
    // the head joint scales with them (what the head pieces sit on)
    rig.headTransform(at, q);
    near(rig.pose[2 * 8 + 7], scale, 1e-6, 'head scale');
  }

  // where a fitted rig's hand is: at its forearm's end, its grip 7 cm (scaled) on along the palm
  const handGap = (rig, i) => {
    const grip = (15 + i) * 8, fore = (4 + 2 * i) * 8, a = rig.pose;
    if (!(a[grip + 7] > 0)) return 0;
    const qf = new THREE.Quaternion(a[fore], a[fore + 1], a[fore + 2], a[fore + 3]);
    const side = i ? -1 : 1, j = rig.bind[4 + 2 * i];
    const wrist = new THREE.Vector3(j.x + side * Math.sin(0.14) * 0.255, j.y - Math.cos(0.14) * 0.255, j.z)
      .applyQuaternion(qf).multiplyScalar(a[fore + 7]).add(new THREE.Vector3(a[fore + 4], a[fore + 5], a[fore + 6]));
    const qg = new THREE.Quaternion(a[grip], a[grip + 1], a[grip + 2], a[grip + 3]);
    const palm = new THREE.Vector3(0, 0.07 * rig.s, 0).applyQuaternion(qg).add(new THREE.Vector3(a[grip + 4], a[grip + 5], a[grip + 6]));
    return wrist.distanceTo(palm);
  };
  const pelvis = (rig) => rig.boneTransform(PERSON_BONES.PELVIS, new THREE.Vector3(), new THREE.Quaternion());
  const materials = driverMaterials();
  for (const shape of ['narrow', 'classic']) for (const scale of [L.HEIGHT_MIN, 0.86, 1, L.HEIGHT_MAX]) {
    const look = L.rigLook({ ...L.DEFAULT_LOOK, height: scale, shape, bag: 'backpack' });
    // at the wheel of a sedan and a pickup
    for (const name of ['sedan', 'pickup']) {
      const pivot = new THREE.Group();
      const cp = outfitCar(pivot, BODY_SPECS[name], materials);
      cp.update({ steerAngle: 0.2, speed: 4 }, 0.1, true);
      const rig = new PersonRig();
      rig.applyLook(look);
      rig.perch(cp.seat, cp.driver());
      for (let i = 0; i < 2; i++) assert.ok(handGap(rig, i) < 0.01, `${name} hand ${i} off the forearm at ${scale}: ${handGap(rig, i)}`);
      const seat = cp.seat.getWorldPosition(new THREE.Vector3());
      assert.ok(pelvis(rig).distanceTo(seat) < 0.75, `${name} hips left the seat at ${scale}`);
      if (scale >= 1) {
        const ref = new PersonRig({ ...L.PLAYER_LOOK, scale, female: look.female });
        ref.perch(cp.seat, cp.driver());
        near(pelvis(rig).distanceTo(pelvis(ref)), 0, 1e-6, 'a tall driver sits as before');
      }
    }
    // on a scooter and a sport bike's saddle
    for (const kind of ['scooter', 'sportbike']) {
      const root = new THREE.Group();
      const rig = new PersonRig();
      rig.applyLook(look);
      rig.perch(root, motoRiderPose(kind));
      for (let i = 0; i < 2; i++) assert.ok(handGap(rig, i) < 0.01, `${kind} hand ${i} at ${scale}`);
    }
    // the player's road bike: on the saddle, hands at the bars
    {
      const frame = new THREE.Group();
      const bike = { seat: new THREE.Vector3(0, 0.98, -0.28), bars: new THREE.Vector3(0, 0.98, 0.4), gripHalf: 0.22, bracket: new THREE.Vector3(0, 0.34, -0.145), crankLength: 0.17 };
      const rig = new PersonRig();
      rig.applyLook(look);
      rig.ride(frame, 0.4, bike);
      for (let i = 0; i < 2; i++) assert.ok(handGap(rig, i) < 0.01, `bike hand ${i} at ${scale}`);
      const p = pelvis(rig);
      assert.ok(Math.abs(p.z - (bike.seat.z + 0.03)) < 0.11 && p.y > bike.seat.y, `bike hips at ${scale}`);
    }
    // in the kayak, hands on the shaft
    {
      const root = new THREE.Group();
      const hands = [new THREE.Vector3(0.36, 0.55, 0.2), new THREE.Vector3(-0.36, 0.55, 0.2)];
      const rig = new PersonRig();
      rig.applyLook(look);
      rig.paddle(root, new THREE.Vector3(0, 0.02, -0.14), hands, 0.2, 'kayak');
      for (let i = 0; i < 2; i++) assert.ok(handGap(rig, i) < 0.01, `kayak hand ${i} at ${scale}`);
      // the shaft within the short paddler's reach once they've slid forward
      const grip = new THREE.Vector3(rig.pose[15 * 8 + 4], rig.pose[15 * 8 + 5], rig.pose[15 * 8 + 6]);
      assert.ok(grip.distanceTo(hands[0]) < 0.06, `kayak grip short of the shaft at ${scale}: ${grip.distanceTo(hands[0])}`);
    }
  }
}

// The holiday hats used to poke through low roofs. Check the actual vertices
// against each cabin, including the side rails and a car tilted on a slope.
{
  const rig = new PersonRig(), set = A.makeAccessories(new THREE.Group(), 'driver', 1);
  const car = new THREE.Group(), seat = new THREE.Group(), point = new THREE.Vector3();
  car.add(seat);
  car.rotation.set(.24, -.7, .18);
  car.updateMatrixWorld(true);
  const toCar = car.matrixWorld.clone().invert();
  for (const spec of Object.values(BODY_SPECS)) {
    const body = carLayout(spec), layout = drivingPosition(spec, body), driver = seatedDriver(layout);
    seat.position.copy(layout.seat);
    for (const [age, height] of [[40, 1], [8, L.HEIGHT_MIN], [8, L.HEIGHT_MAX], [75, L.HEIGHT_MAX]]) {
      for (const headwear of ['santaHat', 'elfHat', 'cap']) {
        const look = L.normalizeLook({ ...L.DEFAULT_LOOK, age, height, fixedHeight: true, headwear });
        rig.applyLook(L.rigLook(look));
        A.wear(set, L.resolveLook(look));
        rig.perch(seat, driver(.45, .5));
        A.place(set, rig, true);
        const hat = set.headwear, pos = hat.geometry.attributes.position;
        assert.ok(hat.visible && hat.scale.y > 0, headwear);
        const local = toCar.clone().multiply(hat.matrixWorld);
        let gap = Infinity;
        for (let i = 0; i < pos.count; i++) {
          const { x, y, z } = point.fromBufferAttribute(pos, i).applyMatrix4(local);
          const c = body.cabin(z);
          gap = Math.min(gap, body.cabinTop(c, x) - y, c.railX - Math.abs(x));
        }
        assert.ok(gap > .01, `${headwear} in ${spec.name} at ${age}/${height} has ${gap} m clearance`);
        rig.update(1 / 60, 0, 0, 0, () => 0);
        A.place(set, rig, true);
        near(hat.scale.y, height * set.fit, 1e-6, 'full hat height on foot');
        assert.equal(hat.scale.x, hat.scale.y, 'original side on foot');
      }
    }
  }
}

// Custom dyes persist independently of the cut and its fixed trim.
{
  const draft = L.normalizeLook({ headwear:'helmet', eyewear:'round', helmetColorHex:'#F49102',
    frameColorHex:'#07eAe0', bottom:'stripes', bottomHex:'#A8FFCF', shoes:'santaBoots', shoesHex:'#042178',
    skinHex:'red', irisHex:'#abcdef0', ageHex:'#abcdef' });
  assert.equal(draft.frameColorHex,'#07eae0');
  assert(!draft.skinHex && !draft.irisHex && !draft.ageHex);
  const look = L.resolveLook(draft);
  assert.deepEqual([look.frame,look.helmet,look.stripes,look.legs,look.upper,look.bootTrim],
    [0x07eae0,0xf49102,1,0xa8ffcf,0x042178,1]);
  const store = { getItem() { return this.data; }, setItem(k,v) { this.data=v; } };
  const family = new L.AvatarProfiles(store);
  family.save(-1,'Lou',draft);
  L.editLook(draft,'shoes',draft.shoes);
  assert(!draft.shoesHex && draft.helmetColorHex && !L.sameLook(draft,family.playLook));
  family.save(-1,'Sam',draft);
  const copy = new L.AvatarProfiles(store);
  assert(!copy.playLook.shoesHex);
  copy.select(0);
  assert.equal(copy.playLook.shoesHex,'#042178');
  const set = A.makeAccessories(new THREE.Group(),'custom',7);
  A.wear(set,look);
  const shell = set.headwear.geometry.attributes.color.array, frame = set.eyes.geometry.attributes.color.array;
  A.setTints(0,0,0,0xff0000,0xff0000);
  const initial = shell.slice(), eyes = frame.slice();
  A.setTints(0,0,0,0x00ff00,0xff0000);
  assert.deepEqual(shell,initial);
  assert.notDeepEqual(frame,eyes);
  A.setTints(0,0,0,0x00ff00,0x0000ff);
  assert(shell.some((v,i)=>v!==initial[i]));
  assert(shell.some((v,i)=>i%3===0 && v===initial[i] && v>0),'helmet retains its trim');
}

// 4. Head pieces: under a helmet only the glasses and beard, none on a hidden rig or from inside the head, scaled with the rig
{
  const scene = new THREE.Group();
  const set = A.makeAccessories(scene, 'test', 7);
  A.wear(set, L.resolveLook({ headwear: 'cap', hairStyle: 'ponytail', eyewear: 'round' }));
  const rig = new PersonRig();
  rig.applyLook(L.rigLook({ ...L.DEFAULT_LOOK, height: 0.8 }));
  rig.update(1 / 60, 0, 0, 0, () => 0);
  A.place(set, rig, true);
  assert.deepEqual([set.headwear.visible, set.hair.visible, set.eyes.visible], [true, true, true]);
  near(set.headwear.scale.x / 0.8, 1, 1e-6, 'cap scales with the skull');
  // a cap or beanie presses the hair flat under it (style.w), so its crown isn't buried in a full head of hair
  for (const [id, flat] of [['none', 0], ['cap', 1], ['beanie', 1], ['santaHat', 1], ['elfHat', 1], ['catEars', 0.6]]) {
    assert.equal(L.resolveLook({ ...looks[0], headwear: id }).flat, flat, id + ' flat');
  }
  const head = new THREE.Vector3(), q = new THREE.Quaternion();
  rig.headTransform(head, q);
  assert.ok(set.eyes.position.distanceTo(head) < 1e-6, 'pieces sit on the head joint');
  A.place(set, rig, true, false); // a helmet on
  assert.deepEqual([set.headwear.visible, set.hair.visible, set.eyes.visible], [false, false, true]);
  A.place(set, rig, false); // hidden, or the view from inside the head
  assert.deepEqual([set.headwear.visible, set.hair.visible, set.eyes.visible], [false, false, false]);
  const empty = new PersonRig(); // never posed: its head's scale is 0
  empty.pose.fill(0);
  A.place(set, empty, true);
  assert.equal(set.headwear.visible || set.eyes.visible, false);
  A.wear(set, { headwear: 'none', hairAddOn: 'none', eyewear: 'none' });
  A.place(set, rig, true);
  assert.deepEqual([set.headwear.visible, set.hair.visible, set.eyes.visible], [false, false, false]);
  A.hideAccessories(set);
  // a run of the code after takes the set a previous run left away
  assert.equal(scene.children.filter((c) => c.name.startsWith('PlayerAvatar-test-')).length, 3, 'one mesh per piece worn');
  A.makeAccessories(scene, 'test', 8);
  assert.equal(scene.children.filter((c) => c.name.startsWith('PlayerAvatar-test-')).length, 0);
  // controllers.js passes the helmets and the inside view on every path that places them
  const src = readFileSync(new URL('../../Web/js/controllers.js', import.meta.url), 'utf8');
  assert.ok(src.includes('placeAccessories(p.avatar, p.rig, !this.viewInside, !h.isMesh)'));
  assert.ok(src.includes("placeAccessories(b.avatar, b.riderRig, !(this.viewInside && this.activeMode === 'cyclist'), !b.helmet.visible)"));
  assert.ok(src.includes('!helmet?.visible && !thrown'));
  assert.equal((src.match(/hideAccessories\(/g) || []).length, 4);
  // every piece builds, from the two shared materials, with no textures
  for (const id of ['catEars', 'cap', 'beanie', 'headband', 'crown', 'round', 'shades', 'frames', 'ponytail', 'puffs', 'bun']) {
    const kind = ['round', 'shades', 'frames'].includes(id) ? 'eyewear' : ['ponytail', 'puffs', 'bun'].includes(id) ? 'hairAddOn' : 'headwear';
    A.wear(set, { headwear: 'none', hairAddOn: 'none', eyewear: 'none', [kind]: id });
    const m = set[kind === 'eyewear' ? 'eyes' : kind === 'hairAddOn' ? 'hair' : 'headwear'];
    assert.ok(A.ACCESSORY_MATERIALS.includes(m.material), id);
    const g = m.geometry, n = g.attributes.position.count;
    assert.ok(n > 30 && g.attributes.color.itemSize === 3 && !g.attributes.uv, id);
    assert.ok(g.attributes.position.array.every(Number.isFinite), id + ' has a bad vertex');
    if (id === 'frames' || id === 'ponytail') {
      // Closed tubes must point outwards for lighting and back-face culling.
      const pos = g.attributes.position, a = new THREE.Vector3(), b = a.clone(), c = a.clone();
      let volume = 0;
      for (let i = 0; i < n; i += 3) {
        a.fromBufferAttribute(pos, i);
        b.fromBufferAttribute(pos, i + 1);
        c.fromBufferAttribute(pos, i + 2);
        volume += a.dot(b.cross(c));
      }
      assert.ok(volume > 0, id + ' is inside out');
    }
    g.computeBoundingBox();
    assert.ok(g.boundingBox.max.y < 0.3 && g.boundingBox.min.y > -0.12, `${id} sits on the head (${g.boundingBox.min.y}..${g.boundingBox.max.y})`);
  }
  for (const m of A.ACCESSORY_MATERIALS) {
    assert.equal(m.vertexColors, true);
    for (const v of Object.values(m)) assert.ok(!v?.isTexture);
  }
  // From underneath, the returned edge must meet the skull all the way
  // around. A bare shell and a separate floating band leave sky visible.
  for (const headwear of ['cap', 'beanie', 'santaHat', 'elfHat']) {
    for (const [age, shape] of [[8, 'narrow'], [35, 'classic'], [85, 'narrow']]) {
      A.wear(set, L.resolveLook({ headwear, age, shape, eyewear: 'frames' }));
      A.place(set, rig, true);
      near(set.headwear.scale.x, set.eyes.scale.x, 1e-6, 'headgear fit');
      assert.ok(set.headwear.position.distanceTo(head) < 1e-6);
    }
    const g = set.headwear.geometry;
    const mesh = new THREE.Mesh(g, set.headwear.material);
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    for (let i = 0; i < 36; ++i) {
      const a = 2 * Math.PI * (i + .31) / 36;
      ray.ray.origin.set(.09 * Math.sin(a), 0, .101 * Math.cos(a));
      assert.ok(ray.intersectObject(mesh).length, headwear + ' has a gap at ' + i);
    }
    if (headwear === 'santaHat' || headwear === 'elfHat') {
      g.computeBoundingBox();
      assert.ok(g.boundingBox.max.y < .4 && g.boundingBox.min.y > .07);
      A.setTints(0xff0000, 0);
      const red = g.attributes.color.array.slice();
      A.setTints(0x0000ff, 0);
      const blue = g.attributes.color.array;
      assert.ok(red.every(Number.isFinite) && blue.every(Number.isFinite));
      let fixed = 0, dyed = 0;
      for (let i = 0; i < red.length; i += 3) {
        if (red[i] === blue[i] && red[i + 2] === blue[i + 2]) ++fixed;
        else if (red[i] > 0 && blue[i + 2] > 0) ++dyed;
      }
      assert.ok(fixed && dyed, 'keep the trim when dyeing the hat');
      continue;
    }
    // Even the bill, button and underside change with Accessory color.
    for (const accent of [0xff0000, 0x0000ff]) {
      A.setTints(accent, 0x00ff00);
      const c = g.attributes.color;
      for (let i = 0; i < c.count; ++i) {
        assert.equal(c.getY(i), 0);
        assert.ok(accent === 0xff0000 ? c.getX(i) > 0 && c.getZ(i) === 0 : c.getZ(i) > 0 && c.getX(i) === 0);
      }
    }
  }
  for (const headwear of ['santaHat', 'elfHat']) {
    A.wear(set, L.resolveLook({ ...L.OUTFITS.santa, headwear, hairStyle: 'ponytail' }));
    A.place(set, rig, true);
    assert.ok(set.headwear.visible && !set.hair.visible && set.costume.visible);
    assert.ok(set.costume.geometry.attributes.position.array.every(Number.isFinite));
    A.place(set, rig, true, false);
    assert.ok(!set.headwear.visible && set.costume.visible);
    A.place(set, rig, false);
    assert.ok(!set.costume.visible);
  }
  A.wear(set, L.resolveLook({ ...L.OUTFITS.santa, jaw: -50 }));
  A.place(set, rig, true);
  const width = set.costume.scale.x, hat = set.headwear.scale.x;
  A.wear(set, L.resolveLook({ ...L.OUTFITS.santa, jaw: 50 }));
  A.place(set, rig, true);
  assert.ok(set.costume.scale.x > width && set.headwear.scale.x === hat, 'fit the beard to the jaw only');
  // glasses at the eyes: about 1.627 m up, the bridge about 95 mm ahead of the head's axis
  A.wear(set, { headwear: 'none', hairAddOn: 'none', eyewear: 'round' });
  const eyes = set.eyes.geometry;
  eyes.computeBoundingBox();
  near(eyes.boundingBox.max.z + -0.012, 0.099, 0.008, 'lens plane');
  near((eyes.boundingBox.max.y + eyes.boundingBox.min.y) / 2 + 1.52, 1.62, 0.02, 'eye line');
}

// 5. No new programs, textures or materials per change, and nothing allocated per frame
{
  for (const forceWebGL of [true, false]) {
    const renderer = new THREE.WebGPURenderer({ forceWebGL, canvas: { width: 64, height: 64, style: {} } });
    renderer.hasFeature = () => false;
    renderer._bindings = { getSharedBindGroup: (group) => group };
    renderer.hasCompatibility = () => true;
    renderer.backend.renderer = renderer;
    const Builder = forceWebGL ? THREE.GLSLNodeBuilder : THREE.WGSLNodeBuilder;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
    const build = (mesh) => {
      const b = new Builder(mesh, renderer);
      b.scene = scene;
      b.camera = camera;
      b.material = b.context.material = mesh.material;
      b.build();
      return b.vertexShader + '\n//--\n' + b.fragmentShader;
    };
    // the crowd's near and far materials read the uniforms; an edit changes values only, not either program
    const crowd = new PersonCrowd(4);
    const [nearMesh, , farMesh] = crowd.meshes;
    const [playerMesh] = new PersonCrowd(1, { player: true, farDistance: Infinity }).meshes;
    const before = [build(nearMesh), build(farMesh), build(playerMesh)];
    assert.ok(before[2].includes('avatarShape') && before[2].includes('avatarNormal'));
    assert.ok(!before[0].includes('avatarShape'));
    for (const src of before) {
      for (const name of ['avatar_skin', 'avatar_top', 'avatar_cut', 'avatar_wear', 'avatar_style', 'avatar_pack']) assert.ok(src.includes(name), `${name} in both paths`);
    }
    assert.ok(before[2].includes('avatar_trim') && !before[0].includes('avatar_trim') && !before[1].includes('avatar_trim'));
    setAvatarLook(L.resolveLook(L.OUTFITS.santa));
    assert.equal(build(playerMesh), before[2], 'a costume made a new program');
    setAvatarLook(L.resolveLook(looks[0]));
    setAvatarLook(L.resolveLook(looks[2]));
    assert.deepEqual([build(nearMesh), build(farMesh), build(playerMesh)], before, 'a new look made a new program');
    // the head pieces' materials make the same program as the town's plain vertex-coloured standard materials
    const geo = new THREE.BoxGeometry().toNonIndexed();
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
    const town = build(new THREE.Mesh(geo, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.62 })));
    for (const m of A.ACCESSORY_MATERIALS) assert.equal(build(new THREE.Mesh(geo, m)), town, m.name + ' made a program of its own');
  }

  // changing the look over and over makes no textures and no materials, and no more geometry than the pieces
  const { cm, scene } = player();
  const texture0 = new THREE.Texture().id, material0 = new THREE.Material().id;
  // every piece on once: each rig's set then holds its one mesh per piece, and no edit after adds another
  for (const id of ['catEars', 'cap', 'beanie', 'headband', 'crown', 'helmet']) cm.applyAvatar(L.normalizeLook({ ...L.DEFAULT_LOOK, headwear: id, eyewear: id === 'cap' ? 'shades' : 'round', hairStyle: id === 'cap' ? 'ponytail' : 'puffs' }));
  cm.applyAvatar({ hairStyle: 'bun', eyewear: 'frames' });
  cm.applyAvatar(L.OUTFITS.santa);
  cm.applyAvatar(L.OUTFITS.elf);
  const meshes0 = scene.children.length;
  assert.equal(scene.children.filter((c) => c.name.startsWith('PlayerAvatar-')).length, 3 * 15, 'one mesh per piece per rig');
  for (let k = 0; k < 3; k++) for (const look of looks) cm.applyAvatar(L.isCustom(look) ? L.normalizeLook(look) : null);
  assert.equal(new THREE.Texture().id, texture0 + 1, 'an edit made a texture');
  assert.equal(new THREE.Material().id, material0 + 1, 'an edit made a material');
  assert.equal(scene.children.length, meshes0, 'an edit added meshes');
  const geometries = new Set(scene.children.map((m) => m.geometry));
  assert.ok(geometries.size === 15, 'one geometry per piece, shared by the rigs');

  // what runs every frame: placing the pieces and framing the preview, written without `new`, literals or closures
  const bodies = [A.place.toString(), (await import('../../Web/js/avatar-preview.js')).AvatarPreview.prototype.draw.toString()];
  for (const body of bodies) {
    assert.ok(!/\bnew\b|=>|\[\s*\]|\{\s*[a-z]+:/.test(body.replace(/^[^{]*\{/, '')), 'per-frame allocation in ' + body.slice(0, 40));
  }
  const rig = new PersonRig();
  rig.update(1 / 60, 0, 0, 0, () => 0);
  const set = cm.entities.person.avatar;
  A.wear(set, { headwear: 'beanie', hairAddOn: 'puffs', eyewear: 'shades' });
  const pos = set.headwear.position, quat = set.headwear.quaternion;
  A.place(set, rig, true);
  assert.equal(set.headwear.position, pos);
  assert.equal(set.headwear.quaternion, quat);
}

// The two detailed crowd meshes should agree on the underside of the
// jaw. Check the full range of the shader's independent morphs. A narrow
// chin used to come to a sharp point and drop away at the LOD change.
for (const female of [0, 1]) for (const breadth of [-.51, 1.09]) {
  const chins = [1, 2].map(detail => {
    const { skin, position: p, femaleDelta: f, hairDelta: h } = buildPersonGeometry(detail).attributes;
    let chin = Infinity, jaw = Infinity;
    let nose = -Infinity, lips = -Infinity;
    for (let i = 0; i < skin.count; ++i) {
      if (skin.getW(i) !== 5) continue;
      const x = p.getX(i) + f.getX(i) * female + h.getX(i) * breadth;
      const y = p.getY(i) + f.getY(i) * female + h.getY(i) * breadth;
      const z = p.getZ(i) + f.getZ(i) * female + h.getZ(i) * breadth;
      if (z > .044) chin = Math.min(chin, y);
      if (z > .014 && Math.abs(x) > .027) jaw = Math.min(jaw, y);
      // Find the same features by their bind coordinates. In profile
      // the two morphs used to push the lips in front of the nose.
      const bindY = p.getY(i);
      if (bindY > 1.580 && bindY < 1.603) nose = Math.max(nose, z);
      if (bindY > 1.543 && bindY < 1.562) lips = Math.max(lips, z);
    }
    assert.ok(nose - lips > .007 && nose - lips < .021, 'nose and mouth in profile');
    assert.ok(jaw >= chin && jaw - chin < .008, 'rounded turn under the chin');
    return chin;
  });
  near(chins[0], chins[1], .002, 'chin height across the crowd distance change');
}

// A hairline viewed against the sky should close into the forehead.
// Compare the last ring to the actual triangle behind it. A sharp
// difference in normals leaves a line that travels with the sunlight.
for (const detail of [1, .5]) {
  const geo = buildPersonGeometry(detail);
  const { skin, position, normal, extra, hairDelta } = geo.attributes;
  const head = new THREE.BufferGeometry();
  head.setAttribute('position', position);
  head.setAttribute('normal', normal);
  head.setIndex(Array.from(geo.index.array).filter(i => skin.getW(i) === 5));
  const mesh = new THREE.Mesh(head, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster();
  let checked = 0;
  for (let i = 0; i < skin.count; i++) {
    if (skin.getW(i) !== 6 || extra.getZ(i) !== 1 || Math.abs(extra.getX(i) - .25) > .14) continue;
    const root = new THREE.Vector3().fromBufferAttribute(position, i);
    root.add(new THREE.Vector3().fromBufferAttribute(hairDelta, i));
    const inward = new THREE.Vector3(-root.x, 0, -.012 - root.z).normalize();
    ray.set(root.clone().addScaledVector(inward, -.1), inward);
    const hit = ray.intersectObject(mesh)[0];
    assert.ok(hit && hit.distance < .1, 'exposed edge of the hair shell');
    const light = new THREE.Vector3().fromBufferAttribute(normal, i);
    assert.ok(light.angleTo(hit.normal) < (detail === 1 ? .12 : .28), 'abrupt change in light at the hairline');
    checked++;
  }
  assert.ok(checked >= 5, 'missing fringe');
  mesh.material.dispose();
  head.dispose();
}

// The outer locks must start on the crown, including both ends of
// the wrap at the part. The lining returns on the inside of the cut.
for (const detail of [1, .5, 0]) {
  const { HAIR_JOIN } = await import('../../Web/js/wardrobe.js');
  const { skin, position, extra, normal, femaleDelta, hairDelta } = buildPersonGeometry(detail).attributes;
  const crown = new Map(), locks = [], lengths = new Set();
  const key = i => Math.round(extra.getX(i) * 10000) % 10000;
  const full = (axis, i) => position[axis](i) + hairDelta[axis](i);
  const cheeks = new Set();
  for (let i = 0; i < skin.count; ++i) {
    const along = extra.getZ(i);
    if (!locks.length && skin.getW(i) === 6 && Math.abs(along - HAIR_JOIN) < 1e-6) crown.set(key(i), i);
    if (skin.getW(i) !== 7) continue;
    lengths.add(along);
    if (along === 0) locks.push(i);
    if (along < .22 || along > .46) continue;
    const x = full('getX', i), z = full('getZ', i);
    if (z > .03 && Math.abs(x) > .063) cheeks.add(Math.sign(x));
    assert.ok(z < .04 || Math.abs(x) > .05, 'keep the eyes and mouth clear');
  }
  assert.equal(cheeks.size, 2, 'locks frame both cheeks in front of the ears');
  assert.ok(lengths.size > 2 && locks.length > 2, 'strands run the length of each lock');
  assert.equal(locks.length, crown.size * 2 + 1, 'lined cut spans the crown');
  for (const i of locks.slice(0, crown.size + 1)) {
    const j = crown.get(key(i));
    assert.ok(j != null);
    near(extra.getY(i), extra.getY(j), 1e-6, 'same fringe movement');
    for (const axis of ['getX', 'getY', 'getZ']) {
      near(full(axis, i), full(axis, j), 1e-6, 'hair join');
      near(femaleDelta[axis](i), femaleDelta[axis](j), 1e-6, 'narrow cut');
      near(normal[axis](i), normal[axis](j), 1e-6, 'continuous light over the crown');
    }
  }
}

// 6. An edit has to reach the actual vertices, including a driver created after
// the edit. Keep the same buffers and leave unrelated parts and the crowd alone.
{
  const npc = buildPersonGeometry(1);
  const apply = fields => setAvatarLook(L.resolveLook(fields));
  const walking = buildPersonGeometry(1, false, true);
  apply({ age: 68, face: 'heart', hairStyle: 'ringlets' });
  const driving = buildPersonGeometry(1, true, true);
  assert.ok(!npc.attributes.avatarShape && !npc.attributes.avatarNormal);
  const part = (geo, first, last = first) => {
    const { skin, avatarShape } = geo.attributes;
    const values = [];
    for (let i = 0; i < skin.count; ++i) {
      if (skin.getW(i) < first || skin.getW(i) > last) continue;
      values.push(avatarShape.getX(i), avatarShape.getY(i), avatarShape.getZ(i));
    }
    assert.ok(values.length);
    return new Float32Array(values);
  };
  assert.deepEqual(part(walking, 5, 7), part(driving, 5, 7));
  apply({});
  const { avatarShape: shape, avatarNormal: normal } = walking.attributes;
  const neutral = shape.array.slice(), head = part(walking, 5), torso = part(walking, 0);
  const grips = part(driving, 4);
  const feet = part(walking, 2), sleeves = part(walking, 3);
  const legs = part(walking, 1);
  const summer = { top: 'tee', legwear: 'shorts' };
  for (const { top, legwear } of [summer, { top: 'tee' }, { legwear: 'shorts' }, {}]) {
    apply({ top, legwear });
    assert.deepEqual(avatarLook.hems.value.toArray(), [Number(top === 'tee'), Number(legwear === 'shorts')]);
    if (top) assert.notDeepEqual(part(walking, 3), sleeves);
    else assert.deepEqual(part(walking, 3), sleeves);
    if (legwear) assert.notDeepEqual(part(walking, 1), legs);
    else assert.deepEqual(part(walking, 1), legs);
    assert.deepEqual(part(driving, 4), grips);
    assert.deepEqual(part(walking, 2), feet);
    assert.deepEqual(part(walking, 5), head);
    assert.ok(shape.array.every(Number.isFinite));
  }
  assert.deepEqual(shape.array, neutral, 'switching out of shorts and a tee restores the full silhouette');
  for (const pieces of Object.values(L.OUTFITS)) {
    apply(pieces);
    assert.deepEqual(part(walking, 5), head, 'costumes preserve the face');
    assert.deepEqual(part(driving, 4), grips, 'costumes preserve the grip');
    assert.notDeepEqual(part(walking, 0), torso);
    assert.notDeepEqual(part(walking, 3), sleeves);
    assert.notDeepEqual(part(walking, 2), feet);
    const { position, skin } = walking.attributes;
    for (let i = 0; i < skin.count; ++i) {
      if (skin.getW(i) !== 2 || position.getY(i) > .012) continue;
      const toe = pieces === L.OUTFITS.elf && position.getZ(i) > .128;
      if (toe) assert.ok(shape.getY(i) > 0);
      else assert.equal(shape.getY(i), 0, 'heel and ball remain planted');
    }
  }
  apply({});
  assert.deepEqual(shape.array, neutral, 'taking off a costume clears all garment offsets');
  const version = shape.version;
  apply({ skin: 'fair', hairColor: 'blonde', freckles: 71, iris: 'hazel', brows: 'thick' });
  assert.equal(shape.version, version, 'pigment alone changed the geometry');
  const faceVersion = normal.version;
  for (const f of ['waist', 'hips', 'shoulders']) {
    apply({ [f]: 44 });
    assert.notDeepEqual(part(walking, 0), torso, f);
    assert.deepEqual(part(walking, 5), head);
    assert.deepEqual(part(driving, 4), grips);
  }
  assert.equal(normal.version, faceVersion, 'body edits recomputed face normals');
  for (const f of ['jaw', 'chin', 'cheeks', 'nose', 'noseLength', 'bridge', 'browHeight', 'eyeSpacing', 'mouth', 'lips']) {
    apply({ [f]: 36 });
    assert.notDeepEqual(part(walking, 5), head, f);
    assert.deepEqual(part(walking, 0), torso);
  }
  apply({});
  const { position, skin } = walking.attributes;
  // Trace the visible profile, including off-centre points. A crease
  // appeared under the jaw even when the centreline was smooth.
  function profile(axis, cut, depth, extreme) {
    let value;
    const index = walking.index.array;
    for (let i = 0; i < index.length; i += 3) {
      if (skin.getW(index[i]) !== 5) continue;
      for (let j = 0; j < 3; j++) {
        const a = index[i + j], b = index[i + (j + 1) % 3];
        const lo = shape[axis](a), hi = shape[axis](b);
        if (lo > cut || hi <= cut) continue;
        const point = THREE.MathUtils.lerp(shape[depth](a), shape[depth](b), (cut - lo) / (hi - lo));
        value = value === undefined ? point : extreme(value, point);
      }
    }
    assert.ok(Number.isFinite(value), 'missing head cross-section');
    return value;
  }
  const jawline = [.01, .02, .03, .04, .05, .06].map(z => profile('getZ', z, 'getY', Math.min));
  for (let i = 1; i < jawline.length; i++) assert.ok(jawline[i] < jawline[i - 1], 'notch under the chin');
  const [brow, forehead, crown] = [1.645, 1.675, 1.705].map(y => profile('getY', y, 'getZ', Math.max));
  assert.ok(brow > forehead && forehead - crown > brow - forehead, 'forehead should arc back into the hairline');

  // The smile should move flesh and carry the ink with it. It cannot
  // deform the bridge, ears, forehead or the upper edge of the eyelid.
  const delta = walking.attributes.extra;
  const corners = [], pads = [], lids = [], cupid = [];
  for (let i = 0; i < position.count; ++i) {
    if (skin.getW(i) !== 5) continue;
    const x = Math.abs(position.getX(i)), y = position.getY(i), z = position.getZ(i);
    if (z < .023 || y > 1.633) assert.equal(delta.getY(i), 0);
    if (z < .06) continue;
    if (Math.abs(x - .023) < .003 && Math.abs(y - 1.553) < .004) corners.push(i);
    if (x < .003 && Math.abs(y - 1.553) < .003) cupid.push(i);
    if (Math.abs(x - .04) < .004 && Math.abs(y - 1.597) < .004) pads.push(i);
    if (Math.abs(x - .032) < .003 && Math.abs(y - 1.621) < .002) lids.push(i);
  }
  for (const group of [corners, pads, lids, cupid]) assert.ok(group.length >= 2);
  for (const i of corners) assert.ok(delta.getX(i) * Math.sign(position.getX(i)) > .002 && delta.getY(i) > .0035);
  for (const i of cupid) assert.ok(delta.getY(i) > .0016 && delta.getY(i) < .0035, 'upper lip follows the smile');
  for (const i of pads) assert.ok(delta.getY(i) > .003 && delta.getZ(i) > .001);
  for (const i of lids) assert.ok(delta.getY(i) > .0009 && delta.getY(i) < .0024);

  // The iris uses the original texture coordinates. Track its real surface
  // at both lids as well as its normal, including under a full child's cheek.
  const irises = [], cheeks = [];
  for (let i = 0; i < position.count; ++i) {
    // Check the slope below the lower lids on both sides. A steep shelf
    // here used to catch the sky as a round white mark on a shaded face.
    const x = Math.abs(position.getX(i)), y = position.getY(i);
    if (skin.getW(i) === 5 && position.getZ(i) > .056 && x > .021 && x < .042
      && y > 1.599 && y < 1.615) cheeks.push(i);
    if (skin.getW(i) === 5 && position.getZ(i) > .06 && Math.abs(Math.abs(position.getX(i)) - .0316) < .001
      && Math.abs(position.getY(i) - 1.6275) < .0067) irises.push(i);
  }
  assert.ok(irises.length >= 10);
  assert.ok(cheeks.length >= 30);
  for (const i of cheeks) assert.ok(normal.getY(i) < .26, 'no highlight shelf below the default eyes');
  for (const face of L.FACES) for (const age of [8, 13, 36, 85]) for (const shift of [-50, 0, 50]) {
    apply({ face: face.id, shape: age < 12 ? 'narrow' : 'classic', age,
      eyeSpacing: shift, cheeks: shift, browHeight: -shift, bridge: -shift });
    for (const i of cheeks) assert.ok(normal.getY(i) < .44 && normal.getZ(i) > .65, 'continuous cheek under eye');
    const depth = irises.map(i => shape.getZ(i));
    assert.ok(Math.max(...depth) - Math.min(...depth) < .0016, 'iris tilts from one lid to the other');
    for (const i of irises) assert.ok(normal.getZ(i) > .91, 'iris should face forward in three-quarter views');
  }
  apply({});
  const scalp = part(walking, 6);
  // The outer temple rolls back into the forehead. If its normals turn
  // inward at the root, sunlight draws a dark line through the fringe.
  const roots = [];
  for (let i = 0; i < skin.count; i++) {
    if (skin.getW(i) === 6 && Math.abs(delta.getX(i) - .25) < .05 && delta.getZ(i) === 1) roots.push(i);
  }
  assert.ok(roots.length > 4);
  for (const hairStyle of ['short', 'part', 'sweep', 'center', 'ringlets']) {
    apply({ hairStyle });
    for (const i of roots) assert.ok(normal.getZ(i) > .5, hairStyle + ' root follows the forehead');
  }
  const frontEdge = hairStyle => {
    apply({ hairStyle, shape: 'narrow' });
    const crown = part(walking, 6);
    let y = Infinity;
    for (let i = 0; i < crown.length; i += 3) {
      if (Math.abs(crown[i]) < .05 && crown[i + 2] > .042) y = Math.min(y, crown[i + 1]);
    }
    assert.ok(Number.isFinite(y));
    return y;
  };
  const bangs = frontEdge('fringe');
  for (const style of ['center', 'sidewaves', 'lob']) {
    assert.ok(frontEdge(style) > bangs + .04, style + ' leaves the brow clear');
    assert.deepEqual(part(walking, 6), part(driving, 6));
  }
  // Both long front locks grow out of the part above the forehead.
  // Starting them at the ears left a short cap above a long back.
  const ends = new Map();
  for (let i = 0; i < skin.count; i++) {
    const u = delta.getX(i);
    if (skin.getW(i) === 7 && delta.getZ(i) === 0 && (u === 0 || u === .5)) ends.set(u, i);
  }
  assert.equal(ends.size, 2);
  for (const hairStyle of ['center', 'lob', 'sidewaves', 'bob', 'straight', 'wavy', 'ringlets']) {
    apply({ hairStyle });
    for (const i of ends.values()) {
      assert.ok(shape.getY(i) > 1.67 && shape.getZ(i) > .048, hairStyle + ' starts over the brow');
    }
    const gap = shape.getX(ends.get(.5)) - shape.getX(ends.get(0));
    assert.ok(gap > 0 && gap < .065, hairStyle + ' opens to either side of the part');
  }
  apply({ hairStyle: 'ringlets', headwear: 'cap' });
  const tucked = part(walking, 7);
  apply({ hairStyle: 'ringlets', headwear: 'beanie' });
  assert.notDeepEqual(part(walking, 7), tucked, 'long hair follows the lower edge of each hat');
  apply({});
  apply({ hairline: 40 });
  assert.notDeepEqual(part(walking, 6), scalp, 'raised hairline');
  assert.deepEqual(part(walking, 5), head, 'hairline changes the scalp only');
  // The locks sit farther back over the hood, then farther still over the pack.
  const fall = look => {
    apply({ hairStyle: 'straight', ...look });
    assert.deepEqual(part(walking, 7), part(driving, 7));
    const vertices = part(walking, 7);
    let back = 0;
    for (let i = 2; i < vertices.length; i += 3) back = Math.min(back, vertices[i]);
    return back;
  };
  const bare = fall({}), hood = fall({ top: 'hoodie' }), pack = fall({ top: 'hoodie', bag: 'backpack' });
  assert.ok(hood < bare - .02 && pack < hood - .025, 'long hair must clear the hood and backpack');
  assert.equal(fall({}), bare, 'removing the outer layers restores the drape');
  function unique(field, first, last, styles) {
    const previous = [];
    for (const { id } of styles) {
      apply({ [field]: id });
      const vertices = part(walking, first, last);
      for (const other of previous) assert.notDeepEqual(vertices, other, id + ' duplicates another silhouette');
      previous.push(vertices);
    }
  }
  unique('face', 5, 5, L.FACES);
  unique('hairStyle', 6, 7, L.HAIR_STYLES.filter(h => !h.addOn && !h.bald));
  for (const [i, hair] of L.HAIR_STYLES.entries()) {
    for (const sign of [1, -1]) {
      const delta = 50 * sign;
      apply({ age: sign < 0 ? 8 : 85, shape: sign < 0 ? 'narrow' : 'classic', hairStyle: hair.id,
        face: L.FACES[i % L.FACES.length].id, headwear: sign < 0 ? 'beanie' : 'none',
        jaw: delta, chin: delta, cheeks: delta, nose: delta, noseLength: delta, bridge: delta,
        browHeight: delta, hairline: delta, lips: delta, eyeSpacing: delta,
        waist: delta, hips: delta, shoulders: delta, build: sign < 0 ? 'slim' : 'full' });
      assert.ok(shape.array.every(Number.isFinite) && normal.array.every(Number.isFinite), hair.id);
      assert.deepEqual(part(walking, 5, 7), part(driving, 5, 7));
      assert.deepEqual(part(driving, 4), grips);
    }
  }
  apply({});
  assert.equal(walking.attributes.avatarShape, shape);
  assert.equal(walking.attributes.avatarNormal, normal);
  assert.deepEqual(shape.array, neutral, 'edits accumulated when returning to the same face');
}

// The lower jacket used to continue as one rigid triangle between the
// moving thighs. Check that the trousers now close at the centre and
// stay closed for any pelvis rotation and independent leg transforms.
for (const geo of [buildPersonGeometry(1), buildPersonGeometry(1, false, true), buildPersonGeometry(1, true, true)]) {
  const { position: pos, skin, extra, femaleDelta, avatarShape } = geo.attributes;
  const seam = new Map();
  for (const i of new Set(geo.index.array)) {
    if (skin.getW(i) === 0) assert.ok(pos.getY(i) >= .934, 'torso extends below the jacket');
    if (skin.getW(i) !== 1 || pos.getY(i) < .81 || pos.getY(i) > .96 || pos.getX(i) !== 0) continue;
    assert.equal(skin.getX(i), PERSON_BONES.PELVIS);
    assert.equal(skin.getZ(i), 0, 'thigh pulls the centre seam apart');
    assert.ok(extra.getX(i) === 0 && femaleDelta.getX(i) === 0);
    const key = [pos.getY(i), pos.getZ(i)].join(',');
    if (!seam.has(key)) seam.set(key, []);
    seam.get(key).push(i);
  }
  assert.ok(seam.size >= 6, 'missing the joined trouser rise');
  for (const vertices of seam.values()) {
    // The ring can wrap at a seam vertex, adding an extra UV copy.
    assert.deepEqual(new Set(vertices.map(i => skin.getY(i))), new Set([PERSON_BONES.THIGH_L, PERSON_BONES.THIGH_R]));
    for (const i of vertices) {
      assert.equal(extra.getY(vertices[0]), extra.getY(i));
      assert.equal(femaleDelta.getZ(vertices[0]), femaleDelta.getZ(i));
    }
  }
  if (!avatarShape) continue;
  for (const build of ['slim', 'full']) for (const hips of [-50, 50]) {
    setAvatarLook(L.resolveLook({ shape: 'narrow', build, hips, waist: -hips }));
    for (const vertices of seam.values()) for (const i of vertices) {
      assert.ok(avatarShape.getX(i) === 0);
      assert.equal(avatarShape.getZ(vertices[0]), avatarShape.getZ(i));
    }
  }
}
setAvatarLook(L.resolveLook({}));

console.log('avatar: ok');
