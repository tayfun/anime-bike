// Land, road, sky, sea, Mount Fuji and the rice paddies.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import * as W from './world.js';
import { U, mat, part, merged, box, instanced, canvasTex, sway, SKY_GLSL, blobGeo, fadeFar, reflectLOD } from './kit.js';

const { lerp, sm, fbm, noise } = W;
const C = new THREE.Color(), C2 = new THREE.Color();
export const FOG = { color: { value: new THREE.Color(0.72, 0.80, 0.90) }, density: { value: 0.0015 } };

// ---------------------------------------------------------------- terrain
function terrainColor(x, z, h, out) {
  const i = W.info(x, z), n = fbm(x * 0.05, z * 0.05, 3), n2 = noise(x * 0.4, z * 0.4);
  out.set(0x6aa63c).lerp(C2.set(0x93c452), n);
  out.lerp(C2.set(0x7fa83a), n2 * 0.35);
  out.lerp(C2.set(0xa4cf5c), sm(0.5, 0.72, fbm(x * 0.11 + 7, z * 0.11, 2)) * 0.3);        // sunlit and clover patches break up the lawns
  out.lerp(C2.set(0x4d8a38), sm(0.52, 0.74, fbm(x * 0.07, z * 0.07 + 13, 2)) * 0.3);
  out.lerp(C2.set(0x3f7a3a), sm(9, 26, h) * 0.8);
  out.lerp(C2.set(0x58766a), sm(45, 120, h));
  const sp = W.shoreParam(x, z);
  out.lerp(C2.set(0xe9d7a6), Math.max(sm(2.6, 1.5, h) * sm(112, 124, sp), sm(116.5, 120, sp) * sm(4.6, 3.6, h) * (i.d < 70 ? sm(0.5, 2.5, i.side * i.d) : 1)));           // beach
  out.lerp(C2.set(0xb7a078), sm(1.0, 0.45, h) * sm(116, 120, sp));          // damp sand by the water
  out.lerp(C2.set(0xb9a57e), sm(0.6, -1.5, h));
  const pm = W.paddyMask(x, z);
  out.lerp(C2.set(0x5b4a2e), pm * sm(1.45, 1.15, h));                       // paddy mud
  if (i.d < 40) {
    if (W.inZone(i.u, W.ZONES.bamboo, 0.006)) out.lerp(C2.set(0x8d7b4a), sm(34, 20, i.d) * (0.75 + 0.25 * n2));
    if (W.inZone(i.u, W.ZONES.sakura, 0.004)) out.lerp(C2.set(0xf2bfd0), sm(9, 2, i.d) * 0.1 * (0.5 + n2));
    out.lerp(C2.set(0xa9966c), sm(3.2, 1.6, i.d) * 0.6);                    // worn verge
  }
  if (i.d < 34 && i.side < 0) { const k = W.phlox(x, z, i.u, i.d); if (k) out.lerp(C2.set(W.PHLOX[k - 1]), 0.9); }
  for (const p of W.PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 4 && p.h > 2) out.lerp(C2.set(0xd6cdb6), 1 - sm(p.r - 2, p.r + 3, d));
  }
  return out;
}

function terrainGrid(x0, x1, z0, z1, step, skip) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array(pos.length);
  let k = 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * step, z = z0 + j * step;
    let h = W.height(x, z);
    if (skip && x > skip[0] && x < skip[1] && z > skip[2] && z < skip[3]) h -= 1.2;
    pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;
    terrainColor(x, z, h, C);
    col[k] = C.r; col[k + 1] = C.g; col[k + 2] = C.b; k += 3;
  }
  const idx = new Uint32Array(nx * nz * 6); k = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
}

export function buildTerrain(scene) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const inner = new THREE.Mesh(terrainGrid(-330, 330, -300, 264, 1.5), m);
  inner.receiveShadow = true;
  const outer = new THREE.Mesh(terrainGrid(-960, 960, -960, 960, 16, [-316, 316, -286, 250]), m);
  scene.add(inner, outer);
}

