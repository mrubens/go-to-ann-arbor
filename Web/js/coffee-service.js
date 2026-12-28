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
  const { x:machine, rail, along, lineZ, cs } = player.bar;
  // Two styles of machine. Argus has a lower group head and a slim
  // drip tray. UMMA and the League share the taller steel machine.
  const tall = !!player.shop.sp.coffeeBar;
  const depth = tall ? .656 : .72, tray = tall ? 1.0725 : 1.02;
  // Only Argus also has a second order for passing customers.
  const cup = tall ? null : coffeeCup(group,'Argus coffee');
  const vapor = steamAtBar(group);
  const spout = new THREE.Vector3(), offer = new THREE.Vector3();
  let owner, serial, steam, brew = 0, t = 0, lid, stream;

  // Show the lid and pour only during preparation. The cup itself can
  // then leave the shop in one draw, just like one carried by a walker.
  function setup(drink) {
    const geo = drink.geometry;
    const cap = geo.clone();
    cap.setDrawRange(geo.userData.lid, geo.index.count-geo.userData.lid);
    lid = new THREE.Mesh(cap, drink.material);
    lid.visible = false;
    lid.name = 'Coffee lid';
    const pour = new THREE.CylinderGeometry(.004,.0028,1,7);
    const colors = new THREE.BufferAttribute(new Float32Array(pour.attributes.position.count*3),3);
    for (let i=0; i<colors.count; i++) colors.setXYZ(i,.33,.098,.014);
    pour.setAttribute('color',colors);
    stream = new THREE.Mesh(pour,drink.material);
    stream.visible = false;
    stream.name = 'Espresso';
    group.add(lid,stream);
  }

  function reset() {
    vapor(spout,0);
    if (lid) {
      lid.visible = stream.visible = false;
      if (owner) (owner === player ? player.cup : cup).geometry.setDrawRange(0, Infinity);
    }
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
        offer.set(g.goal.x+.18,spot.y+.99+cupBase,rail+.14);
      } else {
        workCounter(staff,dt,clock);
        return;
      }
      const x = along(offer.x < machine ? -.30 : .25,depth);
      spout.set(x,spot.y + (tall ? 1.244 : 1.19),lineZ(x,depth));
    }
    const drink = owner === player ? player.cup : cup;
    const brewing = brew < 3.52;
    const draw = ease(t,1.55,2.35);
    const reach = ease(t,.46,1.32);
    const station = brewing ? spout.x : offer.x;
    const lever = ease(brew,0,.36)*(1-ease(brew,3.11,3.52));
    // Give both wrists room in front of the apron while pressing down
    // the lid. Let the first step towards the customer bring us back in.
    const retreat = .167*ease(brew,2.37,2.94)*(1-ease(Math.abs(rig.x+.16-spout.x),.015,.43));
    rig.counterLean = .12*lever + .32*reach*(1-draw);
    const walk = workCounter(staff,dt,clock,(station-.16-spot.x)/cs,.095*reach*(1-draw)-retreat,.21+.12*lever);
    rig.counterLean = 0;
    if (brewing) {
      // The click comes as the left hand reaches the lever. Drop an
      // unheard cue quickly so walking in later can't replay it.
      if (brew < .36 && brew+dt >= .36) steam = spout;
      if (brew > .53) steam = null;
      if (!lid) setup(drink);
      if (brew || walk.rest >= .16) brew += dt;
      vapor(spout,brew);

      // Pull the shot, slide the cup clear of the handle, then press
      // the lid on with the free hand before walking down the counter.
      const flow = ease(brew,.50,.68)*(1-ease(brew,2.34,2.54));
      const gap = spout.y - spot.y - tray - .115;
      stream.visible = flow > 0;
      stream.scale.set(Math.sqrt(flow),gap*flow,Math.sqrt(flow));
      stream.position.copy(spout);
      stream.position.y -= .5*gap*flow;
      if (stream.visible) stream.updateMatrixWorld(true);
    }
    const pull = ease(brew,2.54,2.95);
    const lifted = ease(brew,3.14,3.52);
    const z = depth + (.90-depth)*pull - .055*lifted;
    const x = brewing ? spout.x : rig.x+.16;
    target.set(x,spot.y+tray+cupBase+.012*pull+(.99+.11-tray-.012)*lifted,lineZ(x,z)).lerp(offer,reach);
    target.y += .09*Math.sin(reach*Math.PI) + .092*Math.sin(draw*Math.PI);
    target.z += .47*draw;
    rig.reachCup(1,target,ease(brew,0,.32)*(1-draw),up,.32,.73*ease(t,1.41,1.68));
    if (t < 1.86) {
      // The empty cup is already on the tray when the barista arrives.
      if (brew < .32) hand.copy(target);
      else rig.handAt(1,hand);
      hand.lerp(offer,ease(t,1.18,1.45));
      drink.matrix.makeTranslation(hand.x,hand.y,hand.z);
      drink.visible = true;
      drink.updateMatrixWorld(true);
    }
    if (brewing) {
      const lower = ease(brew,2.04,2.5);
      const place = ease(brew,2.5,3.09);
      const press = ease(brew,3.09,3.38);
      // Keep one edge of the lid in the fingers, clear of the rack.
      const at = lid.position;
      const beside = tall && spout.x < machine;
      const edge = spout.x - (beside ? .295 : .24);
      at.set(edge,spot.y+(beside ? .99 : tray)-.063,lineZ(edge,.701));
      if (place) at.lerp(hand,place);
      at.z += .088*Math.sin(Math.PI*place);
      at.y += .12*Math.sin(Math.PI*place);
      lid.visible = place < 1;
      if (lid.visible) lid.updateMatrixWorld(true);
      drink.geometry.setDrawRange(0,lid.visible ? drink.geometry.userData.lid : Infinity);
      target.set(spout.x-.26,spot.y+1.31,lineZ(spout.x-.26,.73));
      target.lerp(at,lower);
      target.y += .086*lower;
      target.x -= .014*lower + .225*press;
      target.z += .046*Math.sin(Math.PI*lower) + .039*press;
      target.y += .036*press;
      rig.reachHand(0,target,lever,up,.19,.6*lower);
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
    begin() { if (cup) cup.visible = false; },
    clear() { reset(); if (cup) cup.visible = false; },
    takeSteam() { const point = steam; steam = null; return point; },
    get lean() { return owner === player ? 0 : .2*ease(t,1.22,1.82)*(1-ease(t,1.86,2.46)); },
    get busy() { return !!owner && owner !== player; }
  };
}
