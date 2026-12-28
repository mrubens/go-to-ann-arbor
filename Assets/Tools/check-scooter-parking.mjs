// node Assets/Tools/check-scooter-parking.mjs [full|light|slow|phone]
import assert from 'node:assert/strict';
import { checkTier } from './offline-scene.mjs';

const tier = checkTier();
location.search = '?tier=' + tier;
const THREE = await import('three/webgpu');
const { createScooters } = await import('../../Web/js/scooters.js');
const { loadTerrain } = await import('../../Web/js/terrain.js');
globalThis.__menorahWatch?.unref();
await loadTerrain();

const rect = (x, z, r) => [x-r,z-r, x+r,z-r, x+r,z+r, x-r,z+r];
const parking = footprints => createScooters(new THREE.Group(), null, footprints);
async function populate(rentals) {
  rentals.update(.01, null);
  await new Promise(resolve => setImmediate(resolve)); // offline feed and saved spots
}

// The GBFS sample has a point in the café. The deck's centre can also
// clear a glass wall while its front tyre pokes into the room.
const control = parking([]);
const street = control.nearest(100, 50, 1500);
assert.ok(street?.slot.strewn);
await populate(control);
const cafe = control.nearest(723.66, 424.32, .1);
assert.ok(cafe?.slot.key, 'Sample rental inside Frankel Wing');
const { x, z, yaw } = cafe;
const onlyWheel = parking([rect(x + .52 * Math.sin(yaw), z + .52 * Math.cos(yaw), .08)]);
await populate(onlyWheel);
assert.equal(onlyWheel.nearest(x,z,.1), null, 'Wheel through a wall');

const museum = [678.5,417.5,738.5,417.5,738.5,431.5,678.5,431.5];
const rentals = parking([museum, rect(street.x,street.z,.75)]);
assert.equal(rentals.nearest(street.x,street.z,.05), null, 'Generated rental inside a building');
await populate(rentals);
assert.equal(rentals.nearest(x,z,2), null, 'Offered an indoor rental');
const outside = rentals.nearest(x,z,400);
assert.ok(outside && outside.d > 2);
assert.equal(rentals.take(outside.slot).kind, 'escooter');
assert.notEqual(rentals.nearest(outside.x, outside.z, 1)?.slot, outside.slot);
console.log('Rental scooters (' + tier + ') · sampled and street placements respect rooms, exterior rentals still rideable');
