import * as THREE from 'three/webgpu';
import { workCounter } from './counter-staff.js';
import { paperCup, liftCup } from './takeaway.js';

const ease = THREE.MathUtils.smoothstep;
const hand = new THREE.Vector3(), target = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);

// Leave the machine and both grinders clear. If someone's already by
// the register, walk the drink down to the open end of the bar.
const register = { x:-313.17, z:72.91, heading:0 };
const end = { x:-310.52, z:72.91, heading:0 };
export function pickup(player) {
  return Math.hypot(player.x-register.x,player.z-register.z) < 1 ? end : register;
}

// A short bar. Set the cup down between two hands, then let the
// customer's actual wrist take over. Outside, the same cup is batched
// with the others in takeaway.js.
export function coffeeService(group) {
  const cup = new THREE.Mesh(paperCup(true), new THREE.MeshStandardNodeMaterial({ vertexColors:true, roughness:.81 }));
  cup.name = 'Argus coffee';
  cup.matrixAutoUpdate = cup.visible = false;
  group.add(cup);
  const offer = new THREE.Vector3();
  let t = 0;
  function serve(staff, g, dt, clock) {
    const { rig, spot } = staff;
    const serving = g && (g.stage === 'order' || t > 0 && t < 2.56);
    if (!serving) {
      workCounter(staff,dt,clock);
      return;
    }
    const draw = ease(t,1.55,2.35);
    const reach = ease(t,.46,1.32);
    rig.counterLean = .32*reach*(1-draw);
    const walk = workCounter(staff,dt,clock,offer.x-.18-spot.x,.095*reach*(1-draw),.22);
    rig.counterLean = 0;
    if (!t && walk.rest < .24) return;
    target.set(rig.x+.16,spot.y+1.06,73.99).lerp(offer,reach);
    target.y += .12*Math.sin(reach*Math.PI) + .092*Math.sin(draw*Math.PI);
    target.z += .47*draw;
    rig.reachHand(1,target,ease(t,0,.36)*(1-draw),up,.38,.73*ease(t,1.41,1.68));
    if (t >= .35 && t < 1.86) {
      rig.handAt(1,hand);
      if (t > 1.18) hand.lerp(offer,ease(t,1.18,1.45));
      cup.matrix.makeTranslation(hand.x,hand.y,hand.z);
      cup.visible = true;
      cup.updateMatrixWorld(true);
    }
    t += dt;
    if (t >= 1.86 && !g.cup) {
      g.cup = { period:11 + 3*g.phase, phase:g.phase, sip:0, tilt:0 };
    }
    if (t >= 2.56) t = 0;
  }
  function pose(g,clock) {
    if (g.cup) {
      liftCup(g.rig,0,0,clock,false,cup.matrix,offer,t ? 1-ease(t,1.86,2.5) : 0);
      cup.visible = true;
    } else if (t >= 1.22) {
      g.rig.reachHand(0,offer,ease(t,1.22,1.86),up,.2,.7*(1-ease(t,1.67,1.86)));
    }
    if (cup.visible) cup.updateMatrixWorld(true);
  }
  return {
    serve, pose,
    // Hide last frame's indoor cup at the start of the next draw.
    // On the handoff frame the street batch has already been drawn.
    begin() { cup.visible = false; },
    start(g) { offer.set(g.goal.x+.18,g.position.y+1.059,73.54); },
    clear() { t = 0; cup.visible = false; },
    get lean() { return .2*ease(t,1.22,1.82)*(1-ease(t,1.86,2.46)); },
    get busy() { return t > 0; }
  };
}
