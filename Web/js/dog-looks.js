import { customHex, rgb, GEAR_COLORS } from './avatar-colors.js';

// Weight w sets how often a walker in town has this breed. Body, ear,
// leg and tail scales are applied to the joints. The smaller variations
// in coat length, blaze and muzzle share the same geometry within a family.
function breed(name, dogName, sex, scale, coat, bib, back, w, traits = {}) {
  const family = traits.family ?? 'hound';
  return {
    name, dogName, sex, scale, coat, bib, back, w, family,
    curly: family === 'curly', pointed: family === 'pointed',
    long: 1, thick: 1, chest: 1, depth: 1, skull: 1, leg: 1, ear: 1, fold: 1,
    tail: 1, plume: 1, carry: 0, curl: -.078,
    short: 0, muzzle: 1, mask: 0, blaze: 0, shag: 0, ...traits
  };
}

// Keep each dog's identity with its look across park visits and sidewalk walks.
const bases = [
  breed('Westie', 'Maisie', 'female', .55, 0xeae6dd, 0xfff6e7, 0xd1c4b4, 1,
    { family: 'pointed', short: .33, muzzle: 1.09, skull: 1.04, leg: .77, ear: .72,
      tail: .58, plume: .74, carry: 1.12, curl: .089, shag: 1 }),
  breed('Dachshund', 'Otto', 'male', .62, 0x302825, 0xc17a40, 0x211b19, 1,
    { long: 1.31, chest: .87, skull: .799, muzzle: .85, leg: .535, thick: .829, ear: 1.118, fold: 1.22,
      tail: .926, plume: .66, carry: -.27, curl: .147 }),
  breed('Beagle', 'Scout', 'female', .72, 0x995729, 0xfff1da, 0x292321, 1,
    { short: .132, skull: .953, leg: .886, ear: 1.17, fold: 1.17, carry: .65, curl: .305, blaze: .926 }),
  breed('Golden Retriever', 'Teddy', 'male', .95, 0xcf933d, 0xf5d39e, 0xb3763a, 1.5,
    { short: .017, skull: 1.02, plume: 1.32, carry: -.38, curl: .044, shag: .96 }),
  breed('Yellow Lab', 'Maple', 'female', .95, 0xe2bf88, 0xf6e7cb, 0xc79e65, 2.5,
    { short: .059, muzzle: 1.05, chest: 1.06, skull: 1.06, ear: .882, fold: .96, plume: 1.16, carry: -.16 }),
  breed('Black Lab Mix', 'Dolly', 'female', .88, 0x23252a, 0x343538, 0x1b1c20, 2.5,
    // Dolly has a standard poodle's long legs and tucked waist under a Lab coat.
    { leg: 1.145, thick: .837, chest: .84, depth: .946, skull: .96, plume: .85,
      ear: .79, fold: .907, muzzle: .938, curl: .021 }),
  breed('Chocolate Lab', 'Moose', 'male', .95, 0x623d2d, 0x87553d, 0x39251e, 1.5,
    { short: .049, chest: 1.08, thick: 1.04, skull: 1.091, ear: .91, plume: 1.18, carry: -.32 }),
  breed('German Shepherd', 'Rex', 'male', 1, 0xb5753e, 0xd7ac6e, 0x282222, .8,
    { family: 'pointed', long: 1.09, muzzle: .973, skull: .969, leg: 1.018, mask: .887,
      carry: -.81, curl: .103, plume: .865, shag: .55 }),
  breed('Husky', 'Luna', 'female', .9, 0x80838a, 0xf6f4ee, 0x414144, .6,
    { family: 'pointed', short: .09, chest: 1.079, skull: 1.043, ear: .85,
      carry: .71, curl: .763, shag: .68, blaze: .896 }),
  breed('Pug mix', 'Pickles', 'male', .85, 0xc2a77a, 0xebd7b2, 0x855a40, .8,
    { long: .898, short: .64, muzzle: 1.34, mask: .973, thick: 1.07, skull: 1.167, chest: 1.132,
      leg: .722, ear: .525, fold: .748, carry: .454, curl: 1.207, plume: .856, tail: .598 }),
  breed('Goldendoodle', 'Winnie', 'female', .95, 0xd5aa67, 0xf5d3a2, 0xba8143, 2.2,
    { family: 'curly', short: .078, thick: 1.17, skull: 1.04, leg: 1.023, ear: 1.01,
      tail: .9, carry: .4, shag: .744 }),
  breed('Labradoodle', 'Louie', 'male', .92, 0xdeccb2, 0xf9f1d9, 0xc09b70, 1.6,
    { family: 'curly', short: .041, thick: 1.09, chest: 1.043, ear: .887,
      tail: .95, carry: .169, shag: .361 }),
  breed('Water Dog', 'River', 'female', .9, 0x614032, 0xb78e71, 0x402a22, 1.2,
    { family: 'curly', short: .073, thick: .996, ear: .893,
      tail: .934, carry: .442, curl: .225, blaze: .85, shag: .167 }),
  breed('Cockapoo', 'Pip', 'male', .75, 0xba7641, 0xf4c590, 0x965631, .95,
    { family: 'curly', long: .948, short: .252, thick: 1.11, leg: .83, ear: 1.058, fold: 1.2,
      tail: .679, carry: .71, curl: .17, shag: .924 }),
  breed('Standard Poodle', 'Pearl', 'female', 1, 0xedece6, 0xfffbf6, 0xc7b7a8, .8,
    { family: 'curly', long: .939, chest: .86, muzzle: .776, thick: .847, skull: .908, leg: 1.075,
      ear: 1.108, tail: .705, plume: .78, carry: .99, curl: .064, shag: -.682 }),
  breed('Black Poodle', 'Jasper', 'male', 1, 0x28272a, 0x433c3a, 0x181619, .7,
    { family: 'curly', long: .957, chest: .867, muzzle: .772, thick: .847, skull: .914, leg: 1.075,
      ear: 1.082, tail: .716, plume: .78, carry: 1.04, curl: .064, shag: -.692 }),
  breed('Cavapoo', 'Poppy', 'female', .6, 0xb7713c, 0xffe4bf, 0x8a4525, .7,
    { family: 'curly', long: .94, short: .366, skull: 1.078, leg: .767, ear: .884,
      tail: .674, carry: .642, curl: .423, blaze: .923, shag: .643 }),
  breed('Miniature Poodle', 'Abby', 'female', .56, 0xcba98c, 0xeddac1, 0x997663, .7,
    { family: 'curly', long: .989, chest: .863, leg: .994, thick: .862, skull: .938,
      short: .054, muzzle: .694, ear: .97, fold: 1.041, shag: -.205, tail: .823,
      plume: .493, carry: .076, curl: .11, miniPoodle: true, collar: 0x12655e })
].map((breed, index) => ({ ...breed, index }));

