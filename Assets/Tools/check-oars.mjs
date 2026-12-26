// The rower faces astern. Exercise both hand spaces, feathering and
// the paddle passing over the canoe at the change of sides.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const { Group, Vector3, Quaternion } = await import('three/webgpu');
const { uniform } = await import('three/tsl');
const { buildOpenBoat } = await import('../../Web/js/player-boats.js');
const { PersonRig, PERSON_BONES: B } = await import('../../Web/js/pedestrians.js');
const { loadTerrain, waterLevel } = await import('../../Web/js/terrain.js');
const { createWaterSplash } = await import('../../Web/js/water-splash.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();
const v = (...p) => new Vector3(...p),
  q = new Quaternion();
const rig = new PersonRig({ seed: 4.2, scale: 1, girth: 1, hair: 0.15 });
const root = new Group();
root.position.set(463, waterLevel(463, -1946), -1946);
root.rotation.set(0.02, 0.53, -0.07);
const bone = (b) => rig.boneTransform(b, v(), q);
let poses = 0;
for (const kind of ['canoe', 'rowboat']) {
  const boat = buildOpenBoat(kind);
  const canoe = kind === 'canoe';
  const splash = createWaterSplash(new Group(), uniform(0));
  const drops = splash.group.children.find((o) => o.isInstancedMesh && o.geometry.type === 'CylinderGeometry');
  let streaks = 0;
  root.add(boat.group);
  boat.group.traverse((o) => {
    if (!o.isMesh) return;
    assert(o.geometry.attributes.position.array.every(Number.isFinite));
  });
  for (const scale of [0.76, 0.8, 0.92, 0.98, 1, 1.08])
    for (const female of [true, false]) {
      rig.applyLook({ seed: 4.2, scale, female });
      const k = { open: boat, boat: kind, paddlerRig: rig, stroke: 0, strokeAmp: 0, hands: [v(), v()], strokes: 0 };
      const last = [null, null],
        rot = [null, null];
      let switches = 0;
      const dt = 1 / 60;
      for (let i = 0; i < 1600; i++) {
        const throttle = i < 16 || i > 1490 ? 0 : i >= 941 ? -0.6 : 1;
        const turn = i > 685 && i <= 941 ? Math.sin((i - 685) * 0.04) : 0;
        const side = k.side;
        const { wet } = boat.stroke(
          k,
          dt,
          throttle,
          turn,
          Math.max(Math.abs(throttle), Math.abs(turn)),
          i < 315 ? 1 : 0,
          () => {}
        );
        if (side && side !== k.side) switches++;
        rig.paddle(boat.root, boat.seat, k.hands, k.twist, kind, boat);
        assert(k.hands[0].distanceTo(k.hands[1]) > 0.14);
        for (const j of [0, 1]) {
          const hand = bone(j ? B.GRIP_R : B.GRIP_L);
          const wrist = v(0, 0.07 * scale, 0)
            .applyQuaternion(q)
            .add(hand);
          assert(hand.distanceTo(boat.root.localToWorld(k.hands[j].clone())) < 0.0005, 'grip leaves the handle');
          if (last[j]) {
            assert(hand.distanceTo(last[j]) < 0.085, 'hand jumps');
            assert(rot[j].angleTo(q) < 0.37, 'wrist flips');
          }
          last[j] = hand;
          rot[j] = q.clone();
          assert(
            Math.abs(bone(j ? B.FOREARM_R : B.FOREARM_L).distanceTo(wrist) - 0.255 * scale) < 0.0005,
            'forearm stretch'
          );
          const foot = bone(j ? B.FOOT_R : B.FOOT_L);
          const heel = v(0, -0.08 * scale, -0.07 * scale)
            .applyQuaternion(q)
            .add(foot);
          assert(Math.abs(boat.root.worldToLocal(heel).y - boat.floor) < 0.0005, 'foot leaves floor');
          if (!canoe) {
            const oar = boat.oars[j];
            const knee = oar.worldToLocal(bone(j ? B.SHIN_R : B.SHIN_L));
            knee.x -= Math.max(-0.63, Math.min(knee.x, 0));
            assert(knee.length() > 0.107, 'shaft cuts a knee');
            const end = v(-0.63, 0, 0).applyQuaternion(oar.quaternion).add(oar.position);
            assert(end.x * (j ? -1 : 1) > 0.03, 'handles cross');
          }
        }
        if (canoe) {
          const p = boat.paddle;
          const blade = v(0, -1.5, 0).applyQuaternion(p.quaternion).add(p.position);
          if (wet > 0.8) assert(blade.y < -0.135, 'stroke above water');
          if (!wet) assert(blade.y > 0.07, 'blade drags on recovery');
          if (Math.abs(k.sideBlend) < 0.35) assert(blade.y > 0.252, 'paddle crosses the gunwale');
        }
        if (scale === 1 && !female) {
          splash.paddle(k, dt);
          splash.update(dt);
          streaks += drops.count;
        }
        poses++;
      }
      assert(k.strokes >= 6);
      if (canoe) assert(switches >= 2);
    }
  assert(streaks > 200, kind + ' blades should shed drops');
  for (let i = 0; i < 120; i++) {
    splash.paddle(null, 1 / 60);
    splash.update(1 / 60);
  }
  assert.equal(drops.count, 0);
  root.remove(boat.group);
}
console.log(poses + ' canoe and rowboat poses, handoffs, oarlocks and spray OK');
