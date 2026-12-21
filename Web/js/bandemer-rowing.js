// West bank of Argo Pond. The Beal Community Boathouse is north
// of the Michigan boathouse. Pioneer has the north bay at Beal.
// https://pioneercrew.org/about/directions/
// https://michiganrowing.org/more/facilities/
// Orient both buildings to the long sides in the city footprint survey.
import { REAL_BUILDINGS } from './building-geodata.js';
import { ink, paint, stone, timber, windowPane } from './park-model.js';

const metal={rough:.49,metal:.39};
const side=[-1,1], chalk=0xe4e1d2, iron=0x333833, zinc=0xbcc2c2;
const navy=0x183554, evergreen=0x204e41, maize=0xffca16;
const apron=0xa69c86;

function shed(site,original,michigan,sign,bays) {
  const {cx,cz,height,polygons}=original;
  const [a,b,c]=polygons[0].outer;
  const angle=Math.atan2(b.x-a.x,a.z-b.z);
  const w=Math.hypot(c.x-b.x,c.z-b.z)/2, d=Math.hypot(a.x-b.x,a.z-b.z)/2;
  const r=site.frame(cx,cz,angle);
  const color=michigan ? navy : evergreen, wall=michigan ? 0xe1e1d8 : 0xd9d3bd;
  const roof=michigan ? 0xadb4af : 0x434747;
  const h=height-(michigan ? 1.26 : 1.65);
  r.box(w*2,h+1.6,d*2,0,(h-1.6)/2,0,wall,timber);
  r.box(w*2+.09,1.62,d*2+.09,0,-.56,0,0x999482,stone);
  r.solid(0,0,2*w,2*d,-1.65,height,{thin:false,underCanopy:false,replaces:original});
  r.box(.27,.108,2*d+.66,0,height,0,roof);
  for (const s of side) {
    const edge=s*(w+.33), end=s*(d+.31);
    r.face([edge,h-.085,end],[edge,h-.085,-end],[0,height,-end],[0,height,end],roof,metal);
    r.triangle([-w,h,s*d],[w,h,s*d],[0,height,s*d],wall,timber);
    r.box(.13,.19,2*d+.76,edge,h-.157,0,color);
    for (const t of side) {
      r.rod([edge,h-.135,t*end],[0,height,t*end],.093,color,paint,5);
      r.box(.135,h+.44,.164,s*w,h/2-.22,t*d,color);
      r.rod([s*(w+.075),h-.11,t*(d-.3)],[s*(w+.075),-.66,t*(d-.3)],.068,zinc,metal);
    }
    for (let k=-Math.floor(d); k<=d; k++) {
      r.rod([edge,h-.077,k],[0,height+.016,k],.017,roof,metal,4);
      r.box(.039,h-.24,.057,s*w,h/2+.12,k,wall,timber);
    }
    for (let k=-d+2;k<d-1.3;k+=3.5) {
      const u=s*(w+.04);
      r.box(.099,.77,2.13,u,h-.84,k,color);
      r.box(.058,.57,1.93,u+s*.046,h-.84,k,0x526272,windowPane);
      r.box(.044,.66,.05,u+s*.085,h-.84,k,wall);
    }

    // A plaque over the boat doors at either end. The apron and the
    // foot of each roll-up door meet the local slope independently.
    r.pad(w*2+.5,3.75,apron,0,s*(d+1.8));
    const label=(u,y,dz,width,tall,tile)=>{
      const p=(i,j)=>[u+i*s*width/2,y+j*tall/2,s*(d+dz)];
      r.face(p(-1,-1),p(1,-1),p(1,1),p(-1,1),0xffffff,ink,tile);
    };
    label(0,h+.386,.077,6.21,.686,sign);
    const top=h-.53;
    for (const t of side) {
      const u=t*w*.455, z=s*(d+.071), bottom=r.level(u,s*d)-.14;
      const span=w*.782, center=(top+bottom)/2;
      r.box(span+.3,top-bottom+.22,.16,u,center,z,color);
      r.box(span,top-bottom,.073,u,center,z+s*.097,0xb1b4ae);
      for(let i=0;i<7;i++) {
        const row=bottom+(top-bottom)*(i+.5)/7;
        r.box(span-.04,(top-bottom)/7-.019,.042,u,row,z+s*.148,chalk);
        if (i===4) for(let j=-2;j<=2;j++) {
          const x=u+j*span*.184;
          r.box(span*.172,.289,.054,x,row,z+s*.157,0x3b4244);
          r.box(span*.162,.234,.026,x,row,z+s*.181,0x415362,windowPane);
        }
      }
      r.box(.37,.055,.107,u,bottom+.85,z+s*.17,iron,metal);
      for(const e of side) {
        const x=u+e*(span/2+.16);
        r.rod([x,-1,s*(d+.61)],[x,r.level(x,s*(d+.61))+.78,s*(d+.61)],.073,maize);
      }
      if(bays) label(u,h-.215,.082,2.04,.304,s<0 ? bays.north : t<0 ? bays.club : bays.huron);
    }
    r.box(.88,.107,.32,0,h-.36,s*(d+.147),iron);
    r.box(.71,.054,.185,0,h-.429,s*(d+.18),chalk);
  }
  site.flush(michigan ? 'Michigan boathouse' : 'Beal Community Boathouse',450);
}

