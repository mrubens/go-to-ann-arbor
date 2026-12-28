// Only a car in the middle of an errand gets a movable door. The rest
// of the street still draws in the usual parked-car batches.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BODY_SPECS, carLayout, carAttributes } from './cars.js';
import { drivingPosition, seatedDriver } from './cockpit-layout.js';
import { cockpitModel } from './cockpit-model.js';
import { doorLayout, splitDoor, reveals } from './car-door.js';
import { poseTransfer, transferPose } from './door-transfer.js';

const seats = new Map();
export function parkedSeat(kind) {
  const spec = BODY_SPECS[kind];
  if (!spec?.cabin || !(spec.doors?.length >= 2)) return null;
  if (!seats.has(kind)) {
    const shape = carLayout(spec);
    const layout = drivingPosition(spec, shape);
    const driver = seatedDriver(layout)(0);
    const cockpit = { layout, panels: { spec, shape }, driver: () => driver };
    seats.set(kind, { cockpit, door: doorLayout(cockpit, 1) });
  }
  return seats.get(kind);
}

// Check the approach lane just before reaching for the handle. A
// pickup can leave room for a narrow opening. Let a bus clear first.
export function curbDoorAngle(c, lane, angle) {
  const { e, off, s } = lane;
  const across = -off * (Math.cos(c.yaw) * e.rx - Math.sin(c.yaw) * e.rz);
  if (across <= 0) return angle;
  const { door } = parkedSeat(c.kind);
  for (const o of e.occ[lane.lane]) {
    const { v } = o;
    if (o.s + v.half + 2.1 * v.speed < s - 1 || o.s - v.half - (v.tail || 0) > s + 1.3) continue;
    const space = across - v.halfWidth - door.x - 0.14;
    if (space < 0.68) return 0;
    angle = Math.min(angle, Math.asin(Math.min(space / door.width, 1)));
  }
  return angle;
}

function cutShell(source, { cockpit, door }) {
  const { spec, shape } = cockpit.panels;
  const { fittings } = cockpitModel(spec, shape, cockpit.layout, null, false);
  const lining = splitDoor({ geometry: fittings }, 'cabin', shape, door);
  const { frame, edge } = reveals(shape, door);
  return {
    ...splitDoor(source, 'shell', shape, door),
    inside: mergeGeometries([lining.rest, frame]),
    trim: mergeGeometries([lining.panel, edge])
  };
}

// Share the vertex buffers even when two identical cars open together.
// Each still has its own paint, lamps, accumulated snow and hinge.
function bodyPart(geometry, material) {
  const skin = new THREE.BufferGeometry();
  skin.setIndex(geometry.index);
  for (const [key, a] of Object.entries(geometry.attributes)) skin.setAttribute(key, a);
  carAttributes(skin, 1, 1);
  const mesh = new THREE.InstancedMesh(skin, material, 1);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function doorway(geometry, source, material, door) {
  const root = new THREE.Group(),
    hinge = new THREE.Group(),
    moving = new THREE.Group();
  root.name = 'Parked car doorway';
  root.add(hinge);
  hinge.position.set(door.x, 0, door.front);
  hinge.add(moving);
  moving.position.copy(hinge.position).negate();
  const body = bodyPart(geometry.rest, source.material),
    panel = bodyPart(geometry.panel, source.material);
  const inside = new THREE.Mesh(geometry.inside, material),
    trim = new THREE.Mesh(geometry.trim, material);
  inside.receiveShadow = trim.receiveShadow = true;
  root.add(body, inside);
  moving.add(panel, trim);
  function paint(c) {
    const src = c.slot.geometry.attributes;
    for (const m of [body, panel]) {
      for (const key of ['paintColor', 'carState', 'carSnow']) {
        const a = m.geometry.attributes[key],
          i = c.n * a.itemSize;
        a.array.set(src[key].array.subarray(i, i + a.itemSize));
        a.needsUpdate = true;
      }
    }
  }
  return { root, hinge, paint };
}

export function createParkedDoors(group, parked) {
  const cache = new Map();
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.74, side: THREE.DoubleSide });
  function acquire(c, seat) {
    const source = c.set.near;
    let set = cache.get(c.kind);
    if (!set) {
      set = { geometry: cutShell(source, seat), idle: [] };
      cache.set(c.kind, set);
    }
    const model = set.idle.pop() || doorway(set.geometry, source, material, seat.door);
    model.paint(c);
    group.add(model.root);
    parked.showShell(c, false);
    return model;
  }

  return function atDoor(c, angle, feet) {
    const seat = parkedSeat(c.kind);
    const chassisPivot = new THREE.Object3D();
    const car = { chassisPivot, boxW: c.halfW, heading: c.yaw };
    let model = null;
    const move = {
      ...seat,
      ...transferPose(),
      angle,
      feet,
      heading: c.yaw - 0.7,
      span: 1,
      cross: 0,
      walk: 0,
      swing(value) {
        if (model) model.hinge.rotation.y = -value;
      }
    };
    function close() {
      if (!model) return;
      group.remove(model.root);
      cache.get(c.kind).idle.push(model);
      model = null;
      parked.showShell(c, true);
    }
    function step(p, t, distance) {
      // Use the actual pitch and roll of the car on a sloped street.
      c.mat.decompose(chassisPivot.position, chassisPivot.quaternion, chassisPivot.scale);
      if (!model && c.slot && distance < 55) model = acquire(c, seat);
      if (model) {
        model.root.position.copy(chassisPivot.position);
        model.root.quaternion.copy(chassisPivot.quaternion);
      }
      move.t = t;
      poseTransfer(move, car, p);
      // The street graph has matrixWorldAutoUpdate disabled.
      model?.root.updateMatrixWorld();
      p.x = move.frame.position.x;
      p.z = move.frame.position.z;
      p.yaw = move.heading;
      return move.opened;
    }
    return { step, close };
  };
}
