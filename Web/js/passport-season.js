import { detroitInstant, isoDay } from './game-clock.js';
import { onThisDay, seasonTips } from './ann-arbor-events.js';
import { marketSession, nearMarketShed } from './market-site.js';
import { tailgateGame, tailgateSession, tailgateLayout, attends, invitation } from './tailgate-site.js';
import { sunTimes } from './lighting.js';

// Replay an actual calendar listing. All dates are local, even when
// playing from elsewhere. Ordinary play counts in any qualifying year.
export function replay(day, time) {
  const ms=detroitInstant(day,time);
  const label=new Date(ms).toLocaleString('en-US',{
    timeZone:'America/Detroit',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'
  });
  return {ms,label};
}
const winter='2026-12-12', saturday='2026-06-20', football='2026-09-12';
const sunset=sunTimes(detroitInstant(winter,'12:00')).set;
const marketDate=replay(saturday,onThisDay(saturday).find(e=>e.type==='market').time);
const roostDate=replay(winter,seasonTips(winter,sunset).find(e=>e.type==='birds').time);
const gameDate=replay(football,invitation(tailgateGame(football)).time);
const giftDate=replay(winter,'14:00');

// Public land only. These parcels have kraft paper and a postmark. Other
// holiday decorations, including gifts behind windows, stay where they are.
const parcels=[
  ['west','West Park',-728,-514,'Look out over the audience lawn in front of the West Park bandshell.'],
  ['market','Kerrytown',154,-495.6,'Look along the brick edge of the long market shed in Kerrytown.'],
  ['diag','The Diag',858,298,'Follow the crisscrossing walks toward Hatcher. Check the grass east of the center.'],
  ['hut','Burns Park',1728,1456,'Take the path from Wells to the warming hut and stop just shy of the door.'],
  ['livery','Gallup Park',3983,318,'Search the river side of the Gallup canoe livery.'],
  ['rink','Buhr Park',3068,3546,'Check the east side of the covered rink by the pool at Buhr.']
];
const camps=tailgateLayout().filter(p=>p.lot===0);

export class PassportSeasons {
  constructor(wildlife=true) {
    this.gifts={
      id:'december',name:'December delivery',many:'parcels',
      guide:'In December, walk or trot up to a brown-paper parcel tied with ribbon.',
      entries:parcels.map(([id,label,x,z,hint],i)=>({
        id:'gift.'+id, name:label+' parcel',label,icon:['gift','tag','bow'][i%3],x,z,radius:2.5,hint,replay:giftDate,
        available:(mode,p)=>this.december && (mode==='dog'||mode==='person') &&
          Math.abs(p.y-this.gifts.entries[i].ground)<1.55
      }))
    };
    this.year={
      id:'year',name:'An Ann Arbor year',many:'events',
      guide:'Walk, trot or pedal through while it’s happening.',
      entries:[
        {id:'year.market',name:'Farmers Market',label:'Market day',icon:'produce',
          x:157,z:-500,radius:54,place:'Farmers Market · Kerrytown',replay:marketDate,
          hint:'Stroll under a market shed in Kerrytown on a Saturday morning.',
          available:(_,p)=>this.market && nearMarketShed(p.x,p.z)},
        {id:'year.tailgate',name:'Pioneer tailgate',label:'Game day',icon:'pennant',
          x:-198,z:1818,radius:185,place:'Pioneer tailgates',replay:gameDate,
          hint:'On a football Saturday, walk between the tents across from the Big House before kickoff.',
          available:(_,p)=>this.session && camps.some(c=>attends(c,this.session) &&
            (p.x-c.x)**2+(p.z-c.z)**2 < 16**2)},
        {id:'year.roost',name:wildlife?'Winter crow roost':'Winter sunset',label:wildlife?'Crow roost':'Sunset',
          icon:wildlife?'crow':'sunset',x:846,z:284,radius:54,place:'The Diag',replay:roostDate,
          hint:wildlife?'Look above the Diag on a dry winter evening just before sundown.':
            'Visit the Diag on a dry winter evening just before sundown.',
          available:()=>this.roost}
      ]
    };
    this.pages=[this.gifts,this.year];
  }

  refresh(life, roost) {
    this.roost=roost;
    if (life.version===this.version && this.version!=null) return;
    this.version=life.version;
    this.december=life.month===12;
    this.market=marketSession(life);
    this.session=tailgateSession(life);
    this.year.entries[1].memory=this.session ? tailgateGame(isoDay(life)).title : '';
    this.year.entries[0].memory=this.market ? (this.market.saturday?'Saturday':'Wednesday')+' at the sheds' : '';
  }
}
