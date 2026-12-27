// One shared filtered tile for the skinned characters. All the material
// coordinates move with the bind pose, including on a bike or in a kayak.
import { If, abs, atan, color, cos, float, fract, length, max, min, mix, sin, smoothstep, step, texture, vec2, vec3 } from 'three/tsl';
import { surfaceGrain, surfaceTile } from './surface-tile.js';

export const HAIR_JOIN = .46;
let tile;
function fibers() {
  if (tile) return tile;
  const n = 256, data = new Uint8ClampedArray(n * n * 4);
  const { rand, noise } = surfaceGrain(34833);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = i / n, y = j / n;
      const p = (i + j * n) * 4;
      const wave = x + noise(x, y, 4, 2) * .14 + noise(x, y, 16, 4) * .009;
      const tuft = noise(wave, y, 16, 2), lock = noise(wave, y, 32, 4);
      const strand = noise(wave, y, 128, 4), gloss = noise(wave, y, 64, 2);
      data[p] = 35 + tuft * 55 + lock * 49 + strand * 107 + (rand() - .5) * 27;
      data[p + 1] = tuft * 119 + lock * 81 + gloss * 40 + strand * 15;
      // A coarse bias weave and the less directional flecks of wool.
      const twill = (i + j) & 3;
      data[p + 2] = 87 + twill * 15 + (rand() - .5) * 51 + noise(x, y, 32) * 37;
      data[p + 3] = noise(x, y, 8) * 73 + noise(x, y, 32) * 57 + noise(x, y, 128) * 79 + rand() * 46;
    }
  }
  tile = surfaceTile('Strands and woven cloth', new Uint8Array(data.buffer), n);
  return tile;
}

// Use the same cut at every distance, including on actors with
// intermediate hair lengths such as bus passengers. 0 = long, 1 = bob.
export function crowdCutLength(volume, lane) {
  return max(smoothstep(.14, .9, lane(79)), smoothstep(.67, .98, volume).oneMinus());
}

