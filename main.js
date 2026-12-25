// Renderer, lighting, camera direction and the ride loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as W from './world.js';
import { U, updateLOD } from './kit.js';
import { FOG, buildTerrain, buildRoad, buildSky, buildSea, buildFuji, buildPaddies, buildSeaLife } from './scenery.js';
import { buildSakura, buildBamboo, buildForest, buildMeadow, buildPines } from './flora.js';
import { buildTemple } from './temple.js';
import { buildRider } from './rider.js';

const { lerp, clamp, sm, ZONES } = W;
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.info.autoReset = false;       // count the whole frame (shadows, mirror, post) for the debug panel
renderer.shadowMap.type = THREE.PCFShadowMap;
// nearest things first, so whatever they hide is rejected by the depth test before it is shaded
renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xffffff, 0.0015);
scene.fog.color = FOG.color.value;
const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.3, 9000);
camera.layers.enable(1);          // layer 1: ground clutter, left out of the paddy mirror

// ---- light
const sun = new THREE.DirectionalLight(0xffdcae, 3.5);
sun.castShadow = true;
sun.shadow.mapSize.set(3072, 3072);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 320 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.07; sun.shadow.radius = 1.0; sun.shadow.blurSamples = 16; sun.shadow.intensity = 0.84;
const hemi = new THREE.HemisphereLight(0xe8ead9, 0xb09a68, 1.35);
scene.add(sun, sun.target, hemi);

// ---- world
const sky = buildSky(scene);
buildTerrain(scene); buildRoad(scene); buildSea(scene); buildFuji(scene);
const paddyWater = buildPaddies(scene);
const seaLife = buildSeaLife(scene);
buildSakura(scene); buildBamboo(scene); buildForest(scene); buildMeadow(scene); buildPines(scene); buildTemple(scene);
const rider = buildRider();
scene.add(rider.root);

{ // soft sky reflections for the metal parts
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.geometry, sky.material));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(envScene, 0, 1, 8000).texture; scene.environmentIntensity = 0.45;
  pm.dispose();
}

