// A building uses the town's existing walk-in doors, seats, people
// and weather. Its inside is one batch, lit even under a solid roof.
// All heights including steps and furniture are absolute game metres.
import * as THREE from 'three/webgpu';
import { attribute, float, mix, normalWorld, smoothstep, texture, vec3 } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { lettering, metalwork, print } from './metalwork.js';
import { doorLeaves } from './room-walls.js';
import { rect } from './campus-sites.js';
import { uploadOnce } from './device-tier.js';

const glow = { kind: 2 },
  ink = { kind: 1 };

function roomMaterial(map) {
  const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.78 });
  const code = attribute('finish', 'vec4').z.mul(255).round();
  const colour = mix(attribute('color', 'vec3'), texture(map).rgb, float(code.equal(1).or(code.equal(3))));
  const night = smoothstep(0.38, 1.4, cityUniforms.uInteriorGlow);
  const soft = mix(vec3(0.385, 0.367, 0.34), vec3(0.62, 0.53, 0.446), night);
  mat.colorNode = colour.mul(0.34);
  const ambient = soft.mul(normalWorld.y.mul(0.24).add(0.92));
  // Daylight falls through the stained glass. After sunset the room
  // is lit by the reading lamps and the windows go dark.
  const through = mix(vec3(1.06, 1.09, 1.13), vec3(0.075, 0.092, 0.14), night);
  const light = mix(ambient, through, float(code.equal(3)));
  mat.emissiveNode = mix(light.mul(colour), colour.mul(3), float(code.equal(2)));
  mat.userData.snow = 0;
  return mat;
}

// A textured outer wall shares the room's atlas. Keep it on the skyline
// when furniture is culled. Light the glass and wall lanterns after dark.
function facadeMaterial(map) {
  const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.79 });
  const code = attribute('finish', 'vec4').z.mul(255).round();
  const colour = mix(attribute('color', 'vec3'), texture(map).rgb, float(code.equal(1).or(code.equal(2))));
  const night = smoothstep(0.4, 1.4, cityUniforms.uInteriorGlow);
  const glass = float(code.greaterThan(1));
  mat.colorNode = colour.mul(mix(1, 0.23, glass));
  mat.emissiveNode = colour
    .mul(glass)
    .mul(vec3(1, 0.624, 0.28))
    .mul(night.mul(0.97).add(0.031));
  return mat;
}

// The map has its origin at the upper left. Paint underneath furniture
// after its footprints are known. Several floors can share the same x,z.
function floorArt(art, [x, z, X, Z, y, colour, tile], walls) {
  const dx = X - x,
    dz = Z - z,
    scale = Math.min(12, 376 / Math.max(dx, dz));
  return art.tile(Math.ceil(dx * scale) + 8, Math.ceil(dz * scale) + 8, (ctx, w, h) => {
    if (typeof colour === 'function') colour(ctx, w, h);
    else {
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, w, h);
    }
    if (tile) {
      ctx.fillStyle = 'rgba(37,26,14,.15)';
      for (let i = tile; i < dx; i += tile) ctx.fillRect((w * i) / dx, 0, 0.7, h);
      for (let i = tile; i < dz; i += tile) ctx.fillRect(0, (h * i) / dz, w, 0.7);
    }
    for (const c of walls) {
      if (c.minY > y + 0.08 || c.maxY < y + 0.22 || c.minX > X + 1 || c.maxX < x - 1 || c.minZ > Z + 1 || c.maxZ < z - 1)
        continue;
      const a = ((c.minX - x) * w) / dx,
        b = ((c.minZ - z) * h) / dz;
      const u = ((c.maxX - c.minX) * w) / dx,
        v = ((c.maxZ - c.minZ) * h) / dz;
      for (const r of [1, 0.55, 0.25, 0.085]) {
        const d = r * scale * (c.maxY > y + 2 ? 0.68 : 0.35);
        ctx.fillStyle = r > 0.3 ? 'rgba(27,17,10,.09)' : 'rgba(27,17,10,.17)';
        ctx.fillRect(a - d, b - d, u + 2 * d, v + 2 * d);
      }
    }
  });
}

// These rooms already have a culled furniture mesh. A per-room callback
// here would keep the builder's vertex lists alive for the entire game.
function alreadyFurnished() {}

