// The saved ids are stable, including looks saved in the first version of the editor.
// Height is relative to a 1.765 m adult. Geometry and wardrobe recipes are resolved on edit only.
import { customHex, rgb, GEAR_COLORS } from './avatar-colors.js';
import { normalizeDog } from './dog-looks.js';

export const AVATAR_KEY = 'a2-avatar-v1';
// The player at scale 1 measures 1.765 m to the top of their hair (pedestrians.js draws a 1.75 m person)
export const BASE_HEIGHT = 1.765;
export const HEIGHT_MIN = 0.76;
export const HEIGHT_MAX = 1.08;
// Base rig used during scene construction, before applying the guest or saved avatar.
export const PLAYER_LOOK = { seed: 4.2, scale: 1.0, girth: 1.02, hair: 0.18 };
// The seed that has the person material wear the avatar uniforms instead (pedestrians.js AVATAR_SEED)
const CUSTOM_SEED = -1;

export const SKIN_TONES = [
  { id: 'porcelain', name: 'Porcelain', hex: 0xf1cdb0 },
  { id: 'fair', name: 'Fair', hex: 0xeec0a7 },
  { id: 'peach', name: 'Peach', hex: 0xe9b48f },
  { id: 'golden', name: 'Golden', hex: 0xd9a077 },
  { id: 'warm', name: 'Warm Beige', hex: 0xc68863 },
  { id: 'tan', name: 'Tan', hex: 0xa96f4c },
  { id: 'umber', name: 'Umber', hex: 0x995840 },
  { id: 'bronze', name: 'Bronze', hex: 0x8a5535 },
  { id: 'deep', name: 'Deep Brown', hex: 0x6b3d24 },
  { id: 'ebony', name: 'Ebony', hex: 0x4b2a19 }
];

export const BUILDS = [
  { id: 'slim', name: 'Lean', girth: .87 },
  { id: 'regular', name: 'Medium', girth: 1 },
  { id: 'athletic', name: 'Athletic', girth: 1.06, shoulders: .11, waist: -.1 },
  { id: 'broad', name: 'Broad', girth: 1.14, shoulders: .05 },
  { id: 'full', name: 'Full', girth: 1.19, waist: .15, hips: .07 }
];

export const SHAPES = [
  { id: 'classic', name: 'Masculine', female: false },
  { id: 'narrow', name: 'Feminine', female: true }
];

// Offsets in millimetres at the jaw, cheek and chin. These also move the painted features.
export const FACES = [
  { id: 'oval', name: 'Oval', jaw: 0, cheek: 0, chin: 0 },
  { id: 'round', name: 'Round', jaw: 8, cheek: 10, chin: -14 },
  { id: 'square', name: 'Square', jaw: 13, cheek: 1, chin: -4 },
  { id: 'heart', name: 'Heart', jaw: -7, cheek: 5, chin: 3 },
  { id: 'long', name: 'Long', jaw: -2, cheek: -5, chin: 16 },
  { id: 'angular', name: 'Angular', jaw: 4, cheek: 8, chin: 7 }
];

export const IRIS = [
  { id: 'dark', name: 'Dark brown', hex: 0x412820 },
  { id: 'brown', name: 'Brown', hex: 0x805035 },
  { id: 'hazel', name: 'Hazel', hex: 0x948345 },
  { id: 'green', name: 'Green', hex: 0x678057 },
  { id: 'blue', name: 'Blue', hex: 0x618eb3 },
  { id: 'grey', name: 'Gray', hex: 0x8b999e }
];

const choices = (...names) => names.map(name => ({ id: name.toLowerCase(), name }));
export const EYES = choices('Almond', 'Round', 'Hooded', 'Upturned');
export const BROWS = choices('Soft', 'Straight', 'Arched', 'Thick');
export const FACIAL_HAIR = [
  { id: 'none', name: 'None', stubble: 0 },
  { id: 'stubble', name: 'Stubble', stubble: .9 },
  { id: 'mustache', name: 'Mustache', stubble: 0 },
  { id: 'goatee', name: 'Goatee', stubble: 1 },
  { id: 'beard', name: 'Beard', stubble: 2.4 }
];

