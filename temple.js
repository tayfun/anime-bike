// Torii gates, the temple hall, pagoda, stone lanterns, farmhouses and the seaside shrine.
import * as THREE from 'three';
import * as W from './world.js';
import { mat, part, merged, box, cyl, roofGeo, roofRibs, instanced } from './kit.js';

const TILE = 0x46506a, RIB = 0x6a7590, TIP = 0xefe6d2;
// a roof with raised tile ribs and pale rafter tips under the eave
const tiledRoof = (p, geo, lift, ridge, x, y, z, sx, sy, sz) => {
  const m = mat(x, y, z, 0, sx, sy, sz);
  p.push(part(geo, TILE, m), part(roofRibs(lift, ridge, sx, sy, sz), RIB, m));
};

// roof with alternating light and dark strips running down the slope, like rows of tiles
const tiled = (geo, color, m) => {
  const g = part(geo, color, m), c = g.attributes.color.array, n = geo.userData.segA;
  for (let v = 0; v < c.length / 3; v++) if (Math.floor(v / 6) % n % 2) { c[v * 3] *= 0.7; c[v * 3 + 1] *= 0.7; c[v * 3 + 2] *= 0.72; }
  return g;
};

const RED = 0xc8331c, DARK = 0x2a2523, CREAM = 0xf1e6cf, ROOF = 0x3b4a50, STONE = 0xa7a299, GOLD = 0xe2b33c, WOOD = 0x6a4a30;

function toriiGeo() {
  return merged([
    part(cyl(0.2, 0.25, 5.0, 12), RED, mat(-2.55, 2.5, 0, 0, 1, 1, 1, 0, -0.035)),
    part(cyl(0.2, 0.25, 5.0, 12), RED, mat(2.55, 2.5, 0, 0, 1, 1, 1, 0, 0.035)),
    part(cyl(0.32, 0.34, 0.55, 12), DARK, mat(-2.64, 0.27, 0)), part(cyl(0.32, 0.34, 0.55, 12), DARK, mat(2.64, 0.27, 0)),
    part(box(6.0, 0.3, 0.3), RED, mat(0, 3.85, 0)),
    part(box(0.3, 0.8, 0.22), RED, mat(0, 4.4, 0)),
    part(box(6.7, 0.34, 0.4), RED, mat(0, 4.95, 0)),
    part(box(5.2, 0.2, 0.56), DARK, mat(0, 5.22, 0)),
    part(box(1.4, 0.2, 0.56), DARK, mat(-3.25, 5.31, 0, 0, 1, 1, 1, 0, -0.13)),
    part(box(1.4, 0.2, 0.56), DARK, mat(3.25, 5.31, 0, 0, 1, 1, 1, 0, 0.13)),
  ]);
}

function lanternGeo() {          // hexagonal stone lantern with lit paper windows
  const hex = (r0, r1, h) => cyl(r0, r1, h, 6), CAP = 0x8d897f;
  return merged([
    part(hex(0.34, 0.4, 0.16), STONE, mat(0, 0.08, 0)), part(hex(0.22, 0.3, 0.14), STONE, mat(0, 0.23, 0)),
    part(cyl(0.1, 0.13, 0.85, 8), STONE, mat(0, 0.72, 0)),
    part(hex(0.31, 0.15, 0.15), STONE, mat(0, 1.2, 0)),
    part(hex(0.2, 0.2, 0.34), STONE, mat(0, 1.44, 0)),
    part(box(0.15, 0.2, 0.37), 0xffe9a8, mat(0, 1.44, 0)), part(box(0.37, 0.2, 0.15), 0xffe9a8, mat(0, 1.44, 0)),
    part(hex(0.47, 0.49, 0.05), CAP, mat(0, 1.63, 0)), part(new THREE.ConeGeometry(0.47, 0.26, 6), CAP, mat(0, 1.78, 0)),
    part(cyl(0.03, 0.05, 0.08, 6), STONE, mat(0, 1.92, 0)), part(new THREE.SphereGeometry(0.07, 8, 6), STONE, mat(0, 1.99, 0)),
  ]);
}

