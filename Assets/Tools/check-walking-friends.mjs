import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { PersonRig } = await import('../../Web/js/pedestrians.js');
const { CityAudioSystem } = await import('../../Web/js/audio-system.js');
const { exchange, glanceAtStreet, mouthOpening } = await import('../../Web/js/street-attention.js');
const { companionLane, inStep, keepPace, startChat, walkingSpeed } = await import('../../Web/js/walking-friends.js');
const ground = () => 0;
const edge = {}, block = {};
const lane = ax => ({ edge, block, ax, az: 0, ux: 0, uz: 1, len: 60 });
function walker(route, t, dir, speed, seed) {
  const rig = new PersonRig({ seed });
  rig.reset(route.ax, t, dir > 0 ? 0 : Math.PI, ground);
  return { ...route, route, t, x: route.ax, z: t, dir, speed, v: speed, rig, placed: true, avoidUntil: 0 };
}

for (const dir of [1, -1]) for (const hz of [24, 60, 120]) {
  const a = walker(lane(0), 30, dir, 1.3, .61), out = {};
  const other = lane(1.1);
  const bad = [a.route, lane(.7), lane(1.6), { ...other, block: {} },
    { ...other, ux: 1, uz: 0 }, { ...other, len: 29 }];
  assert(!companionLane(a, bad, out), 'no second lane on a narrow or broken sidewalk');
  assert(companionLane(a, [...bad, other], out));
  const b = walker(out.route, out.t, dir, 1.66, .17);
  assert(inStep(a,b,0));
  startChat(a,b,true);
  const pair = a.conversation;
  assert.equal(b.conversation, pair);
  const dt = 1 / hz;
  const sources = [a,b].map(id => ({ id, conversation: pair, speed: id.speed, seed: id.rig.seed }));
  let now = 0;
  const speakers = new Set(), audio = { conversations:new WeakMap(), events:[], emit(kind, speaker) {
    assert.equal(kind, 'talk');
    assert(speaker.id.rig.speech.voice > 0, 'voice from the person speaking');
    this.events.push({ voice:{ endTime:now + .58 } });
    speakers.add(speaker.id);
    return true;
  } };
  for (let i=0; i<10*hz; ++i) {
    now = i*dt;
    pair.remaining = pair.duration - now;
    assert(keepPace(pair, now));
    for (const p of [a,b]) {
      const speed = walkingSpeed(p);
      assert(speed > 1 && speed < 1.6);
      p.t = p.z += speed * dir * dt;
      exchange(p);
      glanceAtStreet(p, { active:false }, now, dt);
      p.rig.update(dt, p.x, p.z, dir > 0 ? 0 : Math.PI, ground);
      assert(p.rig.pose.every(Number.isFinite));
      const gaze = (p.rig.gaze?.yaw || 0) * dir * (p === a ? 1 : -1);
      if (gaze > .46) p.looks = (p.looks || 0) + 1;
      if (Math.abs(gaze) < .08) p.forward = (p.forward || 0) + 1;
      assert(Math.abs(Math.sin(p.rig.yaw)) < .01, 'feet follow the path while talking');
    }
    assert.equal(mouthOpening(a.rig) * mouthOpening(b.rig), 0);
    CityAudioSystem.prototype.updateConversations.call(audio, sources, now);
  }
  for (const p of [a,b]) assert(p.looks > hz && p.forward > hz && speakers.has(p));
  assert(Math.abs(b.z-a.z) < .18);
  assert.equal(b.speed, 1.66);
  for (const changes of [{t:dir > 0 ? 57 : 3}, {placed:false}, {node:{}}, {dog:{}}, {ragdoll:true},
    {avoidUntil:11}, {dodgeTarget:1}, {nextRoute:[]}, {dir:-dir}, {z:a.z+1}, {x:2}]) {
    assert(!inStep(a, {...b, ...changes}, 10));
  }
  startChat(a,b,false);
  assert.equal(walkingSpeed(a), 0);
  b.conversation = null;
  assert.equal(walkingSpeed(b), b.speed);
}
console.log('Sidewalk pairs, independent paths, glances, voices and interruptions passed.');