// The starter name is stable across roster changes. Keep just these choices
// in the avatar save, never a mutable copy of a park dog's rig or colors.
export const COATS = [
  ['Original'], ['Black',0x26252a,0x45434a,0x16171b], ['Chocolate',0x664132,0x9d6749,0x442c23],
  ['Chestnut',0xa8522e,0xe2985d,0x703520], ['Honey',0xd29954,0xffdd99,0xa96933],
  ['Cream',0xe4c9a4,0xffebcd,0xc19c79], ['White',0xf1efe8,0xfff8ea,0xdddad3],
  ['Silver',0x848a95,0xe0e0da,0x555763]
];
const leads = [0xc02c22, 0x0e6773, 0x34468b, 0xaf3532, 0x7b4130, 0x347570];
export const leadColor = (b, lead = b.index) => b.collar ?? (b.index === 5 ? 0x15171a : leads[lead % leads.length]);

export const COLLARS = [
  ['Original'], ['Graphite',0x262930], ['Poppy',0xd84239], ['Rose',0xf08ba3],
  ['Gold',0xffb51c], ['Teal',0x128e85], ['Blue',0x3e77d5], ['Violet',0x9157bd]
];
export const LEASH_COLORS = [['Match collar'], ...COLLARS.slice(1)];
// Relative lid height, outer-corner slope and width. Natural keeps
// the existing expression, including the higher corners on pointed dogs.
export const DOG_EYE_SHAPES = [
  ['natural','Natural',0,0,0],
  ['round','Round',.36,-.19,-.105],
  ['almond','Almond',-.16,.104,.065],
  ['droopy','Droopy',.055,-.35,.018]
];
export const DOG_EYES = [
  ['Brown',0x79462a], ['Espresso',0x472b22], ['Honey',0xb67230], ['Amber',0xe1a249],
  ['Hazel',0x8b884b], ['Green',0x548473], ['Blue',0x618daa], ['Ice',0xb9e2ef]
];
export const BOOT_COLORS = [['Lime',0xabbe43], ...GEAR_COLORS.filter(([name]) => name !== 'Tangerine')];
// Keep the original 'ride' key. Old always-on 'goggles' profiles also
// resolve to the first option when normalized.
export const DOG_GLASSES = [['ride','Doggles'],['none','None'],['round','Round'],['shades','Shades']];
export const JACKETS = [['none','None'],['rain','Raincoat'],['fleece','Fleece'],['puffer','Puffer']];
export const jacketDye = id => id === 'fleece' ? 'Teal' : id === 'puffer' ? 'Poppy' : 'Gold';
export const DOG_HELMETS = [['none','None'],['ride','On rides'],['always','Always']];
export const MARKINGS = ['Original','Solid','Blaze','Mask'];
const named = (list,id) => list.find(([key]) => key === id) ?? list[0];
const colorId = (list,id) => customHex(id) || named(list,id)[0];
export const dogDye = (list,id,base) => customHex(id) ? rgb(id) : named(list,id)[1] ?? base;
const limit = (x,low,high,fallback) => Number.isFinite(x) ? Math.max(low,Math.min(high,Math.round(x))) : fallback;
const dogName = s => typeof s === 'string' ? s.trim().replace(/\s+/g,' ').slice(0,24) : '';
// Apply editor presets to the original rig once. A saved slider, including
// zero, always takes precedence over the matching starter's settings.
const presets = {
  Dolly: { size: 76, build: -100, legs: 41, fluff: -52, collar: 'Graphite' }
};
export const starterDog = base => bases.find(b => b.dogName === base);

