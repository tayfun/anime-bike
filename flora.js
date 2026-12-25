// Cherry trees, bamboo, forest, flowers, grass and falling petals.
import * as THREE from 'three';
import * as W from './world.js';
import { U, mat, part, merged, cyl, instanced, canvasTex, sway, blobGeo, taperTube, mottle, fadeFar } from './kit.js';
import { FOG } from './scenery.js';

const { lerp, sm, fbm, noise, ZONES } = W;
const V = new THREE.Vector3();
const col = (h, s, l) => new THREE.Color().setHSL(h, s, l);

// broadleaf and conifer crowns become open shells of painted leaves (foliage is told from bark by its green vertex colour)
let leafTex;
function leafy(material) {
  leafTex ??= (() => {
    const t = canvasTex(256, 256, (g, w) => {
      const q = W.rng(91);
      for (let i = 0; i < 230; i++) {
        const x = q() * w, y = q() * w, a = q() * 6.283, L = 11 + q() * 7, B = 4.5 + q() * 2.5, v = 150 + q() * 105 | 0;
        for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) {
          g.save(); g.translate(x + ox, y + oy); g.rotate(a);
          g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -B * 1.6, L, 0); g.quadraticCurveTo(0, B * 1.6, -L, 0); g.fill();
          g.strokeStyle = `rgba(0,0,0,.22)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-L * 0.8, 0); g.lineTo(L * 0.8, 0); g.stroke(); g.restore();
        }
      }
    });
    const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.needsUpdate = true; return c;
  })();
  const base = material.onBeforeCompile;
  material.onBeforeCompile = sh => {
    base(sh); sh.uniforms.uLeaf = { value: leafTex };
    sh.fragmentShader = 'uniform sampler2D uLeaf;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (vColor.g > vColor.r * 1.12) { vec3 q = vWp * 0.62;
        vec3 vn = normalize(vNormal), wn = abs(inverseTransformDirection(vn, viewMatrix));
        vec2 st = wn.z > wn.x && wn.z > wn.y ? q.xy : (wn.x > wn.y ? q.zy + 0.4 : q.xz + 0.7);
        vec4 sp = texture2D(uLeaf, st), s2 = texture2D(uLeaf, st * 1.31 + 0.31), s3 = texture2D(uLeaf, st * 0.77 + 0.63);
        sp = s2.a > sp.a ? s2 : sp; sp = s3.a > sp.a ? s3 : sp;
        float lf = smoothstep(0.4, 0.6, sp.a);
        if (lf < 0.5 && abs(dot(vn, normalize(vViewPosition))) < 0.24) discard;          // leaves break up the outline; the body of the crown stays solid
        diffuseColor.rgb *= mix(0.72, 0.8 + 0.3 * sp.r, lf); }`);
  };
  material.customProgramCacheKey = () => 'leafy2';
  return material;
}

// ---------------------------------------------------------------- cherry trees
function sakuraVariant(seed) {
  const r = W.rng(seed), parts = [], blobs = [], BARK = 0x4d3730;
  const lx = (r() - 0.5) * 0.9, lz = (r() - 0.5) * 0.9, sy = 2.3 + r() * 0.5;
  parts.push(taperTube([[0, -0.4, 0], [lx * 0.5 + 0.12, 0.8, lz * 0.1], [lx * 0.6, 1.6, lz * 0.9 - 0.1], [lx, sy, lz]], 0.4, 0.24, BARK, 10));
  parts.push(part(new THREE.SphereGeometry(0.28, 10, 8), BARK, mat(lx, sy - 0.02, lz, 0, 1, 0.9, 1)));      // knuckle where the limbs fork
  const puff = (x, y, z, s) => { blobs.push([x + (r() - 0.5) * 0.5, y + (r() - 0.5) * 0.4, z + (r() - 0.5) * 0.5, s * 0.68]); for (let k = 0; k < 3; k++) blobs.push([x + (r() - 0.5) * 1.8, y + (r() - 0.35) * 1.1, z + (r() - 0.5) * 1.8, s * (0.36 + r() * 0.16)]); };
  const nb = 5 + (r() * 2 | 0);
  for (let i = 0; i < nb; i++) {
    const a = i / nb * 6.283 + r() * 0.7, rad = 2.9 + r() * 1.7, top = 4.4 + r() * 2.0;
    const ex = lx + Math.cos(a) * rad, ez = lz + Math.sin(a) * rad;
    const mx = lx + Math.cos(a) * rad * 0.5, mz = lz + Math.sin(a) * rad * 0.5, my = lerp(sy, top, 0.62);
    let lastMid;
    { const cv = new THREE.CatmullRomCurve3([[lx, sy - 0.05, lz], [lx + Math.cos(a) * rad * 0.2, sy + 0.5, lz + Math.sin(a) * rad * 0.2], lastMid = [mx + (r() - 0.5) * 0.45, my + (r() - 0.5) * 0.3, mz + (r() - 0.5) * 0.45], [ex, top, ez]].map(q => new THREE.Vector3(...q)));
      for (const [f, da] of [[0.5, 0.75], [0.66, -0.7], [0.8, 0.6]]) {          // forks that leave the limb and climb into the blossom
        const b = cv.getPointAt(f), a2 = a + da * (0.8 + r() * 0.5), L = 0.9 + r() * 0.8;
        parts.push(taperTube([[b.x, b.y, b.z], [b.x + Math.cos(a2) * L * 0.5, b.y + L * 0.45, b.z + Math.sin(a2) * L * 0.5], [b.x + Math.cos(a2) * L, b.y + L * 0.7, b.z + Math.sin(a2) * L]], 0.05 * (1.25 - f), 0.008, BARK, 5, 0.8));
      } }
    parts.push(taperTube([[lx, sy - 0.05, lz], [lx + Math.cos(a) * rad * 0.2, sy + 0.5, lz + Math.sin(a) * rad * 0.2], lastMid, [ex, top, ez]], 0.2, 0.012, BARK, 12, 0.3));
    blobs.push([ex, top, ez, 1.15]);
    for (const f of [0.6, 0.78, 0.92, 1.0]) puff(lerp(lx, ex, f), lerp(sy, top, Math.sqrt(f)) + 0.45, lerp(lz, ez, f), 0.9 + r() * 0.5);
    for (const da of [-0.55, 0.6]) {          // side branches
      const a2 = a + da * (0.8 + r() * 0.5), r2 = rad * (0.75 + r() * 0.35), t2 = top + (r() - 0.3) * 1.3;
      const sx = lx + Math.cos(a2) * r2, sz = lz + Math.sin(a2) * r2;
      blobs.push([sx, t2, sz, 1.0]);
      puff(sx, t2 + 0.1, sz, 0.85 + r() * 0.45); puff(lerp(mx, sx, 0.55), lerp(my, t2, 0.75) + 0.05, lerp(mz, sz, 0.55), 0.75 + r() * 0.4);
    }
  }
  for (let i = 0; i < 4; i++) puff(lx + (r() - 0.5) * 2.4, 6.3 + r() * 1.0, lz + (r() - 0.5) * 2.4, 1.0 + r() * 0.5);
  return { trunk: merged(parts), blobs };
}

export function buildSakura(scene) {
  const variants = [sakuraVariant(1), sakuraVariant(2), sakuraVariant(3)];
  const r = W.rng(77), trees = [[], [], []], blobs = [], fluff = [], p = new THREE.Vector3();
  const pinks = [0xffd3e2, 0xffc2d8, 0xfbb0cc, 0xffeef3, 0xf59fc0, 0xfff6f8, 0xf7b6cf];
  const add = (x, z, s) => {
    const y = W.height(x, z) - 0.05, ry = r() * 6.283, v = r() * 3 | 0;
    trees[v].push({ m: mat(x, y, z, ry, s) });
    const cr = Math.cos(ry), sr = Math.sin(ry);
    for (const b of variants[v].blobs) {
      const bx = x + (b[0] * cr + b[2] * sr) * s, bz = z + (-b[0] * sr + b[2] * cr) * s, by = y + b[1] * s, br = b[3] * s;
      const c = new THREE.Color(pinks[r() * pinks.length | 0]);
      blobs.push({ m: mat(bx, by, bz, r() * 6.283, br * 0.74, br * 0.6, br * 0.74, r() * 3, r() * 3), c: c.clone().multiplyScalar(0.9) });
      for (let k = 0, nk = br > 0.8 ? 26 : 11; k < nk; k++) {
        const th = r() * 6.283, ph = Math.acos(2 * r() - 1), rr = br * (0.7 + r() * 0.38);
        fluff.push({ m: mat(bx + Math.sin(ph) * Math.cos(th) * rr, by + Math.cos(ph) * rr * 0.74, bz + Math.sin(ph) * Math.sin(th) * rr, r() * 6.283, 0.75 + r() * 0.75, undefined, undefined, r() * 3, r() * 3), c: c.clone().lerp(new THREE.Color(r() < 0.5 ? 0xffffff : 0xff9cc0), 0.15 + r() * 0.35) });
      }
    }
  };
  // the avenue: two tight rows, a looser third row on the inland side
  const [s0, s1] = ZONES.sakura;
  for (let u = s0 - 0.012; u < s1 + 0.006; u += 7.0 / W.LEN) {
    for (const side of [-1, 1]) { W.roadPoint(u + (r() - 0.5) * 0.002, side * (side > 0 && u > 0.262 && u < 0.318 ? 9.5 + r() : 4.7 + r() * 0.9), p); add(p.x, p.z, 0.95 + r() * 0.3); }          // one row steps back where the camera rides alongside
    if (r() < 0.45) { W.roadPoint(u, -(12 + r() * 7), p); add(p.x, p.z, 0.9 + r() * 0.5); }
  }
  // a small grove in the coast meadow below Fuji
  for (const [u, off] of [[0.843, -20], [0.847, -30], [0.851, -17], [0.873, -30], [0.877, -18], [0.881, -27], [0.885, -19]]) { W.roadPoint(u, off, p); add(p.x, p.z, 0.85 + r() * 0.35); }
  // temple grounds, coast and paddies get a few
  for (const [x, z] of [[-168, 20], [-176, 2], [-166, 70], [-146, 16], [-130, 68], [-205, 72], [-208, 14], [-112, 54], [-138, 30], [-128, 22], [-196, 18],
    [-96, 84], [-30, 98], [44, 95], [70, 99], [112, 98], [171, -52], [108, -30], [99, -16], [210, 36], [220, 24], [198, -52], [90, 46], [56, 126], [69, 126]]) add(x, z, 0.9 + r() * 0.4);

  const tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  // limbs are drawn as if a little nearer, so they stay clean dark lines over the blossom instead of being nibbled by it
  tm.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { float pull = 1.7 * smoothstep(1.6, 3.0, position.y);
      vec4 pq = projectionMatrix * vec4(mvPosition.xyz - normalize(mvPosition.xyz) * pull, 1.0);
      gl_Position.z = pq.z / pq.w * gl_Position.w; }`); };
  { const b0 = tm.onBeforeCompile; tm.onBeforeCompile = sh => { b0(sh);
    sh.vertexShader = 'varying vec3 vBk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBk = position;');
    sh.fragmentShader = 'varying vec3 vBk;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float band = smoothstep(0.5, 0.62, fract(vBk.y * 3.7 + 0.3 * sin(vBk.x * 8.0 + vBk.z * 6.0))) * smoothstep(1.0, 0.86, fract(vBk.y * 3.7 + 0.3 * sin(vBk.x * 8.0 + vBk.z * 6.0)));
        diffuseColor.rgb *= mix(0.99, 1.04, band); }`); }; }
  tm.customProgramCacheKey = () => 'sakuraLimb2';
  variants.forEach((v, i) => scene.add(instanced(v.trunk, tm, trees[i], { cast: true })));
  // sprays of five-petalled blossom painted once and scattered over the canopy
  const sprayTex = canvasTex(256, 256, (g, w) => {
    const q = W.rng(5);
    const flower = (x, y, s, rot) => {
      for (let i = 0; i < 5; i++) {
        const a = rot + i * 1.2566; g.save(); g.translate(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5); g.rotate(a);
        const gr = g.createRadialGradient(-s * 0.35, 0, 0, 0, 0, s * 0.6); gr.addColorStop(0, '#f39dbd'); gr.addColorStop(0.55, '#ffdbe7'); gr.addColorStop(1, '#fff6f9');
        g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, s * 0.52, s * 0.37, 0, 0, 6.283); g.fill(); g.restore();
      }
      g.fillStyle = '#d95f8b'; g.beginPath(); g.arc(x, y, s * 0.13, 0, 6.283); g.fill();
    };
    for (let i = 0; i < 10; i++) { const a = i / 9 * 6.283 + q(), d = i ? 50 + q() * 30 : 0; flower(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, 26 + q() * 9, q() * 6.283); }
  });
  const bm = mottle(new THREE.MeshStandardMaterial({ roughness: 1, emissive: 0xff8fb5, emissiveIntensity: 0.12 }), 15, 0.78, 1.12);
  const bg = blobGeo(1, 0.55, 1.3, noise), bp = bg.attributes.position, bc = new Float32Array(bp.count * 3);
  for (let i = 0; i < bp.count; i++) {       // deeper rose underneath, pale on top
    const t = sm(-0.9, 0.7, bp.getY(i)) * (0.8 + 0.2 * noise(bp.getX(i) * 4, bp.getZ(i) * 4));
    bc[i * 3] = lerp(0.80, 0.97, t); bc[i * 3 + 1] = lerp(0.40, 0.68, t); bc[i * 3 + 2] = lerp(0.54, 0.78, t);
  }
  bg.setAttribute('color', new THREE.BufferAttribute(bc, 3)); bm.vertexColors = true;
  const bgLow = blobGeo(0, 0.55, 1.3, noise);
  { const lp = bgLow.attributes.position, lc = new Float32Array(lp.count * 3);
    for (let i = 0; i < lp.count; i++) { const t = sm(-0.9, 0.7, lp.getY(i)); lc[i * 3] = lerp(0.80, 0.97, t); lc[i * 3 + 1] = lerp(0.40, 0.68, t); lc[i * 3 + 2] = lerp(0.54, 0.78, t); }
    bgLow.setAttribute('color', new THREE.BufferAttribute(lc, 3)); }
  { // the canopy cores carry the same painted blossom, so nothing smooth shows between the sprays
    const coreTex = sprayTex.clone(); coreTex.wrapS = coreTex.wrapT = THREE.RepeatWrapping; coreTex.needsUpdate = true;
    const base = bm.onBeforeCompile;
    bm.onBeforeCompile = sh => {
      base(sh); sh.uniforms.uSpray = { value: coreTex };
      sh.fragmentShader = 'uniform sampler2D uSpray;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vWp * 0.8;                                             // each core is an open shell of flowers, never a solid ball
        vec3 wn = abs(inverseTransformDirection(normalize(vNormal), viewMatrix));
        vec2 st = wn.z > wn.x && wn.z > wn.y ? q.xy : (wn.x > wn.y ? q.zy + 0.4 : q.xz + 0.7);
        vec4 sp = texture2D(uSpray, st), s2 = texture2D(uSpray, st * 1.37 + 0.31), s3 = texture2D(uSpray, st * 0.73 + 0.63);
        sp = s2.a > sp.a ? s2 : sp; sp = s3.a > sp.a ? s3 : sp;
        if (sp.a < 0.5) discard;
        diffuseColor.rgb = sp.rgb * (0.55 + 0.6 * diffuseColor.rgb) * (gl_FrontFacing ? 1.0 : 0.74); }`);
    };
    bm.customProgramCacheKey = () => 'sakuraCore';
  }
  scene.add(instanced(bg, bm, blobs, { cast: true, receive: true, lod: { geo: bgLow, at: 75 } }));
  const fm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: sprayTex, alphaTest: 0.5, emissive: 0xff9fc0, emissiveIntensity: 0.18 });
  const petal = new THREE.CircleGeometry(0.08, 6); petal.scale(1, 0.7, 1);
  const card = merged([new THREE.PlaneGeometry(1, 1), new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2)]);
  // every other blossom card thins out with distance; the rest carry the canopy's outline
  scene.add(instanced(card, fm, fluff.filter((f, i) => i % 2 === 0)));
  scene.add(instanced(card, fadeFar(fm.clone(), 95), fluff.filter((f, i) => i % 2 === 1), { far: 95, layer: 1 }));

  // petals on the ground
  const ground = [];
  for (let i = 0; i < 18000; i++) {
    const u = lerp(s0 - 0.012, s1 + 0.008, r()), off = (r() - 0.5) * 2 * (r() < 0.6 ? 2.0 : 7.5);
    W.roadPoint(u, off, p);
    const y = Math.abs(off) < 1.7 ? p.y + 0.035 : W.height(p.x, p.z) + 0.04;
    ground.push({ m: mat(p.x, y, p.z, r() * 6.283, 0.3 + r() * 0.3, undefined, undefined, -Math.PI / 2 + (r() - 0.5) * 0.2), c: new THREE.Color(pinks[r() * 4 | 0]) });
  }
  scene.add(instanced(petal, fadeFar(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xffd9e6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 100), ground, { far: 100, layer: 1 }));

  // petals in the air
  const n = 9000, base = new Float32Array(n * 3), rnd = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const temple = i > n * 0.86, coast = i > n * 0.95;
    const u = coast ? lerp(0.9, 1.02, r()) : temple ? lerp(ZONES.temple[0] + 0.03, ZONES.temple[1], r()) : lerp(s0 - 0.015, s1 + 0.008, r());
    W.roadPoint(u, (r() - 0.5) * (temple ? 40 : 22), p);
    base[i * 3] = p.x; base[i * 3 + 1] = p.y; base[i * 3 + 2] = p.z;
    rnd[i * 4] = r(); rnd[i * 4 + 1] = r(); rnd[i * 4 + 2] = r(); rnd[i * 4 + 3] = r();
  }
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(0.075, 0.06));
  g.instanceCount = n;
  g.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
  g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
  const pm = new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, fogColor: FOG.color, fogDensity: FOG.density }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec3 aBase; attribute vec4 aRnd; uniform float uTime; varying float vT; varying float vR; varying float vD; varying vec2 vP;
      void main(){ vP = uv - 0.5;
        float t = fract(uTime * (0.05 + 0.05*aRnd.x) + aRnd.y);
        vec3 p = aBase; p.y += (3.0 + 7.0*aRnd.z) * (1. - t) + 0.05;
        p.x += sin(uTime*0.9 + aRnd.w*40.)*0.7 + (t - 0.5)*3.0;
        p.z += cos(uTime*0.7 + aRnd.w*31.)*0.7;
        float a = uTime*(2. + 3.*aRnd.x) + aRnd.w*60., b = a*0.63 + aRnd.y*9.;
        vec3 q = position;
        q = vec3(q.x*cos(a) - q.y*sin(a), q.x*sin(a) + q.y*cos(a), 0.);
        q = vec3(q.x, q.y*cos(b), q.y*sin(b));
        vec4 mv = viewMatrix * vec4(p + q, 1.0);
        vT = smoothstep(0., .04, t) * (1. - smoothstep(.97, 1., t)); vR = aRnd.w; vD = -mv.z;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`uniform vec3 fogColor; uniform float fogDensity; varying float vT; varying float vR; varying float vD; varying vec2 vP;
      void main(){ if (vT < 0.5 || vD < 3.4 || dot(vP, vP) > 0.23) discard;
        vec3 c = mix(vec3(1.0, 0.50, 0.68), vec3(1.0, 0.80, 0.87), vR);
        float f = 1. - exp(-fogDensity*fogDensity*vD*vD);
        gl_FragColor = vec4(mix(c, fogColor, f), 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, pm); mesh.frustumCulled = false;
  scene.add(mesh);
}

// ---------------------------------------------------------------- bamboo grove
export function buildBamboo(scene) {
  const r = W.rng(31), p = new THREE.Vector3(), [b0, b1] = ZONES.bamboo;
  const stalks = [], leaves = [], leavesNear = [];
  const leafGeo = (() => {
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.11, 0, 0.5, 0, 0, 1.25, 0, 0, 0, 0, 0, 1.25, -0.11, 0, 0.5], 3));
      g.computeVertexNormals();
      parts.push(part(g, i % 2 ? 0x9fcf55 : 0x7fb743, mat(0, 0, 0, i / 7 * 6.283 + r(), 1, 1, 1, 0.35 + r() * 0.5)));
    }
    return merged(parts);
  })();
  const greens = [0x7fae4a, 0x93b55a, 0x6a9a3c, 0xa3b860, 0x5f9440];
  const place = (x, z) => {
    const y = W.height(x, z) - 0.1, h = 11 + r() * 7, th = 0.8 + r() * 0.7;
    const tx = (r() - 0.5) * 0.14, tz = (r() - 0.5) * 0.14;
    stalks.push({ m: mat(x, y, z, r() * 6.283, th, h, th, tx, tz), c: new THREE.Color(greens[r() * greens.length | 0]) });
    const nl = 11 + (r() * 5 | 0);
    for (let k = 0; k < nl; k++) {
      const f = 0.45 + 0.55 * (k / nl) + r() * 0.05, a = r() * 6.283, o = 0.25 + r() * 0.5, s = 0.6 + r() * 0.6 + f * 0.4;
      (W.info(x, z).d < 8 ? leavesNear : leaves).push({ m: mat(x + tz * h * f + Math.cos(a) * o, y + h * f, z - tx * h * f + Math.sin(a) * o, r() * 6.283, s), c: col(0.24 + r() * 0.06, 0.55, 0.42 + r() * 0.16) });
    }
  };
  for (let i = 0; i < 2600; i++) {
    const u = lerp(b0 - 0.004, b1 + 0.004, r()), side = r() < 0.5 ? -1 : 1;
    const off = 3.4 + Math.pow(r(), 1.6) * 30;
    W.roadPoint(u, side * off, p);
    const inf = W.info(p.x, p.z);
    if (inf.d < 3.2) continue;
    place(p.x, p.z);
  }
  const stalkGeo = new THREE.CylinderGeometry(0.075, 0.115, 1, 6, 6, true).translate(0, 0.5, 0);
  const tex = canvasTex(8, 512, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { const y = h - i * h / 16; c.fillStyle = 'rgba(40,60,20,.6)'; c.fillRect(0, y - 1.5, w, 1.5); c.fillStyle = 'rgba(255,255,225,.55)'; c.fillRect(0, y - 4.5, w, 3); }
  });
  const sMat = sway(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }), 0.035, 0.9, 2, 1);
  { const near = [], far = []; for (const k of stalks) { p.setFromMatrixPosition(k.m); (W.info(p.x, p.z).d < 7 ? near : far).push(k); }          // deep in the grove the floor is in even shade
    scene.add(instanced(stalkGeo, sMat, near, { cast: true, receive: true })); scene.add(instanced(stalkGeo, sMat, far, { receive: true })); }
  const mkLeaf = () => sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x3d6a1c, emissiveIntensity: 0.35 }), 0.12, 1.4, 1, 1), lMat = mkLeaf();
  scene.add(instanced(leafGeo, lMat, leaves.filter((l, i) => i % 2 === 0)));
  scene.add(instanced(leafGeo, fadeFar(mkLeaf(), 150), leaves.filter((l, i) => i % 2 === 1), { far: 150, layer: 1 }));
  scene.add(instanced(leafGeo, lMat, leavesNear, { cast: true }));

  // low cane fence on both sides of the path: posts with two rails
  const cane = new THREE.MeshStandardMaterial({ color: 0xc8a866, roughness: 0.7 }), posts = [];
  for (const side of [-1, 1]) {
    const pts = [];
    for (let u = b0 + 0.004; u < b1 - 0.004; u += 1.3 / W.LEN) {
      W.roadPoint(u, side * 2.5, p); pts.push(p.clone());
      posts.push({ m: mat(p.x, p.y + 0.3, p.z, r() * 6.283, 1, 1, 1, (r() - 0.5) * 0.08, (r() - 0.5) * 0.08), c: col(0.1, 0.45, 0.5 + r() * 0.15) });
    }
    for (const [y, rad] of [[0.34, 0.03], [0.66, 0.035]]) {
      const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(q.x, q.y + y, q.z))), pts.length * 2, rad, 5), cane);
      rail.castShadow = rail.receiveShadow = true; scene.add(rail);
    }
  }
  scene.add(instanced(new THREE.CylinderGeometry(0.04, 0.045, 0.95, 6), new THREE.MeshStandardMaterial({ roughness: 0.7 }), posts, { cast: true, receive: true }));

  // shafts of light through the canopy
  const rayTex = canvasTex(64, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const v = c.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.25, 'rgba(0,0,0,0)'); v.addColorStop(0.7, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)');
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = v; c.fillRect(0, 0, w, h);
  });
  const rm = new THREE.MeshBasicMaterial({ map: rayTex, color: 0xfff2c0, transparent: true, opacity: 0.065, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const X = new THREE.Vector3().crossVectors(W.SUN, new THREE.Vector3(0, 1, 0)).normalize(), Z = new THREE.Vector3().crossVectors(X, W.SUN);
  const basis = new THREE.Matrix4().makeBasis(X, W.SUN, Z);
  for (let i = 0; i < 26; i++) {
    const u = lerp(b0 + 0.01, b1 - 0.01, (i + r()) / 26);
    W.roadPoint(u, (r() - 0.5) * 9, p);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5 + r() * 4, 26), rm);
    m.quaternion.setFromRotationMatrix(basis); m.rotateY(r() * 3.14);
    m.position.copy(p).addScaledVector(W.SUN, 9); m.renderOrder = 5;
    scene.add(m);
  }
}

