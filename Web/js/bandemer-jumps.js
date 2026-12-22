// The four lines from the long dirt loop in GEO.trails. The north line
// runs east from the roll-in. The two inner lines have smaller rollers.
// Heights and the shape between the crests are gameplay estimates.
import { stone, timber, ink } from './park-model.js';
import { northLine } from './bandemer-site.js';

const clay=0x8e6041, track=0xb48a61;
const large = [[-3.8,0],[-3.1,.07],[-2.4,.24],[-1.5,.68],[-.81,1.12],[-.35,1.46],[0,1.51],
  [.5,1.39],[1.5,1.17],[2.66,1.14],[3.45,1.24],[4.35,1.04],[5.85,.45],[6.86,.12],[7.7,0]];
const roller = [[-2.7,0],[-2,.09],[-1,.43],[-.4,.61],[0,.65],[.6,.56],[1.31,.32],[2.3,.05],[2.8,0]];
const across = [[-1,0],[-.84,.45],[-.64,.87],[-.45,.98],[0,1],[.45,.98],[.64,.87],[.84,.45],[1,0]];

function sample(profile,u) {
  if (u<=profile[0][0]) return 0;
  for (let i=1;i<profile.length;i++) {
    const [b,h]=profile[i];
    if (u>b) continue;
    const [a,g]=profile[i-1];
    return g+(h-g)*(u-a)/(b-a);
  }
  return 0;
}

function mound(site,x,z,angle,scale,width,profile) {
  const r=site.frame(x,z,angle);
  const height=(u,v)=>scale*sample(profile,u)*sample(across,v/width);
  const p=(i,j)=>{
    const u=profile[i][0], v=across[j][0]*width;
    const y=height(u,v);
    // Sink the lip of the skirt just below the trail at the seam.
    return [u,r.level(u,v)+(y ? y+.027 : -.035),v];
  };
  for(let i=1;i<profile.length;i++) for(let j=1;j<across.length;j++) {
    const color=j===4||j===5 ? track : j===3||j===6 ? 0x9f7650 : clay;
    r.face(p(i-1,j),p(i,j),p(i,j-1),p(i-1,j-1),color,stone);
  }
  r.walk(8.1,(u,v)=>{
    const rise=height(u,v);
    return rise>0 ? r.level(u,v)+rise+.027 : -Infinity;
  });
}

export function dirtJumps(site) {
  // The dirt loop is wider than the metre-wide trail ribbons.
  // Feather a worn shoulder into the grass around each run of jumps.
  const line=(x,z,s,points,width,profile,back=false)=>{
    const bed=site.frame(382,z+(382-x)*s,Math.atan(s));
    bed.path([[-31,0],[-25,-.12],[-17,.08],[-8,-.11],[0,.13],[9,-.22],[19,.08],[26,-.04],[31,.02]],
      2*width+.22,0x896f53,.008);
    for(const [at,scale] of points) {
      mound(site,at,z+(at-x)*s,Math.atan(s)+(back ? Math.PI : 0),scale,width,profile);
    }
  };
  line(northLine.x,northLine.z,northLine.slope,northLine.crests,northLine.width,large);
  line(360,-1971.1,.037,[[359,.61],[368,.78],[378,.9],[387,1],[398,1],[406,.89]],1.11,roller,true);
  line(357,-1969.1,.035,[[363,.53],[373,.65],[386,.86],[396,.82],[408,.61]],.97,roller);
  line(351,-1966.6,.084,[[361,.39],[378,.46],[397,.48]],1.33,large,true);

  const sign=site.plaque('BANDEMER   •   DIRT JUMPS',512,118,'#305443');
  const r=site.frame(349,-1978,1.41);
  r.box(.15,1.68,.15,0,.62,0,0x85613e,timber);
  r.box(1.62,.41,.085,0,1.29,.086,0x5c4633,timber);
  const q=(x,y)=>[x*.78,1.29+y*.174,.132];
  r.face(q(-1,-1),q(1,-1),q(1,1),q(-1,1),0xffffff,ink,sign);
  r.solid(0,0,.16,.16,-.1,1.5);
  site.flush('dirt jumps',165);
  return { top(x,z,y) {
    // Run the contact surface along the stretches of trail between
    // mounds. Ease out the lawn lift where the approach meets the park.
    const edge=Math.min(x-343,420-x,z+1980,-1958-z);
    if (edge<=0) return -Infinity;
    return Math.max(site.top(x,z,y),-.19*Math.max(0,1-edge/2));
  } };
}
