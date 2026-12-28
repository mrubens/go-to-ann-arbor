import { LANDMARKS, TELEPORT_LOCATIONS } from './city-config.js';
import { ART_PLACES, MURALS } from './art-places.js';

// Walks use their own fixed lists, separate from the map's growing index.
// The spot to see a building can be across the street from the entrance.
// Give credit for both, without using the much wider HUD label radius.
function walk(id,name,sites,guide) {
  return { id,name,many:id==='paths'?'trailheads':'stops',guide,entries:sites.map(
    ([key,label,icon,hint,door])=>{
      const landmark=LANDMARKS.find(l=>l.id===key);
      const {x,z}=TELEPORT_LOCATIONS[key] || landmark;
      return {id:id+'.'+key, name:landmark.name, label, icon, hint, x,z,
        radius:id==='paths'?12:17, near:door?{x:door[0],z:door[1]}:null};
    })
  };
}

const downtown=walk('town','Around town',[
  ['library','Downtown AADL','pages','Find the downtown library entrance on South Fifth by William.',[201,164]],
  ['nickels','Nickels Arcade','arcade','Start on State just south of North University. Look down a glass-roofed passage.',[569,140]],
  ['graffiti','Graffiti Alley','spray','Step into a narrow splash of color off East Liberty near Maynard.',[487,3]],
  ['kerrytown','Kerrytown','awning','Leave the market sheds behind. Find the brick halls by Fifth and Kingsley.',[189,-561]],
  ['amtrak','Amtrak','train','Head down to Depot Street. Look for the glass front on the river side.',[429,-889]],
  ['gandy','Gandy Dancer','depot','Follow the rails east along Depot to a restaurant in an old stone station.',[541,-834]]
],'Walk, trot or pedal to the entrance or its street view.');

const campus=walk('campus','Central Campus',[
  ['union','Michigan Union','union','From the corner of State and South University look west for a brick tower.',[603,494]],
  ['umma','UMMA','gallery','Step inside the glass wing and look for campus in 1855.',[668,445]],
  ['diag','The Diag','diag','Follow the brick paths to the place where they meet in front of Hatcher.',[844,305]],
  ['hill','Hill Auditorium','columns','Walk through the five arches on North University and look for the organ pipes.',[769,56]],
  ['burton','Burton Tower','clock','Find the big clock above the square between Hill and the League.',[813,22]],
  ['rackham','Rackham','rackham','Climb the broad steps across Washington. Look up over the stage.',[835,-99]]
],'Approach on foot, paws or a bike. The view from across the street counts.');

const trails=walk('paths','Trailheads',[
  ['arb','The Arb','trail','Look for the southern entrance to the Arb off Geddes.'],
  ['birdhills','Bird Hills','woods','Follow Newport toward M-14. Step onto the path into the hills.'],
  ['barton','Barton','reeds','Search the paths through Barton Nature Area by the pond.'],
  ['olson','Olson','trail','Leave Dhu Varren Road for the trails on the north edge of town.'],
  ['eberwhite','Eberwhite','oak','Try the path into the woods off West Liberty near Siller.'],
  ['pioneerwoods','Pioneer Woods','woods','Follow Seventh south of Stadium. The school has woods of its own.']
],'Explore around the trailhead on foot, paws or a bike.');