// hair: the rig's hair amount (0 short .. 0.5 full .. 1 long), curl & wave the strands' kink (wardrobe.js
// hairSurface), addOn a piece avatar-accessories.js adds behind or on top of the head
export const HAIR_STYLES = [
  { id: 'buzz', name: 'Buzz cut', hair: .02, curl: .1, wave: .3 },
  { id: 'fade', name: 'Fade', hair: 0.04, curl: 0.2, wave: 0.5 },
  { id: 'short', name: 'Short', hair: 0.18, curl: 0.12, wave: 0.01 },
  { id: 'part', name: 'Side part', hair: .31, curl: .35, wave: .23 },
  { id: 'sweep', name: 'Swept', hair: .4, curl: .62, wave: .55 },
  { id: 'pixie', name: 'Pixie', hair: .21, curl: .25, wave: .72 },
  { id: 'coils', name: 'Coils', hair: .5, curl: 2, wave: .8 },
  { id: 'curly', name: 'Curly', hair: 0.5, curl: 1.6, wave: 0.85 },
  { id: 'bob', name: 'Bob', hair: 0.64, curl: 0.12, wave: 0.6 },
  { id: 'straight', name: 'Long', hair: 1, curl: .07, wave: .45 },
  { id: 'wavy', name: 'Wavy', hair: 0.96, curl: 0.62, wave: 0.3 },
  { id: 'ringlets', name: 'Long curls', hair: .92, curl: 1.51, wave: .13 },
  { id: 'center', name: 'Center part', hair: 1, curl: .06, wave: .13 },
  { id: 'sidewaves', name: 'Side waves', hair: .94, curl: .76, wave: .54 },
  { id: 'lob', name: 'Tucked lob', hair: .74, curl: .16, wave: .17 },
  { id: 'fringe', name: 'Bangs', hair: .84, curl: .38, wave: .22 },
  { id: 'ponytail', name: 'Ponytail', hair: 0.22, curl: 0.25, wave: 0.4, addOn: 'ponytail' },
  { id: 'bun', name: 'Bun', hair: .16, curl: .22, wave: .08, addOn: 'bun' },
  { id: 'puffs', name: 'Puffs', hair: 0.17, curl: 1.4, wave: 0.7, addOn: 'puffs' },
  { id: 'receding', name: 'Receding', hair: .09, curl: .2, wave: .25 },
  { id: 'none', name: 'Bald', hair: 0, curl: 0, wave: 0, bald: true }
];

export const HAIR_COLORS = [
  { id: 'jet', name: 'Jet Black', hex: 0x1a1512 },
  { id: 'espresso', name: 'Espresso', hex: 0x3a2a1a },
  { id: 'brown', name: 'Warm Brown', hex: 0x584022 },
  { id: 'honey', name: 'Honey', hex: 0x8f6d43 },
  { id: 'blonde', name: 'Blonde', hex: 0xc9a565 },
  { id: 'ash', name: 'Ash brown', hex: 0x74675b },
  { id: 'auburn', name: 'Auburn', hex: 0x6a2f1c },
  { id: 'ginger', name: 'Ginger', hex: 0xa9552b },
  { id: 'silver', name: 'Silver', hex: 0xb4b2ae },
  { id: 'white', name: 'White', hex: 0xe2dfd5 },
  { id: 'lavender', name: 'Lavender', hex: 0xb79bd8 },
  { id: 'rose', name: 'Rose Pink', hex: 0xd98aa6 },
  { id: 'sky', name: 'Sky Blue', hex: 0x86b6dc },
  { id: 'mint', name: 'Mint', hex: 0x96d3b6 },
  { id: 'purple', name: 'Purple', hex: 0x6c3a9e }
];

// Cuts feed the existing person material in wardrobe.js. The hem is in metres.
// Trim on tops and shoes selects the ordinary cut (0), Santa (1) or elf (2).
export const TOPS = [
  { id: 'tee', name: 'T-shirt', hood: 0, quilt: 0, tailored: 0, maizeBlue: 0, hem: 0.935 },
  { id: 'hoodie', name: 'Hoodie', hood: 1, quilt: 0, tailored: 0, maizeBlue: 0, hem: 0.95 },
  { id: 'puffer', name: 'Puffer', hood: 0, quilt: 1, tailored: 0, maizeBlue: 0, hem: 0.94 },
  { id: 'blazer', name: 'Blazer', hood: 0, quilt: 0, tailored: 1, maizeBlue: 0, hem: 0.982 },
  { id: 'varsity', name: 'Varsity', hood: 0, quilt: 0, tailored: 0, maizeBlue: 1, hem: 0.93 },
  { id: 'santaCoat', name: 'Santa coat', hood: 0, quilt: 0, tailored: 0, maizeBlue: 0, hem: 0.91, trim: 1 },
  { id: 'elfTunic', name: 'Elf tunic', hood: 0, quilt: 0, tailored: 0, maizeBlue: 0, hem: 0.92, trim: 2 }
];

