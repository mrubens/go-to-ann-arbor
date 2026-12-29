// Lamp's game runtime first: in Lamp's preview it sets the clock and random numbers before anything reads them.
import { game, hot, save, load, random, log, input, onInput, label, glyph, pendingRestore, rumble, BUTTON, STICK, TRIGGER } from '../lamp-game.js';
import { jsonAsset, publishedWeb, readAhead, unzipped } from './city-asset.js';
import { sunShadowPass } from './shadow-cadence.js';
import { firstDraws } from './first-draws.js';
import { preparePhonePrograms } from './phone-programs.js';
import { nextTask } from './next-task.js';
import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, positionView, metalness, roughness, vec2, vec3, smoothstep } from 'three/tsl';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js';
import { createPostProcessing } from './post-processing.js';
import { citySunlight } from './city-sunlight.js';
import { wetStreetReflection } from './wet-reflections.js';
import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js';
import { CarRadio } from './radio.js';
import { instrumentCluster } from './gearbox.js';
import { getLocationLabel, nearestRoads, isTypingInField, blockAt, ROADS, LANDMARKS, TELEPORT_LOCATIONS, setSledHills, footArrivalMode } from './city-config.js';
import { activities, filterTeleport, readDestinations } from './destinations.js';
import { buildKayakLaunches } from './kayak-launches.js';
import { buildLivery } from './gallup-livery.js';
import { buildCityGrid, restoreCityGrid } from './city-grid.js';
import { buildOutskirts, paintTown } from './outskirts.js';
import { buildLandmarks } from './landmarks.js';
import { buildWalkIns, ARGUS_STALLS } from './more-landmarks.js';
import { buildRailways } from './railways.js';
import { setForecourts } from './wheel-support.js';
import { pumpSpots, canopyFootprints, insideCanopy, addForecourts } from './gas-stations.js';
import { buildParkedCars, clearTrafficWrecks } from './parked-cars.js';
import { releaseCurbStalls } from './curb-parking.js';
import { parkPavilions, pavilionRoofs } from './pavilion-sites.js';
import { REAL_BUILDINGS } from './building-geodata.js';
import { buildCityBlocks } from './buildings.js';
import { setDistricts, setNeighborhoods } from './districts.js';
import { doorsNear, setRoofShapes, setBuildingLooks, setLidarRoofs, readLidarRoofs, loadDriveways, setEntrySolids, setDraftedEntries, entryTop, entryStair, entryWheel, onEntryStair, paved, onParkingLot } from './houses.js';
import { buildStreetDetails, nearestDogScent } from './street-details.js';
import { createTrafficSystem, createHighwayTraffic, freewayLanes, VEHICLE_RADIUS } from './traffic.js';
import { loadTheRide } from './theride.js';
import { loadCityClosures } from './city-closures.js';
import { buildRoadPaint } from './road-paint.js';
import { buildTrafficControls } from './traffic-controls.js';
import { buildPedSignals } from './ped-signals.js';
import { buildMidblockBeacons } from './midblock-crossings.js';
import { buildShopSigns } from './shop-signs.js';
import { setShopTypes } from './shop-types.js';
import { createShopInteriors } from './shop-interiors.js';
import { ThirdPersonControllerManager, TRAIN_STEP_DOWN } from './controllers.js';
import { tumbleHooks } from './car-tumble.js';
import { createFlyingTrees, lookAtNight } from './holidays.js';
import { TouchControls } from './touch-controls.js';
import { reportTriangles, showTriangles } from './triangle-report.js';
import { reportMemory, memoryCheckpoint, MEASURE_MEMORY } from './memory-report.js';
import { gpuOnly, releaseUploaded, useRenderer, keepUndrawnArrays } from './gpu-only.js';
import { createVertexPacker } from './vertex-pack.js';
import { multiRange, setMultiRangeRenderer } from './multi-range.js';
import { TIER, MOBILE as mobile, QUALITY_CHOOSABLE, qualityChoice, setQualityChoice, richLights } from './device-tier.js';
import { fillWindow, stageSize, RENDER_SCALE } from './stage.js';
import { GolfPlay } from './golf-play.js';
import { fillMeter, moveNeedle } from './shot-meter.js';
import { DiscGolf } from './disc-golf.js';
import { jumpBike, southBandemer } from './bandemer-site.js';
import { discTeeAt } from './disc-golf-courses.js';
import { FishingPlay } from './fishing-play.js';
import { HookGame } from './hook-game.js';
import { Sledding } from './sledding.js';
import { GamepadControls } from './gamepad-controls.js';
import { CameraSystem, nextFollowCamera } from './cameras.js';
import { createAvatarEditor } from './avatar-editor.js';
import { AvatarProfiles } from './avatar-looks.js';
import { LightingSystem, sunTimes } from './lighting.js';
import { createKnockdowns } from './knockdowns.js';
import { trunkRadius } from './tree-contact.js';
import { createHydrantSpray } from './hydrant-spray.js';
import { createWaterSplash } from './water-splash.js';
import { createSkidEffects } from './skid-effects.js';
import { createWireSparks } from './wire-sparks.js';
import { createWallDebris } from './wall-debris.js';
import { createLooseCargo } from './car-cargo.js';
import { CityMapSystem } from './city-map.js';
import { setupSceneCulling, updateSceneCulling, cullAlso, showShadowStandIns } from './scene-culling.js';
import { installNodeFrameIds } from './node-frame-ids.js';
import { preloadTerrain, loadTerrain, setPools, setOnTerrain, groundHeight, riverbedHeight, waterLevel, submergedDepth, streamGround, finishGroundStartup, updateGroundStreaming, putStreamedGround, streamNear, groundStreamCenter, streamedMaterials, START_REACH } from './terrain.js';
import { loadYardData, allYards, squareYards } from './yards.js';
import { LIFT } from './ground-lifts.js';
import { buildCascades, CASCADE_START } from './cascades.js';
import { buildRiverPeople } from './river-people.js';
import { buildAnimals } from './animals.js';
import { buildBandShell } from './band-shell.js';
import { buildRestrooms } from './restrooms.js';
import { buildDraftedHouses } from './drafted-houses.js';
import { createYardFences } from './yard-fences.js';
import { firstFrameDrawn } from './first-frame.js';
import { buildHelipads } from './helipads.js';
import { speedLimitAt } from './speed-limits.js';
import { townTime, crowdShares, trafficShare } from './town-clock.js';
import { createSeats, picnicPlanks } from './seats.js';
import { CityAudioSystem } from './audio-system.js';
import { TownSounds } from './audio-town.js';
import { createDriverHorn } from './car-horn.js';
import { PaintedRock } from './rock.js';
import { openRockStudio } from './rock-studio.js';
import { fetchWeather, createPrecipitation, FAIR } from './weather.js';
import { calendarTime, setCalendarTime, transitClock, worldNow } from './game-clock.js';
import { calendarWeather } from './calendar-weather.js';
import { Passport } from './passport.js';
import { OpenDoors } from './open-doors.js';
import { artworkFor, createArtViewer } from './art-viewer.js';
import { Binoculars } from './binoculars.js';
import { liftAt } from './burton-site.js';
import { projectorAt } from './rackham-slides.js';
import { createInstruments, keyboardAt } from './instruments.js';
import { angellAction } from './angell-site.js';
import { telescope } from './angell-telescope.js';
import { southDial } from './campus-landmarks.js';
import { fireNear } from './backyard-fires.js';
import { createCalendar, describeCalendar } from './calendar.js';
import { setRoadWeather } from './road-feel.js';
import { createFallingLeaves } from './falling-leaves.js';
import { createOutdoors } from './outdoors.js';
import { fetchRiverFlow } from './river-gauge.js';
import { fetchRiverPfas } from './river-pfas.js';
import { createPlanes } from './planes.js';
import { createAirport, onAirfield, PAVE, GROUND_KINDS } from './airport.js';
import { createScooters } from './scooters.js';
import { buildBikeRacks, loadBikeRacks } from './bike-racks.js';
import { probe, gpuTimer } from './gpu-probe.js';
import { buildPools } from './pools.js';
import { buildOutdoorSeating } from './outdoor-seating.js';
import { LIFE, setStreetLife } from './street-life.js';
import { setSitSpots } from './pedestrian-system.js';
import { PlayerDog } from './player-dog.js';
import { buildDogParks } from './dog-parks.js';
import { buildBallDiamonds } from './ball-diamonds.js';
import { tennisCourts, tennisSurface, CourtBalls } from './tennis-courts.js';
import { ParkGames } from './park-games.js';
import { buildFootballFields } from './football-fields.js';
import { equipmentBox, raisedBars } from './sports-posts.js';
import { buildBleachers } from './bleachers.js';
import { buildRoundabouts } from './roundabouts.js';
import { buildFreewayBarriers } from './freeway-barriers.js';
import { buildBoatDocks } from './boat-docks.js';
import { buildTruckRigs } from './trailers.js';
import { buildSpecialVehicles, liftCar, lowerCar } from './special-vehicles.js';
import { buildSkatePark } from './skate-park.js';
import { buildParkingStructures } from './parking-structures.js';
import { buildMtbTrails } from './mtb-trails.js';
import { buildBikeRoutes } from './bike-routes.js';
import { buildB2BTrail } from './b2b-trail.js';
import { buildBrickStreets } from './brick-streets.js';
import { buildUtilityPoles } from './utility-poles.js';
import { B2B_NAME, onB2B } from './b2b-route.js';
import { dressForSnow, loadSnowCover, groundCover } from './snow-cover.js';
import { buildSnowBanks } from './snow-banks.js';
import { createMoon } from './moon.js';
import { createStars } from './sky-stars.js';
import { cityUniforms, treeWind, waterDisturb, setShopHour } from './tsl-materials.js';
import { previewMonth, refreshSeason } from './seasons.js';
import { buildRoadWork } from './road-work.js';
import { buildPotholes } from './potholes.js';
import { buildSpeedHumps } from './speed-humps.js';
import { litterAt, sharedLeaves } from './trees.js';
import { alleyPaint } from './graffiti-alley.js';
import { buildCurbCarts, cartDay, onRoute, streetBeside } from './curb-carts.js';
import { buildParkingMeters, createCoinSpill } from './parking-meters.js';
import { CHAMPION_TREES } from './champion-trees.js';
import { treeArrival } from './passport-walks.js';
import { VideoRecorder } from './recorder.js';
import { captureFrame, reviewPhoto } from './photos.js';
import { createGroundShade } from './ground-shade.js';
import { createShoeContacts } from './shoe-contact.js';
import { marketAprons, nearMarketShed } from './market-site.js';
import { createLawnBlades, parkDirt, parkPaving } from './lawn-blades.js';
import { createGardens } from './gardens.js';
import { createRootZones } from './root-zones.js';
import { createLaneWear, createMirrorPaint } from './lane-wear.js';
import { yardBounds, inAnyYard } from './lawn-patches.js';
import { createParkSurface } from './audio-surfaces.js';
import { landings } from './transit-shelter.js';
import { createStreetField } from './street-reflections.js';
import { buildFarCity } from './far-city.js';
import { createFarArterials } from './far-traffic.js';
import { createGameDays } from './game-days.js';
import { createSantaCon } from './santacon.js';
import { createTailgates } from './tailgates.js';
import { tailgateParking, tailgatePlaces, PIONEER_TAILGATE } from './tailgate-site.js';
import { createParkedLife } from './parked-life.js';

// the code and its data in (index.html says so on the loading screen when they don't come)
window.cityCodeLoaded = true;

// In its own window on the Mac the top strip is the title bar, which takes the clicks: the top panels sit below it
if (window.webkit?.messageHandlers?.lampNative && /Mac/.test(navigator.platform) && navigator.maxTouchPoints === 0) document.documentElement.classList.add('mac-window');

// Application setup, shader warm-up and frame loop.
//
// Lamp: a change that can't be swapped into the running city runs this file's code again in place (lamp-game.js,
// "Running the game's code again"). What's slow to make is kept through that with live.keep: the renderer and its
// compiled shaders, the ground's heights (terrain.js) and each part of the city, which is built again only when its own
// code, the map data it's built from (its `from`: CITY_MAP and the rest below) or a part it's built from (its
// `inputs`) changed, the rest of the city kept as it is. The scene, the camera and the lights are kept too: three.js
// works out how to draw every object anew for a new one of them, which held the game still for a second at each change.
// Everything else here (the HUD, the controllers, the sound) is made again from the page as it is now.
const live = hot(import.meta);
// how many times the code has run in this page (more than once after a change while it's played: see watchWork)
const liveRuns = live.keep('liveRuns', () => ({ n: 0 }));
liveRuns.n++;

// The generated data each part of the city is built from (its keep's `from`): a change to one, a street's lanes added to
// the map or new tree points, builds those parts again in place.
const CITY_MAP = 'js/city-geodata.js';
const BUILDING_DATA = ['js/airport-district-data.js', 'js/building-geodata.js', 'js/building-geodata.bin.gz', 'js/facade-data.js'];
const TREE_DATA = ['js/tree-geodata.js', 'js/tree-geodata.bin.gz', 'js/tree-placements.js', 'js/campus-trees.js'];

let startupPrograms;
async function initApp() {
  let artViewer, instruments;
  // where an uncaught error came from, for the log (Lamp's loop rethrows it, so the log's own line names only the loop)
  if (!window.__stackLogged) {
    window.__stackLogged = true;
    window.addEventListener('error', (e) => { if (e.error?.stack) console.error(`[stack] ${e.error.stack.split('\n').slice(0, 8).join(' | ')}`); });
  }
  const container = document.getElementById('canvas-container');
  const loadingOverlay = document.getElementById('loading-overlay');
  const loadingStatus = document.getElementById('loading-status');
  const loadingTrack = loadingOverlay ? loadingOverlay.querySelector('.loader-track') : null;
  const loadingFill = document.getElementById('loading-progress');
  // (a passing error while the code came in may have hidden it: index.html)
  if (loadingTrack) loadingTrack.style.visibility = '';
  // the city's road closures asked for now, while the city builds, and waited for only where traffic is built
  const closuresReady = loadCityClosures().catch(() => null);
  // Only shader compilation has measurable progress; other stages use the sweeping bar.
  const setLoadingProgress = (p) => {
    if (!loadingFill) return;
    if (loadingTrack) loadingTrack.classList.remove('is-indeterminate');
    loadingFill.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
  };

  // The words over everything once the graphics are gone (see the renderer below)
  function graphicsGone(why) {
    log(`[device] graphics lost (${why})`);
    if (document.getElementById('graphics-gone')) return;
    const d = document.createElement('div');
    d.id = 'graphics-gone';
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#0d1117;color:#fff;font:600 44px system-ui,sans-serif;text-align:center;padding:60px';
    d.innerHTML = '<div>The graphics stopped</div><div style="font-weight:400;font-size:30px;opacity:.75;max-width:1100px">Close Go To Ann Arbor and open it again. You\'ll be back where you were.</div>';
    document.body.appendChild(d);
  }

  // Lamp: a start with the renderer kept (see the top of this file) shows no loading screen and doesn't wait for it
  let warmStart = false;
  let paintedAt = -Infinity;
  const LAST_STAGE = 'Preparing shadows and the first frame...';
  // Keep idle scheduling in Safari, the native app, and browsers with low or
  // unknown memory. Yield for paint and input even with room to spare.
  const conserveMemory = TIER.name === 'phone' &&
    (window.LampNative?.available || !(navigator.deviceMemory >= 8));
  async function showLoadingStage(message, { idle = true } = {}) {
    if (loadingStatus) loadingStatus.textContent = message;
    if (loadingTrack) loadingTrack.classList.add('is-indeterminate');
    if (document.hidden || warmStart) return;
    // WebKit needs idle time to reclaim temporary city geometry between large
    // builds. Keep the longer break after compilation to release the remaining
    // buffers before the first frame. Setup steps still yield for label paints.
    if (conserveMemory && idle) {
      await new Promise(resolve => setTimeout(resolve, message === LAST_STAGE ? 1500 : 250));
    }
    // (a frame waited for only when the last label has been up a while: each wait is a frame and a timer, and a
    // label shown for less than that isn't read)
    if (performance.now() - paintedAt < 150) return;
    // Let the label paint before synchronous work. The timeout also lets hidden tabs keep loading.
    await new Promise((resolve) => {
      const timeout = setTimeout(resolve, 100);
      requestAnimationFrame(() => {
        clearTimeout(timeout);
        setTimeout(resolve, 0);
      });
    });
    paintedAt = performance.now();
  }

  // Read the surveys and the grid's inputs together so the terrain can
  // be decoded while the last bytes arrive. Live edits reuse city parts.
  if (liveRuns.n === 1) {
    preloadTerrain();
    readAhead(['data/yards/index.json', 'data/curb-cuts.bin.gz', 'data/woods.bin.gz', 'data/gas-stations.json']);
  }
  await showLoadingStage('Initializing graphics...', { idle: false });

  // 1. Initialize Three.js WebGPURenderer with 32-bit float reversedDepthBuffer
  // Lamp: what a Mac draws. WebKit compiles the WebGPU path's shaders for 20-50 s before the first frame, and the
  // WebGL 2 one in a few, so it draws with WebGL 2. On the full setting the street, shop and car lights light what's
  // near them (device-tier.js richLights); the screen-wide reflection pass stays off (the water traces its own).
  // On a phone or tablet (device-tier.js) it draws without shadows or the glow, smaller, and builds less of the city.
  const QUALITY = {
    tier: TIER.name,
    phone: TIER.name === 'phone',
    antialias: TIER.antialias,
    shadows: TIER.shadows,
    streetLights: richLights(),
    reflections: false,
    bloom: TIER.bloom,
    ao: !!TIER.ao,
    outskirts: TIER.outskirts
  };
  let pack = mobile ? createVertexPacker() : null;
  // Kept through a change: a new one would compile every shader again.
  const renderer = await live.keep('renderer', async () => {
    // (on a phone the canvas has no depth buffer of its own: everything is drawn into the passes' targets, each with its
    // own, and only the finished picture is laid on the canvas)
    const made = new THREE.WebGPURenderer({ antialias: QUALITY.antialias, powerPreference: 'high-performance', reversedDepthBuffer: true, forceWebGL: true,
      depth: TIER.name !== 'phone' });
    try {
      await made.init();
    } catch (e) {
      // no WebGL at all: the browser shuts the page out of 3D after its graphics were lost, until the app opens again
      graphicsGone('no WebGL: ' + e.message);
      throw e;
    }
    return made;
  });
  // Report a lost graphics context rather than leaving the player with a black screen.
  renderer.onDeviceLost = (info) => { renderer._isDeviceLost = true; graphicsGone(info?.message || 'no reason given'); };
  if (renderer._isDeviceLost) graphicsGone('lost before this change');
  useRenderer(renderer); setMultiRangeRenderer(renderer);
  // (on a phone, each shader's compiled copy let go once its program is linked: three-fork's WebGL backend)
  if (TIER.name === 'phone') renderer.backend.releaseShaders = true;
  keepUndrawnArrays(TIER.name === 'phone');
  installNodeFrameIds(renderer);
  // once a page: which GPU WebGL draws with and how fast its JavaScript runs (gpu-probe.js)
  probe(renderer);
  const gpuTime = gpuTimer(renderer);
  // Lamp's runtime draws it at 1920x1080 and fits that to the window (game() below).
  renderer.shadowMap.enabled = QUALITY.shadows;
  // A shadow is drawn from an opaque material's shape alone, but three.js reads its colour's alpha into the shadow
  // shader all the same, and so builds and compiles the whole colour (a building's facade: ~115 KB of shader for each
  // of its shadows). An opaque material's shadow is made as if it had no colour; one that's see-through or cut out by
  // its alpha keeps it, and so does one marked `userData.shadowFromColor`.
  if (typeof renderer._getShadowNodes === 'function' && !renderer._getShadowNodes.shapeOnly) {
    const ownShadowNodes = renderer._getShadowNodes.bind(renderer), shapeOnly = new WeakMap();
    renderer._getShadowNodes = (m) => {
      if (!m.colorNode || m.transparent || m.alphaTest > 0 || m.alphaTestNode || m.userData.shadowFromColor) return ownShadowNodes(m);
      let shape = shapeOnly.get(m);
      if (!shape) shapeOnly.set(m, (shape = Object.create(m, { colorNode: { value: null } })));
      return ownShadowNodes(shape);
    };
    renderer._getShadowNodes.shapeOnly = true;
  }
  // An instanced mesh with none of its places in use (a splash, the rigs not towing, the far ducks while none are far)
  // is a draw of nothing, in the view and both shadow cascades: about 70 a frame. Not drawn (three's own culling hook;
  // a render bundle's objects are left to it, recorded once for whatever they hold later)
  const drawing = renderer.drawingPipeline;
  if (drawing?.isCulled && !drawing.isCulled.skipsEmpty) {
    const culled = drawing.isCulled;
    drawing.isCulled = function (object, camera) {
      return (object.isInstancedMesh && object.count === 0 && !(this._bundleDepth > 0)) || culled.call(this, object, camera);
    };
    drawing.isCulled.skipsEmpty = true;
  }
  // (its tiles bounded, for the cost of building the light lists and shading busy intersections)
  if (QUALITY.streetLights) renderer.lighting = new ClusteredLighting(256, 56, 24, 20);

  // Start-up phase timings (logged once as "[init] ...") to keep load-time regressions traceable
  // with ?memory in the address, each stage of the start logs what the city holds then (memory-report.js), to find the start's peak
  let scene = null;
  let initTimings = [];
  let initMark = performance.now();
  const markInit = (label) => {
    const now = performance.now();
    initTimings.push(`${label} ${Math.round(now - initMark)}ms`);
    if (MEASURE_MEMORY && scene) memoryCheckpoint(label, scene, renderer, log);
    initMark = performance.now();
  };

  // Whether this renderer has compiled the city's shaders already: kept with it, so the code running again for a change
  // starts without the loading screen, the shader pass or the warm-up frame (what's new compiles as it's first drawn).
  const warm = live.keep('warm', () => ({ compiled: false }), { inputs: [renderer] });
  warmStart = warm.compiled;
  if (warmStart && loadingOverlay) {
    loadingOverlay.style.transition = 'none';
    loadingOverlay.classList.add('hidden');
    window.stopLoadingSlides?.(true);
  }
  markInit('renderer');

  // 2. Scene, atmosphere and lighting
  await showLoadingStage('Creating sky and environment lighting...', { idle: false });
  scene = live.keep('scene', () => new THREE.Scene());
  // What the run before put in the scene goes first, so the lights built here own only what they add: each part of the
  // city comes back below, and the rest is made again.
  scene.clear();
  scene.matrixWorldAutoUpdate = true;
  const lighting = live.keep('lighting', () => {
    const made = new LightingSystem(scene, renderer);
    const own = [...scene.children];
    return { made, own, dispose() { made.release(); for (const object of own) object.removeFromParent(); } };
  }, { inputs: [scene, renderer] });
  scene.add(...lighting.own);
  const lightingSystem = lighting.made;
  const precipitation = createPrecipitation(); // rain & snow (weather.js)
  scene.add(precipitation.mesh);
  const fallingLeaves = createFallingLeaves(); // leaves coming down in the fall (falling-leaves.js)
  scene.add(fallingLeaves.mesh);
  markInit('lighting');

  const savedPlayer = load('player');
  const start = (savedPlayer?.version === 2 && savedPlayer.entities?.[savedPlayer.activeMode]) || { x: -23, z: 228 };
  const parallelPhone = mobile && publishedWeb() && !navigator.deviceMemory && renderer.backend.parallel;
  // Scenes across the city share most of the Main Street programs,
  // including when the player resumes a walk indoors. Any unmatched
  // materials still compile normally, even if the list never arrives.
  if (parallelPhone && !warmStart && liveRuns.n === 1) {
    const path = 'data/phone-programs.json.gz';
    readAhead([path], { optional: true });
    startupPrograms = preparePhonePrograms(renderer.backend, jsonAsset(path));
  }

  // Lamp: the ground's real heights, which everything below is set on (terrain.js)
  await showLoadingStage('Reading the ground\'s heights...', { idle: false });
  // Use the download window for work that needs neither heights nor
  // buildings. The regular constructors consume these same textures.
  async function preparePaint() {
    if (!mobile || liveRuns.n !== 1 || !publishedWeb()) return;
    const paint = [];
    for (const texture of alleyPaint()) {
      paint.push(texture);
      await nextTask();
    }
    sharedLeaves();
    return paint;
  }
  const [heights, paint] = await Promise.all([loadTerrain(), preparePaint()]);
  markInit('terrain');
  // Centre the streamed ground on the saved player, or the car's start on Main Street.
  streamGround(TIER.stream, Number.isFinite(start.x) ? start.x : -23, Number.isFinite(start.z) ? start.z : 228);
  // 3. Build Ann Arbor's Geography, Landmarks, Blocks, Street Details & Traffic
  // Lamp: each part of the city is built into a group of its own, set on the ground and cut for culling there
  // (cityPart), and kept through a change that isn't its own (see the top of this file): `inputs` are what it's built
  // from, so a part built again builds again the parts made from it. Each part's time is in the "[init]" line.
  // `cull` is setupSceneCulling, named in each part's build so a change to the culling builds the culled parts again.
  // A `still` part never changes once built: its meshes keep their vertex data on the GPU only (gpu-only.js).
  function cityPart(build, { cull = null, still = false } = {}) {
    const group = new THREE.Group();
    const made = build(group);
    // A part that waits for its ground layers (terrain.js) is put together once they're in
    if (made instanceof Promise) return made.then((m) => finishPart(group, m, cull, still));
    return finishPart(group, made, cull, still);
  }
  function finishPart(group, made, cull, still) {
    // Island-wide static geometry: chunk & distance-cull the small props, shadow stand-ins for the big casters
    // (scene-culling.js)
    const culled = cull ? cull(group, [group], QUALITY.shadows) : []; // no stand-ins without shadows
    // (on a phone, its triangles' shared corners shared first: gpu-only.js compactVertices)
    // (its still meshes that share a material drawn as one, each still culled on its own: multi-range.js. Not on a
    // phone, where memory is short: the merge holds a second copy of the part's vertices while it's made, and comes
    // before the shared corners above could shrink them)
    const merged = still && TIER.name !== 'phone' ? multiRange(group, renderer) : [];
    if (still) gpuOnly(group, { compact: TIER.name === 'phone', pack });
    for (const m of merged) gpuOnly(m);
    return {
      group, made, culled,
      dispose() {
        group.removeFromParent();
        group.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose?.(); });
        for (const m of merged) m.geometry.dispose();
      }
    };
  }
  await showLoadingStage('Building streets, parks and the Huron River...');
  // Lamp: the yards, woods and curb cuts, read from their own files (yards.js): where the city streams, the yards'
  // squares are read only as the player comes near; built whole, every square now
  await loadYardData();
  const gasStations = await jsonAsset('data/gas-stations.json');
  const gasCanopies = canopyFootprints(gasStations, true);
  setForecourts(gasCanopies);
  // The timetables and bike racks aren't needed until traffic. Download
  // them while building the grid so they don't compete with the surveys.
  const rackData = live.keep('rackData', () => loadBikeRacks(), { from: ['js/bike-racks.js', 'data/bike-racks.json'] });
  const busFeeds = live.keep('busFeeds', () => Promise.all([loadTheRide(), loadTheRide('./data/umbus.json.gz', 'umbus')]),
    { from: ['js/theride.js', 'data/theride.json.gz', 'data/umbus.json.gz'] });
  // Only the fixed map layers. Yard squares are still fetched around the saved start.
  if (liveRuns.n === 1) readAhead([
    'data/pools.json', 'data/outdoor-seating.json', 'data/ball-diamonds.json', 'data/bleachers.json',
    'data/boat-docks.json', 'data/skate-park.json', 'data/mtb-trails.json', 'data/parking-structures.json',
    'data/restrooms.json', 'data/drafted-houses.json',
  ]);
  const grid = await live.keep('grid', () => cityPart(async (g) => {
    const made = await buildCityGrid(g, TIER.stream ? null : await allYards());
    addForecourts(g.getObjectByName('CityGrid'), gasCanopies);
    // Lamp: the street level built flat at y = 0, set on the ground (cut on several cores the first time, then read
    // back from what that start saved: terrain.js), and the yards near the player when they stream
    await Promise.all([setOnTerrain(g.getObjectByName('CityGrid')), streamNear(made.yardLayers)]);
    return made;
  }, { cull: setupSceneCulling, still: true }), { inputs: [heights], from: [CITY_MAP, 'js/gallup-docks.js', 'js/cascades.js', 'js/argo-dam.js', 'js/barton-site.js', 'js/hull-contact.js', 'js/river.js', 'js/water-reads.js', 'js/river-bed.js', 'js/river-finish.js', 'js/surface-tile.js', 'js/bridge-finishes.js', 'js/bridge-structure.js', 'js/timber.js', 'js/tsl-materials.js', 'js/playgrounds.js',
    'js/allmendinger-site.js', 'js/allmendinger.js', 'js/allmendinger-play.js', 'js/allmendinger-paths.js', 'js/allmendinger-fields.js', 'js/burns-site.js', 'js/buhr-site.js',
    'js/gallup-site.js', 'js/gallup-play.js', 'js/gallup-rotary.js', 'js/gallup-rides.js', 'js/park-play-tools.js', 'js/park-model.js', 'js/hiking-trails.js', 'js/ball-diamonds.js', 'js/metalwork.js',
    'js/yards.js', 'js/campus-grounds.js', 'js/diag-m.js', 'js/airport-district-data.js', 'js/transit-shelter.js', 'js/shelter-locations.js', 'data/yards/index.json', 'data/woods.bin.gz', 'data/curb-cuts.bin.gz', 'js/packed-data.js',
    'js/gas-stations.js', 'data/gas-stations.json'] });
  const cityGrid = grid.made;
  restoreCityGrid(cityGrid.shared);
  markInit('cityGrid');
  if (liveRuns.n === 1) readAhead([
    'data/districts.json', 'data/neighborhoods.json', 'data/addresses.json', 'data/roof-shapes.json',
    'data/lidar-roofs.bin.gz', 'data/building-looks.json', 'data/shop-types.json', 'data/street-furniture.json',
  ]);
  // Lamp: the Argo Cascades' rocks and white water, on the steps of their water (cascades.js)
  const cascadesPart = live.keep('cascades', () => cityPart((g) => buildCascades(g, waterLevel, riverbedHeight, onB2B, cityUniforms),
    { cull: mobile ? setupSceneCulling : null, still: true }), { inputs: [heights, grid] });
  // Lamp: kayakers and tubers on their way down the river from the cascades (river-people.js)
  const riverPeoplePart = live.keep('riverPeople', () => cityPart((g) => buildRiverPeople(g)), { inputs: [heights, grid], from: ['js/river-people.js', 'js/touring-kayak.js', 'js/river-tube.js', 'js/watercraft.js'] });
  // the real aircraft overhead (planes.js)
  const planesPart = live.keep('planes', () => cityPart((g) => createPlanes(g)), { from: ['js/planes.js', 'js/live-feeds.js'] });
  // the town's outdoor swimming pools, to swim in, and to sink a car in (pools.js); their water is the river's kind
  const poolsPart = await live.keep('pools', () => cityPart((g) => buildPools(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/pools.js', 'js/buhr-site.js', 'data/pools.json'] });
  setPools(poolsPart.made);
  // the tables and chairs out on the patios and the sidewalks in front of the cafes, restaurants and bars (outdoor-seating.js)
  const seatingPart = await live.keep('outdoorSeating', () => cityPart((g) => buildOutdoorSeating(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/outdoor-seating.js', 'data/outdoor-seating.json'] });
  // the baseball and softball diamonds in the parks and at the schools (ball-diamonds.js)
  const diamondsPart = await live.keep('ballDiamonds', () => cityPart((g) => buildBallDiamonds(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/ball-diamonds.js', 'js/allmendinger-fields.js', 'js/allmendinger-clay.js', 'js/burns-site.js', 'js/surface-tile.js', 'data/ball-diamonds.json'] });
  const footballPart = await live.keep('footballFields', () => cityPart((g) => buildFootballFields(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/football-fields.js', 'js/sports-posts.js'] });
  // the bleachers by the fields and tracks (bleachers.js)
  // the freeways' guardrails, cable and concrete median barriers (freeway-barriers.js)
  const barriersPart = await live.keep('freewayBarriers', () => cityPart((g) => buildFreewayBarriers(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: [CITY_MAP, 'js/freeway-barriers.js', 'js/street-guardrails.js', 'js/street-rails.js', 'js/overpass-data.js'] });
  // the roundabouts' central islands (roundabouts.js)
  const roundaboutsPart = await live.keep('roundabouts', () => cityPart((g) => buildRoundabouts(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/roundabouts.js', 'js/roundabout-data.js'] });
  const bleachersPart = await live.keep('bleachers', () => cityPart((g) => buildBleachers(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/bleachers.js', 'js/allmendinger-fields.js', 'js/allmendinger-stands.js', 'js/metalwork.js', 'data/bleachers.json'] });
  // the docks and boat launches on the river and its ponds, with boats tied up (boat-docks.js)
  const docksPart = await live.keep('boatDocks', () => cityPart((g) => buildBoatDocks(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/boat-docks.js', 'js/barton-site.js', 'js/wetlands.js', 'js/wetland-mesh.js', 'js/wetland-sites.js', 'js/dock-fit.js', 'js/touring-kayak.js', 'js/watercraft.js', 'js/timber.js', 'data/boat-docks.json'] });
  // the Ann Arbor Skatepark in Veterans Memorial Park (skate-park.js)
  const skatePart = await live.keep('skatePark', () => cityPart((g) => buildSkatePark(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/skate-park.js', 'js/tsl-materials.js', 'data/skate-park.json'] });
  // what's on the mountain bike trails: rocks, roots, logs, berms, tabletops and trail posts (mtb-trails.js)
  const mtbPart = await live.keep('mtbTrails', () => cityPart((g) => buildMtbTrails(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/mtb-trails.js', 'data/mtb-trails.json'] });
  // the Border to Border Trail's fresh asphalt and centre line, its wayfinding signs and markers (b2b-trail.js)
  const b2bPart = await live.keep('b2bTrail', () => cityPart((g) => buildB2BTrail(g, cityUniforms, treeWind), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/b2b-trail.js', 'js/metalwork.js', 'js/trail-bed.js', 'js/trail-finish.js', 'js/b2b-route.js', 'js/b2b-data.js'] });
  // Ann Arbor's brick streets by Kerrytown and the Old Fourth Ward, paved over the asphalt (brick-streets.js)
  const brickPart = await live.keep('brickStreets', () => cityPart(async (g) => {
    const made = buildBrickStreets(g);
    await setOnTerrain(g); // cut along the road's own triangles, 3 mm over it (brick-streets.js)
    return made;
  }, { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/brick-streets.js', 'js/brick-streets-data.js'] });
  // the overhead wires of the older neighbourhoods and arterials: wooden poles, crossarms, sagging lines (utility-poles.js)
  const polesPart = live.keep('utilityPoles', () => cityPart((g) => buildUtilityPoles(g, paved, cityUniforms, barriersPart.made.byRail), { cull: setupSceneCulling, still: true }),
    { inputs: [heights, barriersPart], from: ['js/utility-poles.js', 'js/rail-grid.js', 'js/wheel-support.js', 'js/timber.js', 'js/surface-tile.js'] });
  // Ann Arbor Municipal Airport south of town, with helicopters parked by the FBO to fly (airport.js)
  // Airport motion is in transforms and instance matrices. Only its fixed
  // geometry goes through the phone's compact buffer path.
  const airportPart = live.keep('airport', () => cityPart((g) => createAirport(g), { still: mobile }), { inputs: [heights], from: ['js/airport.js', 'js/airport-data.js'] });
  // The Moon as seen from the city at the hour on the clock.
  const moonPart = live.keep('moon', () => cityPart((g) => createMoon(g)),
    { from: ['js/moon.js', 'js/sky-coordinates.js', 'js/lunar-orbit.js'] });
  // the stars where they really are over Ann Arbor at the game's time (sky-stars.js)
  const starsPart = live.keep('stars', () => cityPart((g) => createStars(g)), { from: ['js/sky-stars.js', 'js/star-catalog.js'] });
  // how dark the sky is round a camera: the town's glow washes out the faint stars downtown, less out in the country
  // or high up (0 downtown, 1 dark)
  const starsAt = (cam) => {
    const p = cam.position, away = Math.hypot(p.x, p.z);
    const dark = Math.max(Math.min(1, Math.max(0, (away - 2500) / 4000)), Math.min(1, Math.max(0, (p.y - 150) / 600)));
    return { night: lightingSystem.uNightFactor.value, cover: lightingSystem.cloudCover.value, dark, time: performance.now() / 1000 };
  };
  await showLoadingStage('Laying out the hills of Washtenaw County...');
  const outskirtsPart = live.keep('outskirts', () => cityPart((g) => buildOutskirts(g), { cull: setupSceneCulling, still: true }),
    { inputs: [heights, grid], from: ['js/outskirts.js', 'js/town-map.js'] });
  const outskirts = outskirtsPart.made;
  markInit('outskirts');
  await showLoadingStage('Building the Big House...', { idle: false });
  const landmarks = live.keep('landmarks', () => cityPart((g) => buildLandmarks(g, paint), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: [CITY_MAP, 'js/stadium-geodata.js', 'js/stadium-shape.js', 'js/stadium-seating.js', 'js/sports-posts.js', 'js/campus-landmarks.js', 'js/landmark-masonry.js', 'js/league-front.js', 'js/more-landmarks.js', 'js/nickels-arcade.js', 'js/dairy-layout.js', 'js/dairy-interior.js', 'js/dairy-surface.js', 'js/dairy-art.js', 'js/dairy-display.js', 'assets/dairy-food.jpg', 'assets/dairy-album.jpg', 'js/depot.js', 'js/depot-art.js', 'js/depot-site.js', 'js/depot-surface.js', 'js/street-reflections.js', 'js/metalwork.js', 'js/surface-tile.js', 'js/landmark-glass.js', 'js/skyline-reflections.js', 'js/merge-static.js', 'js/landmarks.js',
      'js/barton-site.js', 'js/barton-dam.js', 'js/argo-dam.js',
      'js/room-walls.js', 'js/arena-sites.js', 'js/arena-interiors.js', 'js/arena-art.js', 'js/block-m.js', 'js/hockey-rink.js',
      'js/arena-stands.js', 'js/arena-equipment.js',
      'js/museum.js', 'js/museum-fossils.js', 'js/museum-gallery.js', 'js/museum-wings.js',
      'js/law-library.js', 'js/law-stone.js', 'js/law-gate.js', 'js/law-art.js', 'js/law-reading.js',
      'js/instruments.js', 'js/piano.js', 'js/piano-keys.js', 'js/piano-sound.js', 'js/hill-piano.js',
      'js/hill-site.js', 'js/hill-auditorium.js', 'js/hill-hall.js', 'js/hill-art.js',
      'js/league.js', 'js/league-site.js', 'js/league-rooms.js', 'js/league-garden.js', 'js/league-art.js', 'js/league-light.js',
      'js/indoor-walk.js', 'js/fire-ring.js',
      'js/rackham.js', 'js/rackham-site.js', 'js/rackham-building.js', 'js/rackham-rooms.js', 'js/rackham-art.js', 'js/rackham-slides.js',
      'js/umma.js', 'js/umma-site.js', 'js/umma-building.js', 'js/umma-rooms.js', 'js/umma-surfaces.js', 'js/umma-art.js', 'js/umma-sheet.js', 'js/umma-marble.js', 'js/umma-cafe.js', 'js/umma-visitors.js', 'js/umma-ceramics.js', 'js/umma-glaze.js', 'js/umma-turntable.js', 'js/art-viewer.js',
      'js/union-site.js', 'js/union-house.js', 'js/union-court.js',
      'js/angell-hall.js', 'js/angell-roof.js', 'js/angell-site.js',
      'js/burton-shell.js', 'js/burton-site.js', 'js/burton-tower.js', 'js/burton-rooms.js', 'js/burton-cage.js', 'js/burton-lettering.js', 'js/burton-keys.js', 'js/carillon.js',
      'js/campus-sites.js', 'js/campus-rooms.js', 'js/campus-wings.js', 'js/campus-study.js', 'js/campus-libraries.js', 'js/library-rooms.js',
      'js/ross-site.js', 'js/ross-building.js', 'js/ross-exterior.js', 'js/ross-art.js', 'js/winter-garden.js', 'js/ross-study.js',
      'js/bandemer-park.js', 'js/bandemer-jumps.js', 'js/bandemer-rowing.js', 'js/bandemer-site.js',
      'js/disc-golf-courses.js', 'js/disc-golf-model.js', 'js/disc-golf-signs.js',
      'js/market-site.js', 'js/market-stalls.js', 'js/market-displays.js', 'js/market-produce.js', 'js/market-walk.js', 'js/farmers-market.js',
      'js/buhr-park.js', 'js/buhr-site.js', 'js/buhr-arena.js', 'js/buhr-bath.js', 'js/buhr-play.js', 'js/buhr-farm.js', 'js/park-play-tools.js',
      'js/park-model.js', 'js/park-fence.js', 'js/burns-park.js', 'js/burns-buildings.js', 'js/burns-play.js', 'js/burns-site.js', 'js/gallup-boathouse.js', 'js/gallup-site.js', 'js/timber.js', 'js/ball-diamonds.js'] });
  // the parking structures, to drive up floor by floor; they stand in for the survey's blocks (parking-structures.js)
  const parkingPart = await live.keep('parkingStructures', () => cityPart((g) => buildParkingStructures(g), { cull: setupSceneCulling, still: true }),
    { inputs: [heights], from: ['js/parking-structures.js', 'js/glen-skywalk.js', 'data/parking-structures.json'] });
  // the West Park Band Shell, closed and fenced in, in place of the survey's block (band-shell.js)
  const bandShellPart = live.keep('bandShell', () => cityPart((g) => buildBandShell(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/band-shell.js'] });
  // the town's public restrooms and portable toilets, where the map has them (restrooms.js)
  const restroomsPart = await live.keep('restrooms', () => cityPart((g) => buildRestrooms(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/restrooms.js', 'js/allmendinger-shelter.js', 'data/restrooms.json'] });
  // houses drafted from street photos by Open Facades, each in place of the survey's block where it really stands (drafted-houses.js)
  const draftedPart = await live.keep('draftedHouses', () => cityPart((g) => buildDraftedHouses(g), { cull: setupSceneCulling, still: true }), { inputs: [heights], from: ['js/drafted-houses.js', 'js/drafted-facades.js', 'js/drafted/facade/compile.js', 'js/drafted/facade/parse.js', 'js/drafted/facade/geometry.js', 'js/drafted/facade/skeleton.js', 'js/drafted/facade/look.js', 'js/drafted-steps.js', 'js/drafted-joinery.js', 'js/drafted-door.js', 'js/drafted-glass.js', 'js/house-glass.js', 'js/drafted/spec-render.js', 'js/drafted/generator.js', 'js/drafted-yards.js', 'data/drafted-houses.json'] });
  const landmarkColliders = [...landmarks.made.colliders, ...parkingPart.made.colliders, ...bandShellPart.made.colliders, ...restroomsPart.made.colliders, ...draftedPart.made.colliders];
  markInit('landmarks');
  await showLoadingStage('Generating building footprints and facades...');
  // the city's land use and historic districts (build-districts.py): building looks and the location label ask them
  setDistricts(await jsonAsset('data/districts.json'));
  // the city's neighbourhoods, for the label and the map
  setNeighborhoods(await jsonAsset('data/neighborhoods.json'));
  // house numbers by the front doors (build-addresses.py, the city's Address Points)
  const addresses = await jsonAsset('data/addresses.json');
  // the roof shapes OpenStreetMap's mappers tagged (build-roof-shapes.py), for the houses that have one
  setRoofShapes(await jsonAsset('data/roof-shapes.json'));
  // each house's roof as the USGS's aerial LiDAR measured it (build-lidar-roofs.py): one word per building, if there
  setLidarRoofs(await readLidarRoofs(await unzipped('data/lidar-roofs.bin.gz')));
  // how houses and shopfronts really look: the assessor's records and street photos (build-building-looks.py)
  setBuildingLooks(await jsonAsset('data/building-looks.json'));
  // what kind of business each named storefront is (build-shop-types.py), before the shop walls are built
  setShopTypes(await jsonAsset('data/shop-types.json'));
  // the paving of the yards round the start, read for the houses there, whose steps keep off the driveways (houses.js):
  // only within START_REACH (terrain.js), so a slow connection doesn't wait on the yards' files out past the streamed
  // radius before the first frame; the houses further out are built as their paving comes in during play (streamHouses
  // builds a square only once it's read), the far city's blocks standing in for them till then
  { const { x, z } = groundStreamCenter(); await loadDriveways(x, z, START_REACH); }
  // Match mapped parks to the survey before the blocks close
  // their pavilions in. Their actual frames go up with the tables.
  const streetFurniture = await jsonAsset('data/street-furniture.json');
  const pavilions = parkPavilions(streetFurniture?.amenities || [], REAL_BUILDINGS, landmarkColliders,
    bleachersPart.made.colliders || [], blockAt);
  const blocks = await live.keep('blocks', () => cityPart((g) => buildCityBlocks(g, landmarkColliders, addresses, gasStations, pavilions.replaces), { cull: setupSceneCulling, still: true }),
    { inputs: [heights, landmarks, parkingPart, bandShellPart, restroomsPart, draftedPart, bleachersPart], from: [CITY_MAP, ...BUILDING_DATA, 'js/pavilion-sites.js', 'data/street-furniture.json', 'data/addresses.json', 'data/districts.json', 'data/gas-stations.json', 'data/roof-shapes.json', 'data/building-looks.json', 'data/shop-types.json', 'js/shop-types.js', 'js/shop-canopies.js', 'js/building-footprints.js', 'js/entry-grade.js', 'js/building-details.js', 'js/buildings.js',
      'js/tsl-materials.js', 'js/facade-trim.js', 'js/shop-awning.js', 'js/roof-fittings.js', 'js/roof-surface.js', 'js/room-decor.js', 'js/skyline-reflections.js', 'js/houses.js', 'js/house-signs.js', 'js/trees.js'] });
  const cityBlocks = blocks.made;
  markInit('blocks');
  // Lamp: the far city, every building and house past the detailed ones' reach as a plain block (far-city.js)
  const farCityPart = live.keep('farCity', () => cityPart((g) => buildFarCity(g, cityBlocks.farRecords,
    blocks.group.getObjectByName('AnnArborHouses')?.userData.stream), { still: true }),
  { inputs: [heights, blocks], from: ['js/far-city.js', 'js/houses.js'] });
  const allColliders = [...landmarkColliders, ...cityBlocks.colliders, ...outskirts.colliders, ...(cityGrid.colliders || [])];

  if (liveRuns.n === 1) readAhead([
    'data/speed-humps.json', 'data/ped-beacons.json', 'data/rail-crossings.json', 'data/wolverine.json',
    'data/truck-docks.json', 'data/potholes.json', 'data/collection-days.json', 'data/yard-fences.bin.gz',
  ]);
  await showLoadingStage('Placing trees, streetlights and street furniture...');
  // Lamp: trees, lamps and street furniture were placed on the ground as they were built; the street level under them
  // is set on it here
  const details = await live.keep('streetDetails', () => cityPart(async (g) => {
    const made = await buildStreetDetails(g, allColliders, streetFurniture, parkingPart.made.inside, draftedPart.made.yard || [], bleachersPart.made.colliders || [], paved, pavilions.sites, skatePart.made, docksPart.made);
    await setOnTerrain(g.getObjectByName('StreetDetails'));
    return made;
  }, { cull: setupSceneCulling, still: true }), { inputs: [heights, grid, outskirtsPart, landmarks, blocks, parkingPart, draftedPart, bleachersPart, b2bPart, skatePart, docksPart], from: [...TREE_DATA, 'data/street-furniture.json', 'js/street-details.js', 'js/sports-posts.js', 'js/court-nets.js', 'js/lamp-contact.js', 'js/tree-contact.js',
    'js/bandemer-site.js', 'js/disc-golf-courses.js', 'js/allmendinger-gardens.js', 'js/burns-site.js', 'js/buhr-site.js', 'js/gallup-site.js', 'js/perennials.js', 'js/pavilion-sites.js', 'js/park-pavilions.js', 'js/gallup-docks.js', 'js/park-art.js', 'js/park-fixtures.js', 'js/park-finish.js', 'js/park-ground.js', 'js/metalwork.js', 'js/surface-tile.js', 'js/timber.js', 'js/wheel-support.js', 'js/rail-grid.js', 'js/bridge-structure.js', 'js/globe-lamps.js', 'js/tree-pits.js', 'js/scene-culling.js', 'js/tree-placements.js', 'js/drafted-yards.js', 'js/trees.js', 'js/fallen-tree.js', 'js/champion-trees.js'] });
  const streetDetails = details.made;
  const streetField = createStreetField(cityBlocks.allBlocks, streetDetails.canopy);
  markInit('streetDetails');
  await showLoadingStage('Creating traffic and pedestrian routes...');
  // Buildings turned along non-grid streets have oriented colliders whose world bounds reach past their lots: they stay
  // inside the property line anyway, so the road network (lanes & sidewalks) doesn't need them.
  // Elevated building sections that clear even a bus don't obstruct ground traffic (Lamp: measured from the ground
  // under them, as colliders' heights are the world's since the city stands on terrain.js's heights).
  const busFiles = ['js/bus.js', 'js/bus-layout.js', 'js/bus-cabin.js', 'js/bus-graphics.js', 'js/bus-finish.js'];
  const traffic = await live.keep('traffic', () => cityPart(async (g) => createTrafficSystem(g, grid.made.sidewalks, [
    ...grid.made.footprints,
    ...details.made.footprints,
    ...parkingPart.made.footprints,
    bandShellPart.made.footprint,
    ...restroomsPart.made.footprints,
    // the cafes' tables and chairs out on the sidewalks, walked round (never in the way of the cars' lanes)
    ...(seatingPart.made.obstacles || []).map((o) => ({ minX: o.x - o.r, maxX: o.x + o.r, minZ: o.z - o.r, maxZ: o.z + o.r, pedestrianOnly: true })),
    // The rotated picnic benches extend onto the walking line outside
    // the Dairy. Include the trestles even though we skip rotated buildings.
    ...landmarks.made.colliders.filter(c => c.obb && c.picnic).map(({minX,maxX,minZ,maxZ}) =>
      ({minX,maxX,minZ,maxZ,pedestrianOnly:true})),
    ...allColliders.filter((c) => !c.obb
      && (c.minY ?? 0) - groundHeight((c.minX + c.maxX) * 0.5, (c.minZ + c.maxZ) * 0.5) < 3.5)
  ], details.made.signalIntersections, await closuresReady, await busFeeds)), { inputs: [heights, grid, outskirtsPart, landmarks, blocks, details, seatingPart, polesPart, busFeeds, rackData], from: [CITY_MAP, 'data/city-closures.json', 'js/pedestrian-system.js', 'js/pedestrian-arrivals.js', 'js/arcade-walk.js', 'js/street-attention.js', 'js/pedestrians.js',
    'js/walking-friends.js', 'js/shop-walks.js', 'js/takeaway.js',
    'js/traffic.js', 'js/downtown-counts.js', 'js/downtown-riders.js', 'js/b2b-riders.js', 'js/trail-turns.js', 'js/traffic-cycles.js', 'js/cycle-transfer.js', 'js/player-bicycle.js', 'js/town-clock.js', 'js/car-horn.js', 'js/car-shade.js', 'js/axle-contact.js', 'js/traffic-controls.js', 'js/ped-signals.js', 'js/bus-bays.js', 'js/bus-sites.js', 'js/transit-shelter.js', 'js/shelter-locations.js',
    'js/shelter-display.js', 'js/transit-prints.js', 'js/shelter-model.js', 'js/shelter-finish.js', 'js/rack-layout.js', 'js/theride.js', 'js/stop-routes.js', 'js/stop-sign.js', 'js/stop-art.js', 'js/metalwork.js', ...busFiles, 'js/bus-people.js', 'js/bus-step.js', 'js/bus-aisle.js', 'js/bus-boarding.js', 'js/transit-riders.js', 'js/crowd-props.js', 'js/dog-stride.js', 'js/dog-model.js', 'js/dog-walking.js', 'js/pedestrian-routes.js', 'js/road-network.js', 'js/curb-parking.js', 'js/street-plan.js', 'js/street-sites.js'] });
  const trafficSystem = traffic.made;
  const busBays = trafficSystem.network.busBays;
  const laneWear = createLaneWear(trafficSystem.network);
  markInit('traffic');
  // Lamp: the far fleet on the freeways (US-23, I-94, M-14), beyond the near traffic's reach round the player: thinner
  // and not as far out on the lighter tiers
  const highway = live.keep('highwayTraffic', () => cityPart((g) => createHighwayTraffic(g, freewayLanes(traffic.made.network), {
    hideNear: VEHICLE_RADIUS - 20,
    gapScale: TIER.name === 'full' ? 1 : TIER.name === 'light' ? 1.25 : TIER.name === 'slow' ? 2 : 3,
    farCull: 1600 * Math.max(0.5, TIER.farCut)
  })), { inputs: [grid, traffic], from: [CITY_MAP, 'js/road-network.js'] });
  const highwayTraffic = highway.made;
  // Lamp: and the far fleet on the arterials, beyond the near traffic's reach (far-traffic.js)
  const arterial = live.keep('arterialTraffic', () => cityPart((g) => createFarArterials(g, traffic.made.network, {
    hideNear: VEHICLE_RADIUS - 20
  })), { inputs: [grid, traffic], from: [CITY_MAP, 'js/road-network.js', 'js/far-traffic.js'] });
  const arterialTraffic = arterial.made;
  await showLoadingStage('Adding road markings...');
  // Raised crossings supply their own stripes. Resolve those before the other road paint.
  const humpData = await jsonAsset('data/speed-humps.json');
  const humpsPart = live.keep('speed-humps', () => cityPart((g) => buildSpeedHumps(g, humpData, traffic.made.network), { cull: setupSceneCulling, still: true }), { inputs: [heights, grid, traffic], from: ['js/speed-humps.js', 'js/raised-junctions.js', 'data/speed-humps.json'] });
  log(`[humps] ${humpsPart.made.count} traffic calming sites`);
  const roadPaint = await live.keep('roadPaint', () => cityPart(async (g) => {
    const layers = mobile && TIER.stream ? [] : null;
    const made = buildRoadPaint(g, traffic.made.network, null, humpsPart.made, layers);
    if (layers) await streamNear(layers);
    else {
      await setOnTerrain(made, 0); // its strips come cut to length (road-paint.js)
      // Fixed chunks need room for the screen-space widening too.
      made.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.computeBoundingSphere();
        o.geometry.boundingSphere.radius += 16;
      });
    }
    return made;
  }, { cull: setupSceneCulling, still: true }), { inputs: [heights, traffic, humpsPart], from: [CITY_MAP, 'js/road-network.js', 'js/road-paint.js', 'js/brick-streets.js', 'js/street-plan.js', 'js/street-sites.js', 'js/reflected-paint.js', 'js/curb-parking.js'] });
  const mirrorPaint = createMirrorPaint(roadPaint.made);
  finishGroundStartup();
  markInit('roadPaint');
  // the protected bike lanes' flex posts and curbs, the boardwalks and steps, and the BIKE ROUTE signs (bike-routes.js)
  const bikeRoutesPart = await live.keep('bikeRoutes', () => cityPart((g) => buildBikeRoutes(g, traffic.made.network), { cull: setupSceneCulling, still: true }), { inputs: [heights, traffic], from: [CITY_MAP, 'js/bike-routes.js', 'js/trail-stairs.js', 'js/hiking-trails.js', 'js/park-model.js', 'js/street-edges.js', 'js/street-plan.js', 'js/street-sites.js', 'js/gallup-docks.js', 'js/timber.js'] });
  // The snapshot of every pre-routing lane is only used to build the
  // paint and bikeways. Keep it for live edits and higher tiers' lane wear.
  if (mobile && !window.webkit?.messageHandlers?.lampLive) trafficSystem.network.paintEdges = null;
  // Traffic lights and stop & yield signs where the road network put them (traffic-controls.js)
  const controlsPart = live.keep('trafficControls', () => cityPart((g) => buildTrafficControls(g, traffic.made.network), { cull: setupSceneCulling, still: true }), { inputs: [heights, traffic, details], from: ['js/traffic-controls.js'] });
  // the crosswalks between junctions, with their flashing beacons and hybrid beacons where the map has them
  // (midblock-crossings.js, data/ped-beacons.json): found on the road network, then drawn
  const beacons = await jsonAsset('data/ped-beacons.json');
  trafficSystem.setPedBeacons?.(beacons?.beacons ?? []);
  const midblockPart = live.keep('midblockBeacons', () => cityPart((g) => buildMidblockBeacons(g, traffic.made.network.mids || [])), { inputs: [heights, traffic], from: ['js/midblock-crossings.js', 'data/ped-beacons.json'] });
  // the pedestrian signals at the lights' crosswalks, on the walkers' own timing (ped-signals.js)
  const pedSignalsPart = live.keep('pedSignals', () => cityPart((g) => buildPedSignals(g, traffic.made.network), { cull: setupSceneCulling, still: true }), { inputs: [heights, traffic], from: ['js/ped-signals.js', 'js/pedestrian-routes.js', 'js/lamp-contact.js', 'js/tree-contact.js'] });
  // Fit transit furniture last, clear of the pedestrian signals and
  // the street's other posts. The parking allocation already knows
  // which side of each street the buses serve.
  const trafficPosts = [...controlsPart.made.obstacles, ...pedSignalsPart.made.obstacles, ...midblockPart.made.obstacles];
  const boarding = trafficSystem.installBoarding({
    racks: await rackData, colliders: allColliders, trees: details.made.streetTrees,
    posts: [...details.made.obstacles, ...polesPart.made.obstacles, ...seatingPart.made.obstacles, ...trafficPosts]
  });
  allColliders.push(...boarding.colliders);
  // Signs over the real shops, restaurants and cafes (shop-signs.js, from OpenStreetMap)
  const signsPart = live.keep('shopSigns', () => cityPart((g) => buildShopSigns(g, cityUniforms.uInteriorGlow,
    [...landmarks.made.signBands, ...cityBlocks.signBands, ...parkingPart.made.signBands]), { cull: setupSceneCulling, still: true }),
    { inputs: [heights, blocks, landmarks, parkingPart], from: ['js/shop-signs.js', 'js/shop-mounts.js', 'js/storefront-search.js', 'js/shop-lettering.js', 'js/shop-types.js', 'data/shop-types.json'] });
  await showLoadingStage('Laying the railroads...');
  // The tracks and the trains on them, stood on the ground where they're built (railways.js)
  // where streets cross the tracks at grade, with gates (build-rail-crossings.py, OpenStreetMap)
  const railCrossings = await jsonAsset('data/rail-crossings.json') ?? [];
  // Amtrak's Wolverine stops at Ann Arbor on its timetable (build-wolverine.py, from Amtrak's GTFS feed)
  const wolverine = await jsonAsset('data/wolverine.json');
  // its tracks and ties culled by distance like the rest of the town (their own cull distances), not drawn whole from
  // anywhere: on their own, as the trains move and the crossing arms are posed by their place in one mesh
  const cullRails = (g, roots, shadow) => {
    const rails = new THREE.Group();
    rails.name = 'Rails';
    for (const o of [...g.children]) if (o.name === 'RailTrack' || o.name === 'RailTies' || o.name === 'CrossingGates') rails.add(o);
    g.add(rails);
    return setupSceneCulling(g, [rails], shadow);
  };
  const railPart = live.keep('railways', () => cityPart((g) => buildRailways(g, railCrossings, wolverine), { cull: cullRails, still: true }), { inputs: [heights], from: ['data/rail-crossings.json', 'data/wolverine.json', 'js/railways.js', 'js/depot-site.js', 'js/depot-board.js', 'js/rail-profile.js', 'js/rail-bed.js', 'js/rail-signals.js', 'js/rail-stock.js', 'js/rail-cab.js', 'js/rail-parts.js', 'js/rail-passenger.js', 'js/rail-freight.js', 'js/street-reflections.js', 'js/metalwork.js', 'js/rail-grid.js', 'js/bridge-finishes.js', 'js/timber.js', 'js/surface-tile.js'] });
  const railways = railPart.made;
  // traffic and walkers stop at the crossings' gates while their lamps flash (traffic.js); handed over again on each
  // run of this file, as either part may have been made again by a change
  trafficSystem.setRailCrossings?.(railways.crossings || []);
  // Semis backed up to the loading docks, and pickups with their boats or cargo trailers parked (trailers.js): before
  // the parked cars, which keep off them and park the pickups that tow the trailers
  // (kept off the posts along the curbs and the blocks shut for road work, whose boxes are added after them)
  const curbKeep = { closures: traffic.made.closures || [], posts: [...busBays, ...boarding.placed, ...(details.made.obstacles || []), ...(controlsPart.made?.obstacles || []),
    ...(pedSignalsPart.made?.obstacles || []), ...(polesPart.made?.obstacles || [])] };
  const rigsPart = await live.keep('truckRigs', () => cityPart((g) => buildTruckRigs(g, railways.nearTrack, allColliders, curbKeep)), { inputs: [heights, traffic, railPart], from: ['js/trailers.js', 'data/truck-docks.json', 'data/boat-docks.json'] });
  const truckRigs = rigsPart.made;
  truckRigs.moving = () => traffic.made.rollbacks(); // (the rollbacks out on the road, their beds ramps too)
  // Snowplows and tow trucks at the curb, trail buggies at the trailheads (special-vehicles.js): before the parked cars,
  // which keep off them
  const specialsPart = await live.keep('specials', () => cityPart((g) => buildSpecialVehicles(g, railways.nearTrack, allColliders, truckRigs.rollbacks,
    { ...curbKeep, trees: details.made.canopy, paved, mtb: mtbPart.made })),
    { inputs: [heights, railPart, rigsPart, details, mtbPart], from: ['js/special-vehicles.js', 'js/wheel-support.js', ...busFiles, 'js/city-config.js'] });
  const specials = specialsPart.made;
  // The heaps of snow the plows leave in the parking lots' corners, shown on a snowy day and driven up like ramps
  // (snow-banks.js); the lots' parked cars keep off them
  const snowBanksPart = live.keep('snowBanks', () => cityPart((g) => buildSnowBanks(g),
    { cull: mobile ? setupSceneCulling : null }), { inputs: [heights], from: ['js/snow-banks.js'] });
  const snowBanks = snowBanksPart.made;
  // Cars parked in the lots and along the main streets downtown, solid to the player (parked-cars.js)
  const parkedPart = live.keep('parkedCars', () => cityPart((g) => buildParkedCars(g, railways.nearTrack, [...parkingPart.made.stalls, ...pumpSpots(gasStations), ...ARGUS_STALLS, ...tailgateParking()], (x, z) => truckRigs.keepOut(x, z) || specials.keepOut(x, z) || snowBanks.keepOut(x, z) || humpsPart.made.keepOut(x, z) || bikeRoutesPart.made.keepOut(x, z) || nearMarketShed(x,z), truckRigs.pickupSpots,
    (x, z) => controllerManager.solidAt(x, groundHeight(x, z) + 1, z), busBays)), { inputs: [heights, traffic, parkingPart, rigsPart, specialsPart, snowBanksPart, humpsPart, bikeRoutesPart], from: ['js/parked-cars.js', 'js/tailgate-site.js', 'js/market-site.js', 'js/allmendinger-site.js', 'js/car-shade.js', 'js/axle-contact.js', 'js/curb-parking.js', 'js/railways.js', 'js/gas-stations.js', 'js/more-landmarks.js', 'data/curb-cuts.bin.gz'] });
  const parkedCars = parkedPart.made;
  // Kayaks pulled up on the river's banks at the parks, to get into there (kayak-launches.js)
  const launchesPart = live.keep('kayakLaunches', () => cityPart((g) => buildKayakLaunches(g), { cull: setupSceneCulling }), { inputs: [heights], from: ['js/kayak-launches.js'] });
  const kayakLaunches = launchesPart.made;
  log(`[kayaks] ${kayakLaunches.count} on the banks`);
  // The Gallup Park canoe livery: its docks, racks, rental kayaks and pedal boats, and people out on its pond (gallup-livery.js)
  const liveryPart = live.keep('gallupLivery', () => cityPart((g) => buildLivery(g, pack)), { inputs: [heights], from: ['js/gallup-livery.js', 'js/gallup-docks.js', 'js/livery-lines.js', 'js/pedal-boat.js', 'js/touring-kayak.js', 'js/watercraft.js', 'js/timber.js'] });
  for (const c of parkedCars.colliders) allColliders.push(c);
  // The boxes that come and go as the city streams (parked cars, trees) and the cars the player leaves, patched into
  // the player's 48 m cells in place (controllers.js nearColliders): dropping the cells rebuilt them over every collider
  // in the city on the next step, 5-9 ms on a Mac, every few seconds of driving downtown. A box
  // taken out swaps places with the last in the list (the cells keep each box's order in `_order`, not its place),
  // and leaves the cells around it too (a parked car shoved since it was put in them). A box may come back later
  // (a parked car drawn again), so it's left as it is.
  const colliderManagers = []; // the player's (controllerManager, below)
  let colliderOrder = 1e9; // after every place in the list, which a full rebuild of the cells numbers from 0
  function addColliders(list) {
    for (const c of list) {
      if (allColliders[c._at] === c) continue; // (in already)
      c._at = allColliders.length;
      allColliders.push(c);
      c._order = colliderOrder++;
      for (const cm of colliderManagers) cm.refreshCollider(c);
    }
  }
  function removeColliders(gone) {
    const CELL = 48, cellKey = (ix, iz) => (ix + 4096) * 8192 + (iz + 4096);
    for (const c of gone) {
      if (!c) continue;
      const i = allColliders[c._at] === c ? c._at : allColliders.indexOf(c);
      if (i >= 0) {
        const last = allColliders.pop();
        if (last !== c) { allColliders[i] = last; last._at = i; }
      }
      for (const cm of colliderManagers) {
        const cells = cm._colliderCells;
        if (!cells) continue;
        for (let ix = Math.floor((c.minX - 16) / CELL); ix <= Math.floor((c.maxX + 16) / CELL); ix++) {
          for (let iz = Math.floor((c.minZ - 16) / CELL); iz <= Math.floor((c.maxZ + 16) / CELL); iz++) {
            const list = cells.get(cellKey(ix, iz));
            const j = list ? list.indexOf(c) : -1;
            if (j >= 0) { list[j] = list[list.length - 1]; list.pop(); }
          }
        }
      }
    }
  }
  // what moved in a way only its own code knows (a road work machine taken or left, everything put back by a reset):
  // the player's cells built again on their next step
  function dropColliderCells() {
    for (const cm of colliderManagers) cm._colliderCells = null;
  }
  // streamed, the parked cars near the camera come and go, and their boxes with them (parked-cars.js)
  parkedCars.onColliders = (added, removed) => {
    removeColliders(removed);
    addColliders(added);
    for (const cm of colliderManagers) cm.parkedRevision = (cm.parkedRevision || 0) + 1;
  };
  // Road work: the blocks traffic.js closed, barricaded, coned and dug up (road-work.js); the machines are solid
  const roadWorkPart = live.keep('roadWork', () => cityPart((g) => buildRoadWork(g, traffic.made.closures),
    { cull: mobile ? setupSceneCulling : null }), { inputs: [heights, traffic], from: ['js/road-work.js', 'js/scene-culling.js'] });
  const roadWork = roadWorkPart.made;
  // Potholes from the City's 311 reports (potholes.js, build-potholes.py), felt as a jolt through the car
  const potholeData = await jsonAsset('data/potholes.json');
  const potholesPart = live.keep('potholes', () => cityPart((g) => buildPotholes(g, potholeData), { cull: setupSceneCulling, still: true }), { inputs: [heights, grid], from: ['js/potholes.js', 'data/potholes.json'] });
  const potholes = potholesPart.made;
  log(`[potholes] ${potholes.count} on the streets`);
  // trash, recycling and compost carts out at the curb on today's pickup route (curb-carts.js): they fly when hit
  const collection = await jsonAsset('data/collection-days.json');
  // (none out on a phone: their bodies, boxes and shaders for a few blocks' worth of carts)
  const cartData = mobile ? null : collection;
  const cartsPart = live.keep('curb-carts', () => cityPart((g) => buildCurbCarts(g, cartData, addresses, busBays), { cull: setupSceneCulling }), { inputs: [heights, grid, traffic], from: ['js/curb-carts.js', 'js/cart-model.js', 'js/metalwork.js', 'js/scene-culling.js', 'js/tsl-materials.js', 'data/collection-days.json', 'data/addresses.json'] });
  log(`[carts] ${cartsPart.made.count} carts${cartsPart.made.bags ? ` and ${cartsPart.made.bags} bags of leaves` : ''} out for ${cartsPart.made.day || 'no pickup today'}`);
  allColliders.push(...roadWork.colliders);
  allColliders.push(...truckRigs.colliders);
  allColliders.push(...specials.colliders);
  allColliders.push(...airportPart.made.colliders);
  allColliders.push(...bleachersPart.made.colliders);
  allColliders.push(...liveryPart.made.colliders);
  const tailgates = createTailgates(scene, allColliders, parkedCars, trafficSystem);
  const santaCon = createSantaCon(scene, allColliders, trafficSystem);
  allColliders.push(...barriersPart.made.colliders);
  allColliders.push(...roundaboutsPart.made.colliders);
  // the big pools' fences (pools.js)
  allColliders.push(...(poolsPart.made.colliders || []));
  // the drafted yards' fence panels (drafted-yards.js)
  const draftEntries = draftedPart.made.entries || [];
  // Hand-built landmark entrances use the same treads as surveyed homes.
  setDraftedEntries(draftEntries.concat(landmarks.made.colliders.filter(c => c.walk)));
  allColliders.push(...(draftedPart.made.fences || []), ...draftEntries);
  // the diamonds' backstops, dugouts and fences (ball-diamonds.js)
  allColliders.push(...(diamondsPart.made.colliders || []));
  // the town's helipads, painted on the roofs (or ground) where the map has them (helipads.js)
  const helipadsPart = live.keep('helipads', () => cityPart((g) => buildHelipads(g, allColliders), { still: true }), { inputs: [heights, blocks, landmarks, parkingPart], from: ['js/helipads.js'] });
  // Tree trunks, lamp posts, signal poles and sign posts: thin and solid, so the car crashes into them and the bike
  // throws its rider (`thin`: the helicopter flies through them)
  // and each goes over when a car hits it hard enough (knockdowns.js)
  const nearGround = (x, z, r) => controllerManager.nearColliders(x, z, r);
  const gardens = createGardens(scene, nearGround, key => lawnsOf(key),
    (x, z) => paved(x, z, true) || onParkingLot(x, z), () => roots?.invalidate());
  const roots = createRootZones(nearGround, gardens?.beds, streetDetails.understory);
  const obstacleBox = (o) => {
    if (o.kind === 'net' || o.kind === 'hoop' || o.kind === 'goalpost') return equipmentBox(o);
    const g = groundHeight(o.x, o.z);
    const knock = o.kind && !o.fixed && (o.pose || o.parts?.length) ? { ...o, g, down: false } : null;
    if (knock?.kind === 'lamp' && knock.trunk) knock.aim = aimPole;
    // The grid and the dog’s quick bounds check must include the entire trunk.
    const r = o.kind === 'tree' ? trunkRadius(o) : o.r;
    const height = o.kind === 'sign' ? o.height + .2 : o.kind === 'lamp' ? o.height : 6;
    const box = { minX: o.x - r, maxX: o.x + r, minZ: o.z - r, maxZ: o.z + r, minY: g - 1, maxY: g + height, thin: true, knock };
    // Align the solid footprint with the seat planks. A square
    // around a rotated table can close an otherwise clear aisle.
    const picnic = o.kind === 'picnic' && o.yaw != null && o.baseY != null;
    if (picnic || (o.feet && o.kind === 'bench')) {
      const cs = Math.cos(o.yaw), sn = Math.sin(o.yaw);
      const hx = picnic ? (o.feet ? .944 : .925) : .91, hz = picnic ? .754 : .272;
      if (picnic) picnicPlanks(box, o.baseY, o.feet ? 'park' : 'patio');
      const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
      box.minX = o.x - ex; box.maxX = o.x + ex;
      box.minZ = o.z - ez; box.maxZ = o.z + ez;
      box.obb = { cx: o.x, cz: o.z, cs, sn, hx, hz };
    }
    if (o.fixed && o.kind === 'tree') box.fixedTree = o;
    return box;
  };
  for (const part of [landmarks, footballPart]) {
    for (const post of part.made.obstacles || []) allColliders.push(obstacleBox(post));
  }
  // (and the houses' curbside mailboxes, each on its post: houses.js)
  const knockBoxOf = new Map();
  for (const o of [...(details.made.obstacles || []), ...trafficPosts, ...(seatingPart.made.obstacles || [])]) {
    const b = obstacleBox(o);
    knockBoxOf.set(o, b);
    allColliders.push(b);
  }
  // where the player can sit (seats.js): the benches, cafe chairs, picnic benches and bleachers, each with what knocks it over
  const seatObstacles = seatingPart.made.obstacles || [];
  // (Lamp: and the parks' picnic tables (street-details.js), two places on each bench, either side, facing the table:
  // its benches 0.62 m out from its middle and 0.46 m up)
  const picnicSeats = [];
  for (const o of details.made.obstacles || []) {
    if (o.kind !== 'picnic' || o.yaw == null) continue;
    const c = Math.cos(o.yaw), sn = Math.sin(o.yaw);
    for (const lz of [0.62, -0.62]) for (const lx of [-0.45, 0.45]) {
      const x = o.x + lx * c + lz * sn, z = o.z - lx * sn + lz * c;
      picnicSeats.push({ x, z, baseY: o.baseY, y: (o.baseY ?? groundHeight(x, z)) + 0.46, yaw: o.yaw + (lz > 0 ? Math.PI : 0), kind: 'picnic table', ob: o });
    }
  }
  const seatSpots = createSeats({
    benches: (details.made.obstacles || []).filter((o) => o.kind === 'bench' && o.yaw != null),
    // (the ball diamonds' benches give their height over the ground: set on it here)
    // (and the hand-modelled shops' own tables and benches, landmarks.js: Washtenaw Dairy's picnic tables)
    seats: [...(seatingPart.made.seats || []), ...picnicSeats, ...boarding.seats, ...(landmarks.made.seats || []),
      ...(diamondsPart.made?.seats || []).map((s) => ({ ...s, y: groundHeight(s.x, s.z) + s.y }))],
    bleachers: bleachersPart.made.seats || [],
    boxOf: (s) => s.box || knockBoxOf.get(s.ob || (s.of != null ? seatObstacles[s.of] : s)) || null
  });
  log(`[seats] ${seatSpots.count} places to sit`);
  seatingPart.made.bindColliders?.((o) => knockBoxOf.get(o)); // put away out of season and overnight (street-life.js)
  // streamed, the trees near the camera come and go, and their trunks with them (trees.js)
  const lying = new Set();
  const treeField = details.made.treeField;
  if (TIER.stream && treeField?.obstacles) {
    const boxOf = new Map();
    const boxes = (list) => list.map((o) => { const b = obstacleBox(o); boxOf.set(o, b); return b; });
    for (const b of boxes(treeField.obstacles())) allColliders.push(b);
    treeField.onObstacles = (added, removed) => {
      roots?.changed(added);
      roots?.changed(removed);
      if (removed.length) {
        const gone = [];
        for (const o of removed) {
          const b = boxOf.get(o);
          if (b?.knock?.down) {
            b.knock.removed = true;
            lying.delete(b.knock.obstruction);
          }
          gone.push(b);
          boxOf.delete(o);
        }
        removeColliders(gone);
      }
      addColliders(boxes(added));
    };
  }
  // where the sun's shadows aren't drawn, soft shade on the ground under what stands there
  // and along the foot of the buildings (ground-shade.js)
  // (it looks round the view from the first player's collision cells, made below, rather than through every box in town)
  const groundShade = createGroundShade(new THREE.Group(), { colliders: allColliders, peds: trafficSystem.peds,
    near: (x, z, r) => controllerManager.nearColliders(x, z, r) });
  scene.add(groundShade.group);
  // The carts have their own contact shade which follows knockdowns.
  for (const o of cartsPart.made.obstacles || []) allColliders.push(obstacleBox(o));
  // downtown's pay stations and parking meters along the metered curbs, clear of what already stands at the curb:
  // thrown off their bases by the car (parking-meters.js, knockdowns.js)
  const metersPart = await live.keep('parking-meters', () => cityPart((g) => buildParkingMeters(g, { busBays, stops: trafficSystem.busStops, avoid: [
    ...boarding.placed, ...boarding.sites.map(p => ({ x: p.x, z: p.z, r: 2.45 })),
    ...(details.made.obstacles || []), ...trafficPosts, ...(seatingPart.made.obstacles || []), ...(cartsPart.made.obstacles || [])], trees: details.made.streetTrees || [] }), { cull: setupSceneCulling }),
  { inputs: [heights, grid, details, traffic, cartsPart], from: ['js/parking-meters.js', 'js/scene-culling.js', 'js/curb-parking.js', 'js/street-plan.js', 'js/street-sites.js'] });
  log(`[meters] ${metersPart.made.kiosks} pay stations and ${metersPart.made.meters} single meters along ${metersPart.made.runs} metered block faces`);
  for (const o of metersPart.made.obstacles || []) allColliders.push(obstacleBox(o));
  if (mobile) releaseCurbStalls();
  // A wall can deflect a falling pole. Prefer the nearest clear
  // direction, keeping a sliding lamp in front of the bumper.
  const FALL_TRIES = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6];
  function aimPole(dx, dz) {
    const lamp = this.kind === 'lamp', reach = lamp ? this.height + this.travel : 10;
    for (const t of FALL_TRIES) {
      if (lamp && Math.abs(t) > 1.5) break;
      const c = Math.cos(t), s = Math.sin(t), fx = dx * c + dz * s, fz = dz * c - dx * s;
      let clear = true;
      for (let d = 2; d < reach + 2 && clear; d += 2) {
        const l = Math.min(d, reach);
        clear = !controllerManager.solidAt(this.x + fx * l, this.g + 1.5, this.z + fz * l);
      }
      if (clear) return [fx, fz];
    }
    return [dx, dz];
  }
  for (const o of polesPart.made.obstacles || []) {
    o.aim = aimPole;
    allColliders.push(obstacleBox(o));
  }
  // Fit the bike racks along the finished curbs, clear of cars, trees and street furniture.
  const racksPart = await live.keep('bikeRacks', () => cityPart(async (g) => buildBikeRacks(g, { data: await rackData, colliders: allColliders, trees: details.made.streetTrees, paved }), { cull: setupSceneCulling }),
    { inputs: [heights, grid, details, blocks, parkedPart, metersPart, polesPart, rackData], from: ['js/bike-racks.js', 'js/bike-motion.js', 'js/rack-layout.js', 'js/cycle-station.js', 'js/metalwork.js', 'data/bike-racks.json'] });
  for (const c of racksPart.made.obstacles) allColliders.push(c);
  // a hydrant knocked off its main gushes water (hydrant-spray.js)
  const hydrantSpray = createHydrantSpray(scene);
  const skidEffects = createSkidEffects(scene);
  // the sparks off a knocked-down utility pole's power lines, and off steel scraping the road (wire-sparks.js): a car
  // sliding on its side or roof (car-tumble.js), along a guardrail or bottoming out (controllers.js)
  const wireSparks = createWireSparks(scene, { cue: (kind, at, i) => audioSystem?.cue(kind, at, i) });
  tumbleHooks.scrape = wireSparks.scrape;
  tumbleHooks.slam = wireSparks.slam;
  // the car, sport bike or bicycle going into the river and out again (water-splash.js)
  const waterSplash = createWaterSplash(scene, lightingSystem.uNightFactor);
  const gushList = [];
  // the coins out of a parking meter knocked off its base (parking-meters.js)
  const coinSpill = createCoinSpill(scene);
  const METERS = new Set(['meter', 'paystation']);
  const FENCES = new Set(['yardfence', 'chainlink', 'poolfence']);
  const knockdowns = createKnockdowns({
    paved,
    onProp: f => controllerManager.settleProp(f),
    onFall: (it, speed) => {
      log(`[knock] a ${it.kind} went over at ${Math.round(speed * 3.6)} km/h`);
      if (it.kind === 'hydrant') hydrantSpray.start(it.x, it.z);
      if (it.kind === 'cart') cartsPart.made.shade?.invalidate();
      if (it.fly?.bounds) groundShade.invalidate();
      // a meter off its base: a clank, and its coins flung out over the pavement (fewer each time it's hit again)
      if (METERS.has(it.kind)) {
        const f = it.fly, n = Math.round((it.kind === 'paystation' ? 22 : 10) * 0.35 ** (it.spills = (it.spills || 0) + 1) / 0.35);
        audioSystem?.cue('meter', { x: f.x, y: f.y, z: f.z }, it.spills === 1 ? 1 : 0.45);
        if (n > 1) coinSpill.spill(f.x, f.y + 0.2, f.z, it.dx, it.dz, speed, n);
      }
      // a gas pump sheared off its island: the vapour in its line hissing out (no fire)
      if (it.kind === 'pump' && !it.vented) { it.vented = true; audioSystem?.cue('vent', { x: it.x, y: it.g, z: it.z }, 1); }
      // a fence panel splitting off its posts (drafted-yards.js), chain link duller
      if (FENCES.has(it.kind)) audioSystem?.cue('fence', { x: it.x, y: it.g + 0.6, z: it.z }, it.kind === 'chainlink' || it.kind === 'poolfence' ? 0.3 : 1);
      if (it.kind === 'utility') {
        wireSparks.tear(it.x, it.g + 9.6, it.z);
        // the power off along its lines: their streetlights flicker and go dark a while (street-details.js)
        const dark = details.made.blackout?.(it.lines?.(), it);
        if (dark) log(`[knock] ${dark} streetlights out along its lines`);
      }
      // a shelter's other posts go with the one hit: out of the way as it sags (street-details.js)
      for (const o of it.together || []) {
        const b = knockBoxOf.get(o);
        if (b?.knock && !b.knock.down) { b.knock.down = true; b.maxY = -1e6; }
      }
    },
    onLand: (it, spin) => {
      if (it.kind === 'utility') wireSparks.snap(it.x + it.dx * 9.6, it.z + it.dz * 9.6);
      // The bumper hit has already sounded. Use the empty steel
      // housing clank (meter intensity <= .5) where the head lands.
      const lamp = it.kind === 'lamp';
      const metal = lamp || METERS.has(it.kind);
      const dull = it.kind === 'tree' || it.kind === 'net' || FENCES.has(it.kind);
      const at = it.fly || (lamp && (it.log?.arm || it.log)?.points.at(-1)) ||
        { x: it.x + it.dx * it.height * 0.6, y: it.g, z: it.z + it.dz * it.height * 0.6 };
      audioSystem?.cue(metal ? 'meter' : dull ? 'thud' : 'crash', at, metal ? .45 : Math.min(1, .4 + spin * .2));
    },
    // A loose object is solid where it stops. Move its box to the new collision cells.
    onRest: (it, c) => {
      if (it.kind === 'cart') cartsPart.made.shade?.invalidate();
      if (it.fly?.bounds) groundShade.invalidate();
      if (it.kind === 'transformer' && c._at == null) return addColliders([c]);
      for (const cm of colliderManagers) cm.refreshCollider(c);
    },
    onLie: (it) => layDown(it)
  });
  // Reuse the standing tree or pole's entry in the spatial index.
  // Traffic avoids the full length. The player's wheels follow the
  // shaft and crossarm once the bumper has cleared.
  const LIE_KINDS = { tree: 'timber', utility: 'timber', goalpost: 'timber', hoop: 'timber', cycleKiosk: 'timber', lamp: 'timber', signal: 'bump', flagpole: 'bump' };
  function layDown(it) {
    const how = LIE_KINDS[it.kind];
    if (!how || it.removed) return;
    const tree = it.kind === 'tree', timber = how === 'timber';
    const wall = timber && (!it.log || it.log.propped);
    const L = it.log?.reach ?? it.height * (tree ? 0.95 : 1), hz = L / 2;
    const hx = it.log?.width ?? (tree ? Math.max(0.7, it.height * 0.12) : 0.3);
    const mid = hz + (it.log?.travel || 0);
    const cs = it.dz, sn = it.dx, cx = it.x + it.dx * mid, cz = it.z + it.dz * mid;
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    const c = timber ? it.box : {};
    Object.assign(c, { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY: it.g - 1, maxY: it.g + (wall ? 1.8 : .4),
      obb: { cx, cz, hx, hz, cs, sn } });
    if (!timber) {
      // over it, not into it: a jolt as the car's wheels go over (once a crossing), nothing on foot
      const jolted = new WeakSet();
      c.stepOn = (x, z, y, mode) => {
        if (mode !== 'car') return true;
        const dx = x - cx, dz = z - cz, across = Math.abs(dx * cs - dz * sn), along = Math.abs(dx * sn + dz * cs);
        for (const cm of colliderManagers) {
          const car = cm.entities.car;
          if (!car?.position || Math.abs(car.position.x - x) + Math.abs(car.position.z - z) > 1.5) continue;
          if (along > hz + 1.2 || across > 2.2) jolted.delete(car);
          else if (across < 1.2 && !jolted.has(car)) {
            jolted.add(car);
            const hit = Math.min(1, Math.abs(car.speed || 0) / 15);
            car.heaveVel = (car.heaveVel || 0) + 0.8 + hit * 1.6;
            car.pitchVel = (car.pitchVel || 0) + (0.6 + hit * 1.2) * Math.sign(car.speed || 1);
            car.speed *= 0.94;
            audioSystem?.cue('thud', { x, y: it.g, z }, 0.3 + hit * 0.4);
          }
        }
        return true;
      };
    }
    for (const cm of colliderManagers) cm.refreshCollider(c);
    if (it.log?.bars) addColliders(raisedBars(it));
    it.obstruction = { position: { x: cx, y: it.g, z: cz }, heading: Math.atan2(it.dx, it.dz), boxW: hx, boxL: hz };
    lying.add(it.obstruction);
    log(`[knock] a ${it.kind} lies across ${Math.round(L)} m, ${wall ? 'a wall' : timber ? 'a log' : 'a bump'}`);
  }
  // Lamp: Ann Arbor's animals, near the player only; never anyone's obstacle (animals.js)
  const animalsPart = live.keep('animals', () => cityPart((g) => buildAnimals(g, docksPart.made.flowers)), { inputs: [heights, details, docksPart], from: ['js/animals.js', 'js/monarchs.js', 'js/monarch-rig.js', 'js/utility-poles.js', 'js/animal-models.js', 'js/animal-birds.js', 'js/bird-steps.js', 'js/campus-grounds.js', 'js/river-birds.js', 'js/city-birds.js', 'js/bird-flight.js', 'js/bird-plumage.js', 'js/bird-habitats.js', 'js/bark.js', 'js/bird-months.js', 'js/deer.js'] });
  // the rooms behind the shopfronts' glass, near the player: furniture and people (shop-interiors.js)
  const shopRoomsPart = live.keep('shopRooms', () => cityPart((g) => createShopInteriors(g)), { inputs: [blocks], from: ['js/shop-interiors.js', 'js/shop-mirror.js', 'js/shop-light.js', 'js/reflected-traffic.js', 'js/mirror-traffic.js', 'js/street-reflections.js', 'js/shop-holiday.js', 'js/shop-kits.js', 'js/shop-kits-b.js', 'js/shop-kits-c.js', 'js/shop-kit-core.js', 'js/shop-types.js'] });
  // the shops walked into on foot (more-landmarks.js: Washtenaw Dairy, the farm stop on W Liberty): their doors, and
  // their furniture in full only near the player
  const walkInsPart = live.keep('walkIns', () => cityPart((g) => buildWalkIns(g, landmarks.made.walkIns, landmarks.made.covered)), { inputs: [landmarks], from: ['js/more-landmarks.js', 'js/counter-staff.js', 'js/dairy-service.js', 'js/dairy-cone.js',
    'js/campus-arrivals.js', 'js/indoor-walk.js', 'js/shop-visits.js', 'js/shop-aisle.js', 'js/coffee-service.js', 'js/coffee-order.js', 'js/argus-market.js', 'js/market-bag.js',
    'js/dairy-dog.js', 'js/dairy-checkout.js', 'js/seat-departure.js', 'js/takeaway.js'] });
  // the rental scooters where they really stand (scooters.js)
  const scootersPart = live.keep('scooters', () => cityPart((g) => createScooters(g, paved, walkInsPart.made.footprints)), { inputs: [heights, walkInsPart],
    from: ['js/scooters.js', 'js/lawn-patches.js', 'js/wheel-support.js', 'js/axle-contact.js', 'js/motorcycles.js', 'js/live-feeds.js', 'data/scooters-sample.json'] });
  const parts = [rigsPart, specialsPart, shopRoomsPart, walkInsPart, grid, bandShellPart, restroomsPart, draftedPart, cascadesPart, riverPeoplePart, animalsPart, outskirtsPart, landmarks, blocks, details, traffic, highway, arterial, farCityPart, roadPaint, controlsPart, pedSignalsPart, midblockPart, signsPart, railPart, parkedPart, snowBanksPart, launchesPart, liveryPart, roadWorkPart, potholesPart, humpsPart, cartsPart, metersPart, planesPart, scootersPart, racksPart, poolsPart, seatingPart, diamondsPart, footballPart, bleachersPart, roundaboutsPart, barriersPart, docksPart, skatePart, mtbPart, b2bPart, bikeRoutesPart, parkingPart, airportPart, moonPart, starsPart, helipadsPart, brickPart, polesPart];
  pack = null; // the static city is complete, release its packing workspace
  for (const part of parts) {
    scene.add(part.group);
    cullAlso(part.culled);
  }
  // What a part hooks on its scene's renders is on its group, which three.js never calls (the trees follow the view
  // camera for their level of detail, trees.js): the scene calls it for each part.
  // the houses near the player, on a phone (houses.js streamHouses)
  const houseStream = blocks.group.getObjectByName('AnnArborHouses')?.userData.stream;
  // the curbside mailboxes of the houses built near the player, solid and knocked over while their houses are here
  // (none where a street tree, a pole, a sign or a hydrant already stands on the tree lawn: that one's left out)
  const postsOf = new Map();
  // Query the live collider cells. A separate snapshot of the trunks kept
  // the starting squares alive through their pose callbacks and missed new trees.
  const crowded = (x, z) => {
    for (const c of controllerManager.nearColliders(x, z, 2, false)) {
      const o = c.knock;
      if (!c.thin || !o || o.kind === 'postbox') continue;
      if (Math.hypot(o.x - x, o.z - z) < (o.r || 0.2) + 1.1) return true;
    }
    return false;
  };
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  // Lamp: and only where the map has a tree lawn, grass between the curb and the sidewalk (the yards' lawns, yards.js):
  // where the sidewalk runs to the curb, or the map doesn't say, there's none. Each yard square's lawns read once.
  // (the last 12 squares read kept, the least lately asked for let go: kept for every square driven through, a long
  // drive held the whole town's outlines)
  const lawnSquares = new Map();
  const lawnsOf = (key) => {
    const had = lawnSquares.get(key);
    if (had) { lawnSquares.delete(key); lawnSquares.set(key, had); return had; }
    if (lawnSquares.size >= 12) lawnSquares.delete(lawnSquares.keys().next().value);
    if (!lawnSquares.has(key)) lawnSquares.set(key, squareYards(key).then(({ lawns, driveways }) => {
      return { lawns: lawns.map(yardBounds), paved: driveways.map(yardBounds) };
    }).catch(() => ({ lawns: [], paved: [] })));
    return lawnSquares.get(key);
  };
  const blades = createLawnBlades(scene, lawnsOf, streetFurniture?.courts, onAirfield, pavilions.sites.concat(landings, gasCanopies, marketAprons), roots?.pressure, walkInsPart.made.footprints);
  const shoeContacts = createShoeContacts(scene, blades);
  // where on the tree lawn it stands: from the curb in toward the house (yaw faces the street) to the grass's near
  // edge, if that's within a metre and a half (any further is a front yard's, behind the sidewalk), and a little in
  // from it, with a hand's breadth of grass all round its foot; or null, where there's no tree lawn
  const onTreeLawn = async (p) => {
    const { lawns, paved } = await lawnsOf(Math.floor(p.x / 500) * 100000 + Math.floor(p.z / 500));
    const nx = Math.sin(p.yaw), nz = Math.cos(p.yaw);
    const grass = (x, z) => inAnyYard(lawns, x, z) && !inAnyYard(paved, x, z);
    for (let d = -0.4; d <= 1.5; d += 0.1) {
      if (!grass(p.x - nx * d, p.z - nz * d)) continue;
      const x = p.x - nx * (d + 0.35), z = p.z - nz * (d + 0.35);
      const ok = [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => grass(x + nx * a + nz * b, z + nz * a - nx * b));
      return ok ? { x, z } : null;
    }
    return null;
  };
  // one instance's matrix set, where the scene's culling drew it if it moved it into a chunk (scene-culling.js)
  const setAt = (mesh, i, matrix) => {
    const [m, j] = mesh.userData.movedTo?.[i] || [mesh, i];
    m.setMatrixAt(j, matrix);
    m.instanceMatrix.needsUpdate = true;
  };
  const getAt = (mesh, i) => {
    const [m, j] = mesh.userData.movedTo?.[i] || [mesh, i];
    const out = new THREE.Matrix4();
    m.getMatrixAt(j, out);
    return out;
  };
  const housePosts = async (made, on) => {
    if (on && made.userData.shopMounts) signsPart.made.attachHomes?.(made);
    // (its porches, stoops and steps while they're here: solid to a car, and walked up and stood on: houses.js)
    const solids = made.userData.entrySolids;
    roots?.changed(solids);
    gardens?.changed();
    if (solids?.length) { (on ? addColliders : removeColliders)(solids); setEntrySolids(solids, on); }
    const mb = made.userData.mailboxes;
    if (!mb) return;
    if (!on) { removeColliders(postsOf.get(made) || []); postsOf.delete(made); return; }
    postsOf.set(made, []);
    // (none shown until it's known where they stand)
    const placed = mb.sites.map((p) => getAt(p.mesh, p.i));
    mb.sites.forEach((p) => setAt(p.mesh, p.i, hidden));
    // (where a street tree, a pole or a hydrant stands at its spot, a step or two along the curb either way, clear of it)
    const clearSpot = async (p) => {
      const ax = Math.cos(p.yaw), az = -Math.sin(p.yaw);
      for (const t of [0, 1.3, -1.3, 2.6, -2.6]) {
        const at = await onTreeLawn({ x: p.x + ax * t, z: p.z + az * t, yaw: p.yaw });
        if (at && !crowded(at.x, at.z)) return at;
      }
      return null;
    };
    const lawn = await Promise.all(mb.sites.map(clearSpot));
    if (!postsOf.has(made)) return; // (its houses let go meanwhile)
    const list = [];
    mb.sites.forEach((p, i) => {
      const at = lawn[i];
      if (!at) return;
      setAt(p.mesh, p.i, placed[i].setPosition(at.x, groundHeight(at.x, at.z) + LIFT.lawn, at.z));
      list.push(obstacleBox({ x: at.x, z: at.z, r: 0.14, kind: 'postbox', height: 1.2, parts: [p.mesh, p.i] }));
    });
    // (and the mailboxes' bounds found again where they now stand: taken while all were hidden, at the origin with no
    // size, the renderer would think them out of view and draw none. Their geometry keeps its arrays: houses.js)
    for (const mesh of mb.meshes) mesh.boundingSphere = mesh.boundingBox = null;
    postsOf.set(made, list);
    addColliders(list);
  };
  // the fences and hedges between the houses' yards, found in the LiDAR along the lot lines (yard-fences.js): streamed
  // by square with the houses, each panel solid while its square is here and knocked over by a fast car
  const yardFences = await createYardFences(scene, groundStreamCenter());
  yardFences.onColliders = (added, removed) => {
    if (removed.length) removeColliders(removed);
    if (added.length) addColliders(added);
  };
  for (const made of yardFences.built.values()) addColliders(made.colliders);
  // Lamp: snow lies where it really lies today (snow-cover.js), on what stands still: moving traffic, people, the
  // river and the sky stay as they are
  // Include the snow path in the normal shader warm-up. Replacing even a
  // handful of visible materials at play time can block a frame for a second.
  // (a pool's coping, deck and chairs too, but not what's under its water or floats on it: the water's left open, as
  // nothing says which pools are covered)
  // During a thaw, follow the feed's hourly depth even in a long drive.
  let snowCover = 0, refreshSledding, liveSnow = 0;
  function showSnow(cover) {
    cityUniforms.uSnow.value = snowCover = cover;
    snowBanks.show(cover);
    refreshSledding?.();
  }
  {
    poolsPart.group.traverse((o) => { if (o.isMesh && /^(Pool floor|Pool walls|Lane ropes)/.test(o.name)) for (const m of [o.material].flat()) m.userData.snow = 0; });
    const ground = streamedMaterials();
    for (const part of [grid, bandShellPart, restroomsPart, outskirtsPart, landmarks, blocks, details, controlsPart, pedSignalsPart, signsPart, railPart, parkedPart, roadWorkPart, potholesPart, scootersPart, racksPart, metersPart, seatingPart, poolsPart, diamondsPart, footballPart, bleachersPart, docksPart, skatePart, mtbPart, b2bPart, brickPart, parkingPart, airportPart]) dressForSnow(part.group, ground);
  }
  const coverWithSnow = () => loadSnowCover(false).then(cover => {
    if (cover == null) return;
    liveSnow = cover;
    if (calendarTime() == null) showSnow(cover);
  });
  coverWithSnow();
  // Ann Arbor's date, checked about once a minute by the clock and as the page is shown again (a session left running
  // past midnight, or a Mac woken the next day): when it turns over, the moon takes tonight's phase and the snow
  // today's depth in place. The day's curb carts and road closures are built into the city (its traffic routes round
  // the closures), so when they'd be different now a notice says a reload brings today's.
  const annArborDate = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Detroit' });
  const weatherHour = () => Math.floor(Date.now() / 3600000);
  const dateWatch = { day: annArborDate(), hour: weatherHour(), checkedAt: performance.now(), toldStale: false };
  const closureKey = (list) => (list || []).map((c) => `${c.street}|${c.project}|${c.dates}|${c.point || ''}`).sort().join(';');
  const builtClosures = closuresReady.then(closureKey);
  function watchDate(force = false) {
    const now = performance.now();
    if (!force && now - dateWatch.checkedAt < 60e3) return;
    dateWatch.checkedAt = now;
    const day = annArborDate(), hour = weatherHour();
    if (day !== dateWatch.day || (liveSnow > 0 && hour !== dateWatch.hour)) coverWithSnow().catch(() => {});
    dateWatch.hour = hour;
    if (day === dateWatch.day) return;
    log(`[date] ${dateWatch.day} → ${day} in Ann Arbor: the moon, the snow and the day's carts and closures looked at again`);
    dateWatch.day = day;
    if (calendarTime() == null) refreshWorldDate();
    const cartsStale = (cartsPart.made.day || null) !== cartDay(cartData);
    Promise.all([builtClosures, loadCityClosures().catch(() => null)]).then(([was, list]) => {
      const closuresStale = list != null && closureKey(list) !== was;
      if (!(cartsStale || closuresStale) || dateWatch.toldStale) return;
      dateWatch.toldStale = true;
      const what = cartsStale && closuresStale ? 'carts and road closures' : cartsStale ? 'curb carts' : 'road closures';
      // (only logged: the player isn't told; the next time the game opens has them)
      log(`[date] today's ${what} differ from the ones built: a reload brings them`);
    });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) watchDate(true); });
  const partHooks = parts.map((part) => part.group).filter((g) => g.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender);
  scene.onBeforeRender = (...args) => { for (const g of partHooks) g.onBeforeRender(...args); };
  markInit('ground');

  // 4. Initialize Third-Person Controllers (Person, Car, Cyclist, Helicopter) & Multi-Camera System
  await showLoadingStage('Preparing player, vehicles and controls...');
  // each box's place in the list, so one let go is found without a search (removeColliders)
  const dogParks = buildDogParks(scene, allColliders);
  allColliders.forEach((c, i) => { c._at = i; });
  const controllerManager = new ThirdPersonControllerManager(scene, allColliders);
  controllerManager.traffic = trafficSystem;
  // These objects normally stream around the camera. A teleport must
  // see the destination's solids before selecting a free position.
  controllerManager.prepareArrival = (x, z) => {
    parkedCars.prepareArrival(x, z);
    treeField?.prepareArrival?.(x, z);
    yardFences.prime(x, z, 24);
  };
  const avatars = new AvatarProfiles(undefined, random);
  controllerManager.agilityTop = dogParks.top;
  colliderManagers.push(controllerManager);
  const houseGroup = blocks.group.getObjectByName('AnnArborHouses');
  if (houseStream) {
    for (const made of houseStream.built.values()) housePosts(made, true);
    houseStream.onPosts = housePosts;
  } else if (houseGroup) housePosts(houseGroup, true);
  controllerManager.knockdowns = knockdowns;
  controllerManager.wireSparks = wireSparks;
  // a wall the car's driven hard into: its pieces thrown back out (wall-debris.js), and the crack of it, a wood wall
  // splintering and a brick one crunching, over the crash itself (controllers.js smashWall)
  const wallDebris = createWallDebris(scene, { ground: (x, z, y) => controllerManager.getGroundHeight(x, z, 'car', y) });
  controllerManager.wallDebris = wallDebris;
  controllerManager.skidEffects = skidEffects;
  parkedCars.onCrash = (hit, closing, a, b) => {
    controllerManager.smashCars(hit, b.g + b.y + 0.56, closing, a.hex, b);
    trafficSystem.spawnCollisionSparks(hit.x, 0.56, hit.z, hit.nx, hit.nz, closing, true);
  };
  controllerManager.onWallSmash = (at, strength, brick, speed = 0) => {
    audioSystem.cue(brick ? 'thud' : 'fence', at, 0.6 + strength * 0.4);
    // The collision voice already carries the metal, bass and glass at
    // high speed. Fade the second crunch out as that voice takes over.
    const crunch = 1 - Math.min(1, Math.max(0, (speed - 24) / 30));
    if (crunch) audioSystem.cue('crash', at, (0.7 + strength * 0.3) * crunch);
  };
  controllerManager.parkedCars = parkedCars;
  const settleParked = p => controllerManager.settleParked(p);
  // the cruisers chasing the player see what the player's car does: the things in their way off the road, and the ground
  // (ramps, kerbs, the stadium's stands) to drive up and fly off (traffic.js pursuit)
  trafficSystem.setColliderQuery?.((x, z, r) => controllerManager.nearColliders(x, z, r));
  trafficSystem.setGroundQuery?.((x, z, y) => controllerManager.getGroundHeight(x, z, 'car', y));
  // the Christmas trees a hard hit throws off cars' roofs (holidays.js)
  const flyingTrees = controllerManager.flyingTrees = createFlyingTrees(scene, groundHeight, (x, y, z) => controllerManager.solidAt(x, y, z));
  controllerManager.kayakLaunches = kayakLaunches;
  // what parked cars carry thrown off them in a crash, to lie where it lands; a kayak afloat on the river is one more
  // to get into and paddle (car-cargo.js, kayak-launches.js adopt)
  // (one come down in a pool floats there as it is, not one of the river's)
  const inPool = (x, z) => { const P = poolsPart.made; return !!(P?.wet ? P.wet(x, z) : P?.at?.(x, z)); };
  const looseCargo = createLooseCargo(scene, { onFloat: (x, z, yaw, hex) => !inPool(x, z) && kayakLaunches.adopt?.(x, z, yaw, hex) });
  parkedCars.onCargo = (kind, cargo, hex, mat, vx, vy, vz) => looseCargo.toss(kind, cargo, hex, mat, vx, vy, vz);
  controllerManager.looseCargo = looseCargo;
  parkedCars.near = (x, z, r) => controllerManager.nearColliders(x, z, r);
  // the parked cars driven off by someone who walks up and gets in, and traffic pulling in to park (parked-life.js): their
  // paths kept off the buildings, and the posts and trees round them
  const gameDays = createGameDays(scene, seatSpots, trafficSystem);
  const gatherings = [walkInsPart.made, landmarks.made.market, gameDays, santaCon, tailgates];
  const parkedLifeGroup = new THREE.Group();
  parkedLifeGroup.name = 'ParkedLife';
  scene.add(parkedLifeGroup);
  const parkedLife = createParkedLife(parkedLifeGroup, { parked: parkedCars, traffic: trafficSystem,
    blockedAt: (x, z) => controllerManager.solidAt(x, groundHeight(x, z) + 1, z) || controllerManager.nearColliders(x, z, 0.3).some((k) => !k.parked && !k.knock && !k.onHit
      && k.maxX - k.minX < 2 && k.maxZ - k.minZ < 2 && (k.maxY ?? 9) - (k.minY ?? 0) > 0.6 && x > k.minX - 0.1 && x < k.maxX + 0.1 && z > k.minZ - 0.1 && z < k.maxZ + 0.1),
    playerAt: () => controllerManager.getActiveEntity()?.position, player: trafficSystem.playerBody, onHit: trafficSystem.walkerHit,
    onOpen: at => audioSystem.carDoor(at, 'open'),
    onShut: at => audioSystem.carDoor(at, 'shut') });
  controllerManager.livery = liveryPart.made;
  controllerManager.riverPeople = riverPeoplePart.made;
  controllerManager.docks = docksPart.made;
  controllerManager.truckRigs = truckRigs;
  const _slungAt = { x: 0, y: 0, z: 0 };
  // a trailer unhitched (trailers.js): its boxes among the city's
  Object.assign(truckRigs.hooks, { add: addColliders, remove: removeColliders, clear: (x, z, r, y) => controllerManager.clearSpot(x, z, r, y),
    // a trailer slung into a car: the bang of it
    hit: (x, y, z, closing) => { _slungAt.x = x; _slungAt.y = y; _slungAt.z = z; audioSystem.cue('crash', _slungAt, Math.min(1, 0.4 + closing * 0.08)); log(`[rigs] a slung trailer ran into a car at ${closing.toFixed(1)} m/s`); } });
  controllerManager.seats = seatSpots;
  controllerManager.skatePark = skatePart.made;
  controllerManager.bleachers = bleachersPart.made;
  // The top beneath someone on foot, from the same streamed
  // porches and shop thresholds as the visible stairs.
  controllerManager.houseSteps = cityBlocks.shopStep
    ? (x, z, y) => Math.max(entryTop(x, z, y), cityBlocks.shopStep(x, z, y)) : entryTop;
  controllerManager.onHouseStair = onEntryStair;
  const trailSteps = bikeRoutesPart.made.steps;
  controllerManager.stairAt = (x, z, y) => walkInsPart.made.stairAt(x, z, y) ?? trailSteps.at(x, z) ?? entryStair(x, z, y);
  controllerManager.entryWheel = (x, z, ux, uz, r, limit) =>
    Math.max(trailSteps.wheel(x, z, ux, uz, r), entryWheel(x, z, ux, uz, r, limit));
  controllerManager.paved = paved;
  controllerManager.pavilionTop = (x, z, h) => Math.max(streetDetails.pavilionTop(x, z, h), boarding.top(x, z));
  controllerManager.mtbTrails = mtbPart.made;
  controllerManager.bikeRoutes = bikeRoutesPart.made;
  trafficSystem.setBikeRoutes(bikeRoutesPart.made);
  controllerManager.parking = parkingPart.made;
  controllerManager.walkIns = walkInsPart.made;
  walkInsPart.made.setShopWalks(trafficSystem.shopWalks, controllerManager);
  setSitSpots(seatSpots, controllerManager);
  trafficSystem.setArcade(walkInsPart.made.arcade);
  controllerManager.bikeRacks = racksPart.made;
  racksPart.made.confine = f => controllerManager.confineLoose(f);
  controllerManager.pools = poolsPart.made;
  controllerManager.scooters = scootersPart.made;
  controllerManager.airport = airportPart.made;
  // (its fuel truck's and tugs' boxes among the town's, as they're driven off and left: airport.js placeGround)
  Object.assign(airportPart.made.hooks, { add: addColliders, remove: removeColliders });
  // the player's flying machine is a helicopter or the plane they took last (airport.js dress)
  airportPart.made.dress(controllerManager.entities.helicopter);
  controllerManager.roadWork = roadWork;
  controllerManager.snowBanks = snowBanks; // (snow-banks.js: the plowed heaps, driven up like ramps)
  specials.dress?.(roadWork.material); // (the parked snowplows' trucks in its material, as a driven one's is)
  controllerManager.specials = specials;
  specials.rigs = truckRigs; // (the rollbacks at the curb, taken as the specials are)
  // the playgrounds' wave slides and decks, driven up like ramps (playgrounds.js)
  controllerManager.playTop = (x,z,h) => Math.max(cityGrid.playTop(x,z,h),landmarks.made.burns.top(x,z,h),landmarks.made.buhr.top(x,z,h),landmarks.made.bandemer.top(x,z,h));
  controllerManager.playView = cityGrid.playView || null;
  // and their swings, sat on and pumped (playgrounds.js swings, controllers.js boardSwing)
  controllerManager.swings = cityGrid.swings || null;
  controllerManager.potholes = potholes;
  controllerManager.speedHumps = humpsPart.made;
  controllerManager.railways = railways;
  // the maize sports car, or the black Forester it was before (an older save's own car)
  // (the maize sports car was the player's own before the supercar: a game saved with it comes back in the supercar)
  const isOwnLook = (look) => ((look.kind === 'supercar' || look.kind === 'sports') && look.hex === 0xffcb05) || (look.kind === 'wagon' && look.hex === 0x16181b);
  // The cars taken from parking spots and left in them in earlier plays (a part kept over a change has them still)
  // (a save that can't be played again, from a version that kept them otherwise, is forgotten rather than stopping the start)
  if (!parkedCars.history.length) {
    try {
      addColliders(parkedCars.replay(load('parkedSwaps')));
    } catch (error) {
      log(`[parked] the cars swapped in an earlier play couldn't be put back: ${error?.message || error}`);
      parkedCars.history.length = 0;
      parkedCars.reset?.();
      save('parkedSwaps', []);
    }
  }
  if (parkedCars.history.length) for (const c of parkedCars.colliders) {
    const p = c.parked;
    if (p && !p.gone && !p.deck) racksPart.made.reserve(p.kind, p.x, p.z);
  }
  // Where each way of getting around starts, a view of the city at each (heading 0 faces south, PI north)
  const SCENIC_STARTS = {
    // on the Diag, looking up Ingalls Mall to Burton Tower and Hill Auditorium
    person: { x: 845, z: 242, heading: Math.atan2(797 - 845, 23 - 242) },
    // Main St at William, in the northbound lane, looking up downtown's shopfronts
    car: { x: -23, z: 228, heading: Math.atan2(14.8, -378) },
    // At Gallup, leave the touring bike on the grass beside the trail,
    // clear of both riding lanes and the teleport landing. Face down
    // the straight so the first few pedal strokes roll onto the path.
    cyclist: { x: 3892.15, z: 511.51, heading: -1.89 },
    // in a helicopter on the airport's apron, in the row by the FBO (airport.js; `atAirport` takes the middle one)
    helicopter: { x: 130, z: 6075, heading: 0.15, atAirport: 1, face: { x: -29, z: 1529 } },
    // in the Argo Cascades' channel just above its first drop, facing down it (cascades.js)
    kayak: { ...CASCADE_START }
  };

  // Fly's start: the player's flying machine is that parked helicopter (its spot stands empty while it's theirs, and a
  // plane taken before goes back to its own spot), at rest on the apron
  // (at rest on the apron's pavement, laid over the lawn there: airport.js PAVE, as controllers.js helicopterFloor has it)
  const restingHeight = (x, z) => groundHeight(x, z) + (onAirfield(x, z) ? PAVE : 0) + 0.25;
  function startInHelicopter(s) {
    const h = controllerManager.entities.helicopter;
    const at = airportPart.made.take(s.atAirport);
    airportPart.made.dress(h, 'helicopter');
    controllerManager.teleportActiveTo(at.x, at.z, s.face ? Math.atan2(s.face.x - at.x, s.face.z - at.z) : at.heading, restingHeight(at.x, at.z));
    h.position.set(at.x, restingHeight(at.x, at.z), at.z);
    // turned to face the Big House, far off up State St
    h.heading = s.face ? Math.atan2(s.face.x - at.x, s.face.z - at.z) : at.heading;
    h.speed = h.verticalSpeed = h.pitchAngle = h.rollAngle = 0;
    h.mesh.position.copy(h.position);
    h.mesh.rotation.y = h.heading;
    log('[airport] Fly starts in the parked helicopter by the FBO');
  }
  // Reuse teleport placement so saved players return at rest, close to their last positions.
  // A kept place is where it was left: the others there (the person beside their car, or in it) don't push it aside
  // as they would a teleport's arrival (they're set out of the way, far below, while it's placed)
  function restorePlace(mode, p) {
    const cm = controllerManager;
    // (a train the player has is where its line has it, the car with it: controllers.js seatInTrain)
    if (mode === 'car' && cm.entities.car.train) return;
    const others = Object.values(cm.entities).filter((e) => e !== cm.entities[mode]);
    const ys = others.map((e) => e.position.y);
    for (const e of others) e.position.y = -1e6;
    cm.setMode(mode);
    cm.teleportActiveTo(p.x, p.z, p.heading, p.y);
    others.forEach((e, i) => { e.position.y = ys[i]; });
  }
  try {
    // Kept with Lamp's save(), which the preview keeps to one play, so every preview starts in the same place.
    const saved = savedPlayer;
    if (saved?.version !== 2) {
      // a first play: each of them waiting at its own start, the player in the car on Main St
      for (const [mode, s] of Object.entries(SCENIC_STARTS)) {
        if (!controllerManager.entities[mode]) continue;
        controllerManager.setMode(mode);
        if (s.atAirport != null) startInHelicopter(s); else controllerManager.teleportActiveTo(s.x, s.z, s.heading, s.above ? groundHeight(s.x, s.z) + s.above : null);
        // the kayak faces the cascades' channel, not the way the pond's water would turn it
        if (mode === 'kayak') { const k = controllerManager.entities.kayak; k.heading = s.heading; k.mesh.rotation.y = s.heading; }
      }
      controllerManager.setMode('car');
    }
    if (saved?.version === 2) {
      avatars.restoreGuest(saved.guestAvatar);
      // A bicycle can be saved between two stands where a sedan
      // would not fit. Restore its footprint before teleporting.
      const cycle = saved.carLook?.kind === 'bicycle' || saved.carLook?.kind === 'ebike';
      const fitFirst = cycle || saved.carLook?.kind === 'bmx' || saved.carLook?.kind === 'superbike';
      if (fitFirst) controllerManager.restyleCar(saved.carLook);
      for (const mode of Object.keys(controllerManager.entities)) {
        const p = saved.entities?.[mode];
        if (!p || ![p.x, p.y, p.z, p.heading].every(Number.isFinite)) continue;
        restorePlace(mode, p);
      }
      controllerManager.resumeMode(Object.hasOwn(controllerManager.entities, saved.activeMode) ? saved.activeMode : 'car');
      // the car the player drives (one taken from a parking spot or traffic), and whether they're in something
      // (a train: the one they had, back where it stood on its line, theirs again; a line without it leaves them their
      // own car there)
      if (saved.carLook?.kind === 'train') { if (!controllerManager.resumeTrain(saved.carLook)) log('[rail] the train the player had is not on its line'); }
      else if (cycle) {
        const p = controllerManager.entities.car.position;
        if (p.y < groundHeight(p.x, p.z) + 2) racksPart.made.reserve(saved.carLook.kind, p.x, p.z, true);
      } else if (saved.carLook && !fitFirst && !isOwnLook(saved.carLook)) controllerManager.restyleCar(saved.carLook);
      // the machine they drove off in is no longer at its dig
      const sc = saved.entities?.car;
      // airstairs, the fuel truck or a tug driven and left standing are the airport's, the player's car hidden; while
      // driven, the player's (and one still held with the player out of it stands where they got out)
      if (GROUND_KINDS.has(controllerManager.entities.car.machine)) {
        if (saved.activeMode === 'car') { if (!airportPart.made.groundHeld) retakeGround(); }
        else if (airportPart.made.groundHeld) parkGround();
      }
      // (a snowplow, a tow truck or a trail buggy: special-vehicles.js)
      else if (controllerManager.entities.car.special && sc) { specials.claim(saved.carLook, sc.x, sc.z); dropColliderCells(); }
      else if (controllerManager.entities.car.machine && sc && !roadWork.held) roadWork.claim(saved.carLook.kind, sc.x, sc.z);
      // and the semi they drove off a dock is no longer there
      else if (controllerManager.entities.car.rig === 'semi' && sc) truckRigs.claim(saved.carLook, sc.x, sc.z);
      if (saved.activeMode !== 'person' && Object.hasOwn(controllerManager.entities, saved.activeMode)) {
        controllerManager.entities.person.riding = saved.activeMode;
        controllerManager.entities[saved.activeMode].leftEmpty = false;
      }
      for (const mode of saved.leftEmpty || []) if (controllerManager.entities[mode]) controllerManager.entities[mode].leftEmpty = true;
      // a boat taken from the Gallup Park livery is still the player's, and its spot there still empty
      controllerManager.dressBoat(saved.boat, saved.boatHex);
      // (one beached is where it was left, not back in the water)
      const ks = saved.entities?.kayak;
      if (saved.boatAshore && saved.boat === 'motorboat' && ks) {
        const k = controllerManager.entities.kayak;
        k.position.set(ks.x, ks.y, ks.z);
        k.heading = ks.heading;
        k.beached = true;
        k.mesh.position.copy(k.position);
        k.mesh.rotation.y = k.heading;
        k.tiltPivot.rotation.z = -0.13;
      }
      if (saved.liveryTaken >= 0) liveryPart.made.take(saved.liveryTaken, true);
      if (saved.docksTaken >= 0) docksPart.made.take(saved.docksTaken);
      if (saved.launchesTaken >= 0) kayakLaunches.take(saved.launchesTaken);
      // (and a kayaker or tuber whose boat the player took over is still off the river)
      if (saved.riverTaken >= 0) riverPeoplePart.made.take?.(saved.riverTaken);
    }
  } catch { /* Missing or unavailable storage does not prevent playing. */ }

  // A dog walk is transient. Both a reload and a live edit return to
  // the player waiting where the walk began, even during a ride.
  function savedMode(entities) {
    const walk = controllerManager.dog?.walk;
    if (walk) entities.person = { x:walk.x, y:walk.y, z:walk.z, heading:walk.heading, speed:0 };
    return walk || controllerManager.activeMode === 'dog' ? 'person' : controllerManager.activeMode;
  }

  function savePlayerState() {
    try {
      // one sitting down is kept where they stood to sit
      const entities = Object.fromEntries(Object.entries(controllerManager.entities).map(([mode, entity]) => [mode, entity.sitting || entity.swing ? {
        ...(entity.sitting || entity.swing).from, heading: entity.heading
      } : {
        x: entity.position.x, y: entity.position.y, z: entity.position.z, heading: entity.heading
      }]));
      const leftEmpty = Object.keys(controllerManager.entities).filter((mode) => controllerManager.entities[mode].leftEmpty);
      save('player', { version: 2, activeMode: savedMode(entities), entities, carLook: controllerManager.carLook, leftEmpty,
        guestAvatar: avatars.guest?.guestId,
        boat: controllerManager.entities.kayak.boat, boatHex: controllerManager.entities.kayak.boatHex,
        boatAshore: controllerManager.entities.kayak.beached || undefined, liveryTaken: liveryPart.made.taken, docksTaken: docksPart.made.taken,
        launchesTaken: kayakLaunches.taken, riverTaken: riverPeoplePart.made.taken });
      save('parkedSwaps', parkedCars.history);
    } catch { /* Storage may be disabled or full. */ }
  }

  const keptCamera = live.keep('camera', () => CameraSystem.makeCamera());
  // a camera that once followed a broken position keeps it: start it again rather than draw nothing
  if (![keptCamera.position.x, keptCamera.position.y, keptCamera.position.z, keptCamera.quaternion.w].every(Number.isFinite)) {
    keptCamera.position.set(0, 50, 100); keptCamera.quaternion.identity(); keptCamera.updateMatrixWorld(true);
  }
  // a camera kept from an earlier run takes this tier's reach
  if (keptCamera.far !== (TIER.far || 60000)) { keptCamera.far = TIER.far || 60000; keptCamera.updateProjectionMatrix(); }
  const cameraSystem = new CameraSystem(renderer.domElement, controllerManager, keptCamera);
  const dog = new PlayerDog({ scene, cm: controllerManager, traffic: trafficSystem, camera: cameraSystem,
    rideMaterial: dogParks.hardwareMaterial,
    animals: animalsPart.made, findScent: nearestDogScent,
    select: selectMode, notice: showNotice, sound: (kind, at, strength, breed) => audioSystem.dog?.(kind, at, strength, breed) });
  // golf on the courses: from a tee on foot, Play golf (golf-play.js)
  dog.hasContacts = !!shoeContacts && !shoeContacts.marksOnly;
  const courts = tennisCourts(streetFurniture?.courts || []);
  if (courts.length) {
    controllerManager.tennisTop = tennisSurface(courts);
    dog.fetch.strays = new CourtBalls(scene,courts,dog.fetch);
  }
  dog.games = new ParkGames(scene,dog,courts,diamondsPart.made.diamonds || []);
  const discGolf = new DiscGolf({ scene, cm: controllerManager, cameraSystem,
    catchSound: (disc, level) => audioSystem.basket(disc, level),
    soundOn: () => audioSystem.enabled, onChange: () => watchAction(controllerManager.activeMode, true) });
  const golf = new GolfPlay({ scene, cm: controllerManager, cameraSystem, notice: (t, secs) => showNotice(t, secs),
    soundOn: () => audioSystem.enabled, onChange: () => { getInWords = getInNow(); renderControlHints(controllerManager.activeMode); touchControls.setGetOutWords(getInWords || 'Get in'); } });
  // fishing at the town's fishing spots: from one on foot, Fish (fishing-play.js)
  const fishing = new FishingPlay({ scene, cm: controllerManager, cameraSystem, notice: (t, secs) => showNotice(t, secs), splash: waterSplash,
    soundOn: () => audioSystem.enabled, onChange: () => { getInWords = getInNow(); renderControlHints(controllerManager.activeMode); touchControls.setGetOutWords(getInWords || 'Get in'); } });
  // Hook Game, the ring on a string on Blank Slate Creamery's porch: from beside its post on foot, Play Hook Game (hook-game.js)
  const hookGame = new HookGame({ scene, cm: controllerManager, cameraSystem, notice: (t, secs) => showNotice(t, secs),
    soundOn: () => audioSystem.enabled, onChange: () => { getInWords = getInNow(); renderControlHints(controllerManager.activeMode); touchControls.setGetOutWords(getInWords || 'Get in'); } });
  controllerManager.creameryPorch = hookGame;
  addColliders(hookGame.colliders);
  const paintedRock = new PaintedRock(scene);
  addColliders(paintedRock.colliders);
  const sledding = new Sledding({ scene, cm: controllerManager, cameraSystem, skids: skidEffects,
    onChange() {
      getInWords = getInNow();
      renderControlHints(controllerManager.activeMode);
      touchControls.setMode(controllerManager.activeMode);
      touchControls.setGetOutWords(controllerManager.activeMode === 'dog' ? getInWords : getInWords || 'Get in');
    } });
  // on the maps as a red sign with a ring on a hook, found by the map's search; gone to from the map, beside its post
  if (hookGame.stand && !LANDMARKS.some((l) => l.id === 'hook-game')) LANDMARKS.push({ id: 'hook-game', name: 'Hook Game', short: 'Hook Game', x: hookGame.arrive.x, z: hookGame.arrive.z, art: 'hook' });
  // the fishing spots on the maps, each a blue fish sign, and found by the map's search (city-map.js); one gone to from
  // the map stands you on it on foot, facing the water (toFishingSpot)
  for (const s of fishing.spotsHere()) {
    const id = `fishing-${s.name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '')}`;
    if (!LANDMARKS.some((l) => l.id === id)) LANDMARKS.push({ id, name: s.name, short: s.name, x: s.x, z: s.z, art: 'fish' });
  }
  // the window's shape (stage.js): the camera as wide as the drawing, set again on each resize
  let stage = stageSize();
  cameraSystem.onResize(stage.w, stage.h, true);
  const touchControls = new TouchControls(controllerManager);
  const soundButton = document.getElementById('btn-sound');
  const audioSystem = new CityAudioSystem({ controllerManager, trafficSystem, highwayTraffic, streetDetails }, {
    parkSurface: createParkSurface(cityGrid.chipBeds || [], parkDirt, parkPaving),
    onPaving: (x, z) => paved(x, z, true) || onParkingLot(x, z),
    onStateChange: updateSoundButton
  });
  // a cone, drum or barricade the player runs into: a knock, a bang (road-work.js)
  roadWork.onHit = (it, speed, who) => {
    audioSystem.cue(it.kind === 'cone' ? 'thud' : 'crash', { x: it.x, y: it.g, z: it.z }, Math.min(1, (it.kind === 'cone' ? 0.25 : 0.4) + speed * 0.02));
    if (who === 'player' && speed > 8 && it.kind !== 'cone') log(`[road work] hit a ${it.kind} at ${Math.round(speed * 2.237)} mph`);
  };
  // a parked bike the player runs into: a clatter as it goes, a thud where it lands (bike-racks.js)
  const rackCue = (kind, at, k) => audioSystem.cue(kind, at, k);
  function updateSoundButton() {
    if (!soundButton) return;
    soundButton.disabled = !audioSystem.supported;
    soundButton.setAttribute('aria-pressed', String(audioSystem.enabled));
    soundButton.setAttribute('aria-label', audioSystem.enabled ? 'Mute sound' : 'Enable sound');
    soundButton.title = audioSystem.supported ? `${audioSystem.enabled ? 'Mute' : 'Enable'} sound [N]` : 'Web Audio is unavailable';
    soundButton.querySelector('use').setAttribute('href', audioSystem.enabled ? '#i-sound' : '#i-sound-off');
  }
  soundButton?.addEventListener('click', () => audioSystem.setEnabled(!audioSystem.enabled));
  updateSoundButton();
  // storms, the live wind, fireflies and the sounds of outdoors (outdoors.js)
  const outdoors = createOutdoors({ scene, lightingSystem, audioSystem, controllerManager, hydrantSpray,
    addColliders, removeColliders, nearGround, gatherings: [santaCon, gameDays] });
  audioSystem.outdoors = outdoors.sound;
  audioSystem.town = new TownSounds(audioSystem, {
    outdoors, groundHeight, life: LIFE, gameDays, tailgates, market: landmarks.made.market, railways,
    dog, walkers: trafficSystem.dogs?.drawn, cm: controllerManager,
    courts: streetFurniture?.courts, doorsNear, litterAt, pickupBeside: (day, x, z) => {
      const rings = collection?.zones[day];
      return rings && onRoute(rings, x, z) ? streetBeside(x, z) : null;
    }
  });

  dog.games.onHit = audioSystem.town.onHit;

  // recording mode: the top bar's record button saves a video of the drive into Movies
  // (made here when the page was opened before the button was in it, so it shows without a reload)
  let recordButton = document.getElementById('btn-record');
  if (!recordButton && soundButton) {
    recordButton = document.createElement('button');
    recordButton.id = 'btn-record';
    recordButton.className = 'tool-btn icon-only';
    recordButton.type = 'button';
    recordButton.setAttribute('aria-pressed', 'false');
    recordButton.innerHTML = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.2"/>'
      + '<circle cx="12" cy="12" r="4.4" fill="currentColor" stroke="none"/></svg><span class="rec-time" hidden></span>';
    soundButton.before(recordButton);
  }
  if (recordButton) { recordButton.title = 'Record a video'; recordButton.setAttribute('aria-label', 'Record a video'); }
  const recordLabel = recordButton?.querySelector('.rec-time');
  if (recordLabel) { recordLabel.classList.remove('tool-label'); recordLabel.textContent = ''; recordLabel.hidden = true; }
  recordButton?.classList.add('icon-only');
  let recordShown = -1;
  const videoRecorder = new VideoRecorder(renderer.domElement, audioSystem, (on, saved, secs) => {
    recordButton?.setAttribute('aria-pressed', String(on));
    recordButton?.setAttribute('aria-label', on ? 'Stop recording' : 'Record a video');
    if (recordButton) recordButton.title = on ? 'Stop recording' : 'Record a video';
    // just the icon; while it records, the time beside it
    if (recordLabel) { recordLabel.textContent = on ? '0:00' : ''; recordLabel.hidden = !on; }
    recordButton?.classList.toggle('icon-only', !on);
    recordShown = -1;
    if (on) showNotice('Recording');
    else if (saved) showNotice(window.LampNative?.available ? `Saved a ${secs} s video to Movies` : 'Video saved');
    else if (saved === null) showNotice('The video could not be saved');
  });
  if (recordButton && !videoRecorder.supported) { recordButton.hidden = true; log('[recording] this browser can not record video'); }
  recordButton?.addEventListener('click', () => videoRecorder.toggle());
  function tickRecording(dt) {
    videoRecorder.update(dt);
    const s = Math.floor(videoRecorder.seconds);
    if (videoRecorder.recording && s !== recordShown && recordLabel) {
      recordShown = s;
      recordLabel.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }
  }
  // a wheel through a pothole: a thump under the car
  const _holeAt = { x: 0, y: 0, z: 0 };
  controllerManager.onPothole = (x, z, strength) => {
    _holeAt.x = x; _holeAt.z = z; _holeAt.y = groundHeight(x, z) + 0.3;
    audioSystem.cue('thud', _holeAt, Math.min(1, 0.25 + strength * 0.6));
    log(`[pothole] a wheel through one, ${strength.toFixed(2)} hard`);
  };
  // over a speed hump: a bump under the car, harder when it takes off
  controllerManager.onHump = (x, z, strength) => {
    _holeAt.x = x; _holeAt.z = z; _holeAt.y = groundHeight(x, z) + 0.3;
    audioSystem.cue('thud', _holeAt, Math.min(1, 0.2 + strength * 0.6));
  };
  // the police's lines (traffic.js): 'The police gave up', and the citation handed over at a stop, where the place label sits
  trafficSystem.setNotice?.((text, secs, kind) => showNotice(text, secs, kind));
  // a big car jump's numbers as it lands, under the cinematic view (cameras.js updateJumpCam)
  // (and it goes on the player's driving record, as reckless driving: traffic.js offence)
  // the cruisers chasing the player, for the jump camera to keep one that follows them off a jump in the shot
  cameraSystem.pursuers = () => trafficSystem.pursuers ?? [];
  cameraSystem.onJumpStats = ({ air, distanceFt, heightFt, sled }) => {
    showNotice(`${air.toFixed(1)} s airtime · ${Math.round(distanceFt)} ft · ${Math.round(heightFt)} ft high`, 3.5);
    if (!sled) trafficSystem.offence?.('airtime', `${air.toFixed(1)} s in the air`);
  };
  // something beside the road knocked down by the player's car, on their record too
  controllerManager.onFelled = (kind) => trafficSystem.offence?.('fixture', kind);
  // someone knocked down by the player's car or bike: a thump there and a jolt in the hands
  const _thudAt = { x: 0, y: 0, z: 0 };
  trafficSystem.setPedestrianHitListener?.((x, z, speed) => {
    _thudAt.x = x; _thudAt.z = z; _thudAt.y = groundHeight(x, z) + 0.6;
    audioSystem.cue('thud', _thudAt, Math.min(1, 0.4 + speed / 20));
    rumble(0, Math.min(1, 0.3 + speed / 25), Math.min(1, 0.2 + speed / 30), 0.25);
    log(`Knocked someone down at ${speed.toFixed(1)} m/s`);
  });
  // the player hit by a car, on foot or on the bike
  // a cyclist on the Border to Border Trail ringing to pass (traffic.js, b2b-riders.js)
  trafficSystem.setTrailBellListener?.((at) => audioSystem?.trailBell(at));
  // the player's car into one in traffic hard (traffic.js): each rides its share out as a rigid body (car-tumble.js),
  // the player's on (controllers.js), the other taken out of traffic and left a wreck where it comes to rest
  // the cars wrecked in traffic, cleared once the player's more than 250 m from them (checked every couple of seconds)
  const wrecks = [];
  let wreckCheck = 0;
  const clearWrecks = (dt) => {
    if (!wrecks.length || (wreckCheck -= dt) > 0) return;
    wreckCheck = 2;
    clearTrafficWrecks(wrecks, parkedCars, controllerManager.getActiveEntity().position);
  };
  trafficSystem.setBoatOffListener?.((hx, hz, yaw, thex, vx, vz) => truckRigs.dropBoat(hx, hz, yaw, thex, vx, vz));
  trafficSystem.setHardHitListener?.((v, pe, hit, dvPlayer, dvCar, body, closing) => {
    const wreck = controllerManager.hitTraffic(trafficSystem, v, pe, hit, dvPlayer, dvCar, body, closing);
    if (wreck) {
      addColliders([wreck.collider]);
      wrecks.push(wreck);
    }
  });
  trafficSystem.setPlayerStruckListener?.((vx, vz, speed, type) => {
    const cm = controllerManager;
    const at = cm.getActiveEntity().position;
    audioSystem.cue('thud', at, Math.min(1, 0.5 + speed / 20));
    rumble(0, Math.min(1, 0.5 + speed / 20), Math.min(1, 0.4 + speed / 25), 0.35);
    if (type === 'cyclist') cm.throwRider(speed, vx, vz);
    else if (type === 'motorbike') cm.throwMotoRider(speed, vx * 0.6, vz * 0.6);
    else cm.knockDown(vx * 1.1, 1.5 + speed * 0.2, vz * 1.1, 0, 0.6);
    log(`Hit by a car at ${speed.toFixed(1)} m/s`);
  });
  // pagehide also covers navigation away on mobile; preserve the context across back-forward cache restores.
  window.addEventListener('pagehide', (event) => {
    savePlayerState();
    if (!event.persisted) audioSystem.dispose();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) savePlayerState(); });
  markInit('controllers');

  // The shadow stand-ins each part made (cityPart) draw in this run's sun shadow
  showShadowStandIns(lightingSystem.sunLight.shadow);

  // Initialize static world matrices once, including the chunks and shadow proxies created above.
  // Crowd, tree and building-detail animation changes instance/pose buffers, not Object3D transforms.
  const dynamicRoots = [
    animalsPart.group, // near animals move whole skinned meshes between trees
    trafficSystem.group,
    highwayTraffic.group,
    railways.group.getObjectByName('Trains'),
    scene.getObjectByName('StoreClusteredLights'),
    scene.getObjectByName('StreetClusteredLights'),
    ...Object.values(controllerManager.entities).map((entity) => entity.mesh),
    controllerManager.entities.cyclist.helmet
  ];
  scene.updateMatrixWorld(true);
  scene.matrixWorldAutoUpdate = false;
  markInit('culling');

  // Lamp: without the clustered lighting the many little street, shop and car lights go (the sun and sky stay)
  if (!QUALITY.streetLights) {
    const smallLights = [];
    scene.traverse((object) => { if (object.isPointLight || object.isSpotLight) smallLights.push(object); });
    for (const light of smallLights) light.removeFromParent();
    console.log(`[quality] removed ${smallLights.length} small lights`);
  }
  if (!QUALITY.outskirts) {
    const group = scene.getObjectByName('Outskirts');
    if (group) group.visible = false;
  }
  console.log(`[quality] ${JSON.stringify(QUALITY)}`);
  if (MEASURE_MEMORY) reportMemory(scene, renderer, log, TIER.name !== 'full');

  // On WebGPU, small InstancedMeshes (<= 1000 instances) keep their matrices in uniform buffers that three.js
  // re-uploads on every draw of every pass (~2.5 MB/frame with the shadow cascades, stalling the GPU queue).
  // Storage attributes only upload when needed; WebGL2 needs ordinary instanced attributes for correct transforms.
  if (renderer.backend.isWebGPUBackend) {
    scene.traverse((object) => {
      if (object.isInstancedMesh) {
        object.instanceMatrix = new THREE.StorageInstancedBufferAttribute(object.instanceMatrix.array, 16);
      }
    });
  }

  // 5. TSL RenderPipeline with Half-Res Screen Space Reflections (SSRNode), Bloom & Filmic Toning
  //    Fade out distant and matte surfaces so SSR spends its rays on visible glossy reflections.
  await showLoadingStage('Setting up visual effects, map and interface...', { idle: false });
  let renderPipeline, scenePass, colorGrade, ssrPass = null, sceneMRT = null, aoPass = null;
  // the city drawn at RENDER_SCALE of the canvas (stage.js), brought up to it by FSR 1: edge-aware upscaling, then a
  // light sharpening
  const upscaled = (color) => (RENDER_SCALE < 1 ? fsr1(color).getTextureNode() : color);
  if (!QUALITY.reflections) {
    scenePass = pass(scene, cameraSystem.camera);
    scenePass.renderTarget.storeMultisampledColorBuffer = false;
    scenePass.renderTarget.storeMultisampledDepthBuffer = false;
    if (RENDER_SCALE < 1) scenePass.setResolutionScale(RENDER_SCALE);
    // Ambient occlusion (device-tier.js `ao`: full and light): ground-truth AO at half size from the scene's depth alone
    // (its normals worked out from the depth, so no second target), 8 samples within 2 m: cars, people, benches and
    // bins sit on the ground and the joins of walls, porches and kerbs darken. Its radius is in metres, so far off it
    // shrinks under a pixel and fades by itself
    // Underwater optics also read depth. The tiers without AO use
    // single-sample depth, so this adds no multisample resolve.
    scenePass.renderTarget.resolveDepthBuffer = true;
    if (QUALITY.ao) {
      aoPass = ao(scenePass.getTextureNode('depth'), null, cameraSystem.camera);
      aoPass.resolutionScale = 0.5 * RENDER_SCALE; // (half of the city's drawing)
      aoPass.samples.value = 8;
      aoPass.radius.value = 2.0;
      aoPass.scale.value = 2.5;
    }
    const city = scenePass.getTextureNode('output');
    const wetStreet = richLights() ? wetStreetReflection(city, scenePass.getTextureNode('depth'), cameraSystem.camera,
      cityUniforms.uRoadWetness, cityUniforms.uHydrantLevels) : null;
    const sunlight = richLights() && QUALITY.shadows
      ? citySunlight(cameraSystem.camera, scenePass.getTextureNode('depth'), lightingSystem, RENDER_SCALE) : null;
    colorGrade = createPostProcessing(renderer, upscaled(city), vec3(0), {
      bloom: QUALITY.bloom, ao: aoPass, wetStreet, sunlight, clustered: QUALITY.streetLights, phone: QUALITY.phone,
      depth: scenePass.getTextureNode('depth'), camera: cameraSystem.camera, lighting: lightingSystem
    });
    renderPipeline = new THREE.RenderPipeline(renderer, colorGrade.outputNode);
  } else {
  scenePass = pass(scene, cameraSystem.camera);
  // The multisampled colour attachments (output, normal, metalRough) only need resolving, never storing: discarding
  // them spares the GPU writing 3 x 4 samples per pixel to memory every frame (transient, memoryless attachments where
  // the browser supports them). The multisampled depth stays stored: SSR reads it.
  scenePass.renderTarget.storeMultisampledColorBuffer = false;
  const ssrFade = smoothstep(360.0, 180.0, positionView.z.negate());
  const maxSSRRoughness = 0.75;
  sceneMRT = mrt({
    output: output,
    normal: normalView,
    metalRough: vec2(roughness.lessThan(maxSSRRoughness).select(metalness.mul(ssrFade), 0), roughness)
  });
  sceneMRT.setBlendMode('normal', new THREE.BlendMode(THREE.MaterialBlending));
  sceneMRT.setBlendMode('metalRough', new THREE.BlendMode(THREE.MaterialBlending));
  scenePass.setMRT(sceneMRT);
  if (RENDER_SCALE < 1) scenePass.setResolutionScale(RENDER_SCALE);

  const scenePassColor = scenePass.getTextureNode('output');
  const scenePassDepth = scenePass.getTextureNode('depth');
  const scenePassNormal = scenePass.getTextureNode('normal');
  const scenePassMetalRough = scenePass.getTextureNode('metalRough');

  ssrPass = ssr(scenePassColor, scenePassDepth, scenePassNormal, {
    metalnessNode: scenePassMetalRough.r,
    roughnessNode: scenePassMetalRough.g,
    camera: cameraSystem.camera
  });
  ssrPass.resolutionScale = 0.5;
  ssrPass.blurQuality = 1;
  ssrPass.maxDistance.value = 42;
  ssrPass.thickness.value = 0.85;
  // Fewer coarse steps, then refine detected hits to keep reflection edges precise.
  ssrPass.quality.value = 0.25;
  ssrPass.binaryRefine = true;
  ssrPass.intensity.value = 0.50;
  ssrPass.screenEdgeFadeBlack = true;

  // Roughness mip blur must not spread reflections back onto matte or nonreflective surfaces.
  const reflectionMask = scenePassMetalRough.r.greaterThan(0).select(smoothstep(maxSSRRoughness, 0.55, scenePassMetalRough.g), 0);
  const reflections = ssrPass.mul(reflectionMask);
  colorGrade = createPostProcessing(renderer, upscaled(scenePassColor), reflections, {
    clustered: QUALITY.streetLights, phone: QUALITY.phone,
    depth: scenePass.getTextureNode('depth'), camera: cameraSystem.camera, lighting: lightingSystem
  });
  renderPipeline = new THREE.RenderPipeline(renderer, colorGrade.outputNode);
  }

  // 6. Wire UI Controls (Strictly using safe DOM APIs: textContent, classList, addEventListener)
  const modeButtons = document.querySelectorAll('#mode-switch [data-mode], .pop-mode');
  const cameraButtons = document.querySelectorAll('[data-camera]');
  const timeButtons = document.querySelectorAll('[data-time]');
  const teleportButtons = document.querySelectorAll('[data-teleport]');
  const hudToggleBtn = document.getElementById('btn-toggle-hud');
  const modeSwitch = document.getElementById('mode-switch');
  // On a touch screen the game opens in clean view (the eye closed); the player's own choice, or a kept one, stands.
  let hudChosen = false;
  // (once the eye's button works: run once below, where it's wired up, and again whenever a touch screen turns up)
  const cleanViewOnTouch = () => {
    if (touchControls.available && !hudChosen && hudToggleBtn && !document.body.classList.contains('hud-minimized')) {
      hudToggleBtn.click();
      document.body.classList.add('touch-arrivals');
    }
  };
  touchControls.onAvailabilityChange = () => {
    placeModeIndicator();
    cleanViewOnTouch();
  };
  touchControls.onGetInOut = () => getInOrOut();
  const horn = createDriverHorn(audioSystem, trafficSystem);
  let hornKey = false;
  function honk() {
    if (mapSystem.isFullMapOpen) return;
    if (dog.controlling) dog.bark();
    else horn.press(controllerManager.getActiveEntity());
  }
  touchControls.onHorn = honk;
  // and the siren's (shown in a cruiser or the ambulance), as L
  // and the trailer's, as G
  touchControls.onTow = () => {
    if (mapSystem.isFullMapOpen) return;
    if (dog.following) dog.family.pressThrow('touchG');
    else if (controllerManager.activeMode === 'dog') dog.actionKey();
    else if (detachBoat()) towHold.done = true;
  };
  touchControls.onTowHold = (on, cancel) => {
    if (!on && dog.family) {
      if (cancel) dog.family.cancelThrow('touchG');
      else dog.family.releaseThrow('touchG');
    }
    towHold.touch = on;
  };
  touchControls.onSiren = () => { if (!mapSystem.isFullMapOpen) toggleSiren(); };

  // the frame rate, between the name and the GitHub link (made here too, for a page opened before it was in index.html)
  if (!document.getElementById('hud-fps')) {
    const fps = document.createElement('span');
    fps.className = 'brand-fps';
    fps.setAttribute('aria-label', 'Frames a second');
    fps.innerHTML = '<span id="hud-fps">--</span> fps';
    document.querySelector('.brand-heading .repo-link')?.before(fps);
  }
  const elFps = document.getElementById('hud-fps');
  const elMode = document.getElementById('hud-active-mode');
  const elCamera = document.getElementById('hud-active-camera');
  const elSpeed = document.getElementById('hud-speed');
  const elSpeedMeter = document.getElementById('hud-speed-meter');
  const elLimit = document.getElementById('hud-limit'), elLimitMph = document.getElementById('hud-limit-mph');
  const elAltitude = document.getElementById('hud-altitude');
  const elGear = document.getElementById('hud-gear');
  const elNos = document.getElementById('hud-nos'), elNosFill = document.getElementById('hud-nos-fill');
  const elEffort = document.getElementById('hud-effort');
  const elRpm = document.getElementById('hud-rpm');
  const elLocation = document.getElementById('hud-location');
  const toolbar = document.getElementById('hud-toolbar');
  // Leave the street signs beside the controls when there's room. A long
  // address, custom date, or extra buttons may need the next line down.
  const fitLocation = typeof ResizeObserver === 'function' && toolbar && elLocation && new ResizeObserver(() => {
    const bar = toolbar.getBoundingClientRect();
    const crowded = elLocation.getBoundingClientRect().right + 12 > bar.left;
    elLocation.parentElement.style.top = crowded ? Math.ceil(bar.bottom + 10) + 'px' : '';
  });
  if (fitLocation) {
    for (const el of [toolbar, elLocation, document.body]) fitLocation.observe(el);
  }
  const elControlsHint = document.getElementById('hud-controls-hint');
  const gamepadControls = new GamepadControls(controllerManager, cameraSystem, {
    onCycleMode: (step) => {
      const modes = ['person', 'car', 'cyclist', 'helicopter', 'kayak'];
      if (dog.active) modes.push('dog');
      travelBy(modes[(modes.indexOf(controllerManager.activeMode) + step + modes.length) % modes.length]);
    },
    onCycleCamera: cycleCamera,
    onGetInOut: getInOrOut,
    onToggleMap: () => instruments.active ? instruments.close() : artViewer.active ? artViewer.close() : mapSystem.toggleFullMap(!mapSystem.isFullMapOpen),
    onCloseMap: () => instruments.active ? instruments.close() : artViewer.active ? artViewer.close() : passport.view.root.open ? passport.view.back() : mapSystem.toggleFullMap(false),
    onMapInput: (input, dt) => {
      if (instruments.active) instruments.gamepad(input, dt);
      else if (artViewer.active) artViewer.gamepad(input, dt);
      else if (!passport.view.gamepad(input)) mapSystem.gamepad(input, dt);
    },
    onRadio: (dir) => carRadio.tune(dir),
    // B, as B on the keyboard (not over the map): the horn, or the bicycle's bell
    onHorn: honk,
    // the pad's up, as L: a cruiser's or the ambulance's lights and siren
    // (towing, the strobes wait for the pad's up to be let go of before it's held long enough to sling: a sling never
    // flips them too)
    onSiren: () => {
      if (mapSystem.isFullMapOpen) return;
      if (controllerManager.activeMode === 'dog') { dog.actionKey(); return; }
      if (detachBoat()) towHold.done = true;
      else if (towingNow()) towHold.padSiren = true;
      else toggleSiren();
    },
    // the pad's up held down (the sling: tickTowHold)
    onTowHold: (on) => {
      if (!on && towHold.pad && towHold.padSiren && !towHold.done) toggleSiren();
      if (!on) towHold.padSiren = false;
      towHold.pad = on;
    }
  });
  const carRadio = new CarRadio();
  // a swing's chain creaking on its hook at the end of its arc (audio-events.js creak)
  const swingCreak = (at, loud) => audioSystem?.cue('creak', at, loud);
  // the camera as wide as what it draws into
  function fitCameras() {
    cameraSystem.onResize(stage.w, stage.h, true);
  }

  // The guide to each mode's controls, written once: the keys the city reads (by their codes, as controllers.js and the
  // keydown handler below have them) and the controller's buttons, sticks and triggers (as gamepad-controls.js reads
  // Lamp's pad). It shows the half for what the player is holding, named and drawn by Lamp's runtime.
  const orbit = { keys: ['Drag'], pad: [STICK.RIGHT], does: 'Orbit' };
  const controlHints = {
    person: [{ keys: ['KeyW', 'KeyS'], does: 'Walk' }, { keys: ['KeyA', 'KeyD'], does: 'Turn' },
      { pad: [STICK.LEFT], does: 'Walk' }, { keys: ['ShiftLeft'], pad: [TRIGGER.RT], does: 'Run', run: true },
      { keys: ['Space'], pad: [BUTTON.A], does: 'Jump' }, orbit,
      { keys: ['KeyG'], pad: [BUTTON.UP], dog: true }, { keys: ['KeyQ'], pad: [TRIGGER.LT], otherToy: true }],
    car: [{ keys: ['KeyW', 'KeyS'], pad: [TRIGGER.RT, TRIGGER.LT], does: 'Drive' },
      { keys: ['KeyA', 'KeyD'], pad: [STICK.LEFT], does: 'Steer' }, { keys: ['Space'], pad: [BUTTON.A], does: 'Handbrake' },
      { keys: ['ShiftLeft'], pad: [BUTTON.RSTICK], does: 'NOS', nos: true },
      { keys: ['KeyG'], pad: [BUTTON.UP], does: 'Launch boat', boat: true },
      { keys: ['KeyB'], pad: [BUTTON.B], does: 'Horn' }, { keys: ['KeyL'], pad: [BUTTON.UP], does: 'Siren', siren: true },
      { keys: ['KeyR'], pad: [BUTTON.RIGHT], does: 'Radio' }, { pad: [STICK.RIGHT], does: 'Orbit' },
      { keys: ['KeyX'], pad: [BUTTON.LSTICK], does: 'Look back' }],
    bmx: [{ keys: ['KeyW', 'KeyS'], pad: [TRIGGER.RT, TRIGGER.LT], does: 'Pedal / brake' },
      { keys: ['KeyA', 'KeyD'], pad: [STICK.LEFT], does: 'Steer' },
      { keys: ['Space'], pad: [BUTTON.A], does: 'Hop' },
      { keys: ['KeyA', 'KeyD', 'Space'], pad: [STICK.LEFT, BUTTON.A], does: '360' },
      { keys: ['ShiftLeft'], pad: [BUTTON.RSTICK], does: 'Tabletop' }],
    motorbike: [{ keys: ['KeyW', 'KeyS'], pad: [TRIGGER.RT, TRIGGER.LT], does: 'Ride / brake' },
      { keys: ['KeyA', 'KeyD'], pad: [STICK.LEFT], does: 'Lean' },
      { keys: ['Space'], pad: [BUTTON.A], does: 'Wheelie' },
      { keys: ['ShiftLeft'], pad: [BUTTON.RSTICK], does: 'NOS', nos: true },
      { keys: ['KeyB'], pad: [BUTTON.B], does: 'Horn' },
      { keys: ['KeyX'], pad: [BUTTON.LSTICK], does: 'Look back' }],
    cyclist: [{ keys: ['KeyW', 'KeyS'], pad: [TRIGGER.RT, TRIGGER.LT], does: 'Pedal' },
      { keys: ['ShiftLeft'], pad: [BUTTON.RSTICK], does: 'Sprint' },
      { keys: ['KeyA', 'KeyD'], pad: [STICK.LEFT], does: 'Steer' }, { keys: ['Space'], pad: [BUTTON.A], does: 'Brake' },
      { keys: ['KeyB'], pad: [BUTTON.B], does: 'Bell' }, orbit,
      { keys: ['KeyX'], pad: [BUTTON.LSTICK], does: 'Look back' }],
    helicopter: [{ keys: ['KeyW', 'KeyS'], does: 'Pitch' }, { keys: ['KeyA', 'KeyD'], does: 'Yaw' },
      { pad: [STICK.LEFT], does: 'Fly' }, { keys: ['Space', 'KeyE'], pad: [TRIGGER.RT], does: 'Ascend' },
      { keys: ['KeyQ', 'KeyC'], pad: [TRIGGER.LT], does: 'Descend' }],
    plane: [{ keys: ['KeyW', 'KeyS'], does: 'Throttle' }, { keys: ['KeyA', 'KeyD'], does: 'Turn' },
      { pad: [STICK.LEFT], does: 'Fly' }, { keys: ['Space', 'KeyE'], pad: [TRIGGER.RT], does: 'Pull up' },
      { keys: ['KeyQ', 'KeyC'], pad: [TRIGGER.LT], does: 'Nose down' }],
    kayak: [{ keys: ['KeyW', 'KeyS'], does: 'Paddle' }, { keys: ['KeyA', 'KeyD'], does: 'Turn' },
      { pad: [STICK.LEFT], does: 'Paddle' }, orbit]
  };
  controlHints.motorboat = [{ keys: ['KeyW', 'KeyS'], does: 'Throttle' }, { keys: ['KeyA', 'KeyD'], does: 'Steer' },
    { pad: [STICK.LEFT], does: 'Drive' }, orbit];
  for (const mode of ['person','kayak','motorboat']) {
    controlHints[mode].push({keys:['KeyO'],pad:[BUTTON.RSTICK],does:'Binoculars',observe:true});
  }
  for (const mode of ['kayak','motorboat','bmx','helicopter','plane']) controlHints[mode].push({ keys:['KeyB'], pad:[BUTTON.B], does:'Bark', passenger:true });
  // In a train's cab (controllers.js driveTrain): no steering, its line does that
  controlHints.train = [{ keys: ['KeyW'], pad: [TRIGGER.RT], does: 'Throttle' }, { keys: ['KeyS'], pad: [TRIGGER.LT], does: 'Brake · Back up' },
    { keys: ['Space'], pad: [BUTTON.A], does: 'Emergency brake' }, { keys: ['KeyB'], pad: [BUTTON.B], does: 'Horn' }, orbit,
    { keys: ['KeyX'], pad: [BUTTON.LSTICK], does: 'Look back' }];
  controlHints.bus = [orbit, { keys: ['KeyB'], pad: [BUTTON.B], does:'Bark', passenger:true }];
  // Getting in and out, in every mode
  for (const [mode, hints] of Object.entries(controlHints)) {
    const onFoot = mode === 'person' || mode === 'bus';
    hints.push({ keys: ['KeyF'], pad: [BUTTON.X], does: onFoot ? '' : 'Get out', getOut: !onFoot, getIn: onFoot });
    // View: into the toolbar (gamepad-controls.js)
    hints.push({ pad: [BUTTON.VIEW], does: 'Toolbar' });
  }
  // Both rounds use the same aim, power, accuracy and tap-in controls.
  const golfAim = { keys: ['KeyA', 'KeyD'], pad: [STICK.LEFT], does: 'Aim' };
  const golfPower = { keys: ['Space'], pad: [BUTTON.A], does: 'Hold for power' };
  controlHints.golf = [golfAim, { keys: ['KeyW', 'KeyS'], pad: [STICK.LEFT], does: 'Club' }, golfPower];
  controlHints.golfPutt = [golfAim, golfPower];
  controlHints.golfTap = [{ keys: ['Space'], pad: [BUTTON.A], does: 'Tap to putt' }];
  controlHints.golfLine = [{ keys: ['Space'], pad: [BUTTON.A], does: 'Stop needle in the middle' }];
  controlHints.golfWatch = [];
  controlHints.discFlight = [{ keys: ['KeyF'], pad: [BUTTON.X], get does() { return discGolf.on?.practice ? 'End practice' : 'End round'; } }];
  controlHints.discPutt = [...controlHints.golfTap, ...controlHints.discFlight];
  controlHints.discLine = [...controlHints.golfLine, ...controlHints.discFlight];
  controlHints.discTee = [
    golfAim,
    { keys: ['KeyW'], pad: [STICK.LEFT], does: 'Tees' },
    { keys: ['KeyS'], pad: [STICK.LEFT], does: 'Disc' },
    golfPower, ...controlHints.discFlight
  ];
  controlHints.discGolf = [
    golfAim,
    { keys: ['KeyW', 'KeyS'], pad: [STICK.LEFT], get does() { return discGolf.on?.practice ? 'Distance' : 'Disc'; } },
    golfPower, ...controlHints.discFlight
  ];
  // Fishing (fishing-play.js): aim, hold to load the cast and let go; hold to reel, a fresh press sets the hook;
  // forward and back change the bait
  controlHints.fishing = [{ keys: ['KeyA', 'KeyD'], pad: [STICK.LEFT], does: 'Aim' }, { keys: ['Space'], pad: [BUTTON.A], does: 'Cast · Reel' }, { keys: ['KeyW', 'KeyS'], pad: [STICK.LEFT], does: 'Bait' }, { keys: ['KeyF'], pad: [BUTTON.X], does: 'Stop fishing' }];
  // Hook Game (hook-game.js): hold to draw the ring back, let go to swing it; the turn keys move the hand aside
  controlHints.hookgame = [{ keys: ['Space'], pad: [BUTTON.A], does: 'Swing' }, { keys: ['KeyA', 'KeyD'], pad: [STICK.LEFT], does: 'Aim' }, { keys: ['Drag'], does: 'Pull back' }, { keys: ['KeyF'], pad: [BUTTON.X], does: 'Stop playing' }];
  controlHints.sled = [{ keys: ['KeyW'], does: 'Push / tuck' }, { keys: ['KeyA', 'KeyD'], does: 'Steer' },
    { keys: ['KeyS'], does: 'Brake' }, { pad: [STICK.LEFT], does: 'Push / steer / brake' },
    { keys: ['Space'], pad: [BUTTON.A], does: 'Back to top' }, { keys: ['KeyB'], pad: [BUTTON.B], does: 'Bark', passenger: true },
    { keys: ['KeyF'], pad: [BUTTON.X], does: 'Get off' }];
  // On a playground swing: forward and back pump it, F jumps off
  controlHints.swing = [{ keys: ['KeyW', 'KeyS'], pad: [STICK.LEFT], does: 'Pump' }, { keys: ['KeyF'], pad: [BUTTON.X], does: 'Jump off' }];
  controlHints.skydive = [
    { keys: ['KeyW','KeyS'], does: 'Glide' }, { keys: ['KeyA','KeyD'], pad: [STICK.LEFT], does: 'Steer' },
    { keys: ['Space'], pad: [BUTTON.A], does: 'Parachute' }, { keys: ['KeyB'], pad: [BUTTON.B], does: 'Bark', passenger: true }
  ];
  // Getting out of a car on the move or the helicopter in the air is a jump, and its hint says so
  controlHints.dog = [
    { pad: [STICK.LEFT], keys: ['KeyW','KeyS'], does: 'Trot', basic: true }, { keys: ['KeyA','KeyD'], does: 'Turn', basic: true },
    { keys: ['ShiftLeft'], pad: [TRIGGER.RT], does: 'Zoomies', land: true },
    { keys: ['Space'], pad: [BUTTON.A], does: 'Jump', land: true }, { keys: ['KeyB'], pad: [BUTTON.B], does: 'Bark' },
    { keys: ['KeyQ'], pad: [TRIGGER.LT], does: 'Sniff', sniff: true },
    { keys: ['KeyG'], pad: [BUTTON.UP], dog: true }, { keys: ['KeyF'], pad: [BUTTON.X], getIn: true }
  ];
  let dogWords = '', dogHintIn = 0, swimHint = false, sniffHint = false;
  let jumpOut = false, skydiving = false;
  // On foot, what F would do now. No text hides it when nothing is near.
  let getInWords = '';
  let orderAction = '';
  // what G does to what's towed ('' nothing), and whether the motorboat is over an empty trailer (watchBoat)
  let towWords = '', boatLoad = false;
  // the tee a round starts from with F, or -1: not while a car, bike or boat is in reach to get into (a car left by the
  // tee is got back into, not a round started)
  function teeToPlay(p) {
    if (snowCover >= .06) return -1; // (no golf in the snow)
    const tee = golf.teeNear(p.position.x, p.position.z);
    if (tee < 0) return -1;
    const c = controllerManager.enterOrExit(parkedCars, trafficSystem, true);
    return c && !c.sit ? -1 : tee;
  }
  // A moored kayak can be in boarding range of the fishing pin. Give
  // the angler one step on the mark, then let F board as usual.
  function spotToFish(p) {
    const spot = fishing.spotNear(p.position.x, p.position.z);
    if (spot < 0) return -1;
    const s = fishing.spotsHere()[spot];
    if (Math.hypot(p.position.x - s.x, p.position.z - s.z) < .85) return spot;
    const c = controllerManager.enterOrExit(parkedCars, trafficSystem, true);
    return c && !c.sit ? -1 : spot;
  }
  // beside Hook Game's post, as the tee: not while something to get into is in reach
  function hookGameNear(p) {
    if (!hookGame.near(p.position.x, p.position.z)) return false;
    const c = controllerManager.enterOrExit(parkedCars, trafficSystem, true);
    return !(c && !c.sit);
  }
  const aimGuide = document.getElementById('throw-aim');
  const aimSpot = aimGuide?.querySelector('.throw-spot'), aimAt = new THREE.Vector3();
  const aimFill = aimGuide?.querySelector('i'), aimMeter = aimGuide?.querySelector('[role=meter]');
  const aimDistance = aimGuide?.querySelector('span');
  const aimSweep = aimGuide?.querySelector('.disc-swing'), aimNeedle = aimSweep?.querySelector('b');
  const aimHelp = aimGuide?.querySelector('small');
  function showThrowAim() {
    if (!aimGuide) return;
    const f = dog.following && dog.family;
    if (!f?.aiming || controllerManager.keysSuspended) {
      if (!aimGuide.hidden) aimGuide.hidden = true;
      return;
    }
    if (aimGuide.hidden) {
      aimGuide.hidden = false;
      aimMeter.setAttribute('aria-label',f.disc ? 'Frisbee power' : 'Tennis ball power');
      aimGuide.querySelector('use').setAttribute('href',f.disc ? '#i-disc' : '#i-fetch');
    }
    fillMeter(aimMeter, aimFill, f.power);
    if (aimSweep.hidden === f.lining) {
      aimSweep.hidden = aimHelp.hidden = !f.lining;
      if (f.lining) {
        const k = f.throwKey.startsWith('Key') ? f.throwKey.slice(3) : f.throwKey === 'padQ' ? 'LT' :
          f.throwKey === 'padG' ? '↑' : 'again';
        aimHelp.textContent = 'Tap ' + k + ' at center';
      }
    }
    if (f.lining) moveNeedle(aimNeedle, f.off);
    const label = f.range ? `${Math.round(f.range/.3048)} ft` : 'Blocked';
    if (aimDistance.textContent !== label) aimDistance.textContent = label;
    aimAt.copy(dog.fetch.aim).project(cameraSystem.camera);
    aimSpot.hidden = !f.range || aimAt.z>1 || aimAt.z<0;
    if (!aimSpot.hidden) {
      aimSpot.style.left = `${50 + 50*aimAt.x}%`;
      aimSpot.style.top = `${50 - 50*aimAt.y}%`;
    }
  }

  function watchAction(mode, force = false) {
    const paws = mode === 'dog', swimming = paws && dog.swim;
    const jumping = !!controllerManager.exitJump();
    const getIn = getInNow();
    const action = paws || dog.following ? dog.action : '';
    const sniff = paws && dog.nose.canSniff;
    // Changing from a fall to a glide also changes the steering hints.
    const diving = mode === 'person' && (controllerManager.entities.person.chute ? 'glide' : controllerManager.canParachute() && 'fall');
    if (diving !== skydiving) {
      touchControls.setParachute(!!diving);
      skydiving = diving;
      force = true;
    }
    if (!force && jumping === jumpOut && getIn === getInWords && action === dogWords && swimming === swimHint && sniff === sniffHint) return;
    sniffHint = sniff;
    if (paws) touchControls.setSniff(sniff);
    dogWords = action;
    swimHint = swimming;
    if (paws || dog.following) touchControls.setTow(action);
    jumpOut = jumping;
    getInWords = getIn;
    renderControlHints(mode);
    touchControls.setGetOutWords(paws ? getIn : mode === 'person' ? getIn || 'Get in' : jumping ? 'Jump out' : 'Get out');
  }
  function nearbyArt() {
    const cm = controllerManager;
    const actor = cm.activeMode === 'dog' ? dog : cm.entities.person;
    return artworkFor(actor, cm.walkIns, cameraSystem.camera);
  }

  function towerLift() {
    const cm = controllerManager;
    if (cm.activeMode === 'dog' && !dog.passenger.exiting || cm.activeMode === 'person' && !cm.entities.person.fallen) {
      return liftAt(cm.getActiveEntity().position);
    }
  }

  function getInNow() {
    const cm = controllerManager, p = cm.entities.person;
    if (cm.activeMode === 'dog') {
      if (dog.passenger.exiting) return dog.interaction;
      const keys = keyboardAt(cm.getActiveEntity().position, cm.walkIns);
      if (keys) return 'Play ' + keys.name;
      return projectorAt(cm.getActiveEntity().position,cm.walkIns)?.label || towerLift()?.label || (nearbyArt() ? 'View art' : dog.interaction);
    }
    if (cm.activeMode !== 'person' || p.fallen || p.chute) return '';
    if (p.onBus) return p.busPassenger.stopped ? 'Get off' : p.busPassenger.call ? 'Stop requested' : 'Request stop';
    if (sledding.active) return 'Get off sled';
    if (discGolf.active) return discGolf.on.practice ? 'End practice' : 'End round';
    if (golf.active) return 'End round';
    if (fishing.active) return 'Stop fishing';
    if (hookGame.active) return 'Stop playing';
    if (p.swing) return 'Jump off';
    if (p.sitting) {
      const m = p.sitting.motion;
      return m?.leaving ? 'Sit' : m && m.t < m.walk ? 'Cancel' : 'Stand up';
    }
    const lift = towerLift();
    if (lift) return lift.label;
    const keys = keyboardAt(p.position, cm.walkIns);
    if (keys) return 'Play ' + keys.name;
    const slides = projectorAt(p.position,cm.walkIns);
    if (slides) return slides.label;
    if (nearbyArt()) return 'View art';
    const play = dog.playCue;
    if (play) return play;
    if (sledding.launchAt(p.position)) return sledding.hill ? 'Sled again' : 'Sled';
    const disc = discTeeAt(p.position.x,p.position.z);
    if (disc) return disc.practice ? 'Practice putting' : 'Play disc golf';
    if (paintedRock.near(p.position)) return 'Paint The Rock';
    if (teeToPlay(p) >= 0) return 'Play golf';
    if (spotToFish(p) >= 0) return 'Fish';
    if (hookGameNear(p)) return 'Play Hook Game';
    const angell = angellAction(p.position);
    if (angell) return angell.label;
    const order = cm.walkIns?.counter?.action(p,cameraSystem);
    if (order) return order;
    if (trafficSystem.driveBus(p.position.x, p.position.z, 2.5, true)) return 'Drive the bus';
    if (trafficSystem.boardBus(p.position.x, p.position.z, 5, true, cm)) return 'Board the bus';
    const c = cm.enterOrExit(parkedCars, trafficSystem, true);
    if (!c) {
      const counter = cm.walkIns?.counter;
      return counter?.carrying ? counter.consumeLabel : '';
    }
    if (c.sit) return 'Sit';
    if (c.swing) return 'Swing';
    if (c.parked?.kind === 'bmx' || (c.mode === 'car' && !c.parked && !c.moving && cm.entities.car.bmx)) return 'Ride BMX';
    if (c.rack || c.mode === 'cyclist') return 'Ride';
    return 'Get in';
  }
  // Lamp: a police cruiser's or the ambulance's lights and siren (controllers.js setSiren), L, the pad's up or the
  // touch siren button: on and off while the player drives one, off as they get out or take another (syncSiren, each
  // frame), never saved. Traffic ahead pulls over for it and the police leave a speeding siren be (traffic.js)
  const sirenCan = () => {
    const cm = controllerManager;
    return cm.activeMode === 'car' && !!cm.entities.car.sirenKind && !cm.entities.person.onBus;
  };
  let sirenShown = null;
  function toggleSiren() {
    if (!sirenCan()) return;
    const car = controllerManager.entities.car;
    const on = controllerManager.setSiren(!car.siren);
    log(`[siren] ${car.sirenKind === 'beacon' ? 'the strobes' : `${car.sirenKind === 'ambulance' ? 'the ambulance' : 'the cruiser'}'s lights and siren`} ${on ? 'on' : 'off'}`);
    syncSiren();
  }
  function syncSiren() {
    const car = controllerManager.entities.car, can = sirenCan();
    if (car.siren && !can) { controllerManager.setSiren(false); log('[siren] off: out of the car'); }
    if (sirenShown && sirenShown.can === can && sirenShown.on === car.siren && sirenShown.kind === car.sirenKind) return;
    const canChanged = sirenShown?.can !== can || sirenShown?.kind !== car.sirenKind;
    sirenShown = { can, on: car.siren, kind: car.sirenKind };
    touchControls.setSiren(can, car.siren, car.sirenKind === 'beacon' ? 'Strobes' : 'Siren');
    // (the hint bar shows L Siren only in such a car; L Strobes in a plow's or a tow truck's)
    if (canChanged) renderControlHints(controllerManager.activeMode);
  }

  // Top speeds in mph (controllers.js caps them at 8.2, 36, 19 & 52 m/s): full scale of the speed meter
  const topSpeedMph = { dog: 30, person: 18, car: 160, cyclist: 40, helicopter: 167, kayak: 12 };

  // The dashboard and HUD share the car's actual reading. Motorbikes
  // and other vehicles without a cluster still use the HUD dial.
  const hudCluster = instrumentCluster();
  const hud = { shownMph: -1, shownGear: '', shownRpm: -1, clock: 0, lastClock: 0 };
  function gearReadout(ent) {
    hud.lastClock = hud.clock;
    return ent.cockpit?.reading ?? ent.bikeDial?.reading ?? hudCluster(ent, controllerManager.carLook?.kind, hud.clock);
  }

  // The speedometer: the speed in large digits over a bar filled to its share of the mode's top speed
  const dialScale = { max: 0 };
  function buildDial(mode, drive = null) {
    // a car whose top speed is past the usual scale (the sports car, the performance EV) gets a bar that reaches it
    if (sledding.active) { dialScale.max = 50; return; }
    dialScale.max = Math.max((mode === 'kayak' && controllerManager.entities.kayak.boat === 'motorboat' ? 50 : topSpeedMph[mode]) || 80, mode === 'car' && drive?.speed ? drive.speed * 2.237 : 0);
  }

  // Keys in the city's own keycaps; a controller's buttons as the runtime draws them for that controller.
  function renderControlHints(mode, on = input()) {
    if (!elControlsHint) return;
    if (mode === 'helicopter' && controllerManager.entities.helicopter.craft === 'plane') mode = 'plane';
    if (mode === 'kayak' && controllerManager.entities.kayak.boat === 'motorboat') mode = 'motorboat';
    if (mode === 'car' && controllerManager.pedalBike) mode = 'cyclist';
    if (mode === 'car' && controllerManager.entities.car.train) mode = 'train';
    if (mode === 'car' && controllerManager.entities.car.bmx) mode = 'bmx';
    if (mode === 'car' && controllerManager.entities.car.bike && !controllerManager.entities.car.quiet) mode = 'motorbike';
    if (mode === 'person' && controllerManager.entities.person.onBus) mode = 'bus';
    if (mode === 'person' && sledding.active) mode = 'sled';
    if (mode === 'person' && discGolf.active) mode = discGolf.hints;
    if (mode === 'person' && golf.active) mode = golf.hints;
    if (mode === 'person' && fishing.active) mode = 'fishing';
    if (mode === 'person' && hookGame.active) mode = 'hookgame';
    if (mode === 'person' && controllerManager.entities.person.swing) mode = 'swing';
    if (mode === 'person' && controllerManager.entities.person.chute) mode = 'skydive';
    const pad = on.kind === 'controller';
    const items = (controlHints[mode] || []).filter((hint) => (pad ? hint.pad : hint.keys) && !(hint.getIn && !getInWords) && !(hint.dog && !dogWords)
      && !(hint.sniff && !sniffHint)
      && !(hint.otherToy && dogWords !== 'Throw ball' && dogWords !== 'Throw Frisbee')
      && !(hint.siren && !sirenCan()) && !(hint.boat && !towWords) && !(hint.nos && !controllerManager.entities.car.nos)
      && !(hint.passenger && !(dog.controlling && dog.riding)) && !(hint.land && dog.swim)
      && !(hint.run && !controllerManager.entities.person.stamina?.available)).map((hint) => {
      const item = document.createElement('span');
      item.className = 'hint';
      if (hint.basic) item.classList.add('dog-basics');
      if (hint===orbit) item.classList.add('optional-hint');
      if (hint.observe) item.classList.add('observe-hint');
      if (hint.getIn) item.classList.add('local-action');
      for (const what of pad ? hint.pad : hint.keys) {
        if (pad) {
          const badge = glyph(what, on);
          if (badge) item.appendChild(badge);
          continue;
        }
        const kbd = document.createElement('kbd');
        kbd.textContent = label(what, on);
        item.appendChild(kbd);
      }
      const words = document.createElement('span');
      words.className = 'hint-label';
      words.textContent = mode === 'person' && skydiving && hint.does === 'Jump' ? 'Parachute'
        : hint.otherToy ? (dogWords === 'Throw ball' ? 'Throw Frisbee' : 'Throw ball')
        : dog.swim && hint.does === 'Trot' ? 'Swim' : dog.controlling && dog.riding && (hint.does === 'Horn' || hint.does === 'Bell') ? 'Bark' : hint.dog ? dogWords : hint.getIn ? getInWords : hint.getOut && jumpOut ? 'Jump out' : hint.boat ? towWords : hint.getOut && boatLoad ? 'Load the boat'
        : hint.siren && controllerManager.entities.car.sirenKind === 'beacon' ? 'Strobes' : hint.does;
      item.appendChild(words);
      return item;
    });
    elControlsHint.replaceChildren(...items);
    fitHints();
  }
  // the key hints stay on one row: hidden where that row would reach the place signs and map or the speed panel
  function fitHints() {
    if (!elControlsHint) return;
    elControlsHint.classList.remove('hints-off','dog-compact','field-compact','action-only');
    let r = elControlsHint.getBoundingClientRect();
    if (!r.width) return;
    const hits = (sel) => {
      const b = document.querySelector(sel)?.getBoundingClientRect();
      return b && b.width > 0 && b.right > r.left - 12 && b.left < r.right + 12 && b.bottom > r.top && b.top < r.bottom;
    };
    const crowded = () => hits('.hud-bottom-left') || hits('.hud-bottom-right') || r.left < 0 || r.right > window.innerWidth;
    // On laptops keep the special actions visible before giving up the
    // entire row. Human / 1 is already present on the mode switcher.
    if (controllerManager.activeMode === 'dog' && crowded()) {
      elControlsHint.classList.add('dog-compact');
      r = elControlsHint.getBoundingClientRect();
    }
    if (crowded() && elControlsHint.querySelector('.observe-hint')) {
      elControlsHint.classList.add('field-compact');
      r = elControlsHint.getBoundingClientRect();
    }
    // The walk and turn reminders can go first. Preserve the one
    // changing prompt that tells players what they can do here.
    if (crowded() && elControlsHint.querySelector('.local-action')) {
      elControlsHint.classList.add('action-only');
      r = elControlsHint.getBoundingClientRect();
    }
    elControlsHint.classList.toggle('hints-off', crowded());
  }

  // The keys named on the HUD's buttons (data-key, a key's code) and, with a controller, the button that does the same
  // (data-pad); a key with no button on the controller is hidden then (style.css, by body[data-input]).
  function relabelKeys(on) {
    document.body.dataset.input = on.kind;
    for (const kbd of document.querySelectorAll('kbd[data-key], kbd[data-pad]')) {
      const badge = on.kind === 'controller' && kbd.dataset.pad ? glyph(BUTTON[kbd.dataset.pad] ?? TRIGGER[kbd.dataset.pad], on) : null;
      if (badge) kbd.replaceChildren(badge);
      else if (kbd.dataset.key) kbd.textContent = label(kbd.dataset.key, on);
    }
  }

  // The taxi-yellow pill under the selected mode glides from button to button
  function placeModeIndicator() {
    const active = modeSwitch ? modeSwitch.querySelector('.mode-btn.active') : null;
    if (!active) return;
    modeSwitch.style.setProperty('--ind-x', `${active.offsetLeft}px`);
    modeSwitch.style.setProperty('--ind-w', `${active.offsetWidth}px`);
  }

  function selectMode(mode, exit = null) {
    instruments?.close(); artViewer?.close();
    if (sledding.active) sledding.quit(mode === 'person');
    // (a landmark's flyover doesn't follow the player into another vehicle)
    endChampionFlyover();
    selectingMode = true;
    try { controllerManager.setMode(mode, exit); } finally { selectingMode = false; }
    showMode(controllerManager.activeMode);

    // If currently on a static scenic camera, switch to 3rd-Person Chase so user sees their selected character/vehicle
    const currentCam = cameraSystem.getActivePreset();
    if (currentCam.category !== 'follow') {
      selectCamera('chase', false);
    }
  }
  // the page's half of a change of mode (buttons, hints, touch and pad controls), also for the changes the controller
  // makes on its own: thrown off a bike, knocked off by a car (controllers.js setMode)
  let selectingMode = false;
  controllerManager.onExitBlocked = () => showNotice('No room to get out. Move the car a little.');
  controllerManager.onDoorOpen = at => audioSystem.carDoor(at, 'open');
  controllerManager.onDoorShut = at => audioSystem.carDoor(at, 'shut');
  controllerManager.onModeChange = (mode) => {
    // Both the door and the mode switch come through here, once per entry.
    const car = controllerManager.entities.car;
    if (mode === 'car' && !car.bike && !car.train && !car.machine) {
      resetChaseView(controllerManager.doorMove);
    }
    if (!selectingMode) showMode(mode);
  };
  function showMode(mode) {
    touchControls.setMode(controllerManager.activeMode);
    const pedal = controllerManager.pedalBike;
    document.body.classList.toggle('pedaling', pedal);
    const key = document.querySelector('#hud-stamina kbd');
    if (key && key.dataset.pad !== (pedal ? 'RSTICK' : 'RT')) {
      key.dataset.pad = pedal ? 'RSTICK' : 'RT';
      relabelKeys(input());
    }
    gamepadControls.reset();
    // The controller also uses person mode for a bus passenger or a
    // sled rider. Keep Dog selected until the player returns to Human.
    const selected = dog.companion.activity ? dog.exitMode : mode;
    modeButtons.forEach((btn) => {
      const id = btn.dataset.mode;
      if (id === 'dog') btn.hidden = !dog.active;
      if (id === 'person') {
        btn.querySelector('.mode-label, .pop-name').textContent = dog.active ? 'Human' : 'Walk';
        if (btn.id) btn.title = dog.active ? 'Return to human [1]' : 'Person [1]';
      }
      btn.classList.toggle('active', id === selected);
    });
    document.querySelector('#cam-chase kbd').hidden = dog.active;
    document.body.dataset.mode = mode;
    document.body.classList.toggle('walking-dog', dog.following);
    placeModeIndicator();
    // the touch bar's first button shows how the player travels now, its list which one
    const modeIcon = document.querySelector(`#mode-switch [data-mode="${selected}"] use`)?.getAttribute('href');
    if (modeIcon) document.querySelector('#cb-mode use')?.setAttribute('href', modeIcon);
    const ent = controllerManager.getActiveEntity();
    if (elMode) setDialName(ent.label);
    jumpOut = skydiving = false;
    if (mode === 'dog' || dog.following) watchAction(mode, true);
    else {
      if (mode === 'car') watchBoat(true);
      dogWords = getInWords = '';
      swimHint = false;
      renderControlHints(mode);
    }
  }

  // The mode buttons, number keys and bumpers: another way of getting around starts at its own view of the city, unless
  // it's already close by (the car the player just stepped out of), when the player simply takes it
  function travelBy(mode) {
    const cm = controllerManager;
    // A dog is only chosen on foot. While riding, return to that
    // same dog through the normal exit, including the door hop for cars.
    if (mode === 'dog') {
      if (dog.riding) {
        if (dog.family) dog.family.human = false;
        getInOrOut();
      } else if (dog.following && dog.family.free && !cm.entities.person.jumping) selectMode('dog');
      return;
    }
    if (mode === 'car' && GROUND_KINDS.has(cm.entities.car.machine) && !airportPart.made.groundHeld) retakeGround();
    if (mode === 'person' && dog.family && dog.companion.activity) {
      dog.family.human = true;
      getInOrOut();
      return;
    }
    if (mode === 'person' && (dog.walk || dog.companion.activity)) {
      // A borrowed dog's walker returns to their route. Detach the
      // passenger first so it cannot move the original player next frame.
      if (dog.walk && cm.entities.person.onBus) cm.getOffBus(trafficSystem.leaveBus());
      if (sledding.active) sledding.quit(true);
      dog.stop();
      selectMode('person');
      savePlayerState();
      return;
    }
    if (cm.activeMode === 'dog' && mode === 'person') { selectMode('person'); return; }
    if (mode === cm.activeMode || !cm.entities[mode]) { selectMode(mode); return; }
    // out of a car on the move or the helicopter in the air: on foot as F does it (thrown out, or a jump); into
    // something else, what was left goes on without them rather than stopping dead where it was
    const was = cm.activeMode, left = cm.getActiveEntity();
    const jump = was !== 'person' ? cm.exitJump() : null;
    if ((jump || was === 'car' || was === 'cyclist' || dog.riding) && mode === 'person') {
      if (dog.riding && !jump) {
        const choice = cm.enterOrExit(parkedCars, trafficSystem);
        if (choice) { selectMode('person', choice.exit); savePlayerState(); }
      } else getInOrOut();
      return;
    }
    if (dog.active) dog.board(mode,true);
    const here = left.position, there = cm.entities[mode].position;
    const close = Math.hypot(there.x - here.x, there.z - here.z) < 40;
    selectMode(mode);
    if (jump) { left.leftEmpty = true; left.coasting = true; }
    if (!close) { goToStart(mode); return; }
    // taken close by, as F takes it: the person rides in it, and what they were in stands empty
    if (mode !== 'person') {
      cm.entities.person.riding = mode;
      cm.entities[mode].leftEmpty = false;
      if (was !== 'person') left.leftEmpty = true;
    }
  }
  // Reset game: every way of getting around back at its own start, the player in their own car on Main St, the time
  // back to now and what earlier plays left behind (parked cars swapped) forgotten
  function resetGame() {
    const cm = controllerManager;
    const p = cm.entities.person;
    // a round of golf or a line in the water ended now, not left to end on its own a frame later (and its saved round
    // with it)
    if (golf.active) golf.quit();
    if (discGolf.active) discGolf.quit();
    if (fishing.active) fishing.quit();
    if (hookGame.active) hookGame.quit();
    sledding.quit();
    p.fallen = null;
    // (and the computer judged afresh: see watchWork)
    save('slowWork', null);
    cm.dropChute();
    if (p.onBus) cm.getOffBus(trafficSystem.leaveBus());
    if (dog.companion.activity) {
      if (dog.family) dog.companion.leave();
      else dog.stop();
    }
    if (p.rig) p.rig.ragdolling = false;
    const guest = avatars.resetGuest();
    if (guest) {
      cm.applyAvatar(guest.look);
      passport.selectAvatar();
    }
    p.riding = null;
    cm.setMode('person');
    if (GROUND_KINDS.has(cm.entities.car.machine)) { const c = cm.entities.car; airportPart.made.leaveGround(c.position.x, c.position.z, c.heading, cartYaws(c)); }
    if (!isOwnLook(cm.carLook)) cm.restyleCar({ kind: 'supercar', hex: 0xffcb05, style: 0 });
    // (and a train they drove or left standing back on its timetable: railways.js)
    railways.home?.();
    roadWork.home();
    // (the airport's fuel truck and tugs back where they're parked at the start)
    airportPart.made.homeGround();
    truckRigs.home();
    specials.home();
    cm.dressBoat('kayak');
    liveryPart.made.release();
    docksPart.made.release();
    kayakLaunches.release();
    riverPeoplePart.made.release?.();
    // what's been thrown off parked cars cleared away, the kayaks gone into the river with it (car-cargo.js)
    looseCargo.reset();
    kayakLaunches.clearAdrift?.();
    dropColliderCells();
    for (const [mode, s] of Object.entries(SCENIC_STARTS)) {
      const e = cm.entities[mode];
      if (!e) continue;
      // (setMode leaves the one before it standing empty, as it should be once the player is back in their car)
      cm.setMode(mode);
      if (s.atAirport != null) startInHelicopter(s); else cm.teleportActiveTo(s.x, s.z, s.heading, s.above ? groundHeight(s.x, s.z) + s.above : null);
      if (mode === 'kayak') { e.heading = s.heading; e.mesh.rotation.y = s.heading; }
      if (mode === 'car') cm.stopCar(e);
    }
    p.riding = 'car';
    selectMode('car');
    // (and the police with it: no stars, no pursuit, no helicopter overhead, traffic.js resetPolice)
    trafficSystem.resetPolice?.();
    parkedCars.history.length = 0;
    parkedLife.reset();
    // the parked cars taken and left in this play put back as they were (parked-cars.js), their boxes with them
    // (onColliders above)
    parkedCars.reset?.();
    parkBmx();
    chooseDate(null);
    touchControls.reset();
    gamepadControls.reset();
    resetChaseView();
    savePlayerState();
    log('[reset] game reset to its start');
  }
  document.getElementById('reset-confirm')?.addEventListener('click', () => {
    closePopovers();
    resetGame();
  });

  // Quality (the toolbar's gauge): Automatic (device-tier.js's own choice, by this computer and how its frames ran),
  // Changing quality reloads the scene. Phones always use their own preset.
  const qualityBtn = document.getElementById('btn-quality');
  const QUALITY_WORDS = { auto: 'Automatic', full: 'Full', lighter: 'Lighter' };
  if (qualityBtn && QUALITY_CHOOSABLE) {
    qualityBtn.hidden = false;
    const chosen = qualityChoice();
    qualityBtn.title = `Quality: ${QUALITY_WORDS[chosen]}`;
    const auto = document.querySelector('#quality-popover [data-quality="auto"] .pop-sub');
    if (auto && chosen === 'auto') auto.textContent = `Chosen for this computer: ${{ full: 'the full city', light: 'the full look, a nearer city', slow: 'the lighter city' }[TIER.name] || TIER.name} now`;
    document.querySelectorAll('#quality-popover [data-quality]').forEach((btn) => {
      const v = btn.dataset.quality;
      btn.classList.toggle('active', v === chosen);
      btn.setAttribute('aria-pressed', String(v === chosen));
      btn.addEventListener('click', () => {
        closePopovers();
        if (v === qualityChoice()) return;
        if (!setQualityChoice(v)) { showNotice('The quality could not be saved in this browser', 3); return; }
        log(`[tier] quality set to ${v}: reloading`);
        showNotice(`Quality: ${QUALITY_WORDS[v]}. Reloading to apply it…`, 3);
        savePlayerState();
        setTimeout(() => location.reload(), 1200);
      });
    });
  }

  function goToStart(mode) {
    const s = SCENIC_STARTS[mode];
    if (!s) return;
    endChampionFlyover();
    trafficSystem.onPlayerTeleport?.();
    // (the kayak's own start is in the cascades, where the motorboat can't go: it's left floating where it was)
    if (mode === 'kayak' && controllerManager.entities.kayak.boat === 'motorboat') { stowBoat(); controllerManager.dressBoat('kayak'); }
    if (s.atAirport != null) startInHelicopter(s); else controllerManager.teleportActiveTo(s.x, s.z, s.heading, s.above ? groundHeight(s.x, s.z) + s.above : null);
    touchControls.reset();
    gamepadControls.reset();
    resetChaseView();
    savePlayerState();
  }

  // F (or the controller's X, or the touch button): out of what the player is in, or into the nearest thing: their car,
  // the bike, the kayak, the helicopter on the ground, a parked car or one going by (which the player's car becomes)
  // A short line in the middle of the screen that fades by itself (CSS .notice)
  let noticeEl = null, noticeTimer = 0;
  let lastUnder = false;
  // (`kind`: 'citation' for the police's list, set out as one)
  function showNotice(text, secs = 1.6, kind = null) {
    if (!noticeEl) {
      noticeEl = document.createElement('div'); noticeEl.className = 'notice'; document.body.appendChild(noticeEl);
      // a click or tap on the citation puts the ticket away (other notices let clicks through to the view)
      noticeEl.addEventListener('pointerdown', (e) => {
        if (!noticeEl.classList.contains('citation')) return;
        e.stopPropagation(); e.preventDefault();
        noticeTimer = 0; noticeEl.classList.remove('show');
      });
    }
    noticeEl.classList.toggle('citation', kind === 'citation');
    // (just above the controls at the bottom: their hint line and the mode switch, wherever this layout puts them)
    // (the citation stands at the right, above the speed card there, so the car in the middle stays in view)
    const below = kind === 'citation' && window.innerWidth > 700 ? '.hud-bottom-right'
      : !kind && touchControls.available && window.innerHeight > 500 ? '#touch-controls' : '.hud-bottom-center';
    const controls = document.querySelector(below)?.getBoundingClientRect();
    noticeEl.style.bottom = controls?.height ? `${Math.max(16, window.innerHeight - controls.top + 14)}px` : '';
    if (kind === 'citation') noticeEl.replaceChildren(citationTicket(text));
    else noticeEl.textContent = text;
    noticeEl.classList.add('show');
    noticeTimer = secs;
  }
  // The police's citation set out as a ticket off an officer's pad: the department, its number, when and where, the
  // vehicle, each charge with the law it's under, the most it could come to, the warning ticked, the officer's badge and
  // initials, and a barcode. (`text` as wanted.js writes it: a heading, a line a charge as "what — law", the maximum
  // penalty, and the officer's word last.)
  var shownTimeId = 'now'; // (var: selectTime may run before this line has)
  function citationTicket(text) {
    const lines = text.split('\n'), word = lines.length > 1 ? lines.pop() : '';
    const max = lines.findIndex((l) => l.startsWith('Maximum penalty:'));
    const penalty = max >= 0 ? lines.splice(max, 1)[0].replace('Maximum penalty: ', '') : '';
    const charges = lines.slice(1).map((l) => { const i = l.lastIndexOf(' — '); return i < 0 ? [l, ''] : [l.slice(0, i), l.slice(i + 3)]; });
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const field = (label, value, cls = '') => { const f = el('div', 'tk-field ' + cls); f.append(el('span', 'tk-label', label), el('span', 'tk-fill', value || '—')); return f; };
    const t = townTime(shownTimeId);
    const [y, mo, d] = t.date.split('-');
    const h = Math.floor(t.hour), m = Math.round((t.hour - h) * 60) % 60;
    const time = `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h % 24 < 12 ? 'AM' : 'PM'}`;
    const where = [...(elLocation?.querySelectorAll('.street-sign') || [])].map((s) => s.textContent).slice(0, 2).join(' & ');
    const vehicle = (controllerManager.activeMode === 'dog' ? controllerManager.entities.car
      : controllerManager.getActiveEntity())?.label || '';
    const rnd = (n) => Math.floor(Math.random() * n);
    const ticket = el('div', 'tk');
    const head = el('div', 'tk-head');
    const who = el('div', 'tk-who');
    who.append(el('div', 'tk-city', 'City of Ann Arbor'), el('div', 'tk-dept', 'Police Department'), el('div', 'tk-kind', 'Traffic Citation'));
    head.append(who, el('div', 'tk-no', `No. ${String(1e6 + rnd(9e6))}`));
    const row1 = el('div', 'tk-row');
    row1.append(field('Date', `${mo}/${d}/${y}`), field('Time', time));
    const sheet = el('div', 'tk-charges');
    const top = el('div', 'tk-charge tk-th');
    top.append(el('span', null, 'Violation'), el('span', null, 'Statute / Ordinance'));
    sheet.append(top);
    for (const [what, law] of charges) { const c = el('div', 'tk-charge'); c.append(el('span', 'tk-fill', what), el('span', 'tk-fill tk-law', law)); sheet.append(c); }
    const box = (label, on) => { const b = el('span', 'tk-box' + (on ? ' on' : '')); b.append(el('i', null, on ? '✕' : ''), document.createTextNode(label)); return b; };
    const disp = el('div', 'tk-field tk-disp');
    disp.append(el('span', 'tk-label', 'Disposition'), box('Warning', true), box('Civil infraction', false), box('Court', false));
    const foot = el('div', 'tk-row tk-foot');
    const sign = el('div', 'tk-field');
    sign.append(el('span', 'tk-label', 'Officer'), el('span', 'tk-fill', `Badge ${100 + rnd(900)}`), el('span', 'tk-sig', ['R.K.', 'J.M.', 'D.L.', 'A.T.', 'S.W.'][rnd(5)]));
    const bars = el('div', 'tk-bars');
    let g = '';
    for (let x = 0; x < 120;) { const w = 1 + rnd(3); if (rnd(2)) g += `<rect x="${x}" width="${w}" height="20"/>`; x += w; }
    bars.innerHTML = `<svg viewBox="0 0 120 20" preserveAspectRatio="none">${g}</svg>`;
    foot.append(sign, bars);
    ticket.append(head, row1, field('Location', where), field('Vehicle', vehicle), sheet);
    if (penalty) ticket.append(field('Maximum penalty', penalty, 'tk-wide'));
    ticket.append(disp);
    if (word) ticket.append(el('div', 'tk-note', word));
    ticket.append(foot);
    return ticket;
  }
  function tickNotice(dt) {
    // (Lamp: the police's citation is up long enough to read it through, but goes 3 s after the player drives off)
    if (noticeTimer > 3 && noticeEl?.classList.contains('citation') && Math.abs(controllerManager.getActiveEntity()?.speed ?? 0) > 4) noticeTimer = 3;
    if (noticeTimer > 0 && (noticeTimer -= dt) <= 0) noticeEl?.classList.remove('show');
  }

  // Airstairs the player got out of stand where they left them (airport.js leaveGround), to climb and jump off, and so
  // do the fuel truck and a tug with its carts as they were towed; the car they drove it as is hidden until they drive
  // it again (retakeGround, from the one of its kind nearest it)
  // (what each is called in the log, and a tug's carts' headings: called before this part of the start has run)
  function groundName(kind) { return { stairtruck: 'the airstairs', fueltruck: 'the fuel truck', tug: 'a baggage tug' }[kind]; }
  function cartYaws(c) { return (c.carts || []).map((t) => t.yaw); }
  function parkGround() {
    const c = controllerManager.entities.car;
    airportPart.made.leaveGround(c.position.x, c.position.z, c.heading, cartYaws(c));
    c.mesh.visible = false;
    log(`[airport] left ${groundName(c.machine)}`);
  }
  function retakeGround() {
    const c = controllerManager.entities.car, st = airportPart.made.nearestGround?.(c.position.x, c.position.z, 3, c.machine);
    if (!st) return;
    airportPart.made.takeGround(st.i);
    c.cartsFrom = st.yaws;
    c.position.set(st.x, controllerManager.getGroundHeight(st.x, st.z, 'car'), st.z);
    c.heading = st.yaw;
    c.prevX = c.position.x;
    c.prevZ = c.position.z;
    c.mesh.position.copy(c.position);
    c.mesh.rotation.y = c.heading;
  }

  // The motorboat the player had, left floating where it is, when they take another boat
  function stowBoat() {
    const k = controllerManager.entities.kayak;
    if (k.boat === 'motorboat') truckRigs.floatBoat(k.position.x, k.position.z, k.heading, k.boatHex,
      k.beached || k.ashore ? { y: k.position.y, pitch: k.trim || 0, roll: k.lean || 0 } : null);
  }
  // Getting out of it over an empty boat trailer in the water: back up on its bunks, the player beside it
  function loadBoat(on) {
    const cm = controllerManager, k = cm.entities.kayak;
    if (on === 'own') cm.setTrailerBoat(true, k.boatHex); else truckRigs.setBoat(on, true);
    homeKayak();
    log('[boat] loaded back on its trailer');
  }
  // the player's boat a kayak again, back at its start
  function homeKayak() {
    const cm = controllerManager, k = cm.entities.kayak;
    cm.dressBoat('kayak');
    const home = SCENIC_STARTS.kayak;
    k.position.set(home.x, waterLevel(home.x, home.z) ?? k.position.y, home.z);
    k.heading = home.heading;
    k.mesh.position.copy(k.position);
    k.mesh.rotation.y = k.heading;
    k.leftEmpty = true;
  }
  // G (the pad's up, the touch button): what's towed let go from the driver's seat, or taken on again (controllers.js
  // towAction). The boat first, afloat or on land, then the trailer, which is then a ramp (trailers.js); backed up to
  // one left, it's hitched; an empty boat trailer backed up to a boat takes it on
  function detachBoat() {
    const cm = controllerManager, t = cm.entities.car.trailer, act = cm.towAction();
    if (!act) return false;
    const at = cm.entities.car.position;
    if (act.does === 'lift') liftCar(cm.entities.car, cm, act);
    else if (act.does === 'lower') { const down = lowerCar(cm.entities.car, cm); if (down?.collider) addColliders([down.collider]); }
    else if (act.does === 'haul') {
      cm.setTrailerBoat(true, act.haul.hex);
      if (act.haul.own) homeKayak(); else truckRigs.liftBoat(act.haul.b);
      log('[boat] hauled onto the trailer');
    } else if (act.does === 'launch') {
      const off = cm.ownBoatAfloat();
      truckRigs.floatBoat(off.x, off.z, off.yaw, t.thex);
      cm.setTrailerBoat(false);
      log('[boat] let go off its trailer');
    } else if (act.does === 'unload') {
      cm.unloadBoat(act.x, act.z);
      log('[boat] let down off its trailer');
    } else if (act.does === 'unhitch') {
      cm.unhitchTrailer();
      log(`[rigs] unhitched the ${t.kind} trailer`);
    } else {
      cm.hitchTrailer(act.l);
      log(`[rigs] hitched the ${act.l.trailer} trailer`);
    }
    if (act.does === 'launch') audioSystem.cue('splash', { x: at.x, y: at.y, z: at.z }, 0.5);
    else audioSystem.cue('door', at, 0.7);
    rumble(0, 0.3, 0.4, 0.15);
    savePlayerState();
    watchBoat();
    return true;
  }
  // G, the pad's up or the tow button held SLING_HOLD seconds: the trailer let go at any speed, still rolling, so a
  // trailer (and its boat) can be slung; a tap still does only what it does stopped or creeping (towAction), so the pad's
  // up zooming the camera at speed never drops it. `done`: what this press did is done (a tap's action, or the sling)
  const SLING_HOLD = 0.4;
  const towHold = { key: false, pad: false, touch: false, t: 0, done: false, padSiren: false };
  const towingNow = () => { const c = controllerManager.entities.car; return controllerManager.activeMode === 'car' && !!(c.trailer?.placed || c.lifted); };
  function tickTowHold(dt) {
    if (!(towHold.key || towHold.pad || towHold.touch)) { towHold.t = 0; towHold.done = false; return; }
    towHold.t += dt;
    if (towHold.done || towHold.t < SLING_HOLD) return;
    towHold.done = true;
    const cm = controllerManager, c = cm.entities.car, t = c.trailer;
    // (the tow truck lets go of the car on its lift)
    if (cm.activeMode === 'car' && c.lifted && !mapSystem.isFullMapOpen) {
      const down = lowerCar(c, cm, true);
      if (down?.collider) addColliders([down.collider]);
      audioSystem.cue('door', c.position, 0.7);
      rumble(0, 0.5, 0.6, 0.2);
      savePlayerState();
      watchBoat();
      return;
    }
    if (cm.activeMode !== 'car' || !t?.placed || mapSystem.isFullMapOpen) return;
    cm.unhitchTrailer();
    log(`[rigs] slung the ${t.kind} trailer at ${Math.abs(c.speed).toFixed(1)} m/s`);
    audioSystem.cue('door', c.position, 0.7);
    rumble(0, 0.5, 0.6, 0.2);
    savePlayerState();
    watchBoat();
  }
  // each quarter second: whether the key hints offer to launch or load the boat
  function watchBoat(force = false) {
    const cm = controllerManager, load = cm.activeMode === 'kayak' && !!cm.trailerToLoad(), car = cm.entities.car;
    const words = { haul: 'Load the boat', launch: 'Launch boat', unload: 'Unload boat', unhitch: 'Unhitch trailer', hitch: 'Hitch trailer', lift: 'Lift the car', lower: 'Set it down' }[cm.towAction()?.does]
      || (cm.activeMode === 'car' && (car.trailer?.placed || car.lifted) ? 'Hold to unhitch' : '');
    const changed = words !== towWords || load !== boatLoad;
    // The same button slips the leash on foot. A quarter-second
    // trailer poll must never overwrite it, or reuse it in a truck.
    if (cm.activeMode === 'car' && (force || words !== towWords)) touchControls.setTow(words);
    towWords = words; boatLoad = load;
    if (changed) renderControlHints(cm.activeMode);
  }

  // Share the normal handoff when starting a ride from the menu. The truck lift, trailer,
  // train or special vehicle must be returned to its world owner before changing bodies.
  function leaveVehicle(cm, car) {
    // (a car on the tow truck's lift set down where it is first)
    if (car.lifted) { const down = lowerCar(car, cm); if (down?.collider) addColliders([down.collider]); }
    // the car the player had is left parked where it is (a machine from the road work, back on the ground there)
    let drop = { ...cm.carLook, x: car.position.x, z: car.position.z, yaw: car.heading,
      y: car.airborne ? 0 : Math.max(0, car.position.y - cm.getGroundHeight(car.position.x, car.position.z, 'car', -Infinity)) };
    // (a train they had stands on its line where they left it: railways.js)
    if (car.train) { cm.leaveTrain(); drop = null; }
    else if (GROUND_KINDS.has(car.machine)) { airportPart.made.leaveGround(drop.x, drop.z, drop.yaw, cartYaws(car)); drop = null; }
    else if (car.special) { addColliders(specials.leave(cm.carLook, drop.x, drop.z, drop.yaw)); dropColliderCells(); drop = null; }
    else if (car.machine) { roadWork.leave(drop.x, drop.z, drop.yaw); dropColliderCells(); drop = null; }
    // a semi left parked whole, trailer and all; a pickup left parked with its trailer behind it (trailers.js)
    else if (car.rig === 'semi') { addColliders(truckRigs.leave(cm.carLook, drop.x, drop.z, drop.yaw, car.trailer?.yaw ?? drop.yaw)); dropColliderCells(); drop = null; }
    else if (car.trailer) {
      addColliders(truckRigs.leaveTrailer(cm.carLook, drop.x, drop.z, drop.yaw, car.trailer.yaw ?? drop.yaw));
      dropColliderCells();
      delete drop.trailer; delete drop.thex;
    }
    return drop;
  }

  function getInOrOut() {
    if (instruments.active) { instruments.close(); return; }
    if (artViewer.active) { artViewer.close(); return; }
    if (mapSystem.isFullMapOpen) return;
    const cm = controllerManager;
    const was = cm.activeMode;
    // a bus: on at a stop, where its driver waits for the player, and off at the next one
    const p = cm.entities.person;
    // golf: from a tee, a round; while playing, stopped
    if (was === 'person' && sledding.active) { sledding.quit(true); return; }
    if (was === 'person' && discGolf.active) { discGolf.quit(); return; }
    if (was === 'person' && golf.active) { golf.quit(); return; }
    if (was === 'person' && fishing.active) { fishing.quit(); return; }
    if (was === 'person' && hookGame.active) { hookGame.quit(); return; }
    const free = was === 'person' && !p.sitting && !p.swing && !p.fallen && !p.chute && !p.onBus;
    if (free || (was === 'dog' && !dog.passenger.exiting)) {
      const lift = towerLift();
      if (lift) {
        teleportTo(lift.x, lift.z, lift.heading, 0, lift.floor);
        showNotice(lift.notice, 2);
        return;
      }
      const keys = keyboardAt(cm.getActiveEntity().position, cm.walkIns);
      if (keys) {
        if (free && keys.seat) cm.sitDown(keys.seat);
        instruments.open(keys);
        return;
      }
      const slides = projectorAt(cm.getActiveEntity().position,cm.walkIns);
      if (slides) { slides.toggle(audioSystem); return; }
      const work = nearbyArt();
      if (work) { artViewer.open(work); return; }
    }
    if (free) {
      if (dog.enter()) return;
      const hill = sledding.launchAt(p.position);
      if (hill) { toSledHill(hill); return; }
      const disc = discTeeAt(p.position.x, p.position.z);
      if (disc) { discGolf.start(disc); return; }
      if (paintedRock.near(p.position)) { paintRock(); return; }
      const tee = teeToPlay(p);
      if (tee >= 0) { golf.start(tee); return; }
      const spot = spotToFish(p);
      if (spot >= 0) { fishing.start(spot); return; }
      if (hookGameNear(p)) { hookGame.start(); return; }
      const angell = angellAction(p.position);
      if (angell) {
        if (!angell.tube) {
          // Switch between two actual landings. The normal teleport
          // resets stride, dog, camera, touch and stick state together.
          teleportTo(angell.x, angell.z, angell.heading, 0, angell.floor);
          audioSystem.town.onOpen('Angell', p.position);
        } else {
          const optics = telescope(angell.tube, moonPart.made, southDial(), starsAt(cameraSystem.camera));
          if (optics) cameraSystem.binoculars.start('telescope', optics);
        }
        return;
      }
      if (cm.walkIns?.counter?.action(p,cameraSystem,cm)) return;
    }
    // on a bench, a chair or the bleachers: up again; on a swing, a jump off it
    if (was === 'person' && p.sitting) { cm.standUp(); return; }
    if (was === 'person' && p.swing) { cm.leaveSwing(); return; }
    if (was === 'person' && p.onBus) {
      const ride = trafficSystem.busRide();
      if (ride && !ride.stopped && !ride.gone) {
        if (trafficSystem.requestBusStop() && ride.nextStop) showNotice(`Stop requested · ${ride.nextStop}`);
        return;
      }
      cm.getOffBus(trafficSystem.leaveBus());
      if (dog.companion.activity === 'bus') selectMode('dog');
      audioSystem.cue('door', p.position, 0.7);
      log('[bus] got off');
      savePlayerState();
      return;
    }
    // beside a bus's driver's door, at the front on its left: its wheel taken, the bus off its route (traffic.js
    // driveBus); its passengers' door is the other side
    const from = was === 'dog' ? dog.position : p.position;
    const nearby = was === 'dog' ? cm.enterOrExit() : null;
    if (nearby?.hill) { toSledHill(nearby.hill); return; }
    const atWheel = was === 'person' && !p.fallen && !p.chute && trafficSystem.driveBus(from.x, from.z, 2.5, true);
    if (nearby?.onBus || (was === 'person' && !p.fallen && !atWheel)) {
      const ride = trafficSystem.boardBus(from.x, from.z, 5, false, cm);
      if (!ride && nearby?.onBus) return;
      if (ride) {
        if (nearby?.onBus || dog.following) {
          dog.companion.board('person','bus');
          selectMode('person');
        }
        cm.getOnBus(ride);
        watchAction('person', true);
        audioSystem.cue('door', p.position, 0.7);
        showNotice(ride.route ? `Route ${ride.route} to ${ride.headsign}` : 'On the bus');
        log(`[bus] got on${ride.route ? ` route ${ride.route}` : ''}`);
        return;
      }
    }
    // (a train's driver climbs down only once it's stopped or all but: controllers.js TRAIN_STEP_DOWN)
    if (was === 'car' && cm.entities.car.train && Math.abs(cm.entities.car.train.v) > TRAIN_STEP_DOWN) {
      showNotice('Stop the train to climb down');
      return;
    }
    const onto = was === 'kayak' ? cm.trailerToLoad() : null;
    const choice = was === 'dog' ? nearby : atWheel ? { mode: 'car', bus: true } : cm.enterOrExit(parkedCars, trafficSystem);
    if (!choice) {
      if (was === 'dog') dog.interact();
      if (was === 'person') cm.walkIns?.counter?.consume();
      return;
    }
    if (choice.bus) { p.riding = 'car'; cm.entities.car.leftEmpty = false; }
    if (choice.sit) { cm.sitDown(choice.sit); return; }
    if (choice.swing) { cm.boardSwing(choice.swing); return; }
    const car = cm.entities.car;
    let drop = null;
    if (choice.parked || choice.moving || choice.machine || choice.rack || choice.ground || choice.semi || choice.special || choice.bus || choice.train) {
      drop = leaveVehicle(cm, car);
      if (choice.semi) {
        // a semi off a loading dock (trailers.js); the car the player had is left parked
        if (drop) { const done = parkedCars.take(null, drop); if (done?.collider) addColliders([done.collider]); }
        const got = truckRigs.take(choice.semi.rig);
        cm.restyleCar({ ...got.look, tyaw: got.tyaw });
        cm.stopCar(car);
        car.position.set(got.x, cm.getGroundHeight(got.x, got.z, 'car'), got.z);
        car.heading = got.yaw;
        car.prevX = car.position.x;
        car.prevZ = car.position.z;
        car.mesh.position.copy(car.position);
        car.mesh.rotation.y = car.heading;
        log(`[rigs] climbed into a ${got.look.trailer === 'flatbed' ? 'flatbed' : 'box trailer'} semi at a loading dock`);
      }
      if (choice.ground) {
        // the airport's airstairs, fuel truck or a baggage tug, driven off its spot; the car the player had is left parked
        if (drop) { const done = parkedCars.take(null, drop); if (done?.collider) addColliders([done.collider]); }
        const st = choice.ground;
        cm.restyleCar(airportPart.made.takeGround(st.i));
        car.cartsFrom = st.yaws; // (a tug's carts as they stood)
        cm.stopCar(car);
        car.position.set(st.x, cm.getGroundHeight(st.x, st.z, 'car'), st.z);
        car.heading = st.yaw;
        car.prevX = car.position.x;
        car.prevZ = car.position.z;
        car.mesh.position.copy(car.position);
        car.mesh.rotation.y = car.heading;
        log(`[airport] drove off in ${groundName(st.kind)}`);
      }
      if (choice.special) {
        // a snowplow, a tow truck or a trail buggy (special-vehicles.js); the car the player had is left parked
        if (drop) { const done = parkedCars.take(null, drop); if (done?.collider) addColliders([done.collider]); }
        const sp = choice.special, look = specials.take(sp.v);
        dropColliderCells();
        cm.restyleCar(look);
        cm.stopCar(car);
        car.position.set(sp.x, cm.getGroundHeight(sp.x, sp.z, 'car'), sp.z);
        car.heading = sp.yaw;
        car.prevX = car.position.x;
        car.prevZ = car.position.z;
        car.mesh.position.copy(car.position);
        car.mesh.rotation.y = car.heading;
        log(`[specials] climbed into a ${look.kind}`);
      }
      if (choice.bus) {
        // a city bus or a Blue Bus out of traffic, as it was going (special-vehicles.js draws it); the car the player
        // had is left parked
        if (drop) { const done = parkedCars.take(null, drop); if (done?.collider) addColliders([done.collider]); }
        const got = trafficSystem.driveBus(from.x, from.z, 2.5);
        cm.restyleCar({ kind: 'bus', hex: got.hex, style: got.style });
        cm.stopCar(car);
        car.position.set(got.x, cm.getGroundHeight(got.x, got.z, 'car'), got.z);
        car.heading = got.yaw;
        car.prevX = car.position.x;
        car.prevZ = car.position.z;
        car.speed = got.speed;
        car.mesh.position.copy(car.position);
        car.mesh.rotation.y = car.heading;
        log(`[bus] took the wheel of a ${car.label === 'Blue Bus' ? 'Blue Bus' : 'city bus'}`);
      }
      if (choice.train) {
        // a train's locomotive, from beside its cab (railways.js): it's the player's to drive along its line, off its
        // timetable; the car the player had is left parked
        if (drop) { const done = parkedCars.take(null, drop); if (done?.collider) addColliders([done.collider]); }
        cm.boardTrain(choice.train.t, choice.train.back);
        log(`[rail] climbed into the ${choice.train.t.label}'s ${choice.train.back ? 'rear ' : ''}cab`);
      }
      if (choice.machine) {
        if (drop) { const done = parkedCars.take(null, drop); if (done?.collider) addColliders([done.collider]); }
        const m = choice.machine;
        const look = roadWork.take(m.machine);
        dropColliderCells();
        cm.restyleCar(look);
        cm.stopCar(car);
        car.position.set(m.x, cm.getGroundHeight(m.x, m.z, 'car'), m.z);
        car.heading = m.yaw;
        car.prevX = car.position.x;
        car.prevZ = car.position.z;
        car.mesh.position.copy(car.position);
        car.mesh.rotation.y = car.heading;
        log(`[car] climbed into ${look.kind === 'dumptruck' ? 'a dump truck' : 'an excavator'} at the road work`);
      }
    }
    if (choice.rack) {
      // a bike borrowed off a rack or an e-bike dock (bike-racks.js); the car the player had is left parked
      if (drop) { const done = parkedCars.take(null, drop); if (done?.collider) addColliders([done.collider]); }
      const look = (choice.rack.from || racksPart.made).take(choice.rack.slot);
      cm.restyleCar(look);
      cm.stopCar(car);
      car.position.set(choice.rack.x, cm.getGroundHeight(choice.rack.x, choice.rack.z, 'car'), choice.rack.z);
      car.heading = choice.rack.yaw;
      car.prevX = car.position.x;
      car.prevZ = car.position.z;
      car.mesh.position.copy(car.position);
      car.mesh.rotation.y = car.heading;
      log(`[bike racks] borrowed a ${look.kind}`);
    }
    if (choice.parked || choice.moving) {
      const taken = choice.moving ? trafficSystem.takeCar(from.x, from.z, 5, () => cm.carLook, choice.moving) : null;
      if (choice.moving && !taken) { cm.entities.person.riding = null; return; }
      // (a parked pickup with a trailer hitched takes it along: trailers.js)
      const tow = choice.parked && choice.parked.kind === 'pickup' ? truckRigs.trailerAt(choice.parked.x, choice.parked.z) : null;
      const done = parkedCars.take(choice.parked || null, drop);
      if (done?.collider) addColliders([done.collider]);
      const look = choice.moving ? taken : done.look;
      if (tow && look) Object.assign(look, truckRigs.takeTrailer(tow));
      const at = choice.moving ? taken : choice.parked;
      cm.restyleCar(look, choice.parked);
      cm.stopCar(car);
      // (a parked car up on a parking structure's deck or roof: at the deck under it within a step of where the player
      // stood to get in, as well as the height it was parked at, so it stays up there with them)
      const parkedY = cm.getGroundHeight(at.x, at.z, 'car', choice.parked ? -Infinity : taken.y) + (choice.parked?.y || 0);
      const stoodY = choice.parked ? cm.getGroundHeight(at.x, at.z, 'car', cm.entities.person.position.y) : -Infinity;
      car.position.set(at.x, Math.max(parkedY, stoodY), at.z);
      car.heading = choice.moving ? taken.yaw : choice.parked.yaw;
      car.prevX = car.position.x;
      car.prevZ = car.position.z;
      if (choice.moving) car.speed = taken.speed;
      car.mesh.position.copy(car.position);
      car.mesh.rotation.y = car.heading;
      log(choice.moving ? `[car] took a ${look.kind} out of traffic` : `[car] took a parked ${look.kind}`);
      rideTips(look.kind);
    }
    if (choice.launch || choice.runabout) {
      // a boat floated off its trailer, or one left floating: the player's boat becomes it (trailers.js)
      const k = cm.entities.kayak, b = choice.runabout;
      const thex = b ? b.thex : choice.launch.thex, at = b || choice.launch.at, heading = b ? b.yaw : at.yaw;
      const { x, z } = at;
      stowBoat();
      if (b) truckRigs.liftBoat(b);
      else if (choice.launch.own) cm.setTrailerBoat(false);
      else truckRigs.setBoat(choice.launch.t, false);
      cm.dressBoat('motorboat', thex);
      liveryPart.made.release();
      docksPart.made.release();
      kayakLaunches.release();
      riverPeoplePart.made.release?.();
      k.position.set(x, b?.dry ? b.y : waterLevel(x, z) ?? k.position.y, z);
      k.beached = !!b?.dry;
      k.heading = heading;
      k.speed = k.driftX = k.driftZ = k.turnVel = 0;
      k.mesh.position.copy(k.position);
      k.mesh.rotation.y = k.heading;
      log('[boat] took a motorboat');
    }
    if (choice.beach || choice.boat || choice.tied) { stowBoat(); riverPeoplePart.made.release?.(); }
    if (choice.beach) {
      // a kayak off the bank: the player's own goes in the water beside it, facing downstream
      const k = cm.entities.kayak, put = kayakLaunches.take(choice.beach.i);
      cm.dressBoat('kayak', put.hex);
      liveryPart.made.release();
      docksPart.made.release();
      k.position.set(put.x, put.y ?? k.position.y, put.z);
      k.heading = cm.downstreamHeading(put.x, put.z, k.heading);
      k.speed = k.driftX = k.driftZ = k.turnVel = 0;
      k.mesh.position.copy(k.position);
      k.mesh.rotation.y = k.heading;
      log(`[kayak] put in at ${choice.beach.name}`);
    }
    if (choice.boat) {
      // a kayak or pedal boat from the Gallup Park livery: the player's boat becomes it, there (gallup-livery.js)
      const k = cm.entities.kayak, put = liveryPart.made.take(choice.boat.i);
      cm.dressBoat(put.kind, put.hex);
      docksPart.made.release();
      kayakLaunches.release();
      k.position.set(put.x, put.y, put.z);
      k.heading = put.heading ?? cm.downstreamHeading(put.x, put.z, k.heading);
      k.speed = k.driftX = k.driftZ = k.turnVel = 0;
      k.mesh.position.copy(k.position);
      k.mesh.rotation.y = k.heading;
      log(`[livery] took a ${put.kind === 'paddleboat' ? 'pedal boat' : 'kayak'}`);
    }
    if (choice.tied) {
      // a boat tied up at a dock: the player's boat becomes it, there, and its spot stands empty (boat-docks.js)
      // (a canoe, a kayak or a rowboat, in its own colour: player-boats.js)
      const k = cm.entities.kayak, put = docksPart.made.take(choice.tied.i);
      cm.dressBoat(put.kind, put.hex);
      liveryPart.made.release();
      kayakLaunches.release();
      k.position.set(put.x, put.y, put.z);
      k.heading = put.heading;
      k.speed = k.driftX = k.driftZ = k.turnVel = 0;
      k.mesh.position.copy(k.position);
      k.mesh.rotation.y = k.heading;
      log(`[docks] took a ${put.kind} off a dock`);
    }
    if (choice.river) {
      // a kayaker or a tuber on the river, reached from the bank or come alongside: they climb out, and the player has
      // their kayak or tube, there (river-people.js); the boat the player had goes back where it came from
      const k = cm.entities.kayak, put = riverPeoplePart.made.take(choice.river.i);
      if (put) {
        stowBoat();
        cm.dressBoat(put.kind, put.hex);
        liveryPart.made.release();
        docksPart.made.release();
        kayakLaunches.release();
        k.position.set(put.x, waterLevel(put.x, put.z) ?? put.y, put.z);
        k.heading = put.heading;
        k.speed = k.driftX = k.driftZ = k.turnVel = 0;
        k.mesh.position.copy(k.position);
        k.mesh.rotation.y = k.heading;
        log(`[river] took over a ${put.kind === 'tube' ? 'tuber\'s tube' : 'kayaker\'s kayak'}`);
      }
    }
    if (choice.pad) {
      // a helicopter or plane off the airport's apron (airport.js): it's the player's now, and its spot stands empty;
      // or the police helicopter off its spot there (police-heli.js), the one taken before back in its own
      const h = cm.entities.helicopter;
      const cop = choice.pad.police;
      if (cop) { airportPart.made.release(); save('playerCraft', 'police'); }
      const was = cop ? { ...choice.pad, kind: 'police' } : airportPart.made.take(choice.pad.i);
      airportPart.made.dress(h, was.kind, was.paint);
      h.position.set(was.x, restingHeight(was.x, was.z), was.z);
      h.heading = was.heading;
      h.speed = h.verticalSpeed = h.pitchAngle = h.rollAngle = 0;
      h.mesh.position.copy(h.position);
      h.mesh.rotation.y = h.heading;
      log(`[airport] took ${cop ? 'the police helicopter' : choice.pad.i === 'circuit' ? 'the plane waiting on the runway' : `a parked ${was.kind}`}`);
      // (the police helicopter's spot stands empty at once, not a frame later: policeHeliHome)
      if (cop) policeHeliHome();
    }
    if (choice.mode === 'car' && !choice.ground && !choice.parked && !choice.moving && !choice.rack && !choice.machine &&
      GROUND_KINDS.has(car.machine) && !airportPart.made.groundHeld) airportPart.made.claimGround?.(car.position.x, car.position.z, car.machine);
    if (was === 'dog' || dog.following) dog.board(choice.mode);
    selectMode(dog.riding && choice.mode === 'person' && !choice.jump ? dog.exitMode : choice.mode, choice.exit);
    if (choice.rack && !choice.rack.from) cm.beginPickup(choice.rack.slot);
    const stairsLeft = choice.mode === 'person' && was === 'car' && GROUND_KINDS.has(car.machine) && airportPart.made.groundHeld;
    if (stairsLeft) parkGround();
    if (onto && choice.mode === 'person') loadBoat(onto);
    if (choice.jump) cm.bailOut(choice.jump);
    // (airstairs or a ground truck jumped out of on the move stand where they were left: the truck they're driven as
    // doesn't roll on without them, which left a second one to drive away from the first)
    if (stairsLeft && car.coasting) { car.coasting = false; cm.stopCar(car); }
    if (choice.jump === 'chute') watchAction('person', true);
    if (choice.rack) {
      const slot = choice.rack.slot;
      if (!choice.rack.from && !slot.rest && (slot.side || slot.dock != null)) audioSystem.cue('bikeLock', slot);
    } else if (!car.bike && !car.cab?.layout && !cm.doorMove && (choice.mode === 'car' || was === 'car')) {
      cm.onDoorShut(cm.getActiveEntity().position);
    }
    savePlayerState();
  }

  function resetChaseView(entry = null) {
    cameraSystem.resetForTeleport(entry);
    selectCamera('chase');
  }

  function selectCamera(camId, snap = false) {
    cameraSystem.setCameraPreset(camId, snap);
    cameraButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-camera') === cameraSystem.activePresetId);
    });
    const preset = cameraSystem.getActivePreset();
    if (elCamera) elCamera.textContent = preset.name;
    const short = { chase: 'Chase', pov: 'First person', drone: 'Aerial' }[preset.id] || preset.name;
    const cbName = document.getElementById('cb-camera-name');
    if (cbName) cbName.textContent = short;
  }

  // V, Shift+V, controller Y and the arrows beside the camera name.
  function cycleCamera(step) {
    selectCamera(nextFollowCamera(cameraSystem.activePresetId, step), true);
  }

  // What stands in the road that traffic stops for rather than drives through (traffic.js setStillBodies): the vehicles
  // the player isn't in (the car stepped out of, the bike or bicycle left, the helicopter set down), and the cars the
  // player left or a crash set rolling (parked-cars.js loose). Each with its position, heading and half sizes;
  // traffic.js passes over the one the player is in and those off the ground or far off.
  const stillList = [], looseList = [];
  const bicycleBody = { position: null, heading: 0, boxW: 0.35, boxL: 0.95 };
  const heliBody = { position: null, heading: 0, boxW: 1.3, boxL: 4.2 };
  const bodyOf = (e, box) => { box.position = e.position; box.heading = e.heading; return box; };
  function stillBodies() {
    stillList.length = 0;
    const active = controllerManager.getActiveEntity();
    for (const [mode, e] of Object.entries(controllerManager.entities)) {
      if (e === active || mode === 'person' || mode === 'kayak' || !e?.position) continue;
      stillList.push(mode === 'cyclist' ? bodyOf(e, bicycleBody) : mode === 'helicopter' ? bodyOf(e, heliBody) : e);
    }
    // the trailer behind the player's semi or pickup, driven or left (controllers.js makeTrailer)
    if (controllerManager.entities.car.trailer?.placed) stillList.push(controllerManager.entities.car.trailer.body);
    // and the car on the tow truck's lift (special-vehicles.js)
    if (controllerManager.entities.car.lifted) stillList.push(controllerManager.entities.car.lifted.body);
    for (const l of truckRigs.loose) stillList.push(truckRigs.bodyOf(l));
    // what's been knocked down and lies there (layDown)
    for (const b of lying) stillList.push(b);
    parkedLife.doorways(stillList);
    for (const c of parkedCars.loose?.(looseList) || []) {
      const o = c.collider.obb;
      stillList.push({ position: { x: o.cx, y: c.g + c.y, z: o.cz }, heading: c.yaw, boxW: c.halfW, boxL: c.halfL });
    }
    return stillList;
  }

  // How many people and cars are out: by Ann Arbor's hour, weekday and U-M's term (town-clock.js, for the hour shown:
  // the real one under Now, a look's own), and fewer people in rain, snow or hard cold
  function crowdBusy(timeId) {
    const t = townTime(timeId);
    const w = timeId === 'now' ? lightingSystem.weather : null;
    // (by the kind weather.js made of the report, as the rain and snow that fall are)
    const wet = w && (w.amount > 0 || w.kind === 'rain' || w.kind === 'storm' || w.kind === 'snow') ? 0.6 : 1;
    const cold = w && w.tempF != null && w.tempF < 25 ? 0.75 : 1;
    trafficSystem.setTrafficShare?.(trafficShare(t));
    highwayTraffic.setShare?.(Math.min(1, trafficShare(t) * 1.1));
    arterialTraffic.setShare?.(trafficShare(t));
    return [wet * cold, crowdShares(t)];
  }

  // The selected instant drives the "now" sky and shops. Real weather
  // and snow refresh independently behind it, ready for Live now.
  let liveWeather = calendarTime() == null && lightingSystem.weather || FAIR, dateRequest = 0, pendingWeather = false;
  function refreshWorldDate() {
    moonPart.made.setPhase?.();
    poolsPart.made.setSeason?.();
    landmarks.made.buhr.rink.setSeason();
    if (!refreshSeason()) lookAtNight();
  }
  function chooseDate(ms, lookup, preview, seconds = 1.1) {
    const request = ++dateRequest;
    setCalendarTime(ms);
    pendingWeather = ms != null && preview === undefined;
    lightingSystem.weather = ms == null ? liveWeather : preview || FAIR;
    showSnow(ms == null ? liveSnow : groundCover(preview?.depth || 0));
    refreshWorldDate();
    selectTime('now', seconds);
    if (pendingWeather) lookup.then(w => {
      if (request !== dateRequest) return;
      pendingWeather = false;
      lightingSystem.weather = w || FAIR;
      showSnow(groundCover(w?.depth || 0));
      if (lightingSystem.activePresetId === 'now') selectTime('now', 0.6);
    });
  }
  createCalendar(chooseDate, (event, ms) => visitEvent(event, ms));

  // (`seconds`: the player's own change of time of day, blended over a couple of seconds)
  function selectTime(timeId, seconds = 0) {
    shownTimeId = timeId;
    lightingSystem.applyPreset(timeId, timeId === 'now', seconds, worldNow());
    setStreetLife(timeId, lightingSystem.weather); // the hour, date and weather the people go by (street-life.js)
    setShopHour(townTime(timeId).hour); // which kinds of business are open (shop-types.js)
    trafficSystem.setCrowdBusy?.(...crowdBusy(timeId));
    // rain or snow falls only under the real sky, and only then are the roads wet or slippery (road-feel.js)
    precipitation.set(timeId === 'now' ? lightingSystem.weather : null);
    setRoadWeather(timeId === 'now' ? lightingSystem.weather : null);
    fallingLeaves.set(timeId === 'now' ? lightingSystem.weather : null);
    colorGrade.applyPreset(lightingSystem.lookId, lightingSystem.lookBlend, seconds);
    timeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-time') === timeId && (timeId !== 'now' || calendarTime() == null));
    });
    describeCalendar(timeId, lightingSystem.weather, pendingWeather);
    if (timeId === 'now') describeNow();
  }
  // "Now": Ann Arbor's real sky, its sunrise and sunset worked out here, put on again every minute
  let nowCheckedAt = Date.now();
  let releaseFrame = 0, freedSinceReport = 0, reportedAt = 0;
  function describeNow() {
    const btn = document.getElementById('time-now');
    if (!btn) return;
    const { rise, set } = sunTimes(Date.now());
    const at = (t) => (t ? new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/Detroit', hour: 'numeric', minute: '2-digit' }) : '-');
    btn.title = `Now in Ann Arbor · sunrise ${at(rise)}, sunset ${at(set)}`;
    const label = btn.querySelector('.seg-label');
    const w = liveWeather;
    const temp = w && w.tempF != null ? ` · ${w.tempF}°` : '';
    if (label) label.textContent = `Now · ${at(Date.now())}${temp}`;
    if (w && w.live) btn.title += ` · ${w.text}${w.tempF != null ? `, ${w.tempF}°F` : ''}`;
  }

  // Popovers (native [popover]: light dismiss & Esc for free) open against the control that toggles them: data-anchor
  // names the element they sit above / below, data-align the one whose right edge they line up with
  const popovers = document.querySelectorAll('.popover[popover]');
  const supportsPopover = typeof HTMLElement.prototype.togglePopover === 'function';
  function closePopovers() {
    if (!supportsPopover) return;
    popovers.forEach((pop) => {
      if (pop.matches(':popover-open')) pop.hidePopover();
    });
  }
  popovers.forEach((pop) => {
    const invoker = document.querySelector(`[popovertarget="${pop.id}"]:not(.compact-btn)`);
    pop.addEventListener('beforetoggle', (e) => {
      const open = e.newState === 'open';
      if (invoker) invoker.classList.toggle('is-open', open);
      if (!open) document.querySelectorAll(`#compact-bar [popovertarget="${pop.id}"]`).forEach((b) => b.classList.remove('is-open'));
      if (open) position();
    });
    function position() {
      // on a touch screen or in a narrow window every list opens from the one bar at the bottom, lined up under its own button
      const shown = document.getElementById('compact-bar');
      const bar = shown && getComputedStyle(shown).display !== 'none' ? shown : null;
      const barBtn = bar && bar.querySelector(`[popovertarget="${pop.id}"]`);
      const anchor = barBtn ? bar : document.getElementById(pop.dataset.anchor) || invoker;
      const align = barBtn || document.getElementById(pop.dataset.align) || invoker;
      if (barBtn) barBtn.classList.add('is-open');
      if (!anchor || !align) return;
      const r = anchor.getBoundingClientRect();
      const spaceAbove = Math.max(0, r.top - 20);
      const spaceBelow = Math.max(0, window.innerHeight - r.bottom - 20);
      let above = pop.dataset.side === 'above';
      // The camera control moves to the top on touch screens; open toward the available space.
      if ((above ? spaceAbove : spaceBelow) < 160) above = spaceAbove > spaceBelow;
      if (pop.id === 'teleport-popover') {
        // The keyboard may occupy most of a landscape phone without
        // changing the layout viewport. Use the visible part for results.
        const view = window.visualViewport;
        const right = Math.max(8, window.innerWidth - align.getBoundingClientRect().right);
        pop.style.right = `${Math.min(right, Math.max(8, window.innerWidth - 314))}px`;
        if (view && view.height + 70 < window.innerHeight) {
          pop.style.top = `${view.offsetTop + 6}px`;
          pop.style.bottom = 'auto';
          pop.style.maxHeight = `${Math.max(0, view.height - 12)}px`;
          return;
        }
      } else if (pop.id === 'calendar-popover') {
        pop.style.right = 'auto';
        pop.style.left = `${Math.max(8, Math.min(window.innerWidth - 344, align.getBoundingClientRect().left))}px`;
      } else if (barBtn && barBtn.id === 'cb-mode') {
        pop.style.right = 'auto';
        pop.style.left = `${Math.max(8, r.left)}px`;
      } else {
        pop.style.left = 'auto';
        pop.style.right = `${Math.max(8, window.innerWidth - (barBtn ? r.right : align.getBoundingClientRect().right))}px`;
      }
      if (above) {
        pop.style.top = 'auto';
        pop.style.bottom = `${window.innerHeight - r.top + 8}px`;
        pop.style.maxHeight = `${spaceAbove}px`;
      } else {
        pop.style.bottom = 'auto';
        pop.style.top = `${r.bottom + 8}px`;
        pop.style.maxHeight = `${spaceBelow}px`;
      }
    }
    if (pop.id === 'teleport-popover') {
      const reposition = () => { if (pop.matches(':popover-open')) position(); };
      window.addEventListener('resize', reposition);
      window.visualViewport?.addEventListener('resize', reposition);
      window.visualViewport?.addEventListener('scroll', reposition);
    }
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      travelBy(btn.dataset.mode);
      if (btn.classList.contains('pop-mode')) closePopovers();
    });
  });

  cameraButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectCamera(btn.getAttribute('data-camera'), true);
      closePopovers();
    });
  });

  const camPrevBtn = document.getElementById('cam-prev');
  const camNextBtn = document.getElementById('cam-next');
  if (camPrevBtn) camPrevBtn.addEventListener('click', () => cycleCamera(-1));
  if (camNextBtn) camNextBtn.addEventListener('click', () => cycleCamera(1));

  timeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.time === 'now' && calendarTime() != null) chooseDate(null);
      else selectTime(btn.dataset.time, 2);
    });
  });

  // The GitHub link: the app around the page opens it in the browser (a link alone goes nowhere in its window)
  document.querySelector('.repo-link')?.addEventListener('click', (e) => {
    if (!window.LampNative?.available) return;
    e.preventDefault();
    window.LampNative.call('openRepo').catch(() => log('[github] the app could not open the link'));
  });

  // A mouse click mustn't leave the focus on a HUD button, or Space (jump / ascend) and Enter would press it again
  document.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('button') : null;
    if (btn && e.detail > 0) btn.blur();
  });

  // A champion tree near: within 40 m of one, its name, its kind in Latin and how big it is are ready for the caption
  // over its crown while the camera circles it (no tally of the ones found, and no pop-up: the place label names it).
  // The pad's FLYOVER button or T circles the camera slowly round the tree; moving, Back or the caption again ends it.
  const CHAMPION_CONTROLS = { flyover: BUTTON.UP, back: BUTTON.B };
  document.querySelector('.champion-card')?.remove();
  const elChampion = document.createElement('div');
  elChampion.className = 'champion-card';
  elChampion.setAttribute('aria-live', 'polite');
  elChampion.setAttribute('role', 'button');
  elChampion.setAttribute('aria-label', 'Fly around the champion tree');
  document.body.appendChild(elChampion);
  const elChampionAction = document.createElement('div');
  elChampionAction.className = 'champion-action';
  let championNear = null, championShown = null, championCheckAt = 0, lastNow = 0, championFlying = false, signH = 160;
  // the landmark the place label names (renderLocation), to fly round with the view button
  let viewLandmark = null;
  const ft = (m) => Math.round(m * 3.28084);
  // the line under the tree's name: how to fly round it, or, while circling, how to come back (quietly)
  function drawChampionAction(on = input()) {
    const keys = on.kind === 'keyboard';
    const g = glyph(championFlying ? (keys ? 'Escape' : CHAMPION_CONTROLS.back) : (keys ? 'KeyT' : CHAMPION_CONTROLS.flyover));
    const words = championFlying ? ' to go back' : ' to fly around it';
    elChampionAction.replaceChildren(...(g ? [g, document.createTextNode(words)] : [document.createTextNode(championFlying ? 'Tap to go back' : 'Tap to fly around it')]));
  }
  onInput((on) => drawChampionAction(on));
  function showChampion(t) {
    championShown = t;
    const el = (cls, text) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; return d; };
    elChampion.replaceChildren(
      el('champion-kicker', 'Champion tree'),
      el('champion-title', t.name),
      el('champion-latin', t.latin),
      el('champion-detail', `${ft(t.height)} ft tall · ${ft(t.spread)} ft across · ${Math.round(t.trunk * 39.37)} in trunk`),
      elChampionAction
    );
    drawChampionAction();
  }
  // how tall and wide each landmark is, for the flyover's circle (a mural or sculpture is small; the rest a building)
  const VIEW_SIZE = { stadium: [45, 260], arb: [30, 220], westpark: [20, 140], fuller: [20, 160],
    burton: [65, 40], diag: [30, 120], crisler: [30, 120], yost: [25, 90], fisher: [38, 144], hutchins: [31, 105], huron: [25, 160], cascades: [10, 120] };
  function startChampionFlyover() {
    if (championFlying) return;
    const t = championShown;
    if (t) {
      cameraSystem.startFlyover(t.x, t.z, t.height, t.spread);
      elChampion.classList.add('flying', 'show');
      signH = elChampion.offsetHeight;
    } else if (viewLandmark) {
      const l = viewLandmark, [h, w] = VIEW_SIZE[l.id] || (l.art === 'golf' ? [15, 120] : l.art ? [6, 18] : [30, 80]);
      if (l.overview) cameraSystem.startFlyover(...l.overview, 2);
      else cameraSystem.startFlyover(l.x, l.z, h, w);
    } else return;
    championFlying = true;
    drawChampionAction();
    drawViewHint();
  }
  // the green sign hangs over the tree's crown in the world like a hologram, facing the camera, smaller farther off,
  // from when you reach the tree until you leave it
  const signAt = new THREE.Vector3();
  function placeChampionSign() {
    const t = championShown;
    if (!t || !championFlying) return;
    const cam = cameraSystem.camera;
    signAt.set(t.x, groundHeight(t.x, t.z) + t.height * 1.02 + 2, t.z);
    const dist = signAt.distanceTo(cam.position);
    signAt.project(cam);
    const box = renderer.domElement.getBoundingClientRect();
    const behind = signAt.z > 1;
    const x = box.left + (signAt.x * 0.5 + 0.5) * box.width;
    const y = box.top + (0.5 - signAt.y * 0.5) * box.height;
    const k = Math.max(0.6, Math.min(0.9, 45 / dist)) * Math.min(1, box.height / 1080 * 1.4);
    elChampion.style.left = `${x.toFixed(1)}px`;
    // kept below the toolbar when the crown is above the top of the screen
    elChampion.style.top = `${Math.max(box.top + 110 + signH * k, y).toFixed(1)}px`;
    elChampion.style.transform = `translate(-50%, -100%) scale(${k.toFixed(3)})`;
    elChampion.style.visibility = behind ? 'hidden' : '';
  }
  function endChampionFlyover() {
    if (!championFlying) return;
    championFlying = false;
    cameraSystem.endFlyover();
    elChampion.classList.remove('flying', 'show');
    drawChampionAction();
    drawViewHint();
  }
  elChampion.addEventListener('click', () => (championFlying ? endChampionFlyover() : startChampionFlyover()));
  // the keys (the page reads them itself): T flies round the tree whose card is up; Escape or a driving key comes back
  window.addEventListener('keydown', (e) => {
    if (isTypingInField(e) || e.repeat || e.metaKey || e.ctrlKey || e.altKey || mapSystem.isFullMapOpen) return;
    if (championFlying && /^(Escape|Key[WASDT]|Arrow)/.test(e.code)) endChampionFlyover();
    else if (!championFlying && (championShown || viewLandmark) && e.code === 'KeyT') startChampionFlyover();
  });
  function updateChampion(now, pos) {
    lastNow = now;
    if (now < championCheckAt) return;
    championCheckAt = now + 400;
    // the nearest within 40 m (two champions can stand a few metres apart), its card shown as it becomes the nearest
    let near = null, nearest = 40 * 40;
    for (const t of CHAMPION_TREES) {
      const dx = t.x - pos.x, dz = t.z - pos.z, d = dx * dx + dz * dz;
      if (d < nearest) { near = t; nearest = d; }
    }
    if (near && near !== championShown && !championFlying) showChampion(near);
    // gone well away from it: the next visit shows its card again
    if (championNear && !near) {
      const dx = championNear.x - pos.x, dz = championNear.z - pos.z;
      if (dx * dx + dz * dz < 60 * 60) return;
      endChampionFlyover();
      elChampion.classList.remove('show');
      championShown = null;
    }
    championNear = near;
  }
  // the pad, each frame: the flyover button while the card is up; Back or moving ends the flyover
  function championPad(pad) {
    if (!pad || paintedRock.active) return;
    if (championFlying) {
      if ((pad.pressed & (CHAMPION_CONTROLS.back | CHAMPION_CONTROLS.flyover)) || Math.hypot(pad.lx, pad.ly) > 0.4 || pad.rt > 0.2 || pad.lt > 0.2) endChampionFlyover();
    } else if ((championShown || viewLandmark) && (pad.pressed & CHAMPION_CONTROLS.flyover)) startChampionFlyover();
  }

  // Lamp: buses where the player stands (theride.js departures, traffic.js busesDue/busRide), four times a second. On
  // foot within 6 m of a stop's sign: its next buses by the timetable and the live delay, "4 · Ypsilanti · 6 min".
  // On a bus: "Next: Washtenaw & Stadium", the stop it makes next, and a soft chime as it pulls in there.
  let chimedStop = -2;
  const clock12 = (sec) => { const h = Math.floor(sec / 3600) % 24, m = Math.floor(sec / 60) % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  function busLine() {
    const cm = controllerManager, p = cm.entities.person;
    if (cm.activeMode !== 'person') { chimedStop = -2; return null; }
    if (p.onBus) {
      const ride = trafficSystem.busRide();
      if (!ride?.nextStop) return null;
      // (not for the stop the player got on at)
      if (chimedStop === -2) chimedStop = ride.stopped ? ride.nextStopIx : -1;
      else if (ride.stopped && chimedStop !== ride.nextStopIx) { chimedStop = ride.nextStopIx; audioSystem.busChime(p.busFrame, .74); }
      if (ride.lastStop) return { place: `Last stop · ${ride.nextStop}` };
      return { place: ride.stopped ? ride.nextStop : `Next: ${ride.nextStop}` };
    }
    chimedStop = -2;
    const due = trafficSystem.busesDue(p.position.x, p.position.z, 6);
    if (!due) return null;
    if (!due.length) return { lines: ['No more buses today'] };
    return { lines: due.map((d) => `${d.um ? d.name : d.short} · ${d.headsign} · ${d.secs < 30 ? 'Now' : d.secs < 3600 ? `${Math.max(1, Math.round(d.secs / 60))} min` : clock12(d.clock)}`) };
  }

  // Where you are: the place's name over its street corner, drawn as a pair of green street-name signs
  const roadNames = new Set(ROADS.map((r) => r.name));
  const placeNames = new Set(LANDMARKS.flatMap((l) => (l.art ? [l.name, l.short] : [l.name])));
  let locationText = '';
  const elViewHint = document.createElement('span');
  elViewHint.className = 'location-view';
  // (on a touch screen, with no button to name, the hint itself is pressed: "Tap to view")
  elViewHint.style.pointerEvents = 'auto';
  elViewHint.addEventListener('click', () => (championFlying ? endChampionFlyover() : startChampionFlyover()));
  function drawViewHint(on = input()) {
    const keys = on.kind === 'keyboard';
    const g = glyph(championFlying ? (keys ? 'Escape' : CHAMPION_CONTROLS.back) : (keys ? 'KeyT' : CHAMPION_CONTROLS.flyover));
    elViewHint.replaceChildren(g ? g : '', document.createTextNode(g ? (championFlying ? ' to go back' : ' to view') : (championFlying ? 'Tap to go back' : 'Tap to view')));
  }
  onInput((on) => drawViewHint(on));
  // `bus`: on a bus, the stop it makes next in place of the place's name ({ place }); at a stop's sign, the next buses
  // from it, a plain line each under the name ({ lines }: busLine)
  // A new place or corner shows once it has held for a moment (0.7 s), so passing a side street or the edge of a
  // park doesn't flick the signs back and forth; the first label, a teleport's arrival and the bus lines show at once
  let locationPending = null, locationPendingAt = 0;
  function renderLocation(label, bus = null, site = null) {
    const key = site ? site.id + '\n' + label : bus ? `${label}\n${bus.place || ''}\n${(bus.lines || []).join('\n')}` : label;
    if (!elLocation || key === locationText) { locationPending = null; return; }
    // Lower the invitation as soon as we cross the threshold.
    const leavingDoor = !site && elLocation.firstElementChild?.classList.contains('location-entrance');
    if (locationText && !bus && !arrival && !leavingDoor) {
      const now = performance.now();
      if (key !== locationPending) { locationPending = key; locationPendingAt = now; return; }
      if (now - locationPendingAt < 700) return;
    }
    locationPending = null;
    locationText = key;
    // what's shown already stays as it is; only what's new fades in (`fresh`)
    const shownPlace = elLocation.querySelector('.location-place')?.firstChild?.textContent || '';
    const shownSigns = new Set([...elLocation.querySelectorAll('.street-sign')].map((s) => s.textContent));
    let place = '';
    let streets = label;
    const split = label.indexOf(' · ');
    if (split >= 0) {
      place = label.slice(0, split);
      streets = label.slice(split + 3);
    } else if (arrival?.label === label || placeNames.has(label) || (!label.includes(' & ') && !roadNames.has(label))) {
      place = label;
      streets = '';
    }
    if (site) place = site.name;
    if (bus?.place) place = bus.place;
    const nodes = [];
    // a landmark (a building, park, mural, sculpture or champion tree) can be flown round: "T to view" beside its name
    viewLandmark = null;
    if (place) {
      const at = controllerManager.getActiveEntity()?.position || cameraSystem.currentPos;
      let best = Infinity;
      for (const l of LANDMARKS) {
        if (site ? l.id !== site.id : l.name !== place && l.short !== place) continue;
        const d = (l.x - at.x) ** 2 + (l.z - at.z) ** 2;
        if (d < best) { best = d; viewLandmark = l; }
      }
    }
    if (place) {
      const el = document.createElement('div');
      el.className = 'location-place' + (place === shownPlace ? ' kept' : '');
      el.textContent = place;
      if (viewLandmark) { el.appendChild(elViewHint); drawViewHint(); }
      if (site) {
        const card = document.createElement('div');
        card.className = 'location-entrance';
        card.innerHTML = '<svg class="icon" role="img" aria-label="Walk inside"><use href="#i-open-door"/></svg>';
        const detail = document.createElement('div');
        detail.className = 'entrance-detail';
        detail.textContent = site.detail;
        card.append(el, detail);
        nodes.push(card);
      } else nodes.push(el);
    }
    for (const line of bus?.lines || []) {
      const el = document.createElement('div');
      el.className = 'location-bus';
      el.textContent = line;
      nodes.push(el);
    }
    if (streets) {
      const row = document.createElement('div');
      row.className = 'location-signs kept';
      if (streets.startsWith('near ')) {
        streets = streets.slice(5);
        const near = document.createElement('span');
        near.className = 'location-near';
        near.textContent = 'near';
        row.appendChild(near);
      }
      for (const name of streets.split(' & ')) {
        const sign = document.createElement('span');
        // (the Border to Border Trail's in a park sign's brown)
        sign.className = 'street-sign' + (name === B2B_NAME ? ' trail-sign' : '') + (shownSigns.has(name) ? '' : ' fresh');
        sign.textContent = name;
        row.appendChild(sign);
      }
      nodes.push(row);
    }
    elLocation.replaceChildren(...nodes);
  }

  // The vehicle's name over the speed
  function setDialName(label) {
    elMode.dataset.label = label;
    elMode.textContent = String(label || '');
    elMode.title = elMode.textContent;
  }

  // the landmark last teleported to, and where the player landed for it (the teleport buttons, below)
  let arrival = null;
  function teleportTo(x, z, heading = Math.PI, lookUp, floor = null, target = null) {
    instruments?.close(); artViewer?.close();
    sledding.quit();
    discGolf.quit();
    arrival = null;
    locationText = ''; // No need to wait for a corner to settle after a jump across town.
    endChampionFlyover();
    trafficSystem.onPlayerTeleport?.();
    const destination = controllerManager.teleportActiveTo(x, z, heading, floor, target);
    log(`[teleport] asked ${x.toFixed(1)}, ${z.toFixed(1)} → landed ${destination.x.toFixed(1)}, ${destination.z.toFixed(1)} as ${controllerManager.activeMode}`);
    touchControls.reset();
    gamepadControls.reset();
    resetChaseView();
    // a tall landmark's viewpoint looks up at it, until the player moves off
    if (Number.isFinite(lookUp)) cameraSystem.lookUp = lookUp;
    // arrived: no GPS route left to follow
    mapSystem.waypoint = null;
    return destination;
  }

  let mapOpenedAt = null; // when the full map last opened (the frame stops drawing the city under it)
  const tripMenu = document.getElementById('teleport-popover');
  const destinations = readDestinations(tripMenu, walkInsPart.made.entrances());
  const openDoors = new OpenDoors(walkInsPart.made, groundHeight);
  const mapSystem = new CityMapSystem({
    destinations, openDoors,
    storefronts: signsPart.made.fronts,
    controllerManager,
    cameraSystem,
    trafficSystem,
    allBlocks: cityBlocks.allBlocks,
    onToggle: (open) => {
      if (open) { instruments?.close(); artViewer?.close(); }
      mapOpenedAt = open ? performance.now() : null;
      if (open) birding?.stop();
      if (open) passport.view.hideImprint();
      else passport.view.close();
      controllerManager.resetInput();
      // the arrows and Space are the map's while it's open (controllers.js onKey)
      controllerManager.keysSuspended = open;
      touchControls.setEnabled(!open);
      gamepadControls.setEnabled(!open);
      const mapHint = document.getElementById('fullmap-hover-info');
      if (open && touchControls.available && mapHint) {
        mapHint.textContent = 'Tap to visit · Drag to pan · + / − to zoom';
      }
    },
    onTeleport: (x, z, target) => {
      if (target?.door) {
        const { site, door } = target;
        const entrance = walkInsPart.made.entrances().find(e => e.door === door);
        if (entrance) return visitEntrance(entrance);
        // Face the selected gate. A driver can continue straight onto
        // the ice or court, walkers and dogs can go through any door.
        const gate = site.key === 'Yost' || site.key === 'Crisler';
        if (gate && controllerManager.activeMode === 'car')
          return teleportTo(x + door.nx * 10, z + door.nz * 10, Math.atan2(-door.nx, -door.nz), 0);
        return visitEntrance({ key: site.key, name: site.name, door, arrive: door.arrive });
      }
      if (target?.storefront) {
        const front = target.storefront;
        const current = dog.companion?.mode === 'person' ? dog.exitMode : controllerManager.activeMode;
        const mode = footArrivalMode(current, 'storefront');
        const lift = (touchControls.available ? 1 : .72) + (mode === 'dog' ? .24 : 0);
        const at = visit(x + front.nx * 2.8, z + front.nz * 2.8, Math.atan2(-front.nx, -front.nz), lift, mode,
          { storefront: true, lookAt: front });
        if (Math.hypot(x - at.x, z - at.z) < 21) markArrival(at, front.name);
        return at;
      }
      const hook = hookGame.arrive;
      if (hook && hook.x === x && hook.z === z) return visit(x, z, Math.atan2(hookGame.frame.f.x, hookGame.frame.f.z));
      const stop = southBandemer.find(p => p.x === x && p.z === z) || tailgatePlaces(LIFE).find(p=>p.x===x && p.z===z);
      if (stop) return visit(x,z,stop.heading);
      if (controllerManager.activeMode === 'dog' || controllerManager.activeMode === 'person') {
        const tree = treeArrival(x, z);
        if (tree) return teleportTo(tree.x, tree.z, tree.heading, 0, null, { lookAt: { x, z } });
      }
      // Map search and taps give us a point in plan, often inside a
      // building. Use the same approach as its Teleport menu button.
      const entrance = walkInsPart.made.entranceAt(x, z);
      if (entrance) return visitEntrance(entrance);
      if (target?.address || target?.street) return teleportTo(x, z, target.heading ?? Math.PI, 0, null, target);
      return toFishingSpot(x,z) || teleportTo(x,z);
    }
  });
  const refreshTrips = filterTeleport(tripMenu, destinations.concat(activities(LANDMARKS)), {
    searchMap(query) {
      mapSystem.toggleFullMap(true);
      mapSystem.elSearchInput.value = query;
      mapSystem.search(query);
    },
    shops(query) {
      return mapSystem.findShops(query).slice(0, 6).map(({ front, distance, rank }) => {
        const street = nearestRoads(front.x + 4 * front.nx, front.z + 4 * front.nz, 50)[0]?.road.name;
        const detail = ['Storefront', street, (distance / 1609.344).toFixed(1) + ' mi'].filter(Boolean).join(' · ');
        return { name: front.name, detail, exact: rank === 0, point: { x: front.x, z: front.z, storefront: front } };
      });
    },
    visitPoint(point) {
      closePopovers();
      mapSystem.onTeleport(point.x, point.z, point);
    }
  });
  const passport = new Passport(controllerManager, mapSystem, {
    scene,dog,discGolf,fishing,streetFurniture,audioSystem,avatars,
    // Date shortcuts are deterministic offline. The calendar still offers
    // historical weather when choosing a date manually.
    replay:ms=>chooseDate(ms,null,FAIR)
  });
  const birding = new Binoculars(cameraSystem,passport,animalsPart.made,trafficSystem,
    ()=>!mapSystem.isFullMapOpen && !championFlying && !golf.active && !discGolf.active &&
      !fishing.active && !hookGame.active && !sledding.active, scene, moonPart.made);
  // Snow can arrive before the UI is built, or change with the date.
  // Use the same visible cover threshold as footprints.
  // Golf courses close in the snow, the other way round: off the map, the
  // Teleport menu and the search, and a round stopped. Fishing goes on.
  const summerSpots = LANDMARKS.filter((l) => l.art === 'golf');
  const summerTrips = Object.fromEntries(summerSpots.filter((l) => TELEPORT_LOCATIONS[l.id]).map((l) => [l.id, TELEPORT_LOCATIONS[l.id]]));
  refreshSledding = () => {
    const open = snowCover >= .06;
    if (sledding.open === open) return;
    for (const l of summerSpots) {
      const i = LANDMARKS.indexOf(l);
      if (open && i >= 0) LANDMARKS.splice(i, 1);
      else if (!open && i < 0) LANDMARKS.push(l);
      if (summerTrips[l.id]) { if (open) delete TELEPORT_LOCATIONS[l.id]; else TELEPORT_LOCATIONS[l.id] = summerTrips[l.id]; }
    }
    if (open && golf.active) golf.quit();
    document.getElementById('golf-destinations').hidden = open;
    setSledHills(open);
    sledding.setOpen(open);
    document.getElementById('sled-destinations').hidden = !open;
    document.getElementById('sled-legend').hidden = !open;
    refreshTrips();
    mapSystem.refreshPlaces();
  };
  refreshSledding();

  // the road work on the maps: the middle of each closed block
  // bike racks and bus stops, as small dots once zoomed in (city-map.js drawSpots)
  mapSystem.workSites = (roadWork?.closures || []).map((e) => ({ x: e.sx + e.dx * e.len / 2, z: e.sz + e.dz * e.len / 2 }));

  // Only take the car if we were actually driving when choosing this destination.
  // Settle the visitor first so parking can't displace the activity's start.
  function visit(x, z, heading, lookUp, mode = 'person', target = null) {
    const cm = controllerManager;
    const drove = cm.activeMode === 'car';
    // An explicit human-only destination (e.g. the golf course) must
    // also dismount a dog riding under the person controller.
    if (mode === 'person' && cm.dog?.companion?.activity) selectMode('dog');
    if (mode !== cm.activeMode || (mode === 'person' && cm.dog?.companion?.mode === 'person')) selectMode(mode);
    const at = teleportTo(x, z, heading, lookUp, null, target);
    if (drove) cm.parkForVisit(at, trafficSystem, parkedLife, stillBodies());
    return at;
  }

  // a fishing spot gone to from the map (its sign, or found by name): on foot, on the spot, facing its water
  function toFishingSpot(x, z) {
    const s = fishing.spotsHere().find((o) => Math.hypot(o.x - x, o.z - z) < 1);
    if (!s) return null;
    return visit(s.x, s.z, Math.atan2(Math.cos(s.faceA), Math.sin(s.faceA)), 0);
  }

  // The skatepark and Bandemer each have a BMX at the run-in. Ridden off and left
  // somewhere else, it stays there. (The superbike is one of traffic's motorbikes: motorcycles.js, its wheelie and nitrous in the controls list)
  const BMX_HOME = { kind: 'bmx', hex: 0x05cabe, x: -2570.43, z: -530.68, yaw: Math.atan2(.554, -.832), y: 0 };
  function parkBmx() {
    const ride = controllerManager.carLook;
    for (const bike of [BMX_HOME, jumpBike]) {
      if ((ride?.kind === 'bmx' && ride.hex === bike.hex) || parkedCars.leftRide('bmx', bike.hex)) continue;
      const done = parkedCars.take(null, { ...bike });
      if (done?.collider) addColliders([done.collider]);
    }
  }
  parkBmx();
  // How to do the BMX's tricks, on getting on it
  function rideTips(kind) {
    const pad = input().kind === 'controller';
    if (kind === 'bmx') {
      showNotice(touchControls.available ? 'Tap Hop to jump · Steer + Hop for a 360 · Trick for a tabletop'
        : pad ? 'A to hop · Steer + A for a 360 · Press right stick for a tabletop'
          : 'Space to hop · A or D + Space for a 360 · Shift for a tabletop', 5);
    }
  }

  function toSledHill(hill) {
    const cm = controllerManager;
    if (golf.active) golf.quit();
    if (discGolf.active) discGolf.quit();
    if (fishing.active) fishing.quit();
    if (hookGame.active) hookGame.quit();
    if (cm.entities.person.swing) cm.leaveSwing(false);
    visit(hill.x, hill.z, hill.heading, 0, dog.active ? dog.exitMode : 'person');
    sledding.start(hill);
    if (touchControls.available) showNotice('Push up to go · Pull back to brake · ↺ for the top', 4);
  }

  function toLandmark(key, onFoot = false) {
    const loc = TELEPORT_LOCATIONS[key];
    if (loc?.hill) toSledHill(loc.hill);
    else if (loc) {
      const current = dog.companion?.mode === 'person' ? dog.exitMode : controllerManager.activeMode;
      const mode = loc.bike ? 'cyclist' : loc.foot || onFoot ? footArrivalMode(current, key) : null;
      const at = mode ? visit(loc.x, loc.z, loc.heading, loc.lookUp, mode)
        : teleportTo(loc.x, loc.z, loc.heading, loc.lookUp);
      // the place label names the landmark arrived at while the player stays at its viewpoint (city-config.js)
      if (LANDMARKS.some((l) => l.id === key)) arrival = { id: key, x: at.x, z: at.z };
    }
  }
  teleportButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      toLandmark(btn.getAttribute('data-teleport'));
      closePopovers();
    });
  });

  // An event chosen in the calendar (calendar.js), once its date and time are set. A kayak or helicopter can't
  // attend, so they're left for the ground.
  function visitEvent(event, ms) {
    const cm = controllerManager;
    if (mapSystem.isFullMapOpen) mapSystem.toggleFullMap(false);
    const spot = event.to === 'tailgate' ? PIONEER_TAILGATE
      : event.to === 'fire' ? fireNear(ms, cm.getActiveEntity().position) : null;
    if (spot) visit(spot.x, spot.z, spot.heading, 0, footArrivalMode(cm.activeMode, event.to));
    else toLandmark(event.to, event.to === 'angell' || cm.activeMode === 'kayak' || cm.activeMode === 'helicopter');
  }


  // the Hangouts: a shop to walk into (more-landmarks.js buildWalkIns), arrived at on foot a few steps out from its
  // door, facing it
  // Keep the name for a quick photo, but don't carry it down the block.
  function markArrival(at, name) {
    const road = nearestRoads(at.x, at.z, 50)[0]?.road.name;
    arrival = { x: at.x, z: at.z, label: road ? `${name} · ${road}` : name };
  }
  function visitEntrance(e) {
    const d = e.door, ox = d.nx ?? d.x - e.cx, oz = d.nz ?? d.z - e.cz, len = Math.hypot(ox, oz) || 1;
    const x = e.arrive?.x ?? d.x + ox / len * 3.5, z = e.arrive?.z ?? d.z + oz / len * 3.5;
    const current = dog.companion?.mode === 'person' ? dog.exitMode : controllerManager.activeMode;
    const at = visit(x, z, Math.atan2(d.x - x, d.z - z), 0, footArrivalMode(current, e.key));
    if (e.name && Math.hypot(x - at.x, z - at.z) < 6) markArrival(at, e.name);
    return at;
  }
  document.querySelectorAll('[data-hangout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const e = walkInsPart.made.entrances?.().find((s) => s.key === btn.dataset.hangout);
      if (e?.door) visitEntrance(e);
      closePopovers();
    });
  });

  const openMapBtn = document.getElementById('btn-open-map');
  if (openMapBtn) openMapBtn.addEventListener('click', () => mapSystem.toggleFullMap(true));

  if (hudToggleBtn) {
    hudToggleBtn.addEventListener('click', () => {
      document.body.classList.remove('touch-arrivals');
      document.body.classList.toggle('hud-minimized');
      const isMin = document.body.classList.contains('hud-minimized');
      hudToggleBtn.setAttribute('aria-pressed', String(isMin));
      hudToggleBtn.setAttribute('aria-label', isMin ? 'Show HUD' : 'Hide HUD');
      hudToggleBtn.title = isMin ? 'Show the HUD [H]' : 'Clean view: hide the HUD [H]';
      if (isMin) closePopovers();
      // closed or opened, by the player or for a touch screen: it stays as it is now
      hudChosen = true;
    });
    cleanViewOnTouch();
  }

  const avatarCreator = createAvatarEditor({
    renderer, controllerManager, showNotice, saves: avatars,
    phoneTarget: TIER.name === 'phone' ? scenePass.renderTarget : null,
    onActive(open) {
      if (open) { instruments?.close(); artViewer?.close(); birding?.stop(); }
      controllerManager.resetInput();
      controllerManager.keysSuspended = open || mapSystem.isFullMapOpen;
      touchControls.setEnabled(!controllerManager.keysSuspended);
      gamepadControls.setEnabled(!controllerManager.keysSuspended);
      hornKey = false;
      horn.cancel();
      if (!open) {
        passport.selectAvatar();
        if (dog.setFamily(avatars.dog)) showMode(controllerManager.activeMode);
      }
    }
  });

  function focusOnExhibit(open) {
    if (open) birding.stop();
    controllerManager.resetInput();
    controllerManager.keysSuspended = open || avatarCreator.open || mapSystem.isFullMapOpen;
    touchControls.setEnabled(!controllerManager.keysSuspended);
    gamepadControls.setEnabled(!controllerManager.keysSuspended);
    hornKey = false;
    horn.cancel();
  }
  artViewer = createArtViewer(focusOnExhibit);
  instruments = createInstruments(focusOnExhibit, audioSystem, cameraSystem);

  // Global keyboard shortcuts for modes (1-5), getting in and out (F), cameras (V, 6, 8, 9, 0), and HUD (H)
  window.addEventListener('keydown', (e) => {
    // (with the full map over the city its keys are the map's; a held key's repeats and Cmd, Ctrl or Option with a key
    // are left alone, so holding V doesn't race through the cameras or Cmd+1 change vehicle)
    if (isTypingInField(e) || mapSystem.isFullMapOpen || avatarCreator.open || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.code) {
      case 'KeyP':
        passport.view.open();
        break;
      case 'KeyO':
        birding?.start('key');
        break;
      case 'Digit1':
        travelBy('person');
        break;
      case 'Digit2':
        travelBy('car');
        break;
      case 'Digit3':
        travelBy('cyclist');
        break;
      case 'Digit4':
        travelBy('helicopter');
        break;
      case 'Digit5':
        travelBy('kayak');
        break;
      case 'Digit6':
        if (dog.active) travelBy('dog');
        else selectCamera('chase', true);
        break;
      case 'Digit8':
        selectCamera('pov', true);
        break;
      case 'Digit9':
        selectCamera('mainStreet', true);
        break;
      case 'Digit0':
        selectCamera('stateLiberty', true);
        break;
      case 'KeyF':
        getInOrOut();
        break;
      case 'KeyV':
        cycleCamera(e.shiftKey ? -1 : 1);
        break;
      case 'KeyJ':
        requestPhoto();
        break;
      case 'KeyH':
        if (hudToggleBtn) hudToggleBtn.click();
        break;
      case 'KeyN':
        audioSystem.setEnabled(!audioSystem.enabled);
        break;
      case 'KeyR':
        carRadio.tune(e.shiftKey ? -1 : 1);
        break;
      case 'KeyB':
        hornKey = true;
        honk();
        break;
      case 'Escape':
        dog.family?.cancelThrow();
        break;
      case 'KeyQ':
        if (!e.repeat && controllerManager.activeMode === 'dog') dog.nose.sniffAir();
        else if (dog.following) dog.family.pressThrow('KeyQ',true);
        break;
      case 'KeyG':
        // (the key's own repeat isn't another press: held, the car just lifted would be set down again at once)
        if (e.repeat) break;
        if (dog.following) { dog.family.pressThrow('KeyG'); break; }
        if (controllerManager.activeMode === 'dog') { dog.actionKey(); break; }
        towHold.key = true;
        if (detachBoat()) towHold.done = true;
        break;
      case 'KeyL':
        toggleSiren();
        break;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyG') towHold.key = false;
    if (e.code === 'KeyG' || e.code === 'KeyQ') dog.family?.releaseThrow(e.code);
    if (e.code === 'KeyB' || e.key === 'Meta') hornKey = false;
  });
  window.addEventListener('blur', () => {
    towHold.key = towHold.pad = towHold.touch = hornKey = false;
    horn.cancel();
  });
  window.addEventListener('resize', () => {
    placeModeIndicator();
    fitHints();
    if (mapSystem.isFullMapOpen) {
      mapSystem.resizeFullCanvas();
      mapSystem.renderFullMap();
    }
  });

  // Take the next rendered city frame, before WebGL gives it back to the
  // compositor. Nothing here runs on map, avatar or video frames.
  let shutter = false, reviewing = null;
  function canShoot() {
    return audioSystem.ready && !mapSystem.isFullMapOpen && !avatarCreator.open &&
      (!controllerManager.keysSuspended || paintedRock.active) && !document.querySelector('dialog[open]:not(#rock-studio)');
  }
  function requestPhoto() {
    if (!canShoot()) return;
    closePopovers();
    if (videoRecorder.recording || videoRecorder.starting) {
      showNotice('Stop recording to take a photo');
      return;
    }
    shutter = true;
  }
  for (const button of document.querySelectorAll('[data-shutter]')) button.addEventListener('click', requestPhoto);
  function pauseForTool() {
    cameraSystem._clearPointers();
    gamepadControls.leaveMenu();
    controllerManager.resetInput();
    controllerManager.keysSuspended = true;
    gamepadControls.setEnabled(false);
    touchControls.setEnabled(false);
    hornKey = towHold.key = towHold.pad = towHold.touch = false;
    horn.cancel();
  }
  function paintRock() {
    if (paintedRock.active || reviewing || avatarCreator.open) return;
    endChampionFlyover();
    closePopovers();
    birding?.stop();
    if (cameraSystem.getActivePreset().category === 'scenic') selectCamera('chase', true);
    paintedRock.show(controllerManager.entities.person.position);
    const original = new Set(paintedRock.layers.history);
    pauseForTool();
    paintedRock.studio = openRockStudio(paintedRock, controllerManager, cameraSystem, requestPhoto, stored => {
      paintedRock.studio = null;
      if (paintedRock.layers.history.some(line => !original.has(line))) passport.book.stamp('art.rock', 'person', 'Painted The Rock');
      resumeControls();
      if (!stored) showNotice('Paint will last for this visit', 3);
    });
  }
  function resumePhoto() {
    reviewing = null;
    resumeControls();
  }
  function resumeControls() {
    controllerManager.resetInput();
    controllerManager.keysSuspended = paintedRock.active || avatarCreator.open || mapSystem.isFullMapOpen;
    touchControls.setEnabled(!controllerManager.keysSuspended);
    gamepadControls.setEnabled(!controllerManager.keysSuspended);
  }
  function photoTitle() {
    if (paintedRock.active) return 'The Rock';
    if (birding?.active && (birding.sighting || birding.lunar?.dwell >= 1.4)) return birding.name.textContent;
    const preset = cameraSystem.getActivePreset();
    if (preset.category === 'scenic' && preset.id !== 'drone') return preset.name;
    const { x, z } = preset.category === 'follow' ? controllerManager.getActiveEntity().position : cameraSystem.currentPos;
    // From a car, name the drive instead of a building behind us.
    if (controllerManager.activeMode === 'car') {
      const near = nearestRoads(x,z,18).filter(r => r.road.name && r.dist < r.road.w / 2 + 2);
      if (near.length) return near.slice(0,2).map(r => r.road.name).join(' & ');
    }
    return (arrival?.label || getLocationLabel(x, z, arrival?.id)).split(' · ')[0];
  }
  function finishPhoto() {
    shutter = false;
    if (!canShoot() || videoRecorder.recording || videoRecorder.starting) return;
    try {
      const name = photoTitle();
      const photo = captureFrame(renderer.domElement);
      if (birding?.active) birding.releaseAim();
      pauseForTool();
      // Fade a held engine note. The first update after review fades it
      // back in through the normal mix, leaving the sound setting alone.
      if (audioSystem.master) {
        const now = audioSystem.context.currentTime;
        audioSystem.master.gain.cancelScheduledValues(now);
        audioSystem.master.gain.setTargetAtTime(0, now, .042);
      }
      reviewing = reviewPhoto(photo, name || 'Ann Arbor', LIFE, resumePhoto);
    } catch (error) {
      resumePhoto();
      showNotice('Couldn’t capture this view');
      console.warn('[photo]', error);
    }
  }

  // Initialize the UI and chase camera around the restored player, or the default taxi on a first visit.
  dog.setFamily(avatars.dog);
  selectMode(controllerManager.activeMode);
  // The HUD names what the player is holding, and changes as soon as they pick up something else.
  onInput((on) => {
    relabelKeys(on);
    renderControlHints(controllerManager.activeMode, on);
    touchControls.updateAvailability();
    placeModeIndicator();
  });
  selectCamera('chase', true);
  // Lamp: Ann Arbor's weather now (weather.js), on the "Now" sky and falling around the camera; asked for again every
  // 15 minutes by the clock (not of play: after the lid's been shut or the page hidden, at once on its first frame back)
  let weatherAskedAt = -Infinity;
  const askWeather = () => {
    weatherAskedAt = Date.now();
    fetchWeather().then((w) => {
      liveWeather = w;
      if (calendarTime() != null) { describeNow(); return; }
      lightingSystem.weather = w;
      log(`[weather] ${w.live ? 'Ann Arbor now' : 'offline, so'}: ${w.text}${w.tempF != null ? `, ${w.tempF}°F` : ''}`);
      if (lightingSystem.activePresetId === 'now') selectTime('now');
    });
    // the Huron's flow at the USGS gauge, which the kayak's current follows
    // PFAS in the Huron by town, from the state's sampling: how much foam drifts on it
    fetchRiverPfas().then((r) => {
      waterDisturb.pfas.value = r.foam;
      log(`[pfas] ${r.live ? 'state data' : 'offline, so the last known reading'}: PFOS ${r.detected ? r.ppt : `under ${r.ppt * 2}`} ppt at ${r.site} (${r.date}), foam ${r.foam.toFixed(2)}`);
    });
    fetchRiverFlow().then((r) => {
      controllerManager.riverScale = r.scale;
      log(`[river] ${r.live ? `Huron at Ann Arbor now: ${Math.round(r.cfs)} cubic feet a second` : 'offline, so its usual flow'}, current ×${r.scale.toFixed(2)}`);
    });
  };
  selectTime('now');
  // the web fonts change the buttons' widths once they arrive
  if (document.fonts) document.fonts.ready.then(placeModeIndicator);
  markInit('ui');

  // Compile shaders behind the loading screen. Overlapping compileAsync() jobs keep compilation moving
  // while individual jobs yield to the browser.
  // Each outstanding job holds graphics memory until the link finishes. Use
  // four in a browser with room or parallel GPU linking and no memory
  // hint. Native and devices reporting less than 8 GB stay serial.
  const COMPILE_POOL = conserveMemory && !parallelPhone ? 1 : mobile ? 4 : 16;
  async function precompileShaders() {
    await showLoadingStage('Preparing reflections and bloom...', { idle: false });
    // Lamp calls fillWindow when play starts. Before then the canvas can still be 300x150.
    // Build the clustered light grid at the playing resolution now. Growing it on the first
    // frame would replace its bindings and invalidate every scene shader we just prepared.
    if (QUALITY.shadows) {
      const { w, h } = stageSize();
      renderer.setDrawingBufferSize(w, h, 1);
    }
    // An empty frame first: it sets up the post-processing chain, which configures the scene pass's render target
    // (MSAA samples, depth format), so the pipelines compiled below are the very ones the scene pass asks for
    scene.visible = false;
    renderPipeline.render();
    scene.visible = true;
    markInit('postFX');

    // Every visible object with frustum culling off (like the warm-up frame, see the loop). Plain meshes that share
    // a material share its shader, so one job compiles them in turn (the first build serves the rest); every
    // instanced mesh gets a build of its own unless its chunks share a pipeline
    const culled = [];
    const jobs = [];
    const jobByMaterial = new Map();
    const pipelines = new Set();
    scene.traverseVisible((o) => {
      if (o.frustumCulled) {
        culled.push(o);
        o.frustumCulled = false;
      }
      if (!o.isMesh && !o.isLine && !o.isPoints && !o.isSprite) return;
      // Use the first visible chunk: the original representative may be in an inactive tree cell. Shadow stand-ins
      // only draw in the shadow maps (the warm-up frame compiles those).
      if (o.userData.shadowProxy || (mobile && o.count === 0)) return;
      const pipeline = o.userData.sharesPipelineWith || o;
      if (pipelines.has(pipeline)) return;
      pipelines.add(pipeline);
      if (o.isInstancedMesh || Array.isArray(o.material)) {
        jobs.push([o]);
        return;
      }
      let job = jobByMaterial.get(o.material);
      if (!job) {
        job = [];
        jobByMaterial.set(o.material, job);
        jobs.push(job);
      }
      job.push(o);
    });

    // Without a warm-up frame, compile nearby materials before play and queue the rest.
    const later = [];
    if (!QUALITY.shadows) {
      const { x, z } = groundStreamCenter();
      const near = (o) => {
        if (!o.geometry) return true;
        let sphere = o.isInstancedMesh ? (o.boundingSphere ?? (o.computeBoundingSphere?.(), o.boundingSphere)) : null;
        if (!sphere) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); sphere = o.geometry.boundingSphere; }
        if (!sphere) return true;
        compileSphere.copy(sphere).applyMatrix4(o.matrixWorld);
        return Math.hypot(compileSphere.center.x - x, compileSphere.center.z - z) - compileSphere.radius < LATER_BEYOND;
      };
      for (let i = jobs.length - 1; i >= 0; i--) if (!jobs[i].some(near)) later.push(...jobs.splice(i, 1));
    }

    await showLoadingStage(`Compiling scene shaders... 0 / ${jobs.length} batches`);
    setLoadingProgress(0);
    renderer.setRenderTarget(scenePass.renderTarget);
    renderer.setMRT(sceneMRT);
    // one of each shader (warmKey: its materials, attributes, instancing and shadows), as compileLater and warmAhead
    // do: each compileAsync walks the whole scene, and the meshes that share a shader with one already done need none
    const compiledKeys = new Set();
    const compile = async (object) => {
      if (object.isMesh && object.geometry?.attributes) {
        const key = object.userData.warmKey ??= warmKey(object);
        if (compiledKeys.has(key)) return;
        compiledKeys.add(key);
      }
      // Each compile starts in a task of its own: compileAsync() keeps one precompilation state on the renderer,
      // which must not be mid-step for two of them in the same microtask checkpoint
      await nextTask();
      try {
        await compileWhole(object, scene);
        // A nearby chunk with this layout will share the same shader.
        // Shadow casters can still require the sun's separate pipeline.
        const key = object.userData.warmKey;
        if (key && !object.children.length) {
          if (object.castShadow && QUALITY.shadows) preparedColor.add(key);
          else warmSeen.add(key);
        }
      } catch (e) {
        console.warn('[compile]', e); // the warm-up frame compiles it instead
      }
    };
    let next = 0;
    let done = 0;
    const worker = async () => {
      while (next < jobs.length) {
        const job = jobs[next++];
        for (const object of job) await compile(object);
        done++;
        if (loadingStatus) {
          loadingStatus.textContent = `Compiling scene shaders... ${done} / ${jobs.length} batches (${Math.round((done / jobs.length) * 100)}%)`;
        }
        setLoadingProgress(done / jobs.length);
      }
    };
    // A small pool often runs out of work before the next display frame.
    renderer.backend.serialWarmup = TIER.name === 'phone';
    try {
      const pending = Array.from({ length: COMPILE_POOL }, worker);
      if (mobile) pending.push(nextTask().then(() => audioSystem.prepareForPlay()));
      await Promise.all(pending);
    } finally {
      renderer.backend.serialWarmup = false;
      renderer.setMRT(null);
      renderer.setRenderTarget(null);
      for (const o of culled) o.frustumCulled = true;
    }
    // (not on a phone: what's farther than LATER_BEYOND compiles as it's first drawn there, rather than all of it held
    // in memory from the start)
    if (later.length && TIER.name !== 'phone') compileLater(later);
  }
  const LATER_BEYOND = 450, compileSphere = new THREE.Sphere();
  // The shaders left for later, one at a time between frames: each takes the scene pass's target and every object
  // drawn unculled only while it's taken (compileAsync reads them at once, then waits for the GPU's compile)
  // (`detached`: objects made only to compile, in no scene: the cars a player might take, controllers.js)
  async function compileLater(jobs, { detached = false, reveal = false, what = 'far parts' } = {}) {
    const began = performance.now();
    let count = 0;
    // one of each material and geometry layout (as warmAhead does): the objects that share one share its shader
    const seen = new Set();
    for (const job of jobs) for (const object of job) {
      if (!object.parent && !detached) continue;
      if (object.isMesh && object.geometry?.attributes) {
        const key = object.userData.warmKey ??= warmKey(object);
        if (seen.has(key) || (!detached && warmSeen.has(key))) continue;
        seen.add(key);
        if (!detached) warmSeen.add(key);
      }
      await nextTask();
      if (!object.parent && !detached) continue;
      await warmObject(object, reveal, detached);
      if (detached) object.traverse((o) => o.geometry?.dispose());
      count++;
    }
    log(`[compile] ${count} shaders of ${what} compiled during play, in ${Math.round((performance.now() - began) / 1000)} s`);
  }

  // Prepare shaders for streamed objects before they come into view, nearest first.
  // One of each material and geometry layout is enough.
  const preparedColor = new Set();
  const warmSeen = new Set(), warmChecked = new WeakSet(), warmQueue = [], warmSphere = new THREE.Sphere();
  // (looked over again sooner when the last look found something, later, up to every 16 s, when it found nothing,
  // and at once after the camera has gone 150 m: a walk of the whole scene costs a frame a millisecond or more there)
  let warmScanAt = 3, warming = false, warmEvery = 2;
  const warmFrom = { x: Infinity, z: Infinity };
  // An instanced mesh with none of its instances yet (skid marks, a hydrant's spray, the cargo a train hasn't loaded)
  // is left out of a compile as out of a frame, its shader made on the frame its first instance shows (30-60 ms):
  // each is given one for the moment compileAsync takes the scene's objects (at once, before it waits on the GPU)
  const compileWhole = (object, target, camera = cameraSystem.camera) => {
    const empty = [];
    object.traverse((o) => { if (o.count === 0 && (o.isInstancedMesh || o.multiRange?.instanced)) { empty.push(o); o.count = 1; } });
    try { return renderer.compileAsync(object, camera, target); } finally { for (const o of empty) o.count = 0; }
  };
  // and its shader in the sun's shadow map (each material's own there, its shape and any movement of its vertices;
  // the warm-up frame makes those of what's in the scene at the start), as shadow-cadence.js last drew it
  // The renderer has one mutable precompilation state during a node
  // build. Starting colour and shadow together can clear it while
  // the other build is still awaiting its nodes. Start each in a
  // separate task, like precompileShaders. Never hold temporary
  // visibility, material or target settings across a frame.
  async function warmObject(object, reveal, detached = false) {
    const wasCulled = [];
    let casts = false;
    function submit(pass) {
      const visible = object.visible, override = scene.overrideMaterial;
      const target = renderer.getRenderTarget(), mrt = renderer.getMRT();
      try {
        if (reveal) object.visible = true;
        object.traverse(o => {
          if (o.frustumCulled) { o.frustumCulled = false; wasCulled.push(o); }
          casts ||= o.castShadow;
        });
        renderer.setRenderTarget(pass ? pass.target : scenePass.renderTarget);
        renderer.setMRT(pass ? null : sceneMRT);
        if (pass) scene.overrideMaterial = pass.material;
        return compileWhole(object, scene, pass?.camera);
      } finally {
        scene.overrideMaterial = override;
        renderer.setMRT(mrt);
        renderer.setRenderTarget(target);
        object.visible = visible;
        for (const o of wasCulled) o.frustumCulled = true;
        wasCulled.length = 0;
      }
    }
    try {
      const shadowOnly = !detached && !object.children.length && preparedColor.has(object.userData.warmKey);
      if (!shadowOnly) await submit(null);
      if ((shadowOnly || casts) && renderer.shadowMap.enabled) {
        if (!shadowOnly) await nextTask();
        const pass = sunShadowPass();
        if (pass && (detached || object.parent) && renderer.shadowMap.enabled) await submit(pass);
      }
    } catch (error) {
      console.warn('[compile]', error);
    }
  }
  const warmKey = (o) => `${[o.material].flat().map((m) => m.id).join(',')}|${Object.keys(o.geometry.attributes).sort().join(',')}|${o.geometry.index ? 'i' : 'p'}|${o.isInstancedMesh ? 'n' : ''}${o.isBatchedMesh ? 'b' : ''}${o.castShadow ? 's' : ''}${o.receiveShadow ? 'r' : ''}${o.instanceColor ? 'c' : ''}${o.morphTexture ? 'm' : ''}`;
  const warmDistance = (o, x, z) => {
    // (one drawn wherever it is, never culled: skid marks, spray, leashes, their bounds wherever they were made)
    if (!o.frustumCulled) return 0;
    const s = (o.isInstancedMesh && o.boundingSphere) || o.geometry.boundingSphere;
    if (!s) return 0;
    warmSphere.copy(s).applyMatrix4(o.matrixWorld);
    return Math.max(0, Math.hypot(warmSphere.center.x - x, warmSphere.center.z - z) - warmSphere.radius);
  };
  function warmAhead(now) {
    const { x, z } = cameraSystem.camera.position;
    if (now < warmScanAt && Math.hypot(x - warmFrom.x, z - warmFrom.z) < 150) return;
    warmFrom.x = x; warmFrom.z = z;
    const queued = warmQueue.length;
    const visit = (o) => {
      if (warmChecked.has(o) || !(o.isMesh || o.isLine || o.isPoints) || !o.geometry?.attributes.position || o.userData.shadowProxy || !o.layers.test(cameraSystem.camera.layers)) return;
      if (mobile && o.count === 0) return;
      const key = o.userData.warmKey ??= warmKey(o);
      if (warmSeen.has(key)) { warmChecked.add(o); return; }
      if (warmDistance(o, x, z) > TIER.warmReach) return;
      warmSeen.add(key);
      warmChecked.add(o);
      warmQueue.push(o);
    };
    if (mobile) {
      // Leave inactive travel modes and effects alone while the first new
      // ground and houses arrive. Still get a head start on the next block's
      // street furniture, hidden only because of its draw distance.
      scene.traverseVisible(visit);
      for (const part of parts) for (const c of part.culled) {
        if (c.mesh && !c.mesh.visible) visit(c.mesh);
      }
    } else scene.traverse(visit);
    warmEvery = warmQueue.length > queued ? 2 : Math.min(16, warmEvery * 2);
    warmScanAt = now + warmEvery;
    if (!warming && warmQueue.length) warmQueued();
  }
  // Walk-ins can submit the real meshes before swapping out a facade.
  // Wait a task so this frame has restored the camera and render targets.
  async function prepareInterior(group) {
    await nextTask();
    await warmObject(group, false, true);
  }
  async function warmQueued() {
    warming = true;
    let count = 0;
    while (warmQueue.length) {
      await nextTask();
      // the nearest to where the player is now
      const { x, z } = cameraSystem.camera.position;
      let best = 0;
      for (let i = 1; i < warmQueue.length; i++) if (warmDistance(warmQueue[i], x, z) < warmDistance(warmQueue[best], x, z)) best = i;
      const object = warmQueue.splice(best, 1)[0];
      if (!object.parent) { warmSeen.delete(object.userData.warmKey); continue; }
      await warmObject(object, true);
      count++;
    }
    warming = false;
    if (count > 2) log(`[compile] ${count} shaders of what's near made ahead of the player`);
  }

  // Lamp's preview plays out of sight, frame by frame, with no screen to wait for: the warm-up frame compiles there.
  // Painting every roof and tree in the aerial atlas took a whole third
  // of a second just as the player accelerated. On phones, paint before
  // compile so even its first texture upload already has the final pixels.
  const paintOutskirts = () => paintTown({ blocks: cityBlocks.allBlocks, canopy: streetDetails.canopy });
  if (mobile && QUALITY.outskirts) {
    await nextTask();
    paintOutskirts();
  }
  if (!window.lampPreview && !warmStart) await precompileShaders();
  markInit('compile');
  // (what the compile just sent up let go now, before the pause that collects it, not a few frames into play)
  releaseUploaded(renderer);
  await showLoadingStage(LAST_STAGE);

  // 6. The frame, which Lamp's runtime calls about 60 times a second (and its preview at exactly 1/60 s)
  // (the game's clock goes on from where it was when the code runs again for a change: traffic and what it keeps —
  // the police's record and pursuit, the cruisers' calls — is kept from the run before and times itself by it)
  let elapsed = trafficSystem.clock ?? 0;
  let frameCount = 0;
  let checkTick = 0;
  const lastChecked = new THREE.Vector3(1e9, 0, 1e9);
  let fpsTimer = 0;
  let nextPlayerSave = 0;
  let heardStrokes = 0;
  const animalCtx = { camera: cameraSystem.camera, dog, player: null, mode: 'car', look: 'midday', cars: trafficSystem.cars, buses: trafficSystem.buses, paddlers: riverPeoplePart.made.people || [], trains: railways.trains, colliders: allColliders,
    paved, near: (x, z, r) => controllerManager.nearColliders(x, z, r, false), cue: (k, at, i) => audioSystem?.cue(k, at, i) };
  let warmedUp = false; // see the first frame below

  if (elFps) elFps.textContent = '60';

  // Lamp: what each frame's work costs on this machine, logged every ten seconds (milliseconds a frame on average, and
  // the draws and triangles a frame), to see what slows it down
  // (and the slowest frame's own parts, to see what a stutter is made of)
  const prof = { t: 0, n: 0, parts: new Map(), cur: new Map(), worst: 0, worstLine: '', draws: 0, tris: 0, next: 10 };
  let profAt = 0;
  const mark = (name) => {
    const t = performance.now();
    prof.parts.set(name, (prof.parts.get(name) || 0) + (t - profAt));
    prof.cur.set(name, (prof.cur.get(name) || 0) + (t - profAt));
    profAt = t;
  };
  renderer.info.autoReset = false;

  // A computer whose own work on a frame is too much starts lighter from then on (device-tier.js `slow`): the city's
  // logic and the drawing it hands the graphics (the profile above) over 50 ms, so it couldn't make 20 frames a second
  // however fast the screen. Judged by that work, never by frames a second, which a screen that refreshes 30 times a
  // second holds at 30 however little each frame takes. Only when it holds: most frames of two half-minutes running,
  // once the city's in, with no map over it or recording. Skip phone and slow.
  // The mark is a measurement, not a verdict: it lapses after a week (device-tier.js), Reset game clears it, it steps
  // down one tier at a time (full to light, then light to slow), and a lighter city started by it that runs with
  // plenty to spare (under 10 ms of work in most frames of two half-minutes running) clears it for the next start.
  // Nothing's judged in a page whose code was changed while it ran, which slows it until it's loaded again.
  const SLOW_WORK_MS = 50, EASY_WORK_MS = 10;
  const slowWatch = { t: 0, n: 0, over: 0, easy: 0, work: 0, windows: 0, easyWindows: 0, told: false, marked: !!load('slowWork') };
  function watchWork(ms, rawDt) {
    if (slowWatch.told || qualityChoice() !== 'auto' || (TIER.name !== 'full' && TIER.name !== 'light' && !(TIER.name === 'slow' && slowWatch.marked))) return;
    if (liveRuns.n > 1 || elapsed < 45 || rawDt > 0.5 || document.hidden || mapSystem.isFullMapOpen || videoRecorder.recording) return;
    slowWatch.t += rawDt; slowWatch.n++; slowWatch.work += ms;
    if (ms > SLOW_WORK_MS) slowWatch.over++;
    if (ms < EASY_WORK_MS) slowWatch.easy++;
    if (slowWatch.t < 30) return;
    // (two half-minutes running, so a burst of building after a teleport doesn't count)
    const share = slowWatch.over / slowWatch.n, average = slowWatch.work / slowWatch.n;
    slowWatch.windows = TIER.name !== 'slow' && share > 0.75 ? slowWatch.windows + 1 : 0;
    slowWatch.easyWindows = slowWatch.marked && slowWatch.easy / slowWatch.n > 0.9 ? slowWatch.easyWindows + 1 : 0;
    if (slowWatch.windows >= 2) {
      slowWatch.told = true;
      save('slowWork', { ms: Math.round(average), at: Date.now(), from: TIER.name });
      log(`[tier] ${average.toFixed(0)} ms of work a frame (${Math.round(share * 100)}% of frames over ${SLOW_WORK_MS} ms, slowest ${prof.worstLine || '?'}): ${TIER.name === 'full' ? 'light' : 'slow'} from the next start`);
    } else if (slowWatch.easyWindows >= 2) {
      slowWatch.told = true;
      save('slowWork', null);
      log(`[tier] ${average.toFixed(1)} ms of work a frame on ${TIER.name}: the fuller city again from the next start`);
    }
    slowWatch.t = slowWatch.n = slowWatch.over = slowWatch.easy = slowWatch.work = 0;
  }

  let frameAt = 0; // (when the last frame began, by the clock: see rawDt)
  // (the police helicopter's roofs: the tallest building within 15 m of a point, so it flies low but over them)
  const heliRoofAt = (x, z) => {
    let top = -Infinity;
    for (const c of controllerManager.nearColliders(x, z, 15)) {
      if (c.knock || !(c.maxY > top) || c.maxY > 400) continue;
      if (x < c.minX - 15 || x > c.maxX + 15 || z < c.minZ - 15 || z > c.maxZ + 15) continue;
      top = c.maxY;
    }
    return top;
  };
  // (and its spot at the airport, where it stands when it isn't up, and whether the player has it: their own helicopter
  // dressed as it, airport.js dress; each frame, as traffic's or the airport's part may be made again after a change)
  function policeHeliHome() {
    const ph = trafficSystem.policeHeli;
    if (!ph) return;
    ph.home = airportPart.made.policeSpot ?? null;
    ph.taken = controllerManager.entities.helicopter.craft === 'police';
    ph.rest?.();
    ph.camera = cameraSystem.camera; // (its searchlight's glare, blinding looking up the beam)
    controllerManager.policeHeli = ph;
  }
  let opening = null;
  const frame = (f) => {
    profAt = performance.now();
    prof.cur.clear();
    renderer.info.reset();
    const now = f.time * 1000;
    // the real time since the last frame, by the clock (f.dt is held to 0.05 s for the game's own step, so a badge or a
    // recording clock read from it couldn't go below 20 frames a second): the frame-rate badge, the slow watch and
    // the recording's length
    const rawDt = frameAt ? (profAt - frameAt) / 1000 : f.dt;
    frameAt = profAt;
    if (reviewing) {
      gamepadControls.supply(f.pads[0]);
      reviewing.pad(f.pads[0]?.down || 0);
      return;
    }
    const frameDt = Math.min(Math.max(f.dt, 0.001), 0.05);
    const dt = controllerManager.crashStep(frameDt, rawDt);
    // The studio occupies the same renderer and freezes the city in place, even mid-jump.
    if (warmedUp && avatarCreator.open) {
      avatarCreator.draw(frameDt);
      return;
    }
    // Hold the city exactly at contact. Keep rendering, recording and the
    // listener alive without feeding a zero time step to the physics solvers.
    if (dt === 0) {
      cameraSystem.update(frameDt, elapsed);
      audioSystem.update(frameDt, elapsed, cameraSystem.camera, lightingSystem.lookId === 'midnight', lightingSystem.uUnder.value);
      tickRecording(rawDt);
      drawFrame(now, rawDt, false);
      return;
    }
    elapsed += dt;
    tickNotice(dt);
    tickTowHold(dt);
    watchDate();
    knockdowns.update(dt);
    wireSparks.update(dt);
    wallDebris.update(dt);
    looseCargo.update(dt);
    flyingTrees.update(dt);
    clearWrecks(dt);
    // a cart, can or bench sent flying knocks down whoever it reaches: a walker goes limp, a rider comes off
    for (const it of knockdowns.flying) {
      const fl = it.fly;
      if (fl.vx * fl.vx + fl.vz * fl.vz < 6 || !trafficSystem.knockBy) continue;
      if (trafficSystem.knockBy(fl.x, fl.y, fl.z, 0.85, fl.vx, fl.vz)) {
        fl.vx *= 0.45; fl.vz *= 0.45;
        audioSystem?.cue('thud', { x: fl.x, y: fl.y, z: fl.z }, 0.6);
        log(`[knock] a flying ${it.kind} knocked someone down`);
      }
    }
    hydrantSpray.update(dt, cameraSystem.camera);
    coinSpill.update(dt);
    audioSystem?.gush?.(hydrantSpray.gushes(gushList));
    // (a snowplow driven through the snow leaves a windrow and heaps: snow-banks.js)
    snowBanks.plowStep(dt, controllerManager.entities.car, controllerManager.activeMode === 'car');

    // Update 3rd-person controllers, camera, signals, traffic & vehicle collisions, building LODs, and dynamic shadow focus
    if (!mapSystem.isFullMapOpen && !artViewer.active && !instruments.active) championPad(f.pads[0]);
    gamepadControls.supply(f.pads[0]);
    if (paintedRock.active) paintedRock.studio.step(dt, f.pads[0]);
    else {
      birding?.check();
      gamepadControls.update(dt);
    }
    if (mapSystem.isFullMapOpen || dog.controlling) horn.cancel();
    else horn.update(dt, controllerManager.getActiveEntity(), hornKey || gamepadControls.hornHeld || touchControls.hornHeld);
    discGolf.update(dt);
    golf.update(dt);
    fishing.update(dt);
    hookGame.update(dt, cameraSystem.camera);
    if (!mapSystem.isFullMapOpen) sledding.update(dt);
    // the playground swings: those ridden or still swinging, and the empty ones near a player swaying in the wind
    let spin = 0;
    if (controllerManager.swings) {
      const walker = controllerManager.activeMode === 'dog' ? controllerManager.getActiveEntity() : controllerManager.entities.person;
      spin = controllerManager.swings.update(dt, walker.position, swingCreak);
    }
    controllerManager.update(dt, elapsed, cameraSystem.initialized ? cameraSystem.currentPos : null);
    const roost = animalsPart.made.cityBirds?.roostCount>0;
    passport.update(dt, warmedUp && !mapSystem.isFullMapOpen && !championFlying, spin, roost, birding?.active || paintedRock.active);
    if (discGolf.active) discGolf.syncHand();
    // Smoke, rubber and tyre squeal end when the wheels go under.
    const roadTires = controllerManager.activeMode === 'car' && (controllerManager.entities.car?.immersion ?? 0) <= .05;
    landmarks.made.buhr.update(dt, controllerManager.getActiveEntity().position, controllerManager.activeMode);
    dogParks.update(dt, controllerManager.getActiveEntity().position,
      controllerManager.activeMode === 'person' || controllerManager.activeMode === 'dog',
      controllerManager.activeMode === 'dog' ? controllerManager.entities.person.position : null);
    {
      const cm = controllerManager, look = cm.carLook;
      const mode = cm.activeMode, inCar = mode === 'car' && !cm.entities.car.bike;
      carRadio.update(dt, { inCar, carKey: look && `${look.kind}:${look.hex}:${look.style ?? 0}`,
        own: Boolean(look && isOwnLook(look)), phones: !inCar && mode !== 'helicopter', soundOn: audioSystem.enabled });
      cm.earbuds = carRadio.earbuds; // white earbuds on the player while one plays (controllers.js)
    }
    // a dump truck, an excavator or the airstairs truck backing up: its backup alarm, a beep a second
    {
      const car = controllerManager.activeMode === 'car' ? controllerManager.entities.car : null;
      if ((car?.machine || car?.rig === 'semi') && car.speed < -0.15) {
        car.beepIn = (car.beepIn ?? 0) - dt;
        if (car.beepIn <= 0) {
          car.beepIn = 1;
          const p = car.position;
          audioSystem?.cue('backup', { x: p.x, y: p.y + 1.2, z: p.z }, 1);
        }
      } else if (car) car.beepIn = 0;
    }
    // the protected bike lanes' flex posts fold under the car and spring back, and their curbs jolt it (bike-routes.js)
    {
      const cm = controllerManager, car = cm.activeMode === 'car' ? cm.entities.car : null;
      bikeRoutesPart.made.update?.(dt, car, (kind, x, z, strength) => {
        const at = { x, y: groundHeight(x, z), z };
        // a flex post's "whup" as it folds under the bumper, and its flick as it springs up behind
        if (kind === 'flick') { audioSystem?.cue('flick', at, strength); return; }
        audioSystem?.cue(kind === 'curb' ? 'thud' : 'whup', at, kind === 'curb' ? 0.5 + strength * 0.5 : 0.45 + strength * 0.55);
        rumble(0, kind === 'curb' ? 0.4 + strength * 0.5 : 0.15 + strength * 0.2, kind === 'curb' ? 0.3 + strength * 0.4 : 0.2, kind === 'curb' ? 0.2 : 0.1);
        if (kind === 'curb' && strength > 0.7) log('[bike routes] hit a lane curb hard');
      });
    }
    // parked cars a crash shoved, sliding to a stop (parked-cars.js), and found where they are now
    parkedLife.update(dt, cameraSystem.camera, stillList);
    for (const col of parkedCars.step(dt, settleParked)) for (const cm of colliderManagers) cm.refreshCollider(col);
    // the parked trailers, after their pickups if a crash shoved them (trailers.js)
    truckRigs.update(parkedCars, dt, colliderManagers.flatMap((cm) => Object.values(cm.entities)), trafficSystem.cars);
    {
      const cm = controllerManager, mode = cm.activeMode;
      const ent = mode === 'car' ? cm.entities.car : mode === 'cyclist' ? cm.entities.cyclist : mode === 'person' ? cm.entities.person : null;
      const hit = waterSplash.track(ent, mode === 'car' ? (ent.bike ? 'bike' : 'car') : mode, dt);
      if (hit) {
        audioSystem.cue(hit.in ? 'plunge' : 'splash', hit, hit.in ? hit.strength : 0.6 + hit.strength * 0.4);
        if (hit.in) rumble(0, 0.5 * hit.strength, 0.8 * hit.strength, 0.3);
        log(`[splash] ${hit.in ? 'into' : 'out of'} the river at ${Math.round(hit.strength * 100)}%`);
      }
    }
    cameraSystem.update(dt, elapsed);
    if (instruments.active) instruments.aim(dt);
    showThrowAim();
    if (discGolf.active) discGolf.view.mark(discGolf.on,cameraSystem.camera);
    if (golf.active) golf.mark(cameraSystem.camera);
    const lensDepth = submergedDepth(cameraSystem.camera.position);
    {
      const cm = controllerManager;
      waterSplash.paddle(cm.activeMode === 'kayak' ? cm.entities.kayak : null, dt);
      const stroke = waterSplash.swim(cm, dt);
      if (stroke) audioSystem.cue('splash', stroke, stroke.intensity);
      waterSplash.dogSplash(cm.activeMode === 'dog' || dog.following ? dog : null, dt);
    }
    tickRecording(rawDt);
    // A small transition at the lens keeps ripples from switching the
    // entire view and sound mix on and off in one frame.
    const under = THREE.MathUtils.smoothstep(lensDepth, .01, .15);
    lightingSystem.uWaterDepth.value = lensDepth;
    lightingSystem.uUnder.value = under;
    if ((under > 0) !== lastUnder) {
      log(under ? '[underwater] the camera went under the water' : '[underwater] the camera came up');
      lastUnder = under > 0;
    }
    streetDetails.signalClock.value = elapsed;
    controlsPart.made.update(elapsed);
    pedSignalsPart.made.update(elapsed);
    midblockPart.made.update(elapsed);
    trafficSystem.setStillBodies?.(stillBodies());
    syncSiren();
    transitClock.advance(dt);
    trafficSystem.update(
      dt,
      elapsed,
      cameraSystem.currentPos,
      controllerManager.getActiveEntity(),
      controllerManager.activeMode,
      cameraSystem.camera,
      controllerManager.viewInside
    );
    // Use the current frame's chassis and head poses, including the traffic near us.
    skidEffects.update(dt, controllerManager.entities.car, roadTires, cameraSystem.camera, controllerManager, trafficSystem);
    landmarks.made.market?.update(dt, controllerManager.getActiveEntity().position, trafficSystem);
    gameDays.update(dt, cameraSystem.camera);
    santaCon.update(dt, cameraSystem.camera);
    tailgates.update(dt, cameraSystem.camera.position, audioSystem.town.onBag);
    mirrorPaint?.(controllerManager);
    controllerManager.entities.car.cockpit?.mirrors.update(controllerManager, trafficSystem);
    if (controllerManager.entities.person.onBus) {
      controllerManager.poseBus(dt, cameraSystem);
      const rider = controllerManager.entities.person;
      if (rider.busPassenger.chime) audioSystem.busChime(rider.busFrame, .9);
    }
    if (cameraSystem.busFrame) cameraSystem.followBus();
    mark('player & traffic');
    highwayTraffic.update(dt, cameraSystem.camera, controllerManager.getActiveEntity(), controllerManager.activeMode);
    arterialTraffic.update(dt, cameraSystem.camera, controllerManager.getActiveEntity());
    mark('highway');
    railways.update(dt, (at, hold, kind) => audioSystem.trainHorn(at, hold, kind), (crossings) => audioSystem.crossingBells(crossings),
      controllerManager.getActiveEntity().position);
    parkedCars.update(cameraSystem.camera);
    truckRigs.showNear(cameraSystem.camera);
    // (the camera, so the work zones' town-wide meshes are hidden while the player isn't near one: road-work.js cull)
    roadWork.update(dt, controllerManager.getActiveEntity(), controllerManager.activeMode, trafficSystem.cars, trafficSystem.buses,
      cameraSystem.camera);
    // Size the paddlers by their apparent distance. Through binoculars
    // the near pose includes the fingers closed around the paddle.
    const lens = Math.min(1, Math.tan(cameraSystem.camera.fov * Math.PI / 360) * Math.sqrt(3));
    riverPeoplePart.made.update(dt, elapsed, cameraSystem.currentPos, waterSplash, lens);
    liveryPart.made.update(dt, elapsed, cameraSystem.currentPos,
      controllerManager.activeMode === 'person' ? controllerManager.entities.person.position : null, waterSplash, lens);
    planesPart.made.update(dt, lightingSystem.lookId);
    paintedRock.show(cameraSystem.currentPos);
    shopRoomsPart.made.update(dt, cameraSystem.currentPos, controllerManager, trafficSystem);
    {
      const pp = controllerManager.getActiveEntity().position;
      const walkingDog = controllerManager.activeMode === 'dog' && !dog.riding;
      const companion = walkingDog ? dog.owner.human.position : dog.following ? dog.position : null;
      walkInsPart.made.update(dt, pp.x, pp.y, pp.z, controllerManager.activeMode === 'person' || walkingDog,
        audioSystem.town.onOpen, companion, prepareInterior);
    }
    shoeContacts?.update(controllerManager, trafficSystem.peds, cameraSystem.currentPos, elapsed, gatherings);
    scootersPart.made.update(dt, cameraSystem.currentPos, controllerManager.getActiveEntity(), controllerManager.activeMode, rackCue);
    racksPart.made.update(dt, cameraSystem.currentPos, controllerManager.getActiveEntity(), controllerManager.activeMode, rackCue);
    airportPart.made.update?.(dt, cameraSystem.currentPos);
    {
      // the truck the player drove the airstairs (or the fuel truck, a tug) as is hidden while the one it left stands
      // in its place
      const c = controllerManager.entities.car;
      if (GROUND_KINDS.has(c.machine) && controllerManager.activeMode !== 'car' && !airportPart.made.groundHeld) {
        c.mesh.visible = !airportPart.made.nearestGround?.(c.position.x, c.position.z, 1, c.machine);
      }
    }
    const sky = starsAt(cameraSystem.camera);
    if (birding.scope) sky.telescope = birding.field;
    moonPart.made.update(cameraSystem.camera, sky);
    starsPart.made.update(cameraSystem.camera, sky);
    mark('trains & parked');
    animalCtx.player = controllerManager.getActiveEntity();
    animalCtx.mode = controllerManager.activeMode;
    animalCtx.look = lightingSystem.lookId;
    animalCtx.month = previewMonth() || LIFE.month;
    animalCtx.rain = LIFE.rain;
    animalCtx.evening = lightingSystem.activePresetId !== 'now' || LIFE.hour >= 12;
    animalCtx.paddlers = riverPeoplePart.made.people || animalCtx.paddlers;
    animalsPart.made.update(dt, elapsed, animalCtx);
    const birds = animalsPart.made.riverBirds?.birds;
    waterSplash.flock(birds, animalCtx.camera.position, dt, controllerManager.entities.kayak?.ripples);
    birding?.observe(rawDt);
    mark('animals');
    // the dial's name follows whatever the player is in, however they got into it
    const dialEntity = controllerManager.getActiveEntity();
    const dialLabel = sledding.active ? 'Toboggan' : dialEntity?.onBus ? 'Bus' : dialEntity?.bmx?.show > 0 ? 'BMX · ' + dialEntity.bmx.label
      : dialEntity?.wheelieTime > 0 && dialEntity.wheelieDistance > 1
      ? `Wheelie · ${Math.round(dialEntity.wheelieDistance * 3.28084)} ft` : dialEntity?.label;
    if (elMode && dialLabel && dialLabel !== elMode.dataset.label) setDialName(dialLabel);
    const kayak = controllerManager.entities.kayak;
    if (kayak.strokes !== heardStrokes) {
      heardStrokes = kayak.strokes;
      // on the side the blade went in, a little stronger the harder it's pulled
      // (a canoe's and a rowboat's too; a hand in the water off a tube, softly)
      if (controllerManager.activeMode === 'kayak' && ['kayak', 'canoe', 'rowboat', 'tube'].includes(kayak.boat)) {
        const side = kayak.strokeSide || 0, h = kayak.heading;
        audioSystem.cue('paddle', { x: kayak.position.x + Math.cos(h) * side * 0.9, y: kayak.position.y, z: kayak.position.z - Math.sin(h) * side * 0.9 }, Math.min(1, 0.5 + Math.abs(kayak.speed) * 0.12) * (kayak.boat === 'tube' ? 0.35 : 1));
      }
    }
    // white water off the bow in the Argo Cascades (controllers.js kayakSpray)
    for (const s of kayak.sprays?.splice(0) || []) {
      waterSplash.spray(s.x, s.y, s.z, s.vx, s.vz, s.strength, s.dry);
      if (s.strength > 0.5) audioSystem.cue('splash', s, Math.min(1, s.strength));
    }
    // Update the shared pool after the fleet, birds and cascades emit.
    waterSplash.update(dt, cameraSystem.camera, lensDepth);
    if (!document.hidden && now >= nextPlayerSave) {
      savePlayerState();
      nextPlayerSave = now + 5000;
    }
    if (outskirts.update) outskirts.update(elapsed);
    mark('misc');
    cityBlocks.update(cameraSystem.currentPos.x, cameraSystem.currentPos.z, false);
    // (the shops' pooled lights only with the clustered lighting: without it they were taken out of the scene)
    if (cityBlocks.updateLights && QUALITY.streetLights) cityBlocks.updateLights(cameraSystem.camera);
    mark('blocks');
    if (streetDetails.update) streetDetails.update(cameraSystem.camera, dt);
    groundShade.update(cameraSystem.camera, !renderer.shadowMap.enabled);
    cartsPart.made.shade?.update(controllerManager, cameraSystem.camera.position);
    streetField?.update(cameraSystem.camera.position);
    gardens?.update(cameraSystem.camera.position);
    blades?.update(cameraSystem.camera.position, elapsed, roadTires ? controllerManager.entities.car : null);
    roots?.update(cameraSystem.camera.position, elapsed);
    laneWear?.update(cameraSystem.camera.position);
    parkedCars.shade(!renderer.shadowMap.enabled);
    mark('street details');
    lightingSystem.update(cameraSystem.currentPos);
    dog.scents.update(dt, cameraSystem.camera);
    colorGrade.update(dog.nose.pov);
    mapSystem.setPursuer?.(trafficSystem.pursuer?.());
    // (the police helicopter's roofs, this run's: after a change to the code, the helicopter's or this file's, it's
    // given them again, not left asking the controllers from before)
    if (trafficSystem.policeHeli && trafficSystem.policeHeli.roofAt !== heliRoofAt) trafficSystem.policeHeli.roofAt = heliRoofAt;
    policeHeliHome();
    mapSystem.setPoliceHeli?.(trafficSystem.policeHeli?.active && !trafficSystem.policeHeli.leaving ? trafficSystem.policeHeli.position : null);
    mapSystem.update();
    placeChampionSign();
    // (by the clock, as the weather is: a frame of play counts at most 0.05 s, and none while the page was hidden)
    if (calendarTime() == null && lightingSystem.activePresetId === 'now' && Date.now() - nowCheckedAt > 60e3) {
      nowCheckedAt = Date.now();
      selectTime('now');
    }
    if (Date.now() - weatherAskedAt > 15 * 60e3) askWeather();
    // Keep the same roof footprints for rain, snow and fallen leaves.
    if (precipitation.shelteredBy !== walkInsPart.made || precipitation.parks !== streetDetails || precipitation.stops !== boarding) {
      precipitation.shelteredBy = walkInsPart.made;
      precipitation.parks = streetDetails;
      precipitation.stops = boarding;
      precipitation.setShelters([...(walkInsPart.made.shelters?.() ?? []), ...pavilionRoofs(pavilions.sites, groundHeight), ...boarding.roofs]);
    }
    precipitation.update(cameraSystem.camera, elapsed, under > .5);
    if (under > .5) fallingLeaves.mesh.visible = false;
    else fallingLeaves.update(cameraSystem.camera, elapsed, controllerManager.activeMode === 'dog' || dog.following ? dog : null);
    audioSystem.update(dt, elapsed, cameraSystem.camera, lightingSystem.lookId === 'midnight', under);
    const fire = outdoors.update(dt, elapsed, cameraSystem.camera);
    if (fire) streetDetails.firelight?.(fire);
    {
      const car = controllerManager.entities.car;
      const driving = controllerManager.activeMode === 'car' && car;
      audioSystem.tireSkid(roadTires && driving ? car.skid || 0 : 0, driving ? Math.max(Math.abs(car.speed), car.spinSpeed || 0) : 0);
      // a car's nitrous and its exhaust's pops, and its bottle filled under a gas station's canopy (controllers.js)
      audioSystem.ownCar(driving ? car : null);
      if (car?.nos) car.nos.pump = controllerManager.activeMode === 'car' && insideCanopy(gasCanopies, car.position.x, car.position.z);
      // the road under the wheels: brick, gravel, planks, wet roads' hiss, and the bicycle's gear changes
      audioSystem.ride(controllerManager.getActiveEntity(), controllerManager.activeMode);
    }
    mark('light, map, weather, sound');
    const camAt = cameraSystem.camera.position;
    const leapt = Math.abs(camAt.x - lastChecked.x) + Math.abs(camAt.z - lastChecked.z) > 40;
    checkTick++;
    // the full map, once faded in, covers the whole view: the city isn't drawn under it (nor culled for drawing),
    // which gives the map's own drawing the frame; the canvas keeps the last picture, and closing it draws again
    const mapCovers = warmedUp && !videoRecorder.recording &&
      (artViewer.active || (mapSystem.isFullMapOpen && mapOpenedAt != null && performance.now() - mapOpenedAt > 300));
    // the warm-up frame draws every chunk (below); a first frame without one culls as every later frame does
    const warmupFrame = !warmedUp && !warmStart && QUALITY.shadows;
    if (!warmupFrame && !mapCovers) {
      updateSceneCulling(camAt);
      // Big rigs and trail buggies have whole undercarriages. Keep
      // them about twice as far as parked cars, and through binoculars.
      // The parking spot and its collider stay live at every distance.
      const reach = birding?.active ? Infinity : mobile ? 240 : 720 * TIER.farCut;
      for (const v of specials.parked) {
        const edge = reach + (v.group.visible ? 30 : 0);
        v.group.visible = !v.gone && (v.x - camAt.x) ** 2 + (v.z - camAt.z) ** 2 < edge ** 2;
      }
      lastChecked.copy(camAt);
    }
    if (warmedUp && TIER.warmReach) warmAhead(elapsed);
    // (the tiles wanted looked for every fourth frame on every device: a player covers a few metres in four frames
    // against 500 m tiles, and each look walks every tile of the town; at once after a leap)
    if (TIER.stream && (!warmedUp || leapt || checkTick % 4 === 1)) {
      const { x, z } = cameraSystem.camera.position;
      updateGroundStreaming(x, z);
      houseStream?.update(x, z);
      yardFences.update(x, z);
    } else if (TIER.stream) putStreamedGround();
    // the far city's blocks give way to the detailed buildings and houses now drawn (far-city.js)
    farCityPart.made.update(rawDt, camAt, leapt && !warmupFrame);
    // the still parts' script copies let go once uploaded; the memory logged again once they've mostly gone
    if (warmedUp && (++releaseFrame & 31) === 0) {
      freedSinceReport += releaseUploaded(renderer);
      if (MEASURE_MEMORY && freedSinceReport > 0 && elapsed - reportedAt > 12) {
        reportedAt = elapsed; freedSinceReport = 0;
        reportMemory(scene, renderer, log, TIER.name !== 'full');
      }
    }
    // Traffic collisions can move the player after controller updates; finalize moving hierarchies here.
    for (const root of dynamicRoots) root.updateMatrixWorld();
    colorGrade.lamps.update(controllerManager);
    mark('culling');

    // Some meshes only become visible on their first update. Pause
    // here so the first draws include those too, with the player and
    // simulation held still until the complete frame can be presented.
    if (!warmedUp && !warmStart && !window.lampPreview && renderer.backend.gl?.fenceSync) {
      if (loadingStatus) loadingStatus.textContent = 'Drawing the first view...';
      setLoadingProgress(0);
      const draws = firstDraws({
        renderer, scene, camera: cameraSystem.camera, target: scenePass.renderTarget, mrt: sceneMRT,
        keyOf: warmKey, shadows: warmupFrame, progress: setLoadingProgress
      });
      opening = { draws, finish: () => drawFrame(now, rawDt, mapCovers) };
      return;
    }
    drawFrame(now, rawDt, mapCovers);
  };

  function drawFrame(now, rawDt, mapCovers) {
    // Render frame via TSL RenderPipeline (SSR + Bloom)
    if (!warmedUp && !warmStart && QUALITY.shadows) {
      // First frame = pipeline warm-up behind the loading screen, for what precompileShaders() can't reach (the shadow
      // map passes): with frustum culling off, every visible material's pipelines compile now instead of stalling the
      // first time the camera turns towards it (one chunk / shadow stand-in per shared pipeline is enough)
      const culled = [];
      const pipelines = new Set();
      scene.traverseVisible((o) => {
        const pipeline = o.userData.sharesPipelineWith || o;
        if (pipelines.has(pipeline)) return;
        pipelines.add(pipeline);
        if (o.frustumCulled) {
          culled.push(o);
          o.frustumCulled = false;
        }
      });
      try { renderPipeline.render(); }
      finally { for (const o of culled) o.frustumCulled = true; }
      markInit('warmup');
    }
    // the far shaders compiled during play (compileLater) leave the renderer drawing into the scene pass's target
    // between their steps, which would keep every frame off the screen: each frame starts from the screen
    renderer.setMRT(null);
    renderer.setRenderTarget(null);
    gpuTime.begin();
    if (mapCovers) {
      // (nothing drawn: see mapCovers)
    } else {
      if (warmedUp && controllerManager.viewInside && controllerManager.activeMode === 'car') {
        const car = controllerManager.entities.car;
        car.cockpit?.mirrors.rear?.render(renderer, scene, car, lightingSystem.sunLight.shadow, now);
      }
      if (warmedUp) shopRoomsPart.made.reflect?.(renderer, cameraSystem.camera, lightingSystem, controllerManager, trafficSystem);
      renderPipeline.render();
      if (birding?.active) birding.checkDepth(renderer,scenePass);
      if (shutter) finishPhoto();
    }
    gpuTime.end();
    mark('render');
    prof.n++;
    prof.draws += renderer.info.render.drawCalls;
    prof.tris += renderer.info.render.triangles;
    {
      let t = 0;
      for (const v of prof.cur.values()) t += v;
      if (t > prof.worst) {
        prof.worst = t;
        prof.worstLine = [...prof.cur].filter(([, v]) => v >= 2).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ');
      }
      if (warmedUp) watchWork(t, rawDt);
    }
    if (elapsed >= prof.next && warmedUp) {
      prof.next = elapsed + 10;
      const parts = [...prof.parts].map(([k, v]) => `${k} ${(v / prof.n).toFixed(1)}`).join(', ');
      let logic = 0;
      for (const [k, v] of prof.parts) if (k !== 'render') logic += v / prof.n;
      const gpu = gpuTime.take();
      log(`[frame] ms a frame: ${parts}; logic ${logic.toFixed(1)}, render ${((prof.parts.get('render') || 0) / prof.n).toFixed(1)}, GPU ${gpu == null ? 'n/a' : gpu.toFixed(1)}; ${Math.round(prof.draws / prof.n)} draws, ${(prof.tris / prof.n / 1e6).toFixed(2)}M triangles; slowest ${prof.worst.toFixed(0)} (${prof.worstLine})`);
      prof.worst = 0;
      prof.parts.clear(); prof.n = prof.draws = prof.tris = 0;
      // once a run, what the camera has in front of it, part by part (triangle-report.js)
      if (!prof.measured) {
        if (renderer.userData.deviceLine) log(renderer.userData.deviceLine + ' (as found when the page opened)');
        prof.measured = true;
        showTriangles.frame = `${parts}; ${renderer.info.render.drawCalls} draws`;
        // (the shadow cascades' walks only while shadows are drawn)
        showTriangles(reportTriangles(scene, cameraSystem.camera, renderer.shadowMap.enabled ? lightingSystem.sunLight.shadow : null));
      }
    }
    if (!warmedUp) {
      warmedUp = true;
      // The first frame must be complete. Once driving, a new scene material
      // can wait for the browser to link it while existing draws keep moving.
      if (mobile) scene.userData.linkInBackground = true;
      // The first real draw uploads more static geometry than the shader
      // warm-up. Free those copies before streaming new blocks on a phone.
      if (mobile) freedSinceReport += releaseUploaded(renderer);
      startupPrograms?.dispose();
      startupPrograms = null;
      markInit('firstFrame');
      // (a mark for measuring what the page fetched before its first frame: Assets/Tools/first-frame-bytes.mjs)
      performance.mark('first-frame');
      firstFrameDrawn();
      // The loading screen stays up until the GPU has got through the first frame (and the pipelines its warm-up
      // compiled), i.e. until the city is actually on screen
      const device = renderer.backend.device;
      if (loadingStatus) loadingStatus.textContent = 'Waiting for graphics to finish the first frame...';
      Promise.resolve(device && device.queue.onSubmittedWorkDone()).catch(() => {}).then(() => {
        markInit('gpu');
        log(`[init] ${initTimings.join(', ')}`);
        initTimings = null;
        // Lamp's preview draws no frames on a screen, so a fade would never finish there: it goes at once.
        if (loadingOverlay && window.lampPreview) loadingOverlay.style.transition = 'none';
        if (loadingOverlay) loadingOverlay.classList.add('hidden');
        window.stopLoadingSlides?.(!!window.lampPreview);
        warm.compiled = true;
        // The phone skips hidden and zero-count meshes at startup and
        // omits their first draws while linking. Prepare the short-lived
        // splash effects in the background before the first river entry.
        // A dry start skips the hidden flake and snowbank meshes.
        compileLater([[precipitation.mesh, ...snowBanks.toPrepare()]], { reveal: true, what: 'weather' });
        if (mobile) compileLater([waterSplash.group.children], { reveal: true, what: 'river spray' });
        // every kind of car ready to get into, compiled a few seconds into play (compileLater)
        // (not on a phone, where each is compiled when the player first gets into one)
        if (TIER.name !== 'phone') compileLater([controllerManager.carsToPrepare()], { detached: true, what: 'cars to get into' });
        // and the squirrels' and the deer's skinned bodies (animals.js)
        if (animalsPart.made?.toPrepare) compileLater([animalsPart.made.toPrepare()], { detached: true, what: 'animals' });
        audioSystem.ready = true;
        // Lamp: the Mac app lets the page play sound unasked, so the city is heard as it appears, not at the first key
        audioSystem.unlock();
        setLoadingProgress(1);
        // the town painted from above for the far ground (outskirts.js), once the city's on screen
        if (!mobile && QUALITY.outskirts) setTimeout(paintOutskirts, 1000);
      });
    }

    // Telemetry uses wall time, not the clamped simulation step, so slow frames and high-refresh displays report
    // their actual frame rate (updates DOM every 250ms).
    frameCount++;
    fpsTimer += Math.max(0, rawDt);
    hud.clock += Math.max(0, rawDt);
    // The speed, the needle and the gear follow every frame, not the slower telemetry below
    {
      const ent = controllerManager.getActiveEntity();
      const dialMode = controllerManager.activeMode;
      // the gear and revs only for an engine that turns wheels (not the helicopter, the kayak, a hoverboard or a bicycle)
      const geared = dialMode === 'car' && ent.gears !== false ? '1' : '';
      if (document.body.dataset.geared !== geared) document.body.dataset.geared = geared;
      if (document.body.dataset.mode !== dialMode) document.body.dataset.mode = dialMode;
      // Seated passengers have no walking speed. Read the coach instead.
      const mphExact = (dialMode === 'kayak' ? ent.groundSpeed || 0 : Math.abs(ent.busPassenger?.speed ?? ent.speed)) * 2.237;
      const mph = Math.round(mphExact);
      if (elSpeed && mph !== hud.shownMph) { hud.shownMph = mph; elSpeed.textContent = String(mph); }
      // (written only when it moves by a pixel's worth: each new value is a style to work out again)
      if (elSpeedMeter && dialScale.max) {
        const fill = Math.round(Math.min(1, mphExact / dialScale.max) * 200) / 200;
        if (fill !== hud.shownFill) { hud.shownFill = fill; elSpeedMeter.style.transform = `scaleX(${fill})`; }
      }
      // the street's speed limit beside it, in the car or on the bike, looked up four times a second
      if (elLimit && hud.clock - (hud.limitAt || 0) >= 0.25) {
        hud.limitAt = hud.clock;
        const p = ent.position, road = ((dialMode === 'car' && !ent.train) || dialMode === 'cyclist'); // (not a train's: its line isn't the street's)
        let limit = road ? speedLimitAt(p.x, p.z, ent.heading) : 0;
        // kept a couple of seconds off the street (cutting a corner, a lawn, a lot) so the sign doesn't blink
        if (limit) hud.limitSeen = hud.clock;
        else if (road && hud.shownLimit && hud.clock - (hud.limitSeen || 0) < 2.5) limit = hud.shownLimit;
        if (limit !== hud.shownLimit) {
          hud.shownLimit = limit;
          elLimit.hidden = !limit;
          if (limit) elLimitMph.textContent = String(limit);
        }
        elLimit.classList.toggle('over', !!limit && mphExact > limit + 10);
      }
      // A single meter and touch ring, with independent reserves.
      const onFoot = dialMode === 'person' || dialMode === 'dog';
      const pedal = controllerManager.pedalBike;
      const stamina = pedal ? controllerManager.entities.person.stamina : onFoot && ent.stamina?.available ? ent.stamina : null;
      if (hud.canRun !== !!stamina) {
        hud.canRun = !!stamina;
        if (onFoot) renderControlHints(dialMode);
      }
      if (onFoot || pedal) touchControls.setRunAvailable(!!stamina && !discGolf.active && !golf.active);
      if (elNos) {
        const nos = dialMode === 'car' ? ent.nos : null;
        const reserve = stamina || nos;
        if (elNos.hidden !== !reserve) elNos.hidden = !reserve;
        if (stamina && elEffort) {
          const label = stamina.empty ? 'RELEASE' : dialMode === 'dog' ? 'ZOOMIES' : 'STAMINA';
          if (hud.effort !== label) elEffort.textContent = hud.effort = label;
        }
        if (reserve) {
          const left = Math.round(reserve.left * 100) / 100, lit = stamina ? stamina.running : nos.on > 0.1;
          if (left !== hud.nosLeft) {
            hud.nosLeft = left; elNosFill.style.transform = `scaleX(${left})`;
            touchControls.boost?.style.setProperty('--charge', `${Math.round(left * 100)}%`);
          }
          if (lit !== hud.nosLit) { hud.nosLit = lit; elNos.classList.toggle('on', lit); }
        }
      }
      // the gear and revs are worked out ten times a second, which is the rate the engine sound reads them at
      if (geared && elGear && hud.clock - hud.lastClock >= 0.1) {
        // (through a burnout, by its spinning back wheels)
        const read = gearReadout(ent);
        if (read.gear !== hud.shownGear) { hud.shownGear = read.gear; elGear.textContent = read.gear; }
        if (elRpm && read.rpm !== hud.shownRpm) { hud.shownRpm = read.rpm; elRpm.textContent = String(read.rpm); }
      }
    }
    // A passing car can cross the whole interaction radius between
    // two dial updates. Refresh the prompt sooner when out on paws.
    if (controllerManager.activeMode === 'dog' && (dogHintIn -= Math.max(0, rawDt)) <= 0) {
      dogHintIn = dog.park ? .25 : .075;
      watchAction('dog');
    }
    // Switch the touch button from cancel to eat or sip on the handoff frame.
    const counter = controllerManager.walkIns?.counter;
    const orderState = counter?.waiting ? 'waiting' : counter?.carrying ? 'carrying' : '';
    if (orderState !== orderAction) {
      orderAction = orderState;
      if (controllerManager.activeMode === 'person' && fpsTimer < .25) watchAction('person');
    }
    if (fpsTimer >= 0.25) {
      const currentFps = Math.round(frameCount / fpsTimer);
      frameCount = 0;
      fpsTimer = 0;

      const activeEnt = controllerManager.getActiveEntity();
      const mode = controllerManager.activeMode;
      // Lamp: height above the ground below (terrain.js)
      const altFt = Math.max(0, Math.round((activeEnt.position.y - groundHeight(activeEnt.position.x, activeEnt.position.z)) * 3.281));

      if (elFps) {
        elFps.textContent = String(currentFps);
        elFps.className = currentFps >= 50 ? 'fps-ok' : currentFps >= 30 ? 'fps-warn' : 'fps-bad';
      }
      watchBoat();
      if (mode !== 'dog') watchAction(mode);
      buildDial(activeEnt.onBus ? 'bus' : controllerManager.pedalBike ? 'cyclist' : mode, activeEnt.drive);
      if (elAltitude) elAltitude.textContent = altFt.toLocaleString('en-US');
      // The street corner of the player on the follow cameras, of the camera itself on the scenic ones
      const where = cameraSystem.getActivePreset().category === 'follow' ? activeEnt.position : cameraSystem.currentPos;
      updateChampion(now, where);
      if (arrival && Math.hypot(where.x - arrival.x, where.z - arrival.z) > (arrival.label ? 7 : 25)) arrival = null;
      const bus = busLine(), event = santaCon.labelAt(where);
      const walking = mode === 'person' ? !activeEnt.onBus : mode === 'dog' && !dog.riding;
      const site = walking && where === activeEnt.position && !event && !bus && !championFlying
        ? openDoors.nearby(where, activeEnt.heading) : null;
      renderLocation(event || arrival?.label || getLocationLabel(where.x, where.z, arrival?.id), bus, site);
      // (no notice coming onto the Border to Border Trail: the place name up top already says so)
    }
  }

  // The city reads its own keys and draws its own touch controls; a controller, and the preview's moves, come as the
  // first pad. The canvas goes back under the HUD, where the page laid it out.
  // Lamp: where the player is, kept through a change Lamp makes while the city is played (lamp-game.js, "Changes while
  // it's played"): the mode, where each of the person, car, bike and helicopter is, which way it faces and how fast it
  // goes, the camera and its zoom, the time of day, and whether the full map is open and the HUD hidden. The new code
  // starts from it once it has built the city, before its first frame; a field an older snapshot lacks keeps its
  // start value.
  function snapshot() {
    const entities = Object.fromEntries(Object.entries(controllerManager.entities).map(([mode, entity]) => [mode, {
      x: entity.position.x, y: entity.position.y, z: entity.position.z, heading: entity.heading, speed: entity.sled ? 0 : entity.speed || 0
    }]));
    return { version: 2, activeMode: savedMode(entities), entities, camera: cameraSystem.activePresetId,
             guestAvatar: avatars.guest?.guestId,
             zoom: cameraSystem.zoomMultiplier, time: lightingSystem.activePresetId,
             calendar: calendarTime() == null ? null : { ms: calendarTime(), weather: pendingWeather ? null : lightingSystem.weather },
             map: mapSystem.isFullMapOpen, hudHidden: document.body.classList.contains('hud-minimized'),
             golf: golf.snapshot(), discGolf: discGolf.snapshot(), fishing: fishing.snapshot(),
             // (a train the player has: where on its line, and how fast it's going)
             train: controllerManager.entities.car.train ? { ...controllerManager.carLook, v: controllerManager.entities.car.train.v } : null };
  }
  function startFrom(state) {
    if (state?.version !== 2) return;
    if (state.guestAvatar && !avatars.look) {
      avatars.restoreGuest(state.guestAvatar);
      controllerManager.applyAvatar(avatars.playLook);
      passport.selectAvatar();
    }
    if (state.train?.kind === 'train') controllerManager.resumeTrain(state.train);
    for (const mode of Object.keys(controllerManager.entities)) {
      const p = state.entities?.[mode];
      if (!p || ![p.x, p.y, p.z, p.heading].every(Number.isFinite)) continue;
      restorePlace(mode, p);
      if (Number.isFinite(p.speed)) controllerManager.entities[mode].speed = p.speed;
    }
    controllerManager.resumeMode(Object.hasOwn(controllerManager.entities, state.activeMode) ? state.activeMode : controllerManager.activeMode, selectMode);
    // 'now' is also the sky used for every calendar selection. Retain
    // its actual instant and snow depth when Lamp resumes the scene.
    if (Number.isFinite(state.calendar?.ms)) {
      const { ms, weather } = state.calendar;
      chooseDate(ms, weather ? null : calendarWeather(ms), weather ?? undefined, 0);
    }
    if (state.time && (state.time !== 'now' || !state.calendar)) selectTime(state.time);
    if (state.camera) selectCamera(state.camera, true);
    if (Number.isFinite(state.zoom)) cameraSystem.zoomMultiplier = state.zoom;
    if (typeof state.hudHidden === 'boolean') {
      hudChosen = true;
      document.body.classList.remove('touch-arrivals');
    }
    if (typeof state.hudHidden === 'boolean' && hudToggleBtn && state.hudHidden !== document.body.classList.contains('hud-minimized')) hudToggleBtn.click();
    if (state.map === true) mapSystem.toggleFullMap(true);
    if (state.discGolf) discGolf.resume(state.discGolf);
    if (state.golf && controllerManager.activeMode === 'person') golf.restore(state.golf);
    if (state.fishing && controllerManager.activeMode === 'person') fishing.restore(state.fishing);
  }

  // sharp: drawing smaller never made frames faster here (the log showed it undone every time), it only blurred the city
  // fill: draw at the window's aspect ratio (stage.js)
  let stopFilling = null;
  // A frame that throws is logged with where it came from and skipped, rather than stopping the game's loop for good
  // (a frozen picture); in the first frames after a start or a change it's thrown on, so a change that fails as it runs
  // still goes back out Lamp's safe way
  let framesRun = 0;
  const said = new Set();
  const guardedFrame = (f) => {
    try {
      if (opening) {
        if (!opening.draws.ready()) return;
        markInit('firstDraws');
        const finish = opening.finish;
        opening = null;
        // Exclude the loading screen from the game's frame-time measurements.
        profAt = frameAt = performance.now();
        renderer.info.reset();
        finish();
      } else frame(f);
      if (!opening) framesRun++;
    } catch (e) {
      if (framesRun < 30) throw e;
      const key = String(e?.message || e);
      if (!said.has(key)) { said.add(key); log(`[frame] skipped a frame that failed: ${e?.stack ? e.stack.split('\n').slice(0, 8).join(' | ') : key}`); }
    }
  };
  game({ renderer, init() {
    framesRun = 0;
    stopFilling?.();
    stopFilling = fillWindow(renderer, (w, h) => { stage = { w, h }; fitCameras(); });
    const was = pendingRestore();
    if (was) startFrom(was);
    else { golf.resume(); if (!golf.active) discGolf.resume(); }
  }, frame: guardedFrame, touch: false, keyboard: false, snapshot, sharp: TIER.name !== 'phone', fill: true,
    // What this run made that no part keeps goes with it: the map and the camera system are made afresh by the next.
    // (the sound too: the next run makes its own, and this one's left playing would layer under it, frozen, a voice
    // more each run, until the browser runs out and the sound cuts out)
    dispose() {
      ++dateRequest;
      birding?.dispose();
      artViewer.dispose();
      instruments.dispose();
      passport.dispose();
      dog.scents.dispose();
      dog.fetch.strays?.dispose();
      dog.games.dispose();
      paintedRock.dispose();
      fitLocation?.disconnect?.();
      reviewing?.close();
      avatarCreator.dispose();
      opening?.draws.dispose();
      startupPrograms?.dispose();
      controllerManager._dashboard?.mirrors.rear?.target.dispose();
      refreshSledding = null;
      stopFilling?.(); shoeContacts?.dispose(); blades?.dispose(); gardens?.dispose(); audioSystem.dispose(); golf.dispose(); discGolf.dispose(); fishing.dispose(); hookGame.dispose(); sledding.dispose(); groundShade.group.removeFromParent(); groundShade.dispose();
      cameraSystem.release(); mapSystem.release(); renderPipeline.dispose(); colorGrade.dispose(); ssrPass?.dispose(); aoPass?.dispose(); scenePass.dispose(); } });
  container.appendChild(renderer.domElement);
}

// A start that fails (a builder's error, a file that didn't come) says so where the loading screen says what it's
// doing, rather than leaving its bar sweeping for good; what went wrong goes to the log
initApp().catch((e) => {
  startupPrograms?.dispose();
  finishGroundStartup();
  log(`[init] the city couldn't be built: ${e?.stack || e}`);
  console.error(e);
  const overlay = document.getElementById('loading-overlay');
  if (!overlay || overlay.classList.contains('hidden')) return;
  const track = overlay.querySelector('.loader-track');
  if (track) track.style.visibility = 'hidden';
  const status = document.getElementById('loading-status');
  if (status) status.textContent = 'The city couldn\'t load. Close Go To Ann Arbor and open it again.';
});