// ---- post
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.17, 0.7, 0.95);
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: U.time },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, 1.14);                                   // a little more colour
      c = mix(c, c * vec3(1.03, 1.0, 0.95), 0.6);                  // warm
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.55;             // vignette
      c += (fract(sin(dot(vUv * (uTime + 1.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
      gl_FragColor = vec4(c, 1.0); }`,
}));

let quality = 1;
function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  const pr = Math.min(devicePixelRatio || 1, 1.5) * quality;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  composer.setPixelRatio(pr); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---- camera direction: a shot list per stretch of road
const B = [0, ZONES.sakura[0] - 0.006, ZONES.bamboo[0] - 0.004, ZONES.temple[0], ZONES.coast[0] - 0.004, 1];
// rel: camera rides with her. [back, side(+right), up] -> optional drift to [back, side, up]; look = [ahead, side, up]
const R = (f0, f1, from, look, fov = 42, to = from) => ({ f0, f1, from, to, look, fov });
// fix: camera stands by the road (at fraction `ahead` of the stretch) and pans as she passes
const F = (f0, f1, ahead, side, up, fov = 30) => ({ f0, f1, fixed: [ahead, side, up], fov });
const SHOTS = [
  [ // rice paddies (riding north, Fuji ahead)
    R(0.00, 0.20, [8, 1.4, 2.4], [30, -9, 3.4], 52, [7, 0.2, 2.2]),
    R(0.20, 0.42, [-0.3, 6.8, 1.4], [4.0, -1.5, 2.9], 56, [-1.0, 7.0, 1.4]),
    R(0.42, 0.64, [10.5, 3.6, 4.2], [40, -7, 5.2], 54, [8, 2.5, 3.6]),
    F(0.64, 0.82, 0.66, -9, 0.6, 26),
    R(0.82, 1.00, [-6.5, -1.6, 1.25], [0, 0, 1.2], 38, [-5.5, 1.2, 1.3]),
  ],
  [ // cherry avenue (riding west, Fuji and the flower field on the right)
    R(0.00, 0.20, [6, 0.4, 1.5], [10, 0, 3.4], 46, [5, -0.4, 1.3]),
    R(0.20, 0.42, [-2.2, -3.6, 1.15], [-0.5, 3, 1.3], 46, [-1.2, -3.8, 1.2]),
    F(0.42, 0.60, 0.72, 1.2, 0.8, 22),
    R(0.60, 0.80, [-5, 1.5, 0.55], [0, 0, 1.9], 44, [-4.2, -0.5, 0.6]),
    R(0.80, 1.00, [4.5, -2.6, 1.9], [8, 4, 2.6], 44, [5.5, -1.5, 2.2]),
  ],
  [ // bamboo grove
    R(0.00, 0.34, [7, 0.5, 2.3], [10, 0, 2.9], 50, [6, -0.5, 2.1]),
    R(0.34, 0.66, [-6.5, 1.1, 1.0], [0, 0, 1.7], 46, [-6, -0.8, 1.1]),
    R(0.66, 1.00, [1.2, 0.5, 1.95], [14, -0.5, 2.4], 56, [1.4, 0.5, 1.95]),
  ],
  [ // torii tunnel and temple (riding south)
    R(0.00, 0.22, [5, 0.3, 1.6], [10, 0, 2.6], 48, [4.4, -0.3, 1.5]),
    R(0.22, 0.38, [-7, 0.5, 2.5], [0, 0, 1.25], 40, [-6, -0.5, 2.3]),
    R(0.38, 0.58, [-2, -7.5, 1.3], [1, 14, 4.6], 46, [-4, -7.5, 1.3]),
    R(0.58, 0.77, [-1.0, 6, 1.0], [1, -16, 7.2], 58, [-3, 5.7, 1.0]),
    R(0.77, 1.00, [22, -4, 13], [34, 8, 0], 46, [16, -2, 10]),
  ],
  [ // coast road (riding east, sea on the right)
    R(0.00, 0.14, [7, -1.5, 2.5], [22, 5, 2], 44, [6.5, -0.5, 2.3]),
    R(0.14, 0.30, [-3, -6.5, 1.5], [0.5, 8, 1.2], 42, [-1, -7, 1.5]),
    R(0.30, 0.44, [-5.5, -3.2, 2.1], [-1, 5, 0.6], 42, [-4.5, -3.8, 2.1]),
    R(0.44, 0.50, [-1.0, 6.2, 1.0], [0.5, -40, 8.6], 42, [-2.2, 6.6, 1.0]),
    R(0.50, 0.56, [-2, 19, -1.4], [0, -40, 6.0], 40, [-4, 19, -1.4]),          // from low over the water: sea, shore, rider, Fuji
    R(0.56, 0.66, [5, -5.5, 2.6], [2.5, 9, 0.2], 44, [1, -6, 2.4]),
    F(0.66, 0.80, 0.74, -4, 1.0, 24),
    R(0.80, 1.00, [9, -3, 3.2], [26, 0, 3.5], 44, [7.5, -1, 2.6]),
  ],
];
function findShot(u) {
  let k = 0; while (k < 4 && u >= B[k + 1]) k++;
  const f = (u - B[k]) / (B[k + 1] - B[k]);
  const s = SHOTS[k].find(s => f >= s.f0 && f < s.f1) || SHOTS[k][SHOTS[k].length - 1];
  return { s, k, t: clamp((f - s.f0) / (s.f1 - s.f0)), u0: B[k] + s.f0 * (B[k + 1] - B[k]), u1: B[k] + s.f1 * (B[k + 1] - B[k]) };
}
const groundAt = (x, z) => Math.max(W.height(x, z), W.paddyMask(x, z) > 0.5 ? W.WATER_Y : 0, 0);

// ---- UI
const PLACES = [['田んぼ', 'Rice paddies'], ['桜並木', 'Cherry blossom avenue'], ['竹林', 'Bamboo grove'], ['鳥居と寺', 'Torii path and temple'], ['海辺の道', 'Coast road'], ['花畑と富士', 'Flower fields and Fuji']];
const el = id => document.getElementById(id);
let paused = false, mode = 'film', speed = 6.4, lastPlace = -1;
const orbit = { az: 2.5, el: 0.22, dist: 7, drag: null };
el('pause').onclick = () => { paused = !paused; el('pause').textContent = paused ? 'Play' : 'Pause'; el('pause').setAttribute('aria-pressed', paused); };
el('cam').onclick = () => { mode = mode === 'film' ? 'orbit' : 'film'; el('cam').textContent = mode === 'film' ? 'Free camera' : 'Film camera'; el('hint').hidden = mode === 'film'; };
el('next').onclick = () => { const k = findShot(u).k; u = B[(k + 1) % 5] + 0.002; };
addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); el('pause').click(); } if (e.key === 'c') el('cam').click(); if (e.key === 'n') el('next').click(); if (e.key === 'd' || e.key === 'D') el('debug').hidden = !el('debug').hidden; });
canvas.addEventListener('pointerdown', e => { if (mode === 'orbit') { orbit.drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', e => { if (!orbit.drag) return; orbit.az -= (e.clientX - orbit.drag[0]) * 0.006; orbit.el = clamp(orbit.el + (e.clientY - orbit.drag[1]) * 0.004, -0.05, 1.3); orbit.drag = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', () => orbit.drag = null);
canvas.addEventListener('wheel', e => { if (mode === 'orbit') { e.preventDefault(); orbit.dist = clamp(orbit.dist * (1 + Math.sign(e.deltaY) * 0.1), 2.5, 60); } }, { passive: false });

// ---- per-frame
let mirrorOn = true;
let u = 0.004, time = 0, last = performance.now(), frameAvg = 16, slowFrames = 0, autoQuality = true;
const P = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), basis = new THREE.Matrix4(), qRoll = new THREE.Quaternion(), ZAX = new THREE.Vector3(0, 0, 1);
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3();
const zoneW = (z, fade = 0.012) => sm(z[0] - fade, z[0] + fade, u) * (1 - sm(z[1] - fade, z[1] + fade, u));
const fogBase = new THREE.Color(0.72, 0.80, 0.90), fogBamboo = new THREE.Color(0.40, 0.60, 0.34), fogSakura = new THREE.Color(0.93, 0.80, 0.85);

let hold = false;          // test hook: freeze time between captures
function step(dt) {
  time += dt; U.time.value = time;
  const dist = paused ? 0 : speed * dt;
  u = W.wrap(u + dist / W.LEN);

  // rider on the road
  W.roadPoint(u, 0, P); W.curve.getTangentAt(u, T);
  const [ax, az] = W.roadDir(u - 1.5 / W.LEN), [bx, bz] = W.roadDir(u + 1.5 / W.LEN);
  let dpsi = Math.atan2(bx, bz) - Math.atan2(ax, az); if (dpsi > Math.PI) dpsi -= 2 * Math.PI; if (dpsi < -Math.PI) dpsi += 2 * Math.PI;
  const kappa = dpsi / 3;
  X.crossVectors(Y.set(0, 1, 0), T).normalize(); Y.crossVectors(T, X);
  basis.makeBasis(X, Y, T);
  rider.root.quaternion.setFromRotationMatrix(basis).multiply(qRoll.setFromAxisAngle(ZAX, clamp(-kappa * speed * speed / 9.8 * 1.25, -0.3, 0.3) + Math.sin(time * 1.3) * 0.008));
  rider.root.position.copy(P); rider.root.position.y += 0.02;
  // she glances towards the camera when it is beside or ahead of her
  rider.setLight(u > 0.449 && u < 0.593 ? 0.7 : u > 0.6 && u < 0.652 ? 0.74 : 0.86);
  const cl = rider.root.worldToLocal(camera.position.clone()), cy = Math.atan2(cl.x, cl.z);
  rider.update(dist, time, clamp(kappa * 1.6, -0.25, 0.25) + Math.sin(time * 1.3) * 0.012, Math.abs(cy) > 2.3 || cl.length() > 14 ? 0 : clamp(cy * 0.55, -0.75, 0.75));

  // mood by place
  const wb = zoneW(ZONES.bamboo, 0.01), ws = zoneW(ZONES.sakura), wo = Math.max(zoneW([ZONES.coast[0], 1.2]), zoneW([-0.2, ZONES.paddy[1]]));
  FOG.color.value.copy(fogBase).lerp(fogSakura, ws * 0.6).lerp(fogBamboo, wb);
  const dens = lerp(lerp(0.0015, 0.0010, wo), 0.0072, wb);
  FOG.density.value = dens; scene.fog.density = dens;
  sun.intensity = lerp(3.5, 2.1, wb); hemi.intensity = lerp(1.15, 0.8, wb);

  // camera
  fwd.set(T.x, 0, T.z).normalize(); right.set(-fwd.z, 0, fwd.x);
  let fov = 42;
  if (mode === 'orbit') {
    const a = Math.atan2(fwd.x, fwd.z) + orbit.az, ce = Math.cos(orbit.el);
    camPos.set(P.x + Math.sin(a) * ce * orbit.dist, P.y + 1.1 + Math.sin(orbit.el) * orbit.dist, P.z + Math.cos(a) * ce * orbit.dist);
    camLook.set(P.x, P.y + 1.1, P.z);
  } else {
    const sh = findShot(u), s = sh.s, e = sh.t * sh.t * (3 - 2 * sh.t);
    fov = s.fov;
    if (s.fixed) {
      W.roadPoint(lerp(sh.u0, sh.u1, s.fixed[0]), s.fixed[1], camPos); camPos.y += s.fixed[2];
      camLook.set(P.x, P.y + 1.15, P.z);
    } else {
      const b = lerp(s.from[0], s.to[0], e), sd = lerp(s.from[1], s.to[1], e), up = lerp(s.from[2], s.to[2], e);
      camPos.copy(P).addScaledVector(fwd, -b).addScaledVector(right, sd); camPos.y += up;
      camLook.copy(P).addScaledVector(fwd, s.look[0]).addScaledVector(right, s.look[1]); camLook.y += s.look[2];
    }
    const pk = sh.k === 4 && u > 0.834 && u < 0.8765 ? 5 : sh.k;
    if (pk !== lastPlace) { lastPlace = pk; el('jp').textContent = PLACES[pk][0]; el('en').textContent = PLACES[pk][1]; el('place').classList.remove('show'); void el('place').offsetWidth; el('place').classList.add('show'); }
  }
  camPos.y = Math.max(camPos.y, groundAt(camPos.x, camPos.z) + 0.45);
  camera.position.copy(camPos); camera.lookAt(camLook);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  sky.position.copy(camera.position);

  // shadows follow the rider
  sun.target.position.set(Math.round(P.x), P.y, Math.round(P.z));
  sun.position.copy(sun.target.position).addScaledVector(W.SUN, 140);
  // the paddy mirror only needs rendering when it can be seen
  mirrorOn = paddyWater.userData.near(camera); updateLOD(camera.position);
  seaLife(time);
}

const dbg = { frames: 0, since: performance.now(), fps: 0, ms: 0, worst: 0 };
function debugPanel(now, ms) {
  dbg.frames++; dbg.worst = Math.max(dbg.worst, ms);
  if (now - dbg.since < 500) return;
  dbg.fps = dbg.frames * 1000 / (now - dbg.since); dbg.ms = (now - dbg.since) / dbg.frames;
  const box = el('debug');
  if (!box.hidden) {
    const i = renderer.info, sh = findShot(u), s = sh.s, size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const c = camera.position;
    el('debugText').textContent = [
      `FPS        ${dbg.fps.toFixed(1)}`,
      `frame      ${dbg.ms.toFixed(1)} ms avg, ${dbg.worst.toFixed(0)} ms worst`,
      `draw calls ${i.render.calls}`,
      `triangles  ${(i.render.triangles / 1e6).toFixed(2)} M`,
      `geometries ${i.memory.geometries}   textures ${i.memory.textures}`,
      `resolution ${size.x} x ${size.y}  (quality ${(quality * 100).toFixed(0)}%)`,
      `route      ${(u * 100).toFixed(1)}%  ${(u * W.LEN).toFixed(0)} / ${W.LEN.toFixed(0)} m`,
      `place      ${PLACES[sh.k][1]}`,
      `camera     ${mode === 'orbit' ? 'free' : (s.fixed ? 'roadside' : 'tracking')}  fov ${camera.fov}`,
      `cam pos    ${c.x.toFixed(0)}, ${c.y.toFixed(1)}, ${c.z.toFixed(0)}`,
      `speed      ${paused ? 0 : speed} m/s   mirror ${mirrorOn ? 'on' : 'off'}`,
    ].join('\n');
  }
  dbg.frames = 0; dbg.since = now; dbg.worst = 0;
}

function frame(now) {
  const ms = now - last; last = now;
  step(hold ? 0 : Math.min(ms / 1000, 0.05));
  renderer.info.reset();
  composer.render();
  debugPanel(now, ms);
  if (autoQuality) {
    frameAvg = lerp(frameAvg, ms, 0.05);
    slowFrames = frameAvg > 30 ? slowFrames + 1 : 0;
    if (slowFrames > 90 && quality > 0.55) { quality *= 0.85; slowFrames = 0; frameAvg = 16; resize(); }
  }
  requestAnimationFrame(frame);
}
Promise.race([rider.ready, new Promise(r => setTimeout(r, 25000))]).then(() => requestAnimationFrame(t => { window.__ride.loaded = true; last = t; el('loading').classList.add('done'); frame(t); }));

// test hook: jump to a spot on the loop
window.__ride = { scene, renderer, composer, camera, sun, seek(v) { u = v; lastPlace = -1; }, pause(v, still = false) { paused = v; rider.setStill(v && still); }, rider, orbitTo(az, el, dist) { mode = 'orbit'; orbit.az = az; orbit.el = el; orbit.dist = dist; }, auto(v) { autoQuality = v; }, hold(v) { hold = v; }, advance(sec) { for (let i = 0, n = Math.round(sec * 30); i < n; i++) step(1 / 30); }, B, shots: SHOTS, info: () => ({ u, shot: findShot(u) }) };
