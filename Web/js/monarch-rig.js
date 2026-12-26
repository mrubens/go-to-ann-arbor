import * as THREE from 'three/webgpu';

// About a hand's breadth open. Geometry in mm. Each forewing and
// hindwing has a scalloped black edge, orange cells between the veins,
// and pale spots in the margin. The markings are part of the wing so
// that the underside is legible through the binoculars too.
// https://www.fs.usda.gov/wildflowers/pollinators/Monarch_Butterfly/news/documents/Monarch-Monarca-Monarque.pdf
const black = 0x221c1a,
  ivory = 0xffefc3;

function shape() {
  const xyz = [],
    rgb = [],
    ink = new THREE.Color();
  const triangle = (a, b, c, color) => {
    xyz.push(...a, ...b, ...c);
    ink.setHex(color);
    for (let i = 0; i < 3; i++) rgb.push(ink.r, ink.g, ink.b);
  };
  const quad = (a, b, c, d, color) => {
    triangle(a, b, c, color);
    triangle(c, d, a, color);
  };
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    g.scale(0.001, 0.001, 0.001);
    g.computeVertexNormals();
    return g;
  }
  return { triangle, quad, finish };
}
function wings(side) {
  const { triangle, quad, finish } = shape();
  const fan = (z0, edge, fore) => {
    for (let i = 1; i < edge.length; i++) {
      const [x, z] = edge[i - 1],
        [u, v] = edge[i];
      const at = (r, t) => [
        side * (1.1 + r * (x + (u - x) * t - 1.1)),
        (fore ? 0.85 : -0.32) + r * (fore ? 1.2 : -0.7),
        z0 + r * (z + (v - z) * t - z0)
      ];
      // Join adjacent panels exactly at the vein. The tightly spaced
      // cells near the outer tips shorten to leave room for two rows of spots.
      const end = fore && i >= 4 && i <= 7 ? 0.68 : 0.825;
      const start = i === 1 || i === edge.length - 1 ? 0.27 : 0.11;
      const band = (r0, r1, t0, t1, c) => quad(at(r0, t0), at(r1, t0), at(r1, t1), at(r0, t1), c);
      triangle(at(0, 0), at(start, 0), at(start, 1), black);
      band(start, end, 0, 0.09, black);
      band(start, end, 0.91, 1, black);
      band(start, end, 0.09, 0.91, fore && i <= 4 ? 0xffaa35 : i % 2 ? 0xeb6612 : 0xf57916);
      let r = end;
      for (const s of end < 0.8 ? [0.767, 0.923] : [0.916]) {
        const gap = s < 0.8 ? 0.039 : 0.022;
        band(r, s - gap, 0, 1, black);
        band(s - gap, s + gap, 0, 0.32, black);
        band(s - gap, s + gap, 0.32, 0.68, s < 0.8 ? 0xffce6a : ivory);
        band(s - gap, s + gap, 0.68, 1, black);
        r = s + gap;
      }
      band(r, 1, 0, 1, black);
    }
  };
  fan(
    -2,
    [
      [34, 1],
      [36, -6],
      [35, -14],
      [32, -21],
      [26, -26],
      [20, -28],
      [14, -28],
      [8, -26],
      [4, -22],
      [2, -15]
    ],
    false
  );
  fan(
    5,
    [
      [3, 10],
      [14, 19],
      [26, 27],
      [38, 33],
      [46, 34],
      [51, 31],
      [52, 25],
      [50, 18],
      [48, 12],
      [45, 6],
      [42, 1],
      [39, -5],
      [33, -9],
      [23, -9],
      [12, -6]
    ],
    true
  );
  return finish();
}
function body() {
  const { triangle, quad, finish } = shape();
  const ring = (i, z, r) => [r * Math.sin((i * Math.PI) / 3), r * Math.cos((i * Math.PI) / 3), z];
  for (let i = 0; i < 6; i++) {
    const a = ring(i, -3, 2.4),
      b = ring(i + 1, -3, 2.4),
      c = ring(i + 1, 8, 2.3),
      d = ring(i, 8, 2.3);
    triangle(a, b, [0, 0, -19], black);
    quad(a, d, c, b, black);
    triangle(d, [0, 0, 12], c, black);
  }
  for (const side of [-1, 1]) {
    triangle([0, 0, 8], [side, 0, 8], [8 * side, 4, 23], black);
    triangle([7 * side, 3.5, 21], [9 * side, 3.8, 21], [8 * side, 4, 24], black);
    for (const z of [-5, 3, 9]) triangle([0, 0, z - 3], [0, 0, z], [side * 6, -6, z + 2], black);
    triangle([side * 2.46, 0, 5], [side * 2.46, 0.8, 7], [side * 2.46, -1, 7], ivory);
  }
  return finish();
}

// Only active within a short walk. Three draws for the whole bank,
// with the left and right wings pivoting independently of the body.
export function monarchRig(group, limit) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.79, side: THREE.DoubleSide });
  const meshes = [body(), wings(-1), wings(1)].map((g, i) => {
    const part = new THREE.InstancedMesh(g, material, limit);
    part.name = ['Monarch body', 'Monarch left', 'Monarch right'][i];
    part.frustumCulled = false;
    part.receiveShadow = true;
    part.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    part.count = 0;
    part.visible = false;
    group.add(part);
    return part;
  });
  const temp = new THREE.Object3D();
  return {
    draw(active) {
      for (let i = 0; i < active.length; i++) {
        const b = active[i];
        temp.position.set(b.x, b.y, b.z);
        temp.scale.setScalar(b.scale);
        for (let j = 0; j < 3; j++) {
          temp.rotation.set(-b.pitch, b.yaw, b.bank + (j === 1 ? -b.fold : j === 2 ? b.fold : 0), 'YXZ');
          temp.updateMatrix();
          meshes[j].setMatrixAt(i, temp.matrix);
        }
      }
      for (const mesh of meshes) {
        mesh.count = active.length;
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      for (const m of meshes) {
        m.removeFromParent();
        m.geometry.dispose();
        m.dispose();
      }
      material.dispose();
    }
  };
}