const holly = { id: 'holly', name: 'Holly red', hex: 0xc92635 };
const pine = { id: 'pine', name: 'Pine green', hex: 0x148357 };

export const TOP_COLORS = [
  { id: 'rose', name: 'Dusty Rose', hex: 0xc4898d },
  { id: 'navy', name: 'Michigan Navy', hex: 0x00274c },
  { id: 'camel', name: 'Camel Tan', hex: 0xb08757 },
  { id: 'slate', name: 'Slate Gray', hex: 0x6a6a66 },
  { id: 'maize', name: 'Maize', hex: 0xffcb05 },
  { id: 'forest', name: 'Forest', hex: 0x2f4a3a },
  { id: 'crimson', name: 'Crimson', hex: 0x8c1d2c },
  { id: 'cream', name: 'Cream', hex: 0xe4dcc8 },
  { id: 'purple', name: 'Purple', hex: 0x5e2f8f },
  holly, pine
];

export const BOTTOMS = [
  { id: 'denim', name: 'Denim', hex: 0x4b6688 },
  { id: 'indigo', name: 'Dark Indigo', hex: 0x223250 },
  { id: 'charcoal', name: 'Charcoal', hex: 0x252526 },
  { id: 'black', name: 'Black', hex: 0x121214 },
  { id: 'khaki', name: 'Khaki', hex: 0xb3a07c },
  { id: 'olive', name: 'Olive', hex: 0x55583a },
  { id: 'purple', name: 'Purple', hex: 0x47266e },
  holly,
  { id: 'stripes', name: 'Striped tights', hex: holly.hex, swatch: 'repeating-linear-gradient(165deg, #f9edda 0 16%, #c92635 16% 32%)' }
];

// Sneakers get a rubber sole (and white laces), boots a leather one
export const SHOES = [
  { id: 'white', name: 'White', hex: 0xc8c3b8, sole: 0xd5d1c8, sneaker: 1 },
  { id: 'maize', name: 'Maize', hex: 0xffcb05, sole: 0xe2ded5, sneaker: 1 },
  { id: 'chestnut', name: 'Chestnut', hex: 0x6b3f22, sole: 0x3b2517, sneaker: 0 },
  { id: 'navy', name: 'Navy', hex: 0x1d2b48, sole: 0xe2ded5, sneaker: 1 },
  { id: 'rose', name: 'Rose', hex: 0xd29aa6, sole: 0xe2ded5, sneaker: 1 },
  { id: 'black', name: 'Black', hex: 0x1c1b1a, sole: 0x2a1c14, sneaker: 0 },
  { id: 'purple', name: 'Purple', hex: 0x5b2f8c, sole: 0xe2ded5, sneaker: 1 },
  { id: 'santaBoots', name: 'Santa boots', hex: 0x211d20, sole: 0x161317, sneaker: 0, trim: 1, swatch: 'linear-gradient(#f9edda 27%, #211d20 27%)' },
  { id: 'elfShoes', name: 'Elf shoes', hex: 0x126444, sole: 0x432920, sneaker: 0, trim: 2, swatch: 'linear-gradient(#c92635 27%, #efb74e 27% 34%, #126444 34%)' }
];

export const HEADWEAR = [
  { id: 'none', name: 'None' },
  // flat: how much it presses the hair's volume down (1 flat to the head), so it sits on the hair, not in it
  { id: 'catEars', name: 'Cat Ears', flat: 0.6, legacy: true },
  { id: 'cap', name: 'Cap', flat: 1 },
  { id: 'beanie', name: 'Beanie', flat: 1 },
  { id: 'headband', name: 'Headband', flat: 0.8 },
  { id: 'crown', name: 'Crown', flat: 0.8, legacy: true },
  { id: 'santaHat', name: 'Santa hat', flat: 1 },
  { id: 'elfHat', name: 'Elf hat', flat: 1 },
  { id: 'helmet', name: 'Bike helmet', flat: 1 }
];

