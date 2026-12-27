// Sightseers by the gates, and fans in the actual seats. These only
// exist near a scheduled home game. Leave ordinary foot traffic alone.
import * as THREE from 'three/webgpu';
import { TIER, XBOX } from './device-tier.js';
import { LIFE } from './street-life.js';
import { grade } from './park-model.js';
import { PersonCrowd, PersonRig, PERSON_STYLE } from './pedestrians.js';
import { poseOf } from './shop-interiors.js';
import { gameCrowds } from './home-games.js';
import { ENTRANCES, approach, followLane, mixSeed } from './game-day-paths.js';
import { moveSupporter } from './game-day-contact.js';
import { fillBowl, fillArena } from './stadium-fans.js';

const ground = (_,x,z) => grade(x,z);
const small = TIER.name === 'phone' || XBOX;

export function supporter(id) {
  const female = mixSeed(id) < .51;
  const rig = new PersonRig({
    seed: mixSeed(id+30)*973, female, scale: (female ? .9 : .95) + mixSeed(id+17)*.12,
    girth: .89+.27*mixSeed(id+43), hair: female && mixSeed(id+136) < .6 ? 1 : .33*mixSeed(id+5)
  });
  rig.setStyle(PERSON_STYLE.CASUAL | (mixSeed(id+8) < .88 ? PERSON_STYLE.MAIZE_BLUE : 0));
  rig.clearance = .08;
  return rig;
}

// Only use a displaced fan's position while we have a continuous
// view. A calendar change or a return to the venue starts on the route.
export function fanDistance(p,frame,eye,x,z) {
  return p.last === frame-1 && p.detour
    ? Math.hypot(eye.x-p.rig.x,eye.z-p.rig.z)
    : Math.hypot(eye.x-x,eye.z-z);
}

export function routeFan(p,x,z,yaw,dt,frame,traffic) {
  const rig = p.rig;
  if (p.last !== frame-1) {
    p.detour = rig.ragdolling = false;
    p.rise = 0;
    rig.reset(x,z,yaw,ground,p);
  }
  p.last = frame;
  if (moveSupporter(p,x,z,yaw,dt,ground,traffic?.playerBody,traffic?.walkerHit)) return true;
  if (p.spot) return false; // resume a conversation or a throw
  rig.update(dt,x,z,yaw,ground);
  return true;
}

export function createGameDays(scene, seats, traffic) {
  const root = new THREE.Group(), anchor = new THREE.Object3D();
  root.name = 'MichiganHomeGames';
  scene.add(root);
  const sites = new Map(), at = {};
  const stands = new Map();
  let clock = 0, version = -1, matches = [], crowd;

  // Reserve seats just like other pedestrians. Relinquish only our own
  // seats, in particular when the calendar changes during a visit.
  function refresh() {
    version = LIFE.version;
    matches = gameCrowds(LIFE);
    for (const spots of sites.values()) {
      for (const p of spots.fans) if (p.seat.taken === p) p.seat.taken = null;
    }
    for (const match of matches) {
      const { game, filled } = match, venue = game.venue;
      const gate = ENTRANCES[venue];
      if (!sites.has(venue)) {
        const seed = Object.keys(ENTRANCES).indexOf(venue)*10000+1000;
        const spots = approach(gate,seed,small);
        spots.fans = [];
        if (game.sport === 'baseball' || game.sport === 'softball') {
          for (const seat of seats.within(...gate.center,57,[])) {
            if (seat.kind !== 'bleacher') continue;
            const id = seed+5000+spots.fans.length;
            spots.fans.push({ id, seat, phase:mixSeed(id+531), spot:{pose:'sit',h:.46} });
          }
        }
        sites.set(venue,spots);
      }
      match.site = sites.get(venue);
      for (const p of match.site.fans) {
        if (!p.seat.taken && mixSeed(p.id+396) < filled*(small ? .27 : .58)) p.seat.taken = p;
      }
    }
  }

  function draw(p, x,z,yaw, observer) {
    const distance = fanDistance(p,frame,observer,x,z);
    if (distance > (small ? 51 : 93)) return;
    const rig = p.rig || (p.rig = supporter(p.id));
    if (p.seat || !routeFan(p,x,z,yaw,step,frame,traffic)) {
      anchor.position.set(x,p.seat ? p.seat.y-.46 : grade(x,z),z);
      anchor.rotation.set(0,yaw,0);
      rig.perch(anchor,poseOf(p,clock));
      rig.showSmile(.54);
    }
    crowd.add(rig,distance);
  }

  let step, frame = 0;
  function update(dt, camera) {
    if (version !== LIFE.version) refresh();
    root.visible = false;
    frame++;
    for (const bowl of stands.values()) bowl.mesh.visible = false;
    if (!matches.length) {
      for (const bowl of stands.values()) bowl.clear();
      return;
    }
    const observer = camera.position;
    clock += dt;
    step = dt;
    let outdoors = false;
    for (const { game, site, outside, filled, leaving } of matches) {
      const { center:[cx,cz], radius } = ENTRANCES[game.venue];
      const distance = Math.hypot(cx-observer.x,cz-observer.z);
      const stadium = game.to === 'stadium';
      const reach = stadium ? (small ? 320 : 520) : (game.to === 'crisler' || game.to === 'yost') ? 123 : 0;
      let bowl = stands.get(game.to);
      if (filled > 0 && distance < reach) {
        if (!bowl) {
          bowl = stadium ? fillBowl(small) : fillArena(game.to === 'yost',small);
          stands.set(game.to,bowl);
          root.add(bowl.mesh);
        }
        bowl.mesh.visible = root.visible = true;
        bowl.mesh.count = Math.round(bowl.mesh.instanceMatrix.count*filled);
      }
      if (distance > radius + (small ? 55 : 98) || observer.y-grade(cx,cz) > 65) continue;
      if (!outdoors) {
        if (!crowd) {
          crowd = new PersonCrowd(small ? 156 : 386,{weather:LIFE,farDistance:24,castShadow:TIER.shadows && 'silhouette',contacts:true});
          root.add(...crowd.meshes);
        }
        crowd.begin();
        outdoors = root.visible = true;
      }
      if (bowl?.mesh.visible) {
        bowl.visit(camera,draw);
        bowl.lastVisit = frame;
      }
      for (const p of site.fans) if (p.seat.taken === p) {
        const {x,z,yaw} = p.seat;
        draw(p,x,z,yaw,observer);
      }
      for (const p of site.clusters) if (p.present < outside) {
        draw(p,p.x,p.z,p.yaw+.18*Math.sin(clock*.67+p.phase*14),observer);
      }
      for (const lane of site.lanes) for (const p of lane.people) {
        if (p.present >= outside) continue;
        // Only reverse a route on entry. Avoid flipping a visible crowd
        // across the plaza when the live clock ticks past full time.
        if (p.last !== frame-1) p.leaving = leaving;
        followLane(lane,p.phase,clock,p.leaving,at);
        draw(p,at.x,at.z,at.yaw,observer);
      }
    }
    for (const bowl of stands.values()) if (bowl.lastVisit !== frame) bowl.clear();
    if (outdoors) crowd.end();
    else if (crowd) for (const mesh of crowd.meshes) mesh.visible = false;
  }
  return { update,
    get contacts() { return root.visible && crowd?.meshes.some(m=>m.visible) ? crowd.contacts : null; },
    get matches() { return matches; } };
}
