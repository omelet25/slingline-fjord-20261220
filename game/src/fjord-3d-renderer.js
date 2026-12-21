// Slingline Fjord — WebGL2 renderer: fjord terrain, glacier, water, bridge,
// lighthouse, village, the aircraft and its swinging sling load, objective
// rings and storm rain. One lambert + distance-fog shader, vertex colours,
// limited palette (deep blue, ice white, dusk orange) for a unified look.
import { buildTerrainMesh, channelCenterX, pinePositions, terrainHeight, WORLD } from './glacier-fjord-world.js';

const VERT = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec3 aCol;
uniform mat4 uMVP;
uniform mat4 uModel;
out vec3 vCol; out vec3 vNor; out vec3 vWorld;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  vWorld = w.xyz;
  vNor = mat3(uModel) * aNor;
  vCol = aCol;
  gl_Position = uMVP * vec4(aPos,1.0);
}`;
const FRAG = `#version 300 es
precision highp float;
in vec3 vCol; in vec3 vNor; in vec3 vWorld;
uniform vec3 uSun; uniform vec3 uCam; uniform vec3 uFog;
uniform float uFogNear; uniform float uFogFar; uniform float uAmbient;
uniform float uAlpha; uniform float uEmissive;
out vec4 outColor;
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), u.x),
             mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), u.x), u.y);
}
void main(){
  vec3 n = normalize(vNor);
  float diff = max(dot(n, normalize(uSun)), 0.0);
  vec3 lit = vCol * (uAmbient + (1.0-uAmbient) * diff) + vCol * uEmissive;
  // Ground grain: two noise octaves so meadow, rock and ice read as
  // textured surfaces instead of flat colour at flying distance.
  float grain = vnoise(vWorld.xz * 0.085) * 0.58 + vnoise(vWorld.xz * 0.34) * 0.42;
  lit *= 0.72 + 0.56 * grain;
  // Rock strata bands on steep faces, so the fjord walls read as
  // layered stone instead of smooth grey.
  if (n.y < 0.78) {
    float strata = sin(vWorld.y * 0.42 + grain * 5.0);
    lit *= 0.90 + 0.10 * strata;
  }
  // Wind lanes and wave sparkle on the fjord water.
  if (vWorld.y < 3.0 && vCol.b > vCol.r + 0.18) {
    float wave = sin(vWorld.x * 0.34 + vWorld.z * 0.15 + sin(vWorld.z * 0.09) * 3.2
                     + vnoise(vWorld.xz * 0.03) * 4.0);
    float lane = vnoise(vec2(vWorld.x * 0.012, vWorld.z * 0.05));
    lit += vec3(0.028, 0.045, 0.055) * smoothstep(0.35, 0.95, wave);
    lit *= 0.86 + 0.28 * lane;
  }
  float d = distance(uCam, vWorld);
  float f = smoothstep(uFogNear, uFogFar, d);
  outColor = vec4(mix(lit, uFog, f), uAlpha);
}`;
const SKY_VERT = `#version 300 es
layout(location=0) in vec2 aPos;
out vec2 vP;
void main(){ vP = aPos; gl_Position = vec4(aPos, 0.9999, 1.0); }`;
const SKY_FRAG = `#version 300 es
precision highp float;
in vec2 vP;
uniform vec3 uTop; uniform vec3 uLow; uniform vec3 uSunDir; uniform mat4 uInvVP;
out vec4 outColor;
void main(){
  vec4 farP = uInvVP * vec4(vP, 1.0, 1.0);
  vec4 nearP = uInvVP * vec4(vP, -1.0, 1.0);
  vec3 dir = normalize(farP.xyz / farP.w - nearP.xyz / nearP.w);
  float t = pow(clamp(dir.y * 1.6 + 0.18, 0.0, 1.0), 0.72);
  vec3 col = mix(uLow, uTop, t);
  float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
  col += uLow * pow(sunAmt, 90.0) * 0.9 + uLow * pow(sunAmt, 8.0) * 0.22;
  outColor = vec4(col, 1.0);
}`;

// --- small matrix helpers (column-major, like WebGL expects) ---
export function matIdentity() { return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; }
export function matMul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
export function matPerspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), o = new Array(16).fill(0);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far);
  o[11] = -1; o[14] = 2 * far * near / (near - far);
  return o;
}
export function matLookAt(eye, target, up) {
  const z = norm3(sub3(eye, target)), x = norm3(cross3(up, z)), y = cross3(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
          -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1];
}
export function matInvert(m) {
  // Gauss-Jordan on the 4x4, column-major in and out.
  const a = [];
  for (let r = 0; r < 4; r++) {
    a.push([m[r], m[4 + r], m[8 + r], m[12 + r],
            r === 0 ? 1 : 0, r === 1 ? 1 : 0, r === 2 ? 1 : 0, r === 3 ? 1 : 0]);
  }
  for (let col = 0; col < 4; col++) {
    let pivot = col;
    for (let r = col + 1; r < 4; r++)
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    if (Math.abs(a[pivot][col]) < 1e-12) return matIdentity();
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const div = a[col][col];
    for (let j = 0; j < 8; j++) a[col][j] /= div;
    for (let r = 0; r < 4; r++) {
      if (r === col) continue;
      const factor = a[r][col];
      for (let j = 0; j < 8; j++) a[r][j] -= factor * a[col][j];
    }
  }
  const o = new Array(16);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c];
  return o;
}
export const sub3 = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
export const dot3 = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
export const cross3 = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
export const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };

// --- geometry builder: coloured primitives merged into one buffer ---
export class GeoBuilder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }
  vertex(p, n, c) {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2]); return this.pos.length / 3 - 1;
  }
  tri(a, b, c, n, col) {
    const i0 = this.vertex(a, n, col), i1 = this.vertex(b, n, col), i2 = this.vertex(c, n, col);
    this.idx.push(i0, i1, i2);
  }
  quad(a, b, c, d, col) {
    const n = norm3(cross3(sub3(b, a), sub3(d, a)));
    this.tri(a, b, c, n, col); this.tri(a, c, d, n, col);
  }
  // Axis-aligned box centred at c with half-extents h, optionally rotated by
  // euler angles (rx, ry, rz) applied as Ry * Rx * Rz.
  box(c, h, col, rot = [0, 0, 0]) {
    const m = rotMatrix(rot);
    const corner = (sx, sy, sz) => {
      const v = applyRot(m, [sx * h[0], sy * h[1], sz * h[2]]);
      return [c[0] + v[0], c[1] + v[1], c[2] + v[2]];
    };
    const P = [];
    for (const sz of [-1, 1]) for (const sy of [-1, 1]) for (const sx of [-1, 1]) P.push(corner(sx, sy, sz));
    const faces = [[0,1,3,2],[5,4,6,7],[4,0,2,6],[1,5,7,3],[2,3,7,6],[4,5,1,0]];
    for (const f of faces) this.quad(P[f[0]], P[f[1]], P[f[2]], P[f[3]], col);
  }
  cylinder(c, r0, r1, len, col, rot = [0, 0, 0], seg = 10) {
    const m = rotMatrix(rot);
    const pt = (ang, r, y) => {
      const v = applyRot(m, [Math.cos(ang) * r, y, Math.sin(ang) * r]);
      return [c[0] + v[0], c[1] + v[1], c[2] + v[2]];
    };
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      this.quad(pt(a0, r0, -len/2), pt(a1, r0, -len/2), pt(a1, r1, len/2), pt(a0, r1, len/2), col);
    }
    const topC = (() => { const v = applyRot(m, [0, len/2, 0]); return [c[0]+v[0], c[1]+v[1], c[2]+v[2]]; })();
    const botC = (() => { const v = applyRot(m, [0, -len/2, 0]); return [c[0]+v[0], c[1]+v[1], c[2]+v[2]]; })();
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const nTop = applyRot(m, [0, 1, 0]), nBot = applyRot(m, [0, -1, 0]);
      this.tri(topC, pt(a1, r1, len/2), pt(a0, r1, len/2), nTop, col);
      this.tri(botC, pt(a0, r0, -len/2), pt(a1, r0, -len/2), nBot, col);
    }
  }
  cone(c, r, h, col, seg = 8) { this.cylinder([c[0], c[1] + h/2, c[2]], r, 0.01, h, col, [0,0,0], seg); }
  sphere(c, r, col, seg = 10, squash = 1) {
    for (let j = 0; j < seg / 2; j++) {
      const p0 = j / (seg/2) * Math.PI, p1 = (j + 1) / (seg/2) * Math.PI;
      for (let i = 0; i < seg; i++) {
        const t0 = i / seg * Math.PI * 2, t1 = (i + 1) / seg * Math.PI * 2;
        const pt = (p, t) => [c[0] + r * Math.sin(p) * Math.cos(t),
                              c[1] + r * Math.cos(p) * squash,
                              c[2] + r * Math.sin(p) * Math.sin(t)];
        this.quad(pt(p0, t0), pt(p0, t1), pt(p1, t1), pt(p1, t0), col);
      }
    }
  }
  torus(c, radius, tube, col, rot = [0, 0, 0], seg = 36) {
    const m = rotMatrix(rot);
    const pt = (a, b) => {
      const ring = [Math.cos(a) * (radius + tube * Math.cos(b)),
                    Math.sin(a) * (radius + tube * Math.cos(b)),
                    tube * Math.sin(b)];
      const v = applyRot(m, ring);
      return [c[0] + v[0], c[1] + v[1], c[2] + v[2]];
    };
    const tubeSeg = 8;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      for (let j = 0; j < tubeSeg; j++) {
        const b0 = j / tubeSeg * Math.PI * 2, b1 = (j + 1) / tubeSeg * Math.PI * 2;
        this.quad(pt(a0, b0), pt(a1, b0), pt(a1, b1), pt(a0, b1), col);
      }
    }
  }
  beam(a, b, thickness, col) {
    const mid = [(a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2];
    const d = sub3(b, a), len = Math.hypot(d[0], d[1], d[2]);
    const yaw = Math.atan2(d[0], d[2]);
    const pitch = Math.atan2(d[1], Math.hypot(d[0], d[2]));
    this.box(mid, [thickness, thickness, len/2], col, [-pitch, yaw, 0]);
  }
  arrays() {
    return { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor),
             col: new Float32Array(this.col), idx: new Uint32Array(this.idx) };
  }
}
export function rotMatrix([rx, ry, rz]) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  // Ry * Rx * Rz, returned as rows for applyRot
  return [
    [cy*cz + sy*sx*sz, -cy*sz + sy*sx*cz, sy*cx],
    [cx*sz, cx*cz, -sx],
    [-sy*cz + cy*sx*sz, sy*sz + cy*sx*cz, cy*cx],
  ];
}
export function applyRot(m, v) {
  return [m[0][0]*v[0] + m[0][1]*v[1] + m[0][2]*v[2],
          m[1][0]*v[0] + m[1][1]*v[1] + m[1][2]*v[2],
          m[2][0]*v[0] + m[2][1]*v[1] + m[2][2]*v[2]];
}

// --- static scenery: runway, bridge, lighthouse, village, hut, mast, pines ---
const ORANGE = [0.95, 0.42, 0.10], WHITE = [0.96, 0.96, 0.94], DARK = [0.13, 0.16, 0.20];
const WOOD = [0.45, 0.30, 0.18], ROOF = [0.55, 0.16, 0.12], PINE = [0.10, 0.30, 0.18];

export function buildStaticScene() {
  const g = new GeoBuilder();
  const R = WORLD.runway;
  // Runway strip with threshold bars, centreline dashes and edge lights.
  g.box([R.x, 22.4, R.z], [R.width/2, 0.4, R.length/2], [0.16, 0.17, 0.19]);
  for (let i = 0; i < 9; i++)
    g.box([R.x, 22.9, R.z - R.length/2 + 60 + i * 62], [1.6, 0.15, 14], WHITE);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++)
    g.box([R.x + s * 12, 22.9, R.z - R.length/2 + 26], [2.2, 0.15, 20], WHITE);
  for (let i = 0; i <= 12; i++) for (const s of [-1, 1])
    g.sphere([R.x + s * (R.width/2 + 3), 24.2, R.z - R.length/2 + i * (R.length/12)], 1.1, [1.0, 0.85, 0.45], 6);
  // Base pad where sling loads wait, with a painted hook circle.
  g.cylinder([-430, 23.2, 760], 34, 34, 1.2, [0.30, 0.32, 0.34], [0,0,0], 24);
  g.torus([-430, 24.2, 760], 24, 1.4, ORANGE, [Math.PI/2, 0, 0], 36);
  // Hangar and fuel shed by the strip.
  g.box([-620, 34, 1010], [46, 12, 30], [0.42, 0.48, 0.54]);
  g.box([-620, 48, 1010], [48, 3, 32], ROOF, [0, 0, 0.06]);
  g.box([-612, 30, 842], [20, 8, 14], WOOD);
  g.cylinder([-580, 30, 820], 7, 7, 16, [0.75, 0.76, 0.78], [0,0,0], 12);

  // Suspension bridge across the channel at z = -60, deck at y = 138.
  const deckY = 138;
  g.box([0, deckY, -60], [560, 3, 13], [0.55, 0.58, 0.62]);
  for (const tx of [-330, 330]) {
    for (const tz of [-72, -48]) g.box([tx, deckY + 46, tz], [5, 46, 5], [0.72, 0.30, 0.14]);
    g.box([tx, deckY + 88, -60], [6, 5, 17], [0.72, 0.30, 0.14]);
    g.box([tx, deckY + 34, -60], [6, 4, 17], [0.72, 0.30, 0.14]);
  }
  for (const tz of [-71, -49]) {
    let prev = [-560, deckY + 6, tz];
    for (let i = 1; i <= 28; i++) {
      const x = -560 + i * 40;
      const sag = Math.cos((x / 560) * Math.PI * 0.5);
      const y = deckY + 8 + (1 - sag * sag) * 0 + Math.pow(Math.abs(x) / 560, 2) * -0
        + (Math.abs(x) < 330 ? (1 - Math.pow(x / 330, 2)) * -62 + 70 : 8 + (Math.abs(x) - 330) * 0.28);
      const p = [x, deckY + y - 62 + 62, tz];
      p[1] = deckY + (Math.abs(x) < 330 ? 70 - (1 - Math.pow(x / 330, 2)) * 62 : 8 + (Math.abs(x) - 330) * 0.30);
      g.beam(prev, p, 0.62, DARK);
      g.beam([x, p[1], tz], [x, deckY + 3, tz], 0.42, DARK);
      prev = p;
    }
  }

  // Lighthouse on the east point: striped tower, lamp room, keeper cottage.
  const lx = 430, lz = 1180, ly = terrainHeight(lx, lz);
  for (let i = 0; i < 5; i++)
    g.cylinder([lx, ly + 9 + i * 17, lz], 10 - i * 0.9, 9.1 - i * 0.9, 17,
               i % 2 ? WHITE : [0.80, 0.16, 0.12], [0,0,0], 14);
  g.cylinder([lx, ly + 96, lz], 7.5, 7.5, 11, [1.0, 0.82, 0.40], [0,0,0], 12);
  g.cone([lx, ly + 101, lz], 9.5, 10, DARK, 12);
  g.box([lx + 34, ly + 8, lz + 16], [17, 8, 12], WHITE);
  g.box([lx + 34, ly + 18, lz + 16], [19, 3, 14], ROOF, [0, 0, 0.10]);

  // Village: a dozen houses with lit windows around the green.
  const houseAt = (x, z, rot, wall) => {
    const y = terrainHeight(x, z);
    g.box([x, y + 7, z], [11, 7, 9], wall, [0, rot, 0]);
    g.box([x, y + 16, z], [12.5, 3.4, 10.5], ROOF, [0.0, rot, 0.0]);
    g.box([x, y + 20, z], [7, 2.6, 10.5], ROOF, [0, rot, 0]);
    for (const s of [-1, 1]) {
      const wx = x + Math.sin(rot) * 9.2 * s, wz = z + Math.cos(rot) * 9.2 * s;
      g.box([wx, y + 8, wz], [2.4, 2.6, 0.4], [1.0, 0.78, 0.38], [0, rot, 0]);
    }
  };
  const walls = [WHITE, [0.85, 0.62, 0.30], [0.62, 0.72, 0.80], [0.78, 0.40, 0.30]];
  let hi = 0;
  for (let ring = 0; ring < 2; ring++) {
    const n = ring === 0 ? 7 : 6;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + ring * 0.4;
      const r = ring === 0 ? 105 : 185;
      houseAt(560 + Math.cos(a) * r, 640 + Math.sin(a) * r * 0.8, -a, walls[hi++ % 4]);
    }
  }
  g.cylinder([560, 40, 640], 46, 46, 1.0, [0.30, 0.48, 0.28], [0,0,0], 24);

  // Mountain hut, ridge relay mast, inlet flags, ice-shelf flare crates.
  const hutY = terrainHeight(-640, -420);
  g.box([-640, hutY + 8, -420], [16, 8, 12], WOOD);
  g.box([-640, hutY + 19, -420], [18, 4, 14], [0.92, 0.94, 0.97], [0, 0, 0.08]);
  g.box([-624, hutY + 9, -420], [0.5, 3, 3.4], [1.0, 0.78, 0.38]);
  const mastY = terrainHeight(660, -260);
  g.cylinder([660, mastY + 42, -260], 1.6, 0.7, 84, DARK, [0,0,0], 8);
  for (let i = 0; i < 4; i++)
    g.box([660, mastY + 18 + i * 18, -260], [12 - i * 2.4, 0.8, 0.8], DARK);
  g.sphere([660, mastY + 86, -260], 2.6, [1.0, 0.25, 0.15], 8);
  for (let i = 0; i < 8; i++) {
    const x = 320 + i * 18, z = -1010 + (i % 2) * 55;
    g.cylinder([x, terrainHeight(x, z) + 7, z], 0.5, 0.5, 14, DARK, [0,0,0], 6);
    g.box([x + 4, terrainHeight(x, z) + 12.5, z], [4.4, 2.2, 0.3], ORANGE);
  }
  // Glacier seracs: tilted ice blocks along the snout.
  let seed = 987654;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 44; i++) {
    const x = (rand() - 0.5) * 700, z = -1340 - rand() * 560;
    const y = terrainHeight(x, z);
    const s = 7 + rand() * 15;
    g.box([x, y + s * 0.3, z], [s, s * (0.5 + rand() * 0.8), s * 0.8],
          [0.86, 0.93, 0.99], [rand() * 0.5 - 0.25, rand() * 3, rand() * 0.5 - 0.25]);
  }
  // Bridge deck edge lights and centreline dashes, so the span reads
  // as a built road from the air.
  for (let x = -532; x <= 532; x += 56) {
    g.sphere([x, deckY + 5.5, -73], 1.5, [1.0, 0.72, 0.30], 6);
    g.sphere([x, deckY + 5.5, -47], 1.5, [1.0, 0.72, 0.30], 6);
    g.box([x + 14, deckY + 3.4, -60], [9, 0.3, 1.1], WHITE);
  }
  // Two work trucks crossing the bridge deck.
  for (const [tx, dir, col] of [[190, 1, ORANGE], [-215, -1, WHITE]]) {
    g.box([tx, deckY + 7.5, -60 + dir * 6], [13, 4.2, 4.6], col);
    g.box([tx + dir * 16, deckY + 6.4, -60 + dir * 6], [5.5, 3.4, 4.4], DARK);
    g.box([tx + dir * 16.5, deckY + 8.6, -60 + dir * 6], [4.6, 1.6, 4.0], [0.55, 0.75, 0.88]);
    for (const wx of [-9, 9, 19]) for (const wz of [-4.4, 4.4])
      g.cylinder([tx + dir * wx, deckY + 3.6, -60 + dir * 6 + wz], 1.9, 1.9, 1.1,
                 DARK, [Math.PI / 2, 0, 0], 10);
  }
  // Navigation buoys marking the channel, lit orange.
  for (let i = 0; i < 11; i++) {
    const bz = -1050 + i * 285, bx = channelCenterX(bz) + (i % 2 ? 150 : -150);
    if (terrainHeight(bx, bz) > 5) continue;
    g.cone([bx, WORLD.waterY, bz], 4.6, 9, ORANGE, 8);
    g.cylinder([bx, WORLD.waterY + 11, bz], 0.5, 0.5, 6, DARK, [0, 0, 0], 6);
    g.sphere([bx, WORLD.waterY + 15, bz], 1.7, [1.0, 0.80, 0.35], 8);
  }
  // Ice floes drifting down the channel from the glacier snout.
  let floeSeed = 24681357;
  const floeRand = () => { floeSeed = (floeSeed * 16807) % 2147483647; return floeSeed / 2147483647; };
  for (let i = 0; i < 320; i++) {
    const z = -1280 + floeRand() * 3300;
    const x = channelCenterX(z) + (floeRand() - 0.5) * 560;
    if (terrainHeight(x, z) > 5) continue;
    const s = 3 + floeRand() * 9;
    g.box([x, WORLD.waterY + 0.7, z], [s, 0.9, s * (0.5 + floeRand() * 0.6)],
          floeRand() < 0.3 ? [0.68, 0.82, 0.94] : [0.86, 0.92, 0.97],
          [0, floeRand() * Math.PI, 0]);
  }
  // Pine forest.
  for (const p of pinePositions(720)) {
    g.cone([p.x, p.y + 2 * p.s, p.z], 6.6 * p.s, 20 * p.s, PINE, 6);
    g.cone([p.x, p.y + 12 * p.s, p.z], 4.5 * p.s, 14 * p.s, [0.13, 0.36, 0.21], 6);
    g.cylinder([p.x, p.y + 1.5 * p.s, p.z], 0.7 * p.s, 0.9 * p.s, 4 * p.s, WOOD, [0, 0, 0], 5);
  }
  // Shore boulders and scree scattered over the low ground.
  for (let i = 0; i < 300; i++) {
    const x = (floeRand() - 0.5) * 4000, z = (floeRand() - 0.5) * 4000;
    const y = terrainHeight(x, z);
    if (y < 6 || y > 300) continue;
    const s = 2.5 + floeRand() * 6;
    g.box([x, y + s * 0.35, z], [s, s * 0.62, s * 0.8],
          floeRand() < 0.5 ? [0.42, 0.45, 0.49] : [0.55, 0.56, 0.58],
          [floeRand() * 0.6 - 0.3, floeRand() * 3, floeRand() * 0.6 - 0.3]);
  }
  // Clouds: flattened white clusters drifting over the fjord, low
  // enough to give the sky structure from the cockpit.
  for (let i = 0; i < 30; i++) {
    const x = (rand() - 0.5) * 3800, z = (rand() - 0.5) * 3800, y = 520 + rand() * 280;
    const n = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++)
      g.sphere([x + (rand() - 0.5) * 190, y + (rand() - 0.5) * 26, z + (rand() - 0.5) * 90],
               30 + rand() * 42, [1.0, 0.99, 0.98], 12, 0.56);
  }
  // Cloud banks hugging the east ridge and the glacier snout.
  for (const [cx, cy, cz] of [[760, 540, -520], [980, 610, -120], [-820, 580, -700],
                              [240, 640, -1560], [-420, 520, 420], [860, 500, 760]]) {
    for (let k = 0; k < 5; k++)
      g.sphere([cx + (rand() - 0.5) * 260, cy + 70 + (rand() - 0.5) * 34, cz + (rand() - 0.5) * 110],
               34 + rand() * 40, [1.0, 0.99, 0.98], 12, 0.56);
  }
  return g.arrays();
}

// The aircraft, built from primitives each frame at its flight pose.
// Local frame: nose toward -z, wings along x, up is +y.
export function buildAircraft(g, plane, spec, time) {
  const m = rotMatrix([plane.pitch, -plane.heading, plane.roll]);
  const P = (x, y, z) => {
    const v = applyRot(m, [x, y, z]);
    return [plane.x + v[0], plane.y + v[1], plane.z + v[2]];
  };
  const rot = [plane.pitch, -plane.heading, plane.roll];
  const paint = spec.paint, trim = spec.trim;
  const part = (c, h, col, extra = [0, 0, 0]) =>
    g.box(P(c[0], c[1], c[2]), h, col,
          [rot[0] + extra[0], rot[1] + extra[1], rot[2] + extra[2]]);
  // Fuselage: tapered body, nose, cabin glass, tail cone.
  g.cylinder(P(0, 0, 0.6), 1.05, 0.62, 7.6, paint, [Math.PI/2 + rot[0], rot[1], rot[2]], 12);
  g.cylinder(P(0, 0.05, -3.6), 0.62, 1.02, 1.8, trim, [Math.PI/2 + rot[0], rot[1], rot[2]], 12);
  part([0, 0.78, -1.5], [0.82, 0.55, 1.35], [0.10, 0.20, 0.32]);
  part([0, 0.30, -0.2], [1.08, 0.30, 2.6], trim);
  // High wing with orange tips, trim bands and struts.
  const halfWing = spec.wing / 2;
  part([0, 1.12, -0.9], [halfWing, 0.14, 1.05], paint);
  part([-halfWing + 0.7, 1.12, -0.9], [0.75, 0.16, 1.08], trim);
  part([halfWing - 0.7, 1.12, -0.9], [0.75, 0.16, 1.08], trim);
  part([-halfWing * 0.52, 1.13, -0.9], [0.42, 0.17, 1.08], trim);
  part([halfWing * 0.52, 1.13, -0.9], [0.42, 0.17, 1.08], trim);
  part([0, 1.14, -0.9], [1.05, 0.17, 1.08], DARK);
  g.beam(P(-0.9, -0.5, -0.9), P(-2.9, 1.05, -0.9), 0.09, DARK);
  g.beam(P(0.9, -0.5, -0.9), P(2.9, 1.05, -0.9), 0.09, DARK);
  // Tail: fin, rudder stripe, stabiliser.
  part([0, 0.95, 4.1], [0.14, 1.05, 0.95], trim);
  part([0, 0.35, 4.25], [2.05, 0.12, 0.8], paint);
  // Propeller: spinner plus a translucent disc and two blades.
  const propAngle = time * (6 + plane.throttle * 46);
  part([0, 0.05, -4.65], [0.34, 0.34, 0.5], DARK);
  part([0, 0.05, -4.8], [0.16, 1.75, 0.06], [0.16, 0.16, 0.18], [0, 0, propAngle]);
  part([0, 0.05, -4.8], [1.75, 0.16, 0.06], [0.16, 0.16, 0.18], [0, 0, propAngle]);
  // Gear by type: floats, skis or wheels, on struts.
  if (spec.gear === 'floats') {
    for (const s of [-1, 1]) {
      g.cylinder(P(s * 1.35, -1.85, -0.4), 0.42, 0.30, 6.4, trim,
                 [Math.PI/2 + rot[0], rot[1], rot[2]], 10);
      g.beam(P(s * 0.7, -0.7, -1.8), P(s * 1.35, -1.6, -1.8), 0.09, DARK);
      g.beam(P(s * 0.7, -0.7, 1.4), P(s * 1.35, -1.6, 1.4), 0.09, DARK);
    }
  } else if (spec.gear === 'skis') {
    for (const s of [-1, 1]) {
      part([s * 1.25, -1.95, -0.3], [0.34, 0.10, 3.1], [0.75, 0.20, 0.12]);
      part([s * 1.25, -1.78, -3.3], [0.34, 0.10, 0.7], [0.75, 0.20, 0.12], [-0.5, 0, 0]);
      g.beam(P(s * 0.7, -0.7, -1.2), P(s * 1.25, -1.85, -1.2), 0.09, DARK);
      g.beam(P(s * 0.7, -0.7, 1.2), P(s * 1.25, -1.85, 1.2), 0.09, DARK);
    }
  } else {
    for (const s of [-1, 1]) {
      g.cylinder(P(s * 1.3, -1.8, -0.9), 0.55, 0.55, 0.4, DARK,
                 [rot[0], rot[1], rot[2] + Math.PI/2], 12);
      g.beam(P(s * 0.7, -0.7, -0.9), P(s * 1.3, -1.7, -0.9), 0.11, DARK);
    }
    g.cylinder(P(0, -1.55, 3.9), 0.34, 0.34, 0.3, DARK, [rot[0], rot[1], rot[2] + Math.PI/2], 10);
  }
  // Navigation lights: red left, green right, white tail.
  g.sphere(P(-halfWing, 1.12, -0.9), 0.30, [1.0, 0.15, 0.10], 6);
  g.sphere(P(halfWing, 1.12, -0.9), 0.30, [0.15, 1.0, 0.35], 6);
  g.sphere(P(0, 0.4, 4.8), 0.26, [1.0, 0.98, 0.9], 6);
  return P;
}

function compileProgram(gl, vertSrc, fragSrc) {
  const make = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, vertSrc));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, fragSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(prog));
  return prog;
}

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl; this.canvas = canvas;
    this.prog = compileProgram(gl, VERT, FRAG);
    this.skyProg = compileProgram(gl, SKY_VERT, SKY_FRAG);
    this.u = {};
    for (const name of ['uMVP','uModel','uSun','uCam','uFog','uFogNear','uFogFar','uAmbient','uAlpha','uEmissive'])
      this.u[name] = gl.getUniformLocation(this.prog, name);
    this.skyU = {};
    for (const name of ['uTop','uLow','uSunDir','uInvVP'])
      this.skyU[name] = gl.getUniformLocation(this.skyProg, name);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    this.skyQuad = quad;
    this.terrain = this.upload(buildTerrainMesh(124));
    this.staticScene = this.upload(buildStaticScene());
    const water = new GeoBuilder();
    water.quad([-2300, WORLD.waterY, 2300], [2300, WORLD.waterY, 2300],
               [2300, WORLD.waterY, -2300], [-2300, WORLD.waterY, -2300], [0.07, 0.40, 0.62]);
    this.water = this.upload(water.arrays());
    this.dynamic = { vao: gl.createVertexArray(), count: 0 };
    this.dynBuffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
    gl.enable(gl.DEPTH_TEST);
  }
  upload(mesh) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const bind = (loc, data) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    };
    bind(0, mesh.pos); bind(1, mesh.nor); bind(2, mesh.col);
    const ibuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    return { vao, count: mesh.idx.length };
  }
  uploadDynamic(mesh) {
    const gl = this.gl;
    gl.bindVertexArray(this.dynamic.vao);
    const bind = (loc, buf, data) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    };
    bind(0, this.dynBuffers[0], mesh.pos);
    bind(1, this.dynBuffers[1], mesh.nor);
    bind(2, this.dynBuffers[2], mesh.col);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.dynBuffers[3]);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.DYNAMIC_DRAW);
    this.dynamic.count = mesh.idx.length;
    return this.dynamic;
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(this.canvas.clientWidth * dpr);
    const h = Math.floor(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w; this.canvas.height = h;
    }
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    return this.canvas.width / Math.max(1, this.canvas.height);
  }
  // scene: { weather, camera:{eye,target,fov}, dynamic: GeoBuilder arrays,
  //          emissiveDynamic: bool }
  draw(scene) {
    const gl = this.gl, w = scene.weather;
    const aspect = this.resize();
    const proj = matPerspective(scene.camera.fov, aspect, 0.5, 9000);
    const view = matLookAt(scene.camera.eye, scene.camera.target, [0, 1, 0]);
    const vp = matMul(proj, view);
    gl.clearColor(w.fog[0], w.fog[1], w.fog[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // Sky gradient with sun glow, drawn behind everything.
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.useProgram(this.skyProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(this.skyU.uTop, w.skyTop);
    gl.uniform3fv(this.skyU.uLow, w.skyLow);
    gl.uniform3fv(this.skyU.uSunDir, w.sun);
    gl.uniformMatrix4fv(this.skyU.uInvVP, false, matInvert(vp));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    // World geometry.
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.u.uMVP, false, vp);
    gl.uniformMatrix4fv(this.u.uModel, false, matIdentity());
    gl.uniform3fv(this.u.uSun, w.sun);
    gl.uniform3fv(this.u.uCam, scene.camera.eye);
    gl.uniform3fv(this.u.uFog, w.fog);
    gl.uniform1f(this.u.uFogNear, w.fogNear);
    gl.uniform1f(this.u.uFogFar, w.fogFar);
    gl.uniform1f(this.u.uAmbient, w.ambient);
    gl.uniform1f(this.u.uAlpha, 1);
    gl.uniform1f(this.u.uEmissive, 0);
    gl.disable(gl.BLEND);
    for (const mesh of [this.terrain, this.staticScene]) {
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    }
    if (scene.dynamic) {
      const dyn = this.uploadDynamic(scene.dynamic);
      gl.uniform1f(this.u.uEmissive, scene.emissiveDynamic ? 0.35 : 0.08);
      gl.bindVertexArray(dyn.vao);
      gl.drawElements(gl.TRIANGLES, dyn.count, gl.UNSIGNED_INT, 0);
      gl.uniform1f(this.u.uEmissive, 0);
    }
    // Translucent fjord water last.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(this.u.uAlpha, 0.94);
    gl.bindVertexArray(this.water.vao);
    gl.drawElements(gl.TRIANGLES, this.water.count, gl.UNSIGNED_INT, 0);
    gl.uniform1f(this.u.uAlpha, 1);
    gl.disable(gl.BLEND);
  }
}
