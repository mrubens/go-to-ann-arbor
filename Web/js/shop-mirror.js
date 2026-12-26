// A reflected eye and a tight crop around the people outside the shop.
// One off-screen draw of the actors serves all coplanar bays in view.
// The rest of the image still comes from the street and sky field.
import * as THREE from 'three/webgpu';
import { If, abs, dot, float, max, mix, smoothstep, texture, uniform, vec2, vec4 } from 'three/tsl';
import { PersonCrowd } from './pedestrians.js';
import { ACCESSORY_MATERIALS, makeAccessories, place, wear } from './avatar-accessories.js';
import { resolveLook } from './avatar-looks.js';
import { DogAccessories } from './dog-gear.js';
import { makeLeads } from './dog-walking.js';
import { outdoorClothes } from './outdoor-clothes.js';
import { LIFE } from './street-life.js';

const STANDOFF = 0.035; // the pane's distance behind the shopfront
const smooth = THREE.MathUtils.smoothstep;
const bare = { headwear: 'none', hairAddOn: 'none', eyewear: 'none' };

// paneA/ B are the actual instances drawn by shop-interiors. Pick the
// sheet on which the segment from the eye to the virtual person lands.
// Hysteresis at corners keeps the choice stable at a slow walking pace.
export function mirrorPlane(array, count, view, point, plane) {
  const eye = view.position,
    e = view.matrixWorld.elements;
  const fov = Math.tan((view.fov * Math.PI) / 360) / view.zoom;
  let best = Infinity,
    x = 0,
    z = 0,
    h = 0,
    strength = 0;
  for (let i = 0; i < count * 8; i += 8) {
    const px = array[i],
      pz = array[i + 2],
      tx = array[i + 4],
      tz = array[i + 5];
    const nx = -tz,
      nz = tx,
      d = nx * px + nz * pz - STANDOFF;
    const a = nx * point.x + nz * point.z - d,
      b = nx * eye.x + nz * eye.z - d;
    if (a < 0.08 || a >= 10 || b <= 0.04 || b > 16) continue;
    const dx = point.x - eye.x - 2 * a * nx,
      dy = point.y - eye.y,
      dz = point.z - eye.z - 2 * a * nz;
    const forward = -(dx * e[8] + dy * e[9] + dz * e[10]);
    if (forward <= 0.05 || forward > 23) continue;
    if (
      Math.abs(dx * e[0] + dy * e[1] + dz * e[2]) > forward * fov * view.aspect + 1.6 ||
      Math.abs(dx * e[4] + dy * e[5] + dz * e[6]) > forward * fov + 1.6
    )
      continue;
    const t = b / (a + b);
    const over = Math.abs((eye.x + dx * t - px) * tx + (eye.z + dz * t - pz) * tz) - array[i + 3] * 0.5;
    const y = eye.y + dy * t - array[i + 1];
    if (over > 2.2 || y < -0.8 || y > array[i + 6] + 1.3) continue;
    const hold = plane.w > 0 && plane.x * nx + plane.y * nz > 0.99995 && Math.abs(plane.z - d) < 0.075;
    const score = (a + b) * 0.35 + Math.max(0, over) * 4 + (hold ? -0.55 : 0);
    if (score >= best) continue;
    best = score;
    x = nx;
    z = nz;
    h = d;
    strength =
      (1 - smooth(a, 6.5, 10)) * (1 - smooth(b, 12, 16)) * (1 - smooth(over, 1.5, 2.2)) * smooth(a, 0.08, 0.33);
  }
  plane.set(x, z, h, strength);
  return strength > 0;
}

// The reflection of a point in a vertical pane, also used for the
// camera itself. Plane xy is the outward normal in street coordinates.
export function virtualEye(out, eye, plane) {
  const t = 2 * (eye.x * plane.x + eye.z * plane.y - plane.z);
  return out.set(eye.x - plane.x * t, eye.y, eye.z - plane.y * t);
}