// ---------------------------------------------------------------- road
export function buildRoad(scene) {
  const n = 1400, pos = [], uv = [], col = [], idx = [];
  const p = new THREE.Vector3(), stone = new THREE.Color(0xd8cdb4), dirt = new THREE.Color(0xd9c49a), tar = new THREE.Color(0xb8b2a8);
  for (let i = 0; i <= n; i++) {
    const u = i / n, [tx, tz] = W.roadDir(u);
    W.roadPoint(u, 0, p);
    pos.push(p.x + tz * 1.75, p.y + 0.02, p.z - tx * 1.75, p.x - tz * 1.75, p.y + 0.02, p.z + tx * 1.75);
    uv.push(0, u * W.LEN / 5, 1, u * W.LEN / 5);
    C.copy(tar);
    if (W.inZone(u, W.ZONES.paddy, 0.01) || W.inZone(u, W.ZONES.coast, 0.01)) C.copy(dirt);
    if (W.inZone(u, W.ZONES.temple, 0.004) || W.inZone(u, W.ZONES.bamboo)) C.copy(stone);
    col.push(C.r, C.g, C.b, C.r, C.g, C.b);
    if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const tex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#f1ede6'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      const v = 200 + Math.random() * 55 | 0;
      c.fillStyle = `rgba(${v},${v - 6},${v - 16},${0.25 + Math.random() * 0.4})`;
      c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.5, 1 + Math.random() * 2.5);
    }
    const gr = c.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(120,105,80,.55)'); gr.addColorStop(0.16, 'rgba(120,105,80,0)');
    gr.addColorStop(0.84, 'rgba(120,105,80,0)'); gr.addColorStop(1, 'rgba(120,105,80,.55)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (const x0 of [0.25, 0.63]) { const rg = c.createLinearGradient(w * x0, 0, w * (x0 + 0.12), 0); rg.addColorStop(0, 'rgba(95,80,60,0)'); rg.addColorStop(0.5, 'rgba(95,80,60,.30)'); rg.addColorStop(1, 'rgba(95,80,60,0)'); c.fillStyle = rg; c.fillRect(w * x0, 0, w * 0.12, h); }
    for (let i = 0; i < 170; i++) { const v = 150 + Math.random() * 70 | 0; c.fillStyle = `rgba(${v},${v - 8},${v - 22},.32)`; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 0.6 + Math.random() * 1.2, 0, 6.3); c.fill(); }
  }, [1, 1]);
  const road = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  road.receiveShadow = true;
  scene.add(road);
}

