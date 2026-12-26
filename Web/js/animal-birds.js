import * as THREE from 'three/webgpu';
import { Fn, attribute, cross, texture, uv, mix, vec3, float, step, normalMap, normalView, normalize, positionLocal } from 'three/tsl';
import { Body, paintFeathers } from './animal-models.js';
import { fieldPlumages } from './bird-plumage.js';
import { paddlePhase, walks } from './bird-steps.js';

// The birds of the river and the sky (animals.js): mallards (drakes and hens), Canada geese, the great blue heron and
// the red-tailed hawk; and the town's (city-birds.js): rock pigeons, American crows, robins, northern cardinals and house sparrows. One skeleton for every bird (a body, a neck of three, a head, a tail, two wings of three and two
// legs of three), each species its own proportions and colours, built as lofted rings like the squirrel
// (animal-models.js), with one feather texture shared by all of them.
//
// Model space: metres, +z the way it faces, +y up, +x its left, its feet at y = 0. The wings are made spread; posing
// shoulder rolls and retracts the wing, elbow and wrist curl the primaries toward the tail.

const palette = new Map();
function C(hex) {
  if (!palette.has(hex)) palette.set(hex, new THREE.Color(hex).toArray());
  return palette.get(hex);
}
const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ============================================================================
// 1. THE SPECIES
// ============================================================================
// Each part's colour comes from `paint(part, p, n, u)`: [the A plumage, the B plumage] (a mallard's drake and hen);
// u is how far along the part (0 at its root). `mat` gives aMat: (bare skin or bill, eye, pale feather edges, gloss).
const SPECIES = {
  ...fieldPlumages(C,mixC,sm),
  mallard: {
    len: 0.40, w: 0.085, h: 0.072, d: 0.078, cy: 0.155, rise: 0.02, float: 0.138,
    neck: [[0, 0.174, 0.134], [0, 0.2, 0.15], [0, 0.222, 0.164], [0, 0.249, 0.18]], neckR: [0.049, 0.029],
    head: { r: .037, long: 1.26 }, bill: { len: 0.056, w: 0.019, h: 0.0085, droop: 0.003, tip: 0.7 },
    legs: { x: 0.038, hip: [0.13, -0.03], knee: [0.07, -0.005], ankle: 0.016, r: 0.0075, foot: { len: 0.055, w: 0.054 } },
    tail: { len: 0.075, w: 0.05, up: 0.035 }, wing: { half: 0.4, chord: 0.12, at: [0.056, 0.19, 0.085], sweep: 0.06 },
    paint(part, p, n, u) {
      const top = sm(-0.2, 0.5, n.y);
      if (part === 'bill') return [C(0xc4b13c), mixC(C(0xb7782f), C(0x3a2b1d), sm(0.2, 0.6, n.y) * sm(0.15, 0.4, u) * (1 - sm(0.75, 0.95, u)))];
      if (part === 'leg' || part === 'foot') return [C(0xe27a26), C(0xd98a3a)];
      if (part === 'head') {
        const stripe = Math.exp(-(((p.y - (this.neck[3][1] + .018)) / 0.006) ** 2)) * sm(.08,.27,u) * sm(.85,.68,u);
        return [mixC(C(0x0a3926), C(0x187448),sm(-.24,.72,n.y)), mixC(mixC(C(0x8c6d4c), C(0x3a2a1c), Math.max(top * 0.7, stripe)), C(0xb39a78), sm(-0.2, -0.6, n.y) * 0.6)];
      }
      if (part === 'neck') {
        const ring = Math.exp(-(((u - .625) / .044) ** 2));
        return [mixC(u > .625 ? C(0x164730) : C(0x55301f), C(0xf5f2e7), ring), mixC(C(0x8e6c48), C(0xa88a66), u)];
      }
      if (part === 'tail') return [mixC(C(0x111111), C(0xd9d6cf), sm(0.35, 0.6, u)), C(0x7d6043)];
      if (part === 'wing') {
        // the blue speculum with its white bars along the trailing edge of the inner wing; the outer wing grey-brown
        const patch = sm(.17,.22,u) * sm(.58,.52,u) * top;
        const spec = patch * sm(.39,.56,p.chord);
        const bar = Math.max(sm(.93,.985,p.chord), sm(.12,.034,Math.abs(p.chord-.5))) * patch;
        const under = mixC(C(0xd7d4ce), C(0x69605a), sm(.58,.94,u));
        const a = mixC(mixC(C(0x8d8478), C(0x473e38), sm(.57,.89,u)), C(0x213698), spec);
        const b = mixC(mixC(C(0x80664b), C(0x48392b), sm(.57,.89,u)), C(0x213698), spec);
        return [mixC(mixC(a, C(0xf4f3ef), bar), under, 1 - top), mixC(mixC(b, C(0xf4f3ef), bar), under, 1 - top)];
      }
      // the body: chestnut breast, grey flanks finely barred, a darker back, a black rump (drake); mottled brown (hen)
      const z = p.z / this.len + 0.5;
      const back = top * sm(0.25, 0.8, n.y);
      let a = mixC(C(0xb4b1a9), C(0x786e60), back);
      a = mixC(a, C(0x5a2f20), sm(0.72, 0.82, z) * (1 - back * 0.5));
      a = mixC(a, C(0x121212), (1 - sm(0.12, 0.2, z)));
      // Dark centres on the hen's tan, pale-edged flank feathers.
      const mottling = Math.cos(z*61+3.4*Math.sin(n.y*12))*Math.cos(n.y*18);
      const b = mixC(mixC(C(0xa37b51), C(0x533927), .45*back+.52*sm(.01,.86,mottling)), C(0xb39472), sm(-0.2, -0.7, n.y));
      return [a, b];
    },
    mat(part, p, n, u) {
      if (part === 'bill' || part === 'leg' || part === 'foot') return [1, 0, 0, 0];
      if (part === 'head') return [0, 0, 0.1, 0.85];
      if (part === 'body') return [0, 0, 0.35, 0];
      return [0, 0, 0.5, 0];
    }
  },
  goose: {
    len: .646, w: .138, h: .122, d: .148, cy: .303, rise: .032, float: .275,
    neck: [[0,.356,.205], [0,.478,.274], [0,.594,.277], [0,.699,.308]], neckR: [.073,.031],
    head: { r: .048, long: 1.32 }, bill: { len: .061, w: .021, h: .018, droop: .006, tip: .67 },
    legs: { x: .059, hip: [.241,-.027], knee: [.098,-.042], ankle: .011, r: .0115, foot: { len: .102, w: .091 } },
    tail: { len: .113, w: .086, up: .027 }, wing: { half: .768, chord: .239, at: [.095,.401,.143], sweep: .105 },
    paint(part, p, n, u) {
      if (part === 'bill' || part === 'leg' || part === 'foot') { const k = C(0x141414); return [k, k]; }
      if (part === 'head') {
        // the white chinstrap: from under the chin up the cheeks
        const cheek = sm(.35,.73,Math.abs(n.x)) * sm(.01,-.19,n.y) * sm(.12,.29,u) * sm(.72,.59,u);
        const chin = sm(-.38,-.78,n.y) * sm(.23,.34,u) * sm(.69,.57,u);
        const k = mixC(C(0x18191c), C(0xf2efe4), Math.max(cheek, chin));
        return [k, k];
      }
      if (part === 'neck') { const k = mixC(C(0xd3c6b1), C(0x18191a), sm(.30,.38,u)); return [k, k]; }
      if (part === 'tail') { const k = mixC(C(0xe6dfcd), C(0x262323), sm(.10,.28,u)); return [k, k]; }
      if (part === 'wing') {
        // Rows of pale-edged coverts above the dark flight feathers.
        const chord = p.chord;
        const edge = sm(.74,.99,chord);
        const row = 2.6*chord + .066*Math.cos(41*u);
        const band = sm(.64,.97,row-Math.floor(row));
        const mantle = mixC(C(0x655446), C(0x8b7763), .21 + .48*band + .17*edge);
        const k = mixC(mantle, C(0x342f2d), sm(.47,.87,u + .066*edge));
        return [k,k];
      }
      const z = p.z / this.len + 0.5, top = sm(-0.1, 0.6, n.y);
      let k = mixC(C(0xc5b9a3), C(0x6d5e4e), top);
      k = mixC(k, C(0xd6ccb8), sm(0.75, 0.9, z) * (1 - top));
      k = mixC(k, C(0xf1efe8), (1 - sm(0.1, 0.22, z)) * sm(0.2, -0.4, n.y));
      return [k, k];
    },
    mat(part) {
      if (part === 'bill' || part === 'leg' || part === 'foot') return [1, 0, 0, 0];
      if (part === 'head' || part === 'neck') return [0, 0, 0.05, 0.25];
      return [0, 0, part === 'body' || part === 'wing' ? 0.9 : 0.4, 0];
    }
  },
  heron: {
    len: 0.44, w: 0.085, h: 0.1, d: 0.1, cy: 0.88, rise: 0.08, float: 0.0,
    neck: [[0, 0.98, 0.16], [0, 1.1, 0.205], [0, 1.2, 0.16], [0, 1.3, 0.2]], neckR: [0.048, 0.021],
    head: { r: 0.03, long: 1.5 }, bill: { len: 0.13, w: 0.0105, h: 0.0125, droop: 0.002, tip: 0.05 },
    legs: { x: 0.04, hip: [0.84, -0.01], knee: [0.46, 0.015], ankle: 0.03, r: 0.0105, foot: { len: 0.11, w: 0.034 } },
    tail: { len: 0.11, w: 0.07, up: -0.04 }, wing: { half: 0.86, chord: 0.31, at: [0.07, 0.97, 0.14], sweep: 0.08 },
    paint(part, p, n, u) {
      if (part === 'bill') { const k = mixC(C(0xd1a43c), C(0x5c4e2c), sm(0.2, 0.7, n.y) * 0.6); return [k, k]; }
      if (part === 'leg' || part === 'foot') { const k = C(0x5e5a40); return [k, k]; }
      if (part === 'head') {
        // a white face and crown with the black stripe back over the eye to the plume
        const stripe = sm(0.25, 0.55, n.y) * sm(0.2, 0.55, Math.abs(n.x) + 0.3) * (1 - sm(0.55, 0.8, u));
        const k = mixC(C(0xeceae4), C(0x18181c), stripe);
        return [k, k];
      }
      if (part === 'neck') {
        const front = sm(0.2, 0.75, n.z) + sm(-0.2, -0.7, n.y) * 0.5;
        const k = mixC(mixC(C(0x8b8b86), C(0xa39d94), u), mixC(C(0xe9e6de), C(0x3b3b40), Math.abs(Math.sin(p.y * 260)) > 0.9 ? 0.5 : 0), Math.min(1, front));
        return [k, k];
      }
      if (part === 'tail') { const k = C(0x5f6c78); return [k, k]; }
      if (part === 'wing') {
        const top = sm(-0.2, 0.5, n.y);
        const k = mixC(mixC(C(0x6b7c8b), C(0x1f2125), sm(0.55, 0.75, u)), mixC(C(0x5c6a76), C(0x2a2c30), sm(0.55, 0.75, u)), 1 - top);
        return [mixC(k, C(0x7a4b31), sm(0.08, 0.02, u) * top * 0.8), mixC(k, C(0x7a4b31), sm(0.08, 0.02, u) * top * 0.8)];
      }
      const top = sm(-0.2, 0.5, n.y);
      let k = mixC(C(0x4f5258), C(0x6e7f8e), top);
      k = mixC(k, C(0xdedbd2), sm(0.8, 0.95, p.z / this.len + 0.5) * sm(0.3, 0.9, n.z));
      return [k, k];
    },
    mat(part) {
      if (part === 'bill' || part === 'leg' || part === 'foot') return [1, 0, 0, 0];
      return [0, 0, part === 'wing' ? 0.25 : 0.15, 0];
    }
  },
  hawk: {
    len: 0.36, w: 0.08, h: 0.075, d: 0.088, cy: 0.25, rise: 0.02, float: 0,
    neck: [[0, 0.272, 0.15], [0, 0.29, 0.168], [0, 0.305, 0.18], [0, 0.315, 0.188]], neckR: [0.058, 0.046],
    head: { r: 0.042, long: 1.1 }, bill: { len: 0.034, w: 0.012, h: 0.017, droop: 0.016, tip: 0.2 },
    legs: { x: 0.035, hip: [0.2, 0.0], knee: [0.1, 0.03], ankle: 0.02, r: 0.012, foot: { len: 0.05, w: 0.03 } },
    tail: { len: 0.21, w: 0.12, up: 0.0 }, wing: { half: 0.6, chord: 0.28, at: [0.06, 0.28, 0.08], sweep: 0.04 },
    paint(part, p, n, u) {
      const top = sm(-0.2, 0.5, n.y);
      if (part === 'bill') { const k = mixC(C(0x2f2f31), C(0xd8b74a), sm(.47,.23,u)); return [k, k]; }
      if (part === 'leg' || part === 'foot') { const k = mixC(C(0xd9b83a), C(0xefe6d3), sm(0.5, 0.2, u) * (part === 'leg' ? 1 : 0)); return [k, k]; }
      if (part === 'head') { const k = mixC(C(0x4e3524), C(0xe6dac2), sm(0.1, -0.6, n.y) * 0.8); return [k, k]; }
      if (part === 'tail') { const k = mixC(C(0xe9d5bd), C(0xb24f27), top); return [mixC(k, C(0x2a1a12), sm(0.9, 0.97, u) * top), k]; }
      if (part === 'wing') {
        // pale beneath with the dark bar along the leading edge and dark tips; brown above
        const bar = sm(0.2, 0.0, p.chord) * sm(0.05, 0.15, u) * (1 - sm(0.45, 0.55, u));
        const under = mixC(mixC(C(0xeee6d6), C(0x2c211a), Math.max(bar, sm(0.88, 0.98, u) * 0.85)), C(0x8c7a68), sm(0.85, 1, p.chord) * 0.4);
        const k = mixC(under, mixC(C(0x5b3f2b), C(0x3a2a1e), sm(0.6, 1, u)), top);
        return [k, k];
      }
      // cream below with the dark streaked belly band; brown above
      const z = p.z / this.len + 0.5;
      const band = sm(0.25, 0.4, z) * (1 - sm(0.55, 0.65, z)) * sm(0.2, -0.3, n.y) * (Math.sin(p.x * 180) > 0.2 ? 1 : 0.45);
      const k = mixC(mixC(C(0xece2cc), C(0x3d2a1c), band * 0.8), C(0x5a3e2a), top);
      return [k, k];
    },
    mat(part) {
      if (part === 'bill' || part === 'leg' || part === 'foot') return [1, 0, 0, 0];
      return [0, 0, 0.55, 0];
    }
  },
  // The town's birds (city-birds.js). The rock pigeon: blue-grey with two black wing bars, a dark tail band and the
  // green and purple sheen on its neck (A, the common "blue bar"); B the darker checkered kind
  pigeon: {
    len: 0.27, w: 0.066, h: 0.06, d: 0.064, cy: 0.118, rise: 0.03, float: 0,
    neck: [[0, 0.14, 0.095], [0, 0.158, 0.11], [0, 0.174, 0.12], [0, 0.188, 0.126]], neckR: [0.036, 0.022],
    head: { r: 0.021, long: 1.1 }, bill: { len: 0.017, w: 0.0055, h: 0.0052, droop: 0.002, tip: 0.4 },
    legs: { x: 0.022, hip: [0.095, 0.0], knee: [0.05, 0.012], ankle: 0.012, r: 0.0052, foot: { len: 0.036, w: 0.026 } },
    tail: { len: 0.1, w: 0.046, up: 0.0 }, wing: { half: 0.32, chord: 0.1, at: [0.04, 0.142, 0.05], sweep: 0.05 },
    paint(part, p, n, u) {
      const top = sm(-0.2, 0.5, n.y);
      if (part === 'bill') { const k = mixC(C(0x3a3436), C(0xdcd6d0), sm(0.35, 0.15, u) * top); return [k, k]; }
      if (part === 'leg' || part === 'foot') { const k = C(0xc24a58); return [k, k]; }
      if (part === 'head') return [C(0x6c7383), C(0x4b4f5a)];
      if (part === 'neck') {
        // the sheen: green and purple by the angle of the feathers, fading into the head's grey
        const sheen = mixC(C(0x3d7c5a), C(0x7b4a88), sm(-0.4, 0.4, n.x * 0.7 + n.y * 0.5));
        return [mixC(sheen, C(0x6c7383), sm(0.7, 0.95, u)), mixC(mixC(sheen, C(0x404450), 0.4), C(0x4b4f5a), sm(0.7, 0.95, u))];
      }
      if (part === 'tail') { const band = sm(0.72, 0.8, u); return [mixC(C(0x7b8290), C(0x26282c), band), mixC(C(0x5a5f6b), C(0x1f2024), band)]; }
      if (part === 'wing') {
        const inner = 1 - sm(0.42, 0.5, u);
        const bars = inner * sm(0.1, 0.18, u) * (Math.exp(-(((p.chord - 0.45) / 0.06) ** 2)) + Math.exp(-(((p.chord - 0.75) / 0.06) ** 2))) * top;
        const tip = sm(0.68, 0.9, u);
        const check = Math.sin(p.x * 260) * Math.sin(p.z * 260) > 0.2 ? 1 : 0;
        const a = mixC(mixC(C(0xa4aab5), C(0x3a3c42), tip), C(0x1c1d21), Math.min(1, bars * 1.6));
        const b = mixC(mixC(mixC(C(0x7c818c), C(0x2e3035), check * inner * 0.7), C(0x2a2b30), tip), C(0x1c1d21), Math.min(1, bars * 1.6));
        const under = C(0xc9ccd3);
        return [mixC(a, under, 1 - top), mixC(b, under, 1 - top)];
      }
      // the body: the back paler, a pale rump over the tail, the breast with a wine-grey cast
      const z = p.z / this.len + 0.5;
      let a = mixC(C(0x858b98), C(0xa2a8b3), top);
      a = mixC(a, C(0xdadce1), (1 - sm(0.1, 0.2, z)) * top * 0.8);
      a = mixC(a, C(0x7d7088), sm(0.68, 0.85, z) * (1 - top) * 0.6);
      const b = mixC(mixC(C(0x585c67), C(0x6b707b), top), C(0x5d5266), sm(0.68, 0.85, z) * 0.4);
      return [a, b];
    },
    mat(part) {
      if (part === 'bill' || part === 'leg' || part === 'foot') return [1, 0, 0, 0];
      if (part === 'neck') return [0, 0, 0.1, 0.9];
      return [0, 0, 0.3, 0];
    }
  },
  // The American crow: black all over with a blue-violet gloss, a stout black bill
  crow: {
    len: 0.3, w: 0.076, h: 0.07, d: 0.072, cy: 0.2, rise: 0.03, float: 0,
    neck: [[0, 0.218, 0.13], [0, 0.238, 0.15], [0, 0.256, 0.164], [0, 0.27, 0.174]], neckR: [0.044, 0.031],
    head: { r: .037, long: 1.26 }, bill: { len: 0.052, w: 0.012, h: 0.015, droop: 0.009, tip: 0.25 },
    legs: { x: 0.03, hip: [0.16, -0.01], knee: [0.09, 0.012], ankle: 0.02, r: 0.0072, foot: { len: 0.05, w: 0.036 } },
    tail: { len: 0.16, w: 0.07, up: 0.0 }, wing: { half: 0.46, chord: 0.15, at: [0.05, 0.222, 0.07], sweep: 0.06 },
    paint(part, p, n) {
      if (part === 'bill' || part === 'leg' || part === 'foot') { const k = C(0x121214); return [k, k]; }
      const k = mixC(C(0x141519), C(0x1c1e27), sm(-0.2, 0.6, n.y));
      return [k, k];
    },
    mat(part) {
      if (part === 'bill' || part === 'leg' || part === 'foot') return [1, 0, 0, 0];
      return [0, 0, 0.12, part === 'tail' ? 0.4 : 0.65];
    }
  },
  // The American robin: brick-orange breast, a dark head, a yellow bill, grey-brown back, the white under the tail; A the
  // male, B the paler female
  robin: {
    len: 0.17, w: 0.046, h: 0.043, d: 0.046, cy: 0.1, rise: 0.02, float: 0,
    neck: [[0, 0.112, 0.07], [0, 0.126, 0.082], [0, 0.139, 0.09], [0, 0.149, 0.095]], neckR: [0.027, 0.018],
    head: { r: 0.018, long: 1.15 }, bill: { len: 0.019, w: 0.0052, h: 0.005, droop: 0.0012, tip: 0.35 },
    legs: { x: 0.016, hip: [0.08, 0.0], knee: [0.046, 0.01], ankle: 0.012, r: 0.0036, foot: { len: 0.026, w: 0.016 } },
    tail: { len: 0.09, w: 0.035, up: 0.012 }, wing: { half: 0.17, chord: 0.072, at: [0.03, 0.112, 0.035], sweep: 0.03 },
    paint(part, p, n, u) {
      const top = sm(-0.2, 0.5, n.y);
      if (part === 'bill') { const k = mixC(C(0xe0a92a), C(0x3b3428), sm(0.7, 0.95, u) * 0.8); return [k, k]; }
      if (part === 'leg' || part === 'foot') { const k = C(0x5a4c42); return [k, k]; }
      if (part === 'head') {
        // the white throat streaked with black, under the chin
        const throat = sm(-0.35, -0.7, n.y) * sm(0.25, 0.5, u) * (Math.sin(p.x * 900) > 0.1 ? 1 : 0.35);
        return [mixC(C(0x26262a), C(0xe8e4dc), throat), mixC(C(0x4f4b48), C(0xe8e4dc), throat)];
      }
      if (part === 'neck') {
        const front = sm(0.1, -0.5, n.y);
        return [mixC(mixC(C(0x3e3b3a), C(0x26262a), u), C(0xb9512a), front), mixC(C(0x5f5a55), C(0xc47a4c), front)];
      }
      if (part === 'tail') { const k = mixC(C(0x2a2a2c), C(0xe9e6e0), sm(0.05, 0.2, u) * sm(0, -0.5, n.y)); return [k, mixC(k, C(0x45423f), 0.5)]; }
      if (part === 'wing') {
        const k = mixC(C(0x5a544e), C(0x37332f), sm(0.6, 1, u));
        const under = C(0x8c7e72);
        return [mixC(k, under, 1 - top), mixC(mixC(k, C(0x6e675f), 0.4), under, 1 - top)];
      }
      // the body: the orange breast down to a white belly and undertail, the grey-brown back
      const z = p.z / this.len + 0.5, below = sm(0.25, -0.35, n.y);
      const breast = sm(0.3, 0.45, z), vent = (1 - sm(0.15, 0.32, z)) * below;
      const a = mixC(mixC(mixC(C(0x5b5550), C(0xb4502a), breast * sm(0.35, -0.2, n.y)), C(0xeeeae2), vent), C(0x5b5550), top * 0.9);
      const b = mixC(mixC(mixC(C(0x736b63), C(0xc47d4f), breast * sm(0.35, -0.2, n.y)), C(0xeeeae2), vent), C(0x736b63), top * 0.9);
      return [a, b];
    },
    mat(part) {
      if (part === 'bill' || part === 'leg' || part === 'foot') return [1, 0, 0, 0];
      return [0, 0, 0.25, 0];
    }
  },
  // Northern cardinal. A pair shares a long tail and orange, seed-cracking
  // bill, the female buff with red highlights on crest, wings and tail.
  cardinal: {
    len: .147, w: .041, h: .041, d: .043, cy: .093, rise: .022, float: 0,
    neck: [[0,.101,.055],[0,.12,.064],[0,.133,.072],[0,.14,.079]], neckR: [.027,.018],
    head: { r: .022, long: 1.08 }, bill: { len: .017, w: .009, h: .010, droop: .002, tip: .07 },
    legs: { x: .014, hip: [.071,0], knee: [.04,.008], ankle: .011, r: .003, foot: { len: .025, w: .015 } },
    tail: { len: .11, w: .027, up: -.006 }, wing: { half: .15, chord: .068, at: [.025,.107,.031], sweep: .033 },
    paint(part, p, n) {
      const upper = sm(-.2, .7, n.y);
      if (part === 'bill') return [C(0xff6d28), C(0xe7642f)];
      if (part === 'leg' || part === 'foot') return [C(0x755048), C(0x765044)];
      if (part === 'head' && p.z > .083 && p.y < .154 || part === 'neck' && p.z > .081) return [C(0x21191a), C(0x5b4133)];
      if (part === 'crest') return [C(0xe43329), C(0xad5140)];
      if (part === 'wing' || part === 'tail') return [mixC(C(0x752528), C(0xb92020), upper), mixC(C(0x815340), C(0xb14c37), upper)];
      return [mixC(C(0xe32b20), C(0xb11c1d), upper), mixC(C(0xe5bc8a), C(0x97724d), upper)];
    },
    mat(part) {
      return part === 'bill' || part === 'leg' || part === 'foot' ? [1,0,0,0] : [0,0,.28,0];
    }
  },
  // The house sparrow: A the male (grey crown, chestnut behind the eye, white cheek, black bib, streaked back, white wing
  // bar), B the female (buff and brown, a pale stripe over the eye)
  sparrow: {
    len: 0.1, w: 0.031, h: 0.03, d: 0.033, cy: 0.066, rise: 0.01, float: 0,
    neck: [[0, 0.073, 0.045], [0, 0.081, 0.052], [0, 0.089, 0.057], [0, 0.096, 0.06]], neckR: [0.021, 0.016],
    head: { r: 0.0155, long: 1.0 }, bill: { len: 0.011, w: 0.0056, h: 0.0062, droop: 0.002, tip: 0.35 },
    legs: { x: 0.011, hip: [0.05, 0.0], knee: [0.03, 0.006], ankle: 0.009, r: 0.0026, foot: { len: 0.017, w: 0.012 } },
    tail: { len: 0.056, w: 0.025, up: 0.01 }, wing: { half: 0.11, chord: 0.05, at: [0.02, 0.071, 0.02], sweep: 0.02 },
    paint(part, p, n, u) {
      const top = sm(-0.2, 0.5, n.y), side = Math.abs(n.x);
      if (part === 'bill') return [C(0x1b1a19), C(0xb39a6a)];
      if (part === 'leg' || part === 'foot') { const k = C(0xb08a6e); return [k, k]; }
      if (part === 'head') {
        const crown = sm(0.35, 0.65, n.y) * sm(0.6, 0.3, side);
        const nape = sm(0.3, 0.55, side) * sm(-0.15, 0.2, n.y) * sm(0.6, 0.35, u);
        const cheek = sm(0.45, 0.7, side) * sm(0.1, -0.25, n.y);
        const bib = sm(-0.45, -0.75, n.y) * sm(0.2, 0.45, u);
        let a = mixC(mixC(C(0x7d7c7a), C(0x7a4325), Math.max(nape, 1 - crown) * 0.85), C(0xdad6cc), cheek);
        a = mixC(a, C(0x151412), bib);
        const brow = Math.exp(-(((n.y - 0.35) / 0.12) ** 2)) * sm(0.4, 0.65, side) * sm(0.6, 0.35, u);
        const b = mixC(mixC(C(0x8a7a64), C(0xb5a68c), sm(0, -0.5, n.y)), C(0xcfba92), brow);
        return [a, b];
      }
      if (part === 'neck') {
        const front = sm(0, -0.5, n.y);
        return [mixC(mixC(C(0x7a4325), C(0x8f8e8a), front), C(0x151412), front * sm(0.4, 0.7, u)), mixC(C(0x8e7c62), C(0xb9ab92), front)];
      }
      if (part === 'tail') { const k = C(0x4f3d2c); return [k, k]; }
      if (part === 'wing') {
        const bar = Math.exp(-(((p.chord - 0.3) / 0.07) ** 2)) * (1 - sm(0.3, 0.42, u)) * top;
        const streak = Math.sin(p.z * 700 + p.x * 90) > 0.4 ? 1 : 0;
        const k = mixC(mixC(C(0x80552f), C(0x2f2219), Math.max(streak * 0.6 * top, sm(0.65, 1, u))), C(0xe6e0d2), bar);
        const under = C(0xb0a796);
        return [mixC(k, under, 1 - top), mixC(mixC(k, C(0x8c7356), 0.3), under, 1 - top)];
      }
      // the body: the back streaked buff and black on brown, the belly plain grey
      const streak = Math.sin(p.x * 620 + p.z * 90) > 0.45 ? 1 : 0;
      const back = mixC(mixC(C(0x8a5d35), C(0xc49a62), streak * 0.5), C(0x2b2118), (Math.sin(p.x * 620 + p.z * 90) < -0.6 ? 1 : 0) * 0.8);
      return [mixC(C(0xa9a7a1), back, top), mixC(C(0xbcae94), mixC(back, C(0x9a8466), 0.35), top)];
    },
    mat(part) {
      if (part === 'bill' || part === 'leg' || part === 'foot') return [1, 0, 0, 0];
      return [0, 0, 0.55, 0];
    }
  }
};

