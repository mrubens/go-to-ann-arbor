// Timetable buses reuse the same skinned crowd as riders on the
// street. Keep the first row by the curb free for the player.
import * as THREE from 'three/webgpu';
import { metalwork } from './metalwork.js';
import { LIFE } from './street-life.js';
import { outdoorClothes } from './outdoor-clothes.js';
import { PersonRig } from './pedestrians.js';
import { DRIVER, RIDER, busDriver } from './bus-layout.js';

const row = (x, y, z) => ({ x, y, z });
const seats = [
  row(.977, .421, RIDER.z), row(-.977, .421, .268), row(.537, .745, -2.689),
  row(-.977, .834, -4.614), row(.977, .834, -5.412), row(-.537, .421, .268),
  row(.977, .745, -2.689), row(-.537, .834, -5.412)
];
const seated = {
  hip: [0, .457, -.036], shoulder: [0, .997, -.104], hand: [.147, .583, .29],
  foot: [.138, .073, .483], head: [0, 0]
};

export const MAX_CREW = seats.length + 3; // driver, rear door and front aisle

function makeCrew(id, lean) {
  const count = lean ? 2 : 3 + (id * 7 + 1) % 6, crew = [];
  for (let i = 0; i <= count; i++) {
    const seed = (id + 7) * 71 + 41 * i;
    const rig = new PersonRig({
      seed, scale: .927 + (seed % 13) * .008, hair: ((seed * 7) % 11) / 13,
      female: (seed % 7) < 3, girth: .89 + (seed % 5) * .035
    });
    if (i === 0) rig.setStyle(4);
    const seat = i ? seats[(3 * id + i) % seats.length] : DRIVER;
    crew.push({ rig, seat });
  }
  return crew;
}

// A strip on one face and photo panel on the reverse. One batch for
// the fleet, only drawn while someone nearby has a card in hand.
export function fareCards(count) {
  const kit = metalwork();
  kit.box(.0015, .054, .086, 0, 0, 0, 0xffce1c);
  kit.box(.0005, .011, .085, .001, -.014, 0, 0x1e2133);
  kit.box(.0005, .028, .021, -.001, .002, .027, 0xfefbf4);
  kit.box(.0005, .009, .047, -.001, .013, -.013, 0x173757);
  const mesh = new THREE.InstancedMesh(kit.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true }), count);
  mesh.name = 'BusPasses';
  return mesh;
}

export function busOccupants(crowd, lean) {
  const root = new THREE.Object3D(), driver = busDriver(), gaze = [0, 0];
  return (bus, matrix, distance, clock, turn, rider) => {
    if (rider) crowd.add(rider, distance, outdoorClothes(LIFE, rider.seed));
    const boarder = bus.boarder;
    if (boarder?.p.onBoard && (distance <= 74 || !boarder.inside)) {
      const rig = boarder.p.rig;
      crowd.add(rig, distance, outdoorClothes(LIFE, rig.seed), boarder.inside ? matrix : null);
    }
    if (distance > (lean ? 49 : 79)) return;
    const crew = bus.crew ??= makeCrew(bus.variant, lean);
    root.quaternion.setFromRotationMatrix(matrix);
    for (let i = 0; i < crew.length; i++) {
      const { seat: { x, y, z }, rig } = crew[i];
      root.position.set(x, y, z).applyMatrix4(matrix);
      if (i) {
        const phase = clock * .694 + rig.seed;
        seated.head[0] = .24 * Math.sin(phase) + .08 * Math.sin(phase * 3.7);
        seated.head[1] = .065 + .088 * Math.cos(phase * .76);
        seated.shoulder[2] = -.09 + .54*bus.pitch + .006*Math.sin(phase*2.1);
        seated.lean = .92*bus.roll;
        rig.perch(root, seated);
      } else {
        // Check the boarding door and aisle at a stop. In a bend,
        // turn the head a little ahead of the windshield.
        const doors = bus.doors, beat = clock*1.42 + rig.seed;
        gaze[0] = Math.max(-.44, Math.min(.44, -turn*.27)) * (1-doors)
          - doors * (.73+.19*Math.cos(beat));
        gaze[1] = -.034 + .15*doors + .025*Math.sin(beat);
        const pose = driver(turn);
        pose.head = gaze;
        rig.perch(root, pose);
      }
      // Outside, the laminated glass loses the fine detail first.
      const far = distance > (i ? 23 : 35);
      // Keep the driver's uniform while the people boarding match
      // the weather at their stop.
      crowd.add(rig, far ? 50 : lean || (i && distance > 7) ? 18 : distance, i ? outdoorClothes(LIFE, rig.seed) : 0);
    }
  };
}
