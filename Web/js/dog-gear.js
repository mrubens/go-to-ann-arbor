// Small, rigid pieces only. Reuse the dog park hardware's vertex-colour
// finish. Each ride needs two meshes, built once on first use.
import { Color, Mesh } from 'three/webgpu';
import { metalwork } from './metalwork.js';

const INK = 0x18232a, EDGE = 0x303d41, TEAL = 0x217979, PIPING = 0x62c1bc;
const ORANGE = 0xec641e, TAPE = 0xede6c8;
const curve = (t,e) => Math.sign(t)*Math.pow(Math.abs(t),e);
function ring(point,n = 20,e = .5) {
  return Array.from({length:n}, (_,i) => {
    const t = i*2*Math.PI/n;
    return point(curve(Math.cos(t),e),curve(Math.sin(t),e));
  });
}

function carrier(b) {
  // +Z is out of the pack, +Y up the rider's back.
  const row = (y,rx,rz,z=.29) => ring((c,s)=>[c*rx,y,z-s*rz]);
  const base = row(-.127,.143,.126), hem = row(-.098,.182,.154);
  const hip = row(-.046,.196,.164), top = row(.223,.209,.181);
  b.cap(base,INK,undefined,true);
  b.skin([base,hem,hip],INK);
  b.skin([hip,row(.122,.196,.177),top],TEAL);
  b.skin([top,row(.236,.21,.182)],PIPING);
  const inner = row(.209,.182,.156);
  b.skin([row(.236,.21,.182),row(.251,.205,.18),row(.257,.193,.166),inner],EDGE);
  b.skin([inner,hem],INK);
  b.cap(hem,INK);
  // Rounded back pad rests against the rider between the two straps.
  const back = row(-.104,.118,.052,.141), shoulder = row(.215,.128,.04,.118);
  b.cap(back,INK,undefined,true);
  b.skin([back,row(-.054,.144,.071,.119),row(.17,.149,.065,.113),shoulder],INK);
  b.cap(shoulder,INK);
  const pocket = (y,w,d) => row(y,w,d,.467);
  b.skin([pocket(-.062,.117,.018),pocket(-.043,.145,.038),
    pocket(.065,.149,.04),pocket(.092,.147,.033)],0x193f46);
  b.skin([pocket(.092,.147,.033),pocket(.1,.151,.036),pocket(.113,.141,.031),pocket(.119,.137,.003)],INK);
  b.box(.038,.012,.004,0,.104,.505,TAPE);
  for (const s of [-1,1]) {
    // Padded shoulder loops and the narrow lower webbing.
    const loop = (y,z,w=.033) => ring((u,v)=>[s*.132+u*w,y+.009*v,z],8);
    const chest = (y,z) => ring((u,v)=>[s*.132+u*.03,y,z-.012*v],8);
    b.skin([loop(.192,.126),loop(.284,.091),loop(.324,.037),loop(.325,-.041),
      loop(.291,-.098),chest(.228,-.118),chest(.143,-.107)],INK);
    const web = (x,y,z) => ring((u,v)=>[s*x+.006*u,y+.019*v,z],8);
    b.skin([web(.132,.157,-.106),web(.148,.11,-.089),web(.155,.064,-.047),
      web(.156,.018,.021),web(.146,-.023,.088),web(.14,-.042,.18)],EDGE);
    b.box(.031,.289,.013,s*.158,.082,.443,INK);
    b.box(.041,.041,.026,s*.158,.135,.446,EDGE);
    b.box(.029,.013,.028,s*.158,.143,.45,TAPE);
    b.box(.024,.071,.017,s*.158,.051,.455,0x293437);
    b.rod([s*.199,.16,.206],[s*.199,.151,.369],.006,PIPING);
    b.rod([s*.195,.061,.192],[s*.195,.054,.38],.005,INK);
  }
}

