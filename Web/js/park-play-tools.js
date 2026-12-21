// Shape helpers for the cast creatures, play decks and walkable slides.
// Keep their walking profile and the mesh in the same local coordinates.
import { paint, stone, timber } from './park-model.js';

export const tau = 2*Math.PI, both=[-1,1], plum=0x70334a, lime=0x8ea831,
  amber=0xe89724, fir=0x405833, moss=0x718637, ninebark=0x644636;
export const rubber={rough:.97,metal:0}, enamel={rough:.48,metal:.12};

export function oval(site,r,[x,y,z],w,h,d,hex,f=paint,n=12,rows=7) {
  const rings=[];
  for (let j=0;j<=rows;j++) {
    const a=Math.PI*(j/rows-.5), k=Math.max(.015,Math.cos(a));
    rings.push(Array.from({length:n},(_,i)=>{
      const b=-tau*i/n;
      return r.point(x+w*Math.cos(b)*k,y+h*Math.sin(a),z+d*Math.sin(b)*k);
    }));
  }
  site.b.skin(rings,hex,f);
  site.b.cap(rings[0],hex,f,true);
  site.b.cap(rings[rows],hex,f);
}

export function bend(r,points,thick,hex,f=paint,n=6) {
  for (let i=1;i<points.length;i++) r.rod(points[i-1],points[i],thick,hex,f,n);
}

// Half-round treads and thin balusters under the rails of an access run.
// The low end meets the actual sloping lawn, not the tower's centre grade.
export function approach(r,u,v,length,width,h,color,across=0,steps=0,rails=true) {
  const k=Math.sign(length), l=Math.abs(length), foot=r.level(u+length,v+across)+.044;
  const y=t=>h+(foot-h)*t;
  const w=width/2,p=(t,s,b=0)=>[u+length*t,y(t)+b,v+across*t+s*w];
  const count=steps||Math.ceil(l/.31);
  for(let i=0;i<count;i++) {
    const a=i/count,b=(i+1)/count;
    if (steps) r.box(l/count+.003,.14,width,u+length*(a+b)/2,y(a)-.07,v+across*(a+b)/2,ninebark,timber);
    else r.face(p(a,k),p(b,k),p(b,-k),p(a,-k),i%3?0x866b4f:0x937457,timber);
  }
  for (const s of both) {
    r.face(p(0,s),p(0,s,-.16),p(1,s,-.16),p(1,s),color);
    if (!rails) continue;
    r.rod(p(0,s,.78),p(1,s,.78),.039,color);
    r.rod(p(0,s,.1),p(1,s,.1),.038,color);
    // Solid rail segments track the change of height. A running dog
    // can brush against the handrail without slipping through its side.
    const segments=Math.ceil(l/.72);
    for(let j=0;j<segments;j++) {
      const t=(j+.5)/segments;
      r.solid(u+length*t,v+across*t+s*w,l/segments,.067,
        y((j+1)/segments)-.07,y(j/segments)+.75);
    }
    const n=Math.ceil(l/.186);
    for(let j=0;j<=n;j++) {
      const t=j/n;
      r.rod(p(t,s),p(t,s,.78),j===n || !(j%6) ? .037 : .016,color,paint,5);
    }
  }
  r.walk(Math.hypot(Math.abs(u)+l,Math.abs(v)+Math.abs(across)+w),(x,z,feet)=>{
    const t=(x-u)/length;
    if (t<0 || t>1 || Math.abs(z-v-across*t)>w) return -Infinity;
    const surface=y(steps ? Math.floor(t*count)/count : t);
    return feet>=surface-.46 ? surface : -Infinity;
  });
}

// A curved open flume with a raised lip, rounded-out bottom and a short
// kick at the exit. Sweep the same centreline for contact as for drawing.
export function flume(r,path,width,hex,h,panels=22) {
  const last=path(1),foot=r.level(...last)+.19;
  const pts=[],w=width/2;
  for(let j=0;j<=panels;j++) {
    const t=j/panels, [x,z]=path(t),[a,b]=path(Math.max(0,t-.002)),[c,d]=path(Math.min(1,t+.002));
    const k=1/Math.hypot(c-a,d-b), y=foot+(h-foot)*(1-t*t*(3-2*t));
    const P=(u,v)=>[x+(b-d)*u*k,y+v,z+(c-a)*u*k];
    const row=[P(-w-.054,.206),P(-w,.218),P(-w+.038,.055),P(-w+.105,0),
      P(w-.105,0),P(w-.038,.055),P(w,.218),P(w+.054,.206),P(w+.01,-.056),P(-w-.01,-.056)];
    if(j) {
      const prev=pts[j-1];
      for(let m=0;m<row.length;m++){
        const n=(m+1)%row.length;
        r.face(prev.row[m],row[m],row[n],prev.row[n],hex,enamel);
      }
    }
    pts.push({x,z,y,row});
  }
  for (const i of [0,panels]) {
    const {x,y,z,row}=pts[i];
    // Cap both rolled lips separately from the shallow channel between them.
    for(const [a,b,c,d] of [[9,0,1,2],[9,3,4,8],[5,6,7,8]]) r.face(row[a],row[b],row[c],row[d],hex,enamel);
    r.triangle(row[9],row[2],row[3],hex,enamel);
    r.triangle(row[4],row[5],row[8],hex,enamel);
    if (i) r.rod([x,r.level(x,z)-.08,z],[x,y-.03,z],.092,ninebark);
  }
  const radius=Math.max(...pts.map(p=>Math.hypot(p.x,p.z)))+w;
  r.walk(radius,(x,z,feet)=>{
    let best=-Infinity;
    for(let j=1;j<pts.length;j++) {
      const a=pts[j-1],b=pts[j],u=b.x-a.x,v=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/(u*u+v*v)));
      if ((x-a.x-u*t)**2+(z-a.z-v*t)**2>w*w) continue;
      const h=a.y+(b.y-a.y)*t;
      if (feet>=h-.45) best=Math.max(best,h);
    }
    return best;
  });
}

export function boulder(site,r,u,v,radius,h,i) {
  const level=r.level(u,v), colors=[0x83786a,0x686761,0x928979,0x756351];
  oval(site,r,[u,level+h*.32,v],radius,h*.69,radius*.84,colors[i%4],stone,9,5);
  r.walk(Math.max(Math.abs(u),Math.abs(v))+radius,(x,z)=>{
    const d=((x-u)/radius)**2+((z-v)/(radius*.84))**2;
    return d<1 ? level+h*(.32+.68*Math.sqrt(1-d)) : -Infinity;
  });
}