function hallGeo() {
  const p = [], roof = roofGeo(0.22, 0.24, 96);
  p.push(part(box(26, 1.4, 17), 0xbdb7a8, mat(0, 0.7, 0)));
  for (let i = 0; i < 4; i++) p.push(part(box(9, 0.35, 1.0), 0xcbc5b6, mat(0, 1.22 - i * 0.35, 8.9 + i * 0.9)));
  p.push(part(box(19, 4.8, 11), CREAM, mat(0, 3.8, -0.5)));
  p.push(part(box(19.12, 0.5, 11.12), 0x8f826c, mat(0, 5.95, -0.5)), part(box(19.09, 0.5, 11.09), 0xab9e86, mat(0, 5.47, -0.5)), part(box(19.06, 0.5, 11.06), 0xc8baa0, mat(0, 5.0, -0.5)));
  p.push(part(box(19.1, 0.95, 11.1), 0x7a5a44, mat(0, 1.92, -0.5)), part(box(19.14, 0.1, 11.14), 0x4a3526, mat(0, 2.42, -0.5)));          // timber dado
  for (let x = -2.25; x <= 2.26; x += 0.75) p.push(part(box(0.07, 3.6, 0.34), 0x3a281c, mat(x, 3.3, 5.06)));                             // plank doors with a frame and studs
  p.push(part(box(5.9, 0.3, 0.42), RED, mat(0, 5.3, 5.06)), part(box(0.3, 3.9, 0.42), RED, mat(-2.85, 3.35, 5.06)), part(box(0.3, 3.9, 0.42), RED, mat(2.85, 3.35, 5.06)));
  for (const x of [-1.9, -1.1, -0.35, 0.35, 1.1, 1.9]) for (const y of [2.3, 4.3]) p.push(part(box(0.12, 0.12, 0.4), GOLD, mat(x, y, 5.08)));
  p.push(part(box(2.4, 0.95, 1.1), 0x5a3f2a, mat(0, 1.88, 7.7)), part(box(2.5, 0.1, 1.2), 0x3a281c, mat(0, 2.38, 7.7)));          // offering box
  for (let x = -0.9; x <= 0.91; x += 0.3) p.push(part(box(0.08, 0.06, 1.0), 0x3a281c, mat(x, 2.44, 7.7)));
  p.push(part(cyl(0.95, 0.6, 0.9, 12), 0x4f5d52, mat(3.6, 1.15, 16)), part(cyl(0.5, 0.75, 0.7, 12), 0x4f5d52, mat(3.6, 0.35, 16)), part(cyl(0.86, 0.86, 0.08, 12), 0xd9d4c8, mat(3.6, 1.6, 16)));          // incense urn
  for (const sx of [-1, 1]) { p.push(part(cyl(0.05, 0.05, 5.4, 6), 0x4a3526, mat(sx * 5.6, 2.7, 13.4)), part(box(0.85, 3.6, 0.04), sx > 0 ? 0x5b3a8c : RED, mat(sx * 5.6 + 0.47, 3.4, 13.4)), part(box(0.85, 0.5, 0.05), 0xf4f0e6, mat(sx * 5.6 + 0.47, 4.6, 13.4)));          // banners
    for (let z = 12.4; z < 22.4; z += 1.0) p.push(part(box(0.28, 0.2, 0.92), 0x9a948a, mat(sx * 2.35, 0.1, z + 0.46))); }          // kerbs along the path          // the deep eaves shade the top of the walls
  for (let i = 0; i < 10; i++) for (const x of [-1.45, 0, 1.45]) p.push(part(box(1.36, 0.14, 0.92), [0xb5ae9f, 0xa8a294, 0xc2bcae][(i + Math.round(x)) % 3 < 0 ? 0 : (i + Math.round(Math.abs(x))) % 3], mat(x + (i % 2 ? 0.2 : -0.2), 0.09, 12.6 + i * 1.0)));          // flagstone approach
  p.push(part(box(5.4, 3.8, 0.3), WOOD, mat(0, 3.3, 5.05)));
  for (const x of [-7, 7]) { p.push(part(box(3.4, 2.4, 0.3), 0x3f6b55, mat(x, 3.9, 5.05))); for (let j = -4; j <= 4; j++) p.push(part(box(0.08, 2.4, 0.36), 0x2c4a3b, mat(x + j * 0.36, 3.9, 5.05))); }
  for (let i = 1; i < 4; i++) { const ry = i * Math.PI / 2, L = i % 2 ? 16.6 : 24.6; for (const yy of [1.95, 2.3]) p.push(part(box(L, 0.11, 0.11), RED, mat(Math.sin(ry) * (i % 2 ? 12.3 : 8.3), yy, Math.cos(ry) * (i % 2 ? 12.3 : 8.3), ry + Math.PI / 2 * 0))); }
  for (const x of [-11, -6.6, -2.2, 2.2, 6.6, 11]) for (const z of [-7, 7]) p.push(part(cyl(0.34, 0.36, 5.2, 10), RED, mat(x, 4.0, z)));
  for (const z of [-2.3, 2.3]) for (const x of [-11, 11]) p.push(part(cyl(0.34, 0.36, 5.2, 10), RED, mat(x, 4.0, z)));
  p.push(part(box(23.4, 0.55, 15.4), RED, mat(0, 6.75, 0)));
  p.push(part(box(24.6, 0.22, 16.6), RED, mat(0, 1.55, 0)));
  p.push(part(box(24.2, 0.3, 16.2), 0x7a2418, mat(0, 7.1, 0)));
  // two tiers: a broad skirt roof, a short upper storey, and a hipped roof with a ridge
  const skirt = roofGeo(0.32, 0, 96);
  tiledRoof(p, skirt, 0.32, 0, 0, 7.25, 0, 33, 3.4, 25);
  p.push(part(skirt, 0x4a2a20, mat(0, 6.93, 0, 0, 32.4, 3.4, 24.4)), part(roofRibs(0.32, 0, 32.4, 3.4, 24.4, 0.62, true), 0x8c5a45, mat(0, 6.93, 0, 0, 32.4, 3.4, 24.4)));          // timber soffit gives the eaves thickness
  p.push(part(box(15.5, 2.2, 9.5), CREAM, mat(0, 10.0, 0)), part(box(16.1, 0.4, 10.1), RED, mat(0, 10.95, 0)), part(box(16.1, 0.3, 10.1), RED, mat(0, 9.2, 0)));
  for (const x of [-7.75, -3.9, 0, 3.9, 7.75]) for (const z of [-4.75, 4.75]) p.push(part(cyl(0.22, 0.22, 2.2, 8), RED, mat(x, 10.0, z)));
  for (const x of [-5.8, -1.95, 1.95, 5.8]) p.push(part(box(2.2, 1.0, 0.2), 0x3f6b55, mat(x, 10.05, 4.8)));
  tiledRoof(p, roof, 0.22, 0.24, 0, 11.1, 0, 23, 4.3, 16);
  p.push(part(roof, 0x4a2a20, mat(0, 10.82, 0, 0, 22.5, 4.3, 15.5)), part(roofRibs(0.22, 0.24, 22.5, 4.3, 15.5, 0.62, true), 0x8c5a45, mat(0, 10.82, 0, 0, 22.5, 4.3, 15.5)));
  p.push(part(box(11.6, 0.5, 0.7), DARK, mat(0, 15.45, 0)));
  p.push(part(box(21.6, 0.9, 0.12), 0x5b3a8c, mat(0, 6.0, 7.2)), part(box(21.6, 0.14, 0.14), 0xf4f0e6, mat(0, 5.75, 7.2)));
  for (const x of [-8.6, -4.3, 0, 4.3, 8.6]) p.push(part(new THREE.CircleGeometry(0.26, 12), 0xf4f0e6, mat(x, 6.08, 7.27)));
  for (const sx of [-1, 1]) { for (const yy of [1.95, 2.3]) p.push(part(box(7.6, 0.11, 0.11), RED, mat(sx * 8.5, yy, 8.3))); p.push(part(box(19.2, 0.22, 0.14), 0x4a3526, mat(0, 5.2, 5.06))); }
  p.push(part(cyl(0.05, 0.05, 2.6, 6), 0xd8c9a0, mat(0, 5.0, 7.6)), part(cyl(0.3, 0.22, 0.4, 10), GOLD, mat(0, 6.4, 7.6)));
  for (const x of [-5.8, 5.8]) p.push(part(new THREE.ConeGeometry(0.42, 1.5, 6), GOLD, mat(x, 16.1, 0, 0, 1, 1, 1, 0, x > 0 ? -0.35 : 0.35)));
  for (const sx of [-1, 1]) { for (const x of [3.3, 9.3]) p.push(part(box(0.2, 4.6, 0.34), 0x6b4a34, mat(sx * x, 3.75, 5.02))); p.push(part(box(6.0, 0.16, 0.34), 0x6b4a34, mat(sx * 6.3, 2.45, 5.02))); }
  for (let x = 5.3; x <= 12.31; x += 1.4) for (const sx of [-1, 1]) for (const z of [8.3, -8.3]) p.push(part(box(0.13, 0.92, 0.13), RED, mat(sx * x, 1.95, z)));          // railing posts
  for (let x = -4.2; x <= 4.21; x += 1.4) p.push(part(box(0.13, 0.92, 0.13), RED, mat(x, 1.95, -8.3)));
  for (let z = -6.9; z <= 6.91; z += 1.38) for (const sx of [-1, 1]) p.push(part(box(0.13, 0.92, 0.13), RED, mat(sx * 12.3, 1.95, z)));
  return merged(p);
}

