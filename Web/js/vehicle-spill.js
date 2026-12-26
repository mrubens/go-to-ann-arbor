import * as THREE from 'three/webgpu';
import {
  If,
  uniform,
  texture,
  screenUV,
  getViewPosition,
  vec3,
  vec4,
  abs,
  min,
  max,
  mix,
  smoothstep,
  sqrt
} from 'three/tsl';
import { roadLightGrid } from './road-light.js';
import { HEADLIGHTS } from './vehicle-lights.js';

// Copy the state used by the actual lens material, even if the
// renderer has detached the spots. The fork holds the bicycle target.
export function driverLamps(clustered) {
  const chassis = uniform(new THREE.Matrix4());
  // Lamp coordinates in the bicycle fork or the moving body.
  const front = uniform(new THREE.Vector4(0, 0, 0, 0));
  const back = uniform(new THREE.Vector4(0, 0, 0, 0));
  const state = uniform(new THREE.Vector4(0, 0, 0, 0));
  const power = uniform(0);

  function update(manager) {
    back.value.w = 0;
    const cyclist = manager.activeMode === 'cyclist';
    const v = manager.entities[manager.activeMode];
    power.value = 0;
    if (!cyclist && manager.activeMode !== 'car') return;
    const lamp = cyclist ? v?.headLight : v?.headLights?.[0];
    if (!lamp || !lamp.intensity) return;
    const rear = !cyclist && !v.train && !v.bike && !v.trailer && v.carState && (v.busState || v.bodySpec?.taillight);
    if (clustered && !rear) return;
    const root = cyclist ? lamp.target.parent : v.bikeFrame?.steering.pivot || v.chassisPivot;
    if (!root) return;
    chassis.value.copy(root.matrixWorld).invert();
    const p = lamp.position;
    front.value.set(Math.abs(p.x), p.y, p.z, cyclist || v.bikeFrame ? 0.62 : 1);
    power.value = Math.min(1, lamp.intensity / (cyclist ? 115 : HEADLIGHTS.intensity));
    if (rear) {
      if (v.busState) {
        back.value.set(1.03, 1, -6.22, 1);
        state.value.set(v.busState.array[0], 0, 0, 0);
      } else {
        const spec = v.bodySpec;
        back.value.set(spec.taillight[0], spec.taillight[1], spec.zRear, 1);
        state.value.copy(v.carState.value);
      }
    }
  }

  return { chassis, front, back, state, power, update };
}

// The small-light budget is zero on the lower tiers. The depth buffer
// already gives us the first surface visible through the windshield.
// Project the driver's lamps onto it in the final colour pass, without
// adding light loops to the city's materials or a new render target.
export function vehicleSpill(camera, depth, clustered, phone) {
  const projection = uniform(camera.projectionMatrixInverse);
  const world = uniform(camera.matrixWorld);
  const { chassis, front, back, state, power, update: driver } = driverLamps(clustered);
  const size = phone ? 128 : 192;
  const roads = roadLightGrid(size, clustered);
  const origin = uniform(new THREE.Vector3());
  const enabled = uniform(0);
  const map = new THREE.DataTexture(roads.data, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const pools = texture(map);

  function update(manager) {
    driver(manager);
    enabled.value = roads.update(manager.traffic?.lamps, camera.position, origin.value) ? 1 : 0;
    if (enabled.value) map.needsUpdate = true;
  }

  function illuminate(rgb) {
    If(power.greaterThan(0.001).or(enabled.greaterThan(0)), () => {
      const hit = getViewPosition(screenUV, depth.sample(screenUV).level(0).r, projection);
      const point = world.mul(vec4(hit, 1)).xyz.toVar();
      // Retain the existing road texture and lamp colour, and limit
      // how much more light already-bright signs and paint receive.
      const surface = sqrt(min(max(rgb, vec3(0)), vec3(0.32)))
        .mul(0.54)
        .add(0.048)
        .toVar();
      If(enabled.greaterThan(0), () => {
        const at = point.sub(origin).toVar();
        const uv = at.xz.div(roads.width).toVar();
        const edge = abs(uv.sub(0.5));
        const fade = smoothstep(0.426, 0.5, max(edge.x, edge.y)).oneMinus();
        const spill = pools.sample(uv).level(0).toVar();
        const above = at.y.sub(spill.a.mul(255).sub(128).mul(0.25));
        const ground = smoothstep(0.28, 1.14, abs(above)).oneMinus();
        rgb.addAssign(surface.mul(spill.rgb).mul(ground.mul(fade)));
      });
      If(power.greaterThan(0.001), () => {
        const local = chassis.mul(vec4(point, 1)).xyz.toVar();
        const reflectance = surface.mul(power).toVar();
        if (!clustered) {
          // Two overlapping elliptical cutoffs form one low beam in the
          // distance. The fork carries a single, narrower, cooler light.
          const d = local.z.sub(front.z).max(0).toVar();
          const reach = d.div(front.w).toVar();
          const side = abs(local.x).sub(front.x.sub(d.mul(0.055)).max(0));
          const width = d.mul(0.41).add(0.28).mul(front.w);
          const h = local.y.sub(front.y);
          const across = smoothstep(0.035, 1, abs(side).div(width)).oneMinus();
          // Keep the far cutoff a little higher on the right shoulder.
          const top = smoothstep(d.mul(-0.021), d.mul(0.035).add(0.17), h.add(local.x.mul(0.028))).oneMinus();
          const low = smoothstep(d.mul(-0.44).sub(0.13), d.mul(-0.17), h);
          const fall = smoothstep(0.02, 0.58, d)
            .mul(smoothstep(21, 41, reach).oneMinus())
            .div(reach.mul(reach).mul(0.0058).add(1));
          const light = vec3(1, 0.949, 0.86).add(vec3(-0.2, 0.02, 0.37).mul(front.w.oneMinus()));
          rgb.addAssign(reflectance.mul(light).mul(across.mul(top).mul(low).mul(fall)).mul(1.02));
        }
        // On every tier the rear lenses throw a short, soft wash. Use
        // exactly the same brake, reverse and indicator timing as the car.
        If(back.w.greaterThan(0), () => {
          const d = back.z.sub(local.z).max(0).toVar();
          const h = local.y.sub(back.y).toVar();
          const offset = abs(local.x).sub(back.x);
          const shape = offset.mul(offset).div(d.mul(0.61).add(0.16)).add(h.mul(h).mul(0.48)).add(d.mul(d).mul(0.083));
          const fall = smoothstep(0.0, 0.48, d)
            .div(shape.add(1).pow(2))
            .mul(smoothstep(3.1, 6, d).oneMinus());
          const signal = mix(state.z, state.y, smoothstep(-0.48, 0.48, local.x));
          const red = vec3(1, 0.014, 0.006).mul(state.x.mul(1.77).add(0.4));
          const amber = vec3(1, 0.235, 0.015).mul(signal.mul(1.4));
          const white = vec3(0.83, 0.92, 1).mul(state.w.mul(1.65));
          rgb.addAssign(reflectance.mul(red.add(amber).add(white)).mul(fall));
        });
      });
    });
  }
  return {
    illuminate,
    update,
    dispose() {
      map.dispose();
    }
  };
}
