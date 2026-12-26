import { Vector3 } from 'three/webgpu';

const capture = Math.cos((0.78 * Math.PI) / 180);
const cross = new Vector3();

export function phaseName({ dir, sun, pole, lit }) {
  const waxing = cross.crossVectors(sun, dir).dot(pole) > 0;
  if (lit >= 0.994) return 'Full Moon';
  if (Math.abs(lit - 0.5) < 0.035) return waxing ? 'First quarter' : 'Last quarter';
  if (lit < 0.5) return waxing ? 'Waxing crescent' : 'Waning crescent';
  return waxing ? 'Waxing gibbous' : 'Waning gibbous';
}

// Only a deliberate pause with the Moon in the reticle brings it
// closer. Neither a pan across the sky nor an unseen disc behind
// a rooftop should pull the view away from a bird.
export class MoonSight {
  constructor(moon) {
    this.moon = moon;
    this.point = new Vector3();
    this.target = null;
    this.dwell = 0;
  }

  clear(glass) {
    if (this.dwell > 0) glass.clearReadout();
    this.dwell = 0;
    this.target = null;
    this.visible = false;
  }

  observe(glass, dt) {
    const disc = this.moon.disc;
    if (
      !disc ||
      glass.noDepth ||
      glass.houses?.target ||
      glass.age < 0.2 ||
      disc.dir.dot(glass.direction) < capture ||
      (glass.manual && !this.dwell)
    ) {
      this.clear(glass);
      return;
    }
    this.target ??= {};
    if (!this.visible || glass.manual) return;
    this.dwell = Math.min(1.4, this.dwell + Math.min(dt, 0.1));
    if (this.dwell < 1.4) {
      glass.setProgress(this.dwell / 1.4);
    } else {
      const name = phaseName(disc),
        note = Math.round(100 * disc.lit) + '% illuminated';
      if (glass.name.textContent !== name || glass.note.textContent !== note) {
        glass.name.textContent = name;
        glass.note.textContent = note;
        glass.setProgress(1);
      }
    }
  }

  checkDepth(renderer, probe, glass) {
    const disc = this.moon.disc,
      visit = this.target;
    if (!disc || !visit) return;
    const distance = glass.cs.camera.far * 0.62;
    this.point.copy(glass.eye).addScaledVector(disc.dir, distance);
    probe.checkPoint(
      renderer,
      visit,
      this.point,
      distance * disc.radius * 3.7,
      (visible, opening = 1) => {
        if (this.target !== visit) return;
        if (visible == null) glass.noDepth = true;
        const minimum = (this.moon.minOpening ?? 0) - (this.visible ? 0.045 : 0);
        if (visible && opening >= minimum) this.visible = true;
        else if (this.visible) this.clear(glass);
      },
      disc.dir
    );
  }

  lens(glass, dt, wide) {
    const dir = this.moon.disc?.dir;
    if (!dir || this.dwell < 0.25 || dir.dot(glass.direction) < capture) return wide;
    if (glass.manual) return glass.field;
    const yaw = Math.atan2(dir.x, dir.z) - glass.yaw;
    const follow = 1 - Math.exp(-dt * 7);
    glass.yaw += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * follow;
    glass.pitch += (Math.asin(dir.y) - glass.pitch) * follow;
    return 2.4;
  }
}