// An eight on slings, with an open cockpit, sliding seats and the
// alternating outriggers of a sweep shell. Storage shells rest keel up.
function shell(site,r,u,y,v,length,tint,up) {
  const p=(x,h,z)=>r.point(u+x,y+(up?h:-h),v+z);
  const hull=[];
  for (let i=-10;i<=10;i++) {
    const s=i/10, z=s*length/2;
    const width=.028+.263*(1-Math.abs(s)**2.63);
    const keel=-.22+.154*s*s;
    hull.push([p(-width,0,z),p(-width*.86,keel*.56,z),p(-width*.45,keel*.94,z),p(0,keel,z),
      p(width*.45,keel*.94,z),p(width*.86,keel*.56,z),p(width,0,z)]);
  }
  site.b.skin(hull,tint,paint,false);
  site.b.cap(hull[0],tint,paint);
  site.b.cap(hull.at(-1),tint,paint);
  for(let i=1;i<hull.length;i++) {
    const a=hull[i-1],b=hull[i];
    site.b.face(a[0],a[6],b[6],b[0],up&&i>4&&i<=16 ? 0x424848 : tint,paint);
  }
  for(const s of side) for(let i=1;i<hull.length;i++) {
    const k=s>0?6:0;
    site.b.rod(hull[i-1][k],hull[i][k],.013,iron,metal,4,.013,false);
  }
  if(!up) return;
  for(let i=0;i<8;i++) {
    const z=(i-3.5)*1.31, t=i%2 ? 1 : -1;
    r.box(.317,.071,.178,u,y+.042,v+z,0x23282c);
    for(const s of side) {
      r.box(.018,.023,.724,u+s*.102,y+.011,v+z+.19,zinc,metal);
      site.b.rod(p(t*.19,0,z+s*.39),p(t*.86,.075,z),.016,zinc,metal,5);
    }
    r.box(.076,.091,.062,u+t*.858,y+.11,v+z,iron);
  }
}

function yard(site,x,z,a,color,practice) {
  const r=site.frame(x,z,a);
  r.circle(0,0,1.63,0x867953,.012,0,5.35,a=>.94+.06*Math.cos(7*a+z));
  const levels=practice ? [.93] : [.58,1.09,1.6];
  for (const t of side) {
    const v=t*4.78;
    for(const s of side) {
      const u=s*.411;
      r.box(.074,levels.at(-1)+.71,.085,u,levels.at(-1)/2-.176,v,iron,metal);
      r.box(.091,.082,1.15,u,r.level(u,v)+.044,v,iron,metal);
    }
    for(const y of levels) {
      r.box(.98,.065,.088,0,y-(practice ? .259 : .036),v,zinc,metal);
    }
  }
  for (const [i,y] of levels.entries()) shell(site,r,0,y,0,17.35,[color,chalk,maize][i],practice);
  r.solid(0,0,.81,16.74,-.2,levels.at(-1)+.23);
}

function oars(site) {
  // Cohorts of sweep oars stored upright in a low rack by the bay.
  const r=site.frame(295,-1878,.204);
  for (const s of side) {
    r.box(.09,1.91,.09,1.35*s,.85,0,iron,metal);
    r.box(.104,.08,.94,1.35*s,.046,0,iron,metal);
  }
  for(const y of [.17,1.68]) r.box(2.74,.08,.17,0,y,0,0x946543,timber);
  for(let i=0;i<8;i++) {
    const x=(i-3.5)*.325;
    const top=i%2 ? 3.48 : 3.53;
    r.rod([x,.2,.15],[x,top-.49,.15],.024,iron,metal,6);
    r.rod([x,.17,.15],[x,.58,.15],.028,0xbe8653,timber,6);
    r.rod([x,.97,.15],[x,1.43,.15],.033,maize);
    const p=(u,y)=>[x+u,top+y,.15];
    r.face(p(-.056,-.59),p(.067,-.59),p(.129,-.14),p(-.144,-.14),i<4?navy:evergreen);
    r.face(p(-.144,-.14),p(.129,-.14),p(.128,-.08),p(-.144,-.08),chalk);
    r.face(p(-.144,-.08),p(.128,-.08),p(.125,0),p(-.141,0),maize);
  }
  r.solid(0,0,2.78,.47,-.15,1.89);
}

export function rowing(site) {
  const find=z=>REAL_BUILDINGS.find(b=>b.kind===6 && Math.abs(b.cz-z)<.8 && b.cx>270 && b.cx<300);
  const beal=find(-1900.5), michigan=find(-1827.25);
  const a=site.plaque('BEAL COMMUNITY BOATHOUSE',768,96,'#234d42');
  const b=site.plaque('MICHIGAN  ROWING',768,96,'#132e4b','#ffce38');
  const bays={
    north:site.plaque('PIONEER  CREW',384,68,'#613d78'),
    club:site.plaque('ANN ARBOR ROWING CLUB',384,68,'#274c73'),
    huron:site.plaque('HURON  ROWING',384,68,'#20482d','#ffdc6a')
  };
  if (beal) shed(site,beal,false,a,bays);
  if (michigan) shed(site,michigan,true,b);
  oars(site);
  yard(site,304.3,-1899,.204,0x465ca0,false);
  yard(site,300.6,-1875.3,.222,0xffd51c,true);
  yard(site,296,-1856,.225,0x267755,false);
  site.flush('sweep shells',160);
}