// Worn over the face. Putting on or taking off a costume leaves facial hair alone.
const COSTUMES = [
  { id: 'none', name: 'None' },
  { id: 'santaBeard', name: 'Santa beard' }
];

export const EYEWEAR = [
  { id: 'none', name: 'None' },
  { id: 'round', name: 'Round' },
  { id: 'frames', name: 'Square' },
  { id: 'shades', name: 'Shades' }
];

export const BAGS = [
  { id: 'none', name: 'None' },
  { id: 'backpack', name: 'Backpack' }
];

// The accent tints the backpack and the headwear
export const ACCENTS = [
  { id: 'teal', name: 'Teal', hex: 0x2a8a8a },
  { id: 'maize', name: 'Maize', hex: 0xffcb05 },
  { id: 'crimson', name: 'Crimson', hex: 0x9e1b32 },
  { id: 'navy', name: 'Navy', hex: 0x00274c },
  { id: 'lavender', name: 'Lavender', hex: 0xb59ad6 },
  { id: 'charcoal', name: 'Charcoal', hex: 0x3a3a3c },
  { id: 'purple', name: 'Purple', hex: 0x6a35a3 },
  holly, pine
];

// These are shortcuts to ordinary clothing edits, never saved as a separate mode.
export const OUTFITS = {
  santa: { top: 'santaCoat', topColor: 'holly', legwear: 'pants', bottom: 'holly', shoes: 'santaBoots', headwear: 'santaHat', accent: 'holly', costume: 'santaBeard' },
  elf: { top: 'elfTunic', topColor: 'pine', legwear: 'pants', bottom: 'stripes', shoes: 'elfShoes', headwear: 'elfHat', accent: 'pine', costume: 'none' }
};

const gearColors = GEAR_COLORS.map(([name,hex]) => ({id:name.toLowerCase(),name,hex}));
export const LOOK_FIELDS = {
  frameColor: gearColors, helmetColor: gearColors,
  shape: SHAPES, build: BUILDS, skin: SKIN_TONES, face: FACES, eyes: EYES, iris: IRIS, brows: BROWS,
  facial: FACIAL_HAIR, hairStyle: HAIR_STYLES, hairColor: HAIR_COLORS, eyewear: EYEWEAR,
  legwear: [{ id: 'pants', name: 'Pants' }, { id: 'shorts', name: 'Shorts' }],
  top: TOPS, topColor: TOP_COLORS, bottom: BOTTOMS, shoes: SHOES, headwear: HEADWEAR, costume: COSTUMES, bag: BAGS, accent: ACCENTS
};

export const DEFAULT_LOOK = {
  frameColor: 'ink', helmetColor: 'pearl',
  age: 28, fixedHeight: false, fixedGray: false, skin: 'warm', height: 1, build: 'regular', shape: 'classic', shoulders: 0, waist: 0, hips: 0,
  face: 'oval', jaw: 0, chin: 0, cheeks: 0, mouth: 0, eyes: 'almond', eyeSize: 0, iris: 'brown',
  brows: 'soft', browHeight: 0, eyeSpacing: 0, nose: 0, bridge: 0, noseLength: 0, lips: 0, hairline: 0,
  freckles: 0, facial: 'none', hairStyle: 'part', hairColor: 'espresso', gray: 0, eyewear: 'none',
  top: 'puffer', topColor: 'navy', legwear: 'pants', bottom: 'charcoal', shoes: 'navy', headwear: 'none', costume: 'none', bag: 'none', accent: 'navy'
};

export const RANGES = {
  age: [8, 85], height: [HEIGHT_MIN, HEIGHT_MAX, .002], shoulders: [-50, 50], waist: [-50, 50], hips: [-50, 50],
  jaw: [-50, 50], chin: [-50, 50], cheeks: [-50, 50], mouth: [-50, 50], eyeSize: [-50, 50],
  eyeSpacing: [-50, 50], browHeight: [-50, 50], noseLength: [-50, 50], hairline: [-50, 50],
  nose: [-50, 50], bridge: [-50, 50], lips: [-50, 50], freckles: [0, 100], gray: [0, 100]
};