function goggles(b, frame = 0xdd671f) {
  // Bind-space eye centres. The head transform includes the breed's
  // skull width, wind, glances and the rider's lean.
  b.box(.04,.022,.022,0,.753,.481,INK);
  for (const side of [-1,1]) {
    const lens = (w,h,z) => ring((c,s)=>[side*.055+c*w,.748+s*h+.005*side*c,
      z-.026*side*c-.011*c*c],20,.78);
    const rim = lens(.055,.044,.481);
    b.skin([lens(.052,.041,.451),rim],INK);
    b.skin([rim,lens(.054,.043,.488),lens(.046,.035,.49)],frame);
    b.skin([lens(.046,.035,.49),lens(.044,.033,.493)],INK);
    const glass = lens(.044,.033,.493);
    for (let i=0; i<glass.length; i++) {
      const a = glass[i], p = glass[(i+1)%glass.length];
      b.cap([a,p,[side*.055,.748,.501]],a[1]>.764 ? 0x326175 : a[1]>.739 ? 0x183244 : 0x0b1723);
    }
    b.rod([side*.055-.018,.765,.498+side*.009],[side*.055+.003,.77,.498],.0019,0xafd0d9);
    b.rod([side*.103,.753,.448],[side*.114,.755,.374],.013,INK);
    b.rod([side*.113,.755,.378],[side*.086,.765,.297],.012,INK);
    b.box(.015,.025,.017,side*.112,.755,.41,frame);
  }
}

function mat(b) {
  const rim = (y,w,l) => ring((x,z)=>[x*w*(1+.21*z),y,.875-z*l]);
  const lo = rim(.236,.163,.322), top = rim(.35,.181,.339);
  b.skin([lo,rim(.309,.195,.35),rim(.34,.193,.349),top],INK);
  b.cap(top,0x33414a);
  for(const z of [.595,.659,.723,.787,.851,.915,.979,1.043,1.107,1.171]) {
    const w = .16-(z-.61)*.104;
    b.rod([-w,.35,z],[w,.35,z],.0035,0x4d5c60);
  }
}

// Closed-cell flotation vest with a short grab loop and two belly bands.
// The straps run around the rib cage, clear of the legs and collar.
function vest(b) {
  const rib = (z,w,h) => ring((x,y)=>[w*x,.482+y*h,z],18,.85);
  const tail = rib(-.173,.132,.125), mid = rib(-.04,.144,.159);
  const chest = rib(.135,.16,.186), neck = rib(.235,.143,.16);
  b.skin([rib(-.18,.122,.117),tail,mid,chest,neck,rib(.241,.128,.142)],ORANGE);
  for (const [z,w,h] of [[-.118,.145,.151],[.058,.159,.183]]) {
    b.skin([rib(z-.018,w-.003,h-.003),rib(z,w,h),rib(z+.018,w+.003,h+.003)],INK);
    for (const s of [-1,1]) b.box(.019,.04,.046,s*w,.488,z,EDGE);
  }
  for (const side of [-1,1]) {
    b.rod([side*.091,.594,-.11],[side*.109,.624,.134],.009,TAPE);
    b.rod([side*.109,.624,.134],[side*.096,.613,.193],.009,TAPE);
  }
  b.rod([0,.614,-.088],[0,.692,-.046],.011,INK);
  b.rod([0,.692,-.046],[0,.697,.041],.012,INK);
  b.rod([0,.697,.041],[0,.643,.091],.011,INK);
}

// Two webbing bands, a padded saddle and bright risers over the
// shoulder blades. The shrouds meet the two loops on the saddle.
function harness(b) {
  const band = (z,w,h) => ring((x,y)=>[w*x,.485+h*y,z],18,.85);
  for (const [z,w,h] of [[-.092,.144,.155],[.134,.162,.188]]) {
    b.skin([band(z-.026,w-.005,h-.008),band(z-.02,w,h),band(z+.02,w,h),band(z+.026,w-.005,h-.008)],INK);
    for (const s of [-1,1]) b.box(.011,.042,.052,s*w,.49,z,EDGE);
  }
  const row = (y,w,l) => ring((x,z)=>[x*w,y,.017-z*l]);
  const top = row(.708,.087,.11);
  b.skin([row(.58,.12,.15),row(.669,.133,.133),top],TEAL);
  b.cap(top,EDGE);
  for (const s of [-1,1]) {
    b.rod([s*.125,.607,-.101],[s*.084,.71,.017],.014,ORANGE);
    b.rod([s*.084,.71,.017],[s*.133,.628,.142],.014,ORANGE);
    b.box(.024,.023,.038,s*.084,.719,.017,TAPE);
  }
}

