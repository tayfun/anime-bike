// Small shared helpers for building geometry.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const U = { time: { value: 0 } };   // shared shader clock

const _e = new THREE.Euler(), _c = new THREE.Color();

/** Transform matrix from position, Y rotation, scale and optional X/Z tilt. */
export function mat(x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ');
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(_e), new THREE.Vector3(sx, sy, sz));
}

/** A geometry painted one colour and moved into place, ready to merge. */
export function part(geo, color, m) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (m) g.applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  _c.set(color);
  for (let i = 0; i < n; i++) { c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
export const merged = parts => mergeGeometries(parts);

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);

/** Curved square roof with upturned corners and a fascia edge; unit size, scale it to (width, height, depth). */
export function roofGeo(lift = 0.3, ridge = 0, segA = 40, segS = 10) {
  const pos = [], idx = [], rows = segS + 2;
  for (let j = 0; j < rows; j++) {
    const s = Math.max(0.02, Math.min(1, j / segS));
    for (let i = 0; i <= segA; i++) {
      const a = i / segA * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const r = 0.5 / Math.max(Math.abs(ca), Math.abs(sa)) * s;
      const corner = Math.pow(Math.abs(Math.sin(2 * a)), 2.5);
      let y = Math.pow(1 - s, 1.7) + lift * (0.22 + 0.78 * corner) * Math.pow(s, 4.5);
      if (j === rows - 1) y -= 0.09;
      const bx = ca * r / s;
      pos.push(Math.max(-ridge, Math.min(ridge, bx)) * (1 - s) + bx * s, y, sa * r);
      if (j < rows - 1 && i < segA) { const k = j * (segA + 1) + i, q = k + segA + 1; idx.push(k, k + 1, q, k + 1, q + 1, q); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.userData.segA = segA;
  return g;
}

/** Tile ribs running straight down each face of a roofGeo roof, plus rafter tips under its eave.
 *  Both come back in the roof's unit space; (sx, sy, sz) is the scale the roof is placed with, so spacing is in metres. */
export function roofRibs(lift, ridge, sx, sy, sz, pitch = 0.85, under = false) {
  const Y = (s, a) => Math.pow(1 - s, 1.7) + lift * (0.22 + 0.78 * Math.pow(Math.abs(Math.sin(2 * a)), 2.5)) * Math.pow(s, 4.5);
  const P = (face, c, s) => {          // faces: +x, -x, +z, -z; c runs along the eave
    if (face < 2) { if (Math.abs(c) > 0.5 * s) return null; return [(face ? -1 : 1) * (ridge * (1 - s) + 0.5 * s), Y(s, Math.atan2(c, 0.5 * s)), c]; }
    const bx = Math.abs(c) <= ridge ? c : (c - Math.sign(c) * ridge * (1 - s)) / s;
    if (Math.abs(bx) > 0.5) return null;
    return [c, Y(s, Math.atan2(0.5 * s, bx * s)), (face === 2 ? 1 : -1) * 0.5 * s];
  };
  const pos = [], idx = [], N = 14, up = under ? -1 : 1;
  for (let face = 0; face < 4; face++) {
    const L = face < 2 ? sz : sx, n = Math.max(3, Math.round(L / pitch)), hw = 0.075 / L, hh = up * 0.085 / sy, h0 = up * 0.004 / sy;
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) / n - 0.5; let prev = -1;
      for (let j = 0; j <= N; j++) {
        const s = 1.004 - j / N * 0.96, q = P(face, c, Math.min(s, 1));
        if (!q) break;
        if (j === 0) q[face < 2 ? 0 : 2] *= 1.004;
        const b = pos.length / 3;
        for (const [o, h] of [[-hw, h0], [0, hh], [hw, h0]]) pos.push(q[0] + (face < 2 ? 0 : o), q[1] + h, q[2] + (face < 2 ? o : 0));
        if (prev >= 0) { const f = (face === 0 || face === 3) !== under; for (const e of [0, 1]) f ? idx.push(prev + e, b + e, prev + e + 1, prev + e + 1, b + e, b + e + 1) : idx.push(prev + e, prev + e + 1, b + e, prev + e + 1, b + e + 1, b + e); }
        prev = b;
      }
    }
  }
  const ribs = new THREE.BufferGeometry();
  ribs.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ribs.setIndex(idx); ribs.computeVertexNormals();
  return ribs;
}

/** Tube along points that tapers from radius r0 to r1. */
export function taperTube(pts, r0, r1, color, seg = 8, ease = 1) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, 9), p = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c); const r = r0 + (r1 - r0) * Math.pow(i / seg, ease);
    for (let j = 0; j <= 9; j++) { const k = i * 10 + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); }
  }
  g.computeVertexNormals();
  const o = part(g, color), ca = o.attributes.color.array;
  for (let i = 0; i < ca.length; i += 3) { const k = 0.88 + 0.24 * Math.abs(Math.sin(o.attributes.position.array[i + 1] * 5.1 + o.attributes.position.array[i] * 9.7)); ca[i] *= k; ca[i + 1] *= k; ca[i + 2] *= k; }
  return o;
}