export function combCrowdHair(p, angle, fall, info, lane, { isLong, hairAmount, knit, bald, hood, hasPack, detail }) {
  const a = angle.mul(Math.PI * 2);
  // Different parts, lengths and curl on the same crowd mesh.
  // The first long ring and the cap at HAIR_JOIN share a frame.
  const along = mix(fall, fall.mul(1.41).add(HAIR_JOIN), isLong);
  const wave = lane(31), part = lane(47).sub(.5);
  const tight = smoothstep(.61, .91, wave);
  const x = sin(a.add(Math.PI / 2)), z = sin(a);
  const arch = smoothstep(.01, .25, along).mul(smoothstep(.68, .985, along).oneMinus());
  const free = hairAmount.mul(bald.oneMinus()).mul(knit.oneMinus());
  const ripple = sin(a.mul(7).add(along.mul(9))).mul(sin(a.mul(4).sub(along.mul(6))));
  const front = smoothstep(.02, .91, z);
  const flowing = step(.67, info.w);
  const bangs = smoothstep(.66, .93, lane(83).oneMinus()).mul(flowing).mul(knit.oneMinus());
  const lift = tight.mul(ripple.mul(.005).add(.007)).mul(arch).mul(free).mul(front.mul(-.41).add(1));
  const brush = arch.mul(front).mul(free);
  p.addAssign(vec3(x, along.oneMinus(), z).mul(lift));
  // Sweep tangentially around the skull. Translating across it
  // exposed dots of skin through the temple opposite the part.
  const sweep = part.mul(flowing.mul(.028).add(.021)).mul(brush);
  p.x.addAssign(sweep.mul(z));
  p.z.subAssign(sweep.mul(x));
  p.y.addAssign(brush.mul(x.mul(part).mul(.022).sub(.001)));
  // A parted cut turns up from the forehead before falling on
  // either side. Keep the last ring close to the sloping brow.
  const atPart = smoothstep(.0, .63, abs(x)).oneMinus();
  const root = smoothstep(.27, .89, along).mul(smoothstep(.6, .77, along).mul(isLong).oneMinus());
  const rise = root.mul(front).mul(flowing).mul(free).mul(atPart.mul(.002).add(.004));
  const parting = atPart.mul(brush).mul(flowing);
  p.y.subAssign(parting.mul(.004));
  p.y.addAssign(rise);
  p.z.subAssign(rise.mul(.4));
  const below = smoothstep(HAIR_JOIN, .86, along).mul(isLong.oneMinus()).mul(flowing).mul(free);
  const under = below.mul(mix(smoothstep(.65, .96, z).mul(-.91).add(1), smoothstep(.33, .78, z).oneMinus(), bangs));
  p.x.subAssign(x.mul(.023).mul(under));
  p.z.subAssign(z.mul(.024).mul(under));
  const fringe = below.mul(bangs).mul(front);
  p.y.subAssign(fringe.mul(sin(a.mul(9)).mul(.003).add(.025).add(x.mul(part).mul(.035))));
  p.z.addAssign(fringe.mul(.01));
  p.x.addAssign(fringe.mul(part).mul(.024));
  if (detail === 1) {
    // Lift a swept forelock, or let it fall just over the brow.
    // Keep the last ring fitted and the shared drape seam fixed.
    const fringe = smoothstep(.15, .8, lane(53)).oneMinus();
    const flow = sin(a.mul(8).add(along.mul(4)).sub(part.mul(4)));
    const curl = ripple.mul(.002).add(flow.mul(.001)).mul(tight);
    const cap = sin(along.mul(Math.PI).min(Math.PI)).mul(front).mul(free).mul(flowing.mul(-.82).add(1));
    const quiff = mix(.008, -.002, fringe).add(flow.mul(.0017)).add(curl);
    const turn = part.mul(.021).mul(tight.oneMinus());
    p.addAssign(vec3(turn.mul(z), quiff, fringe.mul(.004).add(curl).sub(turn.mul(x))).mul(cap));
  }
  const drop = fall.mul(isLong).mul(hairAmount).mul(bald.oneMinus());
  If(drop.greaterThan(0), () => {
    const sweepSide = smoothstep(.7, .8, angle).mul(2).sub(1);
    const sidePart = sweepSide.mul(part);
    const edge = smoothstep(.71, .998, z);
    const arc = smoothstep(0, .092, drop).mul(smoothstep(.085, .28, drop).oneMinus()).mul(edge).mul(bangs.oneMinus());
    const forelock = lane(53).mul(.008).add(.004).sub(sidePart.mul(.013));
    p.y.subAssign(arc.mul(forelock));
    p.x.subAssign(sweepSide.mul(arc).mul(.004));
    const spread = smoothstep(0, .082, drop).mul(smoothstep(.09, .34, drop).oneMinus());
    p.x.addAssign(sweepSide.mul(bangs).mul(spread).mul(edge).mul(.006));
    p.z.addAssign(arc.mul(.006));
    // A low side part can cross a wide brow. Roll the locks over
    // its curvature rather than letting the temple poke through.
    const forehead = max(0, p.y.sub(1.656)).toVar();
    const brow = float(.093).sub(p.x.mul(p.x).mul(7.7)).sub(forehead.mul(forehead).mul(8.5));
    const temple = smoothstep(.38, .78, z).mul(smoothstep(.01, .05, drop)).mul(smoothstep(.17, .33, drop).oneMinus());
    p.z.addAssign(max(0, brow.sub(p.z)).mul(temple));
    // Vary the whole shape from a jaw-length bob to long loose
    // waves. Let the sides part at each shoulder, with the front
    // locks over the chest and the back clear of a hood or pack.
    const cut = crowdCutLength(info.w, lane);
    const tip = drop.mul(drop).mul(drop);
    const radial = p.x.mul(9.5).toVar();
    const tuck = smoothstep(.085, .36, drop).mul(smoothstep(.06, .94, z))
      .mul(max(smoothstep(.086, .41, radial.mul(part)), bangs.mul(.47)));
    const wisps = sin(a.mul(7).add(wave.mul(5))).mul(.011).add(.034).sub(cut.mul(.046));
    const length = cut.mul(-.17).add(.314);
    const depth = drop.mul(length).sub(front.mul(wisps).mul(tip));
    const path = z.sub(tuck.mul(.52));
    const over = smoothstep(-.46, .71, path);
    // A bob ends above the collar. Only bend over the pack or
    // fan out across the shoulders if the ends reach that far.
    const rests = smoothstep(.152, .216, length);
    const reach = mix(.199, .252, hasPack);
    const shoulder = mix(smoothstep(.068, reach, depth), smoothstep(.094, .223, depth), over).mul(rests);
    const saddle = smoothstep(.01, .61, abs(path)).oneMinus();
    const bridge = saddle.mul(max(0, depth.sub(.158)));
    const curl = sin(drop.mul(11.6).add(a.mul(4)).add(wave.mul(5))).mul(wave).mul(.012).mul(smoothstep(.12, .48, drop));
    const taper = tip.mul(.012).add(shoulder.mul(.016).mul(front)).add(tuck.mul(.004));
    p.x.addAssign(radial.mul(curl.sub(taper).add(saddle.mul(shoulder).mul(.023))));
    p.y.addAssign(drop.mul(.294).sub(depth).add(bridge));
    const pack = info.z.sub(1).mul(.216).add(.146).mul(hasPack);
    const back = max(pack, hood.mul(.076)).add(.122).negate();
    const chest = info.z.mul(.088).add(smoothstep(.207, .302, depth).mul(.019)).add(hasPack.mul(.018));
    const contour = mix(back, chest, over).add(path.mul(.012)).add(abs(x).mul(.023).mul(over.oneMinus()));
    const loose = mix(p.z.sub(tuck.mul(.055)), contour, shoulder.mul(.94));
    const inward = mix(.022, mix(.01, .001, hasPack), rests);
    p.z.assign(loose.add(curl.mul(z)).sub(inward.mul(tip).mul(z)));
    // The folded sides of a hood are wider than the neck.
    const collar = smoothstep(.018, .112, abs(p.z.add(.095))).oneMinus()
      .mul(smoothstep(1.443, 1.546, p.y).oneMinus()).mul(hood).mul(isLong);
    p.x.addAssign(radial.mul(.036).mul(collar));
  });
}

