import { paintedTrail, b2bNearest, B2B_TREAD } from './b2b-route.js';
import { cascadeProgress, CASCADE_LENGTH, CASCADE_START, CASCADE_DROPS } from './cascades.js';
import { courses } from './disc-golf-courses.js';
import { validDiscRound } from './disc-golf.js';
import { SPECIES, SPOTS } from './fishing-data.js';
import { travelMode } from './passport-book.js';

const west = paintedTrail(0), east = paintedTrail(1);
const start = courses[0].holes[0].tees[0];

export function makeFirsts(spots) {
  const fish = spots.find(s=>s.name.includes('Gallup')) || spots[0];
  return {
    id:'firsts', name:'Ann Arbor firsts', many:'firsts', guide:'Finish the activity once, in any order.',
    entries:[
      {id:'first.spin', name:'Round and round', label:'Round & round', icon:'roundabout',
        x:-699.45,z:1287.96, place:'Allmendinger playground',
        hint:'Walk or run along the edge of the little merry-go-round. Get the deck spinning under your feet or paws.'},
      {id:'first.fetch', name:'Special delivery', label:'Delivery', icon:'fetch',
        hint:'Play fetch as the dog or the thrower. Bring the ball or disc all the way back to the thrower’s hand.'},
      {id:'first.disc', name:'Chains', icon:'basket',x:start[0],z:start[1],place:'Bandemer · Hole 1',
        hint:'Sink a disc on a scored hole at Bandemer or Mary Beth Doyle. The practice basket is a warm-up.'},
      {id:'first.fish', name:'Catch and release', label:'First fish', icon:'catch',
        x:fish?.x,z:fish?.z,place:fish?.name,
        hint:'Land a fish at any fishing spot on the Huron. You’ll get a good look before it goes back.'},
      {id:'first.paint', name:'Painted trail', label:'Painted trail', icon:'bike',
        x:west.x,z:west.z,place:'Gallup · Rotary trail',
        hint:'Cycle the whole painted stretch of the B2B by Gallup’s Rotary lot. Either direction counts.'},
      {id:'first.drops', name:'Nine drops', icon:'drops',x:CASCADE_START.x,z:CASCADE_START.z,place:'Argo Cascades',
        hint:'Put in above the first drop of the Argo Cascades. Paddle all nine in order and follow the channel to the river.'}
    ]
  };
}

// Use the same names and fields the games actually write. A timestamp on
// a personal best is not necessarily the date of the first catch.
export function savedCatches(best) {
  if (!best || typeof best!=='object') return [];
  return Object.keys(SPECIES).filter(id=>{
    const f = best[id];
    return Number.isInteger(f?.g) && f.g>0 && Number.isFinite(f.in) && f.in>0 &&
      Number.isFinite(f.when) && f.when>0 && SPOTS.some(s=>s.name===f.at);
  }).sort((a,b)=>best[a].when-best[b].when);
}

export function importFirsts(book, page, load) {
  book.importOnce(page,()=>{
    if (savedCatches(load('fishingBest')).length) book.stamp('first.fish',null,'',true);
    const scored = courses.some(course=>{
      const best = load(course.record);
      return course.tees.some(tee=>Number.isInteger(best?.[tee.name]) && best[tee.name]>=course.holes.length);
    });
    const round = load('discGolfRound');
    if (scored || (validDiscRound(round) && round.card.length)) book.stamp('first.disc',null,'',true);
  });
}

export class Outings {
  constructor(book,parks) {
    this.book = book;
    this.parks = parks;
    this.reset();
  }
  reset() {
    this.turn = this.rest = this.nextDrop = this.direction = 0;
    this.riverS = this.lastX = this.lastZ = null;
    this.middle = false;
  }
  // Earn an activity first. A visit on the same frame shares its receipt.
  finish(id,mode,p,fact) {
    this.book.stamp('first.'+id,mode,fact);
    this.parks.activity(p.x,p.z,mode);
  }
  update(dt,cm,spin) {
    const p = cm.getActiveEntity(), pos = p.position, mode = travelMode(cm);
    if (this.lastX!=null && (Math.hypot(pos.x-this.lastX,pos.z-this.lastZ)>1+dt*31 ||
        mode!==this.mode || this.boat!==p.boat || dt>.5)) this.reset();
    this.lastX = pos.x; this.lastZ = pos.z;
    this.mode = mode; this.boat = p.boat;
    if ((mode==='person'||mode==='dog') && !p.airborne && !p.jumping && !p.fallen && spin) {
      this.rest = 0;
      this.turn += spin;
      if (Math.abs(this.turn)>=.38) {
        this.finish('spin',mode,pos);
        this.turn = 0;
      }
    } else if ((this.rest+=dt)>.18) this.turn = 0;
    if (mode==='cyclist' && !p.fallen && !p.airborne && !this.book.marks.has('first.paint')) this.ride(pos);
    else this.direction = 0;
    if (mode==='kayak' && p.boat!=='motorboat' && p.boat!=='paddleboat' && !this.book.marks.has('first.drops')) this.paddle(pos);
    else this.riverS = null;
  }

  ride({x,z}) {
    const p = Math.abs(x-west.x)<70 && Math.abs(z-west.z)<41 && b2bNearest(x,z,B2B_TREAD/2+.48,true);
    if (!p || p.way!==west.way) { this.direction = 0; return; }
    // The bike can enter from either end. A cross-street or parallel ride
    // never passes the three tests on the same piece of marked asphalt.
    const t=(p.s-west.s)/(east.s-west.s);
    if (t<-.12 || t>1.12) { this.direction = 0; return; }
    if (this.direction && Math.abs(t-.5)<.14) this.middle = true;
    if (t<.04 || t>.96) {
      const side = t<.04 ? 1 : -1;
      if (this.direction===-side && this.middle) this.finish('paint','cyclist',p,'Gallup Park · Border to Border Trail');
      this.direction = side;
      this.middle = false;
    }
  }

  paddle({x,z}) {
    const previous = this.riverS, s = this.riverS = cascadeProgress(x,z);
    if (s==null || previous==null) { this.nextDrop = 0; return; }
    // A sweep of the boat's travelled interval, not a test for touching
    // a narrow line on a particular frame. Crossing upriver grants nothing.
    if (s<=previous) return;
    const target = CASCADE_DROPS[this.nextDrop]?.s ?? CASCADE_LENGTH;
    if (previous<target && s>=target) {
      if (this.nextDrop===CASCADE_DROPS.length) this.finish('drops','kayak',{x,z},'Argo Cascades');
      else this.nextDrop++;
    }
  }
}
