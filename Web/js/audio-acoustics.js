import { polygonContains, polygonSegmentFraction } from './building-collision.js';

// Cheap outdoor obstruction using the same static building bounds as movement. Nearby bounds are cached;
// only audible voices trace them, a few times per second. This deliberately avoids mesh raycasts or audio-rate DSP.
function thickness(c, ax, ay, az, bx, by, bz, allowEndInside = false) {
  let minX = c.minX, maxX = c.maxX, minZ = c.minZ, maxZ = c.maxZ;
  if (c.obb) {
    const o = c.obb;
    const x0 = ax - o.cx, z0 = az - o.cz, x1 = bx - o.cx, z1 = bz - o.cz;
    ax = x0 * o.cs - z0 * o.sn; az = x0 * o.sn + z0 * o.cs;
    bx = x1 * o.cs - z1 * o.sn; bz = x1 * o.sn + z1 * o.cs;
    minX = -o.hx; maxX = o.hx; minZ = -o.hz; maxZ = o.hz;
  }
  const minY = c.minY ?? 0, maxY = c.maxY;
  // A chase camera can briefly enter a conservative collision box. Do not silence the entire city in that case.
  if (ax > minX && ax < maxX && az > minZ && az < maxZ && ay > minY && ay < maxY
    && (!c.polygon || polygonContains(c.polygon, ax, az))) return 0;
  if (!allowEndInside && bx > minX && bx < maxX && bz > minZ && bz < maxZ && by > minY && by < maxY
    && (!c.polygon || polygonContains(c.polygon, bx, bz))) return 0;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  let enter = 0, exit = 1;
  if (Math.abs(dx) < 1e-7) {
    if (ax <= minX || ax >= maxX) return 0;
  } else {
    const a = (minX - ax) / dx, b = (maxX - ax) / dx;
    enter = Math.max(enter, Math.min(a, b)); exit = Math.min(exit, Math.max(a, b));
  }
  if (Math.abs(dz) < 1e-7) {
    if (az <= minZ || az >= maxZ) return 0;
  } else {
    const a = (minZ - az) / dz, b = (maxZ - az) / dz;
    enter = Math.max(enter, Math.min(a, b)); exit = Math.min(exit, Math.max(a, b));
  }
  if (Math.abs(dy) < 1e-7) {
    if (ay <= minY || ay >= maxY) return 0;
  } else {
    const a = (minY - ay) / dy, b = (maxY - ay) / dy;
    enter = Math.max(enter, Math.min(a, b)); exit = Math.min(exit, Math.max(a, b));
  }
  const fraction = c.polygon ? polygonSegmentFraction(c.polygon, ax, az, dx, dz, enter, exit) : Math.max(0, exit - enter);
  return fraction * Math.hypot(dx, dy, dz);
}

// The broad wall probes below cannot tell a roof from open sky. Use
// the same volume as the camera and the walking surfaces for that.
// [reflected level, early echo, outside traffic, low-pass cutoff]
const rooms = {
  arcade: { wet:.64, tap:.49, street:.25, cutoff:5100 },
  garage: { wet:.54, tap:.39, street:.39, cutoff:3700 },
  bridge: { wet:.68, tap:.52, street:.89, cutoff:4700 },
  // In a window seat the engine is behind the floor. Keep its low
  // rumble, with less tyre hiss and very little room echo.
  bus:    { wet:.09, tap:.035, street:.30, cutoff:2100, trafficHz:1050 },
  // The main hall has the lobby between it and the road. Keep a
  // stronger return from the stage and vault than at the front doors.
  auditorium: { wet:.56, tap:.16, street:.047, cutoff:4250, trafficHz:680 },
  shop:   { wet:.21, tap:0,   street:.14, cutoff:2100, trafficHz:1250 }
};