// ---------------------------------------------------------------- seaside pines
export function buildPines(scene) {
  const r = W.rng(57), p = new THREE.Vector3(), pad = blobGeo(2, 0.3, 9.4, noise);
  const variant = seed => {
    const q = W.rng(seed), parts = [], lx = (q() - 0.5) * 2.4, lz = (q() - 0.5) * 2.4;
    const pts = [[0, -0.3, 0], [lx * 0.25, 1.6, lz * 0.25], [lx * 0.8, 3.4, lz * 0.8], [lx, 5.2, lz]];
    parts.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a => new THREE.Vector3(...a))), 10, 0.2, 6), 0x5b4234));
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4 + q(), rad = i < 9 ? 0.8 + q() * 1.9 : 0, y = 3.5 + (i % 4) * 0.7 + q() * 0.4, s = 1.0 + q() * 0.7;
      const bx = lx * (y / 5.2) + Math.cos(a) * rad, bz = lz * (y / 5.2) + Math.sin(a) * rad;
      if (rad > 0.3) parts.push(part(new THREE.CylinderGeometry(0.05, 0.09, rad * 0.8, 5), 0x5b4234, mat(lerp(lx * y / 5.2, bx, 0.42), y - 0.3, lerp(lz * y / 5.2, bz, 0.42), -a, 1, 1, 1, 0, Math.PI / 2 - 0.3)));
      parts.push(part(pad, [0x3f7d48, 0x4f9455, 0x387443][i % 3], mat(bx, y, bz, a, s, s * 0.72, s)));
    }
    return merged(parts);
  };
  const lists = [[], [], []], [c0] = ZONES.coast;
  for (let u = c0 + 0.004; u < 1.0; u += 9 / W.LEN) for (const side of [-1, 1]) {
    if (r() < (side > 0 ? 0.55 : 0.35)) continue;
    if (side < 0 && u > 0.838 && u < 0.89) continue;
    if (side > 0 && u > 0.742 && u < 0.778) continue;           // and the first sight of the sea torii            // keep the inland view of Fuji open here
    W.roadPoint(u + (r() - 0.5) * 0.004, side * (side > 0 ? 5.5 + r() * 9 : 6 + r() * 20), p);
    const h = W.height(p.x, p.z); if (h < 1.3) continue;
    const s = 0.9 + r() * 0.6;
    lists[r() * 3 | 0].push({ m: mat(p.x, h, p.z, r() * 6.283, s) });
  }
  const m = leafy(mottle(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 1.6, 0.86, 1.1));
  lists.forEach((l, i) => scene.add(instanced(variant(20 + i), m, l, { cast: true, receive: true })));
  // rocks along the waterline
  const rocks = [];
  for (let i = 0; i < 520; i++) {
    W.roadPoint(lerp(c0 + 0.01, 0.985, r()), 4.5 + r() * 16, p);
    const h = W.height(p.x, p.z); if (h > 0.9 || h < -1.2) continue;
    const s = 0.3 + Math.pow(r(), 2) * 1.3;
    rocks.push({ m: mat(p.x, h + s * 0.15, p.z, r() * 6.283, s, s * (0.5 + r() * 0.4), s * (0.7 + r() * 0.5)), c: col(0.08, 0.06, 0.32 + r() * 0.22) });
  }
  scene.add(instanced(blobGeo(1, 0.35, 3.3, noise), new THREE.MeshStandardMaterial({ roughness: 1 }), rocks, { cast: true, receive: true }));
}