export function normalizeDog(value) {
  const b = starterDog(value?.base);
  if (!b) return null;
  if (presets[b.dogName]) value = { ...presets[b.dogName], ...value };
  return {
    base: b.dogName, name: dogName(value.name) || b.dogName, home: value.home === true,
    sex: value.sex === 'male' || value.sex === 'female' ? value.sex : b.sex,
    size: limit(value.size,55,100,Math.round(100*b.scale)),
    build: limit(value.build,-100,100,0), legs: limit(value.legs,-100,100,0),
    ears: limit(value.ears,-20,20,0), fluff: limit(value.fluff,-100,100,Math.round(100*b.shag)),
    coat: colorId(COATS,value.coat), collar: colorId(COLLARS,value.collar),
    leashColor: colorId(LEASH_COLORS,value.leashColor),
    eyeShape: named(DOG_EYE_SHAPES,value.eyeShape)[0],
    eyeColor: colorId(DOG_EYES,value.eyeColor),
    splitEyes: value.splitEyes === true,
    rightEyeColor: colorId(DOG_EYES,value.rightEyeColor ?? 'Ice'),
    bootColor: colorId(BOOT_COLORS,value.bootColor),
    clipColor: colorId(GEAR_COLORS,value.clipColor ?? 'Teal'),
    jacket: named(JACKETS,value.jacket)[0],
    jacketColor: colorId(GEAR_COLORS,value.jacketColor ?? jacketDye(value.jacket)),
    eyewear: named(DOG_GLASSES,value.eyewear)[0], helmet: named(DOG_HELMETS,value.helmet)[0],
    frameColor: colorId(GEAR_COLORS,value.frameColor ?? 'Tangerine'),
    helmetColor: colorId(GEAR_COLORS,value.helmetColor ?? 'Teal'),
    markings: MARKINGS.includes(value.markings) ? value.markings : 'Original',
    boots: value.boots === true || (!!b.miniPoodle && value.boots !== false),
    clips: value.clips === true || (!!b.miniPoodle && value.clips !== false),
    toy: value.toy === 'disc' ? 'disc' : 'ball'
  };
}

