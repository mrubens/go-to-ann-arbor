// Folding camp furniture. Share a single atlas and instance each kit
// across the three lawns. Local +Z is the front, towards the aisle.
import * as THREE from 'three/webgpu';
import { parkModel, ink, paint, timber } from './park-model.js';
import { print } from './metalwork.js';

const navy = 0x102845, maize = 0xf5c221, chalk = 0xf3f0e6, frame = 0xb5b6b0, black = 0x20242a;
const fabric = {rough:.97,metal:0};

function tent(f, tint, trim, words, streamers) {
  const corners = [[-1.51,1.51],[1.51,1.51],[1.51,-1.51],[-1.51,-1.51]];
  for (let k=0; k<4; k++) {
    const [x,z] = corners[k], [u,v] = corners[(k+1)%4];
    const p = (t,h,out=1)=>[(x+(u-x)*t)*out,h,(z+(v-z)*t)*out];
    f.rod(p(0,-.28,.94),p(0,2.22,.94),.031,frame,paint,5);
    f.rod(p(0,.44,.94),p(0,.52,.94),.045,black,paint,6);
    f.rod(p(0,1.64,.94),p(.21,2.15,.94),.013,frame);
    f.rod(p(1,1.64,.94),p(.79,2.15,.94),.013,frame);
    f.triangle(p(0,2.32),p(1,2.32),[0,3.12,0],tint,fabric);
    f.rod(p(0,2.32),[0,3.12,0],.014,trim,fabric,4);
    f.face(p(0,2.02),p(1,2.02),p(1,2.32),p(0,2.32),tint,fabric);
    f.face(p(0,2.02,1.003),p(1,2.02,1.003),p(1,2.05,1.003),p(0,2.05,1.003),trim,fabric);
    if (words) f.face(p(.25,2.073,1.005),p(.75,2.073,1.005),p(.75,2.292,1.005),p(.25,2.292,1.005),chalk,ink,words);
    if (streamers && k%2) for (let j=0;j<11;j++) {
      const y = 2.03-.12*Math.sin(j*Math.PI/10);
      f.triangle(p((j+.07)/11,y),p((j+.5)/11,y-.19),p((j+.93)/11,y),j%2?tint:trim,fabric);
    }
  }
}

function foldingChair(f, color) {
  for (const x of [-.264,.264]) {
    f.rod([x,-.11,-.24],[x,.58,.22],.014,black);
    f.rod([x,-.11,.24],[x,.58,-.22],.014,black);
    f.rod([x,.37,-.19],[x,.9,-.32],.014,frame);
    f.box(.07,.028,.49,x,.594,-.019,color,fabric);
  }
  f.box(.53,.027,.45,0,.418,0,color,fabric);
  f.face([-.264,.404,-.183],[.264,.404,-.183],[.264,.9,-.32],[-.264,.9,-.32],color,fabric);
  f.box(.53,.024,.035,0,.89,-.317,chalk);
}

function potluck(f) {
  for (const x of [-.63,.63]) for (const z of [-.235,.235]) {
    f.rod([x,-.12,z],[x,.7,-z],.019,black);
  }
  f.box(1.84,.064,.74,0,.71,0,chalk);
  f.box(1.87,.013,.76,0,.746,0,navy,fabric);
  f.box(1.87,.23,.017,0,.63,.38,navy,fabric);
  f.box(1.87,.032,.019,0,.56,.382,maize,fabric);
  // Insulated drinks dispenser with a white lid, tap and handle.
  f.rod([-.64,.75,0],[-.64,1.14,0],.151,0xcb6529,paint,12);
  f.rod([-.64,1.14,0],[-.64,1.19,0],.16,chalk,paint,12);
  f.box(.08,.072,.075,-.64,.824,.17,chalk);
  f.box(.13,.044,.037,-.64,1.2,0,navy);
  for (let i=0;i<6;i++) {
    const x = .493+.113*(i%3), z = -.082+Math.floor(i/3)*.145;
    f.rod([x,.752,z],[x,.88,z],.04,i%2?navy:maize,paint,8,.052);
    f.rod([x,.88,z],[x,.89,z],.053,chalk,paint,8);
  }
  // A platter of rolls and the stack of paper plates beside it.
  f.box(.44,.048,.31,-.106,.783,.02,frame);
  for (const x of [-.246,-.109,.023]) for (const z of [-.052,.08]) {
    f.rod([x,.8,z],[x,.87,z],.065,0xb5682d,fabric,7,.047);
  }
  f.rod([.306,.75,.147],[.306,.819,.147],.12,chalk,paint,12);
}