// ---------------------------------------------------------------- sky
export function buildSky(scene) {
  const m = new THREE.ShaderMaterial({
    uniforms: { sunDir: { value: W.SUN }, uTime: U.time },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: SKY_GLSL + `varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); vec3 c = skyFull(d);
        float s = max(dot(d, sunDir), 0.); c += vec3(1.0, 0.86, 0.62) * (smoothstep(0.9990, 0.9998, s) * 2.2 + pow(s, 900.) * 0.9);
        gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 24), m);
  sky.frustumCulled = false; sky.renderOrder = 50;          // drawn after the land, so only the sky that shows is shaded
  scene.add(sky);
  return sky;
}

// ---------------------------------------------------------------- sea
export function buildSea(scene) {
  // the height of the land along the coast, so the water knows where it laps the shore
  const SW = 660, SH = 204, sd = new Uint8Array(SW * SH);
  for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) sd[j * SW + i] = Math.max(0, Math.min(255, (W.height(-330 + i + 0.5, 60 + j + 0.5) + 2) / 5 * 255));
  const shore = new THREE.DataTexture(sd, SW, SH, THREE.RedFormat); shore.minFilter = shore.magFilter = THREE.LinearFilter; shore.needsUpdate = true;
  const m = new THREE.ShaderMaterial({
    uniforms: { tShore: { value: shore }, sunDir: { value: W.SUN }, uTime: U.time, fogColor: FOG.color, fogDensity: FOG.density, islet: { value: [[-150, 255, 1], [165, 285, 1.4], [330, 230, 0.8], [-20, 420, 1.8]].map(([x, z, k]) => new THREE.Vector4(x, z, k, x)) } },
    transparent: true,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: SKY_GLSL + /* glsl */`
      varying vec3 vW; uniform vec3 fogColor; uniform float fogDensity; uniform vec4 islet[4]; uniform sampler2D tShore;
      float wv(vec2 p){ return sin(p.x*0.21 + uTime*0.9)*0.5 + sin(p.y*0.33 - uTime*1.1 + p.x*0.12)*0.35 + vn(p*0.9 + uTime*0.3)*0.6 + vn(p*2.7 - uTime*0.5)*0.25; }
      void main(){
        vec2 p = vW.xz; float dist = distance(cameraPosition, vW);
        float e = 0.2; float k = mix(1.6, 14.0, smoothstep(40., 900., dist));
        vec3 n = normalize(vec3(wv(p - vec2(e,0.)) - wv(p + vec2(e,0.)), 2.*e*k, wv(p - vec2(0.,e)) - wv(p + vec2(0.,e))));
        vec3 V = normalize(cameraPosition - vW);
        vec3 R = reflect(-V, n); R.y = abs(R.y);
        float fres = 0.03 + 0.62 * pow(1. - max(dot(n, V), 0.), 4.);
        vec3 Rs = normalize(R + vec3(0., 0.22, 0.));
        float sp = p.y + 4.*sin(p.x*0.021) + 2.5*sin(p.x*0.05 + 1.) + 20.*smoothstep(-95., -65., p.x)*(1. - smoothstep(55., 85., p.x));
        float m = smoothstep(120., 160., sp);
        vec3 water = mix(vec3(0.10, 0.46, 0.50), vec3(0.04, 0.21, 0.38), smoothstep(0.16, 0.6, m));
        vec2 suv = (p - vec2(-330., 60.)) / vec2(660., 204.);
        float dep = (suv.x > 0. && suv.x < 1. && suv.y > 0. && suv.y < 1.) ? 2. - texture2D(tShore, suv).r * 5. : 2.;          // water depth near the shore
        water = mix(vec3(0.30, 0.68, 0.62), water, smoothstep(0.0, 1.5, dep));
        vec3 col = mix(water, skyFull(Rs), fres);
        col += vec3(1.0, 0.82, 0.58) * pow(max(dot(R, sunDir), 0.), 220.) * 5.0;
        { vec3 tn = vec3(0.1197, 0., 0.9928), Rr = normalize(R + vec3(0., 0.12, 0.));          // the sea gate mirrored in the water
          float tt = dot(vec3(30., 0., 172.) - vW, tn) / dot(Rr, tn);
          if (tt > 0.) { vec3 hp = vW + Rr * tt; float s = abs(dot(hp.xz - vec2(30., 172.), vec2(0.9928, -0.1197))), y = hp.y;
            float g = max(max(smoothstep(0.75, 0.5, abs(s - 6.63)) * step(y, 10.8), smoothstep(8.2, 7.7, s) * smoothstep(0.5, 0.3, abs(y - 7.8))), max(smoothstep(9.2, 8.7, s) * smoothstep(0.85, 0.6, abs(y - 10.9)), smoothstep(0.6, 0.35, s) * step(8.2, y) * step(y, 10.2)));
            col = mix(col, vec3(0.55, 0.11, 0.07), g * 0.62 * smoothstep(60., 20., tt)); } }
        float lap = 0.5 + 0.5 * sin(uTime * 1.1 + p.x * 0.21 + vn(p * 0.25) * 5.0);          // waves lapping up the sand
        float foam = smoothstep(0.30 + 0.22 * lap, 0.05, dep) * (0.6 + 0.4 * vn(p * 1.7 + vec2(uTime * 0.6, 0.)));
        foam += smoothstep(0.13, 0.0, abs(dep - 0.7 - 0.3 * lap)) * vn(p * 1.1 - uTime * 0.4) * 0.55;
        float rg = min(distance(p, vec2(36.58, 171.21)), distance(p, vec2(23.42, 172.79)));
        foam += smoothstep(2.1, 1.1, rg) * (0.25 + 0.65 * vn(p*3.2 + uTime));
        for (int k = 0; k < 4; k++) { vec4 q = islet[k]; vec2 dq = p - q.xy; float cs = cos(q.w), sn = sin(q.w);
          float dd = length(vec2(dq.x * cs - dq.y * sn, dq.x * sn + dq.y * cs) / (vec2(22., 15.) * q.z)) + 0.05 * vn(p * 0.35);
          foam += smoothstep(1.42, 1.1, dd) * smoothstep(0.7, 0.95, dd) * (0.35 + 0.65 * vn(p * 1.1 + uTime * 0.5)); }
        col = mix(col, vec3(1.0), clamp(foam, 0., 1.) * 0.85);
        float a = smoothstep(0.125, 0.16, m);
        float fd = fogDensity * 0.7; float f = 1. - exp(-fd*fd*dist*dist);
        col = mix(col, fogColor * vec3(0.86, 0.92, 1.0), f);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(11000, 11000).rotateX(-Math.PI / 2), m);
  sea.position.y = 0; sea.renderOrder = 2;
  scene.add(sea);
}

// ---------------------------------------------------------------- Fuji and far ridges
export function buildFuji(scene) {
  const H = 620, R = 1350, RS = 128, HS = 56, r0 = 0.042, K = 3.1;
  const prof = r => (Math.exp(-K * r) - Math.exp(-K)) / (Math.exp(-K * r0) - Math.exp(-K));
  const pos = [], col = [], idx = [];
  const snow = new THREE.Color(0xffffff), rock = new THREE.Color(0x4f6492), low = new THREE.Color(0x6c86b0), haze = new THREE.Color(0xb4c3dc);
  for (let j = 0; j <= HS; j++) {
    const rr = r0 + (1 - r0) * Math.pow(j / HS, 1.25);
    for (let i = 0; i <= RS; i++) {
      const a = i / RS * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const rad = R * rr * (1 + 0.05 * (noise(ca * 2.5 + 5, sa * 2.5 + rr * 3) - 0.5));
      let y = H * prof(rr) - 110 * sm(0.5, 0.88, rr);      // the outer skirt sinks under the foothills
      y += (fbm(ca * 7 + rr * 5, sa * 7 - rr * 3, 4) - 0.5) * H * 0.07 * sm(0.0, 0.25, rr);
      { const cap = H * 0.915; if (y > cap) y = cap - H * 0.014 * noise(ca * 2.2 + 3, sa * 2.2) - (j === 0 ? H * 0.02 : 0); }          // flat crater rim with a few notches
      pos.push(ca * rad, y, sa * rad);
      const line = H * (0.50 + 0.10 * fbm(ca * 4 + 10, sa * 4, 3));
      const streak = (noise(ca * 26, sa * 26) - 0.5) * H * 0.22 + (noise(ca * 60, sa * 60) - 0.5) * H * 0.08;
      C.copy(haze).lerp(low, sm(0, 0.16 * H, y)).lerp(rock, sm(0.14 * H, 0.42 * H, y));
      col.push(C.r, C.g, C.b);
      if (j < HS && i < RS) { const p = j * (RS + 1) + i, q = p + RS + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
    }
  }
  const top = pos.length / 3; pos.push(0, H * 0.94, 0); col.push(0.95, 0.96, 1);
  for (let i = 0; i < RS; i++) idx.push(top, i + 1, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const fm = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x2a3a5c, emissiveIntensity: 0.4, side: THREE.DoubleSide, transparent: true });
  fm.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vLp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLp = position;');
    sh.fragmentShader = `varying vec3 vLp;
      float fh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float fvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(fh(i), fh(i+vec2(1,0)), f.x), mix(fh(i+vec2(0,1)), fh(i+vec2(1,1)), f.x), f.y); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 dr = normalize(vLp.xz + 1e-4); float hN = vLp.y / ${H.toFixed(1)};
        float line = 0.60 + 0.14 * (fvn(dr * 3.5 + 10.) - 0.5);
        float streak = (fvn(dr * 22.) - 0.5) * 0.30 + (fvn(dr * 64.) - 0.5) * 0.14 + (fvn(dr * 170. + 3.) - 0.5) * 0.07 + (fvn(vec2(dr.x * 40., hN * 30.)) - 0.5) * 0.05;
        float sn = smoothstep(-0.008, 0.008, hN - line + streak);
        vec3 snowC = mix(vec3(0.62, 0.70, 0.86), vec3(0.74, 0.76, 0.83), smoothstep(0.5, 0.95, hN + streak * 0.5));
        diffuseColor.rgb = mix(diffuseColor.rgb, snowC, sn);
        diffuseColor.rgb = mix(vec3(0.60, 0.70, 0.85), diffuseColor.rgb, smoothstep(0.05, 0.36, hN));
        diffuseColor.a *= smoothstep(0.015, 0.17, hN); }`);
  };
  const fuji = new THREE.Mesh(g, fm);
  fuji.position.set(-200, -30, -1250);
  scene.add(fuji);

  const ridge = (radius, h0, h1, color, seed) => {
    const p = [], ix = [], seg = 240, a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, a = lerp(a0, a1, t), fade = sm(0, 0.12, t) * sm(1, 0.88, t);
      const h = (h0 + (h1 - h0) * fbm(t * 26 + seed, seed * 3.1, 4) + 30 * noise(t * 90 + seed, 1)) * fade;
      p.push(Math.cos(a) * radius, -30, Math.sin(a) * radius, Math.cos(a) * radius, h, Math.sin(a) * radius);
      if (i < seg) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); rg.setIndex(ix);
    scene.add(new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color, fog: false, side: THREE.DoubleSide })));
  };
  ridge(1180, 70, 210, 0xa9bbd6, 3.3);
  ridge(1000, 40, 150, 0x90a6c6, 7.1);
}

