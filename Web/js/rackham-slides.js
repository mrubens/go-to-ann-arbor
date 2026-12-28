// A Rackham lecture you can leave running. The audience sees the same
// screen as the speaker. All of the images are rendered on stage.
import * as THREE from 'three/webgpu';
import { CHAMPION_TREES } from './champion-trees.js';
import { MOBILE } from './device-tier.js';
import { CENTRE, FLOOR, LOBBY, ORIGIN, STAGE, lectern } from './rackham-site.js';

const program = [
  ['Chinkapin Oak', 'Wurster Park', '#a84424', '#dc7834', '#f0ab3e'],
  ['White Fir', 'Clinton Park', '#133638', '#245858', '#457676'],
  ['American Elm', 'Crest Avenue', '#173e3a', '#3d6b45', '#93a339'],
  ['Pignut Hickory', 'Mixtwood Pomona Park', '#783512', '#ca6322', '#edaa24'],
  ['Cottonwood', 'Washtenaw Avenue', '#1e3f36', '#51723b', '#b0ae45'],
  ['Northern Red Oak', 'West Park', '#632222', '#a32f1b', '#e15c2a']
];
const W = 1280,
  H = 720,
  WIDTH = 8.56,
  HEIGHT = (WIDTH * H) / W,
  TOP = 6.62,
  HOLD = 8;
const ink = '#132f32',
  paper = '#f4e7c3';
const smooth = (t) => t * t * (3 - 2 * t);
const ft = (n) => Math.round(n / 0.3048);

export function projectorAt(p, rooms) {
  const x = p.x - CENTRE;
  if (Math.abs(x) > 2.46 || Math.abs(p.y - FLOOR) > 1) return;
  const stage = Math.abs(p.y - FLOOR - STAGE) < 0.74 && Math.hypot(x - lectern.x, p.z - lectern.z) < 1.71;
  const booth = p.z < LOBBY && Math.hypot(x, p.z - LOBBY + 1.35) < 1.39;
  if (stage || booth) return rooms?.roomAt(p.x, p.y, p.z)?.shop.sp.projector;
}

// Move only as far around the same row as necessary to see past
// the proscenium. The steepest seats look directly into a column.
export function screenView(angle, r) {
  const a = Math.max(-0.76, Math.min(0.76, angle));
  return {
    x: CENTRE + (r + 1) * Math.sin(a),
    z: ORIGIN + (r + 1) * Math.cos(a),
    tx: CENTRE,
    ty: FLOOR + TOP - HEIGHT * 0.5,
    tz: ORIGIN + 0.68,
    fov: Math.min(55, 534 / r)
  };
}