// 1.765 m at scale 1: the height in feet and inches, rounded to the nearest inch (4'5" .. 6'3")
export function heightLabel(scale) {
  const inches = Math.round(BASE_HEIGHT * scale / .0254);
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
}

// A child's shorter stature follows the age control. Editing height separately still works at any age.
export const growth = years => Math.min(1, (780 + (years - 8) * 22) / 1000);
export const graying = years => Math.max(0, Math.round((years - 38) * 1.7));

// Starting points for a new player. Keep height and gray hair linked to age
// until the player adjusts them, just as when starting from scratch.
function starter(name, age, features, guestId) {
  return { name, guestId, look: { ...DEFAULT_LOOK, age, height: growth(age), gray: graying(age), ...features } };
}

export const STARTERS = [
  starter('Game Day', 21, {
    skin: 'bronze', build: 'athletic', face: 'square', brows: 'thick', iris: 'dark', hairStyle: 'coils', hairColor: 'jet',
    top: 'varsity', topColor: 'navy', bottom: 'denim', shoes: 'maize'
  }, 'game-day'),
  starter('Explorer', 10, {
    skin: 'tan', shape: 'narrow', face: 'round', eyes: 'round', freckles: 42, hairStyle: 'puffs', hairColor: 'brown',
    top: 'hoodie', topColor: 'rose', bottom: 'indigo', shoes: 'white', bag: 'backpack', accent: 'teal'
  }, 'explorer'),
  starter('Downtown', 42, {
    skin: 'golden', shape: 'narrow', build: 'slim', face: 'heart', brows: 'arched', eyes: 'upturned', eyewear: 'frames',
    hairStyle: 'bob', hairColor: 'jet', top: 'blazer', topColor: 'camel', bottom: 'black', shoes: 'black'
  }, 'downtown'),
  starter('Snow Day', 34, {
    skin: 'fair', build: 'broad', face: 'angular', eyes: 'hooded', iris: 'green', hairColor: 'auburn', facial: 'beard',
    headwear: 'beanie', accent: 'crimson', top: 'puffer', topColor: 'forest', bottom: 'khaki', shoes: 'chestnut'
  }, 'snow-day'),
  starter('Santa', 69, {
    skin: 'peach', build: 'full', face: 'round', eyewear: 'round', hairStyle: 'short', hairColor: 'white', ...OUTFITS.santa
  }),
  starter('Elf', 13, {
    skin: 'warm', shape: 'narrow', face: 'oval', iris: 'hazel', freckles: 57, hairStyle: 'wavy', ...OUTFITS.elf
  })
];

// Only everyday looks opt in. The id travels with the game, never in the family roster.
const guests = STARTERS.filter(s => s.guestId);

const pick = (field, id) => LOOK_FIELDS[field].find(o => o.id === id) || LOOK_FIELDS[field].find(o => o.id === DEFAULT_LOOK[field]);

const dyes = Object.keys(LOOK_FIELDS).filter(k => LOOK_FIELDS[k][0].hex !== undefined);
const tint = (n,key) => n[key+'Hex'] ? rgb(n[key+'Hex']) : pick(key,n[key]).hex;

export function normalizeLook(look) {
  const out = {};
  for (const [field, [min, max, step]] of Object.entries(RANGES)) {
    const v = look?.[field];
    out[field] = Number.isFinite(v) ? Math.max(min, Math.min(max, step ? v : Math.round(v))) : DEFAULT_LOOK[field];
  }
  for (const field of Object.keys(LOOK_FIELDS)) out[field] = pick(field, look?.[field]).id;
  for (const field of dyes) {
    const hex = customHex(look?.[field+'Hex']);
    if (hex) out[field+'Hex'] = hex;
  }
  out.fixedHeight = look?.fixedHeight === true;
  out.fixedGray = look?.fixedGray === true;
  return out;
}