// q.xy runs around the scalp and down each meridian, continuing down
// the longer locks. Taper the lift and value at the crown and roots.
export function hairSurface(q, tint, skin, style, long, dx, dy, height, skinWeight, gray = null, tie = null) {
  const scale = vec2(3, mix(.9, 1.75, long));
  const along = q.y.mul(scale.y).add(long.mul(HAIR_JOIN * .9));
  const a = q.x.mul(6.283185);
  const brow = sin(a);
  const front = smoothstep(.14, .93, brow);
  const part = style.y.sub(.5);
  const tight = smoothstep(.61, .91, style.x);
  // Sweep round the forehead, then hang straight down at the back.
  // The two sides of the part turn away from one another.
  const split = cos(a).add(part.mul(1.25)).sub(along.mul(.13));
  const direction = smoothstep(-.27, .27, split).sub(.5);
  const wave = sin(along.mul(7.3).add(style.y.mul(6)).add(a.mul(3)));
  const turn = sin(along.mul(21).add(a.mul(11)).add(wave.mul(1.7)));
  const curl = wave.mul(style.x).mul(.042).add(turn.mul(.022).mul(tight));
  const sweep = part.mul(.69).add(direction.mul(.16)).mul(front).add(part.mul(.19));
  const flow = smoothstep(0, .94, along).mul(sweep).add(curl);
  let st = vec2(q.x.mul(3).add(style.y).add(flow), along.add(style.x));
  const own = gray ? step(0, gray) : null;
  if (!own) {
    // In the long cuts the mesh itself sweeps from the part to the
    // cheek. Keep strands running with that curve even near the seam.
    const loose = smoothstep(.55, .89, style.z);
    const comb = q.x.mul(4).add(style.y).add(curl.mul(.42)).add(wave.mul(.012));
    st = mix(st, vec2(comb, along.mul(.74).add(style.x)), loose);
  }
  if (own) {
    const down = q.y.mul(scale.y).add(long.mul(.9));
    const wave = q.x.mul(25.133);
    const kink = sin(down.mul(7).add(wave)).mul(style.x).mul(.039);
    // Comb outwards from the part. Tighter curls turn back on themselves.
    const lock = q.x.mul(4).add(style.y).add(kink).add(smoothstep(0, .97, down).mul(.16));
    const turn = smoothstep(1.28, 1.92, style.x);
    const ring = sin(wave.mul(4).add(down.mul(14))).add(down.mul(32));
    let comb = vec2(lock.add(sin(ring).mul(.06).mul(turn)), down);
    if (tie) {
      // Follow the head from temple to elastic. Three complete turns
      // of the repeating tile meet under the tie, including at the nape.
      const a = q.x.mul(6.283185);
      const x = cos(a).mul(sin(q.y.mul(1.81))).mul(.094);
      const h = q.z.sub(tie);
      const side = atan(x, h).mul(3 / 6.283185);
      const back = sin(a).mul(sin(q.y.mul(1.83)));
      comb = mix(comb, vec2(side.add(back.mul(.056)), back.mul(.74)), step(1, tie));
    }
    st = mix(st, comb, own);
  }
  const yarn = texture(fibers(), st).grad(dx.xy.mul(scale), dy.xy.mul(scale)).toVar();
  const wool = vec2(yarn.a.sub(.5).mul(1.48).add(.5), yarn.a);
  let fibersRG = mix(yarn.rg, wool, smoothstep(.61, .92, style.x).mul(.47));
  if (own) {
    // The wool channel is less directional, including at the clipper line.
    const cropped = smoothstep(.05, .1, style.z).oneMinus();
    const tight = max(cropped, smoothstep(1.04, 1.82, style.x));
    fibersRG = mix(fibersRG, mix(yarn.rg, wool, tight), own).toVar();
  }
  const forehead = own ? smoothstep(.5, .715, brow) : smoothstep(-.22, .17, brow);
  const falls = smoothstep(.51, .6, style.z);
  const root = mix(1, forehead, falls).mul(long.oneMinus());
  // Fade the bump before the roots meet the skin. Otherwise the
  // sun catches the last row of hairs as a bright rim on the brow.
  const ends = smoothstep(.83, 1, q.y);
  const lit = smoothstep(.79, .933, q.y).mul(root).oneMinus();
  const lift = smoothstep(.05, .34, q.y.add(long)).mul(ends.oneMinus().mul(.6).add(.4)).mul(lit);
  height.assign(fibersRG.y.sub(.5).mul(.00092).mul(lift));
  const high = fibersRG.x.mul(1.21).add(.416);
  const dark = smoothstep(.0, .35, q.y.add(long)).mul(.37).add(.62);
  // Individual lighter strands, first around the temples.
  if (gray) {
    const amount = max(0, gray);
    const at = amount.add(q.y.mul(.085).mul(long.oneMinus())).sub(fibersRG.x);
    const white = smoothstep(-.05, .39, at).mul(smoothstep(.0, .54, amount));
    tint = mix(tint, vec3(.64, .61, .57), mix(amount.pow(1.6), white, .24));
  }
  let base = tint.add(vec3(.006, .005, .004)).mul(high.mul(high).mul(dark));
  // A few strands reach past their neighbours. Blend into the scalp at
  // the actual root, leaving the locks that fall to the shoulders solid.
  const fringe = yarn.r.sub(.5).mul(.074).add(yarn.a.sub(.5).mul(.033));
  // The shared haircut has fewer rings. Finish the fade before that
  // wider last strip disappears into the head. Its tint meets the skin.
  // Carry the darker temple pigment up between the roots. Leave the
  // centre of the forehead and the nape at their natural skin tone.
  const temple = front.mul(front.oneMinus());
  const crowdEdge = vec3(.842, .943, temple.mul(-.81).add(.975));
  const edge = own ? mix(crowdEdge, vec3(.905, .977, temple.mul(-.5).add(.902)), own) : crowdEdge;
  let blend;
  if (!own) {
    // Short cuts show progressively more scalp at the temples and
    // the nape. Keep the fringe and the start of the drape opaque.
    const clipped = smoothstep(.064, .394, style.z).oneMinus();
    const fade = clipped.mul(.66).add(.225).mul(front.mul(.9).oneMinus()).mul(root);
    const fleck = yarn.a.sub(.5);
    const depth = q.y.add(fleck.mul(.115)).add(fringe);
    const taper = smoothstep(mix(.78, .42, clipped), .94, depth);
    const arch = smoothstep(.76, 1, brow).oneMinus().mul(front);
    const recession = clipped.mul(arch).mul(style.x.mul(.19).add(.04)).add(clipped.mul(.035));
    blend = max(smoothstep(.805, .952, depth.add(recession)).mul(root), taper.mul(fade));
    const buzz = smoothstep(.028, .108, style.z).oneMinus();
    blend = max(blend, yarn.a.mul(.462).mul(buzz));
    const groove = smoothstep(.006, .07, abs(split.add(fleck.mul(.03)))).oneMinus()
      .mul(front).mul(smoothstep(.04, .22, along)).mul(tight.oneMinus()).mul(root);
    const roots = smoothstep(.56, .91, q.y).mul(root).mul(clipped.oneMinus());
    const splitRoot = smoothstep(.015, .12, abs(cos(a))).oneMinus().mul(front)
      .mul(falls).mul(smoothstep(.36, .8, along).oneMinus());
    base = mix(base.mul(roots.mul(-.34).add(1)).mul(splitRoot.mul(-.15).add(1)), skin, groove.mul(.024));
  } else {
    blend = smoothstep(edge.x, edge.y, q.y.add(fringe)).mul(root);
    const clip = smoothstep(.05, .08, style.z).oneMinus();
    const stubble = smoothstep(.023, .036, style.z).oneMinus();
    const temples = smoothstep(1.643, 1.708, q.z.add(yarn.a.sub(.5).mul(.032))).oneMinus();
    const trim = mix(temples.mul(.975), yarn.a.mul(.66), stubble);
    blend = max(trim.mul(clip).mul(own), blend);
  }
  skinWeight.assign(blend);
  return mix(base, skin.mul(edge.z), skinWeight);
}