// A small woodcut. Scale the crown and trunk independently from the
// city's measurements. Every slide has the same six-foot figure.
function silhouette(g, tree, colors, seed) {
  let state = seed + 19;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const w = tree.spread * 6.83,
    h = tree.height * 13.66,
    t = tree.trunk * 6.83;
  function oval(x, y, a, b, color, turn = 0) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, a, b, turn, 0, 2 * Math.PI);
    g.fill();
  }
  function limb(x, y, X, Y, r, s, color = ink) {
    const a = Math.atan2(Y - y, X - x),
      u = -Math.sin(a),
      v = Math.cos(a);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x + u * r, y + v * r);
    g.lineTo(X + u * s, Y + v * s);
    g.lineTo(X - u * s, Y - v * s);
    g.lineTo(x - u * r, y - v * r);
    g.fill();
  }
  oval(0, 1, w * 0.99, 5, '#a69969');
  if (tree.name === 'White Fir') {
    limb(0, 0, 0, -h, t, 0.2);
    for (let j = 0; j < 29; j++) {
      const f = j / 29,
        y = -h * (0.136 + 0.86 * f);
      for (const s of [-1, 1]) {
        const dx = s * w * (1 - 0.96 * f) * (0.71 + rand() * 0.39);
        const dy = h * (0.079 - 0.063 * f) * (0.5 + rand());
        const c = colors[(j + (s > 0 ? 1 : 0)) % 3];
        limb(0, y, dx, y + dy, 3, 0.35, c);
        for (let i = 0; i < 25; i++) {
          const k = i / 25;
          const p = y + dy * (2 - k) * k,
            d = 1 - k * 0.7;
          const col = colors[rand() < 0.34 ? (j + 1) % 3 : j % 3];
          limb(dx * k, p + 2, dx * k + s * (3 + rand() * 9), p - (6 + rand() * 24) * d, 1.6 + rand(), 0.27, col);
          limb(dx * k, p - 1, dx * k + s * (3 + rand() * 5), p + rand() * 11 * d, 1.6, 0.3, c);
        }
      }
    }
    limb(0, -h * 0.84, 0, -h, 3, 0.3, colors[1]);
  } else {
    const elm = tree.name === 'American Elm';
    const base = elm ? 0.53 : 0.61;
    for (let i = 0; i < 53; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 53);
      const x = 0.854 * r * Math.cos(a);
      const y = 0.83 * r * Math.sin(a) + (elm ? 0.58 : 0) * x * x;
      const u = x * w,
        v = -h * (base + (elm ? 0.12 : 0) - y * (1 - base));
      const c = colors[Math.min(2, Math.max(0, Math.floor(1.37 - 0.96 * y - 0.62 * x + rand() * 0.72)))];
      const rx = w * (0.1 + 0.108 * rand()),
        ry = h * (0.055 + 0.059 * rand());
      oval(u, v, rx, ry, c);
      for (let j = 0; j < 17; j++) {
        const theta = j * 0.37 + rand() * 0.24;
        oval(u + rx * Math.cos(theta), v + ry * Math.sin(theta), rx * (0.12 + rand() * 0.32), ry * (0.14 + rand() * 0.28), c, theta);
      }
    }
    const start = -h * (elm ? 0.38 : 0.23);
    limb(0, 0, 0, start, t, t * 0.87);
    for (const s of [-1, 1]) {
      limb(s * t * 2.1, 0, 0, -t * 2, 1, t * 0.68);
      for (let i = 0; i < 5; i++) {
        let x = 0,
          y = start,
          w0 = t * 0.61;
        const targetX = s * w * (0.12 + 0.14 * i);
        const targetY = -h * (0.848 - i * (elm ? 0.064 : 0.094));
        for (let j = 1; j < 6; j++) {
          const f = j / 5,
            dx = targetX * (f * f + 0.22 * f * (1 - f)) + w * 0.04 * (rand() - 0.5);
          const dy = start + (targetY - start) * f + rand() * 5;
          limb(x, y, dx, dy, w0, Math.max(0.5, w0 * 0.68));
          if (j > 2) limb(dx, dy, dx + (rand() - 0.45) * w * 0.32, dy - h * 0.1, Math.max(1, w0 * 0.62), 0.19);
          x = dx;
          y = dy;
          w0 *= 0.68;
        }
      }
    }
  }
  // Small figure for scale, with a clear gap from the roots.
  const x = Math.max(w * 0.48, 45);
  oval(x, -22, 2.6, 3, ink);
  limb(x, -19, x, -11, 3, 2.5);
  for (const s of [-1, 1]) {
    limb(x, -12, x + s * 3, 0, 1.5, 1);
    limb(x + s, -18, x + s * 4, -10, 1.8, 0.7);
  }
}

// One reusable canvas per projection, redrawn only with the shutter
// closed. No material, image or GPU upload until someone starts it.
function slide(map, index) {
  const [name, place, ...colors] = program[index];
  const tree = CHAMPION_TREES.find((t) => t.name === name);
  const canvas = map.image,
    g = canvas.getContext('2d');
  g.save();
  g.scale(canvas.width / W, canvas.height / H);
  g.fillStyle = ink;
  g.fillRect(0, 0, W, H);
  g.fillStyle = paper;
  g.fillRect(12, 12, W - 24, H - 24);
  g.fillStyle = ink;
  g.fillRect(32, 32, 1216, 90);
  g.fillStyle = paper;
  g.font = 'bold 46px Georgia, serif';
  g.fillText('Ann Arbor’s Champion Trees', 69, 94);
  g.textAlign = 'right';
  g.font = 'bold 34px Arial, sans-serif';
  g.fillText('0' + (index + 1) + '   /   0' + program.length, 1200, 91);
  g.textAlign = 'left';
  g.fillStyle = ink;
  g.font = 'bold 92px Georgia, serif';
  g.fillText(name, 65, 286, 574);
  g.font = 'italic 44px Georgia, serif';
  g.fillText(tree.latin, 68, 351, 551);
  g.fillStyle = colors[0];
  g.font = 'bold 61px Georgia, serif';
  g.fillText(ft(tree.height) + ' ft tall', 65, 478);
  g.font = '42px Georgia, serif';
  g.fillText(ft(tree.spread) + ' ft crown spread', 68, 544);
  g.fillStyle = ink;
  g.fillRect(65, 597, 535, 3);
  g.font = 'bold 42px Arial, sans-serif';
  g.fillText(place, 67, 662, 564);
  g.translate(940, 652);
  silhouette(g, tree, colors, index);
  g.restore();
  map.needsUpdate = true;
}