// ============================================================================
// 2. THE SKELETON, the same names for every bird
// ============================================================================
function birdBones(S) {
  const { len, cy } = S, L = S.legs, W = S.wing, N = S.neck;
  const tipZ = N[3][2] + S.head.r * S.head.long * 0.8 + S.bill.len;
  const bones = [
    { name: 'root', parent: null, at: [0, 0, 0] },
    { name: 'body', parent: 'root', at: [0, cy, 0] },
    { name: 'tail', parent: 'body', at: [0, cy + 0.2 * S.h, -len * 0.42], end: [0, cy + S.tail.up + 0.2 * S.h, -len * 0.5 - S.tail.len] },
    { name: 'neck0', parent: 'body', at: N[0] },
    { name: 'neck1', parent: 'neck0', at: N[1] },
    { name: 'neck2', parent: 'neck1', at: N[2] },
    { name: 'head', parent: 'neck2', at: N[3], end: [0, N[3][1] - S.bill.droop, tipZ] }
  ];
  if (S === SPECIES.goose) {
    const y = N[3][1] + S.head.r * .15;
    bones.push({ name: 'jaw', parent: 'head', at: [0, y, tipZ - S.bill.len - .01], end: [0, y - S.bill.droop, tipZ] });
  }
  for (const [s, side] of [[1, 'L'], [-1, 'R']]) {
    const [wx, wy, wz] = W.at;
    bones.push(
      { name: 'shoulder' + side, parent: 'body', at: [s * wx, wy, wz] },
      { name: 'elbow' + side, parent: 'shoulder' + side, at: [s * (wx + W.half * 0.3), wy, wz] },
      { name: 'hand' + side, parent: 'elbow' + side, at: [s * (wx + W.half * 0.62), wy, wz], end: [s * (wx + W.half), wy, wz - W.sweep] },
      { name: 'thigh' + side, parent: 'body', at: [s * L.x, L.hip[0], L.hip[1]] },
      { name: 'shin' + side, parent: 'thigh' + side, at: [s * L.x, L.knee[0], L.knee[1]] },
      { name: 'foot' + side, parent: 'shin' + side, at: [s * L.x, L.ankle, L.knee[1] - 0.01], end: [s * L.x, 0.004, L.knee[1] + L.foot.len] }
    );
  }
  return bones;
}
const toR = (n) => n.replace(/L$/, 'R');

