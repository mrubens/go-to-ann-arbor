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
- Run `node Assets/Tools/check-ross.mjs` and repeat with `phone` and `xbox`.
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
`xbox` as arguments for the other quality settings. Check the avatar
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
