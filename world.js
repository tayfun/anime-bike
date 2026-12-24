// World layout: the looping road, terrain height function and zone ranges.
import * as THREE from 'three';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function rng(seed) {
  let a = seed | 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function hash(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}
export function fbm(x, z, oct = 4) {
  let a = 0.5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(x, z); n += a; x = x * 2.03 + 11.7; z = z * 2.03 + 5.3; a *= 0.5; }
  return s / n;
}

// Sun sits low in the south-west, over the sea.
export const SUN = new THREE.Vector3(-0.55, 0.6, 0.72).normalize();
export const WATER_Y = 1.25;          // paddy water level
export const PADDY = { x0: 72, x1: 268, z0: -92, z1: 86 };

// ---- the road: a closed loop, sea to the south (+z), Fuji to the north (-z)
const PTS = [[135, 95], [150, 60], [160, 0], [150, -60], [110, -110], [50, -125], [-10, -120], [-70, -130],
  [-125, -110], [-160, -60], [-165, 0], [-150, 50], [-110, 95], [-50, 112], [20, 108], [90, 112]];
const YS = [2, 2, 2, 2, 2.6, 3.2, 3.6, 4.5, 5.5, 6.5, 7, 6.5, 4.5, 2.6, 2.3, 2.2];
export const curve = new THREE.CatmullRomCurve3(PTS.map((p, i) => new THREE.Vector3(p[0], YS[i], p[1])), true, 'centripetal');
curve.arcLengthDivisions = 3000;
export const LEN = curve.getLength();

export const N = 2400;
const SX = new Float32Array(N), SY = new Float32Array(N), SZ = new Float32Array(N), TX = new Float32Array(N), TZ = new Float32Array(N);
{
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    curve.getPointAt(i / N, p); curve.getTangentAt(i / N, t);
    SX[i] = p.x; SY[i] = p.y; SZ[i] = p.z;
    const l = Math.hypot(t.x, t.z); TX[i] = t.x / l; TZ[i] = t.z / l;
  }
}
export const wrap = u => ((u % 1) + 1) % 1;

/** Point on the road at u, shifted `side` metres to the rider's right. */
export function roadPoint(u, side = 0, out = new THREE.Vector3()) {
  u = wrap(u);
  curve.getPointAt(u, out);
  if (side) { const i = Math.min(N - 1, Math.floor(u * N)); out.x += -TZ[i] * side; out.z += TX[i] * side; }
  return out;
}
export function roadDir(u) { const i = Math.min(N - 1, Math.floor(wrap(u) * N)); return [TX[i], TZ[i]]; }