// ============================================================================
// 3. THE BODY: torso, neck, head and bill, eyes, tail, wings and legs
// ============================================================================
function birdBody(S, detail) {
  const b = new Body(birdBones(S).map((x) => ({ ...x })));
  const hi = detail > 0, goose = S === SPECIES.goose;
  const heron = S === SPECIES.heron, hawk = S === SPECIES.hawk;
  const fan = heron || hawk;
  const webbed = S.float > 0;
  const duck = webbed && !goose;
  const segs = hi ? 26 : 8, steps = hi ? 4 : 1;
  const part = name => ({
    col: (p, n, a, u, side) => S.paint(name, { x: p.x, y: p.y, z: p.z }, n, u, side),
    mat: (p, n, a, u) => S.mat(name, p, n, u)
  });
  const { len, w, h, d, cy, rise } = S;

  // the torso, tail to breast: fuller in front, the breast rounded down to the water
  const prof = [[0, .01], [0.07, 0.58], [0.22, 0.88], [0.42, 1], [0.62, 1], [0.8, 0.9], [0.92, 0.66], [0.985, 0.32], [1, .003]];
  b.loft(prof.map(([t, k]) => ({ c: [0, cy + rise * (t - 0.5) + .15 * h * (1 - k) * (1-t), -len / 2 + t * len], rx: w * k, ry: h * k, down: d * k })),
    { segs, steps, bones: ['body'], scale: 14, vScale: 14, fluff: 0.01, ...part('body') });

  // the neck, from the top of the breast through its three bones to the back of the head
  const N = S.neck, [r0, r1] = S.neckR;
  const nk = [
    { c: [0, N[0][1] - 0.6 * r0, N[0][2] - 0.4 * r0], rx: r0 * 1.15, ry: r0 * 1.1 },
    { c: N[0], rx: r0, ry: r0 * 1.05 },
    { c: N[1], rx: r0 * 0.55 + r1 * 0.45, ry: r0 * 0.58 + r1 * 0.45 },
    { c: N[2], rx: r1 * 1.05, ry: r1 * 1.1 },
    { c: N[3], rx: Math.min(r1, .81*S.head.r), ry: Math.min(r1*1.04, .85*S.head.r) },
    { c: [0, N[3][1]+.32*S.head.r, N[3][2]+.12*S.head.r], rx: r1*.4, ry:r1*.48 }
  ];
  // The terminal ring inside the skull is a cap. Keep the collar,
  // chinstrap and other markings anchored to the visible length.
  const throat = part('neck');
  b.loft(nk, { upRef:[0,0,1], segs: hi ? 20 : 7, steps, bones: ['body', 'neck0', 'neck1', 'neck2', 'head'], scale: 26, vScale: 26, ...throat, col:(p,n,a,u,side)=>throat.col(p,n,a,Math.min(1,u*1.25),side) });

  // the head: the skull, a little long, then the bill
  const hr = S.head.r, hl = S.head.long, hc = [0, N[3][1] + hr * 0.35, N[3][2] + hr * 0.25];
  // The crown and cheek taper at different rates. Keep the ring
  // centres level so the steep forehead cannot turn a ring inside out.
  const hk = [
    [-1, .014, -.136, .164], [-.95,.34,.34,.30], [-.76,.69,.66,.64],
    [-.45,.88,.93,.84], [-.1,.916,.98,.89], [.2,.866,.89,.85],
    [.5,.722,.64,.76], [.70,.53,.29,.58], [.84,.30,.03,.39], [.90,.018,-.14,.18]
  ].map(([z,w,top,down])=>({c:[0,hc[1]-.15*hr,hc[2]+z*hl*hr], rx:w*hr, ry:(top+.15)*hr, down:Math.max(.01,down-.15)*hr}));
  const skull = part('head');
  b.loft(hk, {
    segs, steps: hi ? 3 : 1, bones:['head'], scale:40, vScale:40,
    col:(p,n,a,u,side)=>skull.col(p,n,a,Math.min(1,u*1.1),side),
    mat:(p,n,a,u)=>{
      const m = skull.mat(p,n,a,u);
      return [.6, m[1],m[2],m[3]];
    }
  });
  if (heron && hi) {
    // Two fine black plumes streaming behind the white crown.
    for (const sign of [-1,1]) {
      b.loft([[.022,.013,-.006,.006],[.019,.022,-.031,.006],
        [.013,.025,-.061,.004],[.019,.009,-.11,.0009]].map(([x,y,z,rx])=>({
          c:[sign*x,hc[1]+y,hc[2]+z], rx, ry:rx*.53
        })), { segs:6, steps:3, bones:['head'], scale:42, col:()=>[C(0x1b2026), C(0x1b2026)], mat:()=>[0,0,0,.2] });
    }
  } else if (S.crest) {
    const [height, sweep, tufts=1]=S.crest;
    for (let i=0; i<tufts; i++) {
      const side = (i-(tufts-1)/2)*.32;
      const size = tufts===1 ? 1 : .41;
      b.loft([
        { c:[hr*side*.64,hc[1]+hr*.42,hc[2]+hr*.12], rx:hr*.75*size, ry:hr*.52 },
        { c:[hr*side*.83,hc[1]+hr*height*.68,hc[2]-hr*sweep*.5], rx:hr*.58*size, ry:hr*.4 },
        { c:[hr*side,hc[1]+hr*height*(1-side*side*.62),hc[2]-hr*sweep], rx:hr*.035, ry:hr*.03 }
      ], {segs:hi?10:5, steps:2, bones:['head'], scale:32, ...part('crest')});
    }
  } else if (S === SPECIES.cardinal) {
    b.loft([
      { c: [0,hc[1]+.005,hc[2]+.002], rx: .017, ry: .011 },
      { c: [0,hc[1]+.019,hc[2]-.007], rx: .012, ry: .009 },
      { c: [0,hc[1]+.036,hc[2]-.022], rx: .0005, ry: .0005 }
    ], { segs: hi ? 12 : 6, steps: 2, bones: ['head'], scale: 32, ...part('crest') });
  }
  const B = S.bill, bz = hc[2] + hr * 0.8 * hl, by = hc[1] - hr * 0.2;
  const bill = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, wide = 1 - t * (1 - B.tip) - (i === 6 ? B.tip*.85 : 0);
    bill.push({ c: [0, by - B.droop * t * t, bz + t * B.len], rx: Math.max(0.0008, B.w * wide), ry: Math.max(0.0006, B.h * (1 - t * 0.75) * 0.55), down: Math.max(0.0006, B.h * (1 - t * 0.7) * 0.5) });
  }
  if (goose) {
    for (const [i,ring] of bill.entries()) {
      const t = i/6;
      ring.c[2] -= .014*(1-t);
      ring.rx = [.021,.020,.018,.017,.016,.014,.002][i];
      ring.ry = [.020,.018,.015,.012,.010,.008,.001][i];
      ring.down = .009-.008*t*t;
    }
  } else if (duck) {
    // Rounded spoon tip, deep root tucked into the cheek.
    for (const [i, ring] of bill.entries()) {
      ring.c[2] = bz + B.len * [-.32, .025, .27, .56, .81, .95, 1][i];
      ring.c[1] -= B.h * .48;
      ring.rx = B.w * [.67, .96, .87, .94, 1, .68, .07][i];
      ring.ry = B.h * [1.53, 1.48, .88, .58, .48, .42, .12][i];
      ring.down = B.h * [.57, .74, .58, .49, .46, .39, .12][i];
    }
  } else if (hawk) {
    // Hook and yellow cere of the red-tailed hawk.
    for (const [i, ring] of bill.entries()) {
      ring.c[2] = bz + B.len * [-.42, -.08, .32, .71, .95, 1.04, .93][i];
      ring.c[1] = by + B.h * [-.03,.03,.09,.07,-.12,-.51,-.96][i];
      ring.rx = B.w * [1.36,1.33,1,.74,.54,.27,.06][i];
      ring.ry = B.h * [1.13,.96,.85,.64,.45,.27,.04][i];
      ring.down = B.h * [.94,.74,.61,.48,.25,.14,.04][i];
    }
  } else {
    // The hinge sits within the face in every head pose.
    for (const [i, ring] of bill.entries()) {
      ring.c[2] -= .36 * hr * (1-i/6);
      ring.ry *= i === 6 ? .58 : 2.16;
      ring.down *= i === 6 ? .41 : 1.62;
      ring.rx *= 1+.18*(1-i/6);
    }
  }
  if (hi && goose) {
    // Hinge the lower mandible at the cheek. The tongue is tucked inside
    // the dark bill and only shows between the halves during a hiss.
    const lower = bill.map(({ c, rx, down }) => ({ c, rx: rx * .92, ry: .0007, down }));
    b.loft(lower, { segs: 12, steps: 2, bones: ['jaw'], scale: 60, ...part('bill') });
    b.loft(lower.slice(0,5).map(({ c, rx }) => ({ c, rx: rx * .71, ry: .0016, down: .001 })),
      { segs: 8, steps: 1, bones: ['jaw'], col: () => [C(0x8b4642), C(0x8b4642)], mat: () => [1,0,0,0] });
    for (const ring of bill) ring.down = .0008;
  }
  b.loft(bill, { segs: hi ? 14 : 6, steps: hi ? 2 : 1, bones: ['head'], scale: 60, ...part('bill') });
  for (const s of [1, -1]) {
    if (goose && hi) {
      b.ball([s*.0159, by+.007, bz+.011], { x:.0018, y:.0026, z:.0055 }, { segs:8, rings:4, bones:['head'],
        col:() => [C(0x050506), C(0x050506)], mat:()=>[1,0,0,0] });
    }
    if (duck && hi) {
      b.ball([s*.60*B.w, by+.248*B.h, bz+.225*B.len],
        { x:.0016, y:.00135, z:.003 }, { segs:8, rings:4, bones:['head'],
          col:() => [C(0x594123), C(0x3e3026)], mat:()=>[1,0,0,0] });
    }
    // Iris and smaller pupil on species with coloured eyes. The wood
    // duck drake's bright eye and his mate's brown one share a mesh.
    const iris = heron ? 0xf0c452 : hawk ? 0x9b672e : S === SPECIES.woodduck ? 0xc52629 : S === SPECIES.pigeon ? 0xeb7f22 : 0;
    const eyeY = hc[1] + hr*.15, eyeZ = hc[2] + hr*.18*hl;
    if (iris && hi) {
      b.ball([s*hr*.82, eyeY, eyeZ], {x:hr*.133,y:hr*.198,z:hr*.198}, {
        segs:12, rings:7, bones:['head'], col:()=>[C(iris), C(duck ? 0x553827 : iris)], mat:()=>[1,0,0,0]
      });
    }
    const eyeX = iris && hi ? .878 : .797;
    const pupil = iris && hi ? .108 : .153;
    b.ball([s * hr * eyeX, eyeY, eyeZ], hr*pupil, { segs: hi ? 14 : 5, rings: hi ? 7 : 3, bones: ['head'], col: () => [C(0x0a0806), C(0x0a0806)], mat: () => [0, 1, 0, 0] });
  }

  // the tail: a flat fan off the rump
  const T = S.tail, tz = -len * 0.42, ty = cy + 0.2 * h;
  b.loft([
    { c: [0, ty, tz + 0.02], rx: T.w * 0.45, ry: 0.012 },
    { c: [0, ty + T.up * 0.2, tz - T.len * 0.3], rx: T.w * 0.75, ry: 0.009 },
    { c: [0, ty + T.up * 0.6, tz - T.len * 0.75], rx: T.w * 0.95, ry: 0.006 },
    { c: [0, ty + T.up, tz - T.len * 1.05], rx: T.w * 0.9, ry: 0.004 },
    { c: [0, ty + T.up * 1.05, tz - T.len * 1.12], rx: T.w * 0.4, ry: 0.002 }
  ], { segs: hi ? 16 : 6, steps: hi ? 2 : 1, bones: ['tail', 'body'], scale: 10, vScale: 10, ...part('tail') });

  // the wings: along +x from the shoulder, the leading edge on the bones, the chord behind; tapered to the tip
  const Wg = S.wing, [wx, wy, wz] = Wg.at;
  const wingKeys = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    // Start inside the breast. Carry the secondaries broad past the
    // elbow with a narrower hand on ducks than on the soaring species.
    const width = (fan ? [.26,.76,.96,1.01,1,.98,.86,.68,.19] : [.26,.76,.96,1.01,1,.88,.72,.51,.085])[i];
    const inset = [.33,.105,.008,0,.005,.015,.016,.012,.02][i];
    const sweep = Wg.sweep * u * u;
    wingKeys.push({
      c: [wx + u * Wg.half - (i === 0 ? .01 : 0),
        wy + (goose ? .014 : .08 * Wg.chord) * Math.cos(u*Math.PI*2),
        wz - sweep - Wg.chord * (width*.5 + inset)],
      rx: Wg.chord * width * .5,
      ry: Math.max(.0018, .08 * Wg.chord * (1 - u * .75)) * 1.2
    });
  }
  if (!hi && (webbed || fan)) {
    // End the low silhouette at the longest primary so the wingspan
    // stays continuous when a bird changes its level of detail.
    const reach = fan ? 1.08 : 1.035;
    wingKeys.at(-1).c = [
      wx + Wg.half*reach,
      wy - Wg.chord * (fan ? .024 : .033),
      wz - Wg.sweep*reach*reach - Wg.chord * (fan ? .24 : .05)
    ];
  }
  const chordAt = (p) => {
    const u = Math.max(0, Math.min(1, (Math.abs(p.x) - wx) / Wg.half));
    return Math.max(0, Math.min(1, (wz - Wg.sweep * u * u - p.z) / Math.max(0.01, Wg.chord * (1 - u * 0.5))));
  };
  const wingOpts = { segs: hi ? (duck ? 24 : 18) : 6, steps: hi ? 3 : 1, upRef: [0, 1, 0], bones: ['shoulderL', 'elbowL', 'handL'], swap: toR, scale: 9, vScale: 9 };
  for (const mirror of [false, true]) {
    const wp = part('wing');
    b.loft(wingKeys, {
      ...wingOpts, mirror, mat: wp.mat,
      // Apply the markings across the whole chord of the tapering wing.
      col: (p,n,a) => S.paint('wing',
        { x:p.x, y:p.y, z:p.z, chord:(1+Math.cos(a))*.5 }, n,
        Math.max(0,(Math.abs(p.x)-wx)/Wg.half))
    });
    if (hi && (webbed || fan)) {
      // Separate the long outer primaries into a tapered, overlapping
      // fan. Each vane shares the wrist and the flapping hand.
      const span = Wg.chord / .239;
      for (let i=0; i<8; i++) {
        const v = i/7;
        // The fingers of a hawk or heron are longer and more splayed
        // than those of the fast, pointed wings of ducks.
        const end = fan ? 1.08-.29*(v-.23)**2 : 1.035-.25*v*v;
        const keys = [[.53,.001],[.70,.022],[.89,.020],[.98,.012],[1,.001]].map(([t,width]) => {
          const u = end*t;
          return {
            c: [wx+Wg.half*u, wy+span*((.008+.0015*i)*sm(.53,.72,t)-.016*t*t), wz-Wg.sweep*u*u-span*(.012+.186*v*(.53+.47*t))],
            rx:width*span, ry:(.001+width*.18)*span
          };
        });
        const base = heron ? 0x1f2329 : hawk ? 0x2f2119 : duck ? 0x3a3330 : 0x302b29;
        const edge = heron ? 0x646d77 : duck ? 0x988c81 : 0x645748;
        b.loft(keys, { ...wingOpts, mirror, segs:6, steps:2, mat:wp.mat,
          col:(p,n,a,t) => {
            const color = mixC(C(base),C(edge),.18*v+.29*sm(.78,.98,t)+.26*sm(.72,.98,Math.abs(Math.cos(a))));
            const u = (Math.abs(p.x)-wx) / Wg.half;
            const plumage = S.paint('wing', { x:p.x,y:p.y,z:p.z,chord:chordAt(p) }, { y:n.y<-.8 ? -1:1 }, u);
            const pigment = sm(.60,.87,u);
            return plumage.map(c => mixC(c, color, pigment));
          } });
      }
    }
  }

  // the legs: thigh feathers into the belly, the bare shank, the webbed or toed foot
  const L = S.legs, legOpts = { segs: hi ? 10 : 4, steps: hi ? 3 : 1, upRef: [0, 0, 1], bones: ['thighL', 'shinL', 'footL'], swap: toR, scale: 50 };
  for (const mirror of [false, true]) {
    b.loft([
      { c: [L.x, L.hip[0] + 0.01, L.hip[1]], rx: L.r * 2.2 },
      { c: [L.x, L.hip[0] - (L.hip[0] - L.knee[0]) * 0.4, (L.hip[1] + L.knee[1]) / 2], rx: L.r * 1.25 },
      { c: [L.x, L.knee[0], L.knee[1]], rx: L.r },
      { c: [L.x, (L.knee[0] + L.ankle) / 2, L.knee[1] - 0.005], rx: L.r * 0.85 },
      { c: [L.x, webbed ? .007 : .005, L.knee[1] - 0.01], rx: L.r * 0.9 }
    ], { ...legOpts, mirror, ...part('leg') });
    const F = L.foot;
    if (!webbed && hi) {
      // Three fine toes forward, one back around the branch. Start all
      // four at the shank. The webbed foot below belongs on a duck.
      for (const toe of [-1,0,1,2]) {
        const spread = toe === 2 ? 0 : toe * F.w * .62;
        const reach = toe === 2 ? -.48 : toe ? .85 : 1.14;
        b.loft([0,.23,.8,1].map(t => ({
          c: [L.x + spread*t, .002 + .004*(1-t)**2, L.knee[1] - .01 + F.len*reach*t],
          rx: L.r*(.64-.5*t)
        })), { ...legOpts, mirror, bones: ['footL'], upRef: [0,1,0], segs: 5, steps: 1, ...part('foot') });
      }
      continue;
    }
    if (webbed && hi) {
      // A feathered thigh disappearing under the body, then three
      // raised toes spreading the web. The heel meets the ankle.
      if (goose) b.loft([
        { c:[L.x,.233,-.026], rx:.049, ry:.059 },
        { c:[L.x,.168,-.028], rx:.037, ry:.041 },
        { c:[L.x,.13,-.034], rx:.021, ry:.022 },
        { c:[L.x,.122,-.036], rx:.009, ry:.011 }
      ], { ...legOpts, mirror, bones:['thighL'], ...part('body') });
      for (const toe of [-1,0,1]) {
        const end = F.len*(toe ? .84 : 1.08);
        b.loft([[-.01,.012,.007],[.27,.009,.0055],[.88,.006,.0045],[1,.004,.001]].map(([t,y,r])=>({
          c:[L.x+toe*F.w*.485*t, y*(duck ? .77 : 1), L.knee[1]+t*end], rx:r*(duck ? .72 : 1)
        })), { ...legOpts, mirror, bones:['footL'], upRef:[0,1,0], segs:6, steps:2, ...part('foot') });
      }
    }
    b.loft([
      { c: [L.x, 0.006, L.knee[1] - 0.018], rx: F.w * 0.12, ry: 0.004 },
      { c: [L.x, 0.005, L.knee[1] + F.len * 0.15], rx: F.w * 0.32, ry: 0.0035 },
      { c: [L.x, 0.004, L.knee[1] + F.len * 0.55], rx: F.w * 0.48, ry: 0.003 },
      { c: [L.x, 0.004, L.knee[1] + F.len * 0.88], rx: F.w * 0.5, ry: 0.0025 },
      { c: [L.x, 0.004, L.knee[1] + F.len], rx: F.w * 0.18, ry: 0.0018 }
    ], { segs: hi ? 10 : 4, steps: hi ? 2 : 1, upRef: [0, 1, 0], bones: ['footL', 'shinL'], swap: toR, mirror, scale: 50, ...part('foot') });
  }
  return b;
}