/** Break up flat colour with soft world-space speckle (blossom clusters, leaf clumps). */
export function mottle(material, scale, lo, hi) {
  material.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 wq = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
        vWp = (modelMatrix * wq).xyz; }`);
    sh.fragmentShader = `varying vec3 vWp;
      float mh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float mn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
        return mix(mix(mix(mh(i), mh(i+vec3(1,0,0)), f.x), mix(mh(i+vec3(0,1,0)), mh(i+vec3(1,1,0)), f.x), f.y),
                   mix(mix(mh(i+vec3(0,0,1)), mh(i+vec3(1,0,1)), f.x), mix(mh(i+vec3(0,1,1)), mh(i+vec3(1,1,1)), f.x), f.y), f.z); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float mt = mn(vWp * ${scale.toFixed(2)}) * 0.55 + mn(vWp * ${(scale * 2.9).toFixed(2)}) * 0.45;
        diffuseColor.rgb *= mix(${lo.toFixed(2)}, ${hi.toFixed(2)}, smoothstep(0.32, 0.68, mt)); }`);
  };
  material.customProgramCacheKey = () => 'mottle' + [scale, lo, hi].join('_');
  return material;
}

/** Lumpy blob used for foliage and rocks. */
export function blobGeo(detail, lump, seed, noise) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + lump * (noise(x * 1.7 + seed, y * 1.7 + z * 1.3 + seed) - 0.5) * 2;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  const m = mergeVerts(g);
  m.computeVertexNormals();
  return m;
}
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
function mergeVerts(g) { g.deleteAttribute('normal'); g.deleteAttribute('uv'); return mergeVertices(g, 1e-3); }

/** Make a material bend in the wind; works for instanced meshes whose geometry grows along +Y. */
export function sway(material, amp, freq = 1.2, pow = 2, hNorm = 1) {
  material.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float swPh = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27;
      #else
        float swPh = 0.0;
      #endif
      float swH = pow(max(position.y, 0.0) / ${hNorm.toFixed(2)}, ${pow.toFixed(1)});
      transformed.x += sin(uTime * ${freq.toFixed(2)} + swPh) * ${amp.toFixed(3)} * swH;
      transformed.z += cos(uTime * ${(freq * 0.8).toFixed(2)} + swPh * 1.3) * ${(amp * 0.7).toFixed(3)} * swH;`);
  };
  material.customProgramCacheKey = () => 'sway' + [amp, freq, pow, hNorm].join('_');
  return material;
}

/**
 * Instanced meshes from a list of {m: Matrix4, c?: Color}, split into ground cells so that
 * the renderer can skip the cells outside the camera, the shadow box and the paddy mirror.
 */
