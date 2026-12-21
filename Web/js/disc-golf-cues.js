import { sound } from '../lamp-game.js';

// Short filtered rush on release, a dry bark knock and the irregular
// cascade of metal impacts as the chains catch the rim and settle.
const cache = {};
function make(name) {
  const rate = 48000, chains = name === 'chains', air = name === 'throw';
  const samples = new Float32Array(Math.round(rate*(chains ? .91 : air ? .27 : .24)));
  let seed = 193;
  const rand = () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296);
  let low = 0, mid = 0;
  for (let i=0; i<samples.length; i++) {
    const t = i/rate, noise = rand()*2-1;
    low += .056*(noise-low);
    mid += .34*(noise-mid);
    samples[i] = air ? (mid-low)*Math.min(1,t*47)*Math.exp(-t*14) :
      (mid+low)*Math.exp(-t*54) + .28*Math.sin(t*1360)*Math.exp(-t*35);
  }
  if (chains || name === 'rim') {
    const count = chains ? 38 : 2;
    for (let j=0; j<count; j++) {
      const at = j ? Math.floor((j+rand())/count*rate*(chains ? .63 : .03)) : 0;
      const gain = .28*(1-j/count)*(.55+.45*rand());
      const omega = 2*Math.PI*(j ? 1330+rand()*4290 : 812)/rate;
      for (let i=0; i<rate*.24 && at+i<samples.length; i++) {
        samples[at+i] += gain*(Math.sin(i*omega)+.44*Math.sin(i*omega*1.62)+rand()*.32-.16)*Math.exp(-i*25/rate);
      }
    }
  }
  return sound.samples(samples,rate,'disc-golf-'+name);
}
export function discSound(name,volume) {
  sound.play(cache[name] ??= make(name),{volume});
}