export function campusRooms(B, group, { seatAt, inShop }, key, name, atlasHeight) {
  const m = metalwork(),
    art = lettering(name, 2048, atlasHeight, true);
  const rooms = [],
    decks = [],
    flights = [],
    doors = [],
    people = [],
    tallFittings = [],
    walls = [],
    floors = [];
  const room = (x0, z0, x1, z1, floor, ceil) =>
    rooms.push({ ring: rect(x0, z0, x1, z1), floor, ceil, bounds: { x0, z0, x1, z1 } });
  const deck = (x, z, X, Z, top) => decks.push({ ring: rect(x, z, X, Z), top });
  const box = (x, z, X, Z, y, Y, hex, f) => m.box(X - x, Y - y, Z - z, (X + x) / 2, (Y + y) / 2, (Z + z) / 2, hex, f);
  function solid(x, z, X, Z, y, Y) {
    const c = { minX: x, maxX: X, minZ: z, maxZ: Z, minY: y, maxY: Y, keepsSurvey: true, solid: true };
    walls.push(c);
    return c;
  }
  function wall(x, z, X, Z, y, Y, hex) {
    box(x, z, X, Z, y, Y, hex);
    return solid(x, z, X, Z, y, Y);
  }
  function cameraBlock(x0, z0, x1, z1, minY, maxY) {
    tallFittings.push({ x0, z0, x1, z1, minY, maxY });
  }
  function fixture(x, z, X, Z, y, Y, hex) {
    if (hex != null) box(x, z, X, Z, y, Y, hex);
    if (Y - y >= 1.42) cameraBlock(x, z, X, Z, y, Y);
    solid(x, z, X, Z, y, Y).thin = true;
  }
  function floor(x, z, X, Z, y, colour, tile = 0) {
    deck(x, z, X, Z, y);
    floors.push([x, z, X, Z, y, colour, tile]);
    box(x, z, X, Z, y - 0.34, y - 0.012, 0xb2aa98);
  }
  function door(site, width, head, y, colour, handle) {
    doors.push(...doorLeaves(site, width, head, y, colour, handle));
  }
  function person(x, y, z, yaw, activity, seat) {
    const p = inShop(x, z, yaw, activity, seat ? { seat, h: seat.y - y, table: true } : {});
    p.y = y;
    people.push(p);
    return p;
  }
  function chair(x, y, z, fx, fz, activity, height = 0.47) {
    const s = seatAt(B, x, y + height, z, fx, fz, 'chair');
    s.baseY = y;
    s.tableView = { tx: x + fx * 0.2, tz: z + fz * 0.2, x: x + fz * 2.1 - fx * 0.57, z: z - fx * 2.1 - fz * 0.57 };
    if (activity) person(x, y, z, s.yaw, activity, s);
    return s;
  }
  function sign(x, y, z, nx, nz, w, h, tile) {
    const at = (u, v) => [x + nz * u, y + v, z - nx * u];
    m.face(at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2), 0xffffff, ink, tile);
  }
  function label(text, bg = '#102948', fg = '#fff9e3') {
    return art.tile(text.length === 1 ? 64 : 352, 64, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffcb05';
      g.fillRect(0, 0, 5, h);
      print(g, text, w / 2 + 2, h / 2, Math.min(w - 38, text.length * 18), 24, fg);
    });
  }
  // A flight can run along either axis, in either direction. One
  // rectangle per tread supplies the same step for player and dog.
  function stairs(x, z, X, Z, width, y, Y, count, colour, edge, rail) {
    const dx = (X - x) / count,
      dz = (Z - z) / count,
      dy = (Y - y) / count;
    const w = width / 2,
      tread = Math.hypot(dx, dz);
    // Predict the next footfall from the top edge, looking downhill.
    // This also lets the controller slow before the first riser.
    flights.push({
      ox: X,
      oz: Z,
      ux: -dx / tread,
      uz: -dz / tread,
      y0: Y,
      tread,
      riser: dy,
      flight: true,
      x0: Math.min(x, X) - (dx ? 0 : w),
      x1: Math.max(x, X) + (dx ? 0 : w),
      z0: Math.min(z, Z) - (dz ? 0 : w),
      z1: Math.max(z, Z) + (dz ? 0 : w)
    });
    for (let i = 0; i < count; i++) {
      const a = x + dx * i,
        b = z + dz * i,
        top = y + (i + 1) * dy;
      const lo = Math.min(a, a + dx) - (dx ? 0 : w),
        hi = Math.max(a, a + dx) + (dx ? 0 : w);
      const back = Math.min(b, b + dz) - (dz ? 0 : w),
        front = Math.max(b, b + dz) + (dz ? 0 : w);
      deck(lo, back, hi, front, top);
      box(lo, back, hi, front, y - 0.3, top - 0.039, colour);
      box(lo, back, hi, front, top - 0.039, top, edge);
    }
    for (const s of [-1, 1]) {
      const ox = dz ? s * (w - 0.075) : 0,
        oz = dx ? s * (w - 0.075) : 0;
      const at = (i, h) => [x + ox + dx * i, y + h + dy * i, z + oz + dz * i];
      solid(
        Math.min(x, X) + ox - 0.069,
        Math.min(z, Z) + oz - 0.069,
        Math.max(x, X) + ox + 0.069,
        Math.max(z, Z) + oz + 0.069,
        y - 0.36,
        Y + 1.09
      );
      for (const h of [0.36, 0.77, 1.085]) m.rod(at(0, h), at(count, h), h > 1 ? 0.047 : 0.021, rail);
      for (let i = 0; i <= count; i += 2) m.rod(at(i, 0), at(i, 1.08), 0.034, rail);
    }
  }
  function finish(spec, outside) {
    // Keep tall tiles together so narrow corridors don't start a new atlas row.
    floors.sort((a, b) => b[3] - b[1] - (a[3] - a[1]));
    for (const f of floors) {
      const [x, z, X, Z, y] = f;
      const tile = floorArt(art, f, walls);
      m.face([x, y, Z], [X, y, Z], [X, y, z], [x, y, z], 0xffffff, ink, tile);
    }
    // Walls and furniture sample one static sheet. Once the phone has it
    // on the GPU, the canvas isn't needed on subsequent visits.
    uploadOnce(art.map);
    const mesh = new THREE.Mesh(m.geometry(), roomMaterial(art.map));
    mesh.name = name;
    mesh.userData.terrain = 'set';
    mesh.userData.cullDistance = 127;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    if (outside) {
      const shell = new THREE.Mesh(outside.geometry(), facadeMaterial(art.map));
      shell.name = name + ' exterior';
      shell.userData.terrain = 'set';
      shell.castShadow = shell.receiveShadow = true;
      group.add(shell);
    }
    B.walkIns.push({ key, name, rooms, doors, people, decks, flights, tallFittings, furnish: alreadyFurnished, ...spec });
  }
  return {
    B,
    m,
    art,
    glow,
    box,
    deck,
    floor,
    room,
    door,
    doors,
    solid,
    wall,
    fixture,
    cameraBlock,
    chair,
    person,
    sign,
    label,
    stairs,
    finish,
    walls
  };
}
