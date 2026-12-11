import * as THREE from 'three/webgpu';

// Soft low beams. A gentler falloff lights the lane without blowing out nearby cars.
// Keep these ordinary, unshadowed spots so they stay in the clustered lighting path.
const HEADLIGHTS = {
  color: 0xfff8ec,
  intensity: 42,
  busIntensity: 56,
  distance: 36,
  angle: 0.187,
  penumbra: 0.77,
  decay: 1.05,
  pitch: 0.06,
  toeOut: 0.005,
  noseOffset: 0.08
};

function createVehicleHeadlight() {
  return new THREE.SpotLight(HEADLIGHTS.color, 0, HEADLIGHTS.distance, HEADLIGHTS.angle, HEADLIGHTS.penumbra, HEADLIGHTS.decay);
}

function placeVehicleHeadlight(spot, spec, side, matrix = null) {
  const x = side * spec.headlight[0];
  const y = spec.headlight[1];
  const z = spec.zFront + HEADLIGHTS.noseOffset;
  const aim = 10;
  spot.position.set(x, y, z);
  // A soft low beam aimed relative to the chassis so banking and highway slopes carry the light.
  spot.target.position.set(x + side * aim * HEADLIGHTS.toeOut, y - aim * Math.tan(HEADLIGHTS.pitch), z + aim);
  if (matrix) {
    spot.position.applyMatrix4(matrix);
    spot.target.position.applyMatrix4(matrix);
  }
}

export { HEADLIGHTS, createVehicleHeadlight, placeVehicleHeadlight };
