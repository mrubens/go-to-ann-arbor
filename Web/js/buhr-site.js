// Metres east and south of Main & Liberty. The arena and bathhouse
// line up with the survey walls, not the slightly rotated parking lot.
// https://www.a2gov.org/parks-and-recreation/parks-and-places/buhr-park/
// https://a2maps.a2gov.org/a2arcgis/rest/services/CachedAerials/2026Color/MapServer
export const arena = [3029.5, 3538.5, -Math.atan2(24, 62.75)];
const [x,z,a] = arena, c=Math.cos(a), s=Math.sin(a);
export const arenaPoint = (u,v) => [x+c*u-s*v,z+s*u+c*v];
export const arenaLocal = (px,pz) => [c*(px-x)+s*(pz-z),c*(pz-z)-s*(px-x)];

// The bare-earth data rises half a metre under the west end of the
// canopy. Level the slab in the same grid used by rendering and feet,
// leaving a sample across the boards before blending into the banks.
export function gradeBuhr({x0,z0,cols,rows,step,heights}) {
  const i0=Math.max(0,Math.floor((x-x0-58)/step)), i1=Math.min(cols-1,Math.ceil((x-x0+96)/step));
  const j0=Math.max(0,Math.floor((z-z0-51)/step)), j1=Math.min(rows-1,Math.ceil((z-z0+116)/step));
  for (let j=j0;j<=j1;j++) for (let i=i0;i<=i1;i++) {
    const [u,v]=arenaLocal(x0+i*step,z0+j*step);
    // The summer deck also needs a level apron. The survey drops into
    // the drained deep end, which otherwise leaves a bank at its lip.
    const deck=v>32;
    const edge=deck ? Math.max(0,-21-u,u-46,39-v,v-98,Math.min(v-85,15-u))
                    : Math.max(0,Math.abs(u)-38,Math.abs(v)-23);
    const radius=deck ? 10 : 9;
    if (edge>=radius) continue;
    const f=edge/radius, k=i+j*cols, level=deck?27.22:27.4;
    heights[k]=level+(heights[k]-level)*f*f*(3-2*f);
  }
}

// Two distinct pools share one enclosure. The eastern, curved basin
// is for wading. The western, L-shaped pool has six 25-yard lanes.
export const buhrPool = (x,z) => {
  if (x<3035 || x>3096 || z<3580 || z>3613) return null;
  return x>3070 ? 'wading' : 'lap';
};
// The first span is the walk-in gate next to admissions. The west
// section returns to the bathhouse, which closes the enclosure.
export const poolYard = [
  [18,39],[21,39],[24,39],[24,55],[31.5,55],[33,66],[37,73],
  [42,78],[42,85],[38,88],[26,92],[22,91],[16,85],[16,82],
  [-16.4,82],[-16.4,41.2],[12.3,41.2],[12.3,39],
].map(([u,v])=>arenaPoint(u,v));

// The three tennis courts share an outside fence with gates at midcourt.
export const buhrCourts = [3030.56,3751.88,46.9,36.72,-.004];
export const buhrTennis = (x,z) => Math.abs(z-buhrCourts[1])<1 && Math.abs(x-buhrCourts[0])<17;
export const gaga = [2997.56,3705.59,2.34];
export const buhrPads = [
  buhrCourts, [gaga[0],gaga[1],4.73,4.73],
  [3153.25,3786,3.99,15.7],[3165,3781,2.56,22.3],[3162.45,3767,6.71,2.22],
  [3122.55,3811.45,2.06,19.57,-.026],
  [3016.5,3715.3,21.4,12.1], [3021.5,3707.4,10.7,4.6],
  [...arenaPoint(0,0),67.6,37.6,a],
  [...arenaPoint(21,29.3),8.8,22.2,a],
  [...arenaPoint(31,29.3),19,3.3,a],
  [...arenaPoint(0,20.2),65,4.6,a],
];
export const buhrMulch = [
  3006.4,3709.91, 3017.49,3709.84, 3017.51,3705.32, 3026.74,3705.27,
  3027.17,3706.1, 3027.23,3718.56, 3025.8,3720.44, 3021.96,3721.04,
  3007.7,3721.23, 3005.75,3719.06, 3005.68,3711.3,
];
export const buhrSwings = [3010.32,3715.18,.042];
export const buhrPlay = (x,z) => Math.abs(x-3016.6)<.5 && Math.abs(z-3718.1)<.5;

// Follow the edges in the city's stormwater plan and the current
// paths. Leave openings for the paved walk between Meadow I and its
// annex, and the loop drive through the two parking lot gardens.
// https://www.a2gov.org/media/ih4ce13e/buhrstormwaterfeatures.pdf
export const buhrBeds = [
  // Entrances to the three Children's Wet Meadows.
  [[3191,3610],[3199,3608],[3216,3606],[3233,3596],[3234,3606],[3220,3617],[3203,3620],[3192,3617]],
  [[3181,3574],[3205,3558],[3214,3560],[3194,3578],[3195,3590],[3206,3599],[3189,3598],[3179,3588]],
  [[2986,3587],[2996,3588],[3008,3612],[3022,3624],[3036,3648],[3035,3654],[3018,3637],[2999,3623]],
  [[3011,3679],[3028,3663],[3035,3660],[3023,3680],[2997,3689],[2988,3674],[2995,3671],[3001,3681]],
  [[2977,3324],[2989,3305],[2996,3307],[2991,3319],[3010,3323],[3024,3331],[3016,3339],[2992,3331]],
  [[3001,3284],[3008,3271],[3024,3259],[3029,3268],[3010,3287]],
  // North and pool lots, south lot, and the long return south of tennis.
  [[3067,3455],[3075,3456],[3080,3456],[3080,3461],[3067,3461]],
  [[3066,3479],[3071,3473],[3078,3474],[3083,3485],[3081,3492],[3071,3484]],
  [[3087,3501],[3091,3502],[3115,3531],[3113,3535],[3099,3519]],
  [[3121,3544],[3127,3549],[3151,3579],[3144,3574],[3130,3558]],
  [[3050,3664],[3056,3654],[3066,3652],[3077,3646],[3088,3646],[3069,3656],[3056,3672]],
  [[3074,3673],[3081,3664],[3081,3681],[3078,3695],[3066,3694]],
  [[3011,3771.2],[3033,3771.6],[3051,3771.5],[3049,3774.2],[3034,3775.1],[3024,3777],[3012,3773]],
  // East swale and the rain garden and flowering banks at the barn.
  [[3261,3381],[3264,3381],[3265,3411],[3261,3433],[3260,3415]],
  [[3262,3462],[3266,3462],[3267,3514],[3262,3519],[3256,3518],[3261,3507]],
  [[3167,3779],[3169,3778],[3169,3786],[3166,3789],[3165,3784]],
  [[3146,3779],[3151,3779],[3151,3785],[3147,3788],[3145,3783]],
  [[3155,3779],[3159,3779],[3160,3784],[3156,3785]],
];