// one storey's walls: cream plaster, vermilion timber frame, green lattice windows, a dark door on each face
function storey(p, w, h, y) {
  p.push(part(box(w, h, w), CREAM, mat(0, y + h / 2, 0)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(box(0.32, h, 0.32), RED, mat(sx * w / 2, y + h / 2, sz * w / 2)));
  for (let k = 0; k < 4; k++) {
    const ry = k * Math.PI / 2, m = (x, yy, sx, sy, sz, c) => p.push(part(box(sx, sy, sz), c, mat(Math.sin(ry) * w / 2 + Math.cos(ry) * x, y + yy, Math.cos(ry) * w / 2 - Math.sin(ry) * x, ry)));
    m(-w / 6, h / 2, 0.2, h, 0.2, RED); m(w / 6, h / 2, 0.2, h, 0.2, RED);
    m(0, h * 0.42, w / 3 - 0.3, h * 0.78, 0.14, 0x4a2f22);
    for (const s of [-1, 1]) { m(s * w / 3, h * 0.55, w / 3 - 0.45, h * 0.5, 0.12, 0x3f6b55); for (let j = -2; j <= 2; j++) m(s * w / 3 + j * (w / 3 - 0.45) / 5, h * 0.55, 0.05, h * 0.5, 0.16, 0x2c4a3b); }
    m(0, 0.14, w + 0.1, 0.28, 0.26, RED); m(0, h - 0.14, w + 0.1, 0.28, 0.26, RED);
  }
}
// balcony with a railing around a storey
function balcony(p, w, y) {
  p.push(part(box(w, 0.14, w), 0x8f2a1c, mat(0, y, 0)));
  for (let k = 0; k < 4; k++) {
    const ry = k * Math.PI / 2, cx = Math.sin(ry) * w / 2, cz = Math.cos(ry) * w / 2;
    for (const yy of [0.35, 0.62]) p.push(part(box(w, 0.07, 0.07), RED, mat(cx, y + yy, cz, ry)));
    for (let j = -3; j <= 3; j++) p.push(part(box(0.07, 0.62, 0.07), RED, mat(cx + Math.cos(ry) * j * w / 6, y + 0.31, cz - Math.sin(ry) * j * w / 6)));
  }
}
// stepped brackets under the eaves, then the roof with ridge beams
function eaves(p, roof, w, y, rw, rh) {
  p.push(part(box(w + 0.9, 0.26, w + 0.9), CREAM, mat(0, y + 0.13, 0)));
  p.push(part(box(w + 1.9, 0.24, w + 1.9), RED, mat(0, y + 0.38, 0)));
  p.push(part(box(w + 3.0, 0.2, w + 3.0), 0x8f2a1c, mat(0, y + 0.6, 0)));
  tiledRoof(p, roof, 0.26, 0, 0, y + 0.66, 0, rw, rh, rw);
  { const mm = mat(0, y + 0.5, 0, 0, rw - 0.3, rh, rw - 0.3); p.push(part(roof, 0x4a2a20, mm), part(roofRibs(0.26, 0, rw - 0.3, rh, rw - 0.3, 0.62, true), 0x8c5a45, mm)); }          // timber soffit with rafters
  for (let k = 0; k < 4; k++) p.push(part(box(0.16, 0.14, rw * 0.66), 0x6a7590, mat(Math.sin(k * Math.PI / 2 + Math.PI / 4) * rw * 0.25, y + 0.66 + rh * 0.36, Math.cos(k * Math.PI / 2 + Math.PI / 4) * rw * 0.25, k * Math.PI / 2 + Math.PI / 4, 1, 1, 1, Math.atan2(rh * 0.5, rw * 0.6))));
}

function pagodaGeo() {
  const p = [], roof = roofGeo(0.26, 0, 96);
  p.push(part(box(11, 0.6, 11), 0xa9a396, mat(0, 0.3, 0)), part(box(9.4, 0.5, 9.4), 0xbdb7a8, mat(0, 0.85, 0)));
  for (let i = 0; i < 3; i++) p.push(part(box(3, 0.28, 0.7), 0xcbc5b6, mat(0, 0.96 - i * 0.3, 4.9 + i * 0.55)));
  for (let i = 0; i < 5; i++) for (const x of [-0.72, 0.72]) p.push(part(box(1.3, 0.14, 0.9), [0xb5ae9f, 0xa8a294, 0xc2bcae][(i + (x > 0)) % 3], mat(x + (i % 2 ? 0.12 : -0.12), 0.07, 6.9 + i * 1.02)));          // flagstone approach
  let y = 1.1;
  for (let i = 0; i < 5; i++) {
    const w = 6.5 - i * 0.98, h = 2.3;
    if (i > 0) balcony(p, w + 1.7, y);
    storey(p, w, h, y);
    eaves(p, roof, w, y + h, w + 6.0 - i * 0.3, 2.3);
    y += h + 1.55;
  }
  y += 0.7;
  p.push(part(cyl(0.5, 0.75, 0.5, 8), 0x8a7a3a, mat(0, y + 0.2, 0)));
  p.push(part(cyl(0.08, 0.13, 6.4, 8), GOLD, mat(0, y + 3.4, 0)));
  for (let i = 0; i < 7; i++) p.push(part(new THREE.TorusGeometry(0.62 - i * 0.065, 0.06, 6, 16), GOLD, mat(0, y + 1.5 + i * 0.58, 0, 0, 1, 1, 1, Math.PI / 2)));
  p.push(part(new THREE.SphereGeometry(0.26, 10, 8), GOLD, mat(0, y + 6.3, 0)));
  return merged(p);
}

// bronze incense burner with its own little roof
// purification pavilion: a stone water basin under a small tiled roof on four posts
function burnerGeo() {
  const p = [], S = 0x8f8a80;
  p.push(part(box(4.0, 2.2, 4.0), 0xa9a396, mat(0, -0.94, 0)));
  p.push(part(box(1.9, 0.62, 1.1), S, mat(0, 0.6, 0)), part(box(0.5, 0.3, 0.9), 0x7b766d, mat(-0.55, 0.3, 0)), part(box(0.5, 0.3, 0.9), 0x7b766d, mat(0.55, 0.3, 0)));
  p.push(part(box(1.62, 0.05, 0.82), 0x5aa9c9, mat(0, 0.9, 0)));                                  // water
  for (const x of [-0.45, 0.2]) p.push(part(cyl(0.012, 0.012, 0.75, 5), 0xd8c9a0, mat(x, 0.96, 0.1, 0.4, 1, 1, 1, 0, Math.PI / 2 - 0.1)), part(cyl(0.05, 0.04, 0.07, 8), 0xd8c9a0, mat(x + 0.33, 0.95, -0.04)));   // ladles
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(cyl(0.1, 0.11, 2.8, 8), RED, mat(sx * 1.5, 1.5, sz * 1.5)), part(box(0.34, 0.2, 0.34), S, mat(sx * 1.5, 0.2, sz * 1.5)));
  for (const k of [0, 1]) for (const s of [-1, 1]) p.push(part(box(3.5, 0.16, 0.16), RED, mat(k ? s * 1.5 : 0, 2.82, k ? 0 : s * 1.5, k ? Math.PI / 2 : 0)));
  const roof = roofGeo(0.3, 0.14, 48);
  p.push(part(roof, 0x4a2a20, mat(0, 2.78, 0, 0, 4.6, 1.5, 4.6)));
  tiledRoof(p, roof, 0.3, 0.14, 0, 2.92, 0, 4.8, 1.5, 4.8);
  p.push(part(box(1.5, 0.16, 0.2), DARK, mat(0, 4.45, 0)));
  return merged(p);
}