// Keep thin stitching under a pixel, including its normal relief.
// All footprints are computed ahead of the material's part branches.
function seam(d, radius, pixel) {
  const r = max(pixel.mul(.5), float(radius));
  return smoothstep(r.sub(pixel.mul(.5)), r.add(pixel.mul(.5)), abs(d)).oneMinus()
    .mul(float(radius).div(r));
}

function weave(uv, du, dv, scale = 6) {
  return texture(fibers(), uv.mul(scale)).grad(du.mul(scale), dv.mul(scale)).ba.sub(.5).toVar();
}

const plane = p => vec2(p.x.add(p.z.mul(.49)), p.y.add(p.z.mul(.18)));
const across = p => vec2(p.y.add(p.z.mul(.60)), p.x.mul(.58));
const repeat = (p, period) => fract(p.div(period).add(.5)).sub(.5).mul(period);

// Filled channels of a stitched winter coat. Round the raised centres,
// pinch the seams, leave the cloth between them to catch the light.
function quilting(line, pixel, strength, height) {
  const stitch = abs(repeat(line, .088));
  const ridge = smoothstep(0, .032, stitch);
  height.addAssign(ridge.sub(.6).mul(.0055).mul(strength));
  const lineShade = seam(stitch, .0027, pixel).mul(.24);
  return ridge.mul(.16).sub(lineShade).sub(.13).mul(strength).add(1);
}

// A belted coat and a pointed tunic, cut in the same bind space as the
// jacket. Reuse its weave and bump map, including on the bent torso.
const fleece = () => color(0xfff5e4);
const scarlet = () => color(0xcd2736);
const brass = () => color(0xffc65b);
const edging = elf => mix(fleece(), scarlet(), elf);
function festiveCoat(q, cloth, fabric, front, px, style, height) {
  const elf = step(1.5, style);
  const x = abs(q.x), y = q.y;
  const edge = edging(elf);
  const grain = fabric.x.mul(.35).add(fabric.y.mul(.47)).add(1);
  const points = abs(repeat(q.x, .092)).mul(1.55);
  const yoke = mix(x.mul(.4).add(1.422), x.mul(-.26).add(1.416).sub(points), elf);
  const ruff = smoothstep(-.004, .004, y.sub(yoke));
  const hem = smoothstep(.997, 1.002, y.add(elf.mul(.026))).oneMinus();
  const placket = seam(q.x, mix(.031, .009, elf), px).mul(front);
  const border = max(ruff, max(hem, placket));
  const clothShade = grain.sub(seam(border.sub(.5), .48, px).mul(.18));
  const shell = mix(cloth, edge, border).mul(clothShade);
  const stitch = seam(y.sub(.977), .0023, px).max(seam(q.x.abs().sub(.011), .0018, px).mul(front));
  const glitter = brass().mul(smoothstep(-.022, .032, q.x).mul(.31).add(.79));
  const button = vec2(q.x, repeat(y.sub(1.197), .078));
  const studs = seam(length(button), .012, px)
    .mul(seam(y.sub(1.275), .112, px)).mul(front);
  const highlight = seam(length(button.add(vec2(.003, -.004))), .004, px);
  const buttons = mix(color(0x302423), glitter, elf).add(highlight.mul(.21));
  const overcoat = mix(mix(shell, glitter, stitch.mul(elf).mul(ruff.oneMinus())), buttons, studs);

  const waist = y.sub(1.104);
  const half = mix(.041, .029, elf);
  const belt = seam(waist, half, px);
  const welt = seam(abs(waist).sub(half).add(.006), .0015, px);
  const leather = mix(color(0x211b1c), color(0x492626), elf).mul(grain.add(welt.mul(1.15)));
  const corner = vec2(x.sub(.048), abs(waist).sub(.035)).add(elf.mul(.011));
  const buckle = length(max(corner, vec2(0))).sub(.01);
  const frame = seam(buckle, .0067, px).mul(front);
  const pin = seam(waist, .0031, px).mul(seam(q.x.sub(.026), .024, px)).mul(front);
  const metal = frame.max(pin);
  const shine = glitter.mul(smoothstep(-.008, .002, buckle).mul(.62).add(.78));
  height.assign(fabric.y.mul(.001).add(border.mul(.003).mul(belt.oneMinus())).add(belt.mul(.004))
    .add(studs.mul(.005)).add(metal.mul(.005)));
  return mix(mix(overcoat, leather, belt), shine, metal);
}

