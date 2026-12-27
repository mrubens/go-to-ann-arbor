import * as THREE from 'three/webgpu';
import { ORIGIN_X, ORIGIN_Z, TILL } from './dairy-layout.js';

const ease = THREE.MathUtils.smoothstep;
const point = new THREE.Vector3();
const down = new THREE.Vector3(0,-1,0);
const bell = ORIGIN_Z + TILL;

// Keep the occupied hand clear of the terminal. The till screen and
// card reader have separate heights in dairy-display.js.
export function dairyCheckout(group, floor) {
  const card = new THREE.Mesh(new THREE.BoxGeometry(.086,.002,.054),
    new THREE.MeshStandardMaterial({color:0x315b75,roughness:.52}));
  card.name = 'Dairy card';
  card.visible = false;
  group.add(card);
  let t = 0;
  return {
    clear() { t = 0; card.visible = false; },
    lean(time) { return .26*ease(time,.24,.69)*(1-ease(time,1,1.43)); },
    pay(g) {
      t = g.settled;
      const reach = ease(t,.18,.79)*(1-ease(t,.95,1.52));
      if (!reach) return;
      point.set(ORIGIN_X+4.185,floor+1.147,bell-.018);
      point.y += .145*Math.sin(Math.PI*reach);
      g.rig.carryHand(0,point,down,reach,.22);
      if (reach < .08) return;
      g.rig.handAt(0,card.position);
      card.position.x -= .04;
      card.position.y -= .018;
      card.rotation.z = -.26+.7*(1-reach);
      card.visible = true;
      card.updateMatrixWorld(true);
    },
    ring(rig) {
      const press = ease(t,0,.3)*(1-ease(t,.42,.81));
      point.set(ORIGIN_X+3.69,floor+1.348,bell+.104);
      rig.reachHand(1,point,press);
      rig.showSmile(.62*ease(t,.72,1.18)*(1-ease(t,1.32,1.77)));
    }
  };
}
