import { boatEye } from './boat-seat.js';
// The lenses use the live player, camera and animals. Nothing in the
// world pauses while you are studying a bird.
import * as THREE from 'three/webgpu';
import { WildlifeFocus, animalCenter, animalSize, animalKind, clearView } from './wildlife-focus.js';
import { identify } from './passport-birds.js';
import { sightProbe } from './bird-sight.js';
import { HouseSight, firstSurface } from './house-sight.js';
import { MoonSight } from './moon-sight.js';

const clamp=THREE.MathUtils.clamp, radians=Math.PI/180;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const viewingKeys=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD']);
const glass=`
  <div class="field-ring" aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none">
      <path d="M1 32h6m50 0h6M32 1v6m0 50v6"/>
      <circle cx="32" cy="32" r="23" opacity=".35"/>
      <circle class="field-time" cx="32" cy="32" r="23" pathLength="1" stroke-dasharray="1" transform="rotate(-90 32 32)" />
    </svg>
  </div>
  <div class="field-caption">
    <div role="status" aria-atomic="true"><strong></strong><span></span></div>
    <button type="button" class="field-page" hidden>View in Passport</button>
  </div>
  <div class="scope-target">
    <button type="button" class="scope-prev" aria-label="Previous target">‹</button>
    <button type="button" class="scope-name" title="Center telescope" aria-live="polite"></button>
    <button type="button" class="scope-next" aria-label="Next target">›</button>
  </div>
  <button type="button" data-shutter class="field-photo" aria-haspopup="dialog" aria-label="Take a photo" title="Take a photo [J]">
    <svg class="icon" aria-hidden="true"><use href="#i-shutter"/></svg>
  </button>
  <button type="button" class="field-close" aria-label="Lower binoculars">
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6"/></svg>
  </button>`;

