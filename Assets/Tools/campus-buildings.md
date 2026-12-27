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
