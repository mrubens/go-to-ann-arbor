// Cobblestone Farm at the Packard entrance to Buhr.
// https://www.a2gov.org/parks-and-recreation/parks-and-places/cobblestone-farm/
// https://www.a2gov.org/media/3j3jpgwk/ann-arbor-design-guidelines-12-13-12-small.pdf#page=28
import { brick, ink, timber, windowPane, stone } from './park-model.js';
import { approach, both, boulder } from './park-play-tools.js';

const cream=0xe9e1c7, slate=0x565557, taupe=0xb8a586, pine=0x264737, iron=0x454040;
const full={thin:false,underCanopy:false};

function roof(r,w,d,h,rise,gable,tint=slate,finish=timber) {
  const a=w/2,b=d/2;
  for(const s of both) {
    const x=s*a,v=s*(b+.27);
    r.triangle([x,h,-b],[x,h,b],[x,h+rise,0],gable,finish);
    r.face([-a-.24,h-.13,v],[a+.24,h-.13,v],[a+.24,h+rise,0],[-a-.24,h+rise,0],tint);
    r.box(w+.55,.16,.099,0,h-.173,v,gable,timber);
    for (const k of both) r.rod([x+.22*s,h-.153,k*(b+.28)],[x+.22*s,h+rise,0],.106,gable,timber,4);
    // Step the two sloping faces for landings, leaving the eaves clear.
    for(let k=0;k<4;k++) r.solid(0,s*b*(k+.5)/4,w,b/4,h-.2,h+rise*(1-(k+.5)/4),full);
  }
  r.box(w+.57,.12,.23,0,h+rise,0,tint);
}

// Stagger individual fieldstones in pale beds of mortar. Draw once
// into the shared atlas so the rows survive at pedestrian distance.
function cobbles(site) {
  return site.art.tile(512,384,(g,w,h)=>{
    let seed=1844;
    const rand=()=> (seed=seed*48271%2147483647)/2147483647;
    g.fillStyle='#b6ab97';g.fillRect(0,0,w,h);
    for(let j=0;j<23;j++) {
      const dy=h/23, y=(j+.5)*dy;
      for(let x=j%2?-10:0;x<w;) {
        const dx=14+rand()*14,b=dy*(.34+rand()*.117);
        g.beginPath();
        g.ellipse(x+dx/2,y,dx*.47,b,(rand()-.5)*.22,0,Math.PI*2);
        g.fillStyle=['#786352','#98856c','#756d61','#6e6457','#917660','#8b8478','#655c50'][Math.floor(rand()*7)];
        g.fill();
        g.strokeStyle='#544e406a';g.lineWidth=1.2;g.stroke();
        g.fillStyle='#ece1ce4a';g.fillRect(x+dx*.22,y-b*.78,dx*.44,1.73);
        x+=dx;
      }
    }
  });
}

function sash(r,x,z,y,shutters=false) {
  const k=Math.sign(z);
  r.box(1.066,1.94,.1,x,y,z+k*.045,cream,timber);
  r.box(.92,1.75,.06,x,y,z+k*.105,0x324241,windowPane);
  for(const t of both) {
    r.box(1.25,.14,.215,x,y+t*.968,z+.087*k,cream,stone);
    r.box(.029,1.78,.034,x+t*.155,y,z+.15*k,cream);
    if(shutters) {
      const u=x+t*.776;
      r.box(.38,1.893,.072,u,y,z+.098*k,pine,timber);
      for(let j=-1;j<=1;j++) r.box(.4,.048,.033,u,y+j*.772,z+.144*k,0x365443,timber);
    }
  }
  for(let j=-2;j<=2;j++) r.box(.98,j?.027:.056,.032,x,y+j*.292,z+.15*k,cream);
}

