import { load, save } from '../lamp-game.js';
import { calendarTime, detroitParts, gameMoment, isoDay } from './game-clock.js';
import { LIFE } from './street-life.js';
import { AvatarPassports } from './passport-book.js';
import { parks, ParkVisits } from './passport-parks.js';
import { PassportView } from './passport-view.js';
import { makeFirsts, importFirsts, Outings } from './passport-firsts.js';
import { jumps, PassportJumps } from './passport-jumps.js';
import { makeBoxes, treeTown, FieldVisits } from './passport-walks.js';
import { makeFishGuide, recordFish, importFish } from './passport-fish.js';
import { townPages } from './passport-town.js';
import { PassportSeasons } from './passport-season.js';
import { Delivery } from './passport-gifts.js';
import { birdPage } from './passport-birds.js';
import { InteriorVisits } from './open-doors.js';

export class Passport {
  constructor(cm, map, {scene,dog,discGolf,fishing,streetFurniture,replay,audioSystem,avatars}) {
    this.cm = cm;
    this.discGolf = discGolf;
    this.fishing = fishing;
    this.fetch = dog.fetch;
    const spots = fishing.spotsHere();
    const firsts = makeFirsts(spots), fish = makeFishGuide(spots);
    const walks = [makeBoxes(streetFurniture?.libraries || []),treeTown];
    const seasons = this.seasons = new PassportSeasons();
    const pages=[parks,firsts,jumps,...walks,fish,...townPages,...seasons.pages];
    this.openDoors = map.openDoors;
    pages.push(birdPage, this.openDoors.page);
    this.library = new AvatarPassports(pages,avatars,{
      load, save, today:()=>isoDay(detroitParts(gameMoment()))
    }, book=>{
      importFirsts(book,firsts,load);
      importFish(book,fish,load);
    });
    const book = this.book = this.library.book;
    this.interiors = new InteriorVisits(this.openDoors, book);
    this.parks = new ParkVisits(book);
    this.jumps = new PassportJumps(book,this.parks);
    this.walks = new FieldVisits(book,[...walks,...townPages,...seasons.pages]);
    this.delivery = new Delivery(scene,book,seasons.gifts.entries);
    const outings = this.outings = new Outings(book,this.parks);
    dog.fetch.onReturned = disc=>{
      if (cm.activeMode==='dog' || cm.activeMode==='person')
        outings.finish('fetch',cm.activeMode,cm.getActiveEntity().position,disc?'Flying disc':'Ball');
    };
    discGolf.onHole = (course,hole,strokes)=>{
      const [x,z] = course.holes[hole].pin;
      outings.finish('disc','person',{x,z},course.name+' · Hole '+(hole+1)+' · '+strokes+(strokes===1?' throw':' throws'));
    };
    fishing.onLanded = (sp,inches,spot)=>{
      outings.finish('fish','person',spot,sp.name+' · '+inches+' in · '+spot.name);
      recordFish(book,sp.id,inches,spot.name);
    };
    this.view = new PassportView(book,map,replay,audioSystem);
    this.view.holder(avatars);
  }

  selectAvatar() {
    const changed = this.library.select();
    this.view.holder(this.library.avatars,changed);
    if (!changed) return;
    // Restart visits, walks and jumps on the next update.
    this.player = null;
  }

  update(dt, playing, spin, roost, observing) {
    const cm = this.cm, p = cm.getActiveEntity();
    const date=calendarTime();
    this.seasons.refresh(LIFE,roost);
    if (!playing || p!==this.player || cm.visitSerial!==this.serial || date!==this.date) {
      this.parks.reset();
      this.interiors.reset();
      this.outings.reset();
      this.jumps.reset();
      this.walks.reset();
      spin = 0;
      this.player = p;
      this.date = date;
      this.serial = cm.visitSerial;
    }
    if (playing) {
      this.outings.update(dt,cm,spin);
      this.jumps.update(dt,cm);
      this.walks.update(dt,cm);
      this.parks.update(dt,cm);
      this.interiors.update(dt,cm);
    }
    this.delivery.update(this.seasons.december);
    this.book.flush();
    // Save on the scoring frame. Give the hole result and the catch
    // photo their own moment before showing the little stamped receipt.
    if (this.view.receipt && playing && !observing && this.discGolf.on?.phase!=='score' &&
        this.fishing.on?.phase!=='landed' && this.fishing.on?.phase!=='release') this.view.showReceipt();
  }

  dispose() {
    this.fetch.onReturned = this.discGolf.onHole = this.fishing.onLanded = null;
    this.delivery.dispose();
    this.view.dispose();
    this.book.flush(true);
  }
}