// ============================================================================
// 4. THE MATERIAL: each vertex its colour (A or B), the feathers' texture over it
// ============================================================================
function featherMaterial(tex, plumage = 'A') {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
  const am = attribute('aMat', 'vec4'), col = attribute(plumage === 'B' ? 'aColB' : 'aColA', 'vec3');
  const isEye = step(0.9, am.y), bare = am.x;
  m.colorNode = Fn(() => {
    const f = texture(tex.color, uv());
    const lum = f.r.mul(1.55);
    const c = col.mul(lum).mul(f.b.mul(0.3).add(0.75)).toVar();
    // pale feather edges, stronger where the species is scaled or barred
    c.assign(mix(c, c.mul(1.45).add(0.035), am.z.mul(f.g)));
    return vec3(mix(mix(c, col, bare), vec3(0.01, 0.008, 0.006), isEye));
  })();
  m.roughnessNode = mix(mix(mix(float(0.82), float(0.42), am.w), float(0.5), bare), float(0.1), isEye);
  m.normalNode = normalize(mix(normalMap(texture(tex.normal, uv()), float(0.7)), normalView, bare.add(isEye).clamp(0,1)));
  return m;
}

// ============================================================================
// 5. POSES: swimming, standing, walking, grazing, dabbling, flying, soaring
// ============================================================================
const ankle = new THREE.Vector3(), inverse = new THREE.Quaternion();
const toeAngle = new THREE.Euler(0, 0, 0, 'YXZ');
function weightShift(S, p, v) {
  const phase = p.step * Math.PI * 2;
  const sway = Math.sin(phase) * p.walk;
  const dip = Math.cos(phase) ** 2 * p.walk;
  v.set(S.legs.x * .21 * sway, -S.legs.hip[0] * .076 * dip * (1-p.graze), 0);
  return sway;
}
// Aim the two leg segments at the foot's target, compensating for the
// body's waddle. The feathered upper leg can sink into the belly at full
// reach. Keep the bare shank the same length and the planted toes flat.
function standOn(S, body, thigh, shin, foot, side, f) {
  const L = S.legs;
  const a = shin.position.length(), b = foot.position.length();
  ankle.set(side*L.x + f.x, L.ankle + f.y, L.knee[1] - .01 + f.z)
    .sub(body.position).applyQuaternion(inverse.copy(body.quaternion).invert()).sub(thigh.position);
  const down = Math.hypot(ankle.x, ankle.y);
  const tilt = Math.atan2(ankle.x, -ankle.y), direction = Math.atan2(-ankle.z, down);
  const reach = ankle.length();
  const d = Math.max(Math.abs(a-b)+1e-6, Math.min(reach, a+b));
  if (d !== reach) thigh.position.addScaledVector(ankle, 1-d/reach);
  const upper = direction - Math.acos(Math.min(1, (d*d+a*a-b*b)/(2*d*a)));
  const lower = direction + Math.acos(Math.min(1, (d*d+b*b-a*a)/(2*d*b)));
  thigh.rotation.set(upper - Math.atan2(-shin.position.z, -shin.position.y), 0, tilt, 'ZXY');
  shin.rotation.x = lower - Math.atan2(-foot.position.z, -foot.position.y) - thigh.rotation.x;
  inverse.copy(body.quaternion).multiply(thigh.quaternion).multiply(shin.quaternion).invert();
  foot.quaternion.setFromEuler(toeAngle.set(f.pitch, f.yaw, 0)).premultiply(inverse);
}

