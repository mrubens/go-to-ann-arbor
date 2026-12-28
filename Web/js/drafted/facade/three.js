// Draws a compiled .facade with three.js. This is all a renderer has to do: one mesh per surface.
import * as THREE from 'three';
import { look } from './look.js';

const FINISH = { glass: { roughness: 0.15, metalness: 0.1 }, metal: { roughness: 0.5, metalness: 0.4 }, seam: { roughness: 0.6 }, roof: { roughness: 0.95 }, panels: { roughness: 0.6 } }, textures = {};
function texture(l) {
  if (textures[l.key]) return textures[l.key]; const px = new Uint8Array(l.width * l.height * 4).fill(255); for (let i = 0; i < l.width * l.height; i++) for (let k = 0; k < 3; k++) px[i * 4 + k] = l.pixels[i * 3 + k];
  const t = new THREE.DataTexture(px, l.width, l.height); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (l.metres) t.repeat.set(1 / l.metres[0], 1 / l.metres[1]); t.needsUpdate = true;
  return (textures[l.key] = t);
}
export function toThree(built) {
  const g = new THREE.Group();
  for (const s of built.surfaces) {
    const geo = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(s[k], n));
    const l = look(s), color = new THREE.Color(s.color); if (l) color.setRGB(...l.color); // linear light, as three.js keeps it
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.85, map: l && texture(l), ...FINISH[s.kind] })); mesh.castShadow = s.kind !== 'glass'; mesh.receiveShadow = true; g.add(mesh);
  }
  g.userData = { ...built.size, center: built.center }; return g;
}