const artGuide='Get close to the piece on foot, paws or a bike.';
const paintings=[
  ['authors','Bookstore','pages','Look up on Liberty just before State. There’s an audience of readers.'],
  ['wings','Michigan Wings','wing','On William near Thompson, find the place to pose between two wings.'],
  ['pretzels','Pretzel Bell','brush','Follow Liberty toward Fourth. Watch for a painted pretzel.'],
  ['notes','Literati','pages','Look for a wall of notes on Fourth near Washington.'],
  ['challenge','Challenge','roller','Go north on Fourth to Huron and read the invitation on the wall.'],
  ['labyrinth','Labyrinth','spiral','At Ann and Ashley, try tracing the painted maze with your eyes.'],
  ['sailboat','Sailboat','sail','Search Ashley north of Washington for a boat far from the river.'],
  ['water','Water','wave','Walk west on Washington from Main. Look for a tribute to water.'],
  ['flowers','Drifts','flower','Near Washington and Ashley, look for blooms as tall as a wall.'],
  ['hands','Hands & pixels','brush','A pair of painted walls meet at First and Washington.'],
  ['bullseye','Dance','spiral','Follow First toward Liberty. Look for the painted target.'],
  ['shapes','Art Center','roller','Look along Liberty by Ashley for an art center with color on the outside.']
];
const murals={
  id:'murals', name:'Painted walls', many:'murals', guide:artGuide,
  source:'Ann Arbor Art Center · AADL mural guide',
  entries:paintings.map(([key,label,icon,hint])=>{
    const m=MURALS.find(m=>m.paint===key);
    const {x,z}=ART_PLACES.find(p=>p.art==='mural' && p.short===m.short);
    return {id:'mural.'+key,name:m.name, label, icon, x,z, radius:8, hint,fact:m.artist};
  })
};

const pieces=[
  ['orion','Orion','beam','By the art museum on State, find a tripod of red-orange steel.'],
  ['daedalus','Daedalus','planes','Look for folded steel along South University near the museum.'],
  ['books','Bronze Books','stack','Find a stack of books along South University near Tappan.'],
  ['knowledge','Book of Knowledge','pages','Look for a book left open near Division and Packard.'],
  ['fountain','Milles Fountain','fountain','Behind Hill Auditorium, look for Triton with his horn.'],
  ['nymph','Sea Nymph','wave','Look along the League garden wall for a rider on a dolphin.'],
  ['unicorn','Rampant Unicorn','comet','Search the League garden for a creature with a single horn.'],
  ['wisdom','Flame of Wisdom','flame','Walk up toward Ann and Glen and look for a bronze flame.'],
  ['pumas','Pumas','paw','Two bronze cats guard a gate near Washtenaw and Geddes.'],
  ['minus','g Minus Two','orbit','Walk around the physics buildings to find a calculation in steel.'],
  ['positronium','Positronium','orbit','In the physics courtyard, find two particles on crossed rings.'],
  ['diagram',"Veltman's Diagram",'orbit','Follow the metal lines in the physics courtyard. One doubles back in a loop.'],
  ['lorch','Lorch Column','columns','Near Bonisteel and Murfin, find a marble column standing on its own.'],
  ['swirl','Aycock Swirl','spiral','On North Campus, look for ribbons of white metal north of Bonisteel.'],
  ['cubes','Three Cubes','cubes','Search near Hayward for three boxes balanced at odd angles.'],
  ['field','Wave Field','wave','Look for waves made of grass between Hayward and Beal.'],
  ['begob','Begob','beam','Look for bright cylinders of steel west of Beal Avenue.'],
  ['index','Indexer II','planes','Near Bonisteel and Beal, find the tubes held apart by cables.'],
  ['donut','Tilted Donut','orbit','North of Fuller near Beal, look for a metal ring tipped on its side.'],
  ['rock','The Rock','brush','Find a boulder buried under layers of paint at Hill and Washtenaw.']
];
const sculpture={
  id:'bronze',name:'Outdoor art',many:'sculptures',guide:artGuide,
  entries:pieces.map(([key,label,icon,hint])=>{
    const p=ART_PLACES.find(p=>p.art==='sculpture' && p.short===label);
    const [name,artist]=p.name.split(' (');
    const radius=icon==='orbit'?4.5:key==='pumas'||key==='field'?12:7;
    return {id:'art.'+key,name,label,icon,hint,x:p.x,z:p.z,radius,fact:artist?.replace(/\)$/,'')};
  })
};
export const townPages=[downtown,campus,trails,murals,sculpture];
