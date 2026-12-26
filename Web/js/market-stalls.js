// Batch the stalls and share one tray arrangement per crop and table
// length. Keep the sign sheet and materials across seasonal changes.
import * as THREE from 'three/webgpu';
import { parkModel, ink, grade } from './park-model.js';
import { metalwork, print } from './metalwork.js';
import { MARKET_TIE_HEIGHT } from './market-site.js';
import { stockShelf } from './market-produce.js';
import { marketSigns, dressStall } from './market-displays.js';

const cloth = { rough: 0.94, metal: 0 };

// A shared canvas bag with greens and a baguette. Hang each one from
// the hand after the walk pose is solved, allowing for height and stride.
export function marketBags(group) {
  const b = metalwork(),
    canvas = 0xe4cf9d,
    seam = 0x52695c;
  b.box(0.165, 0.29, 0.32, 0, -0.3, 0, canvas, cloth);
  b.box(0.167, 0.036, 0.323, 0, -0.394, 0, seam, cloth);
  for (const s of [-1, 1]) {
    for (const z of [-0.097, 0.097]) {
      b.rod([0, 0, 0], [s * 0.07, -0.16, z], 0.011, seam, cloth, 5);
      b.box(0.008, 0.285, 0.021, s * 0.083, -0.297, z, seam, cloth);
    }
  }
  b.rod([0, -0.17, 0.07], [0, 0.04, 0.199], 0.045, 0xc48640, cloth, 7, 0.033);
  for (const s of [-1, 1])
    b.rod([0, -0.16, -0.072], [s * 0.04, -0.04, -0.14], 0.04, s < 0 ? 0x4e7935 : 0x7e9942, cloth, 6, 0.056);
  const bags = new THREE.InstancedMesh(
    b.geometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    64
  );
  bags.name = 'Market totes';
  bags.frustumCulled = false;
  bags.receiveShadow = true;
  group.add(bags);
  return bags;
}

export function marketStalls(group) {
  const site = parkModel(group, [], 'Farmers Market', 1024);
  const header = site.art.tile(896, 160, (ctx, w, h) => {
    ctx.fillStyle = '#184f41';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#eac778';
    ctx.lineWidth = 4;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    print(ctx, 'A N N   A R B O R', w / 2, h * 0.25, w * 0.36, h * 0.16, '#f3cf82');
    print(ctx, 'FARMERS MARKET', w / 2, h * 0.63, w * 0.86, h * 0.36, '#fff5d4', 'bold 84px Georgia');
  });
  const art = marketSigns(site);
  let mesh;
  return (stalls, aisles, season) => {
    if (mesh) {
      group.remove(mesh);
      mesh.geometry.dispose();
      for (const shelf of mesh.children) {
        shelf.geometry.dispose();
        shelf.dispose();
      }
    }
    for (const aisle of aisles.slice(0, 2)) {
      const [x, z] = aisle.at(0, 0),
        f = site.frame(x, z, aisle.angle + Math.PI / 2);
      // Suspend the sign across the truss facing out into the street.
      for (const u of [-1.76, 1.76]) f.rod([u, 3.02, 0], [u, MARKET_TIE_HEIGHT, 0], 0.015, 0x2d4741);
      f.box(4.45, 0.78, 0.058, 0, 2.71, 0, 0x184f41);
      for (const s of [-1, 1]) {
        f.face(
          [-2.21 * s, 2.34, 0.031 * s],
          [2.21 * s, 2.34, 0.031 * s],
          [2.21 * s, 3.08, 0.031 * s],
          [-2.21 * s, 3.08, 0.031 * s],
          0xffffff,
          ink,
          header
        );
      }
    }
    const shelves = new Map();
    for (const stall of stalls) {
      const crop = dressStall(site, stall, season, art);
      const n = Math.floor(stall.width / 0.82),
        key = crop + '-' + n;
      if (!shelves.has(key)) shelves.set(key, { crop, n, spots: [] });
      shelves.get(key).spots.push(stall);
    }
    site.flush(season, 200);
    mesh = group.children.at(-1);
    mesh.material.userData.snow = 0;
    const pose = new THREE.Matrix4();
    for (const { crop, n, spots } of shelves.values()) {
      const goods = new THREE.InstancedMesh(stockShelf(crop, n, season, spots[0].id), mesh.material, spots.length);
      goods.name = 'Market ' + crop;
      goods.receiveShadow = goods.castShadow = true;
      for (const [i, stall] of spots.entries()) {
        const { x, z, angle, id } = stall;
        pose.makeRotationY(-angle + (id % 2 ? Math.PI : 0));
        pose.setPosition(x, grade(x, z), z);
        goods.setMatrixAt(i, pose);
      }
      mesh.add(goods);
    }
  };
}
