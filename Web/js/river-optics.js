import {
  If, uniform, texture, screenUV, getViewPosition, vec2, vec3, vec4, float,
  mix, exp, abs, dot, time, length, smoothstep, max, min, normalize
} from 'three/tsl';
import { cityUniforms, getWaterWaveTexture } from './tsl-materials.js';

// In the final colour pass, so the sky, unlit materials and the view
// through a windshield all go through the same water. The HUD stays dry.
export function throughWater(color, radius, { camera, depth, lighting }) {
  const world = uniform(camera.matrixWorld);
  const inv = uniform(camera.projectionMatrixInverse);
  const wave = getWaterWaveTexture();
  const { uWaterDepth: head, uUnder: wet, uNightFactor: night } = lighting;
  If(wet.greaterThan(0), () => {
    const v = getViewPosition(screenUV, depth.sample(screenUV).level(0).r, inv).toVar();
    const delta = world.mul(vec4(v, 0)).xyz.toVar();
    const eye = world.element(3).xyz;
    const ray = normalize(delta).toVar();
    const day = night.oneMinus();
    const light = day.mul(.938).add(.062).toVar();
    const sun = cityUniforms.uSkySunDir;
    // Do not paint the ceiling over the car, a dashboard or bridge
    // pilings. When the water itself writes depth the hit is at head.
    const ceiling = smoothstep(head.sub(.085), head.sub(.012), delta.y).mul(smoothstep(.001, .055, ray.y)).toVar();
    const reach = head.div(max(.012, ray.y)).toVar();
    const path = mix(length(delta), reach, ceiling).min(65).toVar();
    const point = eye.add(ray.mul(path));
    const column = max(0, head.sub(ray.y.mul(path)));
    // The same spectrum as the river above. Project the light onto
    // the bed along the refracted sun and let the two scales drift.
    const p = point.xz.add(sun.xz.mul(column.mul(.63))).toVar();
    const lod = smoothstep(4, 22, path).mul(2.6);
    const a = texture(wave, p.mul(.098).add(vec2(.032, -.014).mul(time))).level(lod).toVar();
    const b = texture(wave, p.yx.mul(.243).add(vec2(.036, .022).mul(time))).level(lod).toVar();
    const slope = a.xy.mul(.107).add(b.yx.mul(.068)).toVar();
    const normal = normalize(vec3(slope.x, 1, slope.y));
    const incidence = dot(normal, ray).toVar();
    // Light from the sky is confined to Snell's window. At a grazing
    // angle the rippled underside reflects the green depths instead.
    const skyWindow = smoothstep(.58, .77, incidence);
    const glint = smoothstep(.11, .59, incidence).mul(.37).add(skyWindow.mul(.58));
    const overhead = mix(vec3(.016, .125, .128), vec3(.28, .85, .74), glint)
      .mul(light).add(min(color, vec3(1.35)).mul(skyWindow.mul(.32)));
    const water = vec3(.016, .126, .128).mul(light);
    const transmission = exp(vec3(-.145, -.074, -.089).mul(path)).toVar();
    const view = mix(water, overhead, transmission);
    // Red light goes first. Keep nearby controls and markings legible.
    const loss = exp(vec3(-.112, -.039, -.051).mul(path));
    const far = smoothstep(6, 27, path);
    const body = mix(color.mul(loss).mul(vec3(.77, .95, .98)), water, far).toVar();
    const focus = smoothstep(.12, .82, column).mul(smoothstep(1, 2.6, path)).mul(smoothstep(5, 13, path).oneMinus()).mul(day);
    const crest = abs(a.w.add(b.w.mul(.56))).toVar();
    const lace = smoothstep(.04, .35, crest).oneMinus().mul(smoothstep(.3, 1.7, b.z));
    body.mulAssign(float(1).add(focus.mul(lace.mul(.56).sub(.065))));
    const tint = mix(body, view, ceiling);
    // Soft shafts move with the water overhead. Integrate the first few
    // metres only, ending each ray at the nearest surface or object.
    const span = min(path, 9);
    const shafts = float(0).toVar();
    for (const s of [.18, .44, .78]) {
      const hit = ray.mul(span.mul(s));
      const at = eye.xz.add(hit.xz).add(sun.xz.mul(head.sub(hit.y).mul(.63)));
      const band = texture(wave, at.mul(.075).add(vec2(.016, .007).mul(time))).level(3.7);
      shafts.addAssign(smoothstep(.07, .97, band.w));
    }
    const beam = shafts.mul(day).mul(span).mul(.0038);
    const veil = water.mul(.1).add(vec3(.66, 1, .85).mul(beam)).add(vec3(.001, .004, .006));
    const falloff = exp(head.mul(-.19).sub(radius.mul(radius).mul(.44)));
    color.assign(mix(color, tint.add(veil).mul(falloff), wet));
  });
}