// Record the choice itself. Dragging past an age whose suggestion happens to
// match a manually chosen value must not start moving that control again.
export function editLook(draft, field, value) {
  if (field === 'outfit') {
    for (const key of Object.keys(OUTFITS[value])) delete draft[key+'Hex'];
    Object.assign(draft, OUTFITS[value]);
    return;
  }
  // Start each piece in its usual colour. Both dyes are still editable.
  if (field === 'top' || field === 'headwear') {
    const dye = field === 'top' ? 'topColor' : 'accent';
    for (const pieces of Object.values(OUTFITS)) if (pieces[field] === value) {
      draft[dye] = pieces[dye];
      delete draft[dye+'Hex'];
    }
  }
  if (field === 'age') {
    // Older saves can already have independent height and hair choices.
    draft.fixedHeight ||= Math.abs(draft.height - growth(draft.age)) > .001;
    draft.fixedGray ||= draft.gray !== graying(draft.age);
    if (!draft.fixedHeight) draft.height = growth(value);
    if (!draft.fixedGray) draft.gray = graying(value);
  } else if (field === 'height') draft.fixedHeight = true;
  else if (field === 'gray') draft.fixedGray = true;
  if (dyes.includes(field)) delete draft[field+'Hex'];
  draft[field] = value;
}

export const sameLook = (a, b) => Object.keys(DEFAULT_LOOK).every(k => a[k] === b[k]) &&
  dyes.every(k => a[k+'Hex'] === b[k+'Hex']);
// Null keeps the original seeded rig. Both guests and saved avatars use the editor's material.
export const isCustom = look => !!look;

// The rig's side of a look (PersonRig.applyLook): unmodified players use PLAYER_LOOK exactly
export function rigLook(look) {
  if (!isCustom(look)) return { ...PLAYER_LOOK, female: false };
  const n = normalizeLook(look);
  const style = pick('hairStyle', n.hairStyle);
  return {
    seed: CUSTOM_SEED,
    scale: n.height,
    girth: pick('build', n.build).girth,
    clearance: .0012 * Math.max(0, n.waist, n.hips, n.shoulders * .68) + (n.build === 'full' ? .025 : 0),
    female: pick('shape', n.shape).female,
    hair: style.hair
  };
}

// The material's side of a look (pedestrians.js setAvatarLook), written into `out`
export function resolveLook(look, out = {}) {
  const n = normalizeLook(look);
  const top = pick('top', n.top), style = pick('hairStyle', n.hairStyle), shoe = pick('shoes', n.shoes);
  const accent = tint(n,'accent');
  out.frame = tint(n,'frameColor');
  out.helmet = tint(n,'helmetColor');
  out.look = n;
  out.face = pick('face', n.face);
  out.iris = tint(n,'iris');
  out.build = pick('build', n.build);
  out.young = Math.max(0, (19 - n.age) / 11);
  out.age = Math.min(1, Math.max(0, (n.age - 28) / 53));
  out.skin = tint(n,'skin');
  out.hair = tint(n,'hairColor');
  out.top = tint(n,'topColor');
  out.shirt = n.topColor === 'cream' ? 0xb9c5d6 : 0xe8e6e0;
  out.legs = tint(n,'bottom');
  out.upper = tint(n,'shoes');
  out.sole = shoe.sole;
  out.pack = accent;
  out.accent = accent;
  out.bald = style.bald ? 1 : 0;
  out.tailored = top.tailored;
  out.hood = top.hood;
  out.quilt = top.quilt;
  out.maizeBlue = top.maizeBlue;
  out.sneaker = shoe.sneaker;
  out.coatTrim = top.trim || 0;
  out.bootTrim = shoe.trim || 0;
  out.shortSleeves = n.top === 'tee' ? 1 : 0;
  out.shorts = n.legwear === 'shorts' ? 1 : 0;
  out.stripes = n.bottom === 'stripes' ? 1 : 0;
  out.costume = n.costume;
  out.hasPack = n.bag === 'backpack' ? 1 : 0;
  out.stubble = pick('facial', n.facial).stubble;
  out.curl = style.curl;
  out.wave = style.wave;
  out.hem = top.hem;
  out.headwear = n.headwear;
  out.flat = pick('headwear', n.headwear).flat || 0;
  out.eyewear = n.eyewear;
  out.hairAddOn = style.addOn || 'none';
  return out;
}