// ---------------------------------------------------------------- rice paddies
export function buildPaddies(scene) {
  const P = W.PADDY;
  const shader = {
    name: 'PaddyWater',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, fogColor: { value: null }, fogDensity: { value: 0 } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
      void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`uniform vec3 color; uniform sampler2D tDiffuse; uniform float uTime; uniform vec3 fogColor; uniform float fogDensity;
      varying vec4 vUv; varying vec3 vW; uniform float uMirror;
      void main(){
        float dist = distance(cameraPosition, vW);
        vec2 rip = vec2(sin(vW.x*0.6 + uTime*1.1) + sin(vW.z*0.8 - uTime*0.9 + vW.x*0.3), cos(vW.z*0.7 + uTime*1.3) + sin(vW.x*0.9 + uTime*0.7));
        vec4 uv = vUv; uv.xy += rip * 0.0016 * uv.w / (1.0 + dist*0.03); uv.x = clamp(uv.x, 0.002 * uv.w, 0.998 * uv.w); uv.y = clamp(uv.y, 0.012 * uv.w, 0.998 * uv.w);
        vec3 refl = mix(vec3(0.62, 0.75, 0.90), texture2DProj(tDiffuse, uv).rgb, uMirror);
        vec3 V = normalize(cameraPosition - vW);
        float fres = 0.22 + 0.78 * pow(1. - max(V.y, 0.), 2.2);
        vec3 c = mix(color, refl, fres);
        float f = 1. - exp(-fogDensity*fogDensity*dist*dist);
        gl_FragColor = vec4(mix(c, fogColor, f), 1.0);
      }`,
  };
  const water = new Reflector(new THREE.PlaneGeometry(P.x1 - P.x0 + 8, P.z1 - P.z0 + 8), { textureWidth: 832, textureHeight: 468, color: 0x2f3d33, shader, multisample: 0, clipBias: 0.02 });
  water.rotation.x = -Math.PI / 2;
  water.position.set((P.x0 + P.x1) / 2, W.WATER_Y, (P.z0 + P.z1) / 2);
  water.material.uniforms.uTime = U.time; water.material.uniforms.fogColor = FOG.color; water.material.uniforms.fogDensity = FOG.density;
  // the reflection is only rendered near the fields; further off the water shows plain sky
  const mirror = water.material.uniforms.uMirror = { value: 1 }, reflect = water.onBeforeRender;
  let live = true;
  const clear = (a, b) => {          // no hill between the lens and this bit of water
    for (let k = 1; k < 8; k++) { const t = k / 8, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (W.height(x, z) > a.y + (b.y - a.y) * t + 0.4) return false; }
    return true;
  };
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), tp = new THREE.Vector3();
  water.onBeforeRender = function (...a) { if (live) { this.getReflectionCamera(a[2]).layers.set(0); reflectLOD(true); reflect.apply(this, a); reflectLOD(false); } };
  water.userData.near = camera => {
    const cam = camera.position, dx = Math.max(P.x0 - cam.x, 0, cam.x - P.x1), dz = Math.max(P.z0 - cam.z, 0, cam.z - P.z1), d = Math.hypot(dx, dz);
    mirror.value = 1 - THREE.MathUtils.smoothstep(d, 70, 120);
    live = mirror.value > 0;
    if (live) {           // is any of the water actually in front of the lens?
      camera.updateMatrixWorld(); pm.copy(camera.projectionMatrix); pm.elements[0] *= 0.85; pm.elements[5] *= 0.85;          // a little wider than the lens
      fr.setFromProjectionMatrix(pm.multiply(camera.matrixWorldInverse));
      live = false;
      for (let k = 0; k < 9 && !live; k++) {          // where the middle, edges and corners of the picture meet the water
        tp.set((k % 3 - 1) * 0.92, ((k / 3 | 0) - 1) * 0.92, 0.5).unproject(camera).sub(cam);
        const t = tp.y < -1e-4 ? (W.WATER_Y - cam.y) / tp.y : -1, x = cam.x + tp.x * t, z = cam.z + tp.z * t;
        live = t > 0 && x > P.x0 - 4 && x < P.x1 + 4 && z > P.z0 - 4 && z < P.z1 + 4;
      }
      for (let i = 0; i <= 14 && !live; i++) for (let j = 0; j <= 14; j++) if (fr.containsPoint(tp.set(P.x0 + (P.x1 - P.x0) * i / 14, W.WATER_Y, P.z0 + (P.z1 - P.z0) * j / 14)) && clear(cam, tp)) { live = true; break; }
    }
    return live;
  };
  scene.add(water);

  // grassy bunds between fields
  const CX = 16, CZ = 16, bunds = [];
  const bundGeo = part(box(1, 1, 1), 0x86994a);
  for (let x = P.x0 + 8; x <= P.x1 - 4; x += CX) bunds.push({ m: mat(x, 0.93, (P.z0 + P.z1) / 2, 0, 0.55, 0.9, P.z1 - P.z0 - 10) });
  for (let z = P.z0 + 6; z <= P.z1 - 4; z += CZ) bunds.push({ m: mat((P.x0 + P.x1) / 2, 0.93, z, 0, P.x1 - P.x0 - 10, 0.9, 0.55) });
  scene.add(instanced(bundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), bunds, { receive: true }));

  // young rice in rows
  const blade = (ry, lean) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.011, 0, 0, 0.011, 0, 0, lean, 0.2, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    return part(g, 0xffffff, mat(0, 0, 0, ry));
  };
  const shootGeo = merged([blade(0, 0.07), blade(2.1, 0.09), blade(4.2, 0.05)]);
  const r = W.rng(11), shoots = [];
  for (let x = P.x0 + 2; x < P.x1 - 2; x += 1.2) {
    const bx = ((x - (P.x0 + 8)) % CX + CX) % CX; if (bx < 0.8 || bx > CX - 0.8) continue;
    for (let z = P.z0 + 2; z < P.z1 - 2; z += 0.6) {
      const bz = ((z - (P.z0 + 6)) % CZ + CZ) % CZ; if (bz < 0.8 || bz > CZ - 0.8) continue;
      const px = x + (r() - 0.5) * 0.06, pz = z + (r() - 0.5) * 0.1;
      if (W.height(px, pz) > 1.12) continue;
      const s = 0.8 + r() * 0.5;
      shoots.push({ m: mat(px, W.WATER_Y - 0.05, pz, r() * 6.28, s), c: new THREE.Color().setHSL(0.27 + r() * 0.05, 0.75, 0.42 + r() * 0.12) });
    }
  }
  const sm2 = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.02, 2.2, 1.5, 0.24);
  scene.add(instanced(shootGeo, fadeFar(sm2, 140), shoots, { far: 140, layer: 1 }));

  // egrets wading in the fields
  const egret = merged([
    part(new THREE.SphereGeometry(0.16, 10, 8), 0xffffff, mat(0, 0.62, 0, 0, 1, 0.75, 1.7)),
    part(new THREE.CylinderGeometry(0.035, 0.06, 0.52, 6), 0xffffff, mat(0, 0.9, 0.23, 0, 1, 1, 1, 0.38)),
    part(new THREE.SphereGeometry(0.075, 8, 6), 0xffffff, mat(0, 1.17, 0.34, 0, 1, 1, 1.35)),
    part(new THREE.ConeGeometry(0.028, 0.26, 5), 0xf2a012, mat(0, 1.16, 0.55, 0, 1, 1, 1, Math.PI / 2)),
    part(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 4), 0x33302c, mat(0.05, 0.28, 0)), part(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 4), 0x33302c, mat(-0.05, 0.28, 0.06)),
  ]);
  const birds = [];
  for (let i = 0; birds.length < 22 && i < 4000; i++) {
    const x = P.x0 + 10 + r() * (P.x1 - P.x0 - 20), z = P.z0 + 10 + r() * (P.z1 - P.z0 - 20), d = W.info(x, z).d;
    if (d < 13 || d > 40 || W.height(x, z) > 1.1) continue;
    birds.push({ m: mat(x, W.WATER_Y - 0.25, z, r() * 6.283, 1.2 + r() * 0.3) });
  }
  scene.add(instanced(egret, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), birds, { cast: true }));
  return water;
}

