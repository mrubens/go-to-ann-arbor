// node Assets/Tools/check-weather-outfits.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
import { OUTFIT, OUTFIT_UNIT, outdoorClothes, riderClothes } from '../../Web/js/outdoor-clothes.js';
const { PersonRig, PersonCrowd, PERSON_BONES, PERSON_STYLE, AVATAR_SEED } = await import('../../Web/js/pedestrians.js');

const choices = life => new Set(Array.from({ length: 100 }, (_, i) => outdoorClothes(life, i)));
const { EVERYDAY, TEE, SHORTS, SHELL, COAT, KNIT } = OUTFIT;
assert.deepEqual(choices({ month: 7, tempF: 12 }), new Set([KNIT]));
assert.deepEqual(choices({ month: 1, tempF: 89 }), new Set([TEE, SHORTS]));
assert.deepEqual(choices({ month: 1, tempF: 56 }), new Set([EVERYDAY]));
assert.deepEqual(choices({ month: 4, tempF: 72 }), new Set([EVERYDAY, TEE, SHORTS]));
assert.deepEqual(choices({ month: 7, rain: true }), new Set([SHELL]));
assert.deepEqual(choices({ snow: true, tempF: 35 }), new Set([COAT, KNIT]));
assert.deepEqual(choices({ month: 1 }), new Set([COAT, KNIT]));
assert.deepEqual(choices({ month: 7, hour: 13 }), new Set([TEE, SHORTS]));
assert.equal(choices({ tempF: 0, rain: true }).has(TEE), false);

for (let seed = 0; seed < 100; seed++) {
  assert.equal(riderClothes({ tempF: 14 }, seed, true, false), COAT);
  assert.equal(riderClothes({ tempF: 14 }, seed, false, false), KNIT);
  assert.equal(riderClothes({ tempF: 84 }, seed, true, true), SHELL);
  assert.ok([TEE, SHORTS].includes(riderClothes({ tempF: 84 }, seed, true, false)));
  assert.equal(riderClothes({ tempF: 67, rain: true }, seed, true, false), SHELL);
}

// Reuse the same moving rig in all three draws through changing weather.
const weather = { tempF: 20 };
const crowd = new PersonCrowd(1, { weather });
const reference = new PersonCrowd(1);
const rig = new PersonRig({ seed: 2.2, female: true });
rig.setStyle(PERSON_STYLE.CASUAL + PERSON_STYLE.MAIZE_BLUE);
rig.showSmile(1);
const style = 1 + 4 + 2 + 16 * 8;
const meshes = crowd.meshes.map(m => m.geometry);
function draw(group, level, outfit, person = rig) {
  const before = person.pose.slice();
  for (const batch of [group, reference]) {
    batch.begin();
    batch.add(person, [2, 18, 70][level]);
    batch.end();
    assert.deepEqual(person.pose, before, 'rendering must not change the rig');
  }
  const data = group.lods[level].pose.value.array;
  const i = person.pose.length - 3;
  assert.equal(data[i], person.pose[i] + outfit * OUTFIT_UNIT);
  // The close mesh fills in unused grip transforms for the relaxed hands.
  // Compare those slots with the same draw indoors, and retain the direct
  // comparison to the rig for every other bone at every distance.
  const expected = before.slice();
  if (level === 0) {
    const plain = reference.lods[level].pose.value.array;
    for (const grip of [PERSON_BONES.GRIP_L, PERSON_BONES.GRIP_R]) {
      const start = grip * 8;
      if (before[start + 7] === 0) {
        assert.ok(plain[start + 7] < 0);
        expected.set(plain.subarray(start, start + 8), start);
      }
    }
  }
  expected[i] += outfit * OUTFIT_UNIT;
  assert.deepEqual(data.slice(0, expected.length), expected);
}
for (const [tempF, outfit] of [[20, KNIT], [38, COAT], [88, TEE], [53, EVERYDAY]]) {
  weather.tempF = tempF;
  for (let level = 0; level < 3; level++) {
    rig.update(1 / 60, 0, level, 0, () => 0);
    draw(crowd, level, outfit);
    assert.equal(crowd.meshes[level].geometry, meshes[level]);
    assert.equal(rig.pose.at(-3), style);
  }
}
weather.rain = true;
draw(crowd, 0, SHELL);
draw(new PersonCrowd(1), 0, EVERYDAY);
draw(new PersonCrowd(1, { weather, player: true }), 0, EVERYDAY);
draw(crowd, 0, EVERYDAY, new PersonRig({ seed: AVATAR_SEED }));
console.log('Outdoor clothing follows weather across all distance levels, preserving expressions, player and indoor looks.');