// distance management for instanced scenery: each bucket can swap to a lighter mesh and drop out altogether
export const LODS = [];
const _lv = new THREE.Vector3();
export function updateLOD(cam) {
  for (const L of LODS) {
    const d = _lv.copy(L.c).sub(cam).length() - L.r, on = !L.far || d < L.far;
    if (L.lo) { const nr = d < L.at; L.im.visible = on && nr; L.lo.visible = on && !nr; } else L.im.visible = on;
  }
}
// the paddy reflection is small and rippled: it is drawn with the light meshes throughout
export function reflectLOD(on) {
  for (const L of LODS) if (L.lo) {
    if (on) { L.keep = L.im.visible; L.keepLo = L.lo.visible; L.lo.visible = L.keep || L.keepLo; L.im.visible = false; }
    else { L.im.visible = L.keep; L.lo.visible = L.keepLo; }
  }
}
// shrinks instances to nothing between 72% and 100% of `far`, so a bucket can be dropped there without a pop
export function fadeFar(material, far) {
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (sh, rn) => {
    if (prev) prev(sh, rn);
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `
      #ifdef USE_INSTANCING
        transformed *= 1.0 - smoothstep(${(far * 0.72).toFixed(1)}, ${far.toFixed(1)}, distance(cameraPosition, instanceMatrix[3].xyz));
      #endif
      #include <project_vertex>`);
  };
  material.customProgramCacheKey = () => prevKey() + 'fadeFar' + far;
  return material;
}
// far: drop buckets beyond this distance; layer 1: small ground clutter the paddy mirror skips; lod: { geo, at, material? }
export function instanced(geo, material, list, { cast = false, receive = false, cell = 64, far = 0, layer = 0, lod = null } = {}) {
  const group = new THREE.Group(), buckets = new Map(), p = new THREE.Vector3();
  for (const it of list) {
    p.setFromMatrixPosition(it.m);
    const k = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(it);
  }
  for (const items of buckets.values()) {
    const im = new THREE.InstancedMesh(geo, material, items.length);
    for (let i = 0; i < items.length; i++) { im.setMatrixAt(i, items[i].m); if (items[i].c) im.setColorAt(i, items[i].c); }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = cast; im.receiveShadow = receive;
    im.computeBoundingSphere(); im.boundingSphere.radius += 1.5;      // room for wind sway
    if (layer) im.layers.set(layer);
    group.add(im);
    let lo = null;
    if (lod) {
      lo = new THREE.InstancedMesh(lod.geo, lod.material || material, items.length);
      lo.instanceMatrix = im.instanceMatrix; lo.instanceColor = im.instanceColor; lo.boundingSphere = im.boundingSphere;
      lo.receiveShadow = receive; lo.visible = false; if (layer) lo.layers.set(layer);
      group.add(lo);
    }
    if (far || lo) LODS.push({ im, lo, c: im.boundingSphere.center, r: im.boundingSphere.radius, far, at: lod ? lod.at : 0 });
  }
  return group;
}

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

// GLSL shared by sky and sea so reflections match the sky.
export const SKY_GLSL = /* glsl */`
uniform vec3 sunDir; uniform float uTime;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vn(p); p = p*2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.0);
  vec3 zen = vec3(0.07, 0.22, 0.62), mid = vec3(0.24, 0.50, 0.92), hor = vec3(0.86, 0.80, 0.80);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.11, h));
  c = mix(c, zen, smoothstep(0.14, 0.8, h));
  float s = max(dot(d, sunDir), 0.);
  c += vec3(1.0, 0.60, 0.30) * pow(s, 8.) * 0.03;
  c += vec3(1.0, 0.80, 0.55) * pow(s, 64.) * 0.16;
  return c;
}
vec3 skyFull(vec3 d){
  vec3 c = skyBase(d);
  vec2 uv = d.xz / (d.y + 0.14) * 1.25 + uTime * 0.0035;
  float n = fbm(uv * 1.15);
  float cov = smoothstep(0.56, 0.76, n) * smoothstep(0.015, 0.2, d.y) * (1. - 0.45 * pow(max(dot(d, sunDir), 0.), 6.));
  float s = max(dot(d, sunDir), 0.);
  vec3 cc = mix(vec3(0.96, 0.88, 0.92), vec3(1.35, 1.30, 1.24), smoothstep(0.58, 0.9, n));
  cc += vec3(0.9, 0.5, 0.25) * pow(s, 8.) * 0.1;
  return mix(c, cc, cov * 0.9);
}`;
