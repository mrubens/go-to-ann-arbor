// Reopening on foot must leave the player where they were, not beside
// whichever ride had its place put back last (the kayak, on the river).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { setup } = await import('./dog-fixture.mjs');
globalThis.__menorahWatch?.unref();

function restored(finish) {
  const { cm, p } = setup();
  let beside = null;
  cm.placePersonBeside = ridden => { beside = ridden; p.position.copy(ridden.position); };
  // As main.js restores them: switch into each mode and set its place.
  for (const mode of ['person','car']) {
    cm.setMode(mode);
    cm.entities[mode].position.set(mode === 'person' ? -70 : 20,0,mode === 'person' ? 45 : 30);
  }
  assert.equal(p.riding,'car');
  finish(cm);
  return { cm, p, beside };
}
let r = restored(cm => cm.resumeMode('person'));
assert.equal(r.beside,null);
assert.deepEqual(r.p.position.toArray(),[-70,0,45]);
assert.equal(r.cm.activeMode,'person');
assert.equal(r.p.riding,null);
// Really getting out still sets the player down beside the ride.
r = restored(cm => cm.setMode('person'));
assert.equal(r.beside,r.cm.entities.car);
// Reopening in a ride keeps the player in it.
r = restored(cm => cm.resumeMode('car'));
assert(r.cm.activeMode === 'car' && r.p.riding === 'car');

// Both the saved game and a change put in during play go through it.
const main = readFileSync(new URL('../../Web/js/main.js',import.meta.url),'utf8');
assert.equal(main.match(/controllerManager\.resumeMode\(/g).length,2);
console.log('Reopening keeps the player where they were');