export function sameDog(a,b) {
  return a === b || (!a && !b) || (!!a && !!b && Object.keys(a).every(k => a[k] === b[k]));
}

// Derived only while editing or switching players. The city, studio and
// every passenger seat all dress the same rig with the same proportions.
export const dogLegs = (b, legs = 0) => b.leg + legs*.01 *
  (legs < 0 ? Math.min(.18,b.leg-.45) : Math.min(.2,1.32-b.leg));

export function familyLook(dog) {
  const b = starterDog(dog.base);
  let [,coat=b.coat,bib=b.bib,back=b.back] = named(COATS,dog.coat);
  if (customHex(dog.coat)) {
    coat = rgb(dog.coat);
    // Keep a lighter chest and darker saddle on a dyed coat.
    const tint = (k,v) => Math.round((coat>>16)*k+v)*65536 +
      Math.round(((coat>>8)&255)*k+v)*256 + Math.round((coat&255)*k+v);
    bib = tint(.65,89);
    back = tint(.73,0);
  }
  const collar = dogDye(COLLARS,dog.collar,b.collar);
  const build = (dog.build ?? 0)*.01;
  const look = { ...b, dogName: dogName(dog.name) || b.dogName, sex: dog.sex,
    leg: dogLegs(b,dog.legs), chest: b.chest*(1+.19*build), depth: b.depth*(1+.082*build),
    thick: b.thick*(1+.14*build),
    scale: dog.size/100, ear: b.ear*(1+dog.ears/100), shag: dog.fluff/100,
    leashColor: dogDye(LEASH_COLORS,dog.leashColor),
    eyeShape: dog.eyeShape,
    eyeColor: dogDye(DOG_EYES,dog.eyeColor),
    rightEyeColor: dogDye(DOG_EYES,dog.splitEyes ? dog.rightEyeColor : dog.eyeColor),
    bootColor: dogDye(BOOT_COLORS,dog.bootColor), clipColor: dogDye(GEAR_COLORS,dog.clipColor ?? 'Teal'),
    jacket: dog.jacket, jacketColor: dogDye(GEAR_COLORS,dog.jacketColor),
    eyewear: dog.eyewear, helmet: dog.helmet, frameColor: dogDye(GEAR_COLORS,dog.frameColor),
    helmetColor: dogDye(GEAR_COLORS,dog.helmetColor),
    coat, bib, back, collar, boots: dog.boots, clips: dog.clips, markings: dog.markings };
  if (dog.markings !== 'Original') {
    look.blaze = dog.markings === 'Blaze' ? 1 : 0;
    look.mask = dog.markings === 'Mask' ? 1 : 0;
    if (look.mask) look.back = 0x29252a;
    if (look.blaze) look.bib = 0xfff4e3;
    if (dog.markings === 'Solid') look.back = look.bib = coat;
  }
  return look;
}

// The park, walkers and portrait grid share the editor's starter looks.
export const breeds = bases.map(b => presets[b.dogName] ? familyLook(normalizeDog({base:b.dogName})) : b);