export function dogGear(scene,material,mode) {
  function piece(build,name) {
    const b = metalwork();
    build(b);
    const m = new Mesh(b.geometry(),material);
    // The pocket faces out behind the rider. The dog uses chest-forward axes.
    if (build === carrier) m.geometry.rotateY(Math.PI);
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    m.visible = m.matrixAutoUpdate = false;
    scene.add(m);
    return m;
  }
  if (mode === 'helicopter') return { base:piece(harness,'Dog parachute harness') };
  return mode === 'kayak' ? { base:piece(mat,'Kayak pad'), wear:piece(vest,'Dog life jacket') }
    : { base:piece(carrier,'Dog carrier'), wear:piece(goggles,'Dog goggles') };
}

// Extra pieces for the family dog, in the same bind space as the
// riding goggles. The head matrix already includes the skull width.
function glasses(b,frame,shades) {
  const w = shades ? .046 : .037, h = shades ? .033 : .035;
  for (const side of [-1,1]) {
    const lens = (inset,z) => ring((c,s)=>[side*.055+c*(w-inset),.746+s*(h-inset)+.003*c*side,
      z-.016*side*c-.008*c*c+.012],28,shades ? .57 : 1);
    const rim = .0055, front = lens(0,.488), inner = lens(rim,.489);
    b.skin([lens(0,.481),front,inner,lens(rim,.48),lens(0,.481)],frame);
    if (shades) {
      const glass = lens(.004,.487);
      for (let i=0;i<glass.length;i++) {
        const p = glass[i];
        b.cap([p,glass[(i+1)%glass.length],[side*.055,.746,.505]],p[1]>.763 ? 0x374958 : 0x131e2a);
      }
      b.rod([side*.055-.018,.759,.507+side*.006],[side*.055,.765,.505],.0016,0x9eb7c7);
    }
    b.rod([side*(.055+w-.003),.751,.477],[side*.119,.754,.395],.0046,frame);
    b.rod([side*.119,.754,.395],[side*.111,.744,.35],.0044,INK);
    b.rod([side*(.055-w+.002),.75,.508],[0,.755,.514],.004,frame);
  }
}

function helmet(b,paint,curly) {
  // The shell rises over the brow and dips at the nape. Leave the
  // sides open for ear motion, with a deeper crown over curly coats.
  const row = (y,w,l) => ring((x,z)=>[x*w,y+z*.018+(curly ? .023 : 0),.353+z*l],32,.9);
  const band = row(.785,.126,.137);
  b.skin([row(.786,.10,.10),row(.771,.117,.128),row(.775,.126,.136),band],INK,undefined,true,true);
  const crown = [band,row(.79,.13,.141),row(.81,.131,.142),row(.834,.119,.134),
    row(.854,.099,.116),row(.871,.067,.082),row(.878,.034,.048),row(.88,.005,.009)];
  b.skin(crown,paint,undefined,true,true);
  b.cap(crown.at(-1),paint,undefined,true);
  // Recessed dark slots and a fine reflective strip at the back.
  for (const side of [-1,1]) {
    for (const k of [2,5,9,13]) {
      const slit = [2,3,4,5].map(i=>{
        const p = crown[i][(8+side*k+32)%32];
        return [p[0]*.98,p[1]-.002,p[2]-.003*Math.sign(p[2]-.353)];
      });
      for (let i=0;i<3;i++) b.rod(slit[i],slit[i+1],i ? .007 : .003,INK,undefined,8,i===2 ? .003 : .007);
    }
    // Route the webbing around the cheeks before it turns under the jaw.
    const w = side*(curly ? 1.09 : 1), strap = [w*.105,.663,.383];
    for (const z of [.317,.425]) {
      const cheek = [w*.119,.715,z];
      b.rod([side*.115,.788,z],cheek,.006,INK);
      b.rod(cheek,strap,.006,INK);
    }
    b.rod(strap,[w*.079,.635,.386],.007,INK);
    b.rod([w*.079,.635,.386],[w*.035,.609,.39],.006,INK);
    b.rod([side*.042,.795,.214],[side*.006,.795,.209],.004,TAPE);
  }
}

