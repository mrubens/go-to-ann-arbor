import * as THREE from 'three/webgpu';
import { createSkidMistMaterial } from './tsl-materials.js';
import { workCounter } from './counter-staff.js';
import { cupBase, liftCup } from './takeaway.js';
import { coffeeCup, takeCup, west, east } from './coffee-order.js';

const ease = THREE.MathUtils.smoothstep;
const hand = new THREE.Vector3(), target = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);
const register = { x:west-.18, z:72.91, heading:0 };
const end = { x:east-.18, z:72.91, heading:0 };
export function pickup(player) {
  return Math.hypot(player.x-register.x,player.z-register.z) < 1 ? end : register;
}

// A few curls rising behind the machine. Use the same vapor shader as
// the rest of the city, batched into one draw only during extraction.
function steamAtBar(group) {
  const n = 7;
  const geo = new THREE.PlaneGeometry(1,1);
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(n),1);
  const curl = new THREE.InstancedBufferAttribute(new Float32Array(n*2),2);
  geo.setAttribute('fade',fade);
  geo.setAttribute('curl',curl);
  const mist = new THREE.InstancedMesh(geo,createSkidMistMaterial(),n);
  mist.name = 'Espresso steam';
  mist.visible = mist.frustumCulled = false;
  mist.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const plane = new THREE.Matrix4();
  group.add(mist);
  return (at,t) => {
    mist.visible = t>.69 && t<3.52;
    if (!mist.visible) return;
    const power = ease(t,.69,1.1)*(1-ease(t,3,3.52));
    for (let i=0; i<n; ++i) {
      const age = ((t-.69)*1.27+i/n)%1;
      const size = .05+.24*age;
      const x = at.x+.042*age*Math.sin(i*4+age*6);
      const y = at.y+.064+.59*age;
      const z = at.z+.04-.11*age;
      plane.makeScale(-size,1.45*size,-1).setPosition(x,y,z);
      mist.setMatrixAt(i,plane);
      curl.setXY(i,i*2.23+age*1.65,1);
      fade.setX(i,.48*power*ease(age,0,.23)*(1-ease(age,.45,1)));
    }
    mist.instanceMatrix.needsUpdate = fade.needsUpdate = curl.needsUpdate = true;
  };
}

// Share one barista between walkers and the player. Finish a drink that's
// underway before starting the next one. A walker keeps their own cup
// all the way to the door, even as the next order begins.
export function coffeeService(group,player) {
  const cup = coffeeCup(group,'Argus coffee');
  const vapor = steamAtBar(group);
  const spout = new THREE.Vector3(), offer = new THREE.Vector3();
  let owner, serial, steam, brew = 0, t = 0;

  function reset() {
    vapor(spout,0);
    owner = steam = null;
    brew = t = 0;
  }

  function serve(staff, g, dt, clock) {
    const { rig, spot } = staff;
    if (owner && (owner === player ? serial !== player.serial || !(player.waiting || player.carrying)
      : owner !== g || g.stage !== 'order')) reset();
    if (!owner) {
      if (player?.waiting && player.ready) {
        owner = player;
        serial = player.serial;
        offer.copy(player.offer);
      } else if (g?.stage === 'order' && !g.cup) {
        owner = g;
        offer.set(g.goal.x+.18,spot.y+.99+cupBase,73.44);
      } else {
        workCounter(staff,dt,clock);
        return;
      }
      spout.set(offer.x < -312 ? -312.5 : -311.95,spot.y+1.19,74.02);
    }
    const drink = owner === player ? player.cup : cup;
    const brewing = brew < 3.52;
    const draw = ease(t,1.55,2.35);
    const reach = ease(t,.46,1.32);
    const station = brewing ? spout.x : offer.x;
    const lever = ease(brew,0,.5)*(1-ease(brew,2.82,3.42));
    rig.counterLean = .12*lever + .32*reach*(1-draw);
    const walk = workCounter(staff,dt,clock,station-.16-spot.x,.095*reach*(1-draw),.21+.12*lever);
    rig.counterLean = 0;
    if (brewing) {
      if (!brew && walk.rest < .16) return;
      // The click comes as the left hand reaches the lever. Drop an
      // unheard cue quickly so walking in later can't replay it.
      if (brew < .36 && brew+dt >= .36) steam = spout;
      if (brew > .53) steam = null;
      target.set(spout.x-.26,spout.y+.12-.08*ease(brew,.45,.68),74.03);
      rig.reachHand(0,target,lever,up,.19);
      brew += dt;
      vapor(spout,brew);
    }
    // Keep the lid below the group head until the hand draws the cup
    // back. Carry it along the clear edge behind the grinders.
    const lifted = ease(brew,3.14,3.52);
    target.set(rig.x+.16,offer.y+.11*lifted,74.015+.10*lifted).lerp(offer,reach);
    target.y += .09*Math.sin(reach*Math.PI) + .092*Math.sin(draw*Math.PI);
    target.z += .47*draw;
    rig.reachCup(1,target,ease(brew,0,.32)*(1-draw),up,.32,.73*ease(t,1.41,1.68));
    if (brew >= .3 && t < 1.86) {
      rig.handAt(1,hand);
      hand.lerp(offer,ease(t,1.18,1.45));
      drink.matrix.makeTranslation(hand.x,hand.y,hand.z);
      drink.visible = true;
      drink.updateMatrixWorld(true);
    }
    if (brewing || (!t && walk.rest < .19)) return;
    t += dt;
    if (owner === player) {
      if (player.waiting) {
        player.t = Math.min(1.86,t);
        if (t >= 1.86) player.receive();
      }
    } else if (t >= 1.86 && !g.cup) {
      g.cup = { period:11 + 3*g.phase, phase:g.phase, sip:0, tilt:0 };
    }
    if (t >= 2.56) reset();
  }

  function pose(g,clock) {
    if (g.cup) {
      liftCup(g.rig,0,0,clock,false,cup.matrix,offer,owner === g ? 1-ease(t,1.86,2.5) : 0);
      cup.visible = true;
      cup.updateMatrixWorld(true);
    } else if (owner === g) takeCup(g.rig,0,offer,t);
  }
  return {
    serve, pose,
    begin() { cup.visible = false; },
    clear() { reset(); cup.visible = false; },
    takeSteam() { const point = steam; steam = null; return point; },
    get lean() { return owner === player ? 0 : .2*ease(t,1.22,1.82)*(1-ease(t,1.86,2.46)); },
    get busy() { return !!owner && owner !== player; }
  };
}