// small shrine by the sea: white walls, red posts, tiled roof, stone plinth and steps
function shrineGeo() {
  const p = [];
  p.push(part(box(5.4, 0.5, 4.6), STONE, mat(0, 0.25, 0)));
  for (let i = 0; i < 2; i++) p.push(part(box(2.0, 0.22, 0.5), 0xbdb7a8, mat(0, 0.36 - i * 0.22, 2.5 + i * 0.45)));
  p.push(part(box(3.6, 2.1, 2.8), CREAM, mat(0, 1.55, 0)), part(box(1.1, 1.6, 0.1), WOOD, mat(0, 1.3, 1.42)), part(box(3.9, 0.2, 3.1), RED, mat(0, 0.6, 0)));
  for (const x of [-1.25, 1.25]) p.push(part(box(0.7, 0.8, 0.1), 0x3f6b55, mat(x, 1.75, 1.42)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(cyl(0.13, 0.14, 2.3, 8), RED, mat(sx * 1.95, 1.65, sz * 1.55)));
  p.push(part(box(4.4, 0.24, 3.6), RED, mat(0, 2.72, 0)));
  const roof = roofGeo(0.3, 0.2, 48);
  p.push(part(roof, 0x4a2a20, mat(0, 2.74, 0, 0, 6.2, 1.9, 5.2)));
  tiledRoof(p, roof, 0.3, 0.2, 0, 2.9, 0, 6.4, 1.9, 5.4);
  p.push(part(box(2.9, 0.24, 0.3), DARK, mat(0, 4.86, 0)));
  for (const x of [-1.45, 1.45]) p.push(part(new THREE.ConeGeometry(0.12, 0.5, 4), GOLD, mat(x, 5.1, 0)));
  return merged(p);
}

function houseGeo() {
  const p = [];
  p.push(part(box(7.4, 2.7, 5.2), 0xe9dec4, mat(0, 1.35, 0)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(box(0.25, 2.7, 0.25), 0x4a3526, mat(sx * 3.7, 1.35, sz * 2.6)));
  p.push(part(box(7.6, 0.25, 5.4), 0x4a3526, mat(0, 2.7, 0)));
  p.push(part(box(1.5, 2.0, 0.2), 0x3f2e22, mat(-1.2, 1.0, 2.62)));
  p.push(part(box(2.0, 1.1, 0.2), 0x9fb7c4, mat(1.8, 1.5, 2.62)));
  p.push(part(roofGeo(0.06), 0x75654a, mat(0, 2.8, 0, 0, 10.5, 3.4, 8.2)));
  p.push(part(box(4.6, 0.4, 0.8), 0x5d5038, mat(0, 6.05, 0)));
  return merged(p);
}

export function buildTemple(scene) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  const mk = (g, x, y, z, ry = 0, s = 1) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const p = new THREE.Vector3(), [t0, t1] = W.ZONES.temple;

  // torii tunnel, then one grand gate
  const tg = toriiGeo(), gates = [];
  const tunnelEnd = t0 + 34 / W.LEN;
  for (let u = t0 + 3 / W.LEN; u < tunnelEnd; u += 2.6 / W.LEN) {
    W.roadPoint(u, 0, p); const [tx, tz] = W.roadDir(u);
    const k = 0.78 + 0.22 * Math.abs(Math.sin(gates.length * 2.3));
    gates.push({ m: mat(p.x, p.y - 0.15, p.z, Math.atan2(tx, tz), 1 + 0.04 * Math.sin(gates.length * 1.7)), c: new THREE.Color(k, k * 0.96, k * 0.92) });
  }
  scene.add(instanced(tg, m, gates, { cast: true, receive: true }));
  for (const [u, s] of [[tunnelEnd + 9 / W.LEN, 1.55], [t1 + 4 / W.LEN, 1.4]]) {
    W.roadPoint(u, 0, p); const [tx, tz] = W.roadDir(u);
    mk(tg, p.x, p.y - 0.2, p.z, Math.atan2(tx, tz), s);
  }

  // stone lanterns along the approach
  const lg = lanternGeo(), lanterns = [];
  for (let u = tunnelEnd + 3 / W.LEN; u < t1; u += 6.5 / W.LEN) for (const side of [(u - t0) / (t1 - t0) < 0.585 ? 1 : -1]) {       // always on the far side of the road from the camera
    W.roadPoint(u, side * 2.6, p);
    if (Math.hypot(p.x - W.PADS[0].x - 21, p.z - W.PADS[0].z - 2.5) < 5.5) continue;          // leave the water pavilion clear
    if (Math.hypot(p.x - W.PADS[0].x, p.z - W.PADS[0].z) < 27) continue;                         // the hall has its own pair by the steps
    lanterns.push({ m: mat(p.x, W.height(p.x, p.z) - 0.12, p.z, Math.atan2(...W.roadDir(u)), 0.82) });
  }
  scene.add(instanced(lg, m, lanterns, { cast: true, receive: true }));

  const hall = W.PADS[0], pag = W.PADS[1];
  mk(hallGeo(), hall.x, hall.h - 0.05, hall.z, Math.PI / 2 + 0.12);
  { const i = W.info(pag.x, pag.z), q = W.roadPoint(i.u, 0, new THREE.Vector3());        // square on to the road
    mk(pagodaGeo(), pag.x, pag.h - 0.05, pag.z, Math.atan2(q.x - pag.x, q.z - pag.z), 1.05); }
  mk(burnerGeo(), hall.x + 21, hall.h - 0.1, hall.z + 2.5, 0.12);
  { const ry = Math.PI / 2 + 0.12, cs = Math.cos(ry), sn = Math.sin(ry); for (const lz of [14.5, 19.5]) for (const lx of [-3.4, 3.4]) mk(lg, hall.x + lx * cs + lz * sn, hall.h, hall.z - lx * sn + lz * cs, 0, 1.0); }          // lanterns line the flagstone path
  // lantern pairs by the hall steps
  for (const dz of [-9.5, 9.5]) mk(lg, hall.x + 15, hall.h, hall.z + dz + 1.5, 0, 1.3);

  // farmhouses among the paddies
  const hg = houseGeo();
  W.PADS.slice(2, 7).forEach((q, i) => mk(hg, q.x, q.h - 0.05, q.z, i * 1.3 + 0.4, 0.95));

  // seaside shrine and the gate standing in the sea
  const sh = W.PADS[7];
  mk(shrineGeo(), sh.x, sh.h - 0.1, sh.z, Math.PI, 0.95);
  mk(tg, sh.x, sh.h - 0.1, sh.z - 7, 0, 0.8);
  mk(tg, 30, -2.2, 172, 0.12, 2.6);
  for (const [x, z] of [[36.58, 171.21], [23.42, 172.79]]) { const b = new THREE.Mesh(cyl(0.62, 0.7, 0.9, 12), new THREE.MeshStandardMaterial({ color: 0x3d1a16, roughness: 0.5 })); b.position.set(x, 0.1, z); scene.add(b); }
}