function cooler(f) {
  f.box(.65,.36,.39,0,.19,0,0x25649a);
  f.box(.681,.079,.423,0,.4,0,chalk);
  f.box(.15,.062,.022,0,.348,.204,black);
  for (const x of [-.33,.33]) f.box(.036,.085,.214,x,.27,0,chalk);
}

function board(f) {
  // A sloped cornhole board, facing the thrower on +Z.
  const h = v=>.197-.186*v;
  for (const x of [-.264,.264]) f.box(.053,.43,.059,x,.068,-.51,timberColor,timber);
  const point = (x,v,k=0)=>[x,h(v)+k,v];
  for (const x of [-.297,.297]) f.rod(point(x,.59,-.028),point(x,-.59,-.028),.035,timberColor,timber,4);
  f.face(point(-.3,.6),point(.3,.6),point(.3,-.6),point(-.3,-.6),navy,fabric);
  f.triangle(point(-.29,.591,.006),point(.29,.591,.006),point(0,-.28,.006),maize);
  f.rod(point(0,-.361),point(0,-.361,.034),.087,maize,paint,12);
  f.rod(point(0,-.361,.024),point(0,-.361,.04),.072,black,paint,12);
  f.box(.137,.042,.13,-.16,h(-.056)+.018,-.056,0x4f7d98,fabric);
}
const timberColor = 0xc4905c;

export function tailgateProps(root, total) {
  const prototypes = new THREE.Group(), model = parkModel(prototypes,[],'Michigan tailgates',256);
  const f = model.frame(0,0,0,0), batches = new Map();
  function lettering(text,w,h,bg,fg) {
    return model.art.tile(w,h,(ctx,W,H)=>{
      ctx.fillStyle = bg;
      ctx.fillRect(0,0,W,H);
      print(ctx,text,W/2,H/2,W*.9,H*.75,fg,'900 80px Arial');
    });
  }
  const go = lettering('G O   B L U E',480,80,'#102845','#ffc928');
  const michigan = lettering('M I C H I G A N',480,80,'#f5c221','#102845');
  const badge = lettering('M',256,176,'#102845','#ffcb05');
  function kit(key,make,copies=1) {
    make();
    model.flush(key);
    const p = prototypes.children.pop();
    const m = new THREE.InstancedMesh(p.geometry,p.material,total*copies);
    m.count = 0;
    m.name = 'Tailgate '+key;
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    batches.set(key,m);
  }
  kit('blue',()=>tent(f,navy,maize,go,true));
  kit('yellow',()=>tent(f,maize,navy,michigan,true));
  kit('white',()=>tent(f,chalk,navy,null,false));
  kit('chair',()=>foldingChair(f,navy),3);
  kit('seat',()=>foldingChair(f,maize),3);
  kit('lunch',()=>potluck(f));
  kit('cooler',()=>cooler(f));
  kit('board',()=>board(f),2);
  kit('flag',()=>{
    f.rod([0,-.26,0],[0,4.79,0],.027,frame);
    f.rod([0,4.79,0],[0,4.87,0],.048,maize);
    for (let i=0;i<6;i++) {
      const p = (u,h)=>[u*1.22,4.73+h-.15*u,.085*Math.sin(u*7.1)+.06*u];
      const [x,y,w,h] = badge;
      f.face(p(i/6,-.8),p((i+1)/6,-.8),p((i+1)/6,0),p(i/6,0),chalk,ink,[x+i*w/6,y,w/6,h]);
    }
  });
  const m = new THREE.Matrix4();
  return {
    begin() { for (const batch of batches.values()) batch.count=0; },
    put({key,x,y,z,yaw}) {
      const mesh = batches.get(key);
      mesh.setMatrixAt(mesh.count++,m.makeRotationY(yaw).setPosition(x,y,z));
    },
    end() {
      for (const batch of batches.values()) {
        batch.visible = batch.count>0;
        if (batch.visible) batch.instanceMatrix.needsUpdate = true;
      }
    }
  };
}
