// Draws a compiled .facade with three.js, from what facade/pack.js makes of it: one mesh for each picture, the colors in
// the corners, and, where the packed house has them, the small things that repeat as instances. A house is a handful of
// draws, and every house on the page shares the same few materials, whatever its colors. This is all a renderer has to
// do; facade/OUTPUT.md says why. toThree() gives one house as plain meshes that three.js's own tools can take (its
// GLTFExporter writes sound glTF from it); drawPacked() and drawMany() draw whatever pack() or packMany() made.
import * as THREE from 'three';
import { PAINT, SHAPES, matrices, pack } from './pack.js';

const textures = {}, materials = {};
function texture(name, l) {
  if (textures[name]) return textures[name]; const px = new Uint8Array(l.width * l.height * 4).fill(255); for (let i = 0; i < l.width * l.height; i++) for (let k = 0; k < 3; k++) px[i * 4 + k] = l.pixels[i * 3 + k];
  const t = new THREE.DataTexture(px, l.width, l.height); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; // (the corners already count in copies of the picture, and its first row is its lowest, as three.js keeps a data texture)
  return (textures[name] = t);
}
/** One material for each picture and finish, kept for every house drawn after. Its own color is the picture's gain: 1 for a house packed with `baked`, and otherwise a grey lighter than white, which three.js draws and glTF does not allow. */
function material(m, pictures) {
  const key = `${m.picture} ${m.metal} ${m.rough} ${m.gain}`;
  return (materials[key] ??= new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color().setScalar(m.gain), roughness: m.rough, metalness: m.metal, map: m.picture ? texture(m.picture, pictures[m.picture]) : null }));
}
function geometry(m) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3)); if (m.uvs) g.setAttribute('uv', new THREE.BufferAttribute(m.uvs, 2));
  g.setAttribute('color', new THREE.BufferAttribute(m.colors, 4, true)); g.setIndex(new THREE.BufferAttribute(m.indices, 1)); return g;
}
/**
 * The meshes and instances of pack(), mass() or one chunk of packMany() as three.js objects in a group. Packed without
 * `baked`, the materials are lighter than white, and with instances there are instanced meshes with a color for each
 * place: three.js draws both, but its GLTFExporter cannot write either as sound glTF. For a file use facade/glb.js.
 */
export function drawPacked(p) {
  const g = new THREE.Group();
  for (const m of p.meshes) { const mesh = new THREE.Mesh(geometry(m), material(m, p.pictures)); mesh.name = m.name; mesh.castShadow = m.name !== 'glass'; mesh.receiveShadow = true; g.add(mesh); }
  for (const it of p.instances) {
    const mesh = new THREE.InstancedMesh(geometry(SHAPES[it.shape]), material(it, p.pictures), it.count), tint = new Float32Array(it.count * 3); for (let i = 0; i < it.count * 3; i++) tint[i] = it.colors[(i / 3 | 0) * 4 + i % 3] / 255;
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(matrices(it), 16); mesh.instanceColor = new THREE.InstancedBufferAttribute(tint, 3); mesh.name = `${it.name} ${it.shape}`; mesh.castShadow = mesh.receiveShadow = true;
    if (mesh.computeBoundingSphere) mesh.computeBoundingSphere(); else mesh.frustumCulled = false; // an older three.js would hide them all whenever the unit shape at the middle is out of view
    g.add(mesh);
  }
  return g;
}
/**
 * One house as plain meshes: every triangle is in a mesh and no material is lighter than white, so whatever takes a
 * three.js scene takes this one (the pages export it with three.js's GLTFExporter).
 * @param {object} built  from compile()
 * @param {object} [o]    options for pack(). Unless said otherwise: brick and stone keep their own pictures (`masonry`
 *   'own'), nothing is instanced (`instances` false) and the pictures' gain is in the corner colors, where it stops at
 *   white (`baked` true). `{ instances: true, baked: false }` draws fewer triangles and gets a wall of nearly white
 *   siding exactly as light as the file says, for a page that only shows the house
 * @returns {THREE.Group}  with the house's size and `center` in `userData`
 */
export function toThree(built, o = {}) {
  const g = drawPacked(pack(built, { masonry: 'own', instances: false, ...PAINT, ...o })); g.userData = { ...built.size, center: built.center }; return g;
}
/** A city from packMany(): a group for each chunk, standing at the chunk's origin, with its key as its name. Hide and show them, or swap one for the same chunk at another level, by how far away it is. */
export function drawMany(city) {
  const g = new THREE.Group(); for (const c of city.chunks) { const k = drawPacked({ ...c, pictures: city.pictures }); k.name = c.key; k.position.set(...c.origin); k.userData = { min: c.min, max: c.max, houses: c.houses }; g.add(k); } return g;
}
