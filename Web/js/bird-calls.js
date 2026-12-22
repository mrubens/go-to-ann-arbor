// Short synthesized field-guide examples. Each syllable sweeps from an
// initial frequency through a bend to its final pitch. A roughness value
// introduces noisy harmonics and a pulsed throat. No recorded material.
const repeat=(n,space,note)=>Array.from({length:n},(_,i)=>[i*space,...note]);
const phrases={
  jay:repeat(2,.61,[.34,1540,1340,745,.8]),
  chickadee:[[0,.33,3660,3240,3180],[.43,.18,2880,2830,2840],[.63,.19,2840,2810,2810]],
  cardinal:[[0,.21,3730,2740,1560],[.35,.21,3650,2790,1610],
    ...repeat(5,.105,[.087,1780,3120,4070]).map(([t,...note])=>[.69+t,...note])],
  goldfinch:[[0,.09,2600,3510,2460],[.16,.16,2360,3970,2750],[.34,.1,2570,2180,3110],[.49,.11,3240,3310,2550]],
  oriole:[[0,.17,1920,2840,2230],[.29,.135,2100,1860,2330],[.53,.123,1840,2120,2830],
    [.71,.162,2480,2830,1730],[1.02,.16,2140,1550,2490]],
  warbler:[[0,.107,3800,4800,3780],[.15,.115,3820,4790,3750],[.315,.106,3780,4770,3720],
    [.46,.078,4110,3340,3530],[.57,.12,2970,4560,4880],[.74,.14,4780,2860,2750],[.97,.18,3120,4340,5250]],
  redwing:[[0,.13,1690,2410,1910,.2],[.21,.112,2780,3520,2490,.18],[.37,.63,2850,3610,2170,.66]],
  woodduck:[[0,.32,823,1980,1140,.24],[.43,.33,847,2020,1080,.28]],
  heron:[[0,.53,398,515,228,.97]],
  kingfisher:repeat(13,.066,[.052,2370,2070,1320,.6]),
  downy:repeat(11,.062,[.052,800,610,420,1])
};
export const fieldCalls=Object.keys(phrases);
export function voiceFor(kind) {
  return ({pigeon:'coo',sparrow:'chirp',crow:'caw',mallard:'quack',goose:'honk',robin:'song'})[kind] || kind;
}

export function fieldCall(ctx, kind) {
  const notes=phrases[kind], rate=24000, last=notes.at(-1);
  const buf=ctx.createBuffer(1,Math.ceil((last[0]+last[1]+.025)*rate),rate);
  const samples=buf.getChannelData(0), tau=Math.PI*2;
  let seed=1972;
  for (const [at,len,from,bend,to,rough=.02] of notes) {
    const start=Math.round(at*rate), n=Math.round(len*rate);
    let phase=0, noise=0;
    for (let j=0;j<n;j++) {
      const t=j/rate,u=j/(n-1),v=1-u;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      noise+=(seed/2147483648-1-noise)*.5;
      const trill=Math.sin(t*tau*(kind==='redwing'?54:31));
      const f=from*v*v+2*bend*v*u+to*u*u;
      phase+=tau*f/rate*(1+.011*trill+rough*(.19*noise+.045*trill));
      const tone=Math.sin(phase)+(.105+rough*.58)*Math.sin(2*phase)+rough*.4*Math.sin(3*phase);
      const env=Math.sin(Math.PI*u)**.49*(1-.3*u);
      const value=kind==='downy'
        ? Math.min(1,j/8,(n-1-j)/8)*Math.exp(-7*u)*(noise*1.75+Math.sin(phase)+.65*Math.sin(phase*2.91))
        : (tone*(1-rough*.42)+rough*.72*noise)*env*(1-rough*(.3+.3*trill));
      samples[start+j]=.4*value;
    }
  }
  return buf;
}
