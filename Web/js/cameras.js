import { boatEye } from './boat-seat.js';
import * as THREE from 'three/webgpu';
import { nearHull } from './hull-contact.js';
import { driverView } from './cockpit-layout.js';
import { transferView } from './door-transfer.js';
import { coachView } from './bus-layout.js';
import { TIER } from './device-tier.js';
import { footbridgeTop, groundHeight, riverbedHeight, stadiumGround, waterLevel, riverDepth, submergedDepth } from './terrain.js';
import { hot, log } from '../lamp-game.js';
import { polygonContains } from './building-collision.js';
import { parkedLift, trafficLift } from './camera-traffic.js';

// Lamp: the camera systems made, kept through a change of this file (lamp-game.js, "Changes while it's played"), so a
// changed preset is put on the camera in use at once (the end of this file).
const live = hot(import.meta);
const systems = (live.data.systems ??= new Set());

// Under a street or railway bridge's deck: the ground's height there is the deck's (terrain.js groundHeight), which a
// camera following someone well below it (more than UNDER_DECK, on the water or the river's bed) mustn't stand on; it
// stays DECK_DEPTH under the deck's top, below its girders
const UNDER_DECK = 1.5, DECK_DEPTH = 1.3;
const floorUnder = (x, z, y) => {
  const g = groundHeight(x, z);
  return g > y + UNDER_DECK ? Math.min(g, riverbedHeight(x, z)) : g;
};

// On a long jump a fixed camera can be hundreds of metres away at
// takeoff, then have to whip round at the top of the arc. Travel beside
// the flight and let the car overtake the camera by about 70 m. Use the
// stationary shot whenever the moving view would cross a tree or a roof.
function jumpRail(pos, start, vx, vz, reach, end, near, above, sees, at) {
  const speed = Math.hypot(vx, vz);
  const length = speed * end;
  const gain = THREE.MathUtils.smoothstep(length, 125, 205) * (1 - 70 / length);
  if (!(gain > .025)) return null;
  const tx = vx / speed, tz = vz / speed;
  const ahead = reach * speed;
  const x = pos.x - tx * ahead * gain, z = pos.z - tz * ahead * gain;
  let y = pos.y;
  for (const k of near) {
    const tree = k.knock?.kind === 'tree' ? k.knock : null;
    const top = tree ? tree.g + (tree.height || 8) : k.maxY;
    if (top < y - .7) continue;
    const dx = (tree ? tree.x : (k.minX + k.maxX) * .5) - x;
    const dz = (tree ? tree.z : (k.minZ + k.maxZ) * .5) - z;
    const along = Math.max(0, Math.min(length * gain, tx * dx + tz * dz));
    const radius = tree ? Math.max(1.5, (tree.height || 8) * .28) : .5 * Math.hypot(k.maxX - k.minX, k.maxZ - k.minZ);
    if ((dx - tx * along) ** 2 + (dz - tz * along) ** 2 < (radius + .7) ** 2) {
      y = Math.max(y, top + .7);
      if (!(y <= pos.y + 9)) return null;
    }
  }
  const steps = Math.ceil(length * gain / 3);
  for (let i = 0; i <= steps; i++) {
    const d = length * gain * (i / steps);
    y = Math.max(y, above(x + tx * d, z + tz * d) + 1);
    if (y > pos.y + 9) return null;
  }
  for (let i = 0; i <= 10; i++) {
    const d = length * gain * (i / 10);
    if (!sees(x + tx * d, y, z + tz * d, at(end * i / 10))) return null;
  }
  pos.y = y;
  return { x, z, tx, tz, origin: start.x * tx + start.z * tz, length, gain };
}

// Lamp: scenic views placed at street level, which stand on the ground where they are
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const ease = (t) => t * t * (3 - 2 * t);
const NO_COLLIDERS = [];
const roadView = e => !e.fall && !e.dogRider && !e.trailer?.placed &&
  (e.type === 'cyclist' || (e.type === 'car' && (e.bodySpec || e.bike)));

// The follow views' feel of speed and of a hit (CameraSystem.feel): the view widens with speed, up to this many degrees
// on the approach to top speed. A hit shakes it briefly, a fast car hums it faintly
// and it leans a touch into a bend. The shake, hum and lean are left out for a player who asks their system for
// reduced motion
const SPEED_FOV = 10, NOS_FOV = 4;
const reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

const STREET_VIEWS = new Set(['diag', 'mainStreet', 'stateLiberty', 'burtonTower', 'burtonTop', 'bigHouse', 'arbRiver']);

// Chase, cockpit, fixed-location and aerial cameras, with mouse/touch orbit and zoom.

const CAMERA_PRESETS = [
  { id: 'chase',       name: '3rd-Person Chase',         category: 'follow', fov: 56 },
  { id: 'pov',         name: 'First-Person / Cockpit',   category: 'follow', fov: 68 },
  { id: 'diag', name: 'The Diag',       category: 'scenic', fov: 52 },
  { id: 'mainStreet',    name: 'Main Street',   category: 'scenic', fov: 48 },
  { id: 'stateLiberty', name: 'State & Liberty',  category: 'scenic', fov: 58 },
  { id: 'burtonTower', name: 'Burton Tower & Ingalls Mall', category: 'scenic', fov: 50 },
  { id: 'burtonTop', name: 'Atop Burton Tower',   category: 'scenic', fov: 52 },
  { id: 'bigHouse',  name: 'The Big House',       category: 'scenic', fov: 52 },
  { id: 'arbRiver',  name: 'Arb & Huron River',     category: 'scenic', fov: 46 },
  { id: 'drone',       name: 'Auto-Director Aerial',     category: 'scenic', fov: 50 }
];

// Leave the landmarks and the drone in the camera menu. Cycling from
// a fixed view returns to the player in either direction.
const FOLLOW_CAMERAS = CAMERA_PRESETS.filter(p => p.category === 'follow').map(p => p.id);
function nextFollowCamera(id, step = 1) {
  const i = FOLLOW_CAMERAS.indexOf(id);
  const n = FOLLOW_CAMERAS.length;
  return i < 0 ? 'chase' : FOLLOW_CAMERAS[(i + step + n) % n];
}

class CameraSystem {
  static makeCamera() {
    return new THREE.PerspectiveCamera(
      56,
      window.innerWidth / window.innerHeight,
      0.35,
      TIER.far || 60000 // at 1:1 the countryside runs out ~20-40 km to the fogged horizon (reversed float depth keeps
      // precision).
    );
  }

  // Lamp: the game's code ran again and this system goes with that run; the camera it drove is kept (main.js).
  release() { this.directGaze(0,null); systems.delete(this); }

  constructor(domElement, controllerManager, camera = CameraSystem.makeCamera()) {
    systems.add(this);
    this.domElement = domElement;
    this.controllerManager = controllerManager;

    this.camera = camera;
    this.baseFov = camera.fov;

    this.activePresetId = 'chase';
    this.orbitYawOffset = 0.0;
    this.orbitPitchOffset = 0.09;
    this.zoomMultiplier = 1.0;
    this.isDragging = false;
    this.userOrbitTimer = 0;

    this._roofRay = new THREE.Vector3();
    this.currentPos = new THREE.Vector3(0, 10, 380);
    this.currentLookAt = new THREE.Vector3(0, 8, 440);
    this.initialized = false;

    // The chase camera is smoothed relative to the followed entity, see update()
    this.followEntity = null;
    this.followOffset = new THREE.Vector3();
    this.followLookOffset = new THREE.Vector3();
    this.followBaseY = 0;
    this.indoorK = this.hallK = 0;
    this.smoothedSpeed = 0;
    this._desiredPos = new THREE.Vector3();
    this._desiredLook = new THREE.Vector3();
    this._swimEye = new THREE.Vector3();
    this._swimQ = new THREE.Quaternion();
    this._doorEye = new THREE.Vector3();
    this._doorAim = new THREE.Vector3();
    this.seat = { pivot: null, forward: 0, side: 0, height: 0 };

    this.bindPointerControls();
  }