// Collar, yoke, pockets, placket and closure. cut is a set of four
// per-actor flags (hood, quilted shell, team colours, backpack).
const campusTrim = cloth => mix(color(0xffc324), color(0x0d2647), step(.25, cloth.r));
const edgeShade = d => smoothstep(0, .019, abs(d)).oneMinus();
export function jacket(q, cloth, shirt, under, tailored, cut, dx, dy, px, height, skinWeight, personal = false, style = null, short = null) {
  const fabric = weave(plane(q), plane(dx), plane(dy));
  const x = abs(q.x), y = q.y, front = smoothstep(.015, .062, q.z);
  const back = smoothstep(.02, .053, q.z.negate());
  // Run the neckline up the sides of the neck with the crew seam.
  // A level cut exposes skin across the shoulders outside a jacket.
  const neckline = y.sub(min(x, .068).mul(.16)).add(front.mul(.004));
  const neck = smoothstep(1.490, 1.499, neckline);
  skinWeight.assign(neck);
  const torso = smoothstep(.936, .944, y).mul(neck.oneMinus());
  const exposed = smoothstep(1.46, 1.5, y);
  const shoulder = y.sub(1.38).add(x.mul(.21)).add(back.mul(.032));
  const panel = smoothstep(.002, .008, shoulder);
  const hem = smoothstep(.955, .982, y).oneMinus();
  const seamSide = seam(x.sub(.119).add(y.sub(1.12).mul(.072)), .0021, px).mul(front.add(back));
  const edge = seam(shoulder, .002, px);
  const storm = cut.y.mul(panel.oneMinus()).mul(hem.oneMinus());
  const puff = quilting(y.add(x.mul(.042)).add(fabric.y.mul(.003)), px, storm, height);

  const zip = seam(x, .0064, px).mul(front).mul(tailored.oneMinus());
  // Resolve individual teeth in a portrait, fading back to a single fine seam at distance.
  const detail = personal ? smoothstep(.0006, .002, px).oneMinus() : null;
  const rail = seam(x, .0017, px).mul(zip);
  const teeth = personal ? rail.mul(sin(y.mul(1660).add(q.x.mul(1100))).mul(detail).mul(.29).add(.71)) : rail;
  const piping = seam(x.sub(.011), .0014, px).mul(front);
  const opening = max(0, y.sub(1.24).mul(.46));
  const notch = x.sub(opening);
  const lapel = seam(notch.sub(.014), .023, px)
    .mul(smoothstep(1.20, 1.32, y)).mul(front).mul(tailored);
  const bib = smoothstep(1.25, 1.27, y).mul(smoothstep(-.005, .001, notch).oneMinus())
    .mul(front).mul(tailored);
  const buttons = seam(length(vec2(q.x.sub(.009), repeat(y.sub(.997), .104))), .008, px)
    .mul(step(y, 1.225)).mul(step(.97, y)).mul(front).mul(tailored);
  const yoke = mix(.81, 1, panel.oneMinus());
  const sidePocket = x.sub(.104).sub(y.sub(1.082).mul(.46));
  const openingMask = seam(y.sub(1.085), .069, px).mul(front);
  const welt = seam(sidePocket, .012, px).mul(openingMask);
  const slit = seam(sidePocket.add(.007), .003, px).mul(openingMask);
  const pocket = smoothstep(.078, .083, x).mul(smoothstep(1.04, 1.17, y).oneMinus());
  const creases = sin(q.x.mul(96).add(y.mul(28)).add(fabric.y.mul(.42))).mul(.003)
    .mul(smoothstep(1.045, 1.235, y).oneMinus());
  const strap = edgeShade(x.sub(.084).sub(smoothstep(1.19, 1.37, y).oneMinus().mul(.043)))
    .mul(cut.w).mul(front).mul(smoothstep(1.15, 1.22, y));

  height.addAssign(creases.add(fabric.y.mul(.00083)).add(fabric.x.mul(.00029))
    .add(lapel.mul(.006)).sub(bib.mul(.005)).sub(seamSide.mul(.00085)).sub(edge.mul(.00073))
    .add(welt.mul(.0023)).sub(slit.mul(.00185)).sub(zip.mul(.0024)).add(teeth.mul(.0018))
    .sub(hem.mul(.0016)).add(buttons.mul(.0036)));
  height.mulAssign(torso);
  const shade = float(1).add(fabric.x.mul(.35)).add(fabric.y.mul(.54))
    .sub(zip.mul(.65)).sub(edge.mul(.27)).sub(seamSide.mul(.18))
    .sub(piping.mul(.19)).sub(hem.mul(.26)).sub(strap.mul(.35))
    .sub(slit.mul(.48)).sub(creases.mul(25)).sub(lapel.mul(.21)).add(welt.mul(.08))
    .sub(pocket.mul(.093)).max(.14);
  const shell = cloth.mul(shade.mul(yoke).mul(puff)).toVar();
  const metal = mix(color(0x413d35), color(0xc2b9a8), teeth);
  let slider = seam(x, .006, px).mul(seam(y.sub(1.429), .016, px)).mul(zip);
  if (personal) {
    const pull = seam(x, .003, px).mul(seam(y.sub(1.424), .007, px));
    slider = slider.mul(pull.mul(.85).oneMinus()).mul(.82);
  }
  const trim = seam(shoulder, .0075, px).max(seam(y.sub(.963), .0045, px))
    .mul(cut.z).mul(zip.oneMinus());
  shell.assign(mix(shell, metal, slider.max(buttons).max(teeth.mul(.47))));
  shell.assign(mix(shell, campusTrim(cloth), trim));
  shell.assign(mix(shell, shirt.mul(fabric.y.mul(.36).add(.81)), bib));
  if (style) If(style.greaterThan(.5), () => {
    shell.assign(festiveCoat(q, cloth, fabric, front, px, style, height));
    height.mulAssign(torso);
  });
  // A knit crew neck and seams in place of the jacket zipper and pockets.
  if (short) {
    // Follow the neck opening around the front and across the nape.
    const collarLine = neckline.sub(1.484);
    const rib = seam(collarLine, .006, px).mul(smoothstep(.06, .084, x).oneMinus());
    const cotton = cloth.mul(fabric.x.mul(.27).add(fabric.y.mul(.37)).add(.96)
      .sub(rib.mul(.32)).sub(hem.mul(.12)).sub(strap.mul(.26)).sub(creases.mul(19)));
    shell.assign(mix(shell, cotton, short));
    height.assign(mix(height, creases.add(fabric.y.mul(.0006)).add(rib.mul(.001)).mul(torso), short));
  }
  const shadeNeck = personal
    ? smoothstep(1.49, 1.535, y).mul(.29).add(.39)
      .mul(smoothstep(.005, .049, x).mul(.36).add(.64))
    : smoothstep(1.465, 1.56, y).mul(.4).add(.44);
  const below = mix(.73, 1, smoothstep(.85, .94, y).oneMinus()).add(fabric.x.mul(.36));
  const body = under.mul(mix(below, shadeNeck, exposed));
  return mix(body, shell, torso);
}