function makeScreen(group) {
  const canvas = document.createElement('canvas');
  const scale = MOBILE ? 0.5 : 1;
  canvas.width = W * scale;
  canvas.height = H * scale;
  const map = new THREE.CanvasTexture(canvas);
  map.name = 'Champion tree slides';
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, HEIGHT), mat);
  screen.name = 'Rackham projection';
  screen.userData.terrain = 'set';
  screen.position.set(CENTRE, FLOOR + TOP, ORIGIN + 0.68);
  group.add(screen);
  screen.geometry.addEventListener('dispose', () => {
    mat.dispose();
    map.dispose();
  });
  return screen;
}

// Two felt stops on either side of a short shuttle. Cross the gate
// when the shutter closes, on the same simulation clock as the image.
function makeAdvance(ctx) {
  const rate = 24000;
  const buffer = ctx.createBuffer(1, Math.round(rate * 0.48), rate);
  const samples = buffer.getChannelData(0);
  let low = 0,
    body = 0,
    phase = 0,
    seed = 439;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const r = (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
    low += 0.44 * (r - low);
    body += 0.13 * (low - body);
    const sweep = Math.sin(Math.PI * Math.min(1, t / 0.272));
    phase += ((167 + 89 * sweep) * Math.PI * 2) / rate;
    samples[i] = sweep * sweep * (0.23 * (low - body) + 0.041 * Math.sin(phase) + 0.019 * Math.sin(2.94 * phase));
  }
  for (const [time, gain, hz] of [
    [0.009, 0.78, 512],
    [0.059, 0.29, 746],
    [0.224, 1, 329],
    [0.259, 0.29, 583]
  ]) {
    const start = Math.round(time * rate);
    for (let i = start; i < samples.length; i++) {
      const t = (i - start) / rate;
      const a = t * hz * Math.PI * 2;
      const env = gain * (1 - Math.exp(-t * 1280)) * Math.exp(-56 * t);
      const r = (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
      low += 0.57 * (r - low);
      samples[i] += env * (0.19 * Math.sin(a) + 0.11 * Math.sin(2.83 * a) + 0.6 * low);
    }
  }
  return buffer;
}

export function createProjector(group, house) {
  let screen,
    playing = false,
    roll = 0,
    current = -1,
    time = 0;
  let audio, click;
  function advance(inHall) {
    if (
      !inHall ||
      !audio?.enabled ||
      !audio.ready ||
      !audio.haveListener ||
      audio.context?.state !== 'running' ||
      document.hidden ||
      audio.acoustics?.shop?.sp.key !== 'Rackham'
    )
      return;
    click ??= makeAdvance(audio.context);
    audio.emit(
      'local',
      { id: 'projector', roomMixed: true, x: CENTRE, y: FLOOR + 3.52, z: ORIGIN + 30.05 },
      { clip: click, intensity: 0.118, rate: 1 + current * 0.007, reach: [9, 42] }
    );
  }
  return {
    get playing() {
      return playing;
    },
    get label() {
      return playing ? 'Stop slides' : 'Start slides';
    },
    get index() {
      return current;
    },
    toggle(sound) {
      playing = !playing;
      audio = playing ? sound : null;
    },
    update(dt, inHall) {
      if (!playing && !roll) return;
      if (!screen) screen = makeScreen(group);
      const { material } = screen;
      const rolling = roll < 1;
      roll = Math.max(0, Math.min(1, roll + ((playing ? 1 : -1) * dt) / 1.8));
      const amount = smooth(roll);
      screen.visible = roll > 0;
      screen.scale.y = amount;
      screen.position.y = FLOOR + TOP - (HEIGHT * amount) / 2;
      // Walk-ins are static scene roots. Publish the moving quad now,
      // even while the camera is stationary at the back of the hall.
      screen.updateMatrixWorld(true);
      material.map.repeat.y = amount;
      material.map.offset.y = 1 - amount;
      house.color.setRGB(1 - 0.75 * amount, 1 - 0.73 * amount, 1 - 0.61 * amount);
      if (!roll) {
        time = 0;
        return;
      }
      if (roll === 1) time = (time + dt) % (program.length * HOLD);
      const next = Math.floor(time / HOLD);
      if (next !== current) {
        slide(material.map, next);
        current = next;
        if (!rolling) advance(inHall);
      }
      if (roll === 1 && rolling) advance(inHall);
      const shutter = smooth(Math.min(1, (time % HOLD) * 5, (HOLD - (time % HOLD)) * 5));
      material.color.setScalar(0.081 + shutter * 1.09);
    }
  };
}
