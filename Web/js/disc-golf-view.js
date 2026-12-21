import * as THREE from 'three/webgpu';
import { discGeometry, orientDisc } from './flying-disc.js';
import { grade } from './park-model.js';
import { feet } from './disc-golf-courses.js';
import { DISCS, SWING, tapIn } from './disc-golf-flight.js';
import { AIM_VIEWS, FLIGHT_VIEWS, ClearView } from './disc-golf-camera.js';

export const relative = n => n === 0 ? 'Even' : n > 0 ? '+'+n : '−'+(-n);
const range = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

export class DiscView {
  constructor(scene) {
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
    this.clear = new ClearView();
    this.mesh = new THREE.Mesh(discGeometry(), new THREE.MeshStandardNodeMaterial({
      vertexColors:true, roughness:.58, emissive:0x4d1201
    }));
    this.mesh.name = 'Bandemer golf disc';
    this.mesh.castShadow = true;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  // Called after posing the player. The real palm can be a few inches
  // inside its target at full extension, especially on smaller avatars.
  grip(p) {
    const d = this.mesh;
    p.rig.handAt(1,d.position);
    d.position.x += .082*Math.sin(p.heading);
    d.position.z += .082*Math.cos(p.heading);
    orientDisc(d,p.heading,.042,-.04);
    d.updateMatrixWorld(true);
  }

  flying(d) {
    this.mesh.position.set(d.x,d.y,d.z);
    orientDisc(this.mesh,d.yaw,d.pitch,d.bank,d.spin);
    this.mesh.updateMatrixWorld(true);
  }

  show(o, message = '') {
    this.mesh.visible = true;
    this.hud.classList.add('show');
    const shot = DISCS[o.disc];
    const lining = o.phase === 'line';
    const aiming = o.phase === 'aim' || lining;
    const close = o.distance <= tapIn;
    const words = message || (o.practice ?
      ['Practice',feet(o.distance)+' ft',o.practice.attempts && (o.practice.made+' of '+o.practice.attempts)].filter(Boolean) :
      ['Hole '+(o.hole+1)+'/'+o.course.holes.length,o.course.tees[o.tee].name,'Throw '+(o.strokes+1),relative(o.score)]).join('  ·  ');
    if (this.words.textContent !== words) this.words.textContent = words;
    this.card.hidden = true;
    this.gauge.hidden = !aiming;
    this.hud.classList.toggle('putt',close);
    if (!aiming) return;
    const choose = o.practice ? 'distance' : 'disc';
    this.sweep.hidden = !lining;
    this.hud.classList.toggle('lining',lining);
    this.help.textContent = lining ? 'Tap again when the needle is in the middle' :
      (!o.practice && !o.card.length && !o.strokes ? '↑ Tees  ·  ↓ Disc' : '↕ Change '+choose)+'  ·  '+(o.distance > shot.range ? 'Out of range' : 'Hold for power, then release');
    if (lining) this.swing(o.off);
    const label = close ? 'Tap to putt' : shot.name+(o.distance > shot.range ? ' · Max '+feet(shot.range)+' ft' : '');
    if (this.choice.textContent !== label) this.choice.textContent = label;
    this.stripe.style.left = Math.min(100,100*o.distance/shot.range)+'%';
    this.stripe.hidden = o.distance > shot.range;
    this.charge(o.power);
  }

  // Left on screen is left of the line: a larger aim angle.
  swing(off) {
    this.needle.style.left = (50-50*off)+'%';
  }

  scorecard(scores,par) {
    this.card.innerHTML = scores.map((n,i) =>
      '<span'+(n<par ? ' class="under"' : '')+'><small>'+(i+1)+'</small>'+n+'</span>').join('');
    this.card.hidden = false;
  }

  charge(power) {
    this.fill.style.transform = 'scaleX('+power+')';
    this.gauge.setAttribute('aria-valuenow',Math.round(power*100));
  }

  project(el,camera,x,y,z) {
    const p = this.point.set(x,y,z).project(camera);
    el.hidden = Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1;
    if (el.hidden) return;
    el.style.left = (50+50*p.x)+'%';
    el.style.top = (50-50*p.y)+'%';
  }

  // The number follows the actual chains. Show the line the player
  // picked at that distance, independent of the trailing camera.
  mark(o,camera) {
    if (o.phase !== 'aim' && o.phase !== 'line') {
      this.aim.hidden = this.tag.hidden = true;
      return;
    }
    const line = o.aim + (o.phase === 'line' ? o.off*SWING[o.disc].spread : 0);
    const b = o.target;
    this.project(this.tag,camera,b.x,b.y+1.72,b.z);
    if (o.distance <= tapIn) this.aim.hidden = true;
    else this.project(this.aim,camera,o.lie.x+Math.sin(line)*o.distance,b.y+1.08,o.lie.z+Math.cos(line)*o.distance);
    const text = feet(o.distance)+' ft';
    if (this.tag.textContent !== text) this.tag.textContent = text;
  }

  camera(o,pos,look,trees = []) {
    const sn = Math.sin(o.aim), cs = Math.cos(o.aim);
    const d = o.flight;
    if (d && o.distance > 6) {
      // Follow just off the shoulder of the flying disc, at disc height
      // plus a little clearance, below the canopy.
      const f = Math.min(1,d.time*2.6);
      const back = Math.min(4.7,2.6+range(o.lie,d)*.064);
      // The camera eases along behind a fast disc, so look for trees
      // from where it will be rather than from where it is heading.
      const lag = d.done ? 0 : .1;
      const place = ([far,side,up],late = lag) => {
        const x = d.x-sn*back*far-cs*.74*side-(d.vx || 0)*late;
        const z = d.z-cs*back*far+sn*.74*side-(d.vz || 0)*late;
        return { x, y:Math.max(grade(x,z)+1.55,d.y+.98)+up, z };
      };
      pos.copy(place(this.clear.choose(FLIGHT_VIEWS,trees,place,[[d,1]]),0));
      look.set(d.x+sn*(2-f), d.y+.05, d.z+cs*(2-f));
      return 10;
    }
    const {x,y,z} = o.lie;
    const back = o.distance < 9 ? 2.33 : 3.02;
    // Keep the throwing arm clear of the marker and the basket.
    const ahead = Math.min(6,o.distance);
    if (o.cut) this.clear.reset();
    const place = ([far,side,up]) => ({
      x:x-back*far*sn-1.02*side*cs, y:y+1.82+up, z:z-back*far*cs+1.02*side*sn
    });
    pos.copy(place(this.clear.choose(AIM_VIEWS,trees,place,[
      [{ x,y:y+1.1,z },3], [{ x:x+ahead*sn,y:y+1.3,z:z+ahead*cs },2]
    ])));
    look.set(x+ahead*sn-.08*cs, y+.99+(o.target.y-y)*ahead/o.distance, z+ahead*cs+.08*sn);
    if (o.cut) { o.cut = false; return 'cut'; }
    return 14;
  }

  hide() {
    this.mesh.visible = false;
    this.aim.hidden = this.tag.hidden = true;
    this.hud.classList.remove('show');
  }

  dispose() {
    this.hide();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