export function createShopMirror(size = 320) {
  const scene = new THREE.Scene();
  const eye = new THREE.PerspectiveCamera(45, 1, 0.035, 40);
  const sun = new THREE.DirectionalLight(),
    sky = new THREE.HemisphereLight();
  const people = new PersonCrowd(5, { farDistance: Infinity, castShadow: false, player: true });
  scene.add(sun, sky, ...people.meshes);
  const pieces = makeAccessories(scene, 'pane', 1);
  const glasses = new DogAccessories(scene, ACCESSORY_MATERIALS[0]);
  const leads = makeLeads(1),
    models = new Map();
  scene.add(leads.mesh);
  const target = new THREE.RenderTarget(size, size, { type: THREE.HalfFloatType });
  target.texture.name = 'Shop reflection';
  target.resolveDepthBuffer = false;
  const clear = new THREE.Color(),
    focus = new THREE.Vector3(),
    center = new THREE.Vector3();
  const plane = uniform(new THREE.Vector4(0, 0, 0, 0)),
    projection = uniform(new THREE.Matrix4());
  const look = {};
  let profile, breed, pet;

  function compose(street, p, n, ray) {
    // Project a direction from the reflected camera. All sheets in
    // this plane share the projection, so a mullion can't duplicate a face.
    const hit = dot(n.xz, plane.xy)
      .greaterThan(0.99995)
      .and(abs(dot(p.xz, plane.xy).sub(plane.z)).lessThan(0.075));
    If(plane.w.greaterThan(0).and(hit), () => {
      const clip = projection.mul(vec4(ray, 0)).toVar();
      const ndc = clip.xy.div(max(float(0.001), clip.w)).toVar();
      const edge = max(abs(ndc.x), abs(ndc.y));
      const uv = ndc.mul(vec2(0.5, -0.5)).add(0.5);
      const reflected = texture(target.texture, uv).level(0).toVar();
      const fade = smoothstep(0.87, 1, edge).oneMinus().mul(plane.w);
      // The target is black and transparent around the figures. Filtering
      // at a silhouette has already weighted its RGB by coverage.
      street.assign(mix(street, street.mul(reflected.a.oneMinus()).add(reflected.rgb), fade));
    });
  }
  function render(renderer, view, lighting, cm, traffic, panes, count) {
    const dog = cm.dog,
      person = cm.entities.person;
    const onFoot = cm.activeMode === 'person' && !person.riding;
    const walkingDog = dog?.active && !dog.riding && (onFoot || cm.activeMode === 'dog');
    if (!count || (!onFoot && !walkingDog) || cm.observing) {
      plane.value.w = 0;
      return;
    }
    const human = onFoot || (walkingDog && dog.family && dog.owner.led);
    const at = human ? person.position : dog.position;
    focus.copy(at);
    focus.y = human ? person.rig.pelvisY + 0.05 : at.y + 0.36;
    if (!Number.isFinite(focus.y) || !mirrorPlane(panes, count, view, focus, plane.value)) {
      plane.value.w = 0;
      return;
    }
    const wall = plane.value;
    const closeDog =
      walkingDog &&
      Math.hypot(dog.position.x - at.x, dog.position.z - at.z) < 2.65 &&
      wall.x * dog.position.x + wall.y * dog.position.z > wall.z + 0.04;
    center.copy(focus);
    if (closeDog && human) {
      center.x += (dog.position.x - at.x) * 0.42;
      center.z += (dog.position.z - at.z) * 0.42;
      center.y -= 0.1;
    }
    virtualEye(eye.position, view.position, wall);
    eye.lookAt(center);
    const half = human && closeDog ? 2.15 : human ? 1.56 : 1.15;
    eye.fov = (2 * Math.atan2(half, eye.position.distanceTo(center)) * 180) / Math.PI;
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld(true);
    projection.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
    people.begin();
    if (human) people.add(person.rig);
    if (profile !== cm.avatarLook) {
      profile = cm.avatarLook;
      wear(pieces, profile ? resolveLook(profile, look) : bare);
    }
    place(pieces, person.rig, human);
    for (const other of traffic.peds) {
      if (!other.placed || !other.rig.placed || other.ragdoll || other.hold > 0.6 || other.rig === person.rig) continue;
      const dist = other.x * wall.x + other.z * wall.y - wall.z;
      if (dist <= 0.25 || dist > 10) continue;
      if ((other.x - focus.x) ** 2 + (other.z - focus.z) ** 2 > 12) continue;
      people.add(other.rig, 0, outdoorClothes(LIFE, other.rig.seed));
    }
    people.end();
    if (pet) pet.mesh.visible = false;
    leads.begin();
    glasses.hide();
    if (closeDog) {
      const rig = dog.rig;
      if (breed !== rig.breed) {
        breed = rig.breed;
        glasses.dress(breed);
        pet = models.get(breed.family);
        if (!pet) {
          pet = traffic.dogs.preview(breed.family);
          models.set(breed.family, pet);
          scene.add(pet.mesh);
        }
      }
      pet.pose(rig);
      pet.mesh.visible = true;
      glasses.place(rig, false, false);
      if (dog.owner.clip > 0) leads.add(rig, dog.owner.hand);
    }
    leads.end();
    sky.color.copy(lighting.hemiLight.color);
    sky.groundColor.copy(lighting.hemiLight.groundColor);
    sky.intensity = lighting.hemiLight.intensity * 1.5;
    sun.position.copy(lighting.sunLight.position);
    sun.color.copy(lighting.sunLight.color);
    sun.intensity = lighting.sunLight.intensity * 0.86;
    const alpha = renderer.getClearAlpha(),
      prior = renderer.getRenderTarget();
    renderer.getClearColor(clear);
    try {
      renderer.setClearColor(0, 0);
      renderer.setRenderTarget(target);
      renderer.render(scene, eye);
    } finally {
      renderer.setRenderTarget(prior);
      renderer.setClearColor(clear, alpha);
    }
  }

  function dispose() {
    target.dispose();
    glasses.dispose();
    leads.mesh.geometry.dispose();
    leads.mesh.material.dispose();
    // The city and avatar studio still use the body and fur buffers.
    for (const model of models.values()) model.mesh.material.dispose();
    for (const m of people.meshes) m.material.dispose();
  }
  return { compose, render, dispose };
}