const tip = new THREE.Vector3();
const planted = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0 };
// Project the bill into the plane of the bird's feet. A sparrow needs
// a deeper bow than a mallard to reach the same patch of ground.
function peck(S, body, head, amount) {
  const {
    head: { r, long },
    bill
  } = S;
  tip.set(0, 0.15 * r - bill.droop - (S.float ? 0.48 * bill.h : 0), (0.25 + 0.8 * long) * r + bill.len);
  for (let b = head; b !== body; b = b.parent) tip.applyQuaternion(b.quaternion).add(b.position);
  // The torso turns about local X after the waddle and yaw.
  tip.applyQuaternion(body.quaternion);
  body.position.y -= S.legs.hip[0] * 0.14 * amount;
  const reach = Math.hypot(tip.y, tip.z);
  const tilt = Math.atan2(tip.y, tip.z) + Math.asin(Math.min(1, (body.position.y - 0.001) / reach));
  body.rotation.x += Math.min(0.83, tilt) * amount;
}

const tucked = new THREE.Quaternion();
const tuckAngles = new THREE.Euler(0, 0, 0, 'YXZ');

function tuckHead(S, bones, map, p) {
  // Rest the bill on one shoulder. Geese bend the long neck back in
  // an S. The shorter-necked birds turn to tend the wing coverts.
  const a = bones[map.neck0],
    b = bones[map.neck1],
    c = bones[map.neck2];
  const goose = S === SPECIES.goose,
    f = p.tuck,
    side = Math.sin(p.seed) < 0 ? -1 : 1;
  const preen = S.float ? 0 : Math.sin(p.time * 8 + p.seed) * 0.145;
  // First soften the current gaze toward a lowered bill. Apply the
  // turn separately so a look to the other side cannot flip the
  // quaternion's shortest path in the middle of a head turn.
  const head = bones[map.head];
  tucked.copy(a.quaternion).multiply(b.quaternion).multiply(c.quaternion).multiply(head.quaternion);
  tucked.slerp(inverse.setFromEuler(tuckAngles.set(0.57 + preen, 0, 0.11 * side)), f);
  tucked.premultiply(inverse.setFromEuler(tuckAngles.set(0, side * (2.73 + 0.5 * preen) * f, 0)));
  const adjust = (old, rest) => old + (rest - old) * f;
  a.rotation.x = adjust(a.rotation.x, goose ? 0.14 : -0.86);
  a.rotation.z = (goose ? -0.23 : -0.39) * side * f;
  b.rotation.x = adjust(b.rotation.x, goose ? -1.56 : 0.18);
  b.rotation.y = adjust(b.rotation.y, (goose ? -0.18 : 0.88) * side);
  c.rotation.x = adjust(c.rotation.x, goose ? -0.47 : 0.15);
  c.rotation.y = adjust(c.rotation.y, (goose ? 0.21 : 0.98) * side);
  inverse.copy(a.quaternion).multiply(b.quaternion).multiply(c.quaternion).invert();
  head.quaternion.copy(inverse).multiply(tucked);
}