export function sleeve(q, coat, cuff, cut, dx, dy, px, height, style = null) {
  const fabric = weave(across(q), across(dx), across(dy));
  const arm = q.x.mul(.58);
  const rib = smoothstep(.525, .538, arm);
  const ribbing = sin(q.y.add(q.z).mul(870)).mul(smoothstep(.001, .005, px).oneMinus()).mul(rib);
  const shoulder = smoothstep(.087, .124, arm).oneMinus();
  const seamLine = seam(arm.sub(.107), .003, px);
  const outer = smoothstep(.024, .04, q.y);
  const band = seam(arm.sub(.204), .018, px).mul(outer);
  const patch = seam(q.z, .027, px).mul(band);
  const stripes = seam(abs(arm.sub(.18)).sub(.015), .0061, px).mul(cut.z);
  const nylon = cut.y.mul(rib.oneMinus()).mul(shoulder.oneMinus());
  const puff = quilting(arm.add(q.z.mul(.13)).add(fabric.y.mul(.002)), px, nylon, height);
  const fold = sin(arm.mul(154).add(q.z.mul(73)).add(q.y.mul(46)))
    .mul(.00185).mul(smoothstep(.065, .135, abs(arm.sub(.314))).oneMinus());
  height.addAssign(fabric.y.mul(.00081).sub(seamLine.mul(.0008)).add(ribbing.mul(.00033))
    .add(fold).add(patch.mul(.001)).sub(rib.mul(.002)));
  const dye = mix(coat, cuff, rib);
  const shade = fabric.x.mul(.36).add(fabric.y.mul(.48)).add(1).sub(seamLine.mul(.24))
    .add(ribbing.mul(.085)).sub(shoulder.mul(.16)).add(fold.mul(31)).mul(puff);
  const panel = mix(dye, color(0x242b30), patch.mul(cut.z.oneMinus()).mul(.49));
  const plain = mix(panel, campusTrim(coat), stripes).mul(shade);
  if (!style) return plain;
  const shell = plain.toVar();
  If(style.greaterThan(.5), () => {
    const elf = step(1.5, style);
    const trim = smoothstep(.458, .468, arm);
    const gold = seam(arm.sub(.471), .004, px).mul(elf);
    height.addAssign(trim.mul(.004).add(gold.mul(.002)));
    shell.assign(mix(mix(coat, edging(elf), trim), brass(), gold).mul(shade));
  });
  return shell;
}

