import { MathUtils, Quaternion, Vector3 } from 'three/webgpu';
import { marketGoods, handle } from './market-bag.js';

const ease = MathUtils.smoothstep;
const at = new Vector3(), chest = new Vector3(), rotation = new Quaternion();
const down = new Vector3(0,-1,0), up = new Vector3(0,1,0), along = new Vector3(-1,0,0);

// Two crates of apples and two places to stand along the return of
// the counter. The nearer table is accessible without going down
// the narrow aisle by the register.
const apples = { x:-304.22,z:77.99,heading:0 };
const nearApples = { x:-304.86,z:75.54,heading:0 };
const register = { x:-306.15,z:74.87,heading:-Math.PI/2 };
const corner = { x:-306.15,z:75.69,heading:-2.22 };
const front = { x:-306.19,z:74.12,heading:-.85 };
const pick = t => ease(t,.27,.89);
const lift = t => ease(t,.96,1.81);
const inspect = t => ease(t,1.4,1.86)*(1-ease(t,2.52,3.2));
const put = t => ease(t,.13,.77);
const drop = t => ease(t,1.05,1.78);
const packed = 1.79;
const offer = t => ease(t,1.84,2.4);
const reach = t => ease(t,2.16,2.71);
const pull = t => ease(t,2.74,3.24);
const lower = t => ease(t,3.19,3.93);

