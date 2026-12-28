# The native host

Use this offline harness to compare how the game runs in Chrome, Node, QuickJS and Hermes.
The standalone host loads files from `Web/` and provides a minimal browser environment on a Mac.
The shipped game does not load this folder. The standalone host defaults to `light` and
the Chrome benchmark to `full`. Both accept `full`, `light`, `slow` and `phone`.

## What is here

| Path | What it is | State |
|---|---|---|
| `measure/` | The game in headless Chrome with and without V8's JIT (`measure.mjs`), its own static server, and the results | run on a Mac |
| `host/shim/dom.js` | A small DOM: nodes, events, classList, style, dataset, an HTML parser, selectors | runs the game's HUD code |
| `host/shim/env.js` | window, navigator, timers, frames, fetch of the game's files, storage, canvases, audio | runs the game |
| `host/shim/polyfills.js` | What a bare engine lacks: text coding, URL, AbortController, the game's Detroit clock | runs the game |
| `host/shim/webgl2-null.js` | A WebGL 2 context that draws nothing, to time the JavaScript alone | used for timings |
| `host/shim/webgl2-native.js` | WebGL 2 on the host's OpenGL | draws the game |
| `host/shim/canvas2d-null.js`, `audio-null.js` | Stand-ins: nothing is painted on 2D canvases, no sound is made | stand-ins |
| `host/core/host.c` | QuickJS, the module loader (the page's import map), files, clock, gzip, UTF-8 | built and run on a Mac |
| `host/core/webgl2_gl.c` | WebGL 2 bound to OpenGL (ES 3.0's functions) | built and run on a Mac |
| `host/core/platform_posix.c`, `platform_macgl.c`, `platform_headless.c` | The Mac's side, for development | built and run |
| `host/hermes/`, `run-hermes.js` | The same host on Hermes: the bundler, the JSI host, QuickJS's calls laid over JSI for the GL binding | runs on a Mac |
| `host/runner.js`, `run-node.mjs`, `run-qjs.js`, `run-gl.js` | Boot the game and time it (node, QuickJS), draw it | runs on a Mac |
| `measure/results/native-frame.jpg` | A frame of the game drawn by the native host on a Mac | proof |

## Running it on a Mac

QuickJS-ng (MIT) is not kept in this repository. Fetch it beside the build, then compile:

```bash
git clone --depth 1 --branch v0.18.0 https://github.com/quickjs-ng/quickjs.git /tmp/quickjs
```

```bash
cd native/host && cc -O2 -DNDEBUG -D_GNU_SOURCE -w -I/tmp/quickjs -o /tmp/aa-host-gl core/host.c core/platform_posix.c core/platform_macgl.c core/webgl2_gl.c /tmp/quickjs/quickjs.c /tmp/quickjs/libregexp.c /tmp/quickjs/libunicode.c /tmp/quickjs/dtoa.c -lm -lpthread -lz -framework OpenGL
```

Draw the game and write two frames as PNGs (loading takes about three minutes in an interpreter):

```bash
cd native/host && /tmp/aa-host-gl ../../Web run-gl.js --out /tmp/frame.png --frames 60
```

Time the game's JavaScript alone, under V8 with its JIT, V8 without, and QuickJS (swap `platform_macgl.c core/webgl2_gl.c`
for `platform_headless.c` and drop `-framework OpenGL` to build the headless host):

```bash
cd native/host && node run-node.mjs --frames 400
```

```bash
cd native/host && node --jitless run-node.mjs --frames 400
```

```bash
cd native/host && /tmp/aa-host ../../Web run-qjs.js --frames 400
```

The same on Hermes (MIT), as bytecode and as Static Hermes's native code. Hermes is not kept here either: build
`facebook/hermes` (Release) and put esbuild (MIT) where node finds it. `$H` is Hermes's source, `$B` its build folder.

```bash
cd native/host && node hermes/bundle.mjs ../../Web /tmp/game.js && $B/bin/hermesc -O -Xes6-block-scoping -emit-binary -out /tmp/game.hbc /tmp/game.js
```

```bash
cd native/host && cc -O2 -DHOST_NO_QUICKJS -c core/platform_posix.c -o /tmp/platform_posix.o && c++ -x c++ -std=c++17 -O2 -Ihermes/compat -I$H/API -I$H/API/jsi -I$H/public -I$H/include -I$B/lib/config hermes/host_hermes.cpp core/platform_macgl.c core/webgl2_gl.c -x none /tmp/platform_posix.o -L$B/lib -lhermesvm -Wl,-rpath,$B/lib -lz -framework OpenGL -o /tmp/aa-hermes-gl
```

```bash
cd native/host && /tmp/aa-hermes-gl ../../Web /tmp/game.hbc --frames 400
```

Add `--out /tmp/frame.png` to draw and keep two frames. For native code, compile the bundle to an object (about 13
minutes and 9 GB in one clang process) and build the host with `-DGAME_UNIT=game` and `/tmp/game.o` added, then give
`-` in place of the bundle:

```bash
$B/bin/shermes -O -Xes6-block-scoping -exported-unit=game -c -o /tmp/game.o /tmp/game.js
```

Chrome with and without its JIT (starts its own muted headless Chrome and its own server on ports 478xx):

```bash
node native/measure/measure.mjs jitless light 30
```

## How the layers sit

```
Web/js/*.js, three.js, lamp-game.js        the game, unchanged
        |
host/shim/*.js                              the page it expects (DOM, fetch, timers, WebGL 2's shape)
        |
globalThis.__native                         about 15 functions, plus the OpenGL calls
        |
host/core/host.c, webgl2_gl.c               portable C: the engine, modules, WebGL 2 on OpenGL
        |
core/platform.h, gl_api.h                   what a platform must give: clock, log, thread, gzip, an OpenGL context
        |
platform_posix.c + platform_macgl.c
```

## Licences of what this pulls in

| What | Licence | Kept here? |
|---|---|---|
| QuickJS-ng | MIT | no, fetched at build |
| zlib, OpenGL (Mac development only) | zlib licence; the system's | the system's |
