# Opening a campus building

Start with a route a visitor would remember. At Ross you can cross the
Davidson Winter Garden from Tappan, turn left at the horses and come out by
Kresge. The staircase gives a second view over the hall. Classrooms, offices
and other wings are scenery.

## Survey the outside

Find the footprint records in the city map. Use the 2016 Washtenaw USGS 3DEP
cache and the example in [study-campus-roofs.py](study-campus-roofs.py) to
sample individual wings. Coordinates are in game metres east and south.
Use a flat patch of sidewalk by the door as the ground reference. Check
the spread of heights for trees, equipment and changes since the flight.

The Ross samples gave heights of 11.1 m for the north wing, 15.2 m over
the Winter Garden, 30.5 m on the east tower, 28.1 m on the south wing and
10.8 m along Hill. Only the measurements go into [ross-site.js](../../Web/js/ross-site.js).
Grade the entrances while leaving the lower courtyard below street level.

## Build the walk

Use the [Ross visitor map, level 1](https://michiganross.umich.edu/sites/default/files/media/documents/2025/02/22_ross_walking_tour-web.pdf#page=4)
for connections and the [U-M virtual tour](https://tour.umich.edu/text-based/locations/ross-school-of-business/)
and [architect's photos](https://www.kpf.com/project/ross-school-of-business) for
materials and sightlines. The geometry, signs, furniture and lighting are drawn
in game. The plan, furnishings and hours are simplified for play.

- Replace every city footprint that crosses the hall. Share the floor, walls
  and door cuts between the renderer, weather cover, controllers and camera.
- Register one walk-in with two leaves per double door. Give both the same
  opening and silence the second leaf. Keep fixed geometry in a culled mesh.
- Use the same seats for students and visitors. Give the room a study hall
  position for indoor voices, and keep the route open when the students leave.
- Run `node Assets/Tools/check-ross.mjs` and repeat with `phone` and `slow`.
  In-game, use Teleport → Central Campus → Ross School of Business. Try both doors
  in each direction, climb the stairs and walk back down with a dog.

## Hatcher and Shapiro

Enter Hatcher from the Diag. Go up the central stairs and turn back on
either side for the [Reference Reading Room](https://www.lib.umich.edu/visit-and-study/study-spaces/quiet-study-spaces/hatcher-reference-reading-room).
Going straight leads past the map display. At the windows turn left for
the glass bridge. Take both flights down into Shapiro. The doors on your
left lead outside. Both ends are in Teleport under Central Campus.

The U-M Library plans connect [Hatcher North 2](https://www.lib.umich.edu/visit-and-study/floor-plans/hatcher-library-north-floors/floor-2/)
to [Hatcher South 2](https://www.lib.umich.edu/visit-and-study/floor-plans/hatcher-library-south-floors/floor-2/)
and [Shapiro 3](https://www.lib.umich.edu/visit-and-study/floor-plans/shapiro-library-floors/floor-3/).
We kept those connections and simplified the stacks, gallery and route down
to [Shapiro 1](https://www.lib.umich.edu/visit-and-study/floor-plans/shapiro-library-floors/floor-1/).
The Clark display is our own print of the game's OpenStreetMap streets.

The bridge is the fourth footprint, spanning x 883–902 at z 417. Keep
its floor at 48.3 m in game coordinates and the ground around 40 m.
The 2016 lidar puts the top of the stacks at about 44 m above the walk
and the ridge above North about 25 m above the Diag plaza. Test using
`node Assets/Tools/check-libraries.mjs` for the route, plus `phone` and
`slow` as arguments for the other quality settings. Check the avatar
as well as the camera. A long stride sampled against the ground below
a flight can pull a character through an otherwise solid tread.

## Angell Hall

Use the [Bentley history](https://bentley.umich.edu/discover/bentley-materials/campus-tour/building-index/angell-hall/)
and [U-M classical architecture guide](https://sites.lsa.umich.edu/greekcampus/centralcampus/angell-hall/)
for the eight fluted columns, entablature, inscription and lobby. The
[student observatory](https://lsa.umich.edu/astro/facilities/telescopes/angell-hall.html)
has a main dome and smaller telescopes on the roof. Lidar puts the
State Street walk at 267.8 m, the upper deck at 291.8 m and the crown
near 298 m. The game replaces the three western masses and leaves
Mason, Haven and the intervening auditoriums in the survey.

The elevator links the lobby and the fifth floor. You can visit any
time. On dated open house evenings a group gathers around the two
instruments. The dates in [angell-site.js](../../Web/js/angell-site.js)
come from U-M's [fall 2026](https://events.umich.edu/event/149609)
through [December](https://maizepages.umich.edu/event/12528485) and
[winter 2027](https://events.umich.edu/event/155516) through
[April](https://events.umich.edu/event/155521) listings. Local time
is shared by the event calendar, visitors, sky and Burton clock.

Use F to ride or to look through the telescope. Drag or use the
arrow keys to pan, tap the name to center, use Space or the right
stick button to cycle, and F, Escape or the close button to leave.
The sky is live, so local clouds can drift across a target. The
instrument always has a terrestrial sightline to the south dial of
Burton Tower. Check both `check-angell.mjs` and `check-binoculars.mjs`
after changes to the landings, event times or optics.

## Michigan Union

The [Union floor plans](https://uunions.umich.edu/union/) and the
[University Unions walking tour](https://uunions.umich.edu/michigan-union-walking-tour/)
show how the two entrances relate. From the Kennedy marker, take
the State Street steps through the old arch. Continue west to the
Block M in the parquet, then turn north and take the stairs down to
Regents Plaza. The [architects' courtyard photos](https://www.hartmancox.com/michigan-union)
show the slender steel forks under the glass. The game combines
the study areas and leaves out the retail level and upper floors.

The old masonry still owns the survey replacement, including the
wing that continues south. Its lower storey now splits at the two
entrances. `union-site.js` defines the playable route and roof opening
in that same coordinate system. `check-union.mjs` includes both the
outer shell and the furnishing pass. Check both directions through
the two pairs of doors, the steps at an offset and the chairs at
noon and at night after changes to either model.

## Law Quad and the William W. Cook Legal Research Building

Walk south from South University through the Lawyers Club arch
and cross the lawn to the two doors on either side of the pylon.
The [Law School floor plans](https://michigan.law.umich.edu/resource-center/law-school-maps)
put the long reading room on the entry level, with a central aisle
between two rows of desks. The [campus tour](https://tour.umich.edu/text-based/locations/law-quad/)
and [architectural history](https://michigan.law.umich.edu/about-michigan-law/michigan-law-architecture)
inform the stonework, pendants and vault. The [window seals](https://repository.law.umich.edu/seals/)
inspired the colored panes. The small shields in the game are original
illustrations. The reading room is open at all hours in the game.

Survey 22677 includes the passage through the north range. Keep the
arch clear right through the rear wall. Survey 22696 covers the library.
The neighboring footprint 22706 overlapped the underground addition.
Retain its ground surface without a second building over it. Check
both sides of the gateway, both entry stairs and doors, the aisle,
the seats and the night light from the lawn with `check-law.mjs`
and an in-game walk.

## Museum of Natural History

Follow the [pumas](https://umma.umich.edu/objects/pumas-aps1940-1-1/) into
the East Atrium, head up the two flights to the bridge, or stay on
the ground floor and walk through Darwin's Café to the West Atrium.
The [museum map](https://lsa.umich.edu/ummnh/visitors/visitor-info/museum-map.html)
and the campus tours of the [Biological Sciences Building](https://tour.umich.edu/text-based/locations/biological-sciences-building/)
and the [museum](https://tour.umich.edu/text-based/locations/museum-of-natural-history/)
guide the three entrances, terracotta fins, planetarium and galleries.
The labs and planetarium are exterior landmarks only.

The [mastodons and tracks](https://lsa.umich.edu/ummnh/visitors/exhibits/on-the-trail-of-mastodons.html),
[prehistoric whales](https://lsa.umich.edu/ummnh/visitors/exhibits/prehistoric-whales.html)
and [Quetzalcoatlus](https://lsa.umich.edu/ummnh/visitors/exhibits/quetzalcoatlus.html)
are hand-built interpretations at game scale. Check the silhouette from
the doorway, then go up and look back at the whales from the railing.

Surveys 22851 and 22854 share a shell. Keep the passage under the bridge
clear when changing the stairs. Run `check-museum.mjs` for the doors,
walks in both directions, balcony, seats, people and detail budget.
The museum stays open all night in the game. Visitors arrive during the day.

## Hill Auditorium

Enter from North University, follow the centre aisle to the steps at
either end of the stage or turn at the front doors for the mezzanine
stairs. The return flights lead to the balcony. Use the U-M drawings
of the [hall](https://smtd.umich.edu/wp-content/uploads/2022/06/HillAuditorium.18x24.pdf)
and [lobbies](https://smtd.umich.edu/wp-content/uploads/2022/06/HillLobbies.pdf),
the [UMS seating plan](https://ums.org/wp-content/uploads/2016/01/ums-hill-auditorium-seatmap.pdf)
and the [restoration photos](https://albertkahn.com/portfolio/hill-auditorium-university-of-michigan)
for the arc of the balconies, gilded ribs, organ case and light canopy.
The game keeps fewer rows to leave room to move between the seats.

Keep the two full-height stairwells ahead of the lobby in the room
list. They overlap in plan and the camera uses the first match at the
player's feet. Check the approach to both upper landings in both directions.

The entrance plaza gives the game time to build the hall over several
frames and compile its materials while the doors are closed. A saved
game inside goes straight to the furnished room. Run `node Assets/Tools/check-hill.mjs`
for the doors, routes, camera, seating and build lifecycle. Turn back
halfway across the plaza and return to check a cancelled visit in game.

## University of Michigan Museum of Art

Start with the [UMMA visitor guide](https://umma.umich.edu/wp-content/uploads/2024/01/UMMA-Gallery-Map-and-Visitor-Guide.pdf).
On the plan, State Street is along the bottom. The stone portico is south of the new wing.
Compare the city footprint (22472) and the roof heights over the glass stair, the atrium
and the skylight. The game keeps both wings open even during the [Alumni Memorial Hall closure](https://umma.umich.edu/wp-content/uploads/2026/04/AMH-Closure-gallery-map-260126-1-1.pdf).
The two main levels in [umma-site.js](../../Web/js/umma-site.js) absorb the mezzanine.
Walk in from State Street, turn left to the café or right up four steps to the apse.
The two longer staircases make a continuous loop. Check the edge of each landing from below
and from above. The last tread can already be under the balcony at chest height.

The exhibition is a selection for the game. The [image credits](../../Web/assets/umma/sources.json)
link to the physical works and the public domain reproductions. The gallery includes a small
history of Ann Arbor, with the [1907 Rummell campus print](https://apps.lib.umich.edu/online-exhibits/exhibits/show/creating-a-campus/item/7901?exhibit=214&page=2744&return=3024)
and a [postcard of Alumni Memorial Hall](https://commons.wikimedia.org/wiki/File:Alumni_Memorial_Hall,_U_of_M_(NBY_5858).jpg).
The two draped figures are interpretations of [Flora](https://umma.umich.edu/objects/flora-1931-17/)
and [Nydia](https://umma.umich.edu/objects/nydia-the-blind-flower-girl-of-pompeii-1862-1/).
The Korean case has original profiles and patterns based on the shapes and materials of
the [maebyeong](https://umma.umich.edu/objects/maebyeong-wine-storage-jar-with-design-cranes-butterflies-stylized-clouds-1972-2-80/),
[dragon jar](https://umma.umich.edu/objects/jar-with-abstract-dragon-design-1961-2-88/) and
[peony bottle](https://umma.umich.edu/objects/blue-and-white-vase-with-large-floral-designs-1962-1-93/).
The three enlarged models share their proportions and decoration with the rotating close-ups.

Edit the hangs in `umma-art.js` and check the visitors in `umma-visitors.js` whenever a painting
moves. Rebuild the two wall sheets and `umma-sheet.js` with `node Assets/Tools/pack-umma.mjs`
after changing the source WebPs. It needs cwebp and dwebp. On approach the game requests
one sheet. Opening a print adds just that work's full image. The room drops its geometry
when you leave. Run `node Assets/Tools/check-umma.mjs` and repeat with `phone`, `light`
and `slow` to exercise entries, stairs, sightlines, moving visitors, both café pickups,
camera clearance and returning during a pending compile.

## Burton Memorial Tower

Use the [music school's tour](https://smtd.umich.edu/facilities/burton-memorial-tower/charles-baird-carillon/)
for the elevator to 8, the 39 steps, the bell chamber and the instrument.
The [renovation proposal](https://umaec.umich.edu/Regents/byMonth/2000/Feb00/burton.pdf)
describes the east entrance. Check the setbacks against survey block 22441 and the
2016 elevations. [TowerBells](https://www.towerbells.org/data/MIANNAU1.HTM)
gives the compass of the manual and the missing semitone. The room layout, bell
positions and the proportions of the playing cabin are interpretations for the game.

The street, stairs and roof all use the datum in `burton-site.js`. The upper flight
opens into the deck beneath the bells. Keep its room ahead of the deck in the room
list so the camera can cross the opening. The back of the Hill stage house is only
a few centimetres from the tower at the southwest corner. Recheck both rooms when
moving that wall. The clock and bell frame stay visible from campus between visits.
Approaching the tower swaps in one detailed mesh. The keyboard moves just the
struck batons, with a separate touch target projected from each resting position.

Run `node Assets/Tools/check-burton.mjs` on all four tiers. Also walk up and down
in dog mode. Check the view on the turn, the railing at the last step and the
handler's feet. At the keyboard, change octaves, mute the city, play a key and
exit. Walking, F and the camera should resume without a stuck key. Check the south
dial through the Angell telescope and return to the lobby through the other door.

## Rackham

The [graduate school's building guide](https://rackham.umich.edu/downloads/rackham-building.pdf)
shows the stepped roof, bronze doors, painted lobby beams, paired staircases,
study hall and auditorium. Compare the silhouettes over Washington to the
local 3DEP survey. The [seating chart](https://smtd.umich.edu/wp-content/uploads/2022/06/RA-seatchart.pdf)
sets the number of seats in each of the eight sections. The stage steps,
upper landing, aisle clearances and study tables are laid out for walking,
including with a dog. Offices and other upper floors stay closed in the game.

Use the forecourt as the arrival for the whole survey footprint. The main floor
of the auditorium falls towards the stage, and the entrance sits well above the
path. Keep through traffic in front of the steps. The lobby, both stairs and the
hall share one atlas. Only the hall dims when the slide projector runs. It uses
the same measurements as the champion tree stamps. The drawings and the show
itself were made for the game.

Run `node Assets/Tools/check-rackham.mjs` with full, light, slow and phone.
Walk through the middle doors, start the slides under the projector and sit at
both ends of the front row. Check that the columns leave the whole slide
visible in chase view and that standing restores the walking lens. Climb the
short stairs to the lectern to stop the show. Check the windows upstairs,
then leave and return. The empty hall should have its lights on again.

## Michigan League

The [first floor plan](https://lsa.umich.edu/content/dam/germanic-assets/german-images/League%20Map%20Annotated.pdf)
and [event map](https://lsa.umich.edu/content/dam/germanic-assets/german-day-2026/German%20Day_2026%20Activity%20Map-MichiganLeague.pdf)
put the information desk near the Mall entrance and the theatre at the Washington end of
the corridor. Use the [building photographs](https://conferences.umich.edu/buildings/michigan-league/),
[ballroom](https://conferences.umich.edu/weddings/venues/ballroom/) and
[garden](https://conferences.umich.edu/weddings/venues/courtyard-garden/) as visual references.
The game simplifies the stairs, furniture, paths and room sizes. The theatre lobby is open.
The auditorium, offices and hotel rooms stay closed. The menu, hours, patterns in the tiles
and glass, and paintings of the campus are made for the game.

In `league-site.js`, x starts on the west facade and increases towards Fletcher, z runs
south and floor heights are relative to the west entry. Adjust the seats, planes and wall
openings there so the camera and the physical barriers follow. Compare the door clearance
to the approaches from Washington, North University, the garden and Ingalls Mall.
Keep the garden arch clear as well as the benches and diagonal on the outside.
The inside loads as you approach, with one mesh for both floors, and a second draw
for the flames when it's cold. The coffee bar turns with the room. Its serving line is
also used for the reach to the machine and the stop at the counter.

Run `node Assets/Tools/check-league.mjs` with full, light, slow and phone. Check both
ends of the counter, coffee in hand, and the view over the garden. Follow a guest
from the desk to the hearth and another from the landing to the ballroom. Check the light
and sound of the fire on a cold day, a warm day and after hours. The serving routine
and guest paths share code with other buildings. Run `check-argus-coffee.mjs` and
`check-umma.mjs` before merging changes to them.