function farmhouse(site,original) {
  // The Ticknor-Campbell House faces Packard. Keep the five bays and
  // the matching chimneys separate from the long, lower kitchen wing.
  const r=site.frame(3120.98,3827.59,-.024), w=13.72,d=11.05,h=6.74;
  const {box,face,solid}=r;
  const tile=cobbles(site);
  box(w-.12,h+1,d-.12,0,(h-1)/2,0,taupe,stone);
  solid(0,0,w,d,-.96,h,{...full,replaces:original});
  for(const side of both) {
    const x=side*w/2,z=side*d/2;
    for(const strip of [-1,0]) for(const y of [-.51,3.12]) {
      const a=strip*w/2,b=a+w/2;
      face([a,y,z],[b,y,z],[b,y+3.63,z],[a,y+3.63,z],taupe,ink,tile);
      const i=strip*d/2,j=i+d/2;
      face([x,y,i],[x,y,j],[x,y+3.63,j],[x,y+3.63,i],taupe,ink,tile);
    }
    for(const k of both) {
      for (let j=-1;j<16;j++) {
        const l=j%2?.56:.338;
        box(l,.414,.352,x-side*(l/2-.039),j*.425+.15,k*(d/2-.146),j%2?0xab997f:0xa0907b,stone);
      }
    }
    box(.6,3,.9,x-side*1.14,8.11,0,0x985941,brick);
    box(.69,.16,1, x-side*1.14,9.58,0,0x86634a,stone);
    box(w+.22,.34,.226,0,h-.27,z,cream,timber);
    for(const y of [1.98,4.97]) for(const u of [2.82,5.13]) sash(r,u*side,d/2,y,true);
    const end=site.frame(r.x,r.z,r.a-Math.PI/2,r.y);
    for(const y of [1.98,4.97]) for(const u of [-2.45,2.45]) sash(end,u,x,y);
  }
  roof(r,w,d,h,2.18,cream);
  sash(r,0,d/2,4.97);
  // Pilasters, sidelights and the recessed blue-green door.
  const z=d/2;
  box(2.71,3.21,.29,0,1.85,z+.151,cream,timber);
  box(1.08,2.39,.054,0,1.62,z+.319,0x244754,timber);
  for(const s of both) {
    for(const j of [.94,1.84,2.49]) box(.385,j===2.49?.31:.72,.053,s*.235,j,z+.361,0x315360,timber);
    box(.324,1.91,.04,s*.83,1.877,z+.311,0x263e48,windowPane);
    for(const j of [1.46,2.17]) box(.338,.045,.03,s*.83,j,z+.351,cream);
    box(.261,2.9,.31,s*1.19,1.86,z+.371,cream,timber);
  }
  box(2.91,.24,.68,0,3.42,z+.32,cream,timber);
  for(let j=0;j<3;j++) {
    const v=z+.637+.3*j,y=.45-.168*j;
    box(2.97,.26,.31,0,y-.13,v,0x898178,stone);
  }
  r.walk(7.5,(u,v)=>Math.abs(u)<1.49&&v>=z+.43&&v<=z+1.4?.45-.168*Math.max(0,Math.floor((v-z-.487)/.3)):-Infinity);

  const k=site.frame(3117.5,3811.35,-Math.PI/2-.027);
  k.box(21.2,4.44,8.03,0,1.606,-.03,0xd9d1b9,timber);
  k.solid(0,0,21.2,8,-1,3.84,full);
  roof(k,21.22,8.04,3.84,2.25,cream);
  for (const i of [-8.63,-5.17,1,4.1,7.68]) sash(k,i,4,1.54);
  for (const i of [-7.6,-3.6,.5,5,8]) sash(k,i,-4.06,1.63);
  k.box(1.46,2.45,.16,-1.44,1.21,4.08,pine,timber);
  k.box(.6,2.63,.76,-5.3,5.38,0,0x955637,brick);
  k.face([-10.4,2.74,6.05],[9.13,2.74,6.05],[9.13,3.56,3.93],[-10.4,3.56,3.93],slate);
  k.box(19.57,.177,.143,-.63,2.66,6,cream);
  for(let i=0;i<7;i++) {
    const u=-9.94+3.11*i;
    k.box(.176,3.05,.176,u,1.19,5.87,cream,timber);
    k.solid(u,5.87,.184,.184,-.42,2.77);
  }
  k.pad(19.57,2.08,0xb6ab92,-.63,5);
  site.flush('Ticknor-Campbell House',470);
}

