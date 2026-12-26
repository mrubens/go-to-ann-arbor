// Shared by the two golf games and by a deliberately aimed Frisbee.
// First hold for distance, release to set it, then tap to pick a line.
import * as THREE from 'three/webgpu';

export const relative = (n) => (n === 0 ? 'Even' : n > 0 ? '+' + n : '−' + -n);
export const tapIn = 2.6;
export const turn = (k) => (Number(k.left) || 0) - (Number(k.right) || 0);
export const lift = (k) => (Number(k.forward) || 0) - (Number(k.backward) || 0);
// Aiming with a stick or thumb pad at a slant mustn't cycle equipment:
// only a push that is mostly up or down counts.
export const change = (k) => {
  const v = lift(k),
    n = Math.abs(v);
  return n > 0.5 && (n > 0.98 || n > 1.5 * Math.abs(turn(k))) ? Math.sign(v) : 0;
};
// The stripe on the gauge represents distance along the initial line,
// before wind, fade or roll. A second pass allows another
// chance at the release without having to throw first.
export function powerAt(seconds) {
  return 1 - Math.abs(1 - ((seconds / 1.28) % 2));
}

// After the power release a needle swings across the line, starting at
// one edge. Press again to stop it: the middle throws straight down the
// aim, and the edge pulls the launch line off by the disc's spread.
// Longer shots swing faster and wider, so drives take the cleanest timing.
export const SWING = [
  { period: 1.6, spread: 0.1 },
  { period: 1.35, spread: 0.13 },
  { period: 1.15, spread: 0.16 }
];
export const swingAt = (seconds, profile) => -Math.cos((2 * Math.PI * seconds) / SWING[profile].period);

export function moveNeedle(needle, off) {
  // Left on screen is left of the line.
  needle.style.left = 50 - 50 * off + '%';
}

export function fillMeter(gauge, fill, power) {
  fill.style.transform = 'scaleX(' + power + ')';
  gauge.setAttribute('aria-valuenow', Math.round(power * 100));
}

export class ShotMeter {
  constructor() {
    this.hud = document.getElementById('disc-golf');
    this.card = this.hud.querySelector('.disc-card');
    this.words = this.hud.querySelector('.disc-status');
    this.help = this.hud.querySelector('.disc-help');
    this.gauge = this.hud.querySelector('.disc-power');
    this.fill = this.gauge.querySelector('i');
    this.stripe = this.gauge.querySelector('b');
    this.choice = this.gauge.querySelector('span');
    this.sweep = this.gauge.querySelector('.disc-swing');
    this.needle = this.sweep.querySelector('b');
    this.tag = document.getElementById('disc-target');
    this.aim = document.getElementById('disc-aim');
    this.point = new THREE.Vector3();
  }

  showMeter({ words, active, close, lining, label, help, distance, range, off, power, clubs = false }) {
    this.hud.classList.add('show');
    this.hud.classList.toggle('clubs', clubs);
    if (this.words.textContent !== words) this.words.textContent = words;
    this.card.hidden = true;
    this.gauge.hidden = !active;
    this.hud.classList.toggle('putt', close);
    this.hud.classList.toggle('lining', lining);
    if (!active) return;
    this.gauge.setAttribute('aria-label', clubs ? 'Swing power' : 'Disc power');
    this.gauge.querySelector('use').setAttribute('href', clubs ? '#i-golf' : '#i-disc');
    this.sweep.hidden = !lining;
    this.help.textContent = lining ? 'Tap again when the needle is in the middle' : help;
    if (lining) this.swing(off);
    if (this.choice.textContent !== label) this.choice.textContent = label;
    this.stripe.style.left = Math.min(100, (100 * distance) / range) + '%';
    this.stripe.hidden = distance > range;
    this.charge(power);
  }

  swing(off) {
    moveNeedle(this.needle, off);
  }

  charge(power) {
    fillMeter(this.gauge, this.fill, power);
  }

  project(el, camera, x, y, z) {
    const p = this.point.set(x, y, z).project(camera);
    el.hidden = Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1;
    if (el.hidden) return;
    el.style.left = 50 + 50 * p.x + '%';
    el.style.top = 50 - 50 * p.y + '%';
  }

  hideMeter() {
    this.aim.hidden = this.tag.hidden = true;
    this.hud.classList.remove('show', 'clubs', 'lining', 'putt');
  }
}
