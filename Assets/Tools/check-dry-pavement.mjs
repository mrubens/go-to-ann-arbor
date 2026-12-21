// The clock controls light. Weather controls water on the road.
import './offline-scene.mjs';
import assert from 'node:assert/strict';
const THREE=await import('three/webgpu');
const {LightingSystem}=await import('../../Web/js/lighting.js');
const {cityUniforms}=await import('../../Web/js/tsl-materials.js');
globalThis.__menorahWatch?.unref();
const lights=new LightingSystem(new THREE.Scene());
const wetness=()=>cityUniforms.uRoadWetness.value;
const now=Date.now;
try {
  lights.applyPreset('midday',true);
  const dry=wetness();
  assert(dry<=.08,'below both film and puddle thresholds');
  for(const id of ['midnight','twilight','golden','midday']) {
    lights.applyPreset(id,true);
    assert.equal(wetness(),dry,id+' with no rain');
  }

  // Local midnight in December, plus a sweep across the live sun
  // interpolation stops. No real weather calls or host timezone dependency.
  const midnight=Date.UTC(2026,11,21,5);
  lights.weather={kind:'fair'};
  for(let minutes=0;minutes<1440;minutes+=15) {
    Date.now=()=>midnight+minutes*60000;
    lights.applyPreset('now',true);
    assert.equal(wetness(),dry,'dry clock at minute '+minutes);
    if(!minutes) assert.equal(lights.lookId,'midnight');
  }
  Date.now=()=>midnight;
  for(const [kind,expected] of [['rain',.85],['storm',1],['snow',.2],['fog',.25],['cloudy',dry],['fair',dry]]) {
    lights.weather={kind};
    lights.applyPreset('now',true);
    assert.equal(wetness(),expected,kind+' at midnight');
    assert.equal(lights.shown.roadWetness,expected);
  }
  lights.weather={kind:'storm'};
  lights.applyPreset('now',true);
  lights.applyPreset('midnight',true);
  assert.equal(wetness(),dry,'leaving live precipitation for the fixed night view');
} finally {
  Date.now=now;
  lights.release();
}
console.log('Dry presets, 24 live hours, wet weather and clearing after dark passed.');