// Timber-framed barn with the raised hall door on the hill and a
// lower side entrance facing the drive. The north end is downslope.
function barn(site,original,pv) {
  const r=site.frame(3153.25,3767,-Math.PI/2);
  const {box,solid,rod,face}=r;
  const board=0x60513f, band=0x3d3933, h=7.76;
  const plank=i=>[0x645544,0x5a4e41,0x534940,0x61503e,0x68594a][(i*17+3)%5];
  box(22,9.11,13.5,0,h-4.555,0,band,timber);
  solid(0,0,22,13.5,-1.5,h,{...full,replaces:original});
  for(const s of both) {
    for(let j=0;j<78;j++) {
      const u=-11+22*(j+.5)/78;
      box(.274,8.32,.089,u,h-4.16,s*6.77,plank(j),timber);
    }
    for(let j=0;j<48;j++) {
      const v=-6.75+13.5*(j+.5)/48;
      const y=h+4.41*(1-Math.abs(v)/6.75);
      box(.074,y+.56,.269,s*11.022,(y-.56)/2,v,plank(47-j),timber);
    }
    for(const v of [-6.39,6.39]) box(.15,8.32,.16,s*11.07,h-4.16,v,band,timber);
    box(.15,.16,12.78,s*11.06,h-.42,0,band,timber);
    box(.17,1.37,1.01,s*11.077,9.57,0,band,timber);
    for(let j=-4;j<=4;j++) box(.077,.061,.89,s*11.186,9.57+j*.14,0,0x776859,timber);
    for(const u of [-8.66,-5.7,5.7,8.66]) {
      box(.864,1.23,.123,u,4.69,s*6.834,band,timber);
      box(.719,1.081,.067,u,4.69,s*6.921,0x38454e,windowPane);
      box(.031,1.042,.04,u,4.69,s*6.973,board);
      box(.725,.032,.039,u,4.69,s*6.972,board);
    }
  }
  roof(r,22,13.5,h,4.54,band,0x7e8183);
  for(const side of both) for(let j=0;j<3;j++) for(let i=0;i<18;i++) {
    if(side<0 && j===2 && (i===13||i===14)) continue;
    const p=(m,t)=>[-10.08+1.12*i+m,h+4.685-.665*(.25+2.08*j+t),side*(.25+2.08*j+t)];
    face(p(0,2.06),p(1.11,2.06),p(1.11,0),p(0,0),iron,ink,pv);
  }
  // Double doors and the bank ramp. Retain the gap by the flower beds.
  const hall=2.61;
  for(const v of both) {
    box(.118,2.79,1.37,-11.095,hall+1.395,v*.703,board,timber);
    for(const b of [hall+.1,hall+2.69]) box(.099,.135,1.384,-11.185,b,v*.7,band,timber);
    rod([-11.19,hall+.19,v*1.34],[-11.19,hall+2.57,v*.09],.086,band,timber,4);
    box(.121,3.12,.14,-11.18,hall+1.43,v*1.49,band);
  }
  box(.26,.185,3.25,-11.16,hall+2.91,0,band,timber);
  approach(r,-11.09,0,-4.92,2.48,hall,board);
  // Bodies have width. Let a paw touch the next support before its
  // centre reaches the board above it. The flanks and rails stay solid.
  const foot=r.level(-16.01,0)+.044;
  const stepOn=(x,z,y,mode,step)=>mode==='person' && Math.abs(x-r.x)<1.24 &&
    y+step>=r.y+hall+(foot-hall)*Math.min(1,Math.max(0,(z-r.z-11.09)/4.92));
  for(let i=0;i<6;i++) {
    const a=-(11.09+.82*(i+.5)),y=hall+(foot-hall)*(i+.5)/6;
    box(.82,y+.32,2.37,a,y/2-.17,0,board,timber);
    solid(a,0,.82,2.37,-.21,y-.16,{stepOn});
  }
  // Shed roof over the lower doors.
  face([-2.5,2.94,8.93],[2.5,2.94,8.93],[2.5,3.72,6.79],[-2.5,3.72,6.79],0x695e50);
  box(5.17,.167,.195,0,2.87,8.9,band,timber);
  for(const s of both) {
    const u=s*2.21;
    box(.19,3.63,.19,u,1,8.66,band,timber);
    solid(u,8.66,.21,.21,-.92,2.86);
    rod([u,2.04,8.66],[u,3.55,6.97],.096,board,timber,4);
    box(1.09,2.86,.17,s*.565,.88,6.88,board,timber);
    box(.915,1.22,.056,s*.565,1.49,6.995,0x263848,windowPane);
    box(.055,.402,.092,s*.22,1.04,7.067,0xab9977);
  }
  const sign=site.plaque('COBBLESTONE FARM',288,76,'#373e30','#f0dfb8');
  face([-1.43,2.383,6.87],[1.43,2.383,6.87],[1.43,2.99,6.87],[-1.43,2.99,6.87],board,ink,sign);
  r.path([[-16.02,0],[-19.22,0],[-24,.38],[-27,1.71]],4.09,0xb8a789);
  r.path([[0,6.63],[0,10.4],[-3,11.94],[-11,12.03],[-27,9]],2.2,0xc8bdaa);
  r.path([[-11.16,2.24],[-10.53,7.44],[-9.7,11.08]],1.28,0xb7a483);
  for(const s of both) for(let j=0;j<10;j++) {
    const x=-11.44-j*.626,v=s*(2.28+j*.546+Math.sin(j*2)*.31);
    boulder(site,r,x,v,.39+.12*Math.sin(j*8.2),.36+.18*Math.sin(j*2),j);
  }
  site.flush('timber barn',500);
}