// ---------------------------------------------------------------- sea furniture: islets, boats, gulls
export function buildSeaLife(scene) {
  const rock = blobGeo(2, 0.35, 4.2, noise);
  const rm = new THREE.MeshStandardMaterial({ color: 0x77726a, roughness: 1 });
  rm.onBeforeCompile = sh => {          // paler ledges and a dark tide line give the rock some form
    sh.vertexShader = 'varying vec3 vRk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRk = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vRk;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= (0.82 + 0.3 * smoothstep(0.35, 0.65, fract(vRk.y * 0.23 + sin(vRk.x * 0.11 + vRk.z * 0.07)))) * mix(0.55, 1.0, smoothstep(0.6, 2.2, vRk.y));'); };
  const gm = new THREE.MeshStandardMaterial({ color: 0x3d7a3c, roughness: 1 });
  const crown = blobGeo(1, 0.3, 7.7, noise), ir = W.rng(77), gms = [0x3d7a3c, 0x4c8a40, 0x2f6b3a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
  for (const [x, z, s] of [[-150, 255, 1], [165, 285, 1.4], [330, 230, 0.8], [-20, 420, 1.8]]) {
    const a = new THREE.Mesh(rock, rm); a.position.set(x, 1, z); a.scale.set(22 * s, 11 * s, 15 * s); a.rotation.y = x;
    const cs = Math.cos(x), sn = Math.sin(x), on = (u, v, k) => [x + 22 * s * u * cs + 15 * s * v * sn, k, z - 22 * s * u * sn + 15 * s * v * cs];
    scene.add(a);
    for (let i = 0; i < 11; i++) {          // a wooded crown of separate trees instead of one green cap
      const u = (ir() - 0.5) * 1.1, v = (ir() - 0.5) * 1.1, k = 1 + 11 * s * Math.sqrt(Math.max(0.2, 1 - u * u - v * v)) * 0.92, c = new THREE.Mesh(crown, gms[i % 3]), q = (3.2 + ir() * 2.4) * s;
      c.position.set(...on(u, v, k + q * 0.25)); c.scale.set(q, q * 0.8, q); c.rotation.y = ir() * 6; scene.add(c);
    }
    for (const [u, v, q] of [[1.15, 0.3, 0.28], [-1.1, -0.5, 0.2], [0.6, 1.2, 0.16]]) {          // outlying stacks
      const c = new THREE.Mesh(rock, rm); c.position.set(...on(u, v, 0)); c.scale.set(22 * s * q, 16 * s * q, 15 * s * q); c.rotation.y = z + u; scene.add(c);
    }
  }
  const boats = [];
  const hull = merged([part(box(1.6, 0.7, 5), 0x7a4a2c, mat(0, 0.2, 0)), part(box(0.12, 6, 0.12), 0x5a3a22, mat(0, 3.2, 0.2))]);
  const sailShape = new THREE.BufferGeometry();
  sailShape.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.9, 0.3, 0, 6.1, 0.2, 0.35, 1.0, -2.6, 0, 1.2, 0.5, 0.3, 1.3, 2.4, 0, 5.2, 0.4], 3));
  sailShape.computeVertexNormals();
  const vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const sm3 = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xfff2dd, emissiveIntensity: 0.15 });
  for (const [x, z, ry] of [[-60, 240, 1.2], [110, 215, 1.9], [230, 330, 0.7], [20, 330, 1.5]]) {
    const b = new THREE.Group(); b.add(new THREE.Mesh(hull, vm), new THREE.Mesh(sailShape, sm3));
    b.position.set(x, 0, z); b.rotation.y = ry; b.scale.setScalar(1.5); b.userData = { x, z, ph: x };
    scene.add(b); boats.push(b);
  }
  // gulls
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.12, 0.75, 0, -0.05], 3)); wing.computeVertexNormals();
  const bm = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const gulls = [];
  const r = W.rng(5);
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(), l = new THREE.Mesh(wing, bm), rr = new THREE.Mesh(wing, bm); rr.scale.x = -1;
    g.add(l, rr); g.scale.setScalar(1.3);
    g.userData = { cx: -80 + r() * 260, cz: 150 + r() * 70, rad: 14 + r() * 26, y: 9 + r() * 14, sp: 0.18 + r() * 0.15, ph: r() * 6.28, l, rr };
    scene.add(g); gulls.push(g);
  }
  return t => {
    for (const b of boats) { b.position.y = Math.sin(t * 0.9 + b.userData.ph) * 0.12; b.rotation.z = Math.sin(t * 0.7 + b.userData.ph) * 0.04; b.position.x = b.userData.x + Math.sin(t * 0.02 + b.userData.ph) * 30; }
    for (const g of gulls) {
      const d = g.userData, a = t * d.sp + d.ph;
      g.position.set(d.cx + Math.cos(a) * d.rad, d.y + Math.sin(a * 1.7) * 1.2, d.cz + Math.sin(a) * d.rad);
      g.rotation.y = -a; const f = Math.sin(t * 6 + d.ph) * 0.5;
      d.l.rotation.z = f; d.rr.rotation.z = -f;
    }
  };
}