// ---------------------------------------------------------------- forest
export function buildForest(scene) {
  const r = W.rng(404);
  const conifer = merged([
    part(cyl(0.11, 0.2, 1.9, 6), 0x7a5f4a, mat(0, 0.9, 0)),
    part(blobGeo(1, 0.22, 4.4, noise), 0x2f6b3a, mat(0, 2.5, 0, 0, 1.75, 1.25, 1.75)),
    part(blobGeo(1, 0.22, 7.7, noise), 0x377541, mat(0.1, 3.9, 0, 1, 1.35, 1.25, 1.35)),
    part(blobGeo(1, 0.22, 2.9, noise), 0x418249, mat(0, 5.2, 0.1, 2, 0.95, 1.3, 0.95)),
    part(new THREE.ConeGeometry(0.5, 1.5, 6), 0x4a8c50, mat(0, 6.5, 0)),
  ]);
  const b1 = blobGeo(2, 0.25, 2.2, noise), b2 = blobGeo(2, 0.25, 6.1, noise);
  const BK = 0x7d6450;
  const broad = merged([          // a forked trunk whose limbs reach up into a layered crown
    taperTube([[0, -0.3, 0], [0.07, 1.3, 0.04], [0, 2.7, 0]], 0.27, 0.16, BK, 6),
    taperTube([[0, 2.3, 0], [0.6, 3.3, 0.2], [1.1, 4.5, 0.4]], 0.13, 0.04, BK, 5),
    taperTube([[0, 2.1, 0], [-0.55, 2.8, -0.35], [-1.0, 3.6, -0.6]], 0.12, 0.04, BK, 5),
    taperTube([[0, 2.6, 0], [0.02, 3.8, -0.3], [0.1, 5.2, -0.5]], 0.14, 0.04, BK, 5),
    part(b1, 0x5a9a3e, mat(0, 4.0, 0, 0, 2.0, 1.45, 2.0)), part(b2, 0x6fae45, mat(1.15, 4.9, 0.4, 1, 1.5, 1.2, 1.5)),
    part(b2, 0x4c8a3a, mat(-1.05, 3.7, -0.6, 2, 1.55, 1.15, 1.55)), part(b1, 0x7ab84c, mat(0.1, 5.6, -0.5, 3, 1.3, 1.05, 1.3)),
    part(b2, 0x5f9f40, mat(0.8, 3.75, -1.0, 4, 1.1, 0.85, 1.1)),
  ]);
  const near = [[], []], far = [[], []];
  const tryAdd = (x, z, dens) => {
    if (fbm(x * 0.02 + 40, z * 0.02, 3) < dens) return;
    const h = W.height(x, z);
    if (h < 2.0 || W.paddyMask(x, z) > 0.05 || W.shoreParam(x, z) > 100) return;
    const i = W.info(x, z);
    if (i.d < 8) return;
    if (i.d < 36 && W.inZone(i.u, ZONES.bamboo, 0.008)) return;
    if (i.d < 46 && i.side > 0 && W.inZone(i.u, ZONES.sakura, 0.012)) return;      // keep the flower field open
    if (i.d < 20 && W.inZone(i.u, ZONES.sakura, 0.012)) return;
    if (i.d < 34 && i.u > ZONES.temple[0] + 0.035 && i.u < ZONES.temple[1]) return;     // open temple grounds
    if (i.d < 30 && i.side > 0 && W.inZone(i.u, ZONES.coast, 0.02)) return;        // keep the sea view open
    if (x > -20 && x < 80 && z > 35 && z < 110) return;                              // Fuji view from the sea wall
    for (const p of W.PADS) if (Math.hypot(x - p.x, z - p.z) < p.r + 4) return;
    const k = (h > 14 ? r() < 0.75 : r() < 0.3) ? 0 : 1, s = 1.1 + r() * 1.3 + sm(40, 400, i.d) * 0.6;
    const c = col(0.26 + r() * 0.08, 0.2, 0.75 + r() * 0.25);
    (i.d < 34 ? near : far)[k].push({ m: mat(x, h - 0.2, z, r() * 6.283, s, s * (0.9 + r() * 0.4), s), c });
  };
  for (let i = 0; i < 16000; i++) tryAdd(-340 + r() * 680, -330 + r() * 480, 0.47);
  for (let i = 0; i < 6000; i++) tryAdd(-800 + r() * 1600, -800 + r() * 920, 0.5);
  const mk = () => mottle(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 1.6, 0.86, 1.1), m = leafy(mk()), mLeaf = m;          // one leaf-painted style for every tree
  const c1 = blobGeo(1, 0.25, 2.2, noise), c2 = blobGeo(1, 0.25, 6.1, noise);
  const broadFar = merged([
    part(cyl(0.2, 0.3, 2.4, 5), 0x4c3828, mat(0, 1.2, 0)),
    part(c1, 0x5a9a3e, mat(0, 3.6, 0, 0, 2.1, 1.7, 2.1)), part(c2, 0x6fae45, mat(1.1, 4.4, 0.4, 1, 1.5, 1.3, 1.5)),
    part(c2, 0x4c8a3a, mat(-1.0, 3.2, -0.6, 2, 1.6, 1.3, 1.6)), part(c1, 0x7ab84c, mat(0.1, 5.0, -0.5, 3, 1.3, 1.1, 1.3)),
  ]);
  // lighter crowns for trees a long way off
  const d1 = blobGeo(0, 0.25, 2.2, noise), d2 = blobGeo(0, 0.25, 6.1, noise);
  const broadLow = merged([
    part(cyl(0.2, 0.3, 2.4, 4), 0x4c3828, mat(0, 1.2, 0)),
    part(d1, 0x5a9a3e, mat(0, 3.6, 0, 0, 2.2, 1.8, 2.2)), part(d2, 0x6fae45, mat(1.1, 4.4, 0.4, 1, 1.6, 1.4, 1.6)),
    part(d2, 0x4c8a3a, mat(-1.0, 3.2, -0.6, 2, 1.7, 1.4, 1.7)), part(d1, 0x7ab84c, mat(0.1, 5.0, -0.5, 3, 1.4, 1.2, 1.4)),
  ]);
  const coniferLow = merged([
    part(cyl(0.11, 0.2, 1.9, 4), 0x7a5f4a, mat(0, 0.9, 0)),
    part(new THREE.ConeGeometry(1.85, 2.6, 7), 0x2f6b3a, mat(0, 2.6, 0)),
    part(new THREE.ConeGeometry(1.45, 2.5, 7), 0x377541, mat(0.1, 4.0, 0, 1)),
    part(new THREE.ConeGeometry(1.0, 2.8, 6), 0x418249, mat(0, 5.6, 0.1, 2)),
  ]);
  [conifer, broad].forEach((g, k) => {
    scene.add(instanced(g, mLeaf, near[k], { cast: true, receive: true, lod: k ? { geo: broadFar, at: 110 } : null }));
    scene.add(instanced(k ? broadFar : g, m, far[k], { cell: 96, lod: { geo: k ? broadLow : coniferLow, at: 170 } }));
  });
}