function wingFold(S) {
  if (S === SPECIES.goose) return 0.64;
  return Math.min(0.93, (S.len * 0.5 + S.tail.len * 0.65 + S.wing.at[2]) / S.wing.half);
}

/**
 * p: { fold (1 folded – 0 spread), flap (phase 0–1), beat (how hard), glide (wings held up a little), walk, step
 * (phase), paddle, afloat, graze (neck down to the grass), dabble (tipped up, tail in the air), alert (neck up), hiss (neck out
 * low), tuck (head drawn in, asleep), legsUp (tucked in flight), trail (a heron's legs out behind), yaw (the head),
 * time, seed }
 */
function poseBird(bones, map, p, S, foldLength = wingFold(S)) {
  const r = (n) => bones[map[n]].rotation;
  for (const b of bones) b.rotation.set(0, 0, 0);
  const t = p.time,
    f = p.fold,
    unf = 1 - f;
  const sw = Math.sin(p.flap * Math.PI * 2),
    up = Math.max(0, Math.cos(p.flap * Math.PI * 2 + 0.6));

  // the body tips up to dabble and rolls with a waddle
  r('body').x = 1.75 * p.dabble + 0.05 * Math.sin(t * 1.3 + p.seed) * (1 - p.walk) * 0.3;
  const body = bones[map.body],
    L = S.legs;
  const sway = weightShift(S, p, body.position);
  body.position.y += S.cy;
  r('body').z = -0.055 * sway;
  r('body').y = 0.047 * sway;

  // the neck
  const feeding = S !== SPECIES.goose && S !== SPECIES.heron && S !== SPECIES.hawk && S !== SPECIES.downy;
  const bow = feeding ? sm(0.18, 0.88, p.graze) * (1 - p.legsUp) * (1 - p.hop) : 0;
  const bob = (S === SPECIES.pigeon ? 0.22 : 0.058) * Math.sin(p.step * Math.PI * 4) * p.walk;
  if (map.jaw != null) {
    // A warning lunge extends the neck toward the dog. Keep the
    // bill level even as the bird reaches over the water in flight.
    const hiss = p.hiss * (1 + 0.043 * Math.sin(t * 10 + p.seed));
    const reach = hiss + (1 - p.hiss) * p.legsUp;
    const feed = p.graze;
    r('body').x += 0.1 * feed;
    r('neck0').x = 1.344 * feed + 1.08 * reach - 0.24 * p.alert + bob;
    r('neck1').x = 0.64 * feed + 0.31 * reach;
    r('neck2').x = 0.36 * feed - 0.09 * reach + 0.15 * p.alert - 0.3 * p.dabble;
    r('head').x = -1.08 * feed - 1.29 * reach + 0.12 * p.alert + 0.08 * Math.sin(t * 6 + p.seed) * feed;
    r('jaw').x = p.hiss * (0.5 + 0.052 * Math.sin(t * 23));
  } else {
    r('neck0').x = 0.85 * p.graze - 0.35 * p.alert + 0.75 * p.hiss - 0.4 * p.retract + bob;
    r('neck1').x = 0.55 * p.graze - 0.1 * p.alert - 0.25 * p.hiss + 1.25 * p.retract;
    r('neck2').x = 0.35 * p.graze + 0.1 * p.alert - 0.35 * p.hiss - 1.0 * p.retract - 0.3 * p.dabble;
    r('head').x =
      -0.4 * p.graze + 0.25 * p.alert - 0.15 * p.hiss + 0.15 * p.retract + 0.08 * Math.sin(t * 6 + p.seed) * p.graze;
    if (S === SPECIES.heron) {
      // Unlike the straight-necked geese, the heron doubles its neck
      // back over the shoulders and keeps the bill level in flight.
      const trail = p.trail;
      r('neck0').x += 1.34 * trail;
      r('neck1').x -= 3.74 * trail;
      r('neck2').x += 3.36 * trail;
      r('head').x -= 0.96 * trail;
    }
    if (S.float) {
      // A duck extends its neck as its feet lift clear of the pond.
      r('neck0').x += 0.7 * p.legsUp;
      r('neck1').x += 0.12 * p.legsUp;
      r('head').x -= 0.8 * p.legsUp;
    }
  }
  r('neck1').y = p.yaw * 0.35;
  r('neck2').y = p.yaw * 0.3;
  r('head').y = p.yaw * 0.45;
  r('head').x -= bob + 0.24 * bow;
  if (bow) peck(S, body, bones[map.head], bow);
  if (p.tuck > 0.001) tuckHead(S, bones, map, p);

  // the tail: cocked and wagged
  r('tail').x = -0.15 * p.dabble - 0.1 * (1 - f) + 0.04 * Math.sin(t * 2.1 + p.seed);
  r('tail').y = 0.12 * Math.sin(t * 9 + p.seed) * Math.max(0, Math.sin(t * 0.7 + p.seed) - 0.85) * 6;

  // the wings: folded back along the flanks, or spread and beating
  for (const [side, k] of [
    ['L', 1],
    ['R', -1]
  ]) {
    const sh = r('shoulder' + side),
      el = r('elbow' + side),
      ha = r('hand' + side);
    sh.order = 'YXZ';
    // Fold the fan of flight feathers along the back. The broad
    // secondaries roll over the flank, the primaries meet at the tail.
    const pivot = bones[map['shoulder' + side]];
    const { at, half, chord } = S.wing;
    const depth = Math.min(0.87, (1.3 * S.h) / chord);
    const width = S.w / half;
    pivot.scale.set(1 - (1 - foldLength) * f, 1 - 0.25 * f, 1 - (1 - depth) * f);
    pivot.position.y = (at[1] - S.cy) * unf - 0.32 * S.h * f;
    pivot.position.x = k * (at[0] * unf + 0.8 * S.w * f);
    sh.x = 1.48 * f;
    ha.x = -0.14 * f;
    sh.y = k * ((Math.PI / 2 - (0.94 * width) / foldLength) * f + 0.19 * unf * up * p.beat);
    sh.z = k * unf * (p.beat * 0.94 * sw + 0.12 * p.glide + 0.37 * p.hiss);
    el.z = k * (-1.74 * width * f + unf * (-0.27 * up * p.beat + 0.05 * p.glide));
    el.y = k * (0.06 * width * f + 0.27 * unf * up * p.beat);
    ha.z = k * (-2.5 * width * f + unf * (0.22 * Math.sin(p.flap * 2 * Math.PI - 1.14) * p.beat + 0.055 * p.glide));
    ha.y = k * ((0.55 * width + 0.036) * f + unf * (0.46 * up * p.beat + 0.08 * p.glide));

    // The same skeleton may be handed to a different bird next frame.
    const thigh = bones[map['thigh' + side]];
    thigh.position.set(k * L.x, L.hip[0] - S.cy, L.hip[1]);
    const shin = bones[map['shin' + side]],
      foot = bones[map['foot' + side]];
    foot.scale.x = 1;
    if (p.feet || bow > 0.001) {
      standOn(S, body, thigh, shin, foot, k, p.feet ? p.feet[side] : planted);
      if (p.feet || !p.legsUp) continue;
      // A takeoff can interrupt a peck.
    }
    // Legs trail straight behind a heron. Other birds fold their feet
    // against the underside of the tail and lower them to land.
    thigh.rotation.x += -0.43 * p.hop + (S.float ? 1.35 : 1.69) * p.legsUp + 1.53 * p.trail;
    shin.rotation.x += 0.95 * p.hop - 0.06 * p.legsUp - 0.05 * p.trail;
    foot.rotation.x += -0.29 * p.hop + (S.float ? 1.82 : 1.5) * p.legsUp + 1.59 * p.trail;
    if (S.float) {
      thigh.rotation.x -= 0.1 * p.graze;
      if (p.afloat) {
        // Present the broad web to the water on the power stroke. Turn
        // it edge-on and fold the toes together on the return. Dipping
        // for food turns the body almost vertical but the feet stay low.
        const phase = paddlePhase(p) + (k > 0 ? 0 : Math.PI);
        const afloat = p.afloat * (1 - p.legsUp);
        const power = p.paddle * afloat;
        const pull = Math.sin(phase) * power;
        const recovery = sm(0.25, -0.8, Math.cos(phase)) * power;
        thigh.rotation.x += 0.47 * afloat + 0.51 * pull - 1.47 * p.dabble * afloat;
        thigh.rotation.z = k * (0.1 * afloat + 0.12 * recovery);
        shin.rotation.x += 0.16 * afloat + 0.32 * pull - 0.49 * recovery;
        foot.rotation.x += 0.53 * afloat - 0.58 * pull + 0.36 * power + 0.98 * recovery;
        foot.scale.x = 1 - 0.6 * recovery;
      }
    }
  }
}

