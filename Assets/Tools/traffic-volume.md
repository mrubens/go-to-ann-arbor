# Traffic on Ann Arbor streets

Michigan Department of Transportation, [Traffic Volumes 2025](https://www.arcgis.com/home/item.html?id=36cc271128884e28b8f2e361dc1322e8), layer 0, field `Aadt`. The [traffic monitoring program](https://www.michigan.gov/mdot/programs/planning/asset-mgt/traffic-monitoring-program) estimates annual average daily traffic. The game uses that estimate to give busier streets a greater share of its drivers. The in-game clock and device budget still determine fleet size. The traffic you see is simulated, including queues, turns, and day-to-day variation.

To refresh the snapshot, save the [statewide WGS84 GeoJSON](https://hub.arcgis.com/api/v3/datasets/36cc271128884e28b8f2e361dc1322e8_0/downloads/data?format=geojson&spatialRefId=4326&where=1%3D1) outside the repo. The December 26, 2026 download was about 228 MB. From the repo root run

```sh
node Assets/Tools/build-traffic-volume.mjs /tmp/TrafficVolumes2025.geojson > /tmp/traffic-volume.js &&
  cp /tmp/traffic-volume.js Web/js/traffic-volume.js
node Assets/Tools/check-traffic-volume.mjs
```

The builder samples game links every six metres or less. It looks for a line running in the same direction or the reverse, within 32% of the road width plus three metres, capped at twelve metres. A link needs at least 65% coverage. A length-weighted median keeps a few metres near a junction from setting an entire block's volume. The match can still be ambiguous on parallel or divided streets. Counts aren't added across the two directions.

Each link takes one hexadecimal digit. Bands 1–b start at 1, 500, 1,200, 2,300, 4,000, 6,000, 9,000, 13,500, 18,000, 24,000 and 30,000 vehicles a day. This snapshot matched 4,554 of 7,010 links. Zero leaves a link at its road-class weight. Freeways, ramps, short connectors and service drives keep their existing rules. Rebuild the snapshot if the road graph changes. An incompatible graph ignores the data.
