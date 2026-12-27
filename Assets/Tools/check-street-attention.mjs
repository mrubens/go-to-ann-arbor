// Exercise real bones at different frame rates, including hand props and a sloping bench.
import assert from 'node:assert/strict';
import './offline-scene.mjs';
const THREE = await import('three/webgpu');
const { PersonRig, PersonCrowd, PERSON_BONES:B } = await import('../../Web/js/pedestrians.js');
const { glanceAtStreet, noticePasser, checkAtCurb, noticeHorn, exchange, mouthOpening, benchPose } = await import('../../Web/js/street-attention.js');
const v = () => new THREE.Vector3(), q = () => new THREE.Quaternion();
const pedestrian = (seed = .13) => {
  const rig = new PersonRig({seed});
  rig.reset(0,0,0,()=>0);
  return {rig,x:0,z:0,v:0,placed:true,lookUntil:0,nextLook:0};
};

// Eyes lead the turn. The close draw can change expression while
// the same actor keeps clothes and smile in the distance and on disk.
const crowd = new PersonCrowd(1);
for (const hz of [24,60,120]) {
  for (const dir of [-1, 1]) {
    const {rig} = pedestrian();
    rig.showSmile(.6);
    const before = rig.pose.slice();
    rig.lookAround(1/hz, dir*.78);
    const first = dir*rig.gaze.eyes;
    assert(first > dir*rig.gaze.yaw, 'eyes lead the turn');
    crowd.begin();
    for (const distance of [1, 17, 45]) crowd.add(rig,distance,5);
    crowd.end();
    for (const [i,l] of crowd.lods.entries()) {
      const tag = l.pose.value.array[before.length-3];
      const style = before.at(-3) + 256*5;
      assert.equal(tag % 2048, style);
      const eyes = ((Math.floor(tag/2048)+32)%64)-32;
      assert.equal(eyes, i ? 0 : dir*Math.round(first*31));
    }
    assert.deepEqual(rig.pose, before, 'temporary expression stays in the draw');
    for(let i=0;i<hz;i++)rig.lookAround(1/hz, dir*.78);
    assert(dir*rig.gaze.eyes >= 0 && dir*rig.gaze.eyes < first, 'gaze settles');
  }
  const dt = 1/hz, p = pedestrian();
  const player = { active:true, mode:'dog', x:1, z:2, entity:{position:v()} };
  for (let i=0;i<hz/2;i++) glanceAtStreet(p,player,i*dt,dt);
  assert(p.rig.gaze.yaw > .3 && p.rig.gaze.pitch > .3, 'notice a dog at dog height');
  player.z = -1;
  for (let i=0;i<hz*2;i++) glanceAtStreet(p,player,.5+i*dt,dt);
  assert(!p.rig.gaze, 'do not keep staring');
  player.z = 2;
  glanceAtStreet(p,player,3,dt);
  assert(!p.rig.gaze, 'no second glance on the same pass');

  const far = pedestrian(), below = pedestrian();
  far.x = 37;
  below.rig.feet[0].py = -5;
  const car = {position:v().set(-5,0,4)};
  noticeHorn([p,far,below],car,4);
  assert(!far.heard && !below.heard && p.heard);
  car.position.x = 6;
  const start = p.heard.start;
  for (let i=0;i<hz*.5;i++) glanceAtStreet(p,player,start+i*dt,dt);
  assert(p.rig.gaze.yaw < -.65, 'orient towards sound, not departing vehicle');

  const me = Object.assign(pedestrian(.1), {ux:0, uz:1, dir:1, v:1.4});
  const other = Object.assign(pedestrian(.01), {ux:0, uz:1, dir:1, x:1, z:2.1, v:1.3});
  noticePasser(me, other, 0);
  assert(!me.passer, 'same direction');
  other.dir = -1;
  noticePasser(me, other, 0);
  assert.equal(me.passer, other);
  const off = {active:false};
  for (let i=0;i<hz/2;i++) {
    other.z = 2.1 - i*dt*2.7;
    glanceAtStreet(me, off, i*dt, dt);
  }
  assert(me.rig.gaze.yaw > .3);
  other.z = -.1;
  glanceAtStreet(me, off, .5, dt);
  noticePasser(me, other, .51);
  assert(!me.passer, 'let go once past and do not reacquire');
  other.dog = {x:-1.3, z:1.8, placed:true};
  other.z = 2.2;
  noticePasser(me, other, 20);
  for (let i=0;i<hz/2;i++) glanceAtStreet(me, off, 20+i*dt, dt);
  assert(me.rig.gaze.yaw < -.3 && me.rig.gaze.pitch > .28, 'look down at dog on the far side');
  other.placed = false;
  glanceAtStreet(me, off, 20.5, dt);
  assert(!me.passer);
  const scan = Array.from({length:hz*13}, (_,i)=>checkAtCurb(me,i*dt));
  assert(Math.min(...scan) < -.69 && Math.max(...scan) > .69);
  assert(scan.filter(angle=>!angle).length > 6*hz, 'face forward most of the wait');

  const a = pedestrian(.42), b = pedestrian(.71);
  const c = { a,b,duration:8 };
  a.conversation = b.conversation = c;
  let aBeats=0, bBeats=0, nods=0, talking=0;
  a.rig.leash = 1;
  for (let i=0;i<hz*c.duration;i++) {
    c.remaining = c.duration-i*dt;
    exchange(a); exchange(b);
    const s=a.rig.speech, t=b.rig.speech;
    assert(s.hand*t.hand<1e-6, 'each person has a turn');
    const lips = mouthOpening(a.rig);
    assert(lips >= 0 && lips <= 1 && lips*mouthOpening(b.rig) === 0, 'only the speaker moves their lips');
    if(lips > .2) talking++;
    crowd.begin(); crowd.add(a.rig, 3, 5); crowd.end();
    const tag = crowd.lods[0].pose.value.array[a.rig.pose.length-3];
    assert.equal(Math.floor(tag/(2048*64)), Math.round(lips*31));
    assert.equal(tag%2048, a.rig.pose.at(-3) + 5*256);
    if(s.hand>.42) aBeats++;
    if(t.hand>.42) bBeats++;
    if(s.nod>.08 && t.hand>0) nods++;
    a.rig.update(dt,0,0,0,()=>0);
    assert(a.rig.pose.every(Number.isFinite));
    assert(a.rig.pose[B.GRIP_L*8+7]>0, 'leash stays in palm');
  }
  assert(aBeats>hz && bBeats>hz && nods && talking>hz);
  c.dogs={};
  exchange(a);
  assert(!a.rig.speech);
  c.dogs.a = {hello:3.4};
  c.duration = 3.4;
  a.rig.dogChat = b.rig.dogChat = c;
  const lines = [0,0];
  for (let f=0; f<3.4*hz; f++) {
    c.dogs.a.hello = 3.4-f/hz;
    const me = mouthOpening(a.rig), other = mouthOpening(b.rig);
    assert.equal(me*other, 0);
    if(me>.15)lines[0]++;
    if(other>.15)lines[1]++;
  }
  assert(lines.every(n=>n>hz*.25));
  a.conversation = b.conversation = null;
  assert.equal(mouthOpening(a.rig), 0);

  const pose = p.sitPose={hip:[0,.46,-.04],shoulder:[0,.98,0],hands:[[.16,.59,.25],[-.16,.59,.25]],
    head:[0,0], foot:[.13,.07,.482], footOffsets:[.02,-.02]};
  const anchor=new THREE.Group();
  anchor.position.set(4,2,6);anchor.rotation.y=1.4;
  const bone = i => p.rig.boneTransform(i,v(),q());
  p.rig.gaze=null;
  p.rig.perch(anchor,benchPose(p,0));
  const feet=[bone(B.FOOT_L),bone(B.FOOT_R)], head=bone(B.HEAD);
  let shift=0;
  for(let i=1;i<7*hz;i++){
    assert.equal(pose,benchPose(p,i*dt));
    p.rig.perch(anchor,pose);
    shift=Math.max(shift,bone(B.HEAD).distanceTo(head));
    for(const [j,b] of [B.FOOT_L,B.FOOT_R].entries())assert(bone(b).distanceTo(feet[j])<.004,'fixed shoes');
  }
  assert(shift>.03 && shift<.24,'seated posture change');
}
console.log('Street glances, turn taking, grips and seat contacts passed.');
