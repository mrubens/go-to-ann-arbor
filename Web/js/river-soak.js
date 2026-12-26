import { Vector4 } from 'three/webgpu';
import { submergedDepth } from './terrain.js';
import { COAT_WATER } from './dog-stride.js';

// Depths refer to a standing figure. The surface is measured relative
// to the shoes when wading. A swimmer rolls the shoulders in the water
// but the top of the head stays out unless they actually go under.
const rise = (depth, base, height) => Math.min(1, Math.max(0, (depth - base) / height));
const hold = (value, target, dt, dry) => {
  const amount = target + (value - target) * Math.exp(-dt * (target > value ? 7 : 1 / dry));
  return amount < 0.004 ? 0 : amount;
};

export function soakClothes(rig, depth, swimming, dt) {
  if (!rig.damp && !swimming && depth <= 0.01) return;
  const w = (rig.damp ??= new Vector4(0, 0, 0, 0));
  const level = swimming ? Math.max(1.54, depth) : depth / rig.s;
  w.x = hold(w.x, rise(level, 0.01, 0.09), dt, 11);
  w.y = hold(w.y, rise(level, 0.16, 0.42), dt, 26);
  w.z = hold(w.z, rise(level, 0.85, 0.55), dt, 29);
  w.w = hold(w.w, rise(level, 1.43, 0.38), dt, 20);
}

// Spare alpha on the clip colour, so the right dog gets wet even in
// a shared draw with other dogs. Shaking throws off the excess water.
export function soakDog(pet, dt) {
  if (!pet?.active) return;
  const d = pet.rig;
  const now = d.pose[COAT_WATER];
  if (now || pet.swim) {
    const shake = pet.shake ? Math.sin(Math.PI * pet.shake) : 0;
    d.pose[COAT_WATER] = hold(now, pet.swim ? 1 : 0, dt, 1 / (0.04 + shake * 0.95));
  }
}

export function clearRiverContact(cm) {
  const { person } = cm.entities;
  person?.rig?.damp?.set(0, 0, 0, 0);
  cm.dog?.walk?.rig?.damp?.set(0, 0, 0, 0);
  if (cm.dog?.rig) cm.dog.rig.pose[COAT_WATER] = 0;
}

export function riverContact(cm, dt) {
  const { person, cyclist, kayak } = cm.entities;
  soakDog(cm.dog, dt);
  if (!person?.rig) return;
  const active = cm.activeMode === 'person' || cm.activeMode === 'dog';
  const onFoot = active && !person.onBus && !person.riding;
  soakClothes(person.rig, onFoot ? submergedDepth(person.position) : 0, onFoot && person.swimming, dt);
  const own = cm.dog?.walk?.rig ?? person.rig;
  if (own !== person.rig && own.damp) soakClothes(own, 0, false, dt);
  if (cyclist?.riderRig) cyclist.riderRig.damp = own.damp;
  if (kayak?.paddlerRig) kayak.paddlerRig.damp = own.damp;
}