// A saddle cut leaves the shoulders and hips free to stride. The ribs
// run from rump to collar, with a deeper curve over the chest. Each
// outer layer, its edging and fastenings share a single geometry.
function jacket(b, style, paint, curly) {
  const rain = style === 'rain', fleece = style === 'fleece';
  const cloth = { rough: rain ? .33 : fleece ? .94 : .61, metal: 0 };
  const binding = fleece ? 0xe9d9bc : INK;
  const ease = t => t*t*(3-2*t);
  const point = (t,u,lift=0) => {
    const mid = Math.sin(Math.PI*t), front = ease(t);
    const ends = Math.abs(t-.5)*2;
    const sweep = .04 + mid*mid*.54 - .18*ends*ends;
    const angle = u*(Math.PI+2*sweep)-sweep;
    const x = Math.cos(angle), y = Math.sin(angle);
    const loft = (curly ? .027 : 0) + (rain ? .004 : fleece ? .001 : .012) + lift;
    const w = .147 + .014*front - .015*mid*mid - .027*front**5 + loft;
    const h = .132 + .037*front - .012*mid*mid + loft;
    return [w*curve(x,.91),.482+h*curve(y,.9),-.238 + .485*t + (.042-.136*front)*y*y];
  };
  // Bring the hood and each baffle down to the binding. Otherwise
  // their open ends are visible beyond the shoulders from the front.
  const row = (t,lift=0) => Array.from({length:25},(_,i) => {
    const inset = Math.min(1,i/4,(24-i)/4);
    return point(t,i/24,lift>.004 ? .003+(lift-.003)*ease(inset) : lift);
  });
  const panel = (rows,color) => b.skin(rows,color,cloth,false);
  const seam = (t,rise,shade) => panel([row(t-.008,rise),row(t,rise+.002),row(t+.008,rise)],shade);
  if (rain || fleece) {
    panel(Array.from({length:17},(_,i)=>row(i/16)),paint);
    if (rain) {
      // Reflective stripe and folded rain hood between the shoulders.
      panel([row(.137,.002),row(.185,.002)],TAPE);
      panel([row(.784,.001),row(.84,.02),row(.918,.027),row(.972,.02),row(.987,.002)],paint);
      seam(.964,.021,INK);
    } else {
      // Two-tone fleece with a shearling collar.
      panel([row(.904,.003),row(.938,.015),row(.985,.013),row(1,.003)],binding);
      seam(.31,.001,binding);
    }
  } else {
    // Quilted baffles dip to the stitching and swell between seams.
    for (let i=0; i<6; i++) {
      panel([row(i/6),row((i+.15)/6,.009),row((i+.5)/6,.014),
        row((i+.85)/6,.009),row((i+1)/6)],paint);
    }
  }
  // A dark lining and turned-in ends keep the shell closed when
  // viewed down the neck or up from underneath a jumping dog.
  b.skin(Array.from({length:13},(_,i)=>row(i/12,-.004)),EDGE,cloth,false,true);
  panel([row(.024,-.069),row(0,-.006),row(0,.002),row(.017,.004)],binding);
  panel([row(.98,.004),row(1,.004),row(1,-.008),row(.986,-.071)],binding);
  for (const side of [0,1]) {
    const hem = Array.from({length:25},(_,i) => {
      const t = i/24;
      return [point(t,.023, .002),point(t,-.002,.003),point(t,-.004,-.003),point(t,.011,-.021)]
        .map(p => side ? [-p[0],p[1],p[2]] : p);
    });
    b.skin(hem,binding,cloth,false,!side);
  }
  // Webbing cinch under the belly, with a buckle on each side.
  const belt = t => {
    const strap = row(t,rain || fleece ? .004 : .018);
    const z = -.238+.485*t, h = curly ? .022 : 0;
    const half = [[.107,.403],[.074,.361],[.04,.345],[0,.34]];
    for (let i=0; i<7; i++) {
      const [x,y] = half[Math.min(i,6-i)];
      strap.push([Math.sign(i-3)*(x+h),y-h,z]);
    }
    return strap;
  };
  const web = [belt(.435),belt(.512)];
  b.skin(web,INK,cloth);
  b.skin(web,INK,cloth,true,true);
  const width = web[0][3][0];
  for (const s of [-1,1]) {
    b.box(.016,.046,.052,s*width,.49,-.008,EDGE);
    b.box(.006,.018,.031,s*(width+.009),.49,-.008,TAPE);
  }
}

