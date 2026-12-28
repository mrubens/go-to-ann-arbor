// On iOS linking the first view takes longer than building the streets.
// Ask WebGL to do it while the CPU has other work. These are guesses
// from a local first launch (Assets/Tools/pack-phone-programs.mjs). Only a
// match of BOTH sources can replace a link. Three still builds the nodes,
// assigns the uniforms and draws the real scene into the real targets.
const BATCH = 8;

// TSL numbers its private functions as modules run. A different import
// order can give identical code different function names. Compare their
// definitions and calls by order of appearance. Leave every variable,
// constant, binding and attribute (including ones like fn3) untouched.
export function sourceKey(source) {
  if (!source.includes('fn')) return source;
  const names = new Map();
  return source.replace(/\bfn\d+(?=\s*\()/g, name => {
    if (!names.has(name)) names.set(name, 'fn' + names.size);
    return names.get(name);
  });
}

// Sorting the shared lines of GLSL before gzip halves the download.
export function unpackPrograms({ version, lines, pairs }) {
  if (version !== 1 || !Array.isArray(lines) || !Array.isArray(pairs) || pairs.length > 256) throw Error('program list');
  const source = indices => {
    if (!Array.isArray(indices) || indices.length > 16384) throw Error('shader lines');
    let length = 0;
    const text = indices.map(i => {
      const line = lines[i];
      if (typeof line !== 'string' || (length += line.length) > 524288) throw Error('shader line');
      return line;
    }).join('\n');
    if (!text.startsWith('#version 300 es\n')) throw Error('shader version');
    return text;
  };
  return pairs.map(([f, v]) => [source(f), source(v)]);
}

export function preparePhonePrograms(backend, reading) {
  const { gl, parallel } = backend;
  const ready = new Map(), active = [];
  let queue, timer, closed = false;

  // Ownership passes to the renderer exactly once. If the link has not
  // finished or either source differs, Three compiles the pair as usual.
  function take(frag, vert) {
    const key = sourceKey(frag), row = ready.get(key);
    if (!row) return;
    const v = sourceKey(vert), program = row.get(v);
    row.delete(v);
    if (!row.size) ready.delete(key);
    return program;
  }

  function release(job) {
    for (const stage of job.stages) {
      gl.detachShader(job.program, stage);
      gl.deleteShader(stage);
    }
  }

  function dispose() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    if (backend.prelinked === handle) backend.prelinked = null;
    for (const job of active) {
      release(job);
      gl.deleteProgram(job.program);
    }
    for (const row of ready.values()) for (const program of row.values()) gl.deleteProgram(program);
    active.length = 0;
    ready.clear();
    queue = null;
  }

  function attach(job, kind, code) {
    const shader = gl.createShader(kind);
    if (!shader) throw Error('shader allocation');
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(job.program, shader);
    job.stages.push(shader);
  }

  function advance() {
    if (closed) return;
    if (gl.isContextLost()) return dispose();
    try {
      for (let i = active.length - 1; i >= 0; i--) {
        const job = active[i], { program, f, v } = job;
        if (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) continue;
        release(job);
        active.splice(i, 1);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          gl.deleteProgram(program);
          continue;
        }
        const key = sourceKey(f);
        if (!ready.has(key)) ready.set(key, new Map());
        const row = ready.get(key), vertex = sourceKey(v);
        if (row.has(vertex)) gl.deleteProgram(program);
        else row.set(vertex, program);
      }
      const before = active.length;
      while (queue.length && active.length < BATCH) {
        const [f, v] = queue.shift();
        const program = gl.createProgram();
        if (!program) throw Error('program allocation');
        const job = { program, f, v, stages: [] };
        active.push(job);
        attach(job, gl.FRAGMENT_SHADER, f);
        attach(job, gl.VERTEX_SHADER, v);
        gl.linkProgram(program);
      }
      if (active.length > before) gl.flush();
      // Leave the same quarter-second idle windows as the city builder.
      if (active.length) timer = setTimeout(advance, 260);
    } catch {
      dispose();
    }
  }

  const handle = { take, dispose };
  reading.then(data => {
    if (closed || !data) return;
    queue = unpackPrograms(data);
    backend.prelinked = handle;
    advance();
  }).catch(dispose);
  return handle;
}