function paddock(site,original) {
  const r=site.frame(3121.5,3758);
  r.box(7,4.72,9,0,1.66,0,0x805542,timber);
  r.solid(0,0,7,9,-.8,4.03,{...full,replaces:original});
  roof(r,7,9,4.02,2.2,0x784e3e,0x836353);
  for (const side of both) {
    r.box(1.77,2.7,.12,side*1.72,1.25,4.543,0x50382e,timber);
    r.box(1.59,1.08,.08,side*1.72,1.97,4.634,0x201f1a);
    for(const j of both) r.rod([side*1.72-.72*j,.18,4.65],[side*1.72+.72*j,1.33,4.65],.052,0xc0aa8a,timber,4);
  }
  const rail=(x,z,length,a=0)=>{
    const f=site.frame(x,z,a),n=Math.ceil(length/2.15);
    for(let i=0;i<=n;i++) {
      const u=length*(i/n-.5),v=u-length/n, y=f.level(u,0);
      f.box(.146,1.44,.146,u,y+.594,0,0x655443,timber);
      if(i) {
        const start=f.level(v,0);
        for(const h of [.34,.7,1.08]) f.rod([u,y+h,0],[v,start+h,0],.067,0x806b54,timber,4);
        f.solid((u+v)/2,0,length/n,.14,Math.min(start,y)-.119,Math.max(start,y)+1.11);
      }
    }
  };
  rail(3115.3,3750.05,21.1);
  rail(3129.94,3750.05,2.12);
  rail(3104.75,3760,19.9,Math.PI/2);
  rail(3131,3760,19.9,Math.PI/2);
  rail(3111.17,3769.95,12.84);
  rail(3125.68,3769.95,10.63);
  site.flush('farm paddock',316);
}

export function cobblestoneFarm(site,surveyed,pv) {
  farmhouse(site,surveyed(3120,3825));
  barn(site,surveyed(3153,3767),pv);
  paddock(site,surveyed(3122,3758));
}