export function trousers(q, cloth, tailored, dx, dy, px, height, trim = null, upper = null) {
  const fabric = weave(plane(q), plane(dx), plane(dy), 5);
  const axis = abs(q.x).sub(.09), y = q.y;
  const front = smoothstep(.008, .04, q.z);
  const outseam = seam(q.z.sub(.002), .0026, px).mul(step(.01, axis));
  const stitch = seam(q.z.sub(.009), .001, px).mul(step(.01, axis));
  const hem = seam(y.sub(.121), .003, px);
  const cuff = smoothstep(.119, .125, y).oneMinus();
  const knee = smoothstep(.012, .112, abs(y.sub(.5))).oneMinus();
  const fade = smoothstep(0, .091, abs(axis)).oneMinus().mul(front)
    .mul(smoothstep(.08, .42, abs(y.sub(.59))).oneMinus());
  const crease = seam(axis, .003, px).mul(front).mul(tailored);
  const folds = sin(y.mul(126).add(axis.mul(52)).add(sin(q.x.mul(31)).mul(2.8)).add(q.z.mul(46)).add(fabric.y.mul(.4)))
    .mul(.00134).mul(knee.add(smoothstep(.16, .24, y).oneMinus()));
  const pocketEdge = seam(axis.sub(.04).add(y.sub(.825).mul(.5)), .003, px)
    .mul(front).mul(smoothstep(.739, .775, y));
  // Work in the cloth's rest coordinates so both pockets move with the stride.
  const back = smoothstep(.025, .066, q.z.negate()).mul(smoothstep(.806, .838, y));
  const centre = seam(q.x, .0021, px).mul(back);
  const across = abs(axis.add(.009).sub(y.sub(.876).mul(.087)));
  const lip = y.sub(.914).sub(axis.mul(.081));
  const slot = seam(lip, .003, px).mul(smoothstep(.042, .047, across).oneMinus()).mul(back);
  const panel = max(across.sub(.044), max(lip, across.mul(.34).sub(y.sub(.824))));
  const patch = back.mul(tailored.oneMinus());
  const binding = seam(panel, .0018, px).mul(patch);
  const thread = seam(panel.add(.005), .00095, px).mul(patch);
  height.assign(fabric.x.mul(.00047).add(folds).add(crease.mul(.0007)).sub(outseam.mul(.002))
    .sub(centre.mul(.0013)).sub(slot.mul(.0012)).sub(binding.mul(.0008))
    .sub(pocketEdge.mul(.00093)).sub(hem.mul(.0019)));
  const value = fabric.x.mul(.49).add(fabric.y.mul(.42)).add(1).add(folds.mul(32)).add(crease.mul(.18))
    .add(stitch.mul(.22)).sub(outseam.mul(.32)).sub(pocketEdge.mul(.21))
    .sub(centre.mul(.27)).sub(slot.mul(.23)).sub(binding.mul(.18)).add(thread.mul(.30))
    .sub(hem.mul(.31)).sub(cuff.mul(.14)).sub(smoothstep(.866, .949, y).mul(.25));
  const dye = trim ? cloth.toVar() : cloth;
  if (trim) {
    If(trim.y.greaterThan(.5), () => {
      const ring = seam(repeat(y, .107), .02675, px);
      const stripe = mix(ring, .5, smoothstep(.025, .075, px));
      dye.assign(mix(cloth, fleece(), stripe.mul(smoothstep(.788, .81, y).oneMinus())));
    });
    If(trim.z.greaterThan(.5), () => {
      const elf = step(1.5, trim.z);
      const top = mix(.368, .249, elf);
      const rim = top.sub(y);
      const worn = smoothstep(-.003, .003, rim);
      const trimBand = smoothstep(.059, .065, rim).oneMinus();
      const gold = seam(rim.sub(.057), .003, px).mul(elf);
      const boot = mix(mix(upper, edging(elf), trimBand), brass(), gold);
      dye.assign(mix(dye, boot, worn));
      height.addAssign(worn.mul(trimBand.mul(.004).add(.003)));
    });
  }
  return dye.mul(value).add(fade.mul(tailored.oneMinus()).mul(vec3(.011, .013, .016)));
}

export function bag(q, cloth, strap, dx, dy, px, height) {
  const fabric = weave(plane(q), plane(dx), plane(dy));
  const pocket = smoothstep(.243, .25, abs(q.z)).mul(step(q.y, 1.314));
  const base = smoothstep(1.147, 1.179, q.y).oneMinus();
  const tape = seam(q.y.sub(1.26), .017, px).mul(strap).mul(step(0, q.z));
  const piping = seam(abs(q.z).sub(.192).sub(q.y.sub(1.24).mul(.1)), .005, px);
  const binding = seam(q.y.sub(1.292), .0047, px).mul(pocket).max(piping);
  const patch = seam(q.y.sub(1.366), .014, px).mul(seam(q.x, .032, px)).mul(step(q.z, -.2));
  const tag = seam(q.y.sub(1.211), .012, px).mul(seam(q.x.add(.058), .019, px)).mul(pocket);
  const webbing = sin(q.y.mul(1400)).mul(smoothstep(.001, .005, px).oneMinus()).mul(strap);
  height.assign(fabric.y.mul(.0009).add(fabric.x.mul(.00032)).add(tape.mul(.0045))
    .sub(binding.mul(.0012)).add(patch.mul(.0018)).add(tag.mul(.001)));
  const shell = cloth.mul(fabric.x.mul(.72).add(fabric.y.mul(.55)).add(1)
    .add(pocket.mul(.22)).add(webbing.mul(.12)).sub(base.mul(.42))
    .sub(binding.mul(.46)).sub(strap.mul(.24)));
  const label = mix(shell, color(0xb9824d), tag.mul(.75));
  const trim = mix(color(0x242526), color(0x90999e), step(1.269, q.y));
  return mix(mix(label, trim, tape), color(0x5d6568), patch);
}

