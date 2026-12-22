// Extra species on the shared skeleton in animal-birds. The pattern follows
// each feathered surface into a fold, so a field mark stays on the wing.
// A and B are two plumages of one species, never two different sightings.
export function fieldPlumages(C, mix, sm) {
  const ink=C(0x191d24), jet=C(0x10131b), white=C(0xfff9e9), slate=C(0x384354);
  const same = c=>[c,c];
  const band = (v,a,b,w=.045)=>sm(a-w,a,v)*sm(b+w,b,v);
  const bars = (u,c)=>sm(.6,.4,u)*Math.max(band(c+.24*u,.29,.37),band(c+.16*u,.56,.64));
  function songbird(length, width, crown, bill, tail, wing, colours, options={}) {
    const l=length, r=crown, w=width, y=w*2.13, z=.50*l;
    return {
      len:l, w, h:w*.96, d:w*1.04, cy:y, rise:w*.38, float:0, zfold:.56,
      neck:[[0,y+w*.24,z*.78],[0,y+w*.53,z*.92],[0,y+w*.72,z],[0,y+w*.91,z*1.06]],
      neckR:[w*.68,r*.93], head:{r,long:1.09},
      bill:{len:bill[0],w:bill[1],h:bill[2],droop:bill[0]*.055,tip:.15},
      legs:{x:w*.37,hip:[y*.78,0],knee:[w,w*.18],ankle:w*.27,r:w*.079,foot:{len:.61*w,w:.39*w}},
      tail:{len:tail,w:w*.69,up:options.lift ?? w*.14},
      wing:{half:wing,chord:l*.45,at:[w*.64,y+w*.33,l*.21],tipShape:.31,sweep:.19*l},
      crest:options.crest,
      paint(part,p,n,u) {
        if (part==='leg'||part==='foot') return same(slate);
        if (part==='bill') return same(options.bill || ink);
        return colours(part,p,n,u,sm(-.25,.55,n.y),p.z/l+.5);
      },
      mat(part) {
        return part==='bill'||part==='leg'||part==='foot' ? [1,0,0,0] :
          [0,0,part==='wing'?.37:.17,options.sheen||0];
      }
    };
  }

  const blue=C(0x487bc0), cobalt=C(0x2157a5), gray=C(0x88959c), buff=C(0xdec397);
  const lemon=C(0xffdc25), olive=C(0xa69538), pumpkin=C(0xf88714);
  const jay=songbird(.167,.044,.024,[.027,.006,.008],.114,.195,(part,p,n,u,top)=>{
    if (part==='crest') return same(blue);
    if (part==='head') {
      const eye=band(n.y,.05,.29,.07)*sm(.28,.52,u);
      return same(mix(mix(white,blue,sm(.23,.54,n.y)),ink,Math.max(eye,sm(.32,.16,u))));
    }
    if (part==='neck') return same(mix(white,ink,band(u,.29,.68,.1)));
    if (part==='wing'||part==='tail') {
      const dark=part==='tail'?Math.sin(34*u)>.3:Math.sin(37*u+2.5*p.chord)>.35;
      const bar=part==='tail'?sm(.8,.92,u):Math.max(bars(u,p.chord),sm(.86,.99,p.chord)*sm(.12,.37,u));
      return same(mix(dark && u>.23 ? ink : mix(blue,cobalt,top),white,bar));
    }
    return same(mix(C(0xebe5d8),blue,top));
  },{crest:[1.48,1.58]});

  const chickadee=songbird(.085,.026,.016,[.009,.003,.0036],.061,.093,(part,p,n,u,top)=>{
    if (part==='head') return same(mix(white,jet,Math.max(sm(.0,.2,n.y),sm(-.3,-.65,n.y))));
    if (part==='neck') return same(mix(ink,gray,top));
    if (part==='wing') return same(mix(slate,white,.7*bars(u,p.chord)+.3*sm(.7,.95,p.chord)));
    if (part==='tail') return same(slate);
    return same(mix(mix(white,buff,sm(-1,-.3,n.y)),gray,top));
  },{lift:.017});

  const goldfinch=songbird(.088,.026,.015,[.012,.006,.007],.047,.106,(part,p,n,u,top)=>{
    if (part==='head') return [mix(lemon,ink,sm(.22,.54,n.y)*sm(.28,.54,u)),C(0xc7b553)];
    if (part==='wing'||part==='tail') {
      const mark=part==='tail'?sm(.78,.97,u):bars(u,p.chord);
      return [mix(ink,white,mark),mix(C(0x484039),white,mark)];
    }
    return [lemon,mix(C(0xe6d385),C(0x95844e),top)];
  },{bill:C(0xf19846)});

  const redwing=songbird(.149,.041,.018,[.024,.005,.006],.081,.17,(part,p,n,u,top)=>{
    let a=mix(jet,C(0x252d38),top);
    if (part==='wing') {
      // Scarlet lesser coverts above the narrow straw edge.
      const shoulder=u+.35*p.chord;
      a=mix(mix(a,C(0xffcc52),sm(.56,.49,shoulder)),C(0xe22a17),sm(.43,.36,shoulder));
    }
    const streak=Math.sin(630*p.x+31*p.z)>0;
    return [a,mix(streak?C(0x865538):buff,C(0x46312b),top)];
  },{sheen:.45});

  const oriole=songbird(.137,.034,.017,[.023,.004,.005],.081,.15,(part,p,n,u,top)=>{
    if (part==='head'||part==='neck') return [ink,C(0xb88232)];
    if (part==='wing') return [mix(ink,white,bars(u,p.chord)),mix(C(0x55483d),buff,bars(u,p.chord))];
    if (part==='tail') return [mix(ink,pumpkin,sm(.6,.86,u)),C(0xb9812f)];
    return [mix(pumpkin,ink,top*sm(-.06,.01,p.z)),mix(C(0xffb736),olive,top)];
  },{bill:C(0x59626e)});

  const warbler=songbird(.081,.023,.014,[.011,.0028,.0035],.049,.091,(part,p,n,u,top,z)=>{
    if (part==='wing'||part==='tail') return [mix(olive,lemon,sm(.54,.88,p.chord)),olive];
    const stripe=sm(.25,.7,Math.sin(p.x*786+22*p.z))*band(z,.55,.94,.07)*(1-top);
    const a=part==='body'?mix(lemon,C(0xa94b17),.85*stripe):lemon;
    return [mix(a,olive,.42*top),mix(C(0xece58a),olive,.65*top)];
  });

  const downy=songbird(.102,.029,.017,[.013,.004,.004],.067,.132,(part,p,n,u,top)=>{
    if (part==='head') {
      const stripe=Math.max(band(n.y,.29,.54),band(n.y,-.64,-.39));
      const stripeHead=mix(ink,white,stripe);
      return [mix(stripeHead,C(0xda251c),sm(.31,.18,u)*sm(.04,.32,n.y)),stripeHead];
    }
    if (part==='wing') return same(mix(ink,white,sm(.48,.72,Math.sin(u*43)*Math.sin(p.chord*18))));
    if (part==='neck') return same(mix(white,jet,top));
    if (part==='tail') return same(mix(ink,white,sm(.01,.018,Math.abs(p.x))));
    return same(mix(white,jet,top*sm(.009,.02,Math.abs(p.x))));
  },{lift:-.02});

  const denim=C(0x4d7291), rust=C(0xb05831);
  const kingfisher=songbird(.194,.056,.035,[.058,.008,.009],.087,.259,(part,p,n,u,top,z)=>{
    if (part==='crest') return same(denim);
    if (part==='head') return same(mix(denim,white,sm(-.36,-.7,n.y)));
    if (part==='neck') return same(white);
    if (part==='wing'||part==='tail') return same(mix(slate,denim,top));
    const a=mix(white,denim,Math.max(top,band(z,.73,.9)));
    return [a,mix(a,rust,band(z,.5,.64)*(1-top))];
  },{crest:[1.32,1.32,5],lift:-.012});

  const woodduck={
    len:.343, w:.078, h:.069, d:.072, cy:.142, rise:.017, float:.126, zfold:.55,
    neck:[[0,.16,.126],[0,.18,.148],[0,.21,.166],[0,.232,.18]], neckR:[.038,.027],
    head:{r:.033,long:1.14}, crest:[.53,1.87], bill:{len:.038,w:.016,h:.009,droop:.003,tip:.77},
    legs:{x:.035,hip:[.12,-.02],knee:[.065,0],ankle:.014,r:.006,foot:{len:.052,w:.024}},
    tail:{len:.098,w:.048,up:.034},wing:{half:.348,chord:.109,at:[.048,.174,.075],tipShape:.29,sweep:.045},
    paint(part,p,n,u) {
      const top=sm(-.2,.53,n.y), green=C(0x116154), chest=C(0x7e322b), hen=C(0x826954);
      if (part==='bill') return [u>.84?ink:u<.28?C(0xffc850):C(0xe03221),slate];
      if (part==='leg'||part==='foot') return same(C(0xab663c));
      if (part==='crest') return [mix(green,ink,u),hen];
      if (part==='head') {
        const stripe=Math.max(sm(-.33,-.62,n.y),band(n.y,.36,.52),band(n.y,-.16,0)*sm(.55,.29,u));
        const patch=sm(.43,.21,Math.hypot(u-.52,n.y-.15));
        return [mix(mix(slate,green,top),white,stripe),mix(hen,white,patch)];
      }
      if (part==='neck') return [mix(chest,white,sm(.52,.73,u)),mix(hen,white,1-top)];
      if (part==='wing') return [mix(slate,cobalt,band(u,.22,.6)*sm(.3,.64,p.chord)),mix(hen,denim,top)];
      if (part==='tail') return [ink,hen];
      const breast=mix(C(0xd3a16d),chest,sm(.05,.076,p.z));
      return [mix(mix(white,breast,sm(-.78,-.3,n.y)),ink,top),mix(white,hen,sm(-.7,.35,n.y))];
    },
    mat(part) {
      if (part==='bill'||part==='leg'||part==='foot') return [1,0,0,0];
      return [0,0,.25,part==='head'||part==='crest'?.78:0];
    }
  };
  return { jay, chickadee, goldfinch, redwing, oriole, warbler, downy, kingfisher, woodduck };
}
