import { atBench } from './burton-keys.js';
import { atPiano } from './piano-keys.js';
import { createCarillon } from './carillon.js';
import { createPiano } from './piano.js';

export function keyboardAt(p, rooms) {
  if (!atBench(p) && !atPiano(p)) return;
  const shop = rooms?.roomAt(p.x, p.y, p.z)?.shop;
  if (shop?.near) return shop.sp.instrument;
}

// The same game controls open the two instruments. Only the active
// dialog can frame a shot or receive gamepad input.
export function createInstruments(onActive, audio, cameras) {
  const carillon = createCarillon(onActive, audio, cameras);
  const piano = createPiano(onActive, audio, cameras);
  const current = () => (piano.active ? piano : carillon);
  return {
    get active() {
      return piano.active || carillon.active;
    },
    open(keys) {
      if (!this.active) (keys.name === 'piano' ? piano : carillon).open(keys);
    },
    close() {
      current().close();
    },
    aim(dt) {
      current().aim(dt);
    },
    gamepad(input, dt) {
      current().gamepad(input, dt);
    },
    dispose() {
      piano.dispose();
      carillon.dispose();
    }
  };
}
