// Shared by the covered rink at Buhr and the indoor sheet at Yost.
// Long axis first, measured from centre ice.
export const rinkLength = 30.48, rinkWidth = 12.95, rinkCorner = 8.5;
const cx = rinkLength, cz = rinkWidth, radius = rinkCorner;
const red = 0xb5342a, white = 0xe6e5db, rim = { rough: .55, metal: .07 };

export function drawSheet(canvas,winter,mark) {
  const ctx=canvas.getContext('2d');
  ctx.save();
  ctx.scale(canvas.width/(cx*2),canvas.height/(cz*2));
  ctx.translate(cx,cz);
  ctx.fillStyle='#989995';
  ctx.fillRect(-cx,-cz,2*cx,2*cz);
  ctx.beginPath();
  ctx.roundRect(-cx,-cz,2*cx,2*cz,radius);
  ctx.clip();
  ctx.fillStyle=winter?'#e1eaed':'#b8bab6';
  ctx.fillRect(-cx,-cz,2*cx,2*cz);
  const line=(x,z,w,d,col)=>{
    ctx.fillStyle=col;
    ctx.fillRect(x-w/2,z-d/2,w,d);
  };
  const ring=(x,z,r,w,col)=>{
    ctx.beginPath();
    ctx.arc(x,z,r,0,Math.PI*2);
    ctx.strokeStyle=col;
    ctx.lineWidth=w;
    ctx.stroke();
  };
  if (winter) {
    const coral='#c55958', navy='#32699f';
    line(0,0,.29,26,coral);
    for(let i=-12;i<=12;i++) line(0,i,.16,.39,'#f2ebeb');
    ring(0,0,4.57,.1,navy);
    if (mark) mark(ctx);
    else ring(0,0,.2,.2,navy);
    for(const s of [-1,1]) {
      line(7.62*s,0,.3,26,navy);
      ctx.beginPath();
      ctx.arc(s*27.14,0,1.83,Math.PI*s*.5,Math.PI*s*.5+Math.PI);
      ctx.fillStyle='#a5cedf';
      ctx.fill();
      ctx.strokeStyle=coral;
      ctx.lineWidth=.1;
      ctx.stroke();
      line(27.14*s,0,.11,26,coral);
      for(const side of [-1,1]) {
        const x=s*20.42,z=side*6.7;
        ring(x,z,4.57,.105,coral);
        for(const p of [x,s*6.09]) ring(p,z,.23,.2,coral);
        for(const k of [-1,1]) {
          line(x+.49*k,z,.095,2,coral);
          for(const l of [-1,1]) {
            line(x+.82*k,z+.35*l,.74,.087,coral);
            line(x+.85*k,z+4.66*l,.085,.41,coral);
          }
        }
      }
    }
  } else {
    for(let i=-5;i<=5;i++) line(i*5,0,.035,26,'#898c88');
    for(const v of [-6,0,6]) line(0,v,61,.035,'#898c88');
  }
  // Short, crisscrossing blade cuts, in metres. Keep their positions
  // stable across reloads and camera movement.
  let seed=125;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<(winter?3400:800);i++) {
    const x=random()*61-30.5,z=random()*26-13,t=random()*Math.PI*2;
    ctx.lineWidth=.025+.055*random();
    ctx.strokeStyle=i%3?'rgba(255,255,255,.26)':'rgba(54,68,81,.10)';
    ctx.beginPath();
    ctx.arc(x,z,1.6+random()*4,t,t+.2+random()*.57);
    ctx.stroke();
  }
  ctx.restore();
}

export function nets(r, mid = 0) {
  const {rod,solid}=r;
  for(const s of [-1,1]) {
    const q=(d,y,t)=>[s*(27.14+d),y,mid+t];
    for(const k of [-1,1]) {
      rod(q(0,.046,.913*k),q(0,1.25,.913*k),.034,red);
      rod(q(0,1.25,.913*k),q(.42,1.25,.74*k),.028,red);
      rod(q(0,.07,.913*k),q(1.03,.07,.79*k),.033,red);
      rod(q(.42,1.25,.74*k),q(1.03,.07,.79*k),.026,red);
    }
    rod(q(0,1.25,-.913),q(0,1.25,.913),.036,red);
    rod(q(.42,1.25,-.74),q(.42,1.25,.74),.022,red);
    rod(q(1.03,.07,-.79),q(1.03,.07,.79),.03,red);
    for(let i=0;i<=12;i++) {
      const t=i/12,b=.79-t*.05,y=.07+1.18*t,d=1.03-.61*t;
      rod(q(d,y,-b),q(d,y,b),.007,white,rim,4);
      for(const k of [-1,1]) rod(q(d,y,b*k),q(0,y,.913*k),.007,white,rim,4);
    }
    for(let i=-8;i<=8;i++) {
      const t=i/8;
      rod(q(1.03,.07,.79*t),q(.42,1.25,.74*t),.007,white,rim,4);
      rod(q(.42,1.25,.74*t),q(0,1.25,.913*t),.007,white,rim,4);
    }
    solid(s*27.61,mid,1.02,1.88,.035,1.25);
  }
}