// ---------------------------------------------------------------- grass, wild flowers, rapeseed field
export function buildMeadow(scene) {
  const r = W.rng(909), p = new THREE.Vector3();
  const blade = (ry, lean, h, c) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.016, 0, 0, 0.016, 0, 0, lean, h, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    const o = part(g, c, mat(0, 0, 0, ry)), ca = o.attributes.color.array;
    for (let i = 0; i < 6; i++) ca[i] *= 0.5;      // darker at the base
    return o;
  };
  const tuft = merged([0, 1, 2, 3, 4, 5, 6].map(i => { const g = blade(i * 2.4, ((i * 7) % 5 - 2) * 0.035, 0.14 + ((i * 5) % 4) * 0.035, i % 2 ? 0xe4ffd0 : 0xffffff); g.translate(Math.cos(i * 2.4) * 0.07, 0, Math.sin(i * 2.4) * 0.07); return g; }));
  const grass = [], flowers = [], onPad = (x, z) => W.PADS.some(q => q.h > 2 && Math.hypot(x - q.x, z - q.z) < q.r + 0.5);          // gravel courts stay bare
  for (let i = 0; i < 120000; i++) {
    const u = r(), off = (r() < 0.5 ? -1 : 1) * (1.8 + Math.pow(r(), 1.8) * 9);
    W.roadPoint(u, off, p);
    const h = W.height(p.x, p.z);
    if (h < 1.32 || (off > 0 && W.shoreParam(p.x, p.z) > 117.5) || onPad(p.x, p.z)) continue;
    const s = 0.7 + r() * 1.0;
    grass.push({ m: mat(p.x, h - 0.03, p.z, r() * 6.283, s), c: col(0.22 + r() * 0.09, 0.6, 0.36 + r() * 0.16) });
    if (r() < 0.07) flowers.push({ m: mat(p.x + 0.05, h + 0.2 * s, p.z, r() * 6.283, 0.016 + r() * 0.012), c: new THREE.Color([0xffffff, 0xffe066, 0xff9ec4, 0xc9a6ff][r() * 4 | 0]) });
  }
  // longer, sparser tufts and wildflowers carry the meadow out into the open lawns
  for (let i = 0; i < 60000; i++) {
    const u = r(), off = (r() < 0.5 ? -1 : 1) * (10 + r() * 30);
    if (W.inZone(u, ZONES.bamboo, 0.01)) continue;
    W.roadPoint(u, off, p);
    const h = W.height(p.x, p.z);
    if (h < 1.6 || W.paddyMask(p.x, p.z) > 0.02 || W.shoreParam(p.x, p.z) > 116 || onPad(p.x, p.z) || W.info(p.x, p.z).d < 8 || W.phlox(p.x, p.z, u, -off)) continue;
    const s = 1.2 + r() * 1.3;
    grass.push({ m: mat(p.x, h - 0.03, p.z, r() * 6.283, s), c: col(0.21 + r() * 0.1, 0.55, 0.36 + r() * 0.16) });
    if (r() < 0.09) flowers.push({ m: mat(p.x + 0.05, h + 0.2 * s, p.z, r() * 6.283, 0.022 + r() * 0.016), c: new THREE.Color([0xffffff, 0xffe066, 0xff9ec4, 0xc9a6ff][r() * 4 | 0]) });
  }
  // moss phlox carpets in the meadow below Fuji
  for (let i = 0; i < 26000; i++) {
    const u = lerp(0.832, 0.898, r()), off = -(7 + r() * 27);
    W.roadPoint(u, off, p);
    const k = W.phlox(p.x, p.z, u, -off); if (!k) continue;
    const h = W.height(p.x, p.z), cc = new THREE.Color(W.PHLOX[k - 1]); cc.offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.3) * 0.12);
    { const fs = 0.05 + r() * 0.04; flowers.push({ m: mat(p.x, h + 0.1, p.z, r() * 6.283, fs, 0.16 + r() * 0.1, fs), c: cc }); }
  }
  // dune grass and pebbles on the beach
  const pebbles = [];
  for (let i = 0; i < 26000; i++) {
    const u = lerp(ZONES.coast[0], 1, r()), off = 2.2 + r() * 14;
    W.roadPoint(u, off, p);
    const h = W.height(p.x, p.z), sp = W.shoreParam(p.x, p.z);
    if (sp < 117.5 || h < 0.15 || h > 3.4) continue;
    if (h > 1.3 && r() < 0.3) grass.push({ m: mat(p.x, h - 0.03, p.z, r() * 6.283, 0.9 + r() * 0.9), c: col(0.17 + r() * 0.04, 0.42, 0.5 + r() * 0.12) });
    else if (r() < 0.5) { const s = 0.03 + r() * r() * 0.12; pebbles.push({ m: mat(p.x, h + s * 0.2, p.z, r() * 6.283, s, s * 0.55, s * (0.7 + r() * 0.6)), c: col(0.08 + r() * 0.06, 0.12, 0.42 + r() * 0.4) }); }
  }
  scene.add(instanced(new THREE.IcosahedronGeometry(1, 1), fadeFar(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 80), pebbles, { receive: true, far: 80, layer: 1 }));
  // drifts of meadow flowers on the open lawns by the temples and the coast
  for (let i = 0; i < 520; i++) {
    const u = r() < 0.5 ? lerp(ZONES.temple[0] + 0.03, ZONES.temple[1], r()) : lerp(ZONES.coast[0], 0.995, r());
    W.roadPoint(u, (r() < 0.5 ? -1 : 1) * (4 + r() * 30), p);
    const cx = p.x, cz = p.z, hue = [0xffffff, 0xffe066, 0xff9ec4, 0xc9a6ff, 0xfff2a8][r() * 5 | 0], n = 14 + r() * 26, rad = 1.2 + r() * 2.6;
    for (let k = 0; k < n; k++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d * 0.7, h = W.height(x, z);
      if (h < 1.6 || W.info(x, z).d < 5 || onPad(x, z)) continue;
      flowers.push({ m: mat(x, h + 0.14, z, r() * 6.283, 0.03 + r() * 0.02), c: new THREE.Color(hue) });
    }
  }
  scene.add(instanced(tuft, fadeFar(sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.03, 2.0, 1.5, 0.25), 120), grass, { receive: true, far: 120, layer: 1 }));
  scene.add(instanced(new THREE.IcosahedronGeometry(1, 0), fadeFar(new THREE.MeshLambertMaterial({ emissive: 0x555555 }), 150), flowers, { far: 150, layer: 1 }));

  // nanohana (rapeseed) field between the cherry avenue and Fuji
  const stem = merged([blade(0, 0.05, 0.7, 0x5c9a34), blade(2.1, -0.06, 0.62, 0x6aa63c), blade(4.2, 0.03, 0.75, 0x5c9a34),
    ...[[0.05, 0.72, 0, 0xffd91a, 0.085], [-0.07, 0.62, 0.05, 0xffe75a, 0.075], [0.02, 0.6, -0.08, 0xffc800, 0.07], [0.1, 0.56, 0.07, 0xffe04a, 0.06], [-0.03, 0.5, -0.02, 0xa8c93a, 0.06]].map(([x, y, z, c, s], i) => part(new THREE.OctahedronGeometry(s, 0), c, mat(x, y, z, i, 1, 1.7, 1)))]);
  // seen from far off a stem is two blades and two bigger flower heads
  const stemLow = merged([blade(0.6, 0.05, 0.7, 0x5c9a34), blade(3.4, -0.06, 0.66, 0x6aa63c),
    part(new THREE.TetrahedronGeometry(1), 0xffd91a, mat(0.04, 0.68, 0.02, 0.4, 0.13)), part(new THREE.TetrahedronGeometry(1), 0xffe04a, mat(-0.05, 0.56, -0.03, 1.9, 0.12))]);
  const field = [], [s0, s1] = ZONES.sakura;
  for (let i = 0; i < 44000; i++) {
    const u = lerp(s0 - 0.01, s1 + 0.004, r()), off = 8.5 + r() * 40;
    W.roadPoint(u, off, p);
    const inf = W.info(p.x, p.z);
    if (inf.d < 8 || W.paddyMask(p.x, p.z) > 0.1) continue;
    if (fbm(p.x * 0.03, p.z * 0.03, 2) < 0.3) continue;
    const s = 0.9 + r() * 0.7;
    field.push({ m: mat(p.x, W.height(p.x, p.z) - 0.03, p.z, r() * 6.283, s), c: col(0, 0, 0.82 + r() * 0.18) });
  }
  scene.add(instanced(stem, sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x4a4000, emissiveIntensity: 0.5 }), 0.07, 1.8, 1.5, 0.7), field, { lod: { geo: stemLow, at: 55 } }));
}
