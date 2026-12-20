// Slingline Fjord — world: the fjord terrain heightfield, glacier, shores,
// runway, bridge, lighthouse, village and every named landmark the sorties use.
// 14 sorties · 28 objectives · sling-load pendulum mechanic.
export const WORLD = { size: 4600, waterY: 2, runway: { x: -520, z: 900, heading: 0, length: 620, width: 46 } };

function hashNoise(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hashNoise(xi, zi), b = hashNoise(xi + 1, zi);
  const c = hashNoise(xi, zi + 1), d = hashNoise(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) {
  return smoothNoise(x, z) * 0.55 + smoothNoise(x * 2.3, z * 2.3) * 0.30
       + smoothNoise(x * 5.1, z * 5.1) * 0.15;
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// The fjord channel wanders gently; mountains rise on both sides, the glacier
// fills the north end, and the south opens to the sea.
export function channelCenterX(z) { return 190 * Math.sin(z * 0.00042) + 60 * Math.sin(z * 0.0011); }

const FLATTENS = [
  { x: -520, z: 900, r: 470, y: 22 },   // home strip shelf
  { x: 560, z: 640, r: 300, y: 38 },    // village green
  { x: 430, z: 1180, r: 190, y: 52 },   // lighthouse point
  { x: -640, z: -420, r: 210, y: 196 }, // mountain hut clearing
  { x: 660, z: -260, r: 230, y: 318 },  // ridge mast
  { x: -560, z: -980, r: 260, y: 292 }, // avalanche snowfield
  { x: 300, z: -760, r: 240, y: 88 },   // climber ice shelf
  { x: 380, z: -980, r: 220, y: 34 },   // frozen inlet flags
];

export function terrainHeight(x, z) {
  const d = Math.abs(x - channelCenterX(z));
  const wall = smoothstep(340, 1450, d);
  const ridge = 0.55 + fbm(x * 0.0011 + 7, z * 0.0011 - 3) * 0.9;
  let y = -16 + wall * wall * 640 * ridge + fbm(x * 0.004, z * 0.004) * 26 * wall;
  // Glacier tongue filling the north end of the channel.
  const glacier = smoothstep(-1050, -1750, z) * (1 - smoothstep(520, 900, d));
  y = y * (1 - glacier) + (86 + fbm(x * 0.006, z * 0.006) * 22) * glacier;
  // Frozen inlet on the east shore.
  const inlet = smoothstep(420, 200, Math.hypot(x - 380, z + 980));
  y = y * (1 - inlet * 0.8) + 30 * inlet * 0.8;
  for (const f of FLATTENS) {
    const t = smoothstep(f.r, f.r * 0.35, Math.hypot(x - f.x, z - f.z));
    y = y * (1 - t) + f.y * t;
  }
  return y;
}

export function surfaceKind(x, z) {
  const y = terrainHeight(x, z);
  if (y < WORLD.waterY + 0.5) return 'water';
  if (z < -1050 && Math.abs(x - channelCenterX(z)) < 620) return 'ice';
  if (y > 300) return 'snow';
  return 'land';
}

export const LANDMARKS = [
  { name: 'Home Strip', x: -520, z: 900, kind: 'runway' },
  { name: 'Base Pad', x: -430, z: 760, kind: 'pad' },
  { name: 'Lighthouse Point', x: 430, z: 1180, kind: 'lighthouse' },
  { name: 'Suspension Bridge', x: 0, z: -60, kind: 'bridge' },
  { name: 'Glacier Snout', x: 40, z: -1250, kind: 'glacier' },
  { name: 'Mountain Hut', x: -640, z: -420, kind: 'hut' },
  { name: 'Ridge Relay Mast', x: 660, z: -260, kind: 'mast' },
  { name: 'Village Green', x: 560, z: 640, kind: 'village' },
  { name: 'Frozen Inlet', x: 380, z: -980, kind: 'inlet' },
  { name: 'Ice Shelf', x: 300, z: -760, kind: 'shelf' },
];

function terrainColor(x, z, y, slope) {
  const n = fbm(x * 0.01 + 31, z * 0.01 - 17);
  if (y < 4) return [0.10, 0.30, 0.38];                                   // fjord seabed
  if (z < -1020 && Math.abs(x - channelCenterX(z)) < 640 && y < 150) {
    const crevasse = smoothstep(0.62, 0.78, fbm(x * 0.02, z * 0.008));
    return [0.78 - crevasse * 0.30, 0.88 - crevasse * 0.22, 0.96 - crevasse * 0.10]; // glacier ice
  }
  if (y > 390 - n * 80) return [0.93, 0.95, 0.98];                        // snowfields
  if (slope > 0.95) return [0.36 + n * 0.10, 0.38 + n * 0.08, 0.42];     // bare rock walls
  if (y < 90) return [0.15 + n * 0.08, 0.36 + n * 0.10, 0.21];            // pine shore
  if (y < 230) return [0.20 + n * 0.10, 0.42 + n * 0.10, 0.24];           // alpine meadow
  return [0.42 + n * 0.10, 0.46 + n * 0.08, 0.48];                        // high rock
}

// Builds the terrain mesh arrays (position, normal, colour, index) once.
export function buildTerrainMesh(cells = 110) {
  const size = WORLD.size, step = size / cells, half = size / 2;
  const pos = [], nor = [], col = [], idx = [];
  for (let j = 0; j <= cells; j++) {
    for (let i = 0; i <= cells; i++) {
      const x = -half + i * step, z = -half + j * step;
      const y = terrainHeight(x, z);
      const e = step * 0.6;
      const dx = terrainHeight(x + e, z) - terrainHeight(x - e, z);
      const dz = terrainHeight(x, z + e) - terrainHeight(x, z - e);
      const inv = 1 / Math.hypot(dx, 2 * e, dz);
      pos.push(x, y, z);
      nor.push(-dx * inv, 2 * e * inv, -dz * inv);
      const slope = Math.hypot(dx, dz) / (2 * e);
      col.push(...terrainColor(x, z, y, slope));
    }
  }
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const a = j * (cells + 1) + i, b = a + 1, c = a + cells + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor),
           col: new Float32Array(col), idx: new Uint32Array(idx) };
}

// Deterministic pine forest placement on the low shores.
export function pinePositions(count = 900) {
  const out = [];
  let seed = 1234567;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let guard = 0;
  while (out.length < count && guard++ < count * 30) {
    const x = (rand() - 0.5) * 4200, z = (rand() - 0.5) * 4200;
    const y = terrainHeight(x, z);
    if (y < 8 || y > 240) continue;
    if (Math.abs(x - channelCenterX(z)) < 360) continue;
    if (Math.hypot(x + 520, z - 900) < 380) continue;
    out.push({ x, y, z, s: 0.8 + rand() * 0.9, rot: rand() * Math.PI * 2 });
  }
  return out;
}
