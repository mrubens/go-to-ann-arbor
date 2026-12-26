import * as THREE from 'three/webgpu';
import { discGeometry, orientDisc } from './flying-disc.js';
import { ShotMeter, relative } from './shot-meter.js';
import { grade } from './park-model.js';
import { feet } from './disc-golf-courses.js';
import { DISCS, SWING, tapIn } from './disc-golf-flight.js';
import { AIM_VIEWS, FLIGHT_VIEWS, ClearView } from './disc-golf-camera.js';

export { relative };
const range = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

export class DiscView extends ShotMeter {
  constructor(scene) {
    super();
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
    const shot = DISCS[o.disc];
    const lining = o.phase === 'line';
    const aiming = o.phase === 'aim' || lining;
    const close = o.distance <= tapIn;
    const words = message || (o.practice ?
      ['Practice',feet(o.distance)+' ft',o.practice.attempts && (o.practice.made+' of '+o.practice.attempts)].filter(Boolean) :
      ['Hole '+(o.hole+1)+'/'+o.course.holes.length,o.course.tees[o.tee].name,'Throw '+(o.strokes+1),relative(o.score)]).join('  ·  ');
    const choose = o.practice ? 'distance' : 'disc';
    const help = (!o.practice && !o.card.length && !o.strokes ? '↑ Tees  ·  ↓ Disc' : '↕ Change '+choose)+'  ·  '+
      (o.distance > shot.range ? 'Out of range' : 'Hold for power, then release');
    const label = close ? 'Tap to putt' : shot.name+(o.distance > shot.range ? ' · Max '+feet(shot.range)+' ft' : '');
    this.showMeter({words, active:aiming, close, lining, label, help,
      distance:o.distance, range:shot.range, off:o.off, power:o.power});
  }

  scorecard(scores,par) {
    this.card.innerHTML = scores.map((n,i) =>
      '<span'+(n<par ? ' class="under"' : '')+'><small>'+(i+1)+'</small>'+n+'</span>').join('');
    this.card.hidden = false;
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
    this.hideMeter();
  }

  dispose() {
    this.hide();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