// Keep each player's slot stable when somebody else plays. Older versions
// stored just { look }. Retain that field for the selected character too.
const validLook = value => value && typeof value === 'object' && !Array.isArray(value);
const cleanName = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 24) : '';
// Names, outfits and roster positions can all change. Old profiles have
// a repeatable first ID until the next roster write saves it with them.
const avatarId = () => crypto.getRandomValues(new Uint32Array(4)).join('-');

export class AvatarProfiles {
  constructor(storage, random = Math.random) {
    this.random = random;
    this.profiles = [];
    this.active = -1;
    this.saved = true;
    try {
      this.storage = storage ?? globalThis.localStorage;
      const data = JSON.parse(this.storage.getItem(AVATAR_KEY));
      if (Array.isArray(data?.profiles)) {
        const used = new Set();
        for (const [index, profile] of data.profiles.entries()) {
          if (!validLook(profile?.look)) continue;
          if (index === data.active) this.active = this.profiles.length;
          let id = typeof profile.id === 'string' && /^(?:old-\d+|\d+(?:-\d+){3})$/.test(profile.id) ? profile.id : 'old-' + index;
          if (used.has(id)) id = avatarId();
          used.add(id);
          const saved = { id, name: cleanName(profile.name) || this.nextName(), look: normalizeLook(profile.look) };
          const dog = normalizeDog(profile.dog);
          if (dog) saved.dog = dog;
          this.profiles.push(saved);
        }
      }
      if (!this.profiles.length && validLook(data?.look)) {
        this.profiles.push({ id:'old-0', name: this.nextName(), look: normalizeLook(data.look) });
      }
      if (this.profiles.length && this.active < 0) this.active = 0;
    } catch {
      // A blocked storage API or invalid JSON still allows local play.
    }
  }

  get look() { return this.profiles[this.active]?.look ?? null; }
  get dog() { return this.profiles[this.active]?.dog ?? null; }
  get passportKey() { return this.look ? 'avatar.' + this.profiles[this.active].id : 'guest.' + this.guest.guestId; }

  // Browsing and cancelling must return to the same guest. Only a new
  // game draws another, and saving any avatar takes precedence immediately.
  get guest() {
    if (this.look) return null;
    return this._guest ?? this.resetGuest();
  }

  get playLook() { return this.look ?? this.guest.look; }

  restoreGuest(id) {
    if (!this.look) this._guest = guests.find(s => s.guestId === id);
  }

  resetGuest() {
    if (this.look) return null;
    const choices = guests.filter(s => s !== this._guest);
    this._guest = choices[Math.floor(this.random() * choices.length)];
    return this._guest;
  }

  nextName() {
    let i = this.profiles.length + 1;
    while (this.profiles.some(p => p.name === 'Player ' + i)) ++i;
    return 'Player ' + i;
  }

  save(index, name, look, pet = this.profiles[index]?.dog) {
    if (index !== -1 && !this.profiles[index]) return false;
    const label = cleanName(name) || this.profiles[index]?.name || this.nextName();
    const slot = index === -1 ? this.profiles.length : index;
    const id = this.profiles[slot]?.id ?? avatarId();
    this.profiles[slot] = { id, name: label, look: normalizeLook(look) };
    const dog = normalizeDog(pet);
    if (dog) this.profiles[slot].dog = dog;
    return this.select(slot);
  }

  select(index) {
    if (!this.profiles[index]) return false;
    this.active = index;
    return this.persist();
  }

  remove(index) {
    if (!this.profiles[index]) return false;
    this.profiles.splice(index, 1);
    if (index < this.active) --this.active;
    else if (index === this.active) this.active = Math.min(index, this.profiles.length - 1);
    return this.persist();
  }

  persist() {
    // A single write saves the roster and active selection together. Keep
    // changes in memory if the browser refuses it, and retry on the next save.
    try {
      const { active, profiles, look } = this;
      if (look) this.storage.setItem(AVATAR_KEY, JSON.stringify({ v: 3, active, profiles, look }));
      else this.storage.removeItem(AVATAR_KEY);
      this.saved = true;
    } catch {
      this.saved = false;
    }
    return this.saved;
  }
}

export function loadLook(storage) {
  return new AvatarProfiles(storage).look;
}

export function saveLook(look, storage) {
  const saves = new AvatarProfiles(storage);
  return look ? saves.save(saves.active, '', look) : saves.remove(saves.active);
}