export class Binoculars {
  constructor(cameraSystem, passport, animals, traffic, canWatch, scene, moon) {
    this.cs=cameraSystem;
    this.cm=cameraSystem.controllerManager;
    this.book=passport.book;
    this.animals=animals;
    this.traffic=traffic;
    this.canWatch=canWatch;
    this.focus=new WildlifeFocus(traffic?.dogs?.drawn);
    this.active=null;
    this.abort=new AbortController();
    this.aim=new THREE.Vector3();
    this.eye=new THREE.Vector3();
    this.center=new THREE.Vector3();
    this.direction=new THREE.Vector3();
    this.previousPos=new THREE.Vector3();
    this.previousLook=new THREE.Vector3();
    this.previousRotation=new THREE.Quaternion();
    this.keys=new Set();
    this.taps=new Set();
    const root=this.root=document.createElement('section');
    root.hidden=true;
    root.id='field-glass';
    root.setAttribute('aria-label','Binoculars');
    root.innerHTML=glass;
    document.body.append(root);
    this.name=root.querySelector('strong');
    this.note=root.querySelector('span');
    if (moon) this.lunar=new MoonSight(moon);
    if (scene) this.houses=new HouseSight(scene,root,this.name,passport.openDoors,this.note);
    this.ring=root.querySelector('.field-time');
    this.exit=root.querySelector('.field-close');
    this.page=root.querySelector('.field-page');
    const openSighting=()=>{
      const item=this.book.index.get(this.sighting);
      this.stop();
      if (item) {
        passport.view.open();
        passport.view.choose(item.page,item.entry);
      }
    };
    this.page.onclick=openSighting;
    this.exit.onclick=()=>this.lower();
    for (const [name,step] of [['prev',-1],['name',0],['next',1]]) {
      root.querySelector('.scope-'+name).onclick=()=>this.scope?.point(this,step);
    }
    const button=this.button=document.getElementById('raise-binoculars');
    const {signal}=this.abort;
    button.addEventListener('click',()=>this.start('touch'),{signal});
    root.onpointerdown=e=>{
      if (!this.active || e.button!==0 || e.target.closest('button') || this.drag) return;
      e.preventDefault();
      root.setPointerCapture(e.pointerId);
      this.drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    };
    root.onpointermove=e=>{
      const drag=this.drag;
      if (!drag || drag.id!==e.pointerId) return;
      const span=Math.max(1,Math.min(root.clientWidth,root.clientHeight));
      this.moveGlass((drag.x-e.clientX)/span,(drag.y-e.clientY)/span);
      drag.x=e.clientX; drag.y=e.clientY;
    };
    root.onlostpointercapture=()=>{ this.drag=null; };
    window.addEventListener('keydown',e=>{
      if (!this.active || this.cm.keysSuspended || e.code==='KeyJ') return;
      if (e.metaKey || e.ctrlKey || e.altKey) { this.stop(); return; }
      if (viewingKeys.has(e.code)) {
        if (e.isTrusted) {
          this.keys.add(e.code);
          if (!e.repeat) this.taps.add(e.code);
        }
      }
      else if (this.scope && (e.code==='Space' || e.code==='KeyO')) {
        if (!e.repeat) this.scope.point(this,1);
      }
      else if (e.code==='Escape' || (this.scope && e.code==='KeyF')) this.lower();
      else if (e.code==='KeyP' && this.book.index.has(this.sighting)) openSighting();
      else if (e.code!=='KeyO' && e.code!=='Space') { this.stop(); return; }
      e.preventDefault();
      e.stopImmediatePropagation();
    },{capture:true,signal});
    window.addEventListener('keyup',e=>{
      this.keys.delete(e.code);
      if (e.code==='KeyO' && this.active==='key') {
        if (e.isTrusted) this.cm.resumeMovement(this.keys);
        this.lower();
      }
    },{signal});
    window.addEventListener('blur',()=>this.stop(),{signal});
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) this.stop(); },{signal});
    this.cs.binoculars=this;
  }

  available() {
    const cm=this.cm;
    if (cm.activeMode!=='person' && cm.activeMode!=='kayak') return false;
    const p=cm.getActiveEntity();
    return !document.hidden && !cm.keysSuspended && !p.onBus && !p.chute && !p.sled && !p.swing &&
      !p.fallen && !p.jumping && !p.swimming && !p.riding && this.canWatch();
  }

  check() {
    const ok=this.available();
    if (this.active && (!ok || this.player!==this.cm.getActiveEntity() ||
        this.serial!==this.cm.visitSerial || this.preset!==this.cs.activePresetId)) this.stop();
    if (this.button.hidden===ok) this.button.hidden=!ok;
  }

  setEye() {
    if (this.scope) return this.eye.copy(this.scope.eye);
    const p=this.player;
    if (p.type==='kayak') return boatEye(p,this.eye);
    const h=p.sitting ? p.sitting.hipY+.765*(p.rig?.s??1) : 1.68;
    this.eye.set(p.position.x,p.position.y+h,p.position.z);
  }

  start(method,scope=null) {
    if (this.active || !this.available() || document.querySelector('.popover:popover-open, dialog[open]')) return false;
    const {cs,cm}=this;
    this.player=cm.getActiveEntity();
    this.scope=scope;
    const resume=!scope && this.sameView(this.player);
    this.framing=null;
    if (this.serial!==cm.visitSerial || this.mode!==cm.activeMode || this.preset!==cs.activePresetId) this.focus.reset();
    this.mode=cm.activeMode;
    this.serial=cm.visitSerial;
    this.preset=cs.activePresetId;
    // The world streams around the eye while looking. Keep the normal
    // camera and its spring arm intact for the very first frame back.
    this.previousPos.copy(cs.currentPos);
    this.previousLook.copy(cs.currentLookAt);
    this.previousRotation.copy(cs.camera.quaternion);
    this.near=cs.camera.near;
    this.setEye();
    this.active=method;
    this.confirmed=null;
    this.obscured=new WeakMap();
    this.age=0;
    this.manual=0;
    this.tracked=null;
    // The walking camera frames the dog at heel near screen center.
    // Look past it on a fresh raise, but allow aiming down or resuming an ID.
    this.skipUntilPan=!resume && cm.dog?.owner?.clip>0 ? cm.dog.rig : null;
    this.catchUntil=0;
    this.holdZoom=resume ? .45 : 0;
    this.reopening=resume;
    this.keyTime=0;
    this.keyX=this.keyY=0;
    this.padX=this.padY=0;
    cm.resetInput();
    cm.observing=true;
    cm.viewInside=true;
    cs._clearPointers();
    if (scope) {
      this.focus.reset();
      this.root.classList.add('telescope');
      this.root.setAttribute('aria-label','Telescope');
      this.exit.setAttribute('aria-label','Leave telescope');
      for (const key of ['prev','next']) this.root.querySelector('.scope-'+key).hidden=scope.count<2;
      scope.point(this,0);
    } else if (!resume) this.raise();
    document.body.classList.add('watching-birds');
    this.root.hidden=false;
    this.exit.hidden=!scope && method!=='touch';
    this.clearReadout();
    return true;
  }

  raise() {
    const {cs,cm}=this;
    this.field=38;
    // Keep the sightline under the center of the chase camera, then
    // compensate for the difference between that camera and eye level.
    const here=cs.camera.position;
    const close=here.distanceToSquared(this.eye)<20*20;
    if (close) cs.camera.getWorldDirection(this.aim);
    else this.aim.set(Math.sin(this.player.heading),0,Math.cos(this.player.heading));
    // In the sky parallax is negligible. Start on exactly the current
    // ray, without a wide search that can pull us down to a ground bird.
    if (close && (this.aim.y>.04 || cs.orbitPitchOffset<-.12)) {
      this.pitch=Math.asin(clamp(this.aim.y,-1,1));
      this.yaw=Math.atan2(this.aim.x,this.aim.z);
      return;
    }
    const halfHeight=Math.tan(cs.camera.fov*radians*.5);
    const cone=clamp(Math.atan(halfHeight*Math.min(1,cs.camera.aspect)*.39),.12,.34);
    const subject=this.focus.choose(this.animals,close?here:this.eye,this.aim,cone,(animal,at)=>
      animal!==this.skipUntilPan &&
      clearView(cm,this.eye,at,this.traffic) && (!close || clearView(cm,here,at,this.traffic)));
    if (subject) this.aim.copy(animalCenter(subject,this.center)).sub(this.eye).normalize();
    else if (close) this.aim.multiplyScalar(19).add(here).sub(this.eye).normalize();
    this.pitch=Math.asin(clamp(this.aim.y,-1,1));
    // The walking camera tilts down to include the player's feet. When
    // there's no target, phase that tilt back in only as the player
    // looks down from the resting orbit.
    if (!subject && this.mode==='person' && this.preset==='chase' && this.pitch<0)
      this.pitch*=THREE.MathUtils.smoothstep(cs.orbitPitchOffset,.09,.24);
    this.yaw=Math.atan2(this.aim.x,this.aim.z);
  }

  // Remember a place, not a particular bird. It can fly away while the
  // binoculars are down. A brief look away keeps partial ID progress.
  lower() {
    if (this.scope) return this.stop();
    const {cs,player,eye,direction,tracked}=this;
    if (this.active && this.age && (this.preset==='chase' || this.preset==='pov') &&
        this.player===this.cm.getActiveEntity() && this.serial===this.cm.visitSerial) {
      const point=eye.clone();
      if (tracked) {
        point.addScaledVector(direction,eye.distanceTo(animalCenter(tracked,this.center)));
      } else if (this.lunar?.visible) {
        // The camera moves back several metres. Keep a sky target at
        // infinity so lowering the lenses leaves it in the same place.
        point.addScaledVector(direction,3e4);
      } else {
        // The chase camera is behind and above the eye. Find the first
        // ground or building along the ray so close views line up too.
        firstSurface(this.cm,eye,direction,point);
      }
      cs.orbitYawOffset=wrap(this.yaw-player.heading);
      cs.orbitPitchOffset=clamp(this.pitch>.32 ? -this.pitch : .09-this.pitch,-1.2,.68);
      cs.lookUp=cs.userOrbitTimer=0;
      cs._snap=this.preset==='chase';
      const shoulder=player.type==='person' ? 1-THREE.MathUtils.smoothstep(eye.distanceTo(point),2,5) : 0;
      this.framing={player,point,position:player.position.clone(),heading:player.heading,
        yaw:cs.orbitYawOffset,pitch:cs.orbitPitchOffset,weight:1,shoulder};
    }
    this.stop(true);
  }

  sameView(player) {
    const f=this.framing, cs=this.cs;
    return !!f && f.weight===1 && f.player===player && this.serial===this.cm.visitSerial &&
      this.preset===cs.activePresetId && !cs.isDragging && !this.cm.keys.lookBack &&
      f.yaw===cs.orbitYawOffset && f.pitch===cs.orbitPitchOffset &&
      Math.abs(wrap(player.heading-f.heading))<.005 && player.position.distanceToSquared(f.position)<.01;
  }

  frameReturn(player,dt) {
    const {framing:f,cs}=this;
    if (!f) return;
    if (f.player!==player || this.serial!==this.cm.visitSerial || this.preset!==cs.activePresetId ||
        this.cm.keys.lookBack) { this.framing=null; return; }
    if (!this.sameView(player)) f.weight*=Math.exp(-dt*10);
    if (f.weight<.005) { this.framing=null; return; }
    // Match the normal look distance before blending, even for a point
    // on the far bank. Otherwise the distant point dominates the turn.
    this.aim.subVectors(f.point,cs.currentPos).setLength(cs.currentPos.distanceTo(cs.currentLookAt)).add(cs.currentPos);
    cs.currentLookAt.lerp(this.aim,f.weight);
  }

  // A modal can open with keys or a touch still down. Don't resume
  // panning after it closes if the release went to the dialog.
  releaseAim() {
    this.keys.clear();
    this.taps.clear();
    if (this.padX || this.padY) this.cs.waitForLookRelease=true;
    if (this.drag && this.root.hasPointerCapture(this.drag.id)) this.root.releasePointerCapture(this.drag.id);
    this.drag=null;
  }

  stop(keepProgress=false) {
    this.padDown=null;
    if (keepProgress) this.focus.pause();
    else this.focus.reset();
    if (!this.active) return;
    const {cs}=this;
    this.releaseAim();
    if (this.scope) {
      this.scope=null;
      this.root.classList.remove('telescope');
      this.root.setAttribute('aria-label','Binoculars');
      this.exit.setAttribute('aria-label','Lower binoculars');
    }
    this.active=null;
    this.confirmed=null;
    this.tracked=null;
    this.skipUntilPan=null;
    this.player=null;
    this.houses?.clear();
    this.lunar?.clear(this);
    this.root.hidden=true;
    document.body.classList.remove('watching-birds');
    this.cm.observing=false;
    this.cm.viewInside=cs.activePresetId==='pov';
    cs.currentPos.copy(this.previousPos);
    cs.currentLookAt.copy(this.previousLook);
    cs.camera.position.copy(this.previousPos);
    cs.camera.quaternion.copy(this.previousRotation);
    cs.camera.near=this.near;
    cs.projectFov();
    cs.camera.updateMatrixWorld(true);
  }

  // A tap on the stick still recenters the ordinary camera. A hold raises
  // the lenses until release, leaving the stick free for fine adjustment.
  pad(held,pressed,back,stick,dt) {
    if (back && this.active) { this.lower(); return true; }
    if (this.scope) {
      if (pressed) this.scope.point(this,1);
      this.padX=stick.x; this.padY=stick.y;
      return true;
    }
    if (pressed && this.available() && !this.active) this.padDown=0;
    if (this.padDown!=null) {
      if (!held) {
        if (!this.active) this.cs.resetOrbit();
        this.lower();
        return true;
      }
      this.padDown+=dt;
      if (!this.active && this.padDown>=.24 && !this.start('pad')) this.padDown=null;
    }
    if (this.active) {
      this.padX=stick.x; this.padY=stick.y;
      return true;
    }
    return false;
  }

  pan(x,y) {
    if (!x && !y) return;
    const pitch=this.pitch;
    this.yaw-=x;
    this.pitch=clamp(this.pitch-y,-1.48,1.53);
    if (this.tracked && this.tracked===this.focus.subject) {
      this.biasX+=x/this.field;
      this.biasY+=(pitch-this.pitch)/this.field;
    }
    this.manual=.18;
    this.reopening=false;
    this.skipUntilPan=null;
  }

  // Work in fractions of the short side of the view. A pixel dragged
  // over a distant hawk travels as far on screen as one over a nearby duck.
  moveGlass(x,y) {
    if (!x && !y) return;
    // Briefly slow a sweep when the reticle catches an animal. Continued
    // movement will still carry it off the subject and onto the next one.
    const grip=THREE.MathUtils.smoothstep(this.catchUntil-this.age,0,.19);
    const span=2*Math.tan(this.field*radians*.5)*(1-.82*grip);
    this.pan(x*span/Math.max(.18,Math.cos(this.pitch)),y*span);
  }

  steer(dt) {
    // A quick press and release can both arrive between frames.
    const key=(a,b)=>Number(this.keys.has(a)||this.keys.has(b)||this.taps.has(a)||this.taps.has(b));
    const x=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft');
    const y=key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    this.taps.clear();
    // A tap nudges. A sustained press sweeps the scene. Start gently
    // again on reversal and keep diagonal movement at the same speed.
    if (x!==this.keyX || y!==this.keyY) this.keyTime=0;
    this.keyX=x; this.keyY=y;
    const t=this.keyTime+dt*.5;
    this.keyTime+=dt;
    const speed=(.19+1.65*THREE.MathUtils.smoothstep(t,0,.48))/Math.max(1,Math.hypot(x,y));
    const stick=.32+1.52*Math.min(1,Math.hypot(this.padX,this.padY));
    this.moveGlass((x*speed+this.padX*stick)*dt,(y*speed+this.padY*stick)*dt);
  }

  view(dt) {
    const {focus}=this;
    this.manual=Math.max(0,this.manual-dt);
    this.steer(dt);
    this.setEye();
    this.holdZoom=Math.max(0,this.holdZoom-dt);
    if (this.scope) {
      this.project();
      return;
    }
    let lens=this.holdZoom ? this.field : 18;
    // Keep pace for a moment while wingbeats or a passing branch
    // obscure the breast. The ID clock still needs a visible subject.
    const seen=focus.subject && (this.confirmed===focus.subject || this.noDepth);
    const coast=this.holdZoom && !this.manual && this.tracked?.mode==='air' &&
      (!focus.subject || focus.subject===this.tracked);
    const b=seen ? focus.subject : coast ? this.tracked : null;
    if (b) {
      const v=animalCenter(b,this.center).sub(this.eye);
      // Let a bird hop within the glass. Tracking a three-centimetre
      // hop at full zoom makes the whole background jump with it.
      if (b.perchTurn) v.y-=b.hop;
      const d=v.length();
      const yaw=Math.atan2(v.x,v.z), pitch=Math.atan2(v.y,Math.hypot(v.x,v.z));
      if (this.tracked!==b) {
        this.biasX=this.reopening && this.holdZoom ? wrap(yaw-this.yaw)/this.field : 0;
        this.biasY=this.reopening && this.holdZoom ? (pitch-this.pitch)/this.field : 0;
        this.reopening=false;
        this.catchUntil=this.manual ? this.age+.33 : 0;
      } else {
        // Carry the sightline with a crossing bird, including across ±π.
        // Only the remaining framing error needs to ease toward center.
        this.yaw+=.9*wrap(yaw-this.lastYaw);
        this.pitch+=.9*(pitch-this.lastPitch);
      }
      this.tracked=b;
      this.lastYaw=yaw;
      this.lastPitch=pitch;
      const follow=1-Math.exp(-dt*12);
      this.yaw+=wrap(yaw-this.yaw-this.biasX*this.field)*follow;
      this.pitch=clamp(this.pitch+(pitch-this.pitch-this.biasY*this.field)*follow,-1.48,1.53);
      const size=animalSize(b)/Math.max(.1,d);
      // A dog can be right at the observer's feet. Leave room for ears
      // and paws even when the pet fills the short side of the glass.
      const widest=b.breed ? clamp(90*size,23,52) : 23;
      const minimum=b.mode==='air' ? clamp(400/d,2.2,4) : 2.2;
      lens=clamp(280*size,minimum,widest);
      if (seen) this.holdZoom=.35;
    } else {
      this.tracked=null;
      if (this.lunar?.target) lens=this.lunar.lens(this,dt,lens);
    }
    this.field+=(lens-this.field)*(1-Math.exp(-dt*(this.age<.45?9:5)));
    this.age+=dt;
    this.project();
  }

  project() {
    const {cs,cm}=this;
    const c=Math.cos(this.pitch);
    this.direction.set(Math.sin(this.yaw)*c,Math.sin(this.pitch),Math.cos(this.yaw)*c);
    cs.currentPos.copy(this.eye);
    cs.currentLookAt.copy(this.eye).addScaledVector(this.direction,8);
    cs.camera.position.copy(this.eye);
    cs.camera.lookAt(cs.currentLookAt);
    cs.camera.near=.065;
    const field=this.field*radians;
    cs.camera.fov=2*Math.atan(Math.tan(field/2)/Math.min(1,cs.camera.aspect))/radians;
    cs.camera.updateProjectionMatrix();
    cs.camera.updateMatrixWorld(true);
    cm.viewInside=true;
  }

  clearReadout() {
    this.sighting=null;
    this.readUntil=0;
    this.setProgress(this.focus.pausedProgress,true);
    this.page.hidden=true;
    this.name.textContent=this.note.textContent='';
  }

  setProgress(t,paused=false) {
    this.ring.style.strokeDashoffset=1-t;
    this.paused=paused && t>0;
    this.root.classList.toggle('paused',this.paused);
    this.root.classList.toggle('tracking',!paused && t>0 && t<1);
    this.root.classList.toggle('identified',t===1);
  }

  observe(dt) {
    if (!this.active || this.scope) return;
    const {focus}=this, old=focus.subject;
    // Widening the lens after panning away mustn't pull the very same
    // bird back to center. Another deliberate pan can pick it up again.
    const cone=this.field*radians*.17;
    // Don't jump between neighbours in a flock during a short gap in
    // coverage. A deliberate pan always lets the player pick another one.
    const follow=this.holdZoom && !this.manual && this.tracked?.mode==='air' ? this.tracked : null;
    const b=focus.choose(this.animals,this.eye,this.direction,cone,(animal,at)=>
      (!follow || animal===follow) && animal!==this.skipUntilPan && !(this.obscured.get(animal)>this.age) &&
      clearView(this.cm,this.eye,at,this.traffic),!this.manual,true);
    if (old!==b) {
      if (this.manual && old && old===this.tracked) this.skipUntilPan=old;
      if (!this.manual && old && old===this.tracked && (this.confirmed===old || this.noDepth)) this.holdZoom=.8;
      this.confirmed=null;
      this.catchUntil=0;
    }
    // Looking at a house never steers the lens or consumes a wildlife ID.
    // Even a pending animal or its briefly lingering caption takes priority.
    if (b || this.tracked || this.age<this.readUntil && !this.manual) {
      this.houses?.clear();
      this.lunar?.clear(this);
    }
    if (!b || !this.noDepth && this.confirmed!==b) {
      // A flyaway can take the bird out of view on the very frame
      // it was identified. Leave the result legible and tappable.
      if ((old!==b || this.readUntil) && (this.manual || this.age>=this.readUntil)) this.clearReadout();
      if (this.paused && !focus.pausedProgress) this.setProgress(0);
      if (!b && !this.tracked && !this.readUntil) {
        this.houses?.observe(this,dt);
        this.lunar?.observe(this,dt);
      }
      return;
    }
    if (focus.identified || this.age<.18) return;
    if (!focus.seconds) this.clearReadout();
    if (focus.progressBy(dt)) {
      const kind=animalKind(b);
      const result=identify(this.book,kind,this.cm.activeMode,b,this.cm.dog?.rig);
      this.readUntil=this.age+2.5;
      const id='bird.'+kind;
      this.sighting=this.book.index.has(id) ? id : null;
      this.page.hidden=this.active!=='touch' || !this.sighting;
      this.name.textContent=result.name;
      this.note.textContent=result.note;
      if (this.sighting) this.book.flush();
    }
    this.setProgress(focus.progress);
  }

  checkDepth(renderer,scenePass) {
    const subject=this.focus.subject;
    if (!this.active || this.noDepth || (!subject && !this.houses?.target && !this.lunar?.target)) return;
    const visit=this.obscured;
    try {
      this.probe ??= sightProbe(this.cs.camera,scenePass);
      if (!subject) return (this.houses?.target ? this.houses : this.lunar).checkDepth(renderer,this.probe,this);
      this.probe.check(renderer,subject,visible=>{
        if (visit!==this.obscured || subject!==this.focus.subject) return;
        if (visible==null) this.noDepth=true; // Retain geometric checks without readback.
        else if (visible) this.confirmed=subject;
        else {
          visit.set(subject,this.age+(subject.mode==='air' ? .12 : .6));
          if (this.confirmed===subject) this.holdZoom=.8;
          this.confirmed=null;
          this.focus.pause();
          if (this.age>=this.readUntil) this.clearReadout();
        }
      });
    } catch (error) {
      this.noDepth=true;
      console.warn('Binoculars using geometric visibility checks',error);
    }
  }

  dispose() {
    this.stop();
    this.abort.abort();
    this.root.remove();
    this.houses?.dispose();
    this.probe?.dispose();
    this.cs.binoculars=null;
  }
}
