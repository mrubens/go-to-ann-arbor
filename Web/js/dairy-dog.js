import { MathUtils, Vector3 } from 'three/webgpu';

const ease = MathUtils.smoothstep;

// The lead hangs from the street end of the north railing on Ashley.
// Wait on the sidewalk, clear of the steps. The owner's other hand
// keeps the cone while this one picks up the loop.
export function dairyDog(street, hook, guest) {
  const { dogs, floorAt } = street;
  const dog = dogs.takeVisitor(.31);
  if (!dog) return;
  const hand = new Vector3().copy(hook);
  const at = { x:hook.x+.38, z:hook.z+.31, heading:-2.65 };
  const axis = new Vector3(0,-1,0);
  const tie = dog.tether = { x:hook.x+.22, z:hook.z-1.1, owner:guest.position, interest:0 };
  let picked = false;
  street.waitingDog = (dt,x,z) => {
    // Look up at the doorway when the owner comes out. Start moving
    // with the loop, ready to walk to heel as soon as they set off.
    const returning = guest.stage === 'out' || guest.stage === 'leash';
    const lead = picked ? ease(guest.settled,.8,1.45) : 0;
    const alert = returning ? 1-lead : 0;
    tie.interest += (alert-tie.interest)*(1-Math.exp(-dt*7));
    tie.x = hook.x+.22 + .66*lead;
    tie.z = hook.z-1.1 + .65*lead;
    const yaw = 1.1 - tie.interest*1.35 + .32*lead;
    dogs.step(dog,dt,hook.x,hook.z,Math.sin(yaw),Math.cos(yaw),
      floorAt,true,hand,1,Math.hypot(x-hand.x,z-hand.z));
  };
  function reach(g) {
    const t = g.settled;
    const lift = ease(t,.14,.77);
    g.rig.carryHand(0,hook,axis,lift*(1-ease(t,.84,1.33)),.6*(1-ease(t,.55,.76)));
    if (t >= .76) g.rig.handAt(0,hand);
    picked = t >= .76;
  }
  return {
    at, reach,
    release(walking) {
      street.waitingDog = null;
      dog.tether = null;
      if (walking && picked) return dog;
      dogs.release(dog);
    },
    dog
  };
}