export function argusMarket(group, floor, change, exit) {
  const stock = marketGoods(group);
  const crate = new Vector3();
  const scale = new Vector3(-306.825,floor+1.04,74.517);
  const pack = new Vector3(-307.07,floor+1.268,75.144);
  let cashier = null;

  function checkout(g,ready = false) {
    cashier = g;
    g.rustled = false;
    g.bag = stock.take();
    g.ready = ready;
    change(g,'checkout',register);
  }
  function start(g,ready = false) {
    g.apple ??= stock.apple();
    if (ready) checkout(g,true);
    else change(g,'pick',apples);
  }
  function makeRoom(g,player,dt) {
    if (g.settled || (g.stage !== 'pick' && g.stage !== 'checkout')) return;
    const choosing = g.stage === 'pick';
    const distance = pt => Math.hypot(player.x-pt.x,player.z-pt.z);
    const blocked = distance(g.goal)<.74 || (choosing && g.goal === apples && g.stopped>1);
    g.blocked = blocked ? g.blocked+dt : 0;
    if (g.blocked < 1.4) return;
    const spots = choosing ? [nearApples,apples] : [register,corner,front];
    const next = spots.find(q => q !== g.goal && distance(q)>.77);
    if (next) {
      g.goal = next;
      g.blocked = g.stopped = 0;
    }
  }
  function clear(g) {
    if (g.apple) g.apple.visible = false;
    g.bag?.end();
    g.bag = null;
    if (g === cashier) cashier = null;
  }
  function arrived(g) {
    if (g.stage === 'pick') {
      if (!cashier && g.settled > 3.23+.84*g.phase) checkout(g);
    } else if (g.stage === 'checkout') {
      if (g.settled > 4.07) {
        cashier = null;
        exit(g);
      }
    }
  }
  function lean(g) {
    const t = g.settled;
    if (g.stage === 'pick') return .56*pick(t)*(1-lift(t));
    if (g.stage === 'checkout') return (g.goal === corner ? .41 : .33)*put(t)*(1-ease(t,.91,1.45)) +
      (g.goal === front ? .33 : .29)*reach(t)*(1-pull(t));
    return 0;
  }
  function gaze(g) {
    if (g.stage === 'pick') return .06 + .44*ease(g.settled,0,.31)*(1-lift(g.settled))
      + .37*inspect(g.settled);
    return g.stage === 'checkout' ? .11+.29*ease(g.settled,0,.42) : .04;
  }
  function takeApple(g) {
    const t = g.settled, rig = g.rig;
    const choosing = g.stage === 'pick';
    const grab = choosing ? pick(t) : 1;
    const release = choosing ? 0 : ease(t,.8,1.28);
    const fruit = g.apple;
    if (choosing) {
      crate.set(g.goal.x-.205,floor+.736,g.goal.z+.615);
      // Let the free hand hang by the knee as the torso bends.
      at.set(g.position.x+.27*rig.s,floor+.735*rig.s,g.position.z+.22);
      rig.reachHand(0,at,grab*(1-lift(t)));
    }
    if (release < 1) {
      rig.chestTransform(chest,rotation);
      const look = choosing ? inspect(t) : 0;
      at.set(-.233+.095*look,.013+.206*look,.312+.023*look)
        .multiplyScalar(rig.s).applyQuaternion(rotation).add(chest);
      if (choosing) {
        at.lerp(crate,1-lift(t));
        at.y += .12*Math.sin(lift(t)*Math.PI);
      } else {
        at.lerp(scale,put(t));
        at.y += .064*Math.sin(put(t)*Math.PI);
      }
      if (release) {
        // Pull the palm back over the edge before dropping the arm.
        at.x += .38*ease(release,0,.55);
        at.y += .07*Math.sin(Math.PI*release);
      }
      rig.carryHand(1,at,up,grab*(1-ease(release,.51,1)),1-ease(grab,.67,1)+release);
    }
    if (choosing) {
      fruit.position.copy(crate);
      if (t >= .94) rig.handAt(1,fruit.position);
    } else {
      if (t < .78) rig.handAt(1,fruit.position);
      else {
        fruit.position.lerpVectors(scale,pack,ease(t,1.15,1.59));
        fruit.position.y += .22*Math.sin(Math.PI*drop(t))+.105*Math.sin(Math.PI*ease(t,1.05,1.39));
      }
    }
    fruit.visible = choosing ? g.settled > 0 : t < packed;
    if (fruit.visible) fruit.updateMatrixWorld(true);
  }
  function pose(g) {
    if (g.stage === 'checkout') {
      // Slide along the counter when someone is standing at the till.
      const side = g.goal === corner ? ease(g.settled,0,.72) : 0;
      const far = g.goal === front ? ease(g.settled,2.09,2.64) : 0;
      scale.set(-306.825+.096*side,floor+1.04,74.517+.605*side);
      pack.z = 75.144+.263*side-.587*far;
    }
    if (g.stage === 'pick' || g.stage === 'checkout') takeApple(g);
    if (!g.bag) return;
    const t = g.settled, rig = g.rig;
    if (g.stage !== 'checkout' || lower(t) === 1) {
      g.bag.drawOnWalk(g);
      return;
    }
    const b = g.bag.bag;
    b.rotation.set(0,-Math.PI/2,0);
    b.position.set(pack.x+.35*offer(t)+.38*pull(t),
      floor+.99+handle+.065*pull(t),pack.z);
    // Bring the next bag up from the shelf on the cashier's side
    // while the customer walks from the fruit stand.
    if (!g.ready) {
      b.position.x -= .33*(1-ease(g.age,1.04,1.68));
      b.position.y += .057*Math.sin(Math.PI*ease(g.age,.9,1.68))-.55*(1-ease(g.age,.44,1.04));
    }
    b.visible = true;
    if (t < 2.72) rig.carryHand(0,b.position,along,reach(t),1-ease(reach(t),.7,1));
    else g.bag.drawOnWalk(g,lower(t));
    b.updateMatrixWorld(true);
  }
  function counter(p) {
    if (!cashier) return;
    const t = cashier.settled;
    const reach = ease(t,.5,1.03)*(1-ease(t,1.24,1.92)) + .96*ease(t,1.8,2.25)*(1-ease(t,2.31,2.82));
    p.hip[2] += .143*reach;
    p.shoulder[2] += .468*reach;
    p.head[0] *= 1-.87*reach;
    p.head[1] -= .23*reach;
  }
  function ring(rig) {
    if (!cashier?.bag) return;
    const t = cashier.settled;
    const fruit = cashier.apple;
    const pickUp = ease(t,.68,1.02)*(1-ease(t,1.69,2.06));
    at.copy(fruit.position);
    at.y += .033+.102*ease(t,1.5,1.82);
    rig.reachHand(0,at,pickUp,down,.34,.68*ease(t,1.6,1.88));
    if (t >= 1.02 && t <= 1.7) {
      rig.handAt(0,at);
      at.y -= .033+.102*ease(t,1.5,1.82);
      fruit.position.lerp(at,1-ease(t,1.49,1.68));
      fruit.updateMatrixWorld(true);
    }
    if (!cashier.ready && cashier.age < 2.04) {
      const grip = ease(cashier.age,0,.44)*(1-ease(cashier.age,1.66,2.04));
      at.copy(cashier.bag.bag.position);
      rig.reachHand(1,at,grip,along,.15,.26);
    }
    const pass = ease(t,1.46,1.86)*(1-ease(t,2.24,2.62));
    at.set(pack.x-.135+.323*offer(t),floor+1.153,pack.z);
    rig.reachHand(1,at,pass,down,.31,.64);
    rig.showSmile(.65*ease(t,2.11,2.64)*(1-ease(t,3.29,3.8)));
  }
  // The apple is just inside the bag. Don't replay this on unmute.
  function takeRustle() {
    if (!cashier || cashier.rustled || cashier.settled < packed || cashier.settled > packed+.2) return;
    cashier.rustled = true;
    return pack;
  }
  return { start, clear, makeRoom, arrived, pose, lean, gaze, counter, ring, takeRustle };
}