export function listeningSpace(cm, {x, y, z}, inside = cm.walkIns?.roomAt(x, y, z)) {
  if (cm.viewInside && cm.entities?.person?.onBus) return 'bus';
  if (inside) return 'shop';
  const f = cm.walkIns?.arcade;
  if (f && y > f.floor - .4 && y < f.ceil) {
    const dx = x - f.ax, dz = z - f.az;
    const along = dx * f.tx + dz * f.tz;
    if (along >= 0 && along <= f.L && Math.abs(dx * f.nx + dz * f.nz) <= f.halfWidth + .2) return 'arcade';
  }
  const ceiling = cm.parking?.ceiling?.(x, z, y - .7);
  if (ceiling > y && ceiling < y + 7) return 'garage';
  // Request the elevated track, including when standing below the deck.
  const rail = cm.railways?.trackTop?.(x, z, Infinity);
  if (rail > y + 1 && rail < y + 17) return 'bridge';
  return null;
}

class CityAcoustics {
  constructor(controllerManager) {
    this.controllers = controllerManager;
    this.buildings = [];
    this.nextRefresh = 0;
    this.enclosure = 0;
    this.x = Infinity;
    this.y = Infinity;
    this.z = Infinity;
  }

  update(listener, now) {
    const { x, y, z } = listener;
    const inside = this.controllers.walkIns?.roomAt(x, y, z) ?? null;
    this.space = listeningSpace(this.controllers, listener, inside);
    this.shop = this.space === 'shop' ? inside.shop : null;
    this.room = (this.shop && rooms[inside.room?.acoustics]) || rooms[this.space];
    if (now < this.nextRefresh && Math.hypot(listener.x - this.x, listener.y - this.y, listener.z - this.z) < 20) return;
    this.x = listener.x; this.y = listener.y; this.z = listener.z;
    this.nextRefresh = now + 0.5;
    this.buildings.length = 0;
    // Obstructions near the listener dominate street-level sound; distant geometry need not join this cache.
    for (const c of this.controllers.nearColliders(this.x, this.z, 200)) {
      if (c.maxY > 3 && c.maxX - c.minX > 2 && c.maxZ - c.minZ > 2) this.buildings.push(c);
    }

    // Eight rising probes estimate nearby reflective walls, including their height. Reuse the bounds cache
    // at 2 Hz: narrow streets are enclosed, while parks, waterfronts and positions above roofs are open.
    let covered = 0;
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const x = this.x + Math.cos(angle) * 80, z = this.z + Math.sin(angle) * 80;
      let depth = 0;
      for (const c of this.buildings) {
        depth = Math.max(depth, thickness(c, this.x, this.y, this.z, x, this.y + 40, z, true));
        if (depth > 40) break;
      }
      covered += 1 - Math.exp(-depth * 0.1);
    }
    this.enclosure = covered / 8;
  }

  // The broad rays deliberately ignore thin walls, roofs and boxes
  // containing the listener. Test the two ends against the actual
  // walk-in instead. Connecting rooms share the same building.
  outside(source, height) {
    return this.shop && !source.player && !source.roomMixed &&
      this.controllers.walkIns.roomAt(source.x, source.y + height, source.z)?.shop !== this.shop;
  }

  obstruction(source, listener, height = 0) {
    const dx = source.x - listener.x, dz = source.z - listener.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 3) return 0;
    const sideX = -dz / distance * 0.9, sideZ = dx / distance * 0.9;
    let blocked = 0;
    // A small aperture smooths corners: one centre path and two neighbouring paths approximate partial cover.
    for (let ray = -1; ray <= 1; ray++) {
      const ox = sideX * ray, oz = sideZ * ray;
      let depth = 0;
      for (const c of this.buildings) {
        depth = Math.max(depth, thickness(c, listener.x + ox, listener.y, listener.z + oz,
          source.x + ox, source.y + height, source.z + oz));
        if (depth > 10) break;
      }
      blocked += 1 - Math.exp(-depth * 0.45);
    }
    return blocked / 3;
  }
}

export { CityAcoustics };
