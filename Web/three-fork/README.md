# three-fork

A copy of three.js r187's three.webgpu.js, three.tsl.js and three.core.js, as Lamp ships them in `Web/three/`, with
changes for drawing a city of ~1,200 objects a frame faster. The `./` scope in the import map in `index.html` points
`three`, `three/webgpu` and `three/tsl` here for the page and its addons. Lamp supplies `Web/three/addons/` and
rewrites `Web/three/` on update.

Lamp keeps the renderer when a game module changes. Its live loader reads the map's top-level `imports`, treats
`three/` as a library and rewrites those imports to absolute URLs. The two URL entries route those requests back to
this same fork. Keep both routes in sync. Loading a second copy of Three.js leaves new shaders and the kept renderer
using separate TSL stacks. After changing the import map or the fork itself, reopen the preview.

The first commit that adds this folder is the stock copy, byte for byte; every change after it is a diff against
stock. `three-fork.patch` beside this file is that whole diff (`diff -u` of `Web/three` against this folder).

The native hosts (`native/host`) still load `Web/three/`.