const dye = new Color();
export class DogAccessories {
  constructor(scene,material) {
    this.scene = scene;
    this.material = material;
    this.pieces = new Map();
  }

  // Cache by shape only. Live colour edits rewrite the painted vertices
  // on the selected piece, without rebuilding a model or material.
  piece(id,hex,style=null,curly=false) {
    let m = this.pieces.get(id);
    if (!m) {
      const b = metalwork(), slot = 0xff00ff;
      if (style) jacket(b,style,slot,curly);
      else if (id === 'goggles') goggles(b,slot);
      else if (id === 'round' || id === 'shades') glasses(b,slot,id==='shades');
      else helmet(b,slot,id==='curlyHelmet');
      const geo = b.geometry(), col = geo.attributes.color;
      m = new Mesh(geo,this.material);
      m.userData.paint = [];
      for (let i=0;i<col.count;i++) if (col.getX(i)===1 && col.getY(i)===0 && col.getZ(i)===1) m.userData.paint.push(i);
      m.name = 'Dog-'+id;
      m.matrixAutoUpdate = m.visible = false;
      m.castShadow = m.receiveShadow = true;
      this.scene.add(m);
      this.pieces.set(id,m);
    }
    if (m.userData.hex !== hex) {
      const col = m.geometry.attributes.color;
      dye.setHex(hex);
      for (const i of m.userData.paint) col.setXYZ(i,dye.r,dye.g,dye.b);
      col.needsUpdate = true;
      m.userData.hex = hex;
    }
    return m;
  }

  dress(b) {
    this.hide();
    this.coat = b.jacket && b.jacket !== 'none'
      ? this.piece(b.jacket+(b.curly ? '-curly' : ''),b.jacketColor,b.jacket,b.curly) : null;
    this.shell = b.helmet && b.helmet !== 'none' ? this.piece(b.curly ? 'curlyHelmet' : 'helmet',b.helmetColor) : null;
    this.eyes = b.eyewear && b.eyewear !== 'none' ? this.piece(b.eyewear === 'ride' ? 'goggles' : b.eyewear,b.frameColor) : null;
    this.rideHelmet = b.helmet === 'ride';
    this.rideGlasses = b.eyewear === 'ride';
  }

  hide() {
    if (this.coat) this.coat.visible = false;
    if (this.shell) this.shell.visible = false;
    if (this.eyes) this.eyes.visible = false;
  }

  place(d,riding,biking = riding) {
    // Give the carrier, life vest and parachute harness room. A car
    // passenger keeps the jacket on in the car's coordinate system.
    if (this.coat) {
      const ride = d.play?.ride;
      if (ride?.mode) this.coat.visible = false;
      else this.show(this.coat,d.torso,ride?.matrix);
    }
    if (this.shell && (!this.rideHelmet || riding)) this.show(this.shell,d.head);
    else if (this.shell) this.shell.visible = false;
    if (this.eyes && (!this.rideGlasses || biking)) this.show(this.eyes,d.head);
    else if (this.eyes) this.eyes.visible = false;
  }

  show(m,matrix,parent) {
    if (parent) m.matrix.multiplyMatrices(parent,matrix);
    else m.matrix.copy(matrix);
    m.updateMatrixWorld(true);
    m.visible = true;
  }

  dispose() {
    for (const m of this.pieces.values()) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    this.pieces.clear();
  }
}