  bindPointerControls() {
    const canvas = this.domElement;
    const pointers = new Map();
    canvas.style.touchAction = 'none';

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || pointers.size >= 2) return;
      // Only two touch pointers may share a gesture; mouse and pen drags stay independent.
      if (pointers.size && (e.pointerType !== 'touch' || pointers.values().next().value.type !== 'touch')) return;
      e.preventDefault();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      canvas.setPointerCapture(e.pointerId);
      this.isDragging = true;
      this.userOrbitTimer = 4.0;
    });

    canvas.addEventListener('pointermove', (e) => {
      const pointer = pointers.get(e.pointerId);
      if (!pointer) return;
      e.preventDefault();
      const dx = e.clientX - pointer.x;
      const dy = e.clientY - pointer.y;
      const pair = pointers.size === 2 ? [...pointers.values()] : null;
      const previousDistance = pair ? Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y) : 0;
      pointer.x = e.clientX;
      pointer.y = e.clientY;

      if (pair) {
        const distance = Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y);
        if (previousDistance > 1 && distance > 1) {
          this.zoomMultiplier = Math.max(0.45, Math.min(2.4, this.zoomMultiplier * previousDistance / distance));
        }
      } else {
        this.orbitYawOffset -= dx * 0.0065;
        this.tiltBy(dy * 0.005);
      }
      this.userOrbitTimer = 4.0;
    });

    const releasePointer = (id) => {
      if (!pointers.delete(id)) return;
      this.isDragging = pointers.size > 0;
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(type, (e) => releasePointer(e.pointerId));
    }
    const clearPointers = () => {
      for (const id of pointers.keys()) releasePointer(id);
    };
    this._clearPointers = clearPointers;
    window.addEventListener('blur', clearPointers);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearPointers();
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomMultiplier = Math.max(0.45, Math.min(2.4, this.zoomMultiplier + e.deltaY * 0.001));
    }, { passive: false });
  }

  setCameraPreset(presetId, snapImmediately = false) {
    this.binoculars?.stop();
    if (this.binoculars) this.binoculars.framing = null;
    // Older saves can still refer to the retired shoulder view.
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId) || CAMERA_PRESETS[0];
    if (this.jumpCam && this.activePresetId !== preset.id) this.jumpCam = null;
    this.coneView = null;
    this.activePresetId = preset.id;
    this.seatReturn = null;
    this.setFov(preset.fov);
    if (snapImmediately) {
      this.initialized = false;
    }
  }

  tiltBy(delta) {
    const mode = this.controllerManager.activeMode;
    const sky = (mode === 'person' || mode === 'kayak') && FOLLOW_CAMERAS.includes(this.activePresetId);
    this.orbitPitchOffset = THREE.MathUtils.clamp(this.orbitPitchOffset + delta, sky ? -1.2 : -.32, .68);
  }

  applyGamepadInput(lookX, lookY, zoom, dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    // Releasing the stick click during a pan shouldn't spin the walking camera.
    if (this.waitForLookRelease) {
      if (!lookX && !lookY) this.waitForLookRelease = false;
      lookX = lookY = 0;
    }
    if (this.activePresetId !== 'chase' && this.activePresetId !== 'pov') return;
    // POV uses the orbit angles, but only chase renders a zoomed camera distance.
    if (this.activePresetId !== 'chase') zoom = 0;
    if (!lookX && !lookY && !zoom) return;
    this.orbitYawOffset -= lookX * 2.0 * dt;
    this.tiltBy(lookY * 1.25 * dt);
    this.zoomMultiplier = Math.max(0.45, Math.min(2.4, this.zoomMultiplier + zoom * 0.9 * dt));
    this.userOrbitTimer = 4.0;
  }

  resetOrbit() {
    if (this.binoculars) this.binoculars.framing = null;
    this.orbitYawOffset = 0;
    this.riseYaw = 0;
    this.orbitPitchOffset = 0.09;
    this.zoomMultiplier = 1;
    this.userOrbitTimer = 0;
    this.lookUp = 0;
  }

  resetForTeleport(entry = null) {
    // Entering through an open door also resets the view, but the
    // walking camera still has a continuous path to the driver's seat.
    const car = this.controllerManager.entities?.car;
    const glide = entry && car && !car.dogPassenger && !reducedMotion?.matches &&
      this.activePresetId === 'chase' && this.initialized && !this.flyover && !this.jumpCam;
    if (glide) {
      entry.approach = {
        bearing: angleDiff(entry.heading + this.orbitYawOffset, car.heading),
        pitch: this.orbitPitchOffset,
        zoom: this.zoomMultiplier
      };
    }
    this.binoculars?.stop();
    this.directGaze(0,null);
    this._pickup = null;
    this.coneView = null;
    this._coneSpace = this._counterLean = 0;
    // Arrive with a fresh chase view, without carrying a previous drive or gesture into the destination.
    this._clearPointers();
    this.isDragging = false;
    this.resetOrbit();
    this.smoothedSpeed = 0;
    this._turn = 0;
    this._lastHeading = undefined;
    this.followEntity = null;
    this.followOffset.set(0, 0, 0);
    this.followLookOffset.set(0, 0, 0);
    this.followBaseY = 0;
    this.indoorK = this.hallK = 0;
    // a landmark flyover or a jump camera ends here too, or it keeps watching the old place (main.js puts the
    // champion card away once the player is well clear of the tree)
    this.flyover = null;
    this.jumpCam = null;
    this.swingCam = null;
    this._jumpCarry = null;
    this._jumpLooked = false;
    this.setCameraPreset('chase', !glide);
  }

  // A real jump in the car cuts to a camera set down low beside where it will come down, which turns to follow it
  // through the air and holds a moment after it lands. Return to the selected view, gliding back in chase or
  // cutting straight to the driver's seat in first person. Ignore curbs and bumps. The same for the player
  // flung hard off a bike or a motorbike, or out of a moving car: a big wipeout, followed by the body until it settles.
  updateJumpCam(entity, dt) {
    const followView = FOLLOW_CAMERAS.includes(this.activePresetId);
    let jc = this.jumpCam;
    const rag = entity.type === 'person' && entity.fallen && entity.rig?.ragdolling ? entity.rig.rag : null;
    // Hitting a wall mid-trick hands control from the bike to its fallen
    // rider. Keep the same shot through impact instead of cutting to an
    // upright pedestrian view while the rider is still in the air.
    if (jc && followView && jc.entity.bike && rag && entity.fallen.launch && rag.time < .2) {
      const launch = entity.fallen.launch;
      launch.looked = true;
      jc = this.jumpCam = { entity, pos: jc.pos, after: 0, flight: Math.max(.1, launch.vy / 4.9) };
    }
    if (jc && (entity !== jc.entity || !followView || entity.chute)) return this.endJumpCam(), false;
    // where to watch: the car, or the thrown body's pelvis (the player's own position stays on the ground meanwhile)
    const at = (out) => (rag ? out.set(rag.p[0], rag.p[1] - 0.4, rag.p[2]) : out.copy(entity.position));
    // a jump that touched down and took off again on a flight too short for a new cut: its numbers once it settles
    if (this._jumpCarry && this._jumpCarry.entity !== entity) this._jumpCarry = null;
    const carry = this._jumpCarry;
    if (!jc && carry) {
      if (entity.airborne) {
        const q = entity.position;
        if (carry.still) carry.done += carry.air || 0;
        carry.high = Math.max(carry.high, q.y - carry.surface(q.x, q.z));
        carry.air = entity.flightTime || 0;
        carry.still = 0;
      } else {
        if (!carry.still) carry.feet = Math.hypot(entity.position.x - carry.x0, entity.position.z - carry.z0) * 3.281;
        carry.still = (carry.still || 0) + dt;
        if (carry.still <= .5) {
          this._jumpLooked = false;
          return false;
        }
        this._jumpCarry = null;
        const air = carry.done + (carry.air || 0), ft = carry.feet;
        this.onJumpStats?.({ air, distanceFt: ft, heightFt: carry.high * 3.281 });
        log(`[jump cam] landed: ${air.toFixed(1)} s in the air, ${Math.round(ft)} ft, ${Math.round(carry.high * 3.281)} ft up`);
      }
    }
    if (!jc) {
      const launch = rag && entity.fallen.launch;
      if (!launch && ((entity.type !== 'car' && !entity.sled) || !entity.airborne)) { this._jumpLooked = false; return false; }
      // A first-person 360 would whip the camera through a full turn in
      // under a second. Use the existing side shot just for the trick.
      const trick = this.activePresetId === 'pov' && (entity.bmx?.spinning || entity.bmx?.banked);
      if (launch ? launch.looked || rag.time > 0.2 : this._jumpLooked || (!trick && (entity.flightTime || 0) < (entity.sled ? .12 : .3))) return false;
      if (!followView) return false;
      // Hold a steep launch through the lip, with the player still in the chase view or cockpit.
      if (!launch && !trick && entity.type === 'car' && entity.vy > 15) {
        const lift = entity.vy + 9.8 * entity.flightTime;
        if (entity.flightTime < Math.min(1.42, Math.max(.72, lift * .052))) return false;
      }
      if (launch) launch.looked = true; else this._jumpLooked = true;
      // the ground a car lands on there (the stadium's stands and field included)
      const surface = (x, z) => this.controllerManager.getGroundHeight?.(x, z, 'car') ?? groundHeight(x, z);
      const p = at(this._jumpAt || (this._jumpAt = new THREE.Vector3()));
      let vx, vy, vz;
      if (launch) ({ vx, vy, vz } = launch);
      else {
        const sn = Math.sin(entity.heading), cs = Math.cos(entity.heading);
        vy = entity.vy || 0;
        vx = sn * entity.speed + (entity.sled ? 0 : entity.vx || 0);
        vz = cs * entity.speed + (entity.sled ? 0 : entity.vz || 0);
      }
      const h = Math.max(0, p.y - surface(p.x, p.z));
      let tLeft = (vy + Math.sqrt(vy * vy + 19.6 * h)) / 9.8;
      // Lamp: where the arc really comes down, the ground ahead followed along it (the stadium's stands rising ahead of
      // a car that left the field land it in a moment, not where flat ground would), so a hop up a slope isn't taken
      // for a flight and the camera is set beside the one there is
      if (!launch) {
        for (let t = 0.05; t < tLeft; t += 0.05) {
          if (p.y + vy * t - 4.9 * t * t <= surface(p.x + vx * t, p.z + vz * t)) { tLeft = t; break; }
        }
      }
      // only the big ones: well over a second still to fly, or a body flung fast and far (it tumbles on past where it
      // first comes down, so the camera's mark is a little farther along)
      const hv = Math.hypot(vx, vz);
      // (a sled off a bank: smaller and slower than a car's, but worth the same shot)
      if (!trick && (launch ? hv < 9 || hv * tLeft < 6 : entity.sled ? tLeft < .45 || hv < 5 : tLeft < 1.1 || hv < 8)) return false;
      // A thrown rider strikes the first facade in their path. A
      // ballistic prediction past it can put the whole shot on the
      // far side of the building, with an empty wall in view.
      let wall = Infinity;
      if (launch && this.controllerManager.solidAt) {
        for (let d = .25; d <= hv * (tLeft + .35); d += .5) {
          const t = d / hv;
          if (this.controllerManager.solidAt(p.x + vx * t, p.y + .4 + Math.max(0, vy * t - 4.9 * t * t), p.z + vz * t)) {
            wall = Math.max(0, d - .75) / hv;
            break;
          }
        }
      }
      const reach = launch ? Math.min(wall - 2 / hv, tLeft * .75 + .35) : tLeft * .62;
      // beside the arc, a little past its middle, on whichever side has open ground
      const ax = p.x + vx * reach, az = p.z + vz * reach;
      const sx = hv > .01 ? vz / hv : Math.cos(entity.heading);
      const sz = hv > .01 ? -vx / hv : -Math.sin(entity.heading);
      // Looking up at a high take-off from the bottom of a hill puts
      // the skyline right across the car. Keep the camera level with the arc.
      const driveBy = !launch && !trick && entity.type === 'car';
      // A longer shot needs enough standoff for the pan, then a narrower
      // field of view so the car still reads clearly against the skyline.
      const highArc = driveBy ? Math.max(0, Math.min(1, (hv * tLeft - 105) / 100)) : 0;
      const side = trick ? 4.1 + hv * .15 : wall < Infinity ? 5.4
        : launch ? Math.min(11, 6 + hv * .2) : Math.min(16, 8 + hv * .25) + 10 * highArc;
      // never below the arc's lower end (the take-off or where it lands), so a bowl or a dip doesn't hide it
      const end = Math.min(tLeft, wall);
      const landY = surface(p.x + vx * end, p.z + vz * end);
      // and over the river, above its water (the ground there is its bed), so the car is seen going in, not landing
      // on what looks like dry ground under the surface
      const above = (x, z) => (riverDepth(x, z) > 0 ? Math.max(surface(x, z), waterLevel(x, z) ?? -Infinity) : surface(x, z));
      const baseline = Math.min(p.y, Math.max(landY, above(p.x + vx * end, p.z + vz * end))) + 1.4;
      const apexY = p.y + Math.max(0, vy) ** 2 / 19.6;
      const floorY = baseline + Math.max(0, apexY - baseline) * highArc;
      // Where it can see the flight from: either side, near or a little farther back, and low (the best look) or up to
      // 14 m higher and farther out. Each is tried for what hides the car from it at the take-off's end of the view, the
      // top of the arc and where it comes down: a building (or the camera inside one), a tree's crown or trunk, a pole
      // or sign, or a rise of the ground. The lowest that sees all three, or failing that the one that sees the most
      const at3 = (t) => {
        const s = Math.max(0, Math.min(wall, t));
        const x = p.x + vx * s, z = p.z + vz * s;
        return [x, Math.max(p.y + vy * t - 4.9 * t * t, surface(x, z)) + .6, z];
      };
      const marks = [at3(driveBy ? 0 : Math.min(.15, tLeft * .2)),
        at3(Math.min(tLeft, Math.max(0, vy / 9.8))), at3(reach), at3(tLeft)];
      // The broad query around a long jump can include whole blocks.
      // A sightline stays above the lower endpoint and inside the strip
      // from the flight path to the farthest camera (1.56 times side).
      const low = Math.min(floorY, ...marks.map(m => m[1]));
      const near = this.controllerManager.nearColliders(ax, az, side * 2.2 + hv * end * .6).filter(k => {
        if (k.knock?.down) return false;
        const t = k.knock?.kind === 'tree' ? k.knock : null;
        if ((t ? t.g + (t.height || 8) : k.maxY) < low) return false;
        const dx = (t ? t.x : (k.minX + k.maxX) / 2) - ax, dz = (t ? t.z : (k.minZ + k.maxZ) / 2) - az;
        const radius = t ? Math.max(1.5, (t.height || 8) * .26)
          : (Math.abs(sx) * (k.maxX - k.minX) + Math.abs(sz) * (k.maxZ - k.minZ)) / 2;
        return Math.abs(dx * sx + dz * sz) <= side * 1.56 + radius;
      });
      const hides = (x, y, z) => {
        if (y < surface(x, z) + 0.15) return true;
        for (const k of near) {
          const tree = k.knock?.kind === 'tree' ? k.knock : null;
          if (tree) {
            // its crown (a column round the trunk from a third of the way up) and its trunk
            const g = tree.g, height = tree.height || 8;
            if (y >= g + height) continue;
            const r = y > g + height * .3 ? Math.max(1.4, height * .26) : Math.max(.35, tree.trunk || 0);
            if ((x - tree.x) ** 2 + (z - tree.z) ** 2 < r * r) return true;
            continue;
          }
          if (x < k.minX || x > k.maxX || z < k.minZ || z > k.maxZ || y > k.maxY || y < (k.minY ?? -Infinity)) continue;
          if (k.polygon && !polygonContains(k.polygon, x, z)) continue;
          return true;
        }
        return false;
      };
      const sees = (x, y, z, m) => {
        const dx = m[0] - x, dy = m[1] - y, dz = m[2] - z, len = Math.hypot(dx, dy, dz), n = Math.ceil(len / 0.8);
        // (not the last metre or so round the car itself)
        for (let i = 1; i < n; i++) {
          const f = i / n;
          if (len * (1 - f) < 1.5) break;
          if (hides(x + dx * f, y + dy * f, z + dz * f)) return false;
        }
        return true;
      };
      // A tree can pass right across a fast car between two clear frames.
      // Project each trunk onto the path from this camera, and check the
      // height where the view sweeps through it. Include the rollout.
      const treeInPan = (x, y, z) => {
        const width = (p.x - x) * sx + (p.z - z) * sz;
        const along = (p.z - z) * sx - (p.x - x) * sz;
        for (const k of near) {
          const tree = k.knock;
          if (tree?.kind !== 'tree') continue;
          const dx = tree.x - x, dz = tree.z - z;
          // f = 0 at the lens, 1 on the line of flight.
          const f = (dx * sx + dz * sz) / width;
          if (f <= 0 || f >= 1) continue;
          const t = ((dz * sx - dx * sz) / f - along) / hv;
          if (t < -.08 || t > tLeft + .7) continue;
          const h = t < tLeft ? p.y + vy * t - 4.9 * t * t : landY;
          const sight = y + (h + .6 - y) * f;
          if (sight > tree.g - .2 && sight < tree.g + (tree.height || 8)) return true;
        }
        return false;
      };
      let best = null;
      const weights = [1, 2, 1.5, 2]; // favour the apex and the landing
      // On tree-lined streets try just inside the trees before climbing higher.
      // A bike and its rider read better from the nearer position.
      const nearBike = driveBy && entity.bike && hv <= 43;
      search: for (const lift of nearBike ? [1.2, 0, 4, 8, 14] : [0, 1.2, 4, 8, 14]) {
        const close = lift === 1.2;
        if (close && (!driveBy || hv > 43)) continue;
        const out = close ? .63 : 1 + lift * .04;
        for (const back of [0, -.3, .35]) {
          for (const s of [1, -1]) {
            const x = ax + sx * side * out * s + sz * side * back, z = az + sz * side * out * s - sx * side * back;
            const y = Math.max(above(x, z) + 1.1, floorY) + lift;
            if (hides(x, y, z)) continue;
            let missed = 0;
            for (let i = 0; i < marks.length; i++) {
              if (!sees(x, y, z, marks[i])) missed += weights[i];
              if (best && missed * 10 >= best.n) break;
            }
            if (driveBy && treeInPan(x, y, z)) missed += 1;
            const n = missed * 10 + lift * 0.35 + Math.abs(back) * 0.5;
            if (!best || n < best.n) best = { x, y, z, n, missed, lift, close };
            if (missed === 0) break search;
          }
        }
      }
      if (launch && (!best || best.missed >= 6.5)) return false;
      best ??= { x: ax + sx * side, y: floorY + 8, z: az + sz * side, missed: -1, lift: 8 };
      const cx = best.x, cz = best.z, camY = best.y;
      jc = this.jumpCam = { entity, after: 0, pos: new THREE.Vector3(cx, camY, cz),
        flight: launch ? tLeft : 0, trick, close: best.close || highArc > .6 };
      if (highArc && !entity.bike) {
        jc.rail = jumpRail(jc.pos, p, vx, vz, reach, end, near, above, sees, at3);
        jc.long = highArc > .45;
      }
      // Lamp: for the jump's numbers once it lands (a car's: airtime, how far, how high): where it left the ground, back
      // along its flight so far, and the highest it gets over the ground under it
      if (!launch && !trick) {
        const ft = entity.flightTime || 0;
        // (a jump that touched down a moment and took off again carries on as one: its take-off, airtime and height)
        const carry = this._jumpCarry;
        this._jumpCarry = null;
        jc.stats = carry ? { ...carry, air: 0, surface } : { x0: p.x - vx * ft, z0: p.z - vz * ft, high: h, done: 0, surface };
      }
      this.currentPos.copy(jc.pos);
      this.currentLookAt.set(p.x, p.y + 0.6, p.z);
      this.setFov((nearBike ? 35 : 40) - 16 * highArc);
      log((launch ? `[jump cam] cut to the side of a wipeout at ${Math.round(hv * 2.237)} mph` : `[jump cam] cut to the side for about ${tLeft.toFixed(1)} s in the air`) + `, ${best.lift} m up${best.missed ? ' (partly hidden)' : ''}`);
    }
    // a body is down once it lies still (or has tumbled a good while), a car once it lands
    const s = jc.stats;
    if (s && entity.airborne) {
      const q = entity.position;
      // off the ground again after touching down: the same jump carries on; if it's heading well away from the camera,
      // cut to a new spot beside this flight (keeping the jump's numbers)
      if (s.down) {
        s.done += s.air || 0;
        s.air = 0;
        s.down = false;
        jc.after = 0;
        const sp = Math.hypot(entity.speed || 0, entity.vy || 0);
        if (q.distanceTo(jc.pos) > 25 || sp > 15) {
          this._jumpCarry = { entity, surface: s.surface, x0: s.x0, z0: s.z0, high: s.high, done: s.done };
          this.endJumpCam();
          this._jumpLooked = false;
          return false;
        }
      }
      s.high = Math.max(s.high, q.y - s.surface(q.x, q.z));
      s.air = entity.flightTime || 0;
    }
    if (jc.flight ? !rag || rag.still > 0.25 || rag.time > jc.flight + 2.5 : !entity.airborne) {
      if (s && !s.down) {
        s.down = true;
        // Capture the landing here. The half-second wait below is for
        // bounces and can cover a whole extra block at speed.
        s.feet = Math.hypot(entity.position.x - s.x0, entity.position.z - s.z0) * 3.281;
      }
      jc.after += dt;
      // settled (half a second down, not a bounce on the way): the numbers, once (main.js shows them: onJumpStats)
      if (s && !s.told && jc.after > 0.5) {
        s.told = true;
        const air = s.done + (s.air || 0), ft = s.feet;
        this.onJumpStats?.({ air, distanceFt: ft, heightFt: s.high * 3.281, sled: !!entity.sled });
        log(`[jump cam] landed: ${air.toFixed(1)} s in the air, ${Math.round(ft)} ft, ${Math.round(s.high * 3.281)} ft up`);
      }
    }
    // Lamp: a police cruiser chasing them that follows them off it (main.js gives the chasing cruisers: pursuers) is
    // kept in the shot too: the nearest one coming after them or in the air behind them, and the shot held until it's
    // down as well (a couple of seconds at most past the car's own landing)
    const p = at(this._jumpAt);
    let cop = null;
    if (!jc.flight && !jc.trick) {
      let best = Infinity;
      for (const u of this.pursuers?.() ?? []) {
        const d = Math.hypot(u.x - p.x, u.z - p.z);
        if (d < best && d < (u.airborne ? 90 : 55)) { best = d; cop = u; }
      }
      if (cop?.airborne) jc.copFlew = true;
      // (counted from its touchdown: held 0.6 s after it's down, not while it drives on near them)
      if (cop?.airborne) jc.copSeen = 0; else jc.copSeen = (jc.copSeen ?? 0) + dt;
    }
    const copHolds = cop && jc.copFlew && (cop.airborne || jc.copSeen < 0.6) && jc.after < 3;
    // A roof landing can outlast the usual hold. Finish righting the car
    // outside instead of cutting to an inverted cockpit mid-roll.
    const righting = this.activePresetId === 'pov' && entity.tumble?.wallImpact;
    if (jc.after > (jc.trick ? .16 : jc.stats ? 1.0 : 0.8) && !copHolds && !righting) return this.endJumpCam(), false;
    // Come back over the driver's shoulder before the car drops below
    // the treetops. Keep measuring the jump through the actual landing.
    if (jc.long && !cop && !righting && entity.airborne && entity.vy < -4 &&
        p.y - s.surface(p.x, p.z) < 3.6 - entity.vy * .77) {
      this._jumpCarry = { ...s, entity };
      this.endJumpCam();
      this.initialized = false;
      return false;
    }
    const rail = jc.rail;
    if (rail) {
      // Follow actual progress along the path, including short landings
      // and collisions. Ease to a stop inside the checked length.
      let d = Math.max(0, Math.min(rail.length, p.x * rail.tx + p.z * rail.tz - rail.origin));
      const toEnd = rail.length - d;
      if (toEnd < 24) d = rail.length - 12 - toEnd * toEnd / 48;
      jc.pos.x = rail.x + rail.tx * d * rail.gain;
      jc.pos.z = rail.z + rail.tz * d * rail.gain;
    }
    // Pan with the car. For an airborne cruiser,
    // aim between the two and open wide enough to hold both.
    this.currentPos.copy(jc.pos);
    this._desiredLook.set(p.x, p.y + 0.6, p.z);
    if (rail && !cop && entity.airborne) {
      // Keep a little more space ahead of the nose than behind the boot.
      const lead = Math.min(5.8, Math.abs(entity.speed) * .065);
      this._desiredLook.x += rail.tx * lead;
      this._desiredLook.z += rail.tz * lead;
    }
    if (cop) {
      const c = jc.pos;
      const ax = p.x - c.x, ay = p.y - c.y, az = p.z - c.z, bx = cop.x - c.x, by = cop.y - c.y, bz = cop.z - c.z;
      const la = Math.hypot(ax, ay, az) || 1, lb = Math.hypot(bx, by, bz) || 1;
      const apart = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by + az * bz) / (la * lb)))) * 180 / Math.PI;
      if (apart < 70) {
        const w = 0.38;
        this._desiredLook.set(p.x * (1 - w) + cop.x * w, (p.y * (1 - w) + cop.y * w) + 0.6, p.z * (1 - w) + cop.z * w);
        const fov = Math.min(68, Math.max(40, apart * 1.25 + 14));
        if (Math.abs(fov - this.baseFov) > 0.5) { this.baseFov += (fov - this.baseFov) * (1 - Math.exp(-dt * 4)); this.projectFov(); }
        if (!jc.copLogged && jc.copFlew) { jc.copLogged = true; log('[jump cam] a cruiser follows them off it'); }
      }
    }
    // Follow a little faster on a close pass so the nose stays in frame.
    this.currentLookAt.lerp(this._desiredLook, 1 - Math.exp(-dt * (jc.close ? 16 : 9)));
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
    return true;
  }

  // A slow circling flyover around a point (a champion tree, main.js): `height` is how tall it is and `spread` how wide,
  // so the circle is wide enough to see all of it, a little above its middle, looking at it. Swoops in from where the
  // camera is; endFlyover() glides back to the view in use.
  // For a park, rise well above the trees while keeping the paths and fields in view.
  startFlyover(x, z, height, spread, lookHeight = height * 0.5) {
    const g = groundHeight(x, z);
    this.flyover = {
      x, z, g, height, lookHeight,
      radius: Math.max(16, spread * 0.85, height * 0.95),
      angle: Math.atan2(this.currentPos.x - x, this.currentPos.z - z),
      t: 0
    };
    log(`[camera] flyover at ${Math.round(x)}, ${Math.round(z)}`);
  }
  endFlyover() {
    if (!this.flyover) return;
    this.flyover = null;
    this.followEntity = null; // the follow view re-anchors from where the flyover left it and glides back
  }
  // A view another part sets while it's on (golf-play.js: down the line, then after the ball): `override(dt, pos,
  // look)` fills where the camera goes and what it looks at and returns an easing rate, 'cut' for an immediate change, or false
  updateOverride(dt) {
    const rate = this.override?.(dt, this._desiredPos, this._desiredLook);
    if (!rate) return false;
    if (this.jumpCam) this.jumpCam = null;
    const k = rate === 'cut' ? 1 : 1 - Math.exp(-dt * rate);
    this.currentPos.lerp(this._desiredPos, k);
    this.currentLookAt.lerp(this._desiredLook, k);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
    this.followEntity = null; // the follow view re-anchors from here once it's over
    return true;
  }

  updateFlyover(dt) {
    const f = this.flyover;
    if (!f) return false;
    f.t += dt;
    f.angle += dt * 0.22;
    // rises and falls a little as it goes round
    const alt = f.g + f.height * (0.75 + 0.18 * Math.sin(f.t * 0.3)) + 4;
    const r = f.radius * (1 + 0.08 * Math.sin(f.t * 0.17));
    const px = f.x + Math.sin(f.angle) * r, pz = f.z + Math.cos(f.angle) * r;
    this._desiredPos.set(px, Math.max(alt, groundHeight(px, pz) + 3), pz);
    this._desiredLook.set(f.x, f.g + f.lookHeight, f.z);
    const k = 1 - Math.exp(-dt * (f.t < 2.5 ? 1.6 : 6));
    this.currentPos.lerp(this._desiredPos, k);
    this.currentLookAt.lerp(this._desiredLook, k);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
    return true;
  }

  // A view across the auditorium can be farther from a side seat
  // than the walking camera allows. Blend *after* the normal camera
  // solves the wall clearance so we don't jump to its distance limit.
  leaveSeatView(dt) {
    const tr = this.seatReturn;
    tr.t += dt;
    const k = THREE.MathUtils.smoothstep(tr.t, 0, tr.duration);
    this.camera.position.lerp(tr.start, 1 - k);
    this.camera.position.y += 2 * k * (1 - k);
    this.camera.quaternion.slerp(tr.rotation, 1 - k);
    this.setFov(tr.from + k * (tr.to - tr.from));
    if (k === 1) this.seatReturn = null;
  }

  // Lamp: on a playground swing (controllers.js boardSwing) or sat down anywhere (sitDown: a bench, a cafe chair, a
  // picnic table, the bleachers), from the chase view, the camera eases well back and up behind them, a wide
  // view out over what they face, and looks slowly about it, side to side and a little up and down, as someone taking
  // in the scenery would; the follow view glides back when they're up again
  updateSwingCam(entity, dt) {
    const cm = this.controllerManager, person = entity.type === 'person';
    const sw = person && cm.swings ? entity.swing : null, sit = person && !sw ? entity.sitting : null;
    const followView = this.activePresetId === 'chase';
    let sc = this.swingCam;
    const what = sw ? sw.seat : sit ? sit.seat : null;
    if (!what || !followView) {
      if (sc) {
        const fov = this.baseFov;
        this.swingCam = null;
        this.followEntity = null;
        this.setCameraPreset(this.activePresetId);
        if (sc.zoomed && followView && person && !reducedMotion?.matches) {
          const start = this.camera.position.clone();
          this.seatReturn = { start, rotation: this.camera.quaternion.clone(), from: fov,
            to: this.baseFov, t: 0, duration: Math.min(1.46, .65 + start.distanceTo(entity.position) * .05) };
        }
      }
      return false;
    }
    // where they are and the way they face
    let ox, oz, fx, fz;
    if (sw) {
      const st = cm.swings.state(sw.seat, this._swingSt || (this._swingSt = { pivot: new THREE.Vector3(), along: new THREE.Vector3(), point: new THREE.Vector3(), vel: new THREE.Vector3() }));
      ox = st.pivot.x; oz = st.pivot.z; fx = st.along.x * sw.side; fz = st.along.z * sw.side;
    } else {
      ox = what.x; oz = what.z; fx = Math.sin(what.yaw); fz = Math.cos(what.yaw);
    }
    if (!sc || sc.what !== what) {
      this.seatReturn = null;
      sc = this.swingCam = { what, t: 0 };
      this.setFov(what.covered ? 61 : 55);
    }
    sc.t += dt;
    if (sit && what.tableView) {
      const focus = what.tableView.focus;
      const { x, z, tx, ty, tz } = focus || what.tableView;
      if (focus) {
        // Find the screen first. Close in only once the turn has
        // settled, and open the lens again on standing up.
        const t = reducedMotion?.matches ? 1 : THREE.MathUtils.smoothstep(sc.t, .38, 1.61);
        const fov = 55 + t * (focus.fov - 55);
        if (fov !== this.baseFov) this.setFov(fov);
        sc.zoomed = true;
      }
      const k = 1 - Math.exp(-dt * 3.5);
      this._desiredPos.set(x, what.baseY + 1.62, z);
      this._desiredLook.set(tx, ty ?? what.baseY + 1.06, tz);
      if (focus) {
        sc.start ??= this.camera.position.clone();
        const duration = Math.min(1.6, .78 + sc.start.distanceTo(this._desiredPos) * .05);
        const t = reducedMotion?.matches ? 1 : THREE.MathUtils.smoothstep(sc.t, 0, duration);
        this.currentPos.lerpVectors(sc.start, this._desiredPos, t);
        this.currentPos.y += 1.8*t*(1-t);
      } else this.currentPos.lerp(this._desiredPos, k);
      if (!focus) this.currentLookAt.lerp(this._desiredLook, k);
      cm.walkIns.keepIndoors(this.currentPos, this.currentLookAt, what, dt);
      if (focus) {
        // A point on a distant stage can be an order of magnitude
        // farther than the walking target. Ease the bearing instead.
        const dir = this.camera.getWorldDirection(this.currentLookAt);
        const aim = this._desiredLook.sub(this.currentPos).normalize();
        const theta = Math.atan2(dir.x, dir.z);
        const turn = k * angleDiff(Math.atan2(aim.x, aim.z), theta);
        const yaw = theta + THREE.MathUtils.clamp(turn, -dt*3.2, dt*3.2);
        const y = dir.y + (aim.y - dir.y) * k;
        const r = Math.sqrt(Math.max(0, 1-y*y));
        dir.set(r*Math.sin(yaw), y, r*Math.cos(yaw)).multiplyScalar(3.5).add(this.currentPos);
      }
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLookAt);
      return true;
    }
    // The tall glass windbreaks are deliberately thin, so the usual
    // building test would pass straight through them. Keep the camera
    // in the open aisle, framing the bench and the departure board.
    if (sit && what.covered) {
      const bench = what.box?.obb;
      const x = bench?.cx ?? ox, z = bench?.cz ?? oz;
      const across = .46 + .42 * Math.sin(sc.t * .216 + .38);
      const distance = 3.58 + .065 * Math.sin(sc.t * .38);
      this._desiredPos.set(x + fx * distance + fz * across, what.baseY + 1.39, z + fz * distance - fx * across);
      this._desiredLook.set(x + fz * .32, what.baseY + 1.33, z - fx * .32);
      // Coming from first person or the far side, don't swing through
      // the roof. Ease in from a normal approach across the sidewalk.
      const front = (this.currentPos.x - x) * fx + (this.currentPos.z - z) * fz;
      const ease = front > 1.5 ? 1 - Math.exp(-dt * 4.2) : 1;
      this.currentPos.lerp(this._desiredPos, ease);
      this.currentLookAt.lerp(this._desiredLook, ease);
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLookAt);
      return true;
    }
    // looking about: two slow swings of the head that never quite repeat, and the eyes rising and falling a little
    const a = 0.45 * Math.sin(sc.t * 0.16) + 0.2 * Math.sin(sc.t * 0.41 + 1.3);
    const ca = Math.cos(a), sa = Math.sin(a);
    const dx = fx * ca - fz * sa, dz = fx * sa + fz * ca;
    // (sat inside a shop walked into, more-landmarks.js: from its floor, near, and kept in its rooms below)
    const indoors = sit && what.y != null ? cm.walkIns?.roomAt(ox, what.y, oz)?.room : null;
    const g0 = indoors ? indoors.floor : groundHeight(ox, oz);
    // (the camera swings round behind them less than the view turns, so they stay in the lower middle of it)
    const b2 = a * 0.35, cb = Math.cos(b2), sb = Math.sin(b2);
    const bx = fx * cb - fz * sb, bz = fx * sb + fz * cb;
    // (closer in where a building or a wall stands behind them: sat at a cafe table against a shopfront). How far is
    // clear behind them and before them is found once as they sit, finely enough (every 15 cm, either side of
    // straight back as far as the view swings) that no wall is stepped over
    if (sc.clearBack == null) {
      const clearAlong = (sx, sz) => {
        if (!cm.solidAt || indoors) return 12;
        let most = 12;
        for (const turn of [-0.22, 0, 0.22]) {
          const c = Math.cos(turn), s2 = Math.sin(turn), dx = sx * c - sz * s2, dz = sx * s2 + sz * c;
          for (let t = 0.3; t < most; t += 0.15) {
            if (cm.solidAt(ox + dx * t, g0 + 1.6 + (1.3 * t) / 12, oz + dz * t)) { most = t; break; }
          }
        }
        return most;
      };
      sc.clearBack = clearAlong(-fx, -fz);
      // (their back to a wall, with room before them: the view from the open side, looking back at them)
      sc.facing = !indoors && sc.clearBack < 3.5 ? clearAlong(fx, fz) : 0;
      sc.front = sc.facing > sc.clearBack + 1;
    }
    let back = indoors ? 3.2 : sc.front ? Math.min(5, sc.facing - 0.5) : Math.max(1.2, Math.min(12, sc.clearBack - 0.5));
    sc.back = sc.back == null ? back : sc.back + (back - sc.back) * Math.min(1, dt * 2);
    const side = sc.front ? -1 : 1;
    const cx = ox - bx * sc.back * side, cz = oz - bz * sc.back * side;
    // (low enough, under 3 m, to see out under the park's trees rather than from inside their leaves)
    this._desiredPos.set(cx, Math.max(indoors ? g0 + 1.7 : groundHeight(cx, cz) + 1.7, g0 + 1.6 + 1.3 * sc.back / 12), cz);
    if (sc.front) this._desiredLook.set(ox - dz * a * 0.6, g0 + 1.0, oz + dx * a * 0.6);
    else this._desiredLook.set(ox + dx * 30, g0 + (indoors ? 1.2 : 2.2) + 1.3 * Math.sin(sc.t * 0.11 + 0.7), oz + dz * 30);
    if (sit?.motion && !what.covered) {
      // Keep a shoulder view of the turn. The approach can start
      // opposite the scenic view. Swing round in an arc so the camera
      // never moves straight through the sitter to reach it.
      const p = entity.position, m = sit.motion, math = THREE.MathUtils;
      if (!sc.arc) {
        const x = this.currentPos.x - p.x, z = this.currentPos.z - p.z;
        const radius = Math.max(1.2, Math.hypot(x, z)), angle = Math.atan2(x, z);
        const side = Math.sin(angle - what.yaw) < 0 ? -1 : 1;
        const look = this.currentLookAt.clone().sub(this.currentPos).setLength(radius).add(this.currentPos).sub(p);
        sc.arc = { angle, radius, look, y: this.currentPos.y - p.y, side, rest: 0 };
      }
      const v = sc.arc;
      if (m.seated === 1 && !m.leaving) v.rest = Math.min(4.6, v.rest + dt);
      else v.rest = Math.max(0, v.rest - dt * 5.5);
      const focus = this._sight ??= new THREE.Vector3();
      focus.copy(p); focus.y += 1 - .2 * m.seated;
      this.camera.userData.sightLine = focus;
      const wide = math.smoothstep(v.rest, .25, 4.6);
      if (wide < 1 || m.leaving) {
        const ease = 1 - Math.exp(-dt * 2.5);
        const turn = m.leaving ? 1 : math.smoothstep(v.rest, .1, 2.85);
        const threeQuarter = what.yaw + v.side * 1.08;
        const dest = m.leaving ? m.from.heading + Math.PI : Math.atan2(cx - ox, cz - oz);
        const goal = threeQuarter + angleDiff(dest, threeQuarter) * turn;
        const speed = m.leaving ? 1.9 : 1.22;
        v.angle += math.clamp(angleDiff(goal, v.angle) * ease, -speed * dt, speed * dt);
        const sx = Math.sin(v.angle), sz = Math.cos(v.angle);
        let dist = math.lerp(m.leaving ? entity.chaseDistance : 3.25, sc.back, wide);
        for (let r = .7; r < dist && cm.solidAt; r += .22) {
          if (cm.solidAt(p.x + r * sx, p.y + 1.3 + .13 * r, p.z + r * sz)) {
            dist = Math.max(1, r - .2); break;
          }
        }
        v.radius += (dist - v.radius) * (dist < 3 ? 1 : ease);
        v.y += (math.lerp(m.leaving ? entity.chaseHeight : 1.54, this._desiredPos.y - p.y, wide) - v.y) * ease;
        const x = p.x + sx * v.radius, z = p.z + sz * v.radius;
        this.currentPos.set(x, Math.max(p.y + v.y, floorUnder(x, z, p.y) + .65), z);
        // Keep the target at the same depth as the sitter while
        // easing the gaze out toward the horizon.
        this._desiredLook.sub(this.currentPos).setLength(v.radius).add(this.currentPos).sub(p);
        const target = this._desiredPos.set(0, 1.08 - .21 * m.seated, 0).lerp(this._desiredLook, wide);
        v.look.lerp(target, ease);
        this.currentLookAt.copy(p).add(v.look);
        this.camera.position.copy(this.currentPos);
        this.camera.lookAt(this.currentLookAt);
        return true;
      }
      v.angle = Math.atan2(this.currentPos.x - p.x, this.currentPos.z - p.z);
      v.radius = Math.hypot(this.currentPos.x - p.x, this.currentPos.z - p.z);
      v.y = this.currentPos.y - p.y;
      v.look.subVectors(this.currentLookAt, this.currentPos).setLength(v.radius).add(this.currentPos).sub(p);
    }
    const k = 1 - Math.exp(-dt * (sc.t < 3 ? 0.8 : 1.8));
    this.currentPos.lerp(this._desiredPos, k);
    this.currentLookAt.lerp(this._desiredLook, k);
    if (indoors) cm.walkIns.keepIndoors(this.currentPos, this.currentLookAt, { x: ox, y: indoors.floor + 0.1, z: oz }, dt);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
    return true;
  }

  endJumpCam() {
    this.jumpCam = null;
    this.followEntity = null; // chase glides back, first person snaps to the seat
    this.setCameraPreset(this.activePresetId);
  }

  getActivePreset() {
    return CAMERA_PRESETS.find((p) => p.id === this.activePresetId) || CAMERA_PRESETS[0];
  }

  // `widen`: a window narrower than 16:9 opens the vertical view so the sides seen stay as wide as a 16:9 window's
  // (a phone held upright, a narrow window: the road ahead and the car aren't cropped to a sliver); a wider one keeps
  // the vertical view and just sees more to the sides.
  onResize(width, height, widen = false) {
    this.camera.aspect = width / height;
    this.widen = widen;
    this.setFov(this.baseFov ?? this.camera.fov);
  }

  // the view a preset or the jump camera asks for, opened for a narrow window (`onResize`)
  setFov(fov) {
    this.baseFov = fov;
    this.fovExtra = 0;
    this.projectFov();
  }

  // baseFov opened by fovExtra (the follow views' speed, feel), for a narrow window too
  projectFov() {
    const fov = this.baseFov + (this.fovExtra || 0);
    const a = this.camera.aspect, wide = 16 / 9;
    this.camera.fov = this.widen && a < wide
      ? Math.min(120, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * wide / a) * 180 / Math.PI)
      : fov;
    this.camera.updateProjectionMatrix();
  }

  // The follow camera drawn in toward the player along the line from their head until no building is in the way
  // (controllers.js solidAt), at once, and let back out slowly once the way is clear; not for the helicopter, which flies
  // over them, nor inside a parking structure, which keeps its own camera between its decks
  // Near a curb or in a grove, keep the view on the player's side
  // of large foreground objects. Ease in across the width of a tree
  // before the bark covers the scene. Above jogging speed a passing
  // tree is visible only briefly, so leave the road camera steady.
  streetClearance(entity, dt, nearby = NO_COLLIDERS) {
    const p = entity.position, eye = this.currentPos;
    const dx = eye.x-p.x, dz = eye.z-p.z, arm = Math.hypot(dx,dz);
    const pace = 1 - THREE.MathUtils.smoothstep(Math.abs(entity.speed || 0), 4, 11);
    const least = entity.type === 'person' ? 1.72 : (entity.boxL || 1) + 1.31;
    const width = this.camera.near * (1 + this.camera.aspect * .43);
    // Estimate the motion of the arm relative to its subject. Only
    // follow the swing in chase, never a teleport or a change of rider.
    if (this.curbSubject === entity && dt > 0 && arm > 1 && Math.abs(dx-this.curbX) + Math.abs(dz-this.curbZ) < 2.1) {
      const k = 1 - Math.exp(-dt*16);
      this.turnX += ((dx-this.curbX)/dt - this.turnX)*k;
      this.turnZ += ((dz-this.curbZ)/dt - this.turnZ)*k;
    } else this.turnX = this.turnZ = 0;
    this.curbX = dx;
    this.curbZ = dz;
    this.curbOriginX = p.x;
    this.curbOriginZ = p.z;
    this.curbSubject = entity;
    // Braking into a row of parked cars can switch on the entire
    // low-speed sight line at once. Ease up for an obstructed view.
    // A roof at the lens itself always has immediate clearance.
    const was = this.carLift || 0;
    const sightLimit = entity.type === 'car' && !entity.bike ? was + dt*3.8 : Infinity;
    let pull = 0, up = trafficLift(this.controllerManager.traffic, entity, eye, width, dt, this.turnX, this.turnZ, sightLimit);
    if (entity.type === 'dog') up = Math.max(up, this.dogLens?.lift || 0);
    // When we pull in towards the dog's back to get past the handler,
    // the arm will stop there. Don't predict a swing through the dog
    // and into a parked truck on the other side.
    const pullIn = entity.type === 'dog' && arm > .01 ? Math.min(0, (dx*this.turnX + dz*this.turnZ)/(arm*arm)) : 0;
    for (const c of nearby) {
      if (entity.type === 'dog' && !c.rollback) continue;
      if (c.cameraRoof && c.obb) {
        up = Math.max(up, parkedLift(c, entity, eye, width, this.turnX - dx*pullIn, this.turnZ - dz*pullIn, sightLimit));
      } else if (pace && arm > least && (c.fixedTree || (c.knock?.kind === 'tree' && !c.knock.down))) {
        const x = (c.minX+c.maxX)*.5-p.x, z = (c.minZ+c.maxZ)*.5-p.z;
        const t = (x*dx+z*dz)/arm, radius = (c.maxX-c.minX)*.5;
        if (t < least*.5 || t > arm+radius+.28 || c.maxY < p.y || c.minY > eye.y) continue;
        const side = Math.abs(x*dz-z*dx)/arm, core = radius + .13;
        const weight = (1 - THREE.MathUtils.smoothstep(side, core, core+Math.max(1.1, .32*arm))) *
          THREE.MathUtils.smoothstep(t, least*.5, least+radius);
        pull = Math.max(pull, (1 - Math.max(least, t-radius-.26)/arm)*weight*pace);
      }
    }
    this.liftFall = was > up ? Math.min(5, (this.liftFall || 0) + dt*22) : 0;
    this.carLift = Math.max(up, was - dt*this.liftFall, was*Math.exp(-dt*5));
    eye.y += this.carLift;
    if (this.carLift > .01 && entity.type === 'car' && arm > .5) {
      // Keep the car framed as we rise above a bus. The default aim
      // is on the street beyond the windshield, several metres ahead.
      const ahead = (p.x-this.currentLookAt.x)*dx + (p.z-this.currentLookAt.z)*dz;
      this.currentLookAt.y -= this.carLift*THREE.MathUtils.clamp(ahead/(arm*arm),0,.72)*.72;
    }
    const previous = this.streetPull || 0;
    this.streetPull = pull + (previous-pull)*Math.exp(-dt*14);
    return 1 - this.streetPull;
  }

  pullClear(entity, dt) {
    const cm = this.controllerManager;
    let clear = 1, throughShop = false, nearby;
    const parking = cm.parking;
    // A carrier changes the framing but not the clearance over the rider.
    const road = roadView(entity) || !!(entity.dogRider && !entity.fall && (entity.type === 'cyclist' || entity.bike));
    const dog = entity.type === 'dog' && !!cm.dogArm;
    if (dog) clear = cm.dogArm(entity.position, this.currentPos, this.wallPull ?? 1, dt, this.dogLens ??= { posts: [] });
    else if (entity.type === 'dog') clear = cm.dogSight(entity.position, this.currentPos);
    else if (cm.solidAt && entity.type !== 'helicopter' && !(parking && parking.inside(entity.position.x, entity.position.z))) {
      const hx = entity.position.x, hy = entity.position.y + 1.2, hz = entity.position.z;
      const dx = this.currentPos.x - hx, dy = this.currentPos.y - hy, dz = this.currentPos.z - hz;
      // Skimming parallel to a facade, a corner of the lens can be
      // inside even if the centre line clears. Test the width of the
      // near plane in the same sweep, including on a wide display.
      const distance = Math.hypot(dx, dz), speed = Math.abs(entity.speed || 0);
      const width = (entity.type === 'person' || road) && distance > .001
        ? this.camera.near * Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect + .018 : 0;
      const wx = width ? width * dz / distance : 0, wz = width ? -width * dx / distance : 0;
      // These are read-only checks using the same grid cells for the
      // centre, both corners and the refinement along the camera arm.
      nearby = cm.nearColliders?.(hx, hz, distance + width + 1.4, false);
      const walk = entity.type === 'person';
      const blocked = (t, spread) => {
        const x = hx + dx*t, y = hy + dy*t, z = hz + dz*t;
        // Come out with the player before the door swings shut.
        if (walk && cm.walkIns?.roomAt(x, y, z)) {
          throughShop = true;
          return true;
        }
        if (!spread && cm.solidAt(x, y, z, nearby)) return true;
        const w = 1 + spread*t*t;
        return width && (cm.solidAt(x+wx*w, y, z+wz*w, nearby) || cm.solidAt(x-wx*w, y, z-wz*w, nearby));
      };
      const n = Math.max(3, Math.min(10, Math.ceil(distance)));
      const sweep = spread => {
        for (let i = 1; i <= n; i++) {
          let end = i/n;
          if (!blocked(end, spread)) continue;
          // A metre at a time is a full stride as you pass a doorway
          // or slide around a corner. Refine the first blocked interval.
          let last = (i-1)/n;
          if (walk || road) {
            for (let j = 0; j < 7; j++) {
              const mid = (last+end)/2;
              if (blocked(mid, spread)) end = mid;
              else last = mid;
            }
          }
          // When backed up flush to a wall, 12% of the follow distance
          // can already be on its other side, especially when zoomed out.
          const min = (walk && !throughShop) || road ? Math.min(.12, .32 / distance) : .12;
          return Math.max(min, last - (throughShop ? .44 / distance : .05));
        }
        return 1;
      };
      clear = sweep(0);
      if (nearby && width && cm.cameraWallLimit) {
        const limit = cm.cameraWallLimit(hx,hy,hz,dx,dy,dz,width,nearby);
        clear = Math.min(clear, Math.max(Math.min(.12, .32/distance), limit - .05));
        // A corner close to the rider can cut off almost the entire
        // arm between two frames of an orbit. Look into the turn first,
        // rotating the probe independently of any zoom in the same drag.
        if (dt > 0 && this.curbSubject === entity && clear > .12 && distance > 1) {
          const dot = this.curbX*dx + this.curbZ*dz;
          const turn = this.curbX*dz - this.curbZ*dx;
          const vx = hx - this.curbOriginX, vz = hz - this.curbOriginZ;
          const ahead = road && dx*vx + dz*vz > 0 && vx*vx + vz*vz < (24*dt)**2;
          if ((ahead || speed < 3.5) && dot > 0 && Math.abs(turn) > dot*dt*.1 && Math.abs(turn) < dot*.5) {
            const angle = THREE.MathUtils.clamp(.54*turn / (dt*dot), -.75, .75);
            const c = Math.cos(angle), s = Math.sin(angle);
            // When looking back from ahead of a moving rider, the whole
            // orbit is travelling toward the obstruction as well.
            const lead = ahead ? Math.min(.43/dt, 4.5/Math.hypot(vx,vz)) : 0;
            let next = cm.cameraWallLimit(hx+vx*lead,hy,hz+vz*lead,dx*c-dz*s,dy,dx*s+dz*c,width,nearby,true);
            // The further the subject will move before then, the less
            // that ray tells us about where the wall will actually be.
            const floor = ahead ? .09 : .12 + .88 * THREE.MathUtils.smoothstep(speed, .35, 3.5);
            const last = this.wallPull ?? 1;
            // The far end of a fast orbit can see out the other side of
            // a narrow post. Check halfway before letting the arm extend
            // again, while the lens is still turning toward the post.
            if (last < clear && next - .05 > last && Math.abs(angle) > .16) {
              const ch = Math.cos(angle*.5), sh = Math.sin(angle*.5);
              next = Math.min(next, cm.cameraWallLimit(hx+vx*lead*.5,hy,hz+vz*lead*.5,
                dx*ch-dz*sh,dy,dx*sh+dz*ch,width,nearby,true));
            }
            clear = Math.min(clear, Math.max(floor, next - .05, last - dt*Math.min(1.65, .42 + 3*last)));
          }
        }
      }
      // At walking speed feel a wall just outside the lens as well.
      // Ease into that spare space but never through the actual wall.
      if (road && width && speed < 8 && clear > .14) {
        const spread = Math.min(1.26, distance * .22) *
          (1 - THREE.MathUtils.smoothstep(speed, 3, 8)) / width;
        clear = Math.min(clear, Math.max(sweep(spread), (this.wallPull ?? 1) - dt*9/distance));
      }
    }
    if (nearby && (road || (entity.type === 'person' && !entity.fall && !entity.onBus && !entity.chute))) {
      clear = Math.min(clear, this.streetClearance(entity, dt, nearby));
    } else if (entity.type !== 'dog') this.carLift = this.streetPull = 0;
    const last = this.wallPull ?? 1;
    this.wallPull = dog || clear < last ? clear : last + (clear - last) * (1 - Math.exp(-dt * 2.5));
    // At the edge of a shop the wall and the room can alternate as the
    // first obstruction. Ease the eye height while keeping the wall stop.
    this.shopLift = entity.type === 'person' ? THREE.MathUtils.damp(this.shopLift ?? 0, throughShop ? 1 : 0, 8, dt) : 0;
    if (this.wallPull >= 0.999) return;
    // At a doorway the near plane can come within a shoulder's width
    // of the player. Carry the camera over their head through the gap.
    const k = this.wallPull;
    const lift = entity.type === 'person' ? Math.max(this.shopLift, clamp01((.4 - k) / .28)) : 0;
    if (entity.type === 'dog') {
      this.currentLookAt.x += (entity.position.x-this.currentLookAt.x)*(1-k);
      this.currentLookAt.z += (entity.position.z-this.currentLookAt.z)*(1-k);
      // A sign or tower can fill the shot on arrival. As a parked
      // car shortens the arm, ease the gaze back down to the dog.
      if (this.lookUp > 0) this.currentLookAt.y -= this.lookUp * (1 - THREE.MathUtils.smoothstep(k, .3, .88));
    }
    // In a narrow alley the dog can be right against the window. Leave
    // room above its back while orbiting, even with almost no arm left.
    const high = entity.type === 'dog' ? 1.42 + .36 * (1 - THREE.MathUtils.smoothstep(k, 0, .29))
      : 1.2 + .83 * lift;
    const hy = entity.position.y + high;
    this.currentPos.set(
      entity.position.x + (this.currentPos.x - entity.position.x) * k,
      hy + (this.currentPos.y - hy) * k,
      entity.position.z + (this.currentPos.z - entity.position.z) * k
    );
    if (road) {
      // Backing up against a garage should show the roof, without
      // driving the lens through the rear glass or the rider's helmet.
      const arm = Math.hypot(this.currentPos.x - entity.position.x, this.currentPos.z - entity.position.z);
      const rear = entity.boxL || 1;
      const tight = 1 - THREE.MathUtils.smoothstep(arm, rear, rear + 2.25);
      const high = entity.position.y + Math.max(2.55, entity.chaseHeight + .72);
      const lift = tight * (1 - THREE.MathUtils.smoothstep(k, .38, 1));
      this.currentPos.y += Math.max(0, high - this.currentPos.y) * lift;
      // As a wall slides into view beside the rider, turn gradually
      // from the distant look-ahead to the saddle. Blend directions
      // of equal length so the last metre doesn't snap the view down.
      const bike = entity.bike || entity.type === 'cyclist';
      const focus = 1 - THREE.MathUtils.smoothstep(k, .09, 1);
      const ray = this._roofRay.subVectors(entity.position, this.currentPos);
      ray.y += bike ? .87 : .52;
      const look = this.currentLookAt.sub(this.currentPos);
      look.lerp(ray.setLength(look.length()), focus*(bike ? .96 : .8)).add(this.currentPos);
    }
    // When the handler crosses the shot, the elevated, shortened
    // boom would point down at the dog as it picks up a scent.
    if (entity.type === 'dog' && entity.nose?.watch) {
      entity.nose.watchScent(this.currentPos, this.currentLookAt, 1 - k*k);
    }
  }

  // From knee height, a single slat on the far side of the dog
  // can ask for metres of lift. Ease that framing change but respect
  // a deck directly under the lens and the opening of a hollow log.
  playgroundClearance(p, dt) {
    const cm = this.controllerManager;
    if (!cm.playView) return;
    const eye = this.currentPos, look = this.currentLookAt;
    const y = eye.y;
    const floor = cm.playView(p, eye, look);
    if (floor === null) {
      this.playLift = 0;
      return;
    }
    const want = eye.y-y;
    const lift = this.playLift ?? want;
    if (want === 0 && this.playLift === 0) return;
    const delta = (want-lift)*(1-Math.exp(-dt*11));
    this.playLift = Math.max(Math.min(want, (floor ?? -Infinity)-y), lift + THREE.MathUtils.clamp(delta,-dt*5,dt*7));
    if (this.playLift < .001 && want === 0) this.playLift = 0;
    eye.y = y + this.playLift;
    const k = Math.min(1, this.playLift*.74);
    look.x += (p.x-look.x)*k;
    look.z += (p.z-look.z)*k;
  }

  // The chase view of a rig (a tractor or pickup and its trailer, controllers.js `trailer`): behind the trailer's end,
  // turned with the trailer (eased: a trailer swinging about shouldn't swing the view as hard), looking up the rig to
  // the cab; backing up (or about to), higher and further back, looking down at the trailer's end and the ground
  // behind it, so a dock or a parking spot can be aimed at. The orbit drag and looking back turn it as any chase view.
  rigChase(entity, dt, back) {
    const t = entity.trailer, s = t.spec, keys = this.controllerManager.keys || {};
    const backing = entity.speed < -0.3 || (keys.backward && entity.speed < 0.6);
    // the view's heading eases after the trailer's (its own swing, unwrapped)
    let want = t.yaw + this.orbitYawOffset + back;
    const now = performance.now();
    if (this._rigYaw === undefined || this._snap || now - (this._rigAt ?? -1e9) > 500) { this._rigYaw = want; this._rigBack = backing ? 1 : 0; }
    this._rigAt = now;
    this._rigBack += ((backing ? 1 : 0) - this._rigBack) * (1 - Math.exp(-dt * 1.4));
    const k = this._rigBack;
    want = this._rigYaw + Math.atan2(Math.sin(want - this._rigYaw), Math.cos(want - this._rigYaw));
    this._rigYaw += (want - this._rigYaw) * (1 - Math.exp(-dt * 2.2));
    const yaw = this._rigYaw, sn = Math.sin(yaw), cs = Math.cos(yaw);
    // the trailer's end
    const ex = t.hx + Math.sin(t.yaw) * s.rear, ez = t.hz + Math.cos(t.yaw) * s.rear;
    const y = entity.position.y;
    const zoom = this.zoomMultiplier;
    const dist = (6 + entity.chaseDistance * 0.45 + k * 6) * zoom;
    // high enough, going forward, to see over the trailer's roof (or its load) to the road and the cab ahead, as the
    // view over a tall van does; backing up, higher again to look down behind it
    const over = (s.top ?? 4) + 2.6 + dist * 0.16;
    const height = (over + k * (3 + s.halfL * 0.25)) * zoom + Math.sin(this.orbitPitchOffset) * dist;
    let px = ex - sn * dist, pz = ez - cs * dist, py = y + height;
    // backed up to a wall (a loading dock), the view can't be behind it: it comes in over the trailer's end and up
    const cm = this.controllerManager;
    if (cm.solidAt) {
      const top = y + 4.6;
      let clear = 1;
      for (let i = 1; i <= 8; i++) {
        const f = i / 8;
        if (cm.solidAt(ex + (px - ex) * f, top + (py - top) * f, ez + (pz - ez) * f)) { clear = (i - 1) / 8; break; }
      }
      this._rigClear = clear < (this._rigClear ?? 1) ? clear : (this._rigClear ?? 1) + (clear - (this._rigClear ?? 1)) * (1 - Math.exp(-dt * 2));
      const c = this._rigClear;
      if (c < 1) {
        px = ex + (px - ex) * c - sn * 0; pz = ez + (pz - ez) * c;
        // (and over the trailer, a little ahead of its end, looking down along the rig)
        const inward = (1 - c) * s.halfL * 1.1;
        px += sn * inward; pz += cs * inward;
        py += (1 - c) * 8;
      }
    }
    this._desiredPos.set(px, Math.max(floorUnder(px, pz, y) + 0.65, py), pz);
    // looking up the rig (forward) or down at the end of the trailer (backing)
    // (forward, a point on the road just ahead of the cab; backing, the trailer's end)
    const fx = entity.position.x + Math.sin(entity.heading) * 6, fz = entity.position.z + Math.cos(entity.heading) * 6;
    let lx = fx + (ex - fx) * k, lz = fz + (ez - fz) * k;
    // (with the view brought in over the trailer, it looks on past the cab instead)
    const blocked = 1 - (this._rigClear ?? 1);
    if (blocked > 0) {
      const hx = entity.position.x + Math.sin(entity.heading) * 10, hz = entity.position.z + Math.cos(entity.heading) * 10;
      lx += (hx - lx) * blocked * (1 - k); lz += (hz - lz) * blocked * (1 - k);
    }
    this._desiredLook.set(lx, y + 1.2 * (1 - k) + 0.5, lz);
  }

  // Traffic advances after the cameras, which it uses for culling. Latch
  // the passenger to the very same transform sent to the bus mesh.
  followBus() {
    coachView(this.busFrame, true, this.currentPos, this.currentLookAt, this.orbitYawOffset, this.orbitPitchOffset,
      this._back || 0, this.controllerManager.entities.person.busPassenger);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
    this.camera.updateMatrixWorld();
  }

  walkingEye(p, x, z, height, clearance) {
    const floor = floorUnder(x,z,p.y);
    const stairs = this.controllerManager?.bikeRoutes?.steps;
    // The downhill end of the arm can sit a storey below the uphill
    // end. Follow the grade, keeping the lens above the handrail.
    // Use the continuous hillside so it never bobs with each riser.
    if (stairs && floor > p.y && (stairs.at(p.x,p.z) || stairs.at((p.x+x)*.5,(p.z+z)*.5) || stairs.at(x,z))) {
      const pitch = THREE.MathUtils.smoothstep(floor-p.y,0,.82);
      clearance += (1.94-clearance)*pitch;
    }
    return Math.max(floor+clearance, p.y+height);
  }

  // Orbit the paddler. Looking several metres down the river while
  // orbiting can send the whole boat out of view at close zoom.
  boatChase(entity, yaw, ahead) {
    const p = entity.position, zoom = this.zoomMultiplier;
    const motor = entity.boat === 'motorboat', canoe = entity.boat === 'canoe', tube = entity.boat === 'tube';
    // Look over the shoulder opposite the dog. The helm of the
    // runabout is on the other side from the pedal boat's controls.
    const view = yaw + (entity.dogRider ? (motor ? -.28 : .34) : 0);
    const pitch = Math.max(-.32, this.orbitPitchOffset);
    const wide = THREE.MathUtils.smoothstep(zoom, .45, 1);
    const pace = Math.min(motor ? 1.5 : .64, this.smoothedSpeed * .08);
    const range = entity.chaseDistance * (motor ? .84 : .77);
    // Preserve enough room for the stern and outboard at full zoom.
    const near = motor ? 7.16 : canoe ? 4.6 : tube ? 2.3 : 3.7;
    const distance = range * zoom + (near - range * .45) * Math.max(0, (1 - zoom) / .55) + pace * wide;
    const arm = Math.cos(pitch) * distance;
    const x = p.x - Math.sin(view) * arm, z = p.z - Math.cos(view) * arm;
    const eye = p.y + .68 + (.31 + .91 * Math.sin(pitch)) * distance;
    this._desiredPos.set(x, Math.max(floorUnder(x, z, p.y) + .65, eye), z);
    const along = Math.cos(view - ahead);
    const lead = (.59 + .32 * pace) * wide * Math.max(0, along) ** 2;
    const lift = (tube ? .42 : motor ? .64 : .53) + distance * .093 * wide;
    // At a steep angle the near end of the hull grows much faster
    // in frame than the far end. Tip the lens just enough to keep
    // it above the bottom edge, without moving the camera sideways.
    const h = eye - p.y - .15, d = arm - nearHull(entity.boat, view - entity.heading);
    const limit = h + .15 - (arm + lead) * (h - .375 * d) / (d + .375 * h);
    const target = Math.min(lift, Math.max(-.56, limit));
    this._desiredLook.set(p.x + Math.sin(ahead) * lead, p.y + target + (this.lookUp || 0), p.z + Math.cos(ahead) * lead);
  }

  walkChase(p, totalYaw, yaw, pet = 0, zoom = this.zoomMultiplier, tilt = this.orbitPitchOffset) {
    // Walk at storefront height. Aim just past the right shoulder so
    // you can see someone coming the other way and where your next
    // step lands above the controls. Centre the orbit at the sides.
    const s = Math.sin(totalYaw), c = Math.cos(totalYaw);
    const pitch = Math.max(-.32, tilt);
    const arm = (3.7 + Math.min(.52, this.smoothedSpeed * .075)) * zoom;
    const d = Math.cos(pitch) * arm;
    const side = Math.min(1, this.camera.aspect) * .46 * Math.max(0, Math.cos(totalYaw - yaw)) ** 2;
    const shift = side * (1 - pet);
    const offset = shift - d * .62 * pet;
    const x = p.x - s * d - c * offset, z = p.z - c * d + s * offset;
    const height = 1.33 + .39 * zoom + Math.sin(pitch) * arm;
    this._desiredPos.set(x, this.walkingEye(p,x,z,height,.65), z);
    const lead = 2 * Math.min(1, zoom);
    this._desiredLook.set(p.x + s * lead - c * shift,
      p.y + 1.33 - .16 * lead + (this.lookUp || 0) * (d + lead) / 10,
      p.z + c * lead + s * shift);
  }

  // The physical switch happens at F. Frame the driver as they actually
  // move through the doorway, including a second F halfway through the
  // swing. Turn both arms of the camera about the same bearing so walking
  // up to the car head-on never takes a shortcut through the cabin.
  doorChase(move, car, orbit, back) {
    const phase = move.t * move.span - move.cross;
    const weight = THREE.MathUtils.smoothstep(phase, .03, .9 + move.walk * .7);
    const heading = car.heading + angleDiff(move.heading, car.heading) * weight;
    const start = !move.out && move.approach;
    const yaw = orbit + (start ? car.heading + start.bearing * weight : heading);
    this.roadChase(car, yaw, back);
    const eye = this._doorEye.copy(this._desiredPos);
    const aim = this._doorAim.copy(this._desiredLook);
    this.walkChase(move.feet, yaw, heading, 0,
      this.zoomMultiplier * (start ? THREE.MathUtils.lerp(1, start.zoom, weight) : 1),
      this.orbitPitchOffset + (start ? (start.pitch - .09) * weight : 0));
    this._desiredPos.lerp(eye, 1 - weight);
    this._desiredLook.lerp(aim, 1 - weight);
    // Give the driver's shoulder clearance past the rear pillar.
    const side = move.door.side * 4 * weight * (1 - weight) * Math.max(0, Math.cos(yaw - car.heading));
    this._desiredPos.x += .86 * Math.cos(yaw) * side;
    this._desiredPos.z -= .86 * Math.sin(yaw) * side;
    this._desiredLook.y -= .15 * Math.abs(side);
  }

  // Keep the tyres and the road just beyond the hood in view. Widening
  // the lens already gives a strong speed cue. Budget the remaining
  // pull-back in metres so a fast car doesn't vanish down the street.
  roadChase(entity, yaw, back) {
    const bike = entity.bike || entity.type === 'cyclist';
    const p = entity.position, zoom = this.zoomMultiplier;
    const pitch = Math.max(-.32, this.orbitPitchOffset);
    const pace = THREE.MathUtils.smoothstep(this.smoothedSpeed, 0, 34);
    const boost = reducedMotion?.matches ? 0 : entity.nos?.on || 0;
    const range = (entity.chaseDistance + (bike ? 0 : .16) + .61 * pace + .32 * boost) * zoom;
    const arm = Math.cos(pitch) * range;
    const x = p.x - Math.sin(yaw) * arm, z = p.z - Math.cos(yaw) * arm;
    const h = bike ? Math.min(1.64, entity.chaseHeight) : entity.chaseHeight - .09;
    // Follow long inclines without pitching the view into a curb or ramp.
    const grade = entity.airborne || entity.tumble ? 0 :
      THREE.MathUtils.clamp(entity.groundPitch || 0, -.11, .11) * Math.cos(yaw - entity.heading) * .6;
    const height = .86 + (h - .86) * zoom + (.85 * Math.sin(pitch) - grade) * range + .16 * pace;
    this._desiredPos.set(x, Math.max(floorUnder(x, z, p.y) + .65, p.y + height), z);

    // A quick key tap or tyre correction can reverse angular velocity
    // before the chassis has turned. Lead an established curve using the
    // same eased change of heading as the horizon, less at road speed.
    const free = !back && !this.isDragging && !this.userOrbitTimer && !reducedMotion?.matches &&
      !entity.airborne && !entity.tumble && entity.speed > 0 && this.followEntity === entity && !this._snap;
    const leadTime = bike ? .26 : .14 - .09 * THREE.MathUtils.smoothstep(entity.speed, 12, 28);
    const turn = free ? THREE.MathUtils.clamp(this._turn, -.8, .8) * leadTime
      * THREE.MathUtils.smoothstep(entity.speed, 2, 9) * Math.max(0, Math.cos(this.orbitYawOffset)) : 0;
    const lead = (bike ? 2.45 : 5.2) * Math.min(1, zoom);
    const target = bike ? .86 : entity.cameraTargetOffset.y + .19;
    this._desiredLook.set(p.x + Math.sin(yaw + turn) * lead,
      p.y + target + grade * lead + (this.lookUp || 0), p.z + Math.cos(yaw + turn) * lead);
  }

  // A nose-in rental faces the other way on release. Follow the rider
  // around the bike, keeping the horizontal arc even when the throttle
  // shortens the animation. A straight lerp cuts through the rider.
  pickupTurn(entity, dt) {
    const move = this.controllerManager.cycleMove;
    if (move && move !== this._pickup) {
      this._pickup = move;
      this._pickupTime = 0;
    }
    const m = this._pickup;
    if (!m) return 0;
    if (entity.type !== 'car' || m.chassis !== entity.chassisPivot || entity.tumble || entity.airborne) {
      this._pickup = null;
      return 0;
    }
    this._pickupTime = Math.min(move ? move.t : 1, this._pickupTime + dt * 1.15);
    const f = THREE.MathUtils.smoothstep(this._pickupTime, .028, .94);
    if (f === 1 && !move) this._pickup = null;
    return 1 - f;
  }

  // The driver steadies their gaze over paving seams and stop/start
  // throttle. Filter the car's inclination in its own frame, leaving
  // steering, looking around and forward travel instantaneous. Keep
  // the eye close to the headrest even on a steep change of grade.
  steadyDriver(car, dt, eye, at) {
    const s = this.seat, pivot = car.chassisPivot, m = pivot.matrixWorld.elements;
    const strength = 1 - THREE.MathUtils.smoothstep(Math.abs(car.speed), 7, 19);
    if (!strength || car.airborne || car.tumble || car.treeJolt > 0 || this.controllerManager.jolt > .15) {
      s.pivot = null;
      return;
    }
    if (s.pivot !== pivot || !this.initialized) {
      s.pivot = pivot;
      s.forward = m[9]; s.side = m[1]; s.height = eye.y;
      return;
    }
    const k = 1 - Math.exp(-dt * 5);
    s.forward += (m[9] - s.forward) * k;
    s.side += (m[1] - s.side) * k;
    s.height += (eye.y - s.height) * (1 - Math.exp(-dt * 10));
    const yaw = this.orbitYawOffset;
    const incline = (s.forward - m[9]) * Math.cos(yaw) + (s.side - m[1]) * Math.sin(yaw);
    const dy = THREE.MathUtils.clamp(s.height - eye.y, -.016, .016) * strength * .8;
    eye.y += dy;
    at.y += dy + at.distanceTo(eye) * THREE.MathUtils.clamp(incline, -.032, .032) * strength * .88;
  }

  // Arc in from the hand side while the cone comes up. Feed the usual
  // chase target so walls, the player's movement and the return to walking
  // all use the same camera spring. Leave a pause for another bite.
  frameBite(p, counter, dt) {
    if (!counter || this.activePresetId !== 'chase' || this.controllerManager.observing) {
      this.coneView = null;
      return;
    }
    const { smoothstep, lerp, clamp } = THREE.MathUtils;
    const moving = this.isDragging || Math.abs(angleDiff(this.orbitYawOffset, 0)) > .58 ||
      p.jumping || p.jumpPrep || Math.abs(p.speed) > .4;
    const pos = p.position, scale = p.rig.s;
    const profile = 1.09;
    let shot = this.coneView;
    if (!shot) {
      if (moving || !counter.carrying || !counter.taste || counter.taste > .14) return;
      const cm = this.controllerManager;
      const h = p.rig.headTransform(this._swimEye, this._swimQ).y - pos.y;
      const room = cm.walkIns.roomAt(pos.x, pos.y, pos.z);
      const eye = new THREE.Vector3();
      // The register and grinders dictate which side the handoff is
      // seen from. Stay there for an immediate sip, even if the leash
      // put the cup in the other hand. Otherwise favor the cup.
      const preferred = counter.focus > .55 && counter.counterView
        ? Math.sign(counter.counterView.across) : counter.hand ? -1 : 1;
      for (const side of [preferred, -preferred]) {
        const angle = p.heading + side*profile;
        eye.set(pos.x + Math.sin(angle)*1.12*scale, pos.y+h, pos.z + Math.cos(angle)*1.12*scale);
        if (room) {
          if (cm.walkIns.roomAt(eye.x, eye.y, eye.z)?.shop !== room.shop ||
              cm.walkIns.peopleContact?.(eye) || room.shop.sp.tallFittings?.some(f =>
                // The next floor overhead can cover the whole café.
                !(eye.y < f.minY - .10 || eye.y > f.maxY + .10) &&
                eye.x > f.x0-.1 && eye.x < f.x1+.1 && eye.z > f.z0-.1 && eye.z < f.z1+.1)) continue;
        } else if (cm.solidAt?.(eye.x, eye.y, eye.z)) continue;
        shot = this.coneView = { side, h, yaw: p.heading, origin: pos.clone(), travel: 0, speed: .94, hold: 0, offset: 0 };
        break;
      }
      if (!shot) return;
    }
    if (moving || shot.origin.distanceToSquared(pos) > .02 || Math.abs(angleDiff(p.heading, shot.yaw)) > .12) shot.leaving = true;
    shot.hold = counter.taste ? 1.28 : shot.hold - dt;
    const close = !shot.leaving && counter.carrying && shot.hold > 0;
    // If another bite interrupts the return, decelerate through the
    // change of direction instead of reversing in a single frame.
    const speed = close ? .94 : shot.leaving ? -1.13 : -.82;
    shot.speed = THREE.MathUtils.damp(shot.speed, speed, 12, dt);
    shot.travel = clamp(shot.travel + dt*shot.speed, 0, 1);
    if (shot.travel === 1) shot.speed = 0;
    if (!shot.travel) {
      this.coneView = null;
      return;
    }
    const eye = this._desiredPos, aim = this._desiredLook;
    const dx = eye.x-pos.x, dz = eye.z-pos.z;
    const yaw = p.heading + Math.PI;
    // Keep a manual drag continuous across the ±π boundary on the way out.
    shot.offset += angleDiff(Math.atan2(dx,dz), yaw + shot.offset);
    const arc = (-shot.side*(Math.PI-profile) - shot.offset)*smoothstep(shot.travel,0,1);
    const angle = yaw + shot.offset + arc;
    // Pull in a little ahead of the turn so the lens clears the aisle.
    const near = smoothstep(shot.travel,0,.79);
    const arm = lerp(Math.hypot(dx,dz), 1.12*scale, near);
    eye.set(pos.x+Math.sin(angle)*arm, lerp(eye.y,pos.y+shot.h+.18*scale,near), pos.z+Math.cos(angle)*arm);
    // Rotate the point beyond the shoulder too, keeping the head in
    // the same part of the frame on the way in and back out.
    const x = aim.x-pos.x, z = aim.z-pos.z, s = Math.sin(arc), c = Math.cos(arc);
    aim.set(pos.x+lerp(c*x+s*z, Math.sin(p.heading)*.1*scale,near),
      lerp(aim.y,pos.y+shot.h-.078*scale,near), pos.z+lerp(c*z-s*x, Math.cos(p.heading)*.1*scale,near));
  }

  // Only the actively controlled human follows the lens. A bike or
  // boat can remain in the world with its rider after changing modes.
  directGaze(dt, entity, yaw, pitch) {
    const rig = entity?.type === 'cyclist' ? entity.riderRig :
      entity?.type === 'kayak' ? entity.paddlerRig :
      entity?.type === 'car' ? this.controllerManager.entities?.person?.rig :
      entity?.type === 'person' ? entity.rig : null;
    if (this.gazeRig && this.gazeRig !== rig) this.gazeRig.gaze = null;
    this.gazeRig = rig;
    if (rig?.lookAround) rig.lookAround(dt,entity.boat === 'rowboat' ? yaw-Math.PI : yaw,pitch);
  }

  update(dt, elapsed) {
    this.busFrame = null;
    this.camera.userData.sightLine = null;
    if (this.binoculars?.active) {
      this.wasWalking = false;
      this.coneView = null;
      this.binoculars.view(dt);
      const { player, yaw, pitch } = this.binoculars;
      if (player) this.directGaze(dt,player,yaw-player.heading,-pitch);
      return;
    }
    const active = this.controllerManager.getActiveEntity();
    // A thrown dog and rider can land a long way apart. Follow the dog
    // from release, before the rider's wipeout can start a cinematic.
    const dog = this.controllerManager.dog;
    const dogCrash = active.type === 'person' && dog?.companion?.inCrash && !dog.family?.human;
    const entity = dogCrash ? dog : active;
    const desiredPos = this._desiredPos;
    const desiredLook = this._desiredLook;

    if (this.userOrbitTimer > 0 && !this.isDragging) {
      this.userOrbitTimer = Math.max(0, this.userOrbitTimer - dt);
    }

    const onFoot = entity.type === 'person' && FOLLOW_CAMERAS.includes(this.activePresetId) &&
      !entity.riding && !entity.onBus && !entity.sled && !entity.swing && !entity.sitting &&
      !entity.chute && !entity.fallen && !entity.swimming && !entity.golf && !entity.fishing && !entity.hookGame;
    const sky = onFoot || (entity.type === 'kayak' && FOLLOW_CAMERAS.includes(this.activePresetId));
    if (!sky) this.orbitPitchOffset = Math.max(-.32, this.orbitPitchOffset);
    // Looking around while stopped shouldn't leave someone walking
    // backwards into the scene. Keep direct control during a drag, and
    // give an intentional glance made while walking a short grace period.
    const moving = Math.abs(entity.speed) > .5;
    if (onFoot && moving && !this.isDragging && this.userOrbitTimer > 0) {
      this.userOrbitTimer = Math.min(this.userOrbitTimer, this.wasWalking ? .55 : 0);
    }
    this.wasWalking = onFoot && moving;
    if (this.wasWalking && !this.isDragging && this.userOrbitTimer <= 0) {
      const k = 1 - Math.exp(-dt * 4.5);
      const yaw = angleDiff(this.orbitYawOffset, 0);
      this.orbitYawOffset = yaw - THREE.MathUtils.clamp(yaw * k, -4 * dt, 4 * dt);
      this.orbitPitchOffset += (.09 - this.orbitPitchOffset) * k;
    } else if (!this.isDragging && this.userOrbitTimer <= 0 && moving) {
      this.orbitYawOffset -= Math.round(this.orbitYawOffset / (Math.PI * 2)) * (Math.PI * 2);
      this.orbitYawOffset += (0.0 - this.orbitYawOffset) * (1 - Math.exp(-dt * 2.2));
    }
    // a teleport to a tall landmark looks up at it (lookUp, in meters), and eases down once the player moves off
    if (this.lookUp && (this.isDragging || Math.abs(entity.speed) > 0.5)) {
      this.lookUp *= Math.exp(-dt * 2.5);
      if (this.lookUp < 0.05) this.lookUp = 0;
    }

    // The follow cameras pull back with speed, eased so that they drift back as the entity speeds up (and in as it
    // slows down); speedLag is about how far their former world-space smoothing left them trailing at 60 FPS
    this.smoothedSpeed += (Math.abs(entity.speed) - this.smoothedSpeed) * (1 - Math.exp(-dt * 3.0));
    // A superbike can cover ten metres in the old follower's lag
    // alone. Keep the rider readable as the field of view opens up.
    const motorbike = entity.bike && !entity.quiet;
    const speedLag = motorbike ? Math.min(1.68, this.smoothedSpeed * .036) : this.smoothedSpeed * .1;

    // looking back (X, the left stick's click, held: controllers.js keys.lookBack): every follow view turned to see
    // what's behind, at once (a glance, not a pan), and back as it's let go
    const back = this.controllerManager.keys?.lookBack ? Math.PI : 0;
    if (back !== (this._back || 0)) { this._back = back; this._snap = true; }
    const pickup = this.pickupTurn(entity, dt);
    // A head-on hit can reverse velocity instantly. Follow the dog's
    // turning body so the boom swings around instead of through it.
    const yaw = dogCrash ? dog.rig.yaw : entity.heading + (pickup ? pickup * this._pickup.yaw : 0);
    // Keep the same side when walking away from a seat part way through a turn.
    if (this.activePresetId === 'chase' && this.swingCam?.arc && !entity.sitting && entity.type === 'person') {
      this.orbitYawOffset = angleDiff(this.swingCam.arc.angle - Math.PI, yaw + back);
    }
    // Standing up can turn the rider around in one frame. If that
    // would pin the chase view between their shoulders and a wall,
    // keep the clear side of the fall until they start moving.
    const view = yaw + this.orbitYawOffset + back;
    if (entity.type !== 'person' || this.activePresetId !== 'chase') this.riseYaw = 0;
    else if (entity.fallen?.getUp === 0 && !back && !this.isDragging) {
      const p = entity.position, eye = this.currentPos;
      if (this.controllerManager.solidAt?.(p.x - Math.sin(view) * 2, p.y + 1.5, p.z - Math.cos(view) * 2)) {
        this.riseYaw = angleDiff(Math.atan2(p.x - eye.x, p.z - eye.z), view);
      }
    } else if (this.riseYaw && Math.abs(entity.speed) > .5) this.riseYaw *= Math.exp(-dt * 2.2);
    const totalYaw = view + (this.riseYaw || 0);
    const ahead = yaw + back;
    // Use the outside lens, audio and mirror state for the entire cinematic shot.
    // Resolve the cut first so the cockpit comes back on the very frame the shot ends.
    const cut = this.updateOverride(dt) || this.updateJumpCam(entity, dt);
    this.controllerManager.viewInside = this.activePresetId === 'pov' && !cut;
    // Only now is this frame's lens known. In the controller update
    // the LCD would still be using the previous frame's camera.
    const car = this.controllerManager.entities?.car;
    car?.bikeDial?.update(car, dt, entity === car && this.controllerManager.viewInside && !back);
    // Clear the driver's head while keeping the headliner and side
    // glass inside the frustum. Restore the street lens on exit.
    const transfer = this.controllerManager.doorMove;
    // Keep the camera independent of the animated head. Leave scripted
    // poses (sports, transfers, crashes) and cinematic shots alone.
    const riding = entity.type === 'car' || entity.type === 'kayak' || entity.type === 'cyclist';
    const seated = entity.type === 'person' && (entity.sitting || entity.swing || entity.sled);
    if (FOLLOW_CAMERAS.includes(this.activePresetId) && (onFoot || riding || seated) &&
        !entity.fall && !cut && !transfer && !back && !this.flyover) {
      const pitch = this.binoculars?.framing?.weight === 1 ? -this.binoculars.pitch : this.orbitPitchOffset-.09;
      // A quick shoulder check when first walking the bike back.
      // An orbit or the player's own view always takes precedence.
      const reverse = entity.bikeFrame?.back;
      let yaw = this.orbitYawOffset;
      if (reverse?.weight && !this.controllerManager.viewInside && !this.isDragging && !this.binoculars?.active) {
        const ease = THREE.MathUtils.smoothstep;
        yaw += reverse.shoulder * reverse.weight * (1 - ease(reverse.elapsed, .61, .98)) * (1 - ease(Math.abs(yaw), 0, .26));
      }
      this.directGaze(dt,entity,yaw,pitch);
    } else this.directGaze(dt,null);
    // Even an unhelmeted scooter rider has a head joint in riderMesh.
    const riderEye = entity.type === 'cyclist' ? entity.riderRig?.headPosition :
      entity.bike && entity.riderMesh?.visible ? entity.riderMesh.position : null;
    // Keep the eye and the corners of its near plane inside the 48 cm
    // walking radius. Otherwise walking up to a facade can see through it.
    const walking = !cut && FOLLOW_CAMERAS.includes(this.activePresetId) && entity.type === 'person' &&
      !transfer && !entity.onBus && !entity.sled && !entity.sitting && !entity.swing;
    const inside = this.controllerManager.viewInside && !back;
    const layout = entity.cockpit?.layout || entity.cab?.layout;
    if (!inside || transfer || !layout) this.seat.pivot = null;
    // The upper hand passes close to the paddler's face on each recovery.
    const cycling = riderEye && this.controllerManager.viewInside;
    const coach = (entity.onBus || entity.special === 'bus') && this.controllerManager.viewInside;
    const near = entity.type === 'dog' ? .055 : walking || cycling ? .1 : coach || (entity.type === 'kayak' && this.controllerManager.viewInside) ? .075
      : (layout || transfer) && inside ? .142 : .35;
    if (this.camera.near !== near) {
      this.camera.near = near;
      this.camera.updateProjectionMatrix();
    }

    if (cut) return;
    if (this.updateFlyover(dt)) return;
    if (this.updateSwingCam(entity, dt)) {
      this.coneView = null;
      return;
    }

    // See the two hands meet over the glass. Keep the user's orbit,
    // zoom, look-back and choice of first person throughout the order.
    const counter = walking && this.controllerManager.walkIns?.counter;
    const order = !back && !reducedMotion?.matches && counter;
    // Make room for the scoop while reaching. Switching the eye
    // offset on the frame of the handoff jumped back seven centimetres.
    const reach = counter?.lean || 0;
    this._coneSpace = THREE.MathUtils.clamp((this._coneSpace || 0) + dt * (reach || counter?.carrying ? 2 : -2), 0, 1);
    this._counterLean = walking ? Math.max(reach, (this._counterLean || 0) - dt * 1.65) : 0;
    const service = order?.focus
      ? THREE.MathUtils.smoothstep(order.focus,0,1) * Math.max(0,Math.cos(totalYaw-yaw)) ** 4 : 0;

    switch (this.activePresetId) {
      case 'chase': {
        const ride = entity.dogPassenger || (entity.passenger?.exiting && entity.passenger);
        if (ride && (ride.exiting || (transfer && Math.abs(entity.speed) < .1))) {
          ride.doorView(desiredPos, desiredLook);
          break;
        }
        if (entity.type === 'dog') {
          entity.view(desiredPos, desiredLook, totalYaw, this.orbitPitchOffset, this.zoomMultiplier, false);
          desiredLook.y += this.lookUp || 0;
          break;
        }
        if (transfer && !car.dogPassenger && !reducedMotion?.matches) {
          this.doorChase(transfer, car, totalYaw - yaw, back);
          break;
        }
        if (walking && dog?.following && dog.family.free && !back) {
          // Frame the leash hand and both sets of feet. Look past that
          // shoulder on a throw so the returning dog clears the walker.
          const p = entity.position, s = Math.sin(totalYaw), c = Math.cos(totalYaw);
          const zoom = this.zoomMultiplier, pitch = Math.max(-.32, this.orbitPitchOffset);
          const ahead = Math.max(0, Math.cos(totalYaw - yaw));
          const toss = dog.family.throwView * ahead;
          const side = dog.owner.side * ahead;
          const arm = (3.67 + Math.min(.58, this.smoothedSpeed * .09)) * zoom;
          const distance = Math.cos(pitch) * arm;
          const across = side * (.55 + .88 * toss);
          const x = p.x - s * distance + c * across, z = p.z - c * distance - s * across;
          const height = .75 + (1.03 + .27 * toss)*zoom + Math.sin(pitch)*arm;
          desiredPos.set(x,this.walkingEye(p,x,z,height,.58),z);
          const lead = (.58 + 1.48 * ahead + 1.45 * toss) * Math.min(1,zoom);
          desiredLook.set(p.x+s*lead+c*side*.38,p.y+.78+.25*toss+(this.lookUp || 0),p.z+c*lead-s*side*.38);
          break;
        }
        if ((onFoot || entity.swimming) && walking && !entity.fall && !this.controllerManager.cycleMove) {
          const sight = this.binoculars?.framing;
          const pet = sight?.player === entity ? sight.shoulder * sight.weight : 0;
          this.walkChase(entity.position, totalYaw, yaw, pet);
          break;
        }
        if (entity.sled) {
          // Follow the grade from a low angle and keep the rider
          // in frame when the camera orbits the sled.
          // The dog sits between the rider's boots. Look past one
          // shoulder from behind, easing back to the normal orbit at
          // the sides and front. Keep the aim down the actual slope.
          const pair = entity.dogRider;
          const angle = pair ? totalYaw + .49 * Math.max(0, Math.cos(totalYaw - yaw)) ** 2 : totalYaw;
          const p = entity.position, s = Math.sin(angle), c = Math.cos(angle);
          const dist = (3.25 + this.smoothedSpeed * .044) * this.zoomMultiplier;
          const d = Math.cos(this.orbitPitchOffset) * dist;
          const x = p.x - s * d, z = p.z - c * d;
          const rise = groundHeight(x, z) - groundHeight(p.x, p.z);
          const y = p.y + rise + 1.71 * this.zoomMultiplier + Math.sin(this.orbitPitchOffset) * dist;
          desiredPos.set(x, Math.max(y, p.y + rise + .57), z);
          const lead = pair ? 1.8 * THREE.MathUtils.smoothstep(this.zoomMultiplier, .48, 1) : 3.2;
          desiredLook.set(p.x + Math.sin(totalYaw) * lead, p.y + (pair ? .55 : .39) - rise * lead / dist,
            p.z + Math.cos(totalYaw) * lead);
          break;
        }
        // Lamp: a semi or a pickup towing (trailers.js): the view is of the whole rig, from behind its trailer, and
        // backing up it rises and pulls back over the trailer's end to show where it's going (rigChase)
        if (entity.trailer?.placed) { this.rigChase(entity, dt, back); break; }
        if (entity.type === 'kayak') {
          this.boatChase(entity, totalYaw, ahead);
          break;
        }
        // Frame both skydivers. Pivot about the pair so that orbiting
        // or turning under the canopy keeps the smaller one in shot.
        if (entity.chute && this.controllerManager.dog?.companion.air?.diving) {
          const q = this.controllerManager.dog.position;
          const open = entity.chute.open;
          // Start just below the tail and frame the split. Ease up
          // once both jumpers are clear of the departing aircraft.
          const rise = ease(clamp01((entity.chute.t - .54) / .68));
          const range = (7 + 6 * open + 3 * (1-rise) * (1-open)) * this.zoomMultiplier;
          const lift = -.48 + rise * (4.08 - 2.45 * open);
          const arm = Math.cos(this.orbitPitchOffset) * range;
          desiredLook.lerpVectors(entity.position, q, .42);
          desiredLook.y = entity.position.y + .47 + 2.37 * open;
          desiredPos.set(desiredLook.x - Math.sin(totalYaw) * arm,
            entity.position.y + lift * this.zoomMultiplier + Math.sin(this.orbitPitchOffset) * range,
            desiredLook.z - Math.cos(totalYaw) * arm);
          break;
        }
        if (roadView(entity)) {
          this.roadChase(entity, totalYaw, back);
          break;
        }
        // (back a little further on a car's nitrous, as it pulls away from the view)
        const dist = entity.chaseDistance * this.zoomMultiplier * (1 + Math.min(0.25, this.smoothedSpeed * 0.01) + (entity.nos?.on || 0) * 0.1);
        const armPitch = Math.max(-.32, this.orbitPitchOffset);
        const height = entity.chaseHeight * this.zoomMultiplier + Math.sin(armPitch) * dist * 0.85;
        const horizDist = Math.cos(armPitch) * dist + speedLag;

        desiredPos.set(
          entity.position.x - Math.sin(totalYaw) * horizDist,
          Math.max(floorUnder(entity.position.x - Math.sin(totalYaw) * horizDist, entity.position.z - Math.cos(totalYaw) * horizDist, entity.position.y) + 0.65, entity.position.y + height),
          entity.position.z - Math.cos(totalYaw) * horizDist
        );

        // Frame a nearby pet over one shoulder, before the normal wall
        // checks. Directly behind the walker their head hides the dog.
        const sight = this.binoculars?.framing;
        if (sight?.shoulder && sight.player === entity) {
          const side = horizDist * .62 * sight.shoulder * sight.weight;
          desiredPos.x += Math.cos(totalYaw) * side;
          desiredPos.z -= Math.sin(totalYaw) * side;
        }

        const lookUpBias = entity.type === 'helicopter' ? 0.2 : (entity.type === 'car' ? 0.52 : 1.55);
        // Orbit the look-ahead at close range, including a turn
        // around the aircraft to see the dog in the side window.
        const viewYaw = entity.type === 'person' || entity.type === 'cyclist' || entity.bike ||
          entity.special === 'buggy' || entity.dogRider ? totalYaw : ahead;
        desiredLook.set(
          entity.position.x + Math.sin(viewYaw) * 5.2,
          entity.position.y + entity.cameraTargetOffset.y + lookUpBias + (this.lookUp || 0),
          entity.position.z + Math.cos(viewYaw) * 5.2
        );
        if (entity.fall?.pose) {
          // Keep the hip and the fallen bike together while lifting.
          const lifting = 1 - THREE.MathUtils.smoothstep(entity.fall.lift, .24, .94);
          desiredLook.lerp(entity.fall.pose.hip, lifting);
          desiredPos.y += .41 * lifting;
        }
        break;
      }

      case 'pov': {
        if (entity.type === 'dog') {
          entity.view(desiredPos, desiredLook, totalYaw, this.orbitPitchOffset, 1, true);
          break;
        }
        if (transfer && !back) {
          const { car, person } = this.controllerManager.entities;
          transferView(transfer, car, person, desiredPos, desiredLook, this.orbitYawOffset, this.orbitPitchOffset);
          break;
        }
        if (layout) {
          entity.chassisPivot.updateWorldMatrix(true, false);
          driverView(layout, entity.chassisPivot.matrixWorld, desiredPos, desiredLook,
            this.orbitYawOffset, this.orbitPitchOffset, back);
          if (!back) this.steadyDriver(entity, dt, desiredPos, desiredLook);
          break;
        }
        if (entity.train && this.controllerManager.railways.cabView(
          entity.train, desiredPos, desiredLook, this.orbitYawOffset, this.orbitPitchOffset, back
        )) break;
        if (entity.special === 'bus' || entity.onBus) {
          const pivot = entity.chassisPivot;
          if (pivot) pivot.updateWorldMatrix(true, false);
          const frame = pivot?.matrixWorld || entity.busFrame;
          if (frame) {
            if (entity.onBus) this.busFrame = frame;
            coachView(frame, !!entity.onBus, desiredPos, desiredLook, this.orbitYawOffset, this.orbitPitchOffset, back, entity.busPassenger);
            break;
          }
        }
        if (riderEye) {
          // Pivot around the rider even for a shoulder check. Pull in
          // the eye when banking near a wall. Keep the horizon steady
          // as the rider tucks or lifts the front wheel.
          const h = riderEye, p = entity.position;
          const s = Math.sin(totalYaw), c = Math.cos(totalYaw);
          const ahead = THREE.MathUtils.smoothstep(Math.cos(totalYaw-yaw), -.72, .8);
          const offset = -.122 + (entity.bike ? .329 : .319)*ahead;
          const dx = h.x-p.x-offset*s, dz = h.z-p.z-offset*c;
          const span = Math.hypot(1, .9, .9*this.camera.aspect) * this.camera.near;
          const k = Math.min(1, Math.max(.12, .62-span) / Math.max(.001, Math.hypot(dx, dz)));
          desiredPos.set(p.x + dx*k, h.y - (entity.bike ? .032 : .018), p.z + dz*k);
          const tilt = entity.bmx ? .34 : motorbike ? .258 - (entity.wheelie || 0) * .14
            : entity.quiet && !entity.cranks ? .36 : .304;
          const pitch = .055 + (tilt-.055)*ahead + Math.sin(this.orbitPitchOffset) * (entity.bike ? .78 : .84);
          desiredLook.set(desiredPos.x + 6*s, desiredPos.y - 6*pitch, desiredPos.z + 6*c);
          break;
        }
        let fwdOffset = 0.35;
        let eyeY = 1.68;
        if (entity.sled) {
          const p = entity.position;
          const s = Math.sin(totalYaw), c = Math.cos(totalYaw);
          const drop = groundHeight(p.x, p.z) - groundHeight(p.x + 6 * s, p.z + 6 * c);
          // Follow the rider's tuck and side lean. Look along the next
          // few metres of slope to keep little bumps out of the horizon.
          const head = entity.rig.headPosition;
          desiredPos.set(head.x + s * .074, head.y + .102, head.z + c * .074);
          desiredLook.set(desiredPos.x + 6 * s, desiredPos.y - .97 - drop - Math.sin(this.orbitPitchOffset) * 4, desiredPos.z + 6 * c);
          break;
        }
        if (walking) {
          // Offset toward the view, even when looking back, so the camera
          // never aims through the player's own head.
          fwdOffset = .24 - .071 * THREE.MathUtils.smoothstep(this._coneSpace, 0, 1) + this._counterLean * .7;
          eyeY = (1.635 - this._counterLean * .16) * (entity.rig?.s ?? 1);
        } else if (entity.type === 'person' && entity.sitting) {
          const t = entity.sitting.motion?.seated ?? 1;
          fwdOffset -= .214 * t;
          eyeY += (entity.sitting.hipY + .765 * (entity.rig?.s ?? 1) - eyeY) * t;
        } else if (entity.type === 'car') {
          fwdOffset = .55 - .2 * pickup;
          eyeY = 1.52 + (pickup ? (.16 + this._pickup.startY) * pickup : 0);
        } else if (entity.type === 'cyclist') {
          fwdOffset = 0.35;
          eyeY = 1.55;
        } else if (entity.type === 'helicopter') {
          fwdOffset = 1.65;
          eyeY = 1.65;
        } else if (entity.type === 'kayak') {
          boatEye(entity, desiredPos);
          // Keep the instruments and the water beyond the bow in view
          // without pitching the horizon with each wave.
          const pitch = (entity.boat === 'motorboat' ? .208 : .125) + (this.orbitPitchOffset - .09) * .63;
          desiredLook.set(
            desiredPos.x + Math.sin(totalYaw) * 40,
            desiredPos.y - Math.tan(pitch) * 40,
            desiredPos.z + Math.cos(totalYaw) * 40
          );
          break;
        }

        const eyeYaw = walking ? totalYaw : yaw;
        desiredPos.set(
          entity.position.x + Math.sin(eyeYaw) * fwdOffset,
          entity.position.y + eyeY,
          entity.position.z + Math.cos(eyeYaw) * fwdOffset
        );
        desiredLook.set(
          entity.position.x + Math.sin(totalYaw) * 40.0,
          entity.position.y + eyeY + Math.sin(-this.orbitPitchOffset) * 18.0 + 1.5 - service * 8.9,
          entity.position.z + Math.cos(totalYaw) * 40.0
        );
        if (walking && entity.waterStance) {
          // Let the horizon settle to eye level during the stroke. Move
          // the eye and target together to preserve the player's aim.
          const eye = entity.rig.headTransform(this._swimEye, this._swimQ);
          eye.y += .125 * entity.rig.s;
          eye.x += Math.sin(eyeYaw) * .17;
          eye.z += Math.cos(eyeYaw) * .17;
          eye.sub(desiredPos).multiplyScalar(entity.waterStance);
          desiredPos.add(eye);
          desiredLook.add(eye);
        }
        break;
      }

      case 'diag': {
        // The Diag: across the crossing paths toward the Hatcher Graduate Library
        const sway = Math.sin(elapsed * 0.22) * 3.5;
        desiredPos.set(930.0 + sway, 9.0, 220.0);
        desiredLook.set(820.0, 6.0, 360.0);
        break;
      }

      case 'mainStreet': {
        // Main Street at William, looking north up downtown's shopfronts
        const sway = Math.sin(elapsed * 0.25) * 1.8;
        desiredPos.set(-27.0 + sway, 5.5, 250.0);
        desiredLook.set(-12.0, 8.0, -150.0);
        break;
      }

      case 'stateLiberty': {
        // State & Liberty, looking at the Michigan Theater's marquee
        const sway = Math.sin(elapsed * 0.3) * 3.0;
        desiredPos.set(600.0 + sway, 5.0, 40.0);
        desiredLook.set(500.0, 10.0, -15.0);
        break;
      }

      case 'burtonTower': {
        // Ingalls Mall, looking up at Burton Memorial Tower beside Hill Auditorium
        const sway = Math.cos(elapsed * 0.22) * 2.5;
        desiredPos.set(830.0 + sway, 4.0, 180.0);
        desiredLook.set(797.0, 30.0, 23.0);
        break;
      }

      case 'burtonTop': {
        // From the top of Burton Tower, panning across campus and downtown
        const pan = Math.sin(elapsed * 0.18) * 500.0;
        desiredPos.set(797.0, 61.0, 23.0);
        desiredLook.set(200.0 + pan, 5.0, 100.0);
        break;
      }

      case 'bigHouse': {
        // High over the Big House's north rim, looking down into the bowl and along the field
        const sway = Math.sin(elapsed * 0.25) * 20.0;
        const g = stadiumGround();
        desiredPos.set(-29.0 + sway, g + 75.0, 1330.0);
        desiredLook.set(-29.0, g - 15.0, 1560.0);
        break;
      }

      case 'arbRiver': {
        // High over the Nichols Arboretum and the Huron River, looking back at the city
        const drift = Math.sin(elapsed * 0.15) * 60.0;
        desiredPos.set(2350.0, 70.0, -500.0 + drift);
        desiredLook.set(400.0, 0.0, 0.0);
        break;
      }

      case 'drone': {
        const angle = elapsed * 0.07 + 0.65;
        const radius = 720.0 + Math.sin(elapsed * 0.23) * 140.0;
        const alt = 300.0 + Math.cos(elapsed * 0.19) * 60.0;
        desiredPos.set(
          Math.cos(angle) * radius + 350.0,
          alt,
          Math.sin(angle) * radius + 300.0
        );
        desiredLook.set(350.0, 250.0, 300.0);
        break;
      }
    }

    if (service && this.activePresetId === 'chase') {
      const p = entity.position, s = Math.sin(totalYaw), c = Math.cos(totalYaw);
      const zoom = this.zoomMultiplier, pitch = this.orbitPitchOffset;
      const shoulder = order.hand ? -1 : 1, view = order.counterView;
      const across = (view?.across ?? shoulder*1.35) * Math.min(zoom, 1.1);
      const eye = (view?.back ?? 1.03) * zoom;
      const aim = view?.aim ?? shoulder*.17;
      const close = THREE.MathUtils.lerp;
      desiredPos.set(close(desiredPos.x,p.x-s*eye+c*across,service),
        close(desiredPos.y,p.y+(view?.height ?? 1.81)+pitch*.61,service),close(desiredPos.z,p.z-c*eye-s*across,service));
      desiredLook.set(close(desiredLook.x,p.x+s*.87+c*aim,service),
        close(desiredLook.y,p.y+1.38-pitch*.29,service),close(desiredLook.z,p.z+c*.87-s*aim,service));
    }

    // Once the arm is near the ground, keep tilting the lens upward.
    // Leave the orbit distance and ground clearance alone.
    if (sky && this.orbitPitchOffset < 0 && !back) {
      const pitch = -this.orbitPitchOffset;
      const reach = Math.hypot(desiredLook.x - desiredPos.x, desiredLook.z - desiredPos.z);
      const high = desiredPos.y + Math.tan(pitch) * reach;
      desiredLook.y += Math.max(0, high - desiredLook.y) * THREE.MathUtils.smoothstep(pitch, 0, .32);
    }

    if (order?.taste || this.coneView) this.frameBite(entity, order, dt);

    // Lamp: the street-level views stand on the ground where they are (terrain.js)
    if (STREET_VIEWS.has(this.activePresetId)) {
      const ground = groundHeight(desiredPos.x, desiredPos.z);
      desiredPos.y += ground;
      desiredLook.y += ground;
    }

    if (pickup && FOLLOW_CAMERAS.includes(this.activePresetId)) {
      const m = this._pickup;
      const x = (m.startX * m.cs + m.startZ * m.sn) * pickup;
      const z = (m.startZ * m.cs - m.startX * m.sn) * pickup;
      desiredPos.x += x; desiredLook.x += x;
      desiredPos.z += z; desiredLook.z += z;
    }

    // A snap into chase still has to clear the walls on its very first frame.
    const snap = !this.initialized || (dogCrash && !this.followEntity) || (entity.fall?.lift > 0 && this.followEntity !== entity);
    this.initialized = true;
    if ((snap && this.activePresetId !== 'chase') || this.activePresetId === 'pov') {
      this.currentPos.copy(desiredPos);
      this.currentLookAt.copy(desiredLook);
      this.followEntity = null; // the follow cameras re-anchor from here
    } else if (this.activePresetId === 'chase') {
      // Smoothed in the followed entity's frame rather than in world space. A world-space follower trails a moving
      // target by a distance that depends on the frame time (about speed x dt), so with uneven frame times the camera
      // surged back and forth behind an accelerating or fast car. Relative to the entity a steady drive keeps the
      // camera steady, while turns, orbit drags, zoom & the speed pull-back are still eased. The entity's height is
      // eased in world space (curbs, park lawns, jumps, the helicopter climbing).
      if (snap || this._snap || this.followEntity !== entity) {
        this.carLift = this.streetPull = this.shopLift = 0;
        this.curbSubject = null;
        this.dogLens = null;
        this.playLift = undefined;
      }
      if (snap) this.wallPull = 1;
      if (snap || this.followEntity !== entity) {
        // preset or mode switch: start from where the camera is and glide over to the new framing
        this.followEntity = entity;
        this.followBaseY = entity.position.y;
        this.followOffset.subVectors(this.currentPos, entity.position);
        // Drop the bike's long look-ahead immediately, even while the
        // camera itself is still easing in behind the dog.
        this.followLookOffset.subVectors(dogCrash ? desiredLook : this.currentLookAt, entity.position);
      }
      // (looking back or ahead again: there at once)
      const k = snap || this._snap ? 1 : 1 - Math.exp(-dt * 8.5);
      if (k === 1 || entity.type !== 'kayak') this.bridgeDip = 0;
      this._snap = false;
      this.followBaseY += (entity.position.y - this.followBaseY) * k;
      // Match the height of a skydiver or a thrown dog every frame.
      // Vertical lag can leave a fast fall below the shot.
      if (entity.chute || dogCrash) this.followBaseY = entity.position.y;
      this.followOffset.lerp(desiredPos.sub(entity.position), k);
      this.followLookOffset.lerp(desiredLook.sub(entity.position), k);
      this.currentPos.set(entity.position.x, this.followBaseY, entity.position.z).add(this.followOffset);
      this.currentLookAt.set(entity.position.x, this.followBaseY, entity.position.z).add(this.followLookOffset);
      this.currentPos.y = Math.max(floorUnder(this.currentPos.x, this.currentPos.z, entity.position.y) + 0.55, this.currentPos.y);
      // under a street or railway bridge with the player (the kayak, a swimmer, a car on the river's bed): kept under its
      // deck rather than lifted up through it
      {
        const deck = groundHeight(this.currentPos.x, this.currentPos.z), under = riverbedHeight(this.currentPos.x, this.currentPos.z);
        // (a deck: the ground there is well over the bed under it, which only a bridge's is; not a hill behind them)
        if (deck > entity.position.y + UNDER_DECK && deck > under + 1) {
          const bed = under + 0.4;
          this.currentPos.y = Math.max(bed, Math.min(this.currentPos.y, deck - DECK_DEPTH));
          this.currentLookAt.y = Math.min(this.currentLookAt.y, deck - DECK_DEPTH);
        }
      }
      // inside a shop walked into (more-landmarks.js buildWalkIns): eased in close over their shoulder, as the room's
      // too small for the street's framing, rather than snapping in and out against its walls and counters; the
      // shop's own rooms keep it in below (keepIndoors), so the buildings' test isn't wanted there
      const walkIns = entity.type === 'person' || entity.type === 'dog' ? this.controllerManager.walkIns : null;
      // The dog's paws change levels in a single frame. Keep the
      // clearance tests on the same eased height as the chase view,
      // or the cap on the lens drops a full riser on each step down.
      const dogEye = entity.type === 'dog' ?
        (this._stairEye ??= new THREE.Vector3()).copy(entity.position).setY(this.followBaseY) : null;
      const walker = dogEye && entity.indoorSteps ? dogEye : entity.position;
      const room = walkIns?.roomAt(walker.x, walker.y, walker.z)?.room;
      const inShop = !!room;
      const ease = 1 - Math.exp(-dt * 3);
      this.indoorK = THREE.MathUtils.lerp(this.indoorK, inShop ? 1 : 0, ease);
      // Leave space above the exhibits in a tall hall. A doorway or a
      // change of floor should ease the view back to shoulder height.
      const high = room ? THREE.MathUtils.smoothstep(room.ceil - entity.position.y, 6, 9) : 0;
      this.hallK = walking && onFoot ? THREE.MathUtils.lerp(this.hallK, high, ease) : 0;
      this.hallPitch = THREE.MathUtils.lerp(this.hallPitch ?? this.orbitPitchOffset, this.orbitPitchOffset, k);
      if (this.indoorK > 0.001) {
        const ex = walker.x, ez = walker.z, head = walker.y + 1.5;
        const dx = this.currentPos.x - ex, dz = this.currentPos.z - ez, len = Math.hypot(dx, dz);
        const want = len + Math.min(0, 2.9 + .8 * this.hallK - len) * this.indoorK;
        const s = len > 1e-4 ? want / len : 1;
        const y = this.currentPos.y;
        this.currentPos.set(ex + dx * s, y + Math.min(0, head + .55 - y) * this.indoorK, ez + dz * s);
        this.currentLookAt.y += Math.min(0, head - this.currentLookAt.y) * this.indoorK;
      }
      // Compare against the player's chosen distance. Zooming in on a
      // suspended exhibit must still let them look all the way up.
      const beforeDoor = this.hallK > .001 ? Math.hypot(this.currentPos.x - walker.x, this.currentPos.z - walker.z) : 0;
      // The outdoor steps start moving the eye before the indoor stairs do.
      const crossing = walkIns?.followDoor?.(this.currentPos, dogEye || walker, dogEye && this.currentLookAt);
      if (this.hallK > .001) {
        // Let the camera clear the doorway and pull back before looking
        // up at a tall gallery. Tilting up too soon loses the player.
        const eye = this.currentPos, aim = this.currentLookAt;
        const arm = Math.hypot(eye.x - walker.x, eye.z - walker.z);
        const close = Math.max(service, THREE.MathUtils.smoothstep(this.coneView?.travel || 0, 0, .79));
        const hall = this.hallK * (1 - close) * (beforeDoor > .1 ? THREE.MathUtils.smoothstep(arm / beforeDoor, .4, .94) : 1);
        // Pitch from the eye, so zooming never reverses a vertical drag.
        eye.y += Math.max(0, walker.y + 1.56 - eye.y) * hall;
        const reach = Math.hypot(aim.x - eye.x, aim.z - eye.z);
        aim.y += (eye.y + Math.tan(.05 - this.hallPitch) * reach - aim.y) * hall;
      }
      if (inShop || crossing) {
        this.wallPull = 1;
        this.shopLift = 1;
        this.carLift = this.streetPull = 0;
      } else this.pullClear(entity, dt);
      if (entity.type === 'dog') {
        // dogSight already checked the street and handler. Check moving
        // traffic and tall rollback roofs at the actual end of that arm.
        this.streetClearance(entity, dt, this.dogLens?.nearby);
        this.playgroundClearance(entity.position, dt);
      }
      if (entity.type === 'kayak' && !entity.ashore && !entity.beached) this.clearFootbridge(entity.position, dt);
      // inside a parking structure: kept between the deck the player is on and the one over them, wherever the
      // camera is, so it never looks down through a deck from the floor above or up from the one below
      const parking = this.controllerManager.parking;
      if (parking && entity.type !== 'helicopter' && (parking.inside(entity.position.x, entity.position.z) || parking.inside(this.currentPos.x, this.currentPos.z))) {
        const ey = entity.position.y;
        const roof = Math.min(parking.ceiling(entity.position.x, entity.position.z, ey), parking.ceiling(this.currentPos.x, this.currentPos.z, ey));
        if (roof < Infinity) {
          const floor = Math.max(ey, parking.top(this.currentPos.x, this.currentPos.z, ey + 0.4));
          this.currentPos.y = Math.max(floor + 0.6, Math.min(this.currentPos.y, roof - 0.35));
          this.currentLookAt.y = Math.min(this.currentLookAt.y, roof - 0.4);
        }
      }
      // inside a shop walked into (more-landmarks.js buildWalkIns): kept in its rooms and under its ceiling
      if (!crossing) walkIns?.keepIndoors(this.currentPos, this.currentLookAt, walker, dt);
      // Follow a sinking vehicle through the waterline instead of
      // snapping down by a whole camera height when the roof goes under.
      const depth = entity.type === 'kayak' || entity.type === 'helicopter' ? 0 : submergedDepth(entity.position);
      // A swimmer's origin stays at waist depth and a wader's is at
      // the feet. Keep the lens above the surface while the head is up.
      const dive = THREE.MathUtils.smoothstep(entity.type === 'person' ? depth - .92 : depth, .85, 1.47);
      this.dive = k === 1 ? dive : THREE.MathUtils.lerp(this.dive || 0, dive, k);
      if (this.dive > .001) {
        const { x, z } = this.currentPos;
        const level = waterLevel(x, z);
        if (level != null && riverDepth(x, z) > .08) {
          const bed = floorUnder(x, z, entity.position.y) + .4;
          const low = Math.max(bed, Math.min(this.currentPos.y, level - .46));
          this.currentPos.y = THREE.MathUtils.lerp(this.currentPos.y, low, this.dive);
          this.currentLookAt.y = THREE.MathUtils.lerp(this.currentLookAt.y, Math.min(this.currentLookAt.y, level - .55), this.dive);
        }
      }
    } else {
      this.followEntity = null;
      const k = 1 - Math.exp(-dt * 8.5);
      this.currentPos.lerp(desiredPos, k);
      this.currentLookAt.lerp(desiredLook, k);
    }

    if (entity.train && this.activePresetId === 'chase') {
      entity.train.roofFollow(this.currentPos, this.currentLookAt, this.orbitYawOffset, back);
    }
    this.binoculars?.frameReturn(entity, dt);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
    this.feel(entity, dt, elapsed);
    if (this.seatReturn) this.leaveSeatView(dt);
    // A sniff can point the lens deep into a crown. Only clear the
    // path to the player, leaving the squirrel's tree intact.
    if (this.activePresetId === 'chase') {
      // Aim through foreground leaves at the player. Use the visible
      // hip while walking a bike out, before rider and bike coincide.
      const at = entity.fall?.pose?.hip || this.controllerManager.cycleMove?.pose.hip;
      const focus = this._sight ??= new THREE.Vector3();
      if (at) focus.copy(at);
      else {
        focus.copy(entity.position);
        focus.y += entity.type === 'dog' ? .58*entity.rig.breed.scale : entity.type === 'kayak' ? .55 : 1;
      }
      this.camera.userData.sightLine = focus;
    }
  }

  // Unlike street bridges the wooden spans aren't in groundHeight. Ease
  // down before the boat reaches one and stay low until the eye clears
  // the last beam. Probe the actual sightline so orbit and X work too.
  clearFootbridge(p, dt, topAt = footbridgeTop) {
    const eye = this.currentPos, dx = eye.x - p.x, dz = eye.z - p.z, len = Math.hypot(dx, dz);
    const ux = dx / (len || 1), uz = dz / (len || 1);
    let dip = 0, required = 0;
    for (let d = -6; d <= len + 6; d++) {
      const deck = topAt(p.x + ux * d, p.z + uz * d);
      if (!Number.isFinite(deck) || deck <= p.y + 1) continue;
      // The beams reach .69 m below the boards. Leave the lens room too.
      const lower = eye.y - Math.max(p.y + .65, deck - 1.12);
      const gap = Math.max(-d, d - len, 0);
      dip = Math.max(dip, lower * (1 - THREE.MathUtils.smoothstep(gap, .75, 6)));
      if (gap < .75) required = Math.max(required, lower);
    }
    const prev = this.bridgeDip ?? 0;
    this.bridgeDip = Math.max(required, dip + (prev - dip) * Math.exp(-dt * 10));
    const drop = Math.min(this.bridgeDip, Math.max(0, eye.y - p.y - .65));
    eye.y -= drop;
    this.currentLookAt.y -= Math.min(drop, Math.max(0, this.currentLookAt.y - p.y - .7));
  }

  // Speed and hits felt in the follow views (SPEED_FOV): in the car or on the bike the chase view widens
  // from about 18 mph to 67 mph (eased with smoothedSpeed, over the preset's own view: projectFov); a hit in the car
  // (controllers.js feelHit sets `jolt`) shakes the view a few centimetres and a fraction of a degree, gone in about
  // 0.3 s; past about 56 mph the car's view hums faintly; and it leans a degree or two into a bend
  feel(entity, dt, elapsed) {
    const cm = this.controllerManager;
    const follow = this.activePresetId === 'chase';
    const riding = entity.type === 'car' || entity.type === 'cyclist';
    // (and a few degrees more with the nitrous open, as it eases open and shut: none for reduced motion)
    const nos = follow && riding && !reducedMotion?.matches ? entity.nos?.on || 0 : 0;
    const visor = cm.viewInside && (entity.type === 'cyclist' || (entity.bike && entity.riderMesh?.visible));
    // Wait for the dog to turn before narrowing the lens on the scent.
    const focus = entity.type === 'dog' && !reducedMotion?.matches ? entity.nose?.zoom || 0 : 0;
    // An impact has its own clock. During hit-stop the city clock stands still
    // while the camera continues to move. Keep the lens on the normal speed
    // curve, briefly squeezing at contact and widening as the cars separate.
    const canFeel = !reducedMotion?.matches && (follow || this.activePresetId === 'pov') && riding;
    if (!canFeel) this._impact = 0;
    else if (cm.jolt > 1) {
      this._impact = Math.min(1, (cm.jolt - 1) / 3);
      this._impactAge = this._releaseAge = 0;
    } else if (this._impact) {
      this._impactAge += dt;
      if (!cm.hitStop) this._releaseAge += dt;
      if (this._impactAge >= 0.55) this._impact = 0;
    }
    const age = this._impactAge || 0, release = this._releaseAge || 0;
    const weight = Math.sqrt(this._impact || 0);
    const punch = weight * (cm.hitStop ? -1.8
      : 5.8 * THREE.MathUtils.smoothstep(release, 0, 0.07) * (1 - THREE.MathUtils.smoothstep(release, 0.07, 0.47)));
    const extra = punch + (focus ? -(follow ? 29 : 38)*focus*focus
      : visor ? 11 + (reducedMotion?.matches ? 0 : clamp01((this.smoothedSpeed - 12) / 30) * 4 + (entity.nos?.on || 0) * 3)
      : follow && riding ? SPEED_FOV * clamp01((this.smoothedSpeed - 8) / 22) + NOS_FOV * nos : 0);
    if (Math.abs(extra - (this.fovExtra || 0)) > 0.05 || (extra === 0 && this.fovExtra)) {
      this.fovExtra = extra;
      this.projectFov();
    }
    this._shake = Math.max((this._shake || 0) * Math.exp(-dt * 10), Math.min(1, cm.jolt || 0));
    cm.jolt = 0;
    // the turn it's making, eased (rad/s)
    const change = angleDiff(entity.heading, this._lastHeading ?? entity.heading);
    if (this._turnSubject !== entity || Math.abs(change) > .5) this._turn = 0;
    else if (dt > 0) this._turn += (change / dt - this._turn) * (1 - Math.exp(-dt * 4));
    this._turnSubject = entity;
    this._lastHeading = entity.heading;
    if (!canFeel) { this._shake = 0; return; }
    // Let the chase camera dip and recover with a fraction of the
    // suspension movement. The cockpit already rides the full motion.
    if (follow && entity.treeJolt > 0 && entity.chassisPivot) {
      const body = entity.chassisPivot.rotation;
      this.camera.rotateX(-body.x * entity.treeJolt * .17);
      this.camera.rotateZ(-body.z * entity.treeJolt * .12);
    }
    const shake = this._shake, v = Math.abs(entity.speed || 0);
    const hum = entity.type === 'car' ? 0.004 * clamp01((v - 25) / 20) : 0;
    const a = shake * 0.05 + hum;
    if (a > 1e-4) {
      this.camera.position.x += (Math.sin(elapsed * 71) + Math.sin(elapsed * 113) * 0.5) * a;
      this.camera.position.y += (Math.sin(elapsed * 83 + 1.3) + Math.sin(elapsed * 127) * 0.5) * a;
      this.camera.position.z += (Math.sin(elapsed * 67 + 2.1) + Math.sin(elapsed * 109) * 0.5) * a;
    }
    const kick = weight * (1 - age / 0.55) ** 2;
    if (kick > 0) {
      // One coherent displacement on top of the small road vibration.
      this.camera.position.x += Math.sin(85 * age + 0.4) * 0.09 * kick;
      this.camera.position.y += Math.cos(72 * age) * 0.12 * kick;
      this.camera.position.z += Math.sin(97 * age) * 0.085 * kick;
    }
    // (into the bend: rolling the way it turns; looking back, the other way)
    const lean = Math.max(-0.03, Math.min(0.03, this._turn * Math.min(v, 30) * 0.0011)) * (this._back ? -1 : 1);
    const roll = lean + shake * 0.008 * Math.sin(elapsed * 59) + kick * 0.041 * Math.cos(age * 32);
    if (Math.abs(roll) > 1e-4) this.camera.rotateZ(roll);
  }
}

// Lamp: a change to how the cameras follow and frame the player, or to CAMERA_PRESETS, goes into the running city; one
// to the drag and wheel handling the constructor set up opens the page again.
live.accept((next, { changed }) => {
  // The camera is kept while the game's code runs again, which makes it anew once this file has changed.
  if (changed.includes('CameraSystem.makeCamera')) return false;
  if (changed.some((name) => /\.bindPointerControls$/.test(name))) return false;
  // The field of view is copied from the preset as it's chosen: the one in use takes the new preset now.
  for (const system of systems) system.setCameraPreset(system.activePresetId);
});

export { CAMERA_PRESETS, FOLLOW_CAMERAS, nextFollowCamera, CameraSystem };