// ============================================================================
// 6. A SPECIES' KIT: the near body (skinned, posed per bird), a far stand-in baked in its usual pose, the materials
// ============================================================================
const FOLDED = { fold: 1, flap: 0, beat: 0, glide: 0, walk: 0, step: 0, feet: null, hop: 0, paddle: 0, afloat: 0, graze: 0, dabble: 0, alert: 0, hiss: 0, tuck: 0, retract: 0, legsUp: 0, trail: 0, yaw: 0, time: 0, seed: 0 };

function makeSkeleton(defs) {
  const index = Object.fromEntries(defs.map((d, i) => [d.name, i]));
  const bones = defs.map((d) => { const b = new THREE.Bone(); b.name = d.name; return b; });
  defs.forEach((d, i) => {
    const parent = d.parent ? defs[index[d.parent]] : null;
    bones[i].position.set(d.at[0] - (parent?.at[0] || 0), d.at[1] - (parent?.at[1] || 0), d.at[2] - (parent?.at[2] || 0));
    if (parent) bones[index[d.parent]].add(bones[i]);
  });
  return { bones, index };
}

let sharedFeathers = null, featherUsers = 0;

// A flock can exhaust the small pool of skeletons even at arm's length.
// Weight each lower leg once, then move both feet per instance without
// another draw call, skeleton or animation texture for each moving bird.
function legWeights(geo, skin, defs, L) {
  const positions = geo.attributes.position;
  const weights = new THREE.BufferAttribute(new Float32Array(positions.count), 1);
  for (let i = 0; i < positions.count; i++) {
    const name = defs[skin.getX(i)].name;
    if (!/^(thigh|shin|foot)/.test(name)) continue;
    const weight = name.startsWith('foot') ? 1 : 1-sm(L.ankle, L.hip[0], positions.getY(i));
    weights.setX(i, name.endsWith('L') ? weight : -weight);
  }
  return weights;
}

const shift = new THREE.Vector3(), offset = new THREE.Vector3(), instance = new THREE.Matrix4();
function writeFoot(attribute, i, f, b) {
  if (!f) { attribute.setXYZ(i, 0, 0, 0); return; }
  offset.set(f.x, f.y, f.z).sub(shift).applyQuaternion(b.q).multiplyScalar(b.scale);
  attribute.setXYZ(i, offset.x, offset.y, offset.z);
}