export function collar(q, coat, shirt, tailored, cut, dx, dy, px, height, style = null) {
  const fabric = weave(plane(q), plane(dx), plane(dy));
  const open = smoothstep(.026, .058, q.z);
  const edge = seam(q.y.add(q.z.mul(.27)).sub(1.513), .003, px);
  const zip = seam(q.x, .006, px).mul(open);
  const roll = smoothstep(1.458, 1.52, q.y);
  const dye = style ? mix(coat, edging(step(1.5, style)), step(.5, style)) : coat;
  const wool = dye.mul(fabric.x.mul(.51).add(fabric.y.mul(.43)).add(.68)
    .add(roll.mul(.24)).sub(edge.mul(.3)).sub(zip.mul(.47)));
  height.assign(fabric.y.mul(.00065).sub(edge.mul(.0018)).sub(zip.mul(.0025)));
  return mix(mix(wool, shirt, open.mul(tailored)), campusTrim(coat), cut.z.mul(edge));
}

// Use coordinates along the foot even while the toe bends: the laces
// stay on the tongue, the foxing follows the sole as it rolls off the road.
export function shoe(q, upper, rubber, sport, dx, dy, px, height, style = null) {
  const x = abs(q.x).sub(.09), side = abs(x), y = q.y, z = q.z;
  const plane = p => vec2(p.x.add(p.y.mul(.66)), p.z.add(p.y.mul(.6)));
  const grain = weave(plane(q), plane(dx), plane(dy), 8);
  const soleY = smoothstep(.149, .21, z).mul(.005).add(.019);
  const sole = smoothstep(.001, .004, y.sub(soleY)).oneMinus();
  const ankle = smoothstep(.073, .105, y);
  const eyelet = seam(side.sub(.021), .004, px);
  const facing = seam(z.sub(.038), .056, px).mul(smoothstep(.044, .055, y));
  const tongue = seam(x, .019, px).mul(facing);
  const lace = min(abs(repeat(z.add(x.mul(.45)), .019)), abs(repeat(z.sub(x.mul(.45)), .019)));
  const laces = seam(lace, .0021, px).mul(tongue);
  const holes = eyelet.mul(seam(repeat(z.add(.008), .019), .003, px)).mul(facing);
  const cap = z.add(side.mul(.31)).sub(.153);
  const toe = smoothstep(-.002, .002, cap);
  const patch = seam(z.add(y.mul(.51)).sub(.076), .021, px).mul(smoothstep(.028, .039, side));
  const heel = smoothstep(-.045, -.039, z.sub(y.mul(.19))).oneMinus();
  const piping = seam(cap, .0016, px).max(seam(y.sub(soleY), .0015, px));
  const tread = seam(repeat(z.add(x.mul(.56)), .016), .002, px).mul(step(y, .008));
  const inlay = seam(y.add(z.mul(.12)).sub(.039), .0031, px).mul(patch).mul(sport);
  const rim = seam(y.sub(.011), .0015, px);
  const dye = upper.mul(grain.x.mul(.55).add(grain.y.mul(.45)).add(1)
    .sub(tongue.mul(.32)).sub(heel.mul(.34)).sub(piping.mul(.46)).sub(holes.mul(.7)).add(toe.mul(.18))
    .sub(ankle.mul(.38)));
  const stripe = mix(dye, rubber, patch.mul(.25).add(inlay.mul(.55)).mul(sport));
  const soleCol = rubber.mul(grain.y.mul(.41).add(.78).sub(tread.mul(.53)).sub(rim.mul(.23)));
  const cord = mix(color(0x291c14), color(0xd4d1c4), sport);
  height.assign(toe.mul(.0015).sub(holes.mul(.001)).sub(piping.mul(.001)).add(laces.mul(.0027))
    .add(sole.mul(.0016)).sub(tread.mul(.0015)).add(patch.mul(.0014)).add(grain.x.mul(.00029)));
  const laced = mix(stripe, cord, laces);
  if (!style) return mix(laced, soleCol, sole);
  const finish = laced.toVar();
  If(style.greaterThan(.5), () => {
    const cap = smoothstep(.186, .194, z).mul(step(1.5, style));
    finish.assign(mix(upper.mul(grain.x.mul(.38).add(.92).sub(piping.mul(.39))), brass(), cap));
    height.assign(grain.x.mul(.00028).sub(piping.mul(.0009)).add(sole.mul(.0015)));
  });
  const bottom = sole.mul(smoothstep(.149, .188, z).mul(step(1.5, style)).oneMinus());
  return mix(finish, soleCol, bottom);
}
