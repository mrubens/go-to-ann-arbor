// node Assets/Tools/check-shop-mirror.mjs
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { createShopMirror, mirrorPlane, virtualEye } = await import('../../Web/js/shop-mirror.js');
const { PersonRig } = await import('../../Web/js/pedestrians.js');
globalThis.__menorahWatch?.unref();

const plane = new THREE.Vector4(0, 0, 0, 0);
const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.04, 5000);
const p = new THREE.Vector3(0, 1, 2.3);
const pane = new Float32Array([-2, 0, 0, 4, 1, 0, 2.8, 0, 2, 0, 0, 4, 1, 0, 2.8, 0]);
function aim(x, y, z, a = 0, b = 1, c = 0) {
  camera.position.set(x, y, z);
  camera.lookAt(a, b, c);
  camera.updateMatrixWorld(true);
}

aim(0.8, 1.68, 3.91);
assert(mirrorPlane(pane, 2, camera, p, plane));
assert.equal(plane.z, -0.035);
assert.equal(plane.w, 1);
const image = new THREE.Vector3(),
  original = new THREE.Vector3();
virtualEye(image, p, plane);
assert(image.distanceTo(new THREE.Vector3(0, 1, -2.37)) < 1e-9);
assert(virtualEye(original, image, plane).distanceTo(p) < 1e-9);
// An observer looking away, standing in the room, or well across the street
// has no player reflection to draw.
aim(0, 1.5, 4, 0, 1.5, 5);
assert(!mirrorPlane(pane, 2, camera, p, plane));
aim(0, 1.5, -1);
assert(!mirrorPlane(pane, 2, camera, p, plane));
aim(0, 1.5, 17);
assert(!mirrorPlane(pane, 2, camera, p, plane));
aim(0, 1.6, 3);
assert(!mirrorPlane(pane, 0, camera, p, plane));
assert(!mirrorPlane(pane, 2, camera, new THREE.Vector3(0, 1, -1), plane));
assert(!mirrorPlane(pane, 2, camera, new THREE.Vector3(0, 1, 11), plane));
assert(mirrorPlane(pane, 2, camera, new THREE.Vector3(0, 1, 8), plane));
assert(plane.w > 0 && plane.w < 1);

let checks = 0;
// The ray in the shader and the ray through the virtual camera must
// agree, including angled shopfronts a kilometre from the origin.
for (let a = 0; a < Math.PI * 2; a += 0.075) {
  const n = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)),
    t = new THREE.Vector3(n.z, 0, -n.x);
  const o = new THREE.Vector3(980, 32, -880);
  const bay = new Float32Array([o.x, o.y, o.z, 8, t.x, t.z, 2.8, 0]);
  for (let i = -50; i <= 50; i++) {
    const actor = o
      .clone()
      .addScaledVector(t, i * 0.06)
      .addScaledVector(n, 1.91);
    actor.y += 1;
    const view = o
      .clone()
      .addScaledVector(t, i * 0.047 - 0.32)
      .addScaledVector(n, 4.6);
    view.y += 1.63;
    camera.position.copy(view);
    camera.lookAt(o);
    camera.updateMatrixWorld(true);
    assert(mirrorPlane(bay, 1, camera, actor, plane));
    const reflected = virtualEye(new THREE.Vector3(), actor, plane);
    const eye = virtualEye(new THREE.Vector3(), view, plane);
    const ray = reflected.sub(view).normalize().reflect(n);
    assert(ray.distanceTo(actor.sub(eye).normalize()) < 1e-5);
    checks++;
  }
}

const cm = {
  activeMode: 'person',
  entities: { person: { position: new THREE.Vector3(0, 0, 2.3), rig: new PersonRig({ seed: 15 }) } }
};
cm.entities.person.rig.update(0.02, 0, 2.3, 0, () => 0);
const lights = { hemiLight: new THREE.HemisphereLight(), sunLight: new THREE.DirectionalLight() };
const mirror = createShopMirror(128);
const color = new THREE.Color(0x245794);
const canvas = {};
let alpha = 0.5,
  target = canvas,
  draws = 0;
const renderer = {
  getClearColor(c) {
    return c.copy(color);
  },
  getClearAlpha() {
    return alpha;
  },
  getRenderTarget() {
    return target;
  },
  setClearColor(c, a) {
    color.set(c);
    alpha = a;
  },
  setRenderTarget(t) {
    target = t;
  },
  render(scene, eye) {
    assert.equal(alpha, 0);
    assert.equal(target.width, 128);
    assert.equal(scene.getObjectByName('PeopleNear').count, 1);
    assert(eye.position.z < 0);
    draws++;
    if (draws === 2) throw Error('interrupted draw');
  }
};
const draw = () => mirror.render(renderer, camera, lights, cm, { peds: [] }, pane, 2);
aim(0, 1.6, 4);
draw();
cm.activeMode = 'car';
draw();
cm.activeMode = 'person';
cm.observing = true;
draw();
assert.equal(draws, 1);
cm.observing = false;
assert.throws(draw, /interrupted draw/);
assert.equal(target, canvas);
assert.equal(color.getHex(), 0x245794);
assert.equal(alpha, 0.5);
mirror.dispose();
console.log('Pane selection, ' + checks + ' reflected ray pairs, draw gating and target restoration passed');