export function uNear(x, z) {
  let best = 0, bd = 1e9;
  for (let i = 0; i < N; i++) { const d = (SX[i] - x) ** 2 + (SZ[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
  return best / N;
}

// ---- grid of "distance to road" so height lookups are cheap
const GX0 = -225, GZ0 = -185, GW = 450, GH = 350, RAD = 42;
const gD = new Float32Array(GW * GH).fill(999), gY = new Float32Array(GW * GH), gU = new Float32Array(GW * GH), gS = new Int8Array(GW * GH);
for (let i = 0; i < N; i++) {
  const cx = Math.round(SX[i] - GX0), cz = Math.round(SZ[i] - GZ0);
  for (let dz = -RAD; dz <= RAD; dz++) {
    const z = cz + dz; if (z < 0 || z >= GH) continue;
    for (let dx = -RAD; dx <= RAD; dx++) {
      const x = cx + dx; if (x < 0 || x >= GW) continue;
      const ox = x + GX0 - SX[i], oz = z + GZ0 - SZ[i];
      const d = Math.hypot(ox, oz), k = z * GW + x;
      if (d < gD[k]) { gD[k] = d; gY[k] = SY[i]; gU[k] = i / N; gS[k] = (ox * -TZ[i] + oz * TX[i]) >= 0 ? 1 : -1; }
    }
  }
}
const _info = { d: 999, y: 0, u: 0, side: 1 };
/** Nearest-road info for a point: distance d, road height y, road position u, side (+1 = rider's right). */
export function info(x, z) {
  const fx = x - GX0, fz = z - GZ0;
  const ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix < 0 || iz < 0 || ix >= GW - 1 || iz >= GH - 1) { _info.d = 999; return _info; }
  const k = iz * GW + ix, tx = fx - ix, tz = fz - iz;
  _info.d = lerp(lerp(gD[k], gD[k + 1], tx), lerp(gD[k + GW], gD[k + GW + 1], tx), tz);
  _info.y = lerp(lerp(gY[k], gY[k + 1], tx), lerp(gY[k + GW], gY[k + GW + 1], tx), tz);
  const kn = Math.round(fz) * GW + Math.round(fx);
  _info.u = gU[kn]; _info.side = gS[kn];
  return _info;
}

// ---- zones along the road
export const ZONES = {
  paddy: [0, uNear(138, -82)],
  sakura: [uNear(120, -102), uNear(-80, -131)],
  bamboo: [uNear(-90, -127), uNear(-166, -24)],
  temple: [uNear(-166, -20), uNear(-122, 85)],
  coast: [uNear(-112, 93), 1],
};
export const inZone = (u, z, pad = 0) => u >= z[0] - pad && u <= z[1] + pad;

// flat building plots
export const PADS = [
  { x: -181, z: 44, r: 21, h: 7.0 },   // temple hall
  { x: -125, z: 42, r: 9, h: 7.8 },    // pagoda
  { x: 104, z: -22, r: 7, h: 1.75 }, { x: 214, z: 30, r: 7, h: 1.75 }, { x: 203, z: -58, r: 7, h: 1.75 },
  { x: 96, z: 42, r: 7, h: 1.75 }, { x: 232, z: -14, r: 6, h: 1.75 },   // farmhouses
  { x: 62, z: 131, r: 6, h: 3.0 },     // seaside shrine
];

export function paddyMask(x, z) {
  return sm(PADDY.x0, PADDY.x0 + 12, x) * (1 - sm(PADDY.x1 - 12, PADDY.x1, x)) * sm(PADDY.z0, PADDY.z0 + 12, z) * (1 - sm(PADDY.z1 - 12, PADDY.z1, z));
}
export const shoreParam = (x, z) => z + 4 * Math.sin(x * 0.021) + 2.5 * Math.sin(x * 0.05 + 1) + 20 * sm(-95, -65, x) * (1 - sm(55, 85, x));

export function landRaw(x, z) {
  const sp = shoreParam(x, z);
  let h = 2.6 + (fbm(x * 0.008 + 3.1, z * 0.008 + 7.7, 4) - 0.45) * 26 * lerp(0.12, 1, sm(128, 55, sp));
  const dx = x + 15, dz = z + 5; h += 11 * Math.exp(-(dx * dx + dz * dz) / 4900);
  const ex = x + 150, ez = z + 10; h += 4 * Math.exp(-(ex * ex + ez * ez) / 8100);
  h += sm(-170, -600, z) * (55 + 70 * fbm(x * 0.004, z * 0.004 + 9, 3));
  h += sm(-215, -600, x) * (45 + 60 * fbm(x * 0.004 + 4, z * 0.004, 3));
  h += sm(290, 650, x) * 34;
  if (h < 1.9) h = 1.9 - (1.9 - h) * 0.1;
  h = lerp(h, -12, sm(120, 160, sp));
  h = lerp(h, 1.0, paddyMask(x, z));
  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 10) h = lerp(h, p.h, 1 - sm(p.r, p.r + 10, d));
  }
  return h;
}

export function height(x, z) {
  const hr = landRaw(x, z), i = info(x, z);
  if (i.d >= 40) return hr;
  const w = lerp(sm(4.5, 17, i.d), sm(3, 8.5, i.d), Math.max(paddyMask(x, z), sm(0.5, -1.5, hr)));
  return lerp(i.y - 0.12, hr, w);
}

// moss-phlox carpets in the meadow below Fuji: 0 = grass, 1..4 = a colour band
export const PHLOX = [0xe2549a, 0xf6a9cb, 0xf7f1f6, 0xa78be0];
export function phlox(x, z, u, d) {
  if (u < 0.834 || u > 0.896 || d < 7.5 || d > 33) return 0;
  const w = d * 0.26 + 2.2 * Math.sin(x * 0.07 + z * 0.045) + 1.4 * Math.sin(z * 0.11 - x * 0.03);
  const band = ((Math.floor(w) % 5) + 5) % 5, f = w - Math.floor(w);
  if (band === 4 || f < 0.1 || f > 0.9) return 0;          // grass paths between the bands
  return band + 1;
}