// Extra waterfowl over the pond use the same phase as the skinned
// birds. Bake displacements once, then upload just four weights and
// the bird's orientation per instance. A whole flock can bank together.
function flightDelta(flat, sample) {
  const a = flat.attributes.position.array,
    b = sample.attributes.position.array;
  const delta = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) delta[i] = b[i] - a[i];
  return new THREE.BufferAttribute(delta, 3);
}
function flightPosition() {
  const q = attribute('flightTurn', 'vec4'),
    w = attribute('flightPose', 'vec4');
  const v = attribute('upstroke', 'vec3')
    .mul(w.x)
    .add(attribute('downstroke', 'vec3').mul(w.y))
    .add(attribute('sweep', 'vec3').mul(w.z))
    .add(attribute('folded', 'vec3').mul(w.w));
  // Three has already applied the instance matrix to positionLocal.
  return positionLocal.add(v).add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
}
// Calibrate the blend against this skeleton's wingtip. A straight
// interpolation between flaps cuts the corner of the arc, shortening
// the outer primaries every time they pass through the horizontal.
function wingCycle(flat, sampleTip) {
  const { position, upstroke, downstroke, sweep } = flat.attributes;
  let tip = 0;
  for (let i = 1; i < position.count; i++) if (position.getX(i) > position.getX(tip)) tip = i;
  const origin = new THREE.Vector3().fromBufferAttribute(position, tip);
  const basis = new THREE.Matrix3()
    .set(
      upstroke.getX(tip),
      downstroke.getX(tip),
      sweep.getX(tip),
      upstroke.getY(tip),
      downstroke.getY(tip),
      sweep.getY(tip),
      upstroke.getZ(tip),
      downstroke.getZ(tip),
      sweep.getZ(tip)
    )
    .invert();
  const sample = (flap, beat, glide) => sampleTip(tip, { flap, beat, glide }).sub(origin).applyMatrix3(basis);
  const cycle = (beat) => Array.from({ length: 25 }, (_, i) => sample(i / 24, beat, 0));
  return { half: cycle(0.5), full: cycle(1), glide: sample(0, 0, 1) };
}
const halfBeat = new THREE.Vector3(),
  fullBeat = new THREE.Vector3();
function writeFlight(far, i, b) {
  const { q, p, scale } = b;
  const { half, full, glide } = far.userData.cycle;
  const phase = p.flap * 24,
    j = Math.min(23, Math.floor(phase));
  halfBeat.lerpVectors(half[j], half[j + 1], phase - j);
  if (p.beat < 0.5) halfBeat.multiplyScalar(2 * p.beat);
  else {
    fullBeat.lerpVectors(full[j], full[j + 1], phase - j);
    halfBeat.lerp(fullBeat, 2 * p.beat - 1);
  }
  halfBeat.addScaledVector(glide, p.glide).multiplyScalar(scale * (1 - p.fold));
  const attrs = far.geometry.attributes;
  attrs.flightPose.setXYZW(i, halfBeat.x, halfBeat.y, halfBeat.z, p.fold * scale);
  attrs.flightTurn.setXYZW(i, q.x, q.y, q.z, q.w);
}

export function drawFarBird(b, far) {
  const i = far.count;
  if (i >= far.instanceMatrix.count) return;
  const { leftStep, rightStep } = far.geometry.attributes;
  shift.set(0, 0, 0);
  if (far.geometry.attributes.flightPose) writeFlight(far,i,b);
  if (leftStep) {
    if (b.p.feet) weightShift(b.spec, b.p, shift);
    writeFoot(leftStep, i, b.p.feet?.L, b);
    writeFoot(rightStep, i, b.p.feet?.R, b);
    shift.applyQuaternion(b.q).multiplyScalar(b.scale);
  }
  shift.x += b.x; shift.y += b.y; shift.z += b.z;
  instance.compose(shift, b.q, offset.setScalar(b.scale));
  far.setMatrixAt(far.count++, instance);
}

export function finishBirdBatch(far) {
  far.visible = far.count > 0;
  if (!far.visible) return;
  far.instanceMatrix.needsUpdate = true;
  const { leftStep, rightStep } = far.geometry.attributes;
  if (leftStep) leftStep.needsUpdate = rightStep.needsUpdate = true;
  const {flightPose, flightTurn} = far.geometry.attributes;
  if (flightPose) flightPose.needsUpdate = flightTurn.needsUpdate = true;
}

function createBirdKit(kind, { farCount = 12, farPose = FOLDED } = {}) {
  const S = SPECIES[kind];
  if (!sharedFeathers) sharedFeathers = paintFeathers({ seed: 31, rows: 10, perRow: 7 });
  featherUsers++;
  const tex = sharedFeathers;
  const defs = birdBones(S);
  // Tuck the primaries against the tail in proportion to this species.
  const foldLength = wingFold(S);
  const nearBody = birdBody(S, 1), farBody = birdBody(S, 0);
  const nearGeo = nearBody.geometry();
  const inverses = defs.map((b) => new THREE.Matrix4().makeTranslation(-b.at[0], -b.at[1], -b.at[2]));
  const mats = { A: featherMaterial(tex, 'A'), B: featherMaterial(tex, 'B') };
  const size = Math.max(S.wing.half * 2 + 0.2, S.neck[3][1] + 0.2);
  const sphere = new THREE.Sphere(new THREE.Vector3(0, S.cy, 0), size * 0.75);

  // the far stand-in: the low body posed once (folded, or as the hawk soars) and baked, so it needs no skeleton
  const farSkinned = farBody.geometry();
  const bake = new THREE.SkinnedMesh(farSkinned, mats.A);
  const sk = makeSkeleton(defs);
  bake.add(sk.bones[0]);
  bake.bind(new THREE.Skeleton(sk.bones, inverses), new THREE.Matrix4());
  const far = {};
  function setPose(pose) {
    poseBird(sk.bones, sk.index, { ...FOLDED, ...pose }, S, foldLength);
    bake.updateMatrixWorld(true);
    bake.skeleton.update();
  }
  function standIn(pose) {
    setPose(pose);
    const geo = new THREE.BufferGeometry();
    const pos = farSkinned.attributes.position, out = new Float32Array(pos.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); bake.applyBoneTransform(i, v); v.toArray(out, i * 3); }
    geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
    for (const k of ['uv', 'aMat', 'aColA', 'aColB']) geo.setAttribute(k, farSkinned.attributes[k]);
    geo.setIndex(farSkinned.index);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
  function batch(k, geo, material) {
    const inst = new THREE.InstancedMesh(geo, material, farCount);
    inst.count = 0;
    inst.frustumCulled = false;
    inst.castShadow = true;
    inst.name = `${kind} far (${k})`;
    far[k] = inst;
  }
  function movingGeometry(base, names, size) {
    // Share the baked vertices. Different plumages have independent slots.
    const geo = new THREE.BufferGeometry();
    geo.setIndex(base.index);
    for (const [name, attr] of Object.entries(base.attributes)) geo.setAttribute(name, attr);
    for (const name of names) {
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(farCount * size), size);
      geo.setAttribute(name, attr.setUsage(THREE.DynamicDrawUsage));
    }
    return geo;
  }
  const farGeo = standIn(farPose);
  const weights = walks(kind) && legWeights(farGeo, farSkinned.attributes.skinIndex, defs, S.legs);
  for (const [k, m] of Object.entries(mats)) {
    if (!weights) { batch(k, farGeo, m); continue; }
    const geo = movingGeometry(farGeo, ['leftStep', 'rightStep'], 3);
    geo.setAttribute('legWeight', weights);
    const material = featherMaterial(tex, k);
    const w = attribute('legWeight','float');
    material.positionNode = positionLocal
      .add(attribute('leftStep','vec3').mul(w.max(0)))
      .add(attribute('rightStep','vec3').mul(w.negate().max(0)));
    batch(k, geo, material);
  }
  // The first few birds can leave the limited pool of animated bodies
  // while still in plain sight. Keep their flight silhouette over the pond.
  if (kind === 'goose' || kind === 'mallard' || kind === 'woodduck' || kind === 'heron') {
    const pose = kind === 'heron' ? { retract: 1, trail: 1 } : { legsUp: 1 };
    const spread = {fold:0, ...pose};
    const flat = standIn(spread);
    for (const [name,flap] of [['upstroke',.25],['downstroke',.75],['sweep',0]]) {
      flat.setAttribute(name, flightDelta(flat, standIn({...spread,beat:1,flap})));
    }
    flat.setAttribute('folded', flightDelta(flat,farGeo));
    const cycle = wingCycle(flat, (i, sample) => {
      setPose({...spread,...sample});
      const point = new THREE.Vector3().fromBufferAttribute(farSkinned.attributes.position,i);
      return bake.applyBoneTransform(i,point);
    });
    // Hens shouldn't turn into drakes when they fly out of the close pool.
    const two = kind === 'mallard' || kind === 'woodduck';
    for (const plumage of two ? ['A','B'] : ['A']) {
      const material = featherMaterial(tex,plumage);
      material.positionNode = flightPosition();
      const geo = movingGeometry(flat, ['flightPose','flightTurn'], 4);
      const name = plumage==='B' ? 'flightB':'flight';
      batch(name,geo,material);
      far[name].userData.cycle = cycle;
    }
  }
  farSkinned.deleteAttribute('skinIndex'); farSkinned.deleteAttribute('skinWeight');

  function make(plumage = 'A') {
    const { bones, index } = makeSkeleton(defs);
    const mesh = new THREE.SkinnedMesh(nearGeo, mats[plumage]);
    mesh.add(bones[0]);
    mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
    mesh.boundingSphere = sphere;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = kind;
    return { mesh, bones, index, plumage };
  }
  // Count the shared body and wing buffers just once, and include the
  // independent per-instance data for both plumages.
  const buffers = new Set();
  for (const g of [nearGeo, ...Object.values(far).map(m=>m.geometry)]) {
    for (const a of [g.index, ...Object.values(g.attributes)]) buffers.add(a.array);
  }
  const bytes = [...buffers,...Object.values(far).map(m=>m.instanceMatrix.array)]
    .reduce((n,a)=>n+a.byteLength,0);
  return {
    kind, spec: S, make, far, materials: mats, pose: (body, p) => poseBird(body.bones, body.index, p, S, foldLength),
    stats: { triangles: nearGeo.index.count / 3, farTriangles: farGeo.index.count / 3, bytes, textureBytes: featherUsers === 1 ? tex.bytes : 0 },
    dispose() {
      for (const m of Object.values(far)) {
        m.dispose();
        if (m.geometry !== farGeo) m.geometry.dispose();
        if (m.material !== mats.A && m.material !== mats.B) m.material.dispose();
      }
      nearGeo.dispose(); farGeo.dispose();
      for (const m of Object.values(mats)) m.dispose();
      if (--featherUsers === 0) { tex.color.dispose(); tex.normal.dispose(); sharedFeathers = null; }
    }
  };
}

export { createBirdKit, poseBird, SPECIES as BIRD_SPECIES, FOLDED as BIRD_FOLDED, makeSkeleton };
