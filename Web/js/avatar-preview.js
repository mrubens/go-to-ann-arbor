// A neutral view of the *same* person, even at night, inside a vehicle, or while falling.
// Uses the game's renderer in place of that frame's city draw. No additional 3D context.
import * as THREE from 'three/webgpu';
import { color, dot, fract, length, mix, screenCoordinate, screenUV, smoothstep, texture, uniform, uv, vec2 } from 'three/tsl';
import { PersonCrowd, PersonRig, setAvatarLook } from './pedestrians.js';
import { rigLook, resolveLook } from './avatar-looks.js';
import { DogAccessories } from './dog-gear.js';
import { ACCESSORY_MATERIALS, makeAccessories, place, wear, setTints } from './avatar-accessories.js';
import { headFit } from './avatar-shape.js';
import { dogRig, freeStride, stepDog } from './dog-stride.js';
import { dressDog } from './dog-walking.js';

const floor = () => 0;
const PORTRAIT = .49, FULL = 2.16;

export class AvatarPreview {
  constructor(renderer, phoneTarget, dogs) {
    this.renderer = renderer;
    this.dogs = dogs;
    this.models = {};
    this.camera = new THREE.PerspectiveCamera(23, 1, .035, 32);
    this.scene = new THREE.Scene();
    this.accessories = new DogAccessories(this.scene,ACCESSORY_MATERIALS[0]);
    this.rig = new PersonRig();
    this.crowd = new PersonCrowd(1, { farDistance: Infinity, player: true, castShadow: false });
    this.person = new THREE.Group();
    this.scene.add(this.person);
    this.person.add(...this.crowd.meshes);
    this.pieces = makeAccessories(this.person, 'preview', 1);
    this.look = {};
    this.rig.leanAt = Infinity;
    this.rig.leanTarget = .32;
    this.rig.portraitPose = true;
    this.focus = new THREE.Vector3();
    this.rotation = new THREE.Quaternion();
    this.lights = new THREE.Group();
    const lamp = (hex, power, x, y, z) => {
      const l = new THREE.DirectionalLight(hex, power);
      l.position.set(x, y, z);
      this.lights.add(l);
    };
    lamp(0xfff1df, 2.5, -4.3, 3.6, 3.9);
    lamp(0xd0e2ff, .47, 3, .8, 2);
    lamp(0xc5e1ff, 2.25, 2, 3.5, -3.2);
    this.scene.add(new THREE.HemisphereLight(0xfffafe, 0xffd9c8, .83), this.lights);

    this.backdrop = uniform(new THREE.Vector4());
    const p = screenUV.sub(this.backdrop.xy).mul(this.backdrop.zw);
    const edge = smoothstep(.08, 1.04, length(p));
    const grain = fract(dot(screenCoordinate, vec2(.06711056, .00583715)).fract().mul(52.982)).sub(.5);
    this.scene.backgroundNode = mix(color(0x8a9da8), color(0x26323e), edge)
      .mul(p.y.mul(.19).add(1)).add(grain.mul(.005));
    const shadow = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: 0x10171e });
    const ground = uv().sub(.5).mul(2);
    shadow.opacityNode = smoothstep(0, 1, length(ground)).oneMinus().mul(.45)
      .add(smoothstep(0, .35, length(ground.abs().sub(vec2(.19, 0)))).oneMinus().mul(.60));
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .78), shadow);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.z = .045;
    this.pawShadows = [this.shadow.clone(),this.shadow.clone()];
    for (const shadow of this.pawShadows) shadow.visible = false;
    this.scene.add(this.shadow,...this.pawShadows);

    // On phones the canvas itself has no depth buffer. Borrow the city's existing
    // colour/depth target and present it with a plain copy, with no extra full-size targets.
    this.target = phoneTarget;
    if (phoneTarget) this.copy = new THREE.RenderPipeline(renderer, texture(phoneTarget.texture));
    this.reset();
  }

  reset() {
    this.yaw = this.yawGoal = .0;
    this.pitch = this.pitchGoal = .008;
    this.span = this.spanGoal = PORTRAIT;
  }

  faceForward() {
    // Take the short way back even after several turns.
    this.yawGoal = Math.round(this.yaw / (Math.PI * 2)) * Math.PI * 2;
  }

  showCut(id) {
    // Reveal cuts tied behind the head. A player who has already turned
    // the model by hand keeps their angle when trying other cuts.
    const tied = id === 'bun' || id === 'ponytail';
    const front = Math.round(this.yawGoal / (Math.PI * 2)) * Math.PI * 2;
    const offset = this.yawGoal - front;
    if (Math.abs(offset) < .16 || Math.abs(offset - 1.13) < .001) {
      this.yawGoal = front + (tied ? 1.13 : 0);
    }
  }

  layout(w, h, box) {
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    this.camera.setViewOffset(w, h, w * .5 - x, h * .5 - y, w, h);
    this.ratio = h / Math.max(1, box.height);
    this.widthRatio = h / Math.max(1, box.width);
    this.backdrop.value.set(x / w, y / h, w / box.height, h / box.height);
    if (this.target) this.target.setSize(this.renderer.domElement.width, this.renderer.domElement.height);
  }

  frame(full) {
    this.spanGoal = full ? FULL : PORTRAIT;
    this.pitchGoal = full ? .064 : .008;
  }

  zoom(factor) {
    this.spanGoal = Math.min(FULL, Math.max(.295, this.spanGoal * factor));
  }

  change(look, still = false, companion = null) {
    if (this.model) {
      this.accessories.hide();
      this.model.mesh.visible = false;
      this.model = null;
      this.person.visible = this.shadow.visible = true;
      for (const shadow of this.pawShadows) shadow.visible = false;
    }
    const r = resolveLook(look, this.look);
    setAvatarLook(r, still);
    this.rig.applyLook(rigLook(look));
    setTints(r.accent, r.hair, look.gray, r.frame, r.helmet);
    wear(this.pieces, r);
    this.fit = headFit(r);
    // Include the tip in both the editor and the saved portrait. A deliberate
    // close zoom can still fill the frame with just the face.
    this.hatRise = r.headwear === 'elfHat' ? .14 : r.headwear === 'santaHat' ? .105 : 0;
    this.shadow.scale.setScalar(this.rig.s);
    if (companion) this.showDog(companion,true);
  }

  showDog(breed, together = false, riding = false) {
    this.accessories.dress(breed);
    this.riding = riding;
    if (this.model) this.model.mesh.visible = false;
    this.person.visible = this.shadow.visible = together;
    const d = this.pet ??= freeStride(dogRig(20));
    dressDog(d,breed);
    d.x = together ? .69 : 0;
    d.z = together ? .18 : 0;
    d.yaw = together ? -.53 : 0;
    d.baseline = 0;
    d.play.wag = .66;
    d.play.interest = .81;
    d.play.up = .09;
    let model = this.models[breed.family];
    if (!model) {
      model = this.models[breed.family] = this.dogs.preview(breed.family);
      this.scene.add(model.mesh);
    }
    this.model = model;
    model.mesh.visible = true;
    // Centre the same soft contact shadows on each pair of paws.
    for (let i=0; i<2; i++) {
      const shadow = this.pawShadows[i];
      const z = ((i ? -.277 : .218)*breed.long+.018)*breed.scale;
      shadow.visible = true;
      shadow.rotation.set(-Math.PI/2,d.yaw,0,'YXZ');
      shadow.scale.set(.68*breed.scale*Math.sqrt(breed.chest),.49*breed.scale,1);
      shadow.position.set(d.x+Math.sin(d.yaw)*z,0,d.z+Math.cos(d.yaw)*z);
    }
  }

  // Render a small portrait from the same rig and lighting as the editor.
  // The caller restores layout and the selected look before presenting this frame.
  portrait(look, canvas, showShoulders = false, breed = null) {
    const source = this.renderer.domElement;
    const side = Math.min(source.width, source.height);
    const left = (source.width - side) / 2, top = (source.height - side) / 2;
    const { yaw, pitch, span, yawGoal, pitchGoal, spanGoal } = this;
    this.layout(source.width, source.height, { left, top, width: side, height: side });
    if (breed) this.showDog(breed);
    else this.change(look, true);
    this.yawGoal = breed ? -.49 : -.19;
    this.pitchGoal = breed ? .093 : .026;
    this.spanGoal = breed ? .77 : showShoulders ? PORTRAIT : .396;
    this.draw(1 / 60, true, .82);
    Object.assign(this, { yaw, pitch, span, yawGoal, pitchGoal, spanGoal });
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, left, top, side, side, 0, 0, canvas.width, canvas.height);
    }
  }

  draw(dt, instant, smile = .34) {
    const { crowd, rig, focus } = this;
    const gain = instant ? 1 : 1 - Math.exp(-15 * dt);
    this.yaw += (this.yawGoal - this.yaw) * gain;
    this.pitch += (this.pitchGoal - this.pitch) * gain;
    this.span += (this.spanGoal - this.span) * gain;
    if (this.model) {
      const d = this.pet, b = d.breed;
      if (this.person.visible) {
        // A brief glance up at the walker in the family picker.
        const glance = Math.max(0,Math.sin(d.age*1.42))**4;
        d.play.up = .09+.63*glance;
        d.play.look = -.59*glance;
      } else d.play.look = 0;
      stepDog(d,dt,0,0,0,1,floor,true,1,true);
      this.model.pose(d);
      this.accessories.place(d,this.riding);
      if (!this.person.visible) {
        const body = Math.max(0,(this.span-.77)/(FULL-.77));
        focus.set(0,.712,.39).applyMatrix4(d.head);
        focus.x *= 1-body;
        focus.y = focus.y*(1-body)+(.411+.22*(b.leg-1))*b.scale*body;
        focus.z *= 1-body;
        // Leave room for the nose and tail in profile while keeping
        // a change in stature visible when adjusting the size.
        const span = (1-body)*this.span*b.scale*1.08 + body*(.59+.77*b.scale);
        this.render(span*Math.max(this.ratio,this.widthRatio*(1+body*.29)));
        return;
      }
    }
    rig.update(dt, 0, 0, 0, floor);
    rig.showSmile(smile);
    crowd.begin();
    crowd.add(rig);
    crowd.end();
    place(this.pieces, rig, true);
    rig.headTransform(focus, this.rotation);
    const s = rig.s;
    // Interpolate from eye height to the middle of the body. Use the actual
    // unoccluded rectangle, including after phone rotation or a split view resize.
    const body = Math.max(0, (this.span - PORTRAIT) / (FULL - PORTRAIT));
    // Keep the floor and lens fixed in the full-body view. Height must be
    // visible as a change in stature, not cancelled out by automatic zoom.
    const extra = this.hatRise * Math.min(1, Math.max(0, (this.span - .295) / .101));
    const span = (this.span + extra) * (s * this.fit * (1 - body) + 1.015 * body);
    const size = span * Math.max(this.ratio, this.widthRatio * (.73 + body * (this.model ? .19 : -.36)));
    const dy = .106 * this.fit - .056 * Math.min(1, Math.max(0, (this.span - .295) / .195));
    focus.y = (focus.y + (dy + extra * .45 * this.fit) * s) * (1 - body) + (.96 + extra * .5) * body;
    focus.x *= 1 - body;
    focus.z *= 1 - body;
    if (this.model) {
      focus.x += .36*body;
      focus.z += .11*body;
    }
    this.render(size);
  }

  render(size) {
    const { camera, focus, renderer, scene } = this;
    const distance = size * .5 / Math.tan(camera.fov * Math.PI / 360);
    this.lights.rotation.y = this.yaw;
    camera.position.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(distance).add(focus);
    camera.lookAt(focus);
    renderer.setMRT(null);
    renderer.setRenderTarget(this.target || null);
    renderer.render(scene, camera);
    if (this.target) {
      renderer.setRenderTarget(null);
      this.copy.render();
    }
  }

  dispose() {
    this.accessories.dispose();
    this.copy?.dispose();
    for (const m of Object.values(this.models)) m.mesh.material.dispose();
    this.shadow.material.dispose();
    this.shadow.geometry.dispose();
    for (const mesh of this.crowd.meshes) mesh.material.dispose();
    // Body geometry, wardrobe materials and portrait are shared with the player's city rigs.
  }
}
