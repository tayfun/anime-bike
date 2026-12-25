// The girl and her bicycle. Local space: +z forward, +y up, origin on the ground between the wheels.
import * as THREE from 'three';
import { canvasTex } from './kit.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const { clamp, lerp } = THREE.MathUtils;
const std = (color, rough = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });

export function buildRider() {
  const root = new THREE.Group();
  // thin tubes alias badly in the shadow map, so they hand their shadow to a fatter invisible stand-in
  const shadow = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = !c.userData.thin; c.receiveShadow = !c.userData.proxy; } }); return o; };
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

  const M = {
    frame: std(0x79cdb8, 0.35, { metalness: 0.3 }), steel: std(0xd9dde2, 0.25, { metalness: 0.9 }), tire: std(0x25221f, 0.9),
    wall: std(0xf0e6d0, 0.8), leather: std(0x7a4b2c, 0.6), wicker: std(0xc9a063, 0.9, { side: THREE.DoubleSide }),
    skin: std(0xf7d2b8, 0.65), white: std(0xfdfcf8, 0.85), navy: std(0x27365f, 0.85, { side: THREE.DoubleSide }), red: std(0xd8303a, 0.7, { side: THREE.DoubleSide }),
    hair: std(0x2c1b15, 0.45, { side: THREE.DoubleSide }), straw: std(0xecd391, 0.9, { side: THREE.DoubleSide }), shoe: std(0x6b3f26, 0.5), eye: std(0x2a1a16, 0.2),
  };

  // --- static tube between two points
  const tube = (a, b, r, mat, parent = root) => {
    const d = b.clone().sub(a), L = d.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10), mat);
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize());
    if (r < 0.024) { m.userData.thin = true; if (r >= 0.009) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, L, 6), ghost); p.userData.proxy = true; m.add(p); } }
    parent.add(m); return m;
  };
  // --- limb that is re-posed every frame
  let host = root;
  const limb = (r0, r1, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 12).translate(0, 0.5, 0), mat); host.add(m); return m; };
  const _d = V3();
  const pose = (m, a, b) => { _d.subVectors(b, a); const L = _d.length(); m.position.copy(a); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / L)); };
  const ball = (r, mat, parent = host) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat); parent.add(m); return m; };

  // ================= bicycle
  const RW = 0.34, rearHub = V3(0, RW, -0.52), frontHub = V3(0, RW, 0.58), BB = V3(0, 0.3, -0.06);
  const seatTop = V3(0, 0.9, -0.27), headTop = V3(0, 1.0, 0.36), headBot = V3(0, 0.74, 0.43);
  const wheel = () => {
    const g = new THREE.Group(), inner = new THREE.Group(); inner.rotation.y = Math.PI / 2; g.add(inner);
    inner.add(new THREE.Mesh(new THREE.TorusGeometry(RW - 0.03, 0.03, 10, 40), M.tire));
    inner.add(new THREE.Mesh(new THREE.TorusGeometry(RW - 0.05, 0.012, 6, 40), M.steel));
    for (let i = 0; i < 18; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, RW - 0.06, 4), M.steel);
      const a = i / 18 * Math.PI * 2; s.position.set(Math.cos(a) * (RW - 0.06) / 2, Math.sin(a) * (RW - 0.06) / 2, (i % 2 ? 1 : -1) * 0.012); s.rotation.z = a - Math.PI / 2; inner.add(s);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 10), M.steel); hub.rotation.x = Math.PI / 2; inner.add(hub);
    return g;
  };
  const rearWheel = wheel(); rearWheel.position.copy(rearHub); root.add(rearWheel);
  // frame
  tube(BB, seatTop, 0.017, M.frame); tube(seatTop, V3(0, 0.97, -0.29), 0.012, M.steel);
  tube(headBot, BB, 0.02, M.frame); tube(V3(0, 0.9, 0.39), V3(0, 0.52, -0.13), 0.016, M.frame);
  for (const s of [-1, 1]) { tube(V3(s * 0.035, 0.3, -0.06), V3(s * 0.05, RW, -0.52), 0.01, M.frame); tube(V3(s * 0.03, 0.8, -0.24), V3(s * 0.05, RW, -0.52), 0.009, M.frame); }
  tube(headTop, headBot, 0.022, M.frame);
  const fender = (c, a0, a1) => { const f = new THREE.Mesh(new THREE.TorusGeometry(RW + 0.025, 0.03, 4, 20, a1 - a0), M.frame); f.scale.z = 0.35; const g = new THREE.Group(); g.rotation.y = -Math.PI / 2; f.rotation.z = a0; g.add(f); g.position.copy(c); return g; };
  root.add(fender(rearHub, 0.1, 2.9));
  // rear rack and saddle
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.012, 0.34), M.steel); rack.position.set(0, 0.74, -0.58); root.add(rack);
  for (const s of [-1, 1]) tube(V3(s * 0.06, 0.74, -0.7), V3(s * 0.05, RW, -0.52), 0.005, M.steel);
  const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.015, 12), std(0xff2a2a, 0.3, { emissive: 0xaa0000, emissiveIntensity: 0.6 })); refl.rotation.x = -Math.PI / 3; refl.position.set(0, RW + 0.385 * 0.5, -0.52 - 0.385 * 0.866); root.add(refl);
  tube(V3(0, 0.74, -0.74), V3(0, RW + 0.36 * 0.5, -0.52 - 0.36 * 0.866), 0.006, M.steel);
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), M.leather); saddle.scale.set(0.8, 0.3, 1.2); saddle.position.set(0, 0.972, -0.255); root.add(saddle);
  // chain ring + cranks
  const crank = new THREE.Group(); crank.position.copy(BB); root.add(crank);
  const dark = std(0x34373c, 0.45, { metalness: 0.6 }), CX = -0.058, RR = 0.1, COG = 0.04;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RR, 0.009, 6, 28), M.steel); ring.rotation.y = Math.PI / 2; ring.position.x = CX; crank.add(ring);
  for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.006, RR, 0.016), M.steel); const a = i / 5 * Math.PI * 2; sp.position.set(CX, Math.cos(a) * RR / 2, Math.sin(a) * RR / 2); sp.rotation.x = a; crank.add(sp); }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.15, 12), M.steel); axle.rotation.z = Math.PI / 2; crank.add(axle);
  const cog = new THREE.Mesh(new THREE.CylinderGeometry(COG, COG, 0.012, 14), dark); cog.rotation.z = Math.PI / 2; cog.position.set(CX, RW, -0.52); root.add(cog);
  tube(V3(CX, BB.y + RR, BB.z), V3(CX, RW + COG, -0.52), 0.007, dark); tube(V3(CX, BB.y - RR, BB.z), V3(CX, RW - COG, -0.52), 0.007, dark);
  // chain guard over the top run, as on a town bike
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.5), M.frame); guard.position.set(CX - 0.012, 0.415, -0.3); guard.rotation.x = 0.1; root.add(guard);
  tube(V3(0.062, 0.325, -0.42), V3(0.075, 0.3, -0.7), 0.008, M.steel);              // kickstand, folded up along the rear stay
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.05, 12), M.steel); lamp.rotation.x = Math.PI / 2; lamp.position.set(-0.075, 0.6, 0.6); root.add(lamp);
  const CR = 0.165, PX = 0.115, pedals = [];
  for (const s of [-1, 1]) {
    tube(V3(s * 0.075, 0, 0), V3(s * 0.075, s * CR, 0), 0.014, M.steel, crank);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.026, 0.085), dark);
    for (const e of [-1, 1]) { const yr = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.006), std(0xffb629, 0.4, { emissive: 0x9a5a00, emissiveIntensity: 0.5 })); yr.position.z = e * 0.044; ped.add(yr); } ped.position.set(s * PX, s * CR, 0); crank.add(ped); pedals.push(ped);
  }
  // steering assembly: fork, front wheel, bars, basket
  const steer = new THREE.Group(); root.add(steer);
  const axis = headTop.clone().sub(headBot).normalize();
  steer.position.copy(headBot);
  const L = p => p.clone().sub(headBot);          // into steer-local
  const frontWheel = wheel(); frontWheel.position.copy(L(frontHub)); steer.add(frontWheel);
  for (const s of [-1, 1]) tube(L(V3(s * 0.045, 0.72, 0.44)), L(V3(s * 0.05, RW, 0.58)), 0.011, M.frame, steer);
  const ff = fender(L(frontHub), 0.5, 2.6); steer.add(ff);
  tube(L(headTop), L(V3(0, 1.1, 0.33)), 0.013, M.steel, steer);
  const grips = [];
  for (const s of [-1, 1]) {
    tube(L(V3(0, 1.1, 0.33)), L(V3(s * 0.2, 1.12, 0.3)), 0.011, M.steel, steer);
    tube(L(V3(s * 0.2, 1.12, 0.3)), L(V3(s * 0.27, 1.11, 0.17)), 0.011, M.steel, steer);
    tube(L(V3(s * 0.25, 1.112, 0.2)), L(V3(s * 0.285, 1.108, 0.13)), 0.017, M.leather, steer);
    const g = new THREE.Object3D(); g.position.copy(L(V3(s * 0.268, 1.125, 0.165))); steer.add(g); grips.push(g);
  }
  const weave = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#d2a765'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(96,58,22,.9)'; c.lineWidth = 3; for (let i = -64; i < 128; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 64, 64); c.stroke(); c.beginPath(); c.moveTo(i + 64, 0); c.lineTo(i, 64); c.stroke(); } }, [3, 2]);
  const wick = std(0xffffff, 0.9, { map: weave, side: THREE.DoubleSide });
  const basket = new THREE.Group(); basket.position.copy(L(V3(0, 0.93, 0.66))); steer.add(basket);
  const bw = 0.3, bh = 0.17, bd = 0.22;
  const wall = (w, h, x, y, z, ry, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wick); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); basket.add(m); };
  wall(bw, bh, 0, 0, bd / 2, 0); wall(bw, bh, 0, 0, -bd / 2, 0); wall(bd, bh, bw / 2, 0, 0, Math.PI / 2); wall(bd, bh, -bw / 2, 0, 0, Math.PI / 2); wall(bw, bd, 0, -bh / 2, 0, 0, Math.PI / 2);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 4), M.leather); rim.rotation.set(Math.PI / 2, 0, Math.PI / 4); rim.scale.set(1.07, 0.79, 1); rim.position.y = bh / 2; basket.add(rim);
  // a bunch of flowers in the basket
  const fc = [0xff7fae, 0xffd84d, 0xffffff, 0xff5f86, 0xb894ff, 0xffa3c8], leafM = std(0x4f9a3a, 0.8, { side: THREE.DoubleSide }), eyeM = std(0xf2b12a, 0.7);
  const cup = new THREE.CylinderGeometry(0.036, 0.007, 0.026, 7, 1, true), leafG = new THREE.SphereGeometry(0.03, 6, 4).scale(0.45, 0.12, 1.5);
  for (let i = 0; i < 12; i++) {
    const f = new THREE.Group(), x = ((i * 37 % 11) / 11 - 0.5) * 0.24, z = ((i * 17 % 9) / 9 - 0.5) * 0.17, y = 0.1 + (i * 53 % 7) / 7 * 0.08;
    const bloom = new THREE.Mesh(cup, std(fc[i % 6], 0.8, { side: THREE.DoubleSide, emissive: fc[i % 6], emissiveIntensity: 0.12 })); bloom.scale.setScalar(0.85 + (i % 3) * 0.14);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), eyeM); eye.position.y = 0.004;
    f.add(bloom, eye); f.position.set(x, y, z); f.rotation.set(z * 4.5, 0, -x * 4.5); basket.add(f);
    tube(V3(x * 0.5, -0.02, z * 0.5), V3(x, y - 0.012, z), 0.0035, leafM, basket);
    if (i % 2) { const lf = new THREE.Mesh(leafG, leafM); lf.position.set(x * 0.8, y - 0.045, z * 0.8); lf.rotation.set(0.5, i * 1.9, 0.6); basket.add(lf); }
  }
  tube(L(V3(0, 0.93, 0.5)), L(V3(0, 0.8, 0.44)), 0.008, M.steel, steer);

  const girl = new THREE.Group(); root.add(girl); host = girl;      // hand-built figure: the fallback if the model cannot load
  // ================= the girl
  const hipC = V3(0, 1.05, -0.28), neck = V3(0, 1.49, -0.05);
  const pelvis = ball(0.125, std(0x2c3c69, 0.85)); pelvis.scale.set(1.12, 0.85, 0.95); pelvis.position.copy(hipC);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.24, 6, 16), M.white); girl.add(torso);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.165, 0.085, 18, 1, true), M.navy); collar.scale.z = 0.82; girl.add(collar);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.153, 0.16, 0.012, 18, 1, true), M.white); stripe.scale.z = 0.82; girl.add(stripe);
  const bow = new THREE.Group(); girl.add(bow);
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 4), M.red); b.rotation.z = s * Math.PI / 2; b.position.x = s * 0.035; b.scale.z = 0.4; bow.add(b); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.1, 4), M.red); tail.position.y = -0.05; tail.scale.z = 0.4; bow.add(tail);

  // head (pivot at the neck)
  const head = new THREE.Group(); girl.add(head);
  const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.1, 10), M.skin); neckM.position.y = 0.03; head.add(neckM);
  const HY = 0.18, HR = 0.13;
  const skull = ball(HR, M.skin, head); skull.scale.set(1, 1.06, 1); skull.position.y = HY;
  for (const s of [-1, 1]) {
    const w = ball(0.026, M.white, head); w.scale.set(1, 1.3, 0.35); w.position.set(s * 0.05, HY - 0.012, HR * 0.875); w.rotation.y = s * 0.38;
    const e = ball(0.021, M.eye, head); e.scale.set(1, 1.35, 0.4); e.position.set(s * 0.049, HY - 0.014, HR * 0.895); e.rotation.y = s * 0.38;
    const ir = ball(0.012, std(0x7a4a2a, 0.3), head); ir.scale.set(1, 1.3, 0.4); ir.position.set(s * 0.049, HY - 0.02, HR * 0.915); ir.rotation.y = s * 0.38;
    const h = ball(0.0075, new THREE.MeshBasicMaterial({ color: 0xffffff }), head); h.position.set(s * 0.049 + 0.008, HY - 0.002, HR * 0.93);
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 5, 10, Math.PI * 0.8), M.eye); lash.position.set(s * 0.05, HY - 0.004, HR * 0.9); lash.rotation.set(0, s * 0.38, 0.3); lash.scale.set(1, 1.15, 0.5); head.add(lash);
    const bl = ball(0.02, new THREE.MeshBasicMaterial({ color: 0xff8f9a, transparent: true, opacity: 0.45 }), head); bl.scale.set(1.2, 0.6, 0.12); bl.position.set(s * 0.086, HY - 0.052, HR * 0.7); bl.rotation.y = s * 0.85;
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.005, 0.004), M.hair); br.position.set(s * 0.05, HY + 0.034, HR * 0.9); br.rotation.z = -s * 0.12; head.add(br);
    const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.15, 4, 8), M.hair); lock.position.set(s * 0.118, HY - 0.075, 0.03); lock.rotation.z = s * 0.08; head.add(lock);
  }
  const jaw = ball(0.092, M.skin, head); jaw.scale.set(1.0, 0.82, 1.0); jaw.position.set(0, HY - 0.066, 0.034);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0036, 6, 14, Math.PI), std(0xd4505e, 0.5)); mouth.rotation.set(-0.3, 0, Math.PI); mouth.scale.set(1, 0.6, 0.5); mouth.position.set(0, HY - 0.06, 0.123); head.add(mouth);
  const nose = ball(0.014, M.skin, head); nose.scale.set(0.75, 0.8, 1.5); nose.position.set(0, HY - 0.034, HR * 1.0);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(HR * 1.07, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), M.hair); cap.position.y = HY + 0.005; cap.rotation.x = -0.42; cap.scale.set(1.03, 1.06, 1.05); head.add(cap);
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(HR * 1.06, 22, 8, 0, Math.PI * 2, 0, Math.PI * 0.3), M.hair); fringe.position.y = HY + 0.008; fringe.rotation.x = 0.36;
  const bun = ball(HR * 0.98, M.hair, head); bun.scale.set(1.04, 1.0, 0.9); bun.position.set(0, HY - 0.015, -0.035); head.add(fringe);
  // straw hat
  const hat = new THREE.Group(); hat.position.y = HY + 0.095; hat.rotation.x = -0.26; head.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.25, 0.012, 32), M.straw); hat.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.136, 0.095, 24), M.straw); crown.position.y = 0.05; hat.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.14, 0.032, 24, 1, true), M.red); band.position.y = 0.024; hat.add(band);
  const tails = [];
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.2).translate(0, -0.1, 0), M.red); t.position.set(s * 0.03, 0.03, -0.138); hat.add(t); tails.push(t); }

  // long hair: a ribbon mesh re-shaped every frame
  const HC = 7, HRW = 11;
  const hairGeo = new THREE.PlaneGeometry(1, 1, HC - 1, HRW - 1);
  const hairMesh = new THREE.Mesh(hairGeo, M.hair); hairMesh.frustumCulled = false; head.add(hairMesh);
  const hairGeo2 = new THREE.PlaneGeometry(1, 1, HC - 1, HRW - 1);
  const hairMesh2 = new THREE.Mesh(hairGeo2, M.hair); hairMesh2.frustumCulled = false; head.add(hairMesh2);

  const strands = [];
  for (let k = 0; k < 11; k++) {
    const g = new THREE.PlaneGeometry(1, 1, 1, HRW - 1), m = new THREE.Mesh(g, M.hair); m.frustumCulled = false; head.add(m);
    strands.push({ g, a: (k / 10 - 0.5) * 2.7, len: 0.5 + ((k * 37) % 5) * 0.04, ph: k * 1.9 });
  }

  // skirt: rings re-shaped every frame so it drapes over both knees
  const SR = 10, SS = 44;
  const skirtGeo = new THREE.CylinderGeometry(1, 1, 1, SS, SR - 1, true);
  { const pc = new Float32Array(skirtGeo.attributes.position.count * 3);            // pleats: alternate light and shadow folds
    for (let j = 0; j < SR; j++) for (let i = 0; i <= SS; i++) { const k = (j * (SS + 1) + i) * 3, v = i % 4 < 2 ? 1 : 0.84; pc[k] = pc[k + 1] = pc[k + 2] = v; }
    skirtGeo.setAttribute('color', new THREE.BufferAttribute(pc, 3)); }
  const skirt = new THREE.Mesh(skirtGeo, std(0x2c3c69, 0.85, { side: THREE.DoubleSide, vertexColors: true })); skirt.frustumCulled = false; girl.add(skirt);

  // arms and legs
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const hand = new THREE.Group(); girl.add(hand);
    const palm = ball(0.03, M.skin, hand); palm.scale.set(1.0, 0.72, 1.25);
    const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.05, 4, 8), M.skin); fingers.rotation.x = Math.PI / 2; fingers.position.set(s * 0.02, -0.02, 0); hand.add(fingers);
    const thumb = ball(0.013, M.skin, hand); thumb.scale.set(1, 1, 1.6); thumb.position.set(-s * 0.026, -0.012, 0.012);
    arms.push({ s, upper: limb(0.045, 0.036, M.skin), fore: limb(0.036, 0.025, M.skin), sleeve: limb(0.06, 0.052, M.white), cuff: limb(0.054, 0.054, M.navy), elbow: ball(0.036, M.skin), hand, shoulder: ball(0.058, M.white) });
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), M.shoe); shoe.scale.set(0.82, 0.62, 2.05); girl.add(shoe);
    const calf = ball(0.041, M.skin); calf.scale.set(0.95, 1.8, 1.0);
    legs.push({ s, thigh: limb(0.072, 0.054, M.skin), shin: limb(0.046, 0.031, M.skin), sock: limb(0.04, 0.034, M.white), calf, lining: limb(0.0735, 0.0555, std(0x2c3c69, 0.85)), knee: ball(0.05, M.skin), shoe, kneeP: V3() });
  }
  shadow(root);
  skirt.receiveShadow = false; legs.forEach(l => { l.lining.receiveShadow = false; });       // no shadow speckle on the cloth
  // soft contact shadow so the wheels sit on the road
  const blobTex = canvasTex(64, 64, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.55, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  contact.rotation.x = -Math.PI / 2; contact.position.set(0, 0.085, 0.03); root.add(contact);
  root.traverse(c => { if (c.isMesh && c.geometry.type === 'CylinderGeometry' && c.geometry.parameters.radiusTop < 0.004) c.castShadow = false; });   // spokes only make shadow noise

  // ================= rigged character (VRM), posed on the bike every frame
  let vrm = null; girl.visible = false;
  const mats = []; let lightK = 0.86, lightT = 0.86;
  const setLight = k => { lightT = k; };
  const S = 1.1, B = {}, RL = {}, sides = [['left', 1], ['right', -1]];
  const ready = (async () => {
    try {
      const [{ GLTFLoader }, { VRMLoaderPlugin, VRMUtils }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('@pixiv/three-vrm')]);
      const loader = new GLTFLoader(); loader.register(p => new VRMLoaderPlugin(p));
      const CDN = 'https://cdn.jsdelivr.net/gh/pixiv/three-vrm@v3.7.0/packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm';
      const v = (await loader.loadAsync(CDN).catch(() => loader.loadAsync(new URL('./girl.glb', import.meta.url).href))).userData.vrm;
      VRMUtils.rotateVRM0(v);
      v.scene.scale.setScalar(S); root.add(v.scene); root.updateMatrixWorld(true);
      v.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; for (const m of [].concat(o.material)) if (m.isOutline) m.visible = false; else if (m.color && !mats.includes(m)) { if (/Tops/.test(m.name)) m.color.setRGB(0.78, 0.1, 0.13); m.userData.c0 = m.color.clone(); if (/Tops/.test(m.name) && m.shadeColorFactor) m.shadeColorFactor.setRGB(0.45, 0.04, 0.09); if (m.shadeColorFactor) m.userData.s0 = m.shadeColorFactor.clone().multiplyScalar(0.5); if (m.parametricRimColorFactor) m.parametricRimColorFactor.multiplyScalar(0.3); mats.push(m); } } });
      // the shorts sit a hair's breadth under the shirt hem when seated: draw them slightly deeper so the shirt always wins
      for (const m of mats) if (/Bottoms|Body_00_SKIN/.test(m.name) && m.vertexShader?.includes('#include <project_vertex>')) {
        m.vertexShader = m.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position = projectionMatrix * vec4(mvPosition.xyz + normalize(mvPosition.xyz) * 0.03 * step(position.y, 1.1), 1.0);'); m.needsUpdate = true;
      } else if (/Bottoms/.test(m.name)) console.warn('shorts depth fix not applied');
      const names = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head'];
      for (const [sd] of sides) {
        names.push(...['UpperLeg', 'LowerLeg', 'Foot', 'Shoulder', 'UpperArm', 'LowerArm', 'Hand'].map(n => sd + n));
        for (const f of ['Index', 'Middle', 'Ring', 'Little']) for (const j of ['Proximal', 'Intermediate', 'Distal']) names.push(sd + f + j);
        names.push(sd + 'ThumbMetacarpal', sd + 'ThumbProximal', sd + 'ThumbDistal');
      }
      for (const n of names) B[n] = v.humanoid.getNormalizedBoneNode(n);
      const mp = n => v.scene.worldToLocal(B[n].getWorldPosition(V3()));          // rest pose, model units
      RL.thigh = mp('leftUpperLeg').distanceTo(mp('leftLowerLeg')) * S; RL.shin = mp('leftLowerLeg').distanceTo(mp('leftFoot')) * S;
      RL.upper = mp('leftUpperArm').distanceTo(mp('leftLowerArm')) * S; RL.fore = mp('leftLowerArm').distanceTo(mp('leftHand')) * S;
      RL.ankle = mp('leftFoot').y * S;
      const h2 = hat.clone(); h2.scale.set(HAT.s, HAT.s * 1.25, HAT.s); h2.position.set(0, HAT.y, HAT.z); h2.rotation.x = HAT.rx; B.head.add(h2);
      v.expressionManager?.setValue('happy', 0.35);
      vrm = v;
    } catch (e) { console.warn('character model unavailable, using the built-in figure', e); girl.visible = true; }
  })();
  const HAT = { s: 0.84, y: 0.172, z: -0.005, rx: -0.03 };
  const HIP = V3(0, 1.095, -0.31), Q = { p: new THREE.Quaternion(), i: new THREE.Quaternion(), r: new THREE.Quaternion(), f: new THREE.Quaternion() }, W3 = { a: V3(), m: V3(), t: V3(), d: V3(), pole: V3(), wind: V3(), back: V3(), side: V3(), hs: V3(), hb: V3(), bend: V3(), last: V3(1e9, 0, 0), now: V3() }, hair = [];
  const DOWN = V3(0, -1, 0), EUL = new THREE.Euler();
  // The avatar's long hair is some fifty separate cards hung on eight spring chains, so it moves as eight slabs.
  // Give every card after the first on a chain its own copy of that chain: fifty locks that can part, cross and lift on their own.
  function splitLocks() {
    const sbm = vrm.springBoneManager; let mesh = null; vrm.scene.traverse(o => { if (o.isSkinnedMesh && o.name === 'Hair') mesh = o; });
    const first = sbm.joints.values().next().value; if (!mesh || !first || !mesh.geometry.index) return;
    const Joint = first.constructor, g = mesh.geometry, pos = g.attributes.position, sw = g.attributes.skinWeight, idx = g.index.array, n = pos.count;
    const si = new THREE.Uint16BufferAttribute(Array.from(g.attributes.skinIndex.array), 4), sk = mesh.skeleton, bones0 = sk.bones, bones = bones0.slice(), inv = sk.boneInverses.slice();
    const par = new Int32Array(n).map((_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, join = (a, b) => { par[find(b)] = find(a); };
    const at = new Map();                                                   // a card is the faces that share corners, counting corners that merely coincide
    for (let i = 0; i < n; i++) { const key = Math.round(pos.getX(i) * 2e4) + ',' + Math.round(pos.getY(i) * 2e4) + ',' + Math.round(pos.getZ(i) * 2e4); if (at.has(key)) join(at.get(key), i); else at.set(key, i); }
    for (let i = 0; i < idx.length; i += 3) { join(idx[i], idx[i + 1]); join(idx[i], idx[i + 2]); }
    const chainOf = bones0.map(b => { const m = /Hair\d+_(\d+)/i.exec(b.name); return m ? +m[1] : 0; }), cards = new Map(), chains = {};
    for (let i = 0; i < n; i++) {
      const r = find(i); let c = cards.get(r); if (!c) cards.set(r, c = { verts: [], w: {} }); c.verts.push(i);
      for (let k = 0; k < 4; k++) { const ch = chainOf[si.getComponent(i, k)], w = sw.getComponent(i, k); if (ch && w > 0) c.w[ch] = (c.w[ch] || 0) + w; }
    }
    for (const j of sbm.joints) { const m = /Hair(\d+)_(\d+)/i.exec(j.bone.name); if (m) (chains[+m[2]] ||= [])[+m[1] - 1] = j; }
    const used = {};
    for (const card of cards.values()) {
      const ch = +Object.keys(card.w).sort((a, b) => card.w[b] - card.w[a])[0], js = chains[ch];
      if (!ch || !js || js.length < 3 || js.includes(undefined)) continue;                      // the fringe keeps its own short chains
      if (!used[ch]) { used[ch] = 1; continue; }                                                // the first card keeps the original chain
      const src = js.map(j => j.bone); src.push(js[js.length - 1].child);
      if (src.some((b, d) => !b || (d && b.parent !== src[d - 1]))) continue;
      const tag = 'x' + used[ch]++, map = new Map(), copy = []; let parent = src[0].parent;
      for (const b of src) {
        const nb = new THREE.Bone(); nb.name = b.name + tag; nb.position.copy(b.position); nb.quaternion.copy(b.quaternion); nb.scale.copy(b.scale); parent.add(nb); nb.updateMatrix(); nb.updateMatrixWorld(true); parent = nb; copy.push(nb);
        const bi = bones0.indexOf(b); if (bi >= 0) { map.set(bi, bones.length); bones.push(nb); inv.push(sk.boneInverses[bi].clone()); }
      }
      for (const i of card.verts) for (let k = 0; k < 4; k++) { const to = map.get(si.getComponent(i, k)); if (to !== undefined) si.setComponent(i, k, to); }
      js.forEach((j, d) => sbm.addJoint(new Joint(copy[d], copy[d + 1], j.settings, j.colliderGroups)));
    }
    g.setAttribute('skinIndex', si);
    mesh.bind(new THREE.Skeleton(bones, inv), mesh.bindMatrix);
    // when the locks part they must show more hair, not the back of her neck
    let under = null; vrm.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (/HairBack/i.test(m.name) && !m.isOutline) under = m; });
    const neck = vrm.humanoid?.getRawBoneNode('neck');
    if (under && neck) { under.visible = false; const nape = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), [].concat(mesh.material).find(m => !m.isOutline)); nape.scale.set(0.038, 0.07, 0.03); nape.position.set(0, 0.03, -0.036); nape.castShadow = false; neck.add(nape); }
  }
  // Over the cards goes a layer of slim, tapered locks drawn as smooth curves: each leaves the scalp under the hat brim, falls at the nape,
  // bends into the wind and carries a wave to its tip. A curve cannot kink or fold, and a rounded lock is never a flat blade or a wire.
  let locks = null;
  const LN = 10, L3 = { p: V3(), q: V3(), d: V3(), f: V3(), b: V3(), n: V3(), t: V3(), c: V3(), up: V3(), inv: new THREE.Matrix4() };
  function buildLocks() {
    let mat = null; vrm.scene.traverse(o => { if (o.isSkinnedMesh && o.name === 'Hair') mat = [].concat(o.material).find(m => !m.isOutline); });
    if (!mat || !B.head) return;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, list = [];
    const row = (y, n, span, grow, out, len0, len1, w0, w1, dark = 1, th0 = 0) => { for (let i = 0; i < n; i++) {
      const th = th0 + (n > 1 ? (i / (n - 1) * 2 - 1) : 0) * span + (rnd() - 0.5) * 0.09, a = Math.abs(th), gr = (grow + (rnd() - 0.5) * 0.03) * (1 - 0.08 * THREE.MathUtils.smoothstep(a, 0.8, 1.2));      // the roots sit just inside the scalp hair, which is narrower at the sides
      list.push({ root: V3(0.129 * gr * Math.sin(th), y, -0.008 - 0.131 * gr * Math.cos(th)), dir: V3(Math.sin(th) * out, -1, -Math.cos(th) * out).normalize(), tan: V3(Math.cos(th), 0, Math.sin(th)), nrm: V3(Math.sin(th), 0.45, -Math.cos(th)).normalize(),
        len: lerp(len0, len1, rnd()), w: lerp(w0, w1, rnd()), sd: Math.sin(th), e: THREE.MathUtils.smoothstep(a, 0.75, 1.15) * 0.8, v: rnd() - 0.5, ph: rnd() * 6.283, u: rnd() * 0.86, dark, y0: 0.16 - y, loc: new Float32Array((LN + 1) * 3) });
    } };
    row(0.16, 22, 1.0, 0.86, 0.12, 0.44, 0.66, 0.026, 0.046);             // from inside the hair under the hat brim
    row(0.09, 25, 1.34, 0.94, 0.15, 0.34, 0.54, 0.026, 0.046, 0.94);        // behind the ears
    row(0.03, 18, 1.2, 1.0, 0.08, 0.30, 0.48, 0.024, 0.04, 0.88);           // the nape
    for (const th of [-1.95, -1.72, 1.72, 1.95]) { row(0.075 - (Math.abs(th) - 1.7) * 0.1, 1, 0, 0.98, 0.1, 0.30, 0.40, 0.022, 0.03, 1, th); const k = list[list.length - 1]; k.front = true; k.dir.set(Math.sign(th) * 0.12, -0.75, -0.65).normalize(); }      // the side locks in front of the ears, which the wind lays back along the neck
    const nv = list.length * (LN + 1) * 4, uv = new Float32Array(nv * 2), idx = [];
    list.forEach((k, li) => { const base = li * (LN + 1) * 4;
      for (let i = 0; i <= LN; i++) for (let c = 0; c < 4; c++) { uv[(base + i * 4 + c) * 2] = k.u + [0, 0.045, 0.09, 0.045][c]; uv[(base + i * 4 + c) * 2 + 1] = 0.26 + 0.72 * Math.min(1, (k.y0 + k.len * i / LN) / 0.68); }      // the texture runs by distance from the crown, so the layers match in tone where they overlap
      for (let i = 0; i < LN; i++) for (let c = 0; c < 4; c++) { const a = base + i * 4 + c, b = base + i * 4 + (c + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3).fill(1), 3)); g.setIndex(idx);
    const lm = mat.clone(); lm.vertexColors = true; lm.userData.c0 = (mat.userData.c0 || mat.color).clone(); if (mat.userData.s0) lm.userData.s0 = mat.userData.s0.clone(); mats.push(lm); mats.done = false;      // its own copy of the hair material, so the inside of the mass can be shaded darker
    const mesh = new THREE.Mesh(g, lm); mesh.frustumCulled = false; mesh.castShadow = true; root.add(mesh);
    vrm.scene.traverse(o => { if (o.isSkinnedMesh && o.name === 'Hair') o.receiveShadow = false; });          // hair shadowing hair only gives jagged patches
    locks = { list, g, fresh: true };
  }
  function updateLocks(t, dt, gust, cross, m, jumped, sbm, G) {
    if (!locks) return;
    if (!locks.cols) { locks.cols = sbm.colliders; locks.body = locks.cols.filter(c => !/Arm|Hand/.test(c.parent?.name || '')); locks.head = locks.cols.filter(c => /Head|Neck/.test(c.parent?.name || '')); }
    const { p, q, d, f, b, n, t: tg, c, up, inv } = L3, hm = B.head.matrixWorld, P = locks.g.attributes.position, Nn = locks.g.attributes.normal, C = locks.g.attributes.color;
    B.head.updateWorldMatrix(true, false); inv.copy(root.matrixWorld).invert(); const hinv = (L3.hinv ||= new THREE.Matrix4()).copy(hm).invert();
    const S = W3.a.setFromMatrixColumn(hm, 1).length(), fresh = locks.fresh || jumped, ease = fresh ? 1 : dt <= 0 ? 0 : 1 - Math.exp(-dt * 18), tp = locks.tp ||= new Float32Array((LN + 1) * 3); locks.fresh = false;
    locks.list.forEach((k, li) => {
      const e = k.e, seg = k.len * S / LN, bend = 0.25 + k.v * 0.06, loc = k.loc, cols = k.front || Math.abs(k.sd) > 0.6 ? locks.head : locks.cols;      // the outer locks trail over the arms, not round them
      p.copy(k.root).applyMatrix4(hm); d.copy(k.dir).transformDirection(hm);
      q.copy(p).applyMatrix4(inv); loc[0] = q.x; loc[1] = q.y; loc[2] = q.z;
      for (let i = 1; i <= LN; i++) {
        const s = i / LN, body = 0.3 + 0.7 * s, own = 1 + k.v * 0.1 * body, fp = k.sd * 1.3 + k.v * 4.0, fl = k.v * 1.2, rt = 1 + k.v * 0.5;      // every lock keeps its own time, so they never beat together
        const reach = k.front ? 0.35 + 0.6 * s : lerp(0.02 + 0.98 * Math.pow(s, 1.5), 0.22 + 0.83 * s, e);
        const td = t - s * 0.35, g0 = 0.6 * Math.sin(td * 4.1) + 0.4 * Math.sin(td * 6.7 + 1.9), g1 = 0.6 * Math.sin(td * 3.3 + 1) + 0.4 * Math.sin(td * 5.3), g2 = 0.6 * Math.sin(td * 2.9 + 0.5) + 0.4 * Math.sin(td * 5.7 + 0.8);      // gusts run down the hair from the roots
        const flag = 0.75 * Math.sin(t * 6.1 * rt - s * 4.6 + fp) + 0.25 * Math.sin(t * 9.7 - s * 6.2 + fp * 2.0 + 1.0);
        const snake = 0.75 * Math.sin(t * 4.9 * (2 - rt) - s * 4.2 + fl + 2.0) + 0.25 * Math.sin(t * 8.3 - s * 5.8 + fl * 1.7);
        const sway = (snake * 0.07 * (0.15 + 0.85 * s) + (cross + 0.15 * g2) * body) * (1 - 0.6 * e) + Math.sin(t * 5.9 - s * 3.4 + k.ph) * 0.03 * (0.25 + 0.75 * s) * (1 + e) + k.sd * lerp(0.04 - 0.2 * s, 0.06 - 0.03 * s, e);
        const lift = flag * 0.07 * Math.pow(s, 0.6) + (0.04 + 0.13 * g0) * body + k.v * 0.05 * s + (0.06 - 0.5 * k.y0) * s;      // the top layer lifts clear of the layers lying on her back
        f.set(0, -0.34 * (1 - 0.15 * s * m) + lift * m, 0).addScaledVector(W3.back, 0.85 * reach * gust * own * (1 + 0.22 * g1) * m).addScaledVector(W3.side, sway * m).normalize();
        q.copy(p); d.lerp(f, bend).normalize(); p.addScaledVector(d, seg);
        for (const col of cols) { const dist = col.shape.calculateCollision(col.colliderMatrix, p, 0.014 * S, c); if (dist < 0) p.addScaledVector(c, -dist); }
        n.copy(p).applyMatrix4(hinv);                                                                         // the hair lies on the skull down to the nape before it leaves the head
        if (n.y > -0.02 && n.z < 0.04) { const zz = n.z + 0.008, r = Math.hypot(n.x, zz), y = n.y;
          const R = ((y > 0.16 ? 0.110 - (y - 0.16) * 0.6 : y > 0.08 ? lerp(0.125, 0.110, (y - 0.08) / 0.08) : lerp(0.134, 0.125, Math.max(0, y) / 0.08)) * (1 - 0.08 * n.x * n.x / (r * r + 1e-6)) + 0.004) * THREE.MathUtils.smoothstep(y, -0.02, 0.01);
          if (r < R && r > 1e-4) { const g = R / r; n.x *= g; n.z = zz * g - 0.008; p.copy(n).applyMatrix4(hm); } }
        d.subVectors(p, q).normalize(); p.copy(q).addScaledVector(d, seg);                                   // pushed clear of the body, the lock keeps its length
        q.copy(p).applyMatrix4(inv); if (q.z > loc[2] + 0.01) { q.z = loc[2] + 0.01; p.copy(q).applyMatrix4(root.matrixWorld); }          // no lock swings forward of its own root, against the wind
        const amp = S * Math.pow(s, 1.15) * m * (0.65 + 0.35 * Math.sin(t * 1.7 * rt + k.ph)), wv = t * 6.3 * rt - s * (6.5 + k.v * 3.5) + fp;      // a wave runs down every lock, swelling and fading, so it is an S and never a spoke
        q.y += 0.042 * amp * (1 + 0.5 * e) * Math.sin(wv); q.x += 0.032 * amp * (1 + 0.8 * e) * Math.sin(t * 5.2 * (2 - rt) - s * 5.4 + fl + 1.7 + k.ph * 0.3);
        const sw = S * Math.pow(s, 0.9) * m;                                                                  // and the whole head of hair rides the same slow swell, roots first
        q.y += sw * (0.04 * Math.sin(t * 3.9 - s * 2.6 + k.v * 0.6) + 0.025 * Math.sin(t * 2.3 - s * 1.8 + 1.3)); q.x += sw * (0.035 * Math.sin(t * 3.1 - s * 2.2 + 0.7 + k.v * 0.5) + 0.02 * Math.sin(t * 1.9 - s * 1.5));
        tp[i * 3] = q.x; tp[i * 3 + 1] = q.y; tp[i * 3 + 2] = q.z;
      }
      tp[0] = loc[0]; tp[1] = loc[1]; tp[2] = loc[2];
      for (let pass = 0; pass < 2; pass++) for (let i = 1, px = tp[0], py = tp[1], pz = tp[2]; i < LN; i++) {         // where the body pushed a lock aside, the kink is eased out along its length
        const o = i * 3, x = tp[o], y = tp[o + 1], z = tp[o + 2];
        tp[o] = 0.25 * px + 0.5 * x + 0.25 * tp[o + 3]; tp[o + 1] = 0.25 * py + 0.5 * y + 0.25 * tp[o + 4]; tp[o + 2] = 0.25 * pz + 0.5 * z + 0.25 * tp[o + 5]; px = x; py = y; pz = z;
      }
      for (let i = 1; i <= LN; i++) { const o = i * 3, a = ease === 1 ? 1 : ease * (1 - 0.45 * i / LN);            // the ends trail a moment behind the roots
        loc[o] += (tp[o] - loc[o]) * a; loc[o + 1] += (tp[o + 1] - loc[o + 1]) * a; loc[o + 2] += (tp[o + 2] - loc[o + 2]) * a;
      }
      b.copy(k.tan).transformDirection(hm).transformDirection(inv); const base = li * (LN + 1) * 4, sn = L3.sn ||= new THREE.Vector3(); sn.copy(k.nrm).transformDirection(hm).transformDirection(inv);      // one soft normal for the whole lock: the light falls across the head of hair, not in patches along it
      for (let i = 0; i <= LN; i++) {
        const s = i / LN, o = i * 3, i0 = Math.max(0, i - 1) * 3, i1 = Math.min(LN, i + 1) * 3;
        tg.set(loc[i1] - loc[i0], loc[i1 + 1] - loc[i0 + 1], loc[i1 + 2] - loc[i0 + 2]).normalize();
        n.copy(b).addScaledVector(tg, -b.dot(tg)); if (n.lengthSq() < 1e-4) n.set(1, 0, 0); n.normalize(); up.crossVectors(n, tg).normalize();
        const open = THREE.MathUtils.smoothstep(s, 0, 0.4), w = k.w * S * (Math.abs(k.sd) > 0.7 ? 1.1 - 0.1 * open : 1.6 - 0.6 * open) * Math.pow(1 - Math.pow(s, 2.4), 0.8) * 0.5, th = w * (0.3 + 0.47 * open);      // broad and flat on the scalp, a rounded lock further down, a point at the end
        for (let cI = 0; cI < 4; cI++) { const ax = cI % 2 ? up : n, sg = cI < 2 ? 1 : -1, r = cI % 2 ? th : w, vi = base + i * 4 + cI;
          P.setXYZ(vi, loc[o] + ax.x * sg * r, loc[o + 1] + ax.y * sg * r, loc[o + 2] + ax.z * sg * r); Nn.setXYZ(vi, sn.x + ax.x * sg * 0.35, sn.y + ax.y * sg * 0.35, sn.z + ax.z * sg * 0.35);
          const sh = k.dark * (cI % 2 ? ((ax.x * sn.x + ax.y * sn.y + ax.z * sn.z) * sg > 0 ? 1 : 0.72) : 0.88); C.setXYZ(vi, sh, sh, sh); }                 // faces turned towards her back are the inside of the hair: darker
      }
    });
    P.needsUpdate = true; Nn.needsUpdate = true; C.needsUpdate = true;
  }
  let lastT = 0, moving = 0, still = false;          // still: a freeze-frame keeps the wind of the ride
  // points a two-bone chain at a world-space target and returns the lower bone's world rotation in Q.p
  const chain = (up, lo, target, la, lb, poleLocal, v0) => {
    up.getWorldPosition(W3.a);
    W3.pole.copy(poleLocal).applyQuaternion(Q.r);
    ik(W3.a, target, la, lb, W3.pole, W3.m);
    up.parent.getWorldQuaternion(Q.p);
    W3.d.subVectors(W3.m, W3.a).normalize().applyQuaternion(Q.i.copy(Q.p).invert()); up.quaternion.setFromUnitVectors(v0, W3.d);
    Q.p.multiply(up.quaternion);
    W3.d.subVectors(target, W3.m).normalize().applyQuaternion(Q.i.copy(Q.p).invert()); lo.quaternion.setFromUnitVectors(v0, W3.d);
    Q.p.multiply(lo.quaternion);
  };
  function poseVRM(dist, t, th, steerAngle, rock, bob) {
    const dt = Math.min(Math.max(t - lastT, 0), 0.05); lastT = t;
    if (Math.abs(lightT - lightK) > 0.002 || !mats.done) { lightK += (lightT - lightK) * (mats.done ? 0.08 : 1); mats.done = true; for (const m of mats) { m.color.copy(m.userData.c0).multiplyScalar(lightK); if (m.userData.s0) m.shadeColorFactor.copy(m.userData.s0).multiplyScalar(lightK); } }
    moving += ((dist > 0 || still ? 1 : 0) - moving) * 0.1;
    root.updateMatrixWorld(true); root.getWorldQuaternion(Q.r);
    B.hips.position.set(rock * 0.25 / S, (HIP.y + bob) / S, HIP.z / S);
    B.hips.rotation.set(0.36, 0, -rock * 1.4);
    B.spine.rotation.set(0.03, 0, rock * 0.7); B.chest.rotation.set(0.09, 0, rock * 0.7); if (B.upperChest) B.upperChest.rotation.set(0.08, 0, 0);
    B.neck.rotation.set(-0.26, glance * 0.4 - steerAngle * 0.6, 0);
    B.head.rotation.set(-0.4 + Math.sin(t * 0.7) * 0.04, glance * 0.6 + Math.sin(t * 0.23) * 0.1 - steerAngle * 0.9, Math.sin(t * 0.5) * 0.03);
    vrm.scene.updateMatrixWorld(true);
    for (const [sd, s] of sides) {
      // leg: ankle follows the pedal, foot stays near level
      const ph = s > 0 ? th : th + Math.PI;
      W3.t.set(s * (PX - 0.012), BB.y + Math.cos(ph) * CR + 0.022 + RL.ankle, BB.z + Math.sin(ph) * CR - 0.075); root.localToWorld(W3.t);
      chain(B[sd + 'UpperLeg'], B[sd + 'LowerLeg'], W3.t, RL.thigh, RL.shin, T.c.set(s * 0.05, 0.3, 1), DOWN);
      Q.f.copy(Q.r).multiply(Q.i.setFromEuler(EUL.set(0.12 + Math.sin(ph) * 0.16, s * 0.06, 0)));
      B[sd + 'Foot'].quaternion.copy(Q.i.copy(Q.p).invert()).multiply(Q.f);
      // arm: wrist sits just behind and above the grip
      grips[s > 0 ? 1 : 0].getWorldPosition(W3.t); W3.t.add(W3.d.set(s * 0.012, 0.04, -0.07).applyQuaternion(Q.r));
      B[sd + 'Shoulder'].rotation.set(0, 0, 0);
      chain(B[sd + 'UpperArm'], B[sd + 'LowerArm'], W3.t, RL.upper, RL.fore, T.c.set(s * 0.7, -1, -0.5), T.d.set(s, 0, 0));
      B[sd + 'Hand'].rotation.set(0, s * 0.15, -s * 0.2);
      for (const f of ['Index', 'Middle', 'Ring', 'Little']) { B[sd + f + 'Proximal']?.rotation.set(0, 0, -s * 1.0); B[sd + f + 'Intermediate']?.rotation.set(0, 0, -s * 1.1); B[sd + f + 'Distal']?.rotation.set(0, 0, -s * 0.5); }
      B[sd + 'ThumbMetacarpal']?.rotation.set(0, s * 0.5, 0); B[sd + 'ThumbProximal']?.rotation.set(0, s * 0.4, 0);
    }
    // hair in the wind. A spring bone only knows one outside force ("gravity"), so each joint gets its own: real gravity,
    // the headwind of riding (weak at the sheltered roots, strong at the ends), and a ripple that runs from root to tip.
    // The locks share most of that ripple, so they swing as a body of hair; each adds a little of its own.
    const sbm = vrm.springBoneManager; let gust = 1, cross = 0;
    const G = W3.gusts || (W3.gusts = [0, 0, 0]);                 // slow, uneven gusts that the whole head of hair answers together: lift, strength, side
    G[0] = 0.6 * Math.sin(t * 4.1) + 0.4 * Math.sin(t * 6.7 + 1.9); G[1] = 0.6 * Math.sin(t * 3.3 + 1.0) + 0.4 * Math.sin(t * 5.3); G[2] = 0.6 * Math.sin(t * 2.9 + 0.5) + 0.4 * Math.sin(t * 5.7 + 0.8);
    if (sbm) {
      W3.back.set(0, 0, -1).applyQuaternion(Q.r); W3.side.set(1, 0, 0).applyQuaternion(Q.r);
      B.head.getWorldQuaternion(Q.f); W3.hs.set(1, 0, 0).applyQuaternion(Q.f); W3.hb.set(0, 0, -1).applyQuaternion(Q.f);          // the head's own sideways and backwards
      if (!hair.length) {
        sbm.reset(); splitLocks(); buildLocks(); sbm.setInitState();
        const len = {}, lat = {}, fwd = {}; let far = 1e-6;
        B.head.getWorldPosition(W3.a);
        for (const j of sbm.joints) {
          const m = /Hair(\d+)_(\d+)(?:x(\d+))?/i.exec(j.bone.name); if (!m) continue; const d = +m[1], c = +m[2]; len[c] = Math.max(len[c] || 0, d);
          if (d === 1) { j.bone.getWorldPosition(W3.t).sub(W3.a); lat[c] = W3.t.dot(W3.hs); fwd[c] = -W3.t.dot(W3.hb); far = Math.max(far, Math.abs(lat[c])); }
          hair.push({ j, d, c, id: c * 100 + (+m[3] || 0), s0: j.settings.stiffness, drag: j.settings.dragForce, q0: (j._initialLocalRotation || j.bone.quaternion).clone() });
        }
        for (const j of sbm.joints) j.center = root;          // simulate in the bicycle's frame: the headwind comes from the model below, not from frame-to-frame travel, so it is the same at any frame rate and in a freeze-frame
        sbm.reset();
        for (const c of sbm.colliders) { const n = c.parent?.name || ''; if (/UpperArm/.test(n)) c.shape.radius = 0.08; else if (/UpperChest/.test(n) && c.shape.type === 'capsule') c.shape.radius = 0.082; }      // the sleeves and shoulders of a loose shirt
        for (const h of hair) {
          h.k = h.d / len[h.c]; h.long = len[h.c] >= 4;                    // k: 0 at the scalp, 1 at the tip
          h.sd = (lat[h.c] || 0) / far;                                    // which side of the head the lock grows from
          h.e = h.long ? clamp((fwd[h.c] / far + 0.9) / 0.9, 0, 1) : 0;     // how open to the wind its root is: 1 at the temples, 0 behind the head
          const r1 = Math.sin(h.id * 12.9898) * 43758.5453, r2 = Math.sin(h.id * 78.233) * 12543.123;
          h.ph = (r1 - Math.floor(r1)) * 6.283; h.v = (r2 - Math.floor(r2)) - 0.5;      // its own phase and character
          if (h.long && h.d === 1) h.j.bone.scale.setScalar(0.002);      // the curve locks are the back hair now: the old cards there shrink to stubs under their roots            // its own length; the cards down the back are kept short, as an under-layer for the locks drawn over them
          if (h.e > 0.9) h.j.colliderGroups = h.j.colliderGroups.filter(g => g.colliders.every(c => /Head|Neck/.test(c.parent?.name || '')));      // the temple locks hang in front of the shoulders at rest; the wind must be free to carry them back over
        }
      }
      gust = 0.87 + 0.09 * Math.sin(t * 0.83) + 0.06 * Math.sin(t * 2.1 + 1.3) + 0.04 * Math.sin(t * 4.7);          // the air is never steady
      cross = 0.06 * Math.sin(t * 0.41) + 0.03 * Math.sin(t * 1.27 + 2.0) - steerAngle * 0.5;                     // slow side drift, and swing-out in bends
      for (const h of hair) {
        const k = h.k, st = h.j.settings, m = moving;
        if (h.long) {
          const e = h.e * h.e * h.e, body = 0.3 + 0.7 * k, own = 1 + h.v * 0.3 * body;        // own: every lock rides the wind a little differently along its whole length
          const reach = lerp(0.07 + 0.93 * Math.pow(k, 1.5), 0.34 + 0.52 * k, e);       // the head and back shelter the roots behind, so the hair falls at the nape before it lifts; the temple locks take the wind from the root
          const blow = 0.7 * reach * gust * own * (1 + 0.15 * G[1]) * m;
          const fp = h.sd * 1.3 + h.v * 2.2;                                              // the hair flaps like a flag: one wave runs from the scalp to the ends, growing as it goes, and every lock rides it a little out of step
          const flag = 0.75 * Math.sin(t * 6.1 - k * 4.6 + fp) + 0.25 * Math.sin(t * 9.7 - k * 6.2 + fp * 2.0 + 1.0);
          const snake = 0.75 * Math.sin(t * 4.9 - k * 4.2 + fp + 2.0) + 0.25 * Math.sin(t * 8.3 - k * 5.8 + fp * 1.7);
          const sway = (snake * 0.07 * (0.15 + 0.85 * k) + (cross + 0.07 * G[2]) * body) * (1 - 0.6 * e) * m
            + Math.sin(t * 5.9 - k * 3.4 + h.ph) * 0.075 * (0.25 + 0.75 * k) * (1 + e) * m                                    // each lock adds a flick of its own
            + h.sd * lerp(0.05 - 0.15 * k, 0.07 - 0.05 * k, e) * m;                                                         // the air parts round the head and closes again in its wake
          const lift = (flag * 0.13 * Math.pow(k, 0.8) + (0.03 + 0.11 * G[0]) * body + h.v * 0.1 * k) * m;
          W3.wind.set(0, -0.34 * (1 - 0.15 * k * m) + lift, 0).addScaledVector(W3.back, blow).addScaledVector(W3.side, sway);
          st.stiffness = h.s0 * (0.42 - 0.24 * k) * (1 - 0.4 * e * m) * (1 - h.v * 0.4);  // supple towards the ends,
          st.dragForce = h.drag * (0.8 + 0.3 * k);                                      // but the ends are damped so they curve, not whip
        } else {                                                                        // the fringe under the hat brim breathes as one, each spike a little apart
          const f = Math.sin(t * 3.4 + h.sd) * 0.6 + Math.sin(t * 5.3 + h.ph) * 0.4;
          W3.wind.set(0, -0.3 + (0.07 + 0.07 * Math.sin(t * 3.9 + h.ph * 0.6)) * m, 0).addScaledVector(W3.back, 0.2 * gust * m).addScaledVector(W3.side, (f * 0.3 + cross * 0.5) * m);
          st.stiffness = h.s0 * 0.14;
        }
        const pw = W3.wind.length();
        st.gravityDir.copy(W3.wind).multiplyScalar(1 / pw); st.gravityPower = pw;
      }
    }
    const em = vrm.expressionManager; if (em) { const b = t % 4.3; em.setValue('blink', b < 0.14 ? Math.sin(b / 0.14 * Math.PI) : 0); }
    root.getWorldPosition(W3.now);
    const jumped = W3.now.distanceToSquared(W3.last) > 9;
    if (jumped) { vrm.update(0); sbm?.reset(); for (let i = 0; i < 45; i++) vrm.update(1 / 30); }      // after a jump cut, let the hair settle into the wind
    else vrm.update(dt);
    W3.last.copy(W3.now);
    // no lock may fold: each joint bends only so far from its rest pose, less towards the tip, and never against the joint before it
    let pc = -1;
    for (const h of hair) if (h.long) {
      const q = h.j.bone.quaternion; Q.i.copy(h.q0).invert().multiply(q); if (Q.i.w < 0) Q.i.set(-Q.i.x, -Q.i.y, -Q.i.z, -Q.i.w);      // the bend at this joint
      let ang = 2 * Math.acos(Math.min(1, Q.i.w)), want = Math.min(ang, h.d === 1 ? 0.75 : Math.max(0.18, 0.6 - 0.12 * (h.d - 2)));
      if (h.id === pc && h.d > 2 && Q.i.x * W3.bend.x + Q.i.y * W3.bend.y + Q.i.z * W3.bend.z < 0) want *= 0.4;                         // a zigzag
      if (want < ang - 1e-4) { q.copy(Q.f.copy(h.q0).slerp(q, want / ang)); Q.i.copy(h.q0).invert().multiply(q); if (Q.i.w < 0) Q.i.set(-Q.i.x, -Q.i.y, -Q.i.z, -Q.i.w); }
      W3.bend.set(Q.i.x, Q.i.y, Q.i.z); pc = h.id;
    }
    if (sbm) updateLocks(t, dt, gust, cross, moving, jumped, sbm, G);
  }

  // --- two-bone IK: returns the middle joint
  const _al = V3(), _pl = V3();
  const ik = (a, b, la, lb, pole, out) => {
    _al.subVectors(b, a); let d = _al.length(); _al.multiplyScalar(1 / d); d = Math.min(d, (la + lb) * 0.999);
    const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(la * la - x * x, 0));
    _pl.copy(pole).addScaledVector(_al, -pole.dot(_al)).normalize();
    return out.copy(a).addScaledVector(_al, x).addScaledVector(_pl, h);
  };

  const T = { a: V3(), b: V3(), c: V3(), d: V3(), q: new THREE.Quaternion() };
  const state = { crank: 0, wheel: 0 };

  /** dist = metres travelled this frame, t = clock, steerAngle in radians, effort 0..1 */
  let glance = 0;
  function update(dist, t, steerAngle, lookYaw = 0) {
    glance += (lookYaw - glance) * 0.06;
    state.wheel += dist / RW; state.crank += dist / RW * 0.42;
    const th = state.crank;
    rearWheel.rotation.x = state.wheel; frontWheel.rotation.x = state.wheel;
    crank.rotation.x = th; pedals.forEach(p => p.rotation.x = -th);
    steer.quaternion.setFromAxisAngle(axis, steerAngle);
    if (vrm) { poseVRM(dist, t, th, steerAngle, Math.sin(th) * 0.018, Math.abs(Math.cos(th)) * 0.006); return; }

    // body sway with the pedalling
    const rock = Math.sin(th) * 0.018, bob = Math.abs(Math.cos(th)) * 0.006;
    const hip = T.a.copy(hipC); hip.y += bob;
    const nk = T.b.copy(neck); nk.x += rock; nk.y += bob;
    torso.position.copy(hip).lerp(nk, 0.52); torso.position.y += 0.01;
    T.c.subVectors(nk, hip).normalize(); torso.quaternion.setFromUnitVectors(UP, T.c); torso.scale.set(1.08, 1, 0.8);
    collar.position.copy(nk).addScaledVector(T.c, -0.035); collar.quaternion.copy(torso.quaternion);
    stripe.position.copy(nk).addScaledVector(T.c, -0.068); stripe.quaternion.copy(torso.quaternion);
    bow.position.copy(nk).addScaledVector(T.c, -0.1); bow.position.z += 0.105; bow.quaternion.copy(torso.quaternion);
    head.position.copy(nk);
    head.rotation.set(-0.1 + Math.sin(t * 0.7) * 0.04, Math.sin(t * 0.23) * 0.14 + Math.sin(t * 0.61) * 0.06 - steerAngle * 1.5 + glance, Math.sin(t * 0.5) * 0.03 - rock * 0.6);

    // legs
    for (const l of legs) {
      const s = l.s, ph = s > 0 ? th : th + Math.PI;
      const ped = T.c.set(s * PX, BB.y + Math.cos(ph) * CR, BB.z + Math.sin(ph) * CR);
      const ankle = T.d.set(s * (PX - 0.005), ped.y + 0.085, ped.z - 0.035);
      const h = T.b.set(s * 0.085, hip.y - 0.06, hip.z + 0.02);
      ik(h, ankle, 0.42, 0.41, V3(s * 0.04, 0.35, 1), l.kneeP);
      pose(l.thigh, h, l.kneeP); pose(l.shin, l.kneeP, ankle);
      T.a.copy(l.kneeP).lerp(ankle, 0.58); pose(l.sock, T.a, ankle);
      l.knee.position.copy(l.kneeP);
      l.calf.position.copy(l.kneeP).lerp(ankle, 0.36); l.calf.position.z -= 0.01;
      T.a.copy(h).lerp(l.kneeP, 0.93); pose(l.lining, h, T.a);      // under-layer: anything that shows through the skirt is navy, not skin l.calf.quaternion.copy(l.shin.quaternion);
      l.shoe.position.set(ankle.x, ped.y + 0.04, ped.z + 0.03); l.shoe.rotation.x = Math.sin(ph) * 0.18;
    }
    T.a.copy(hipC); T.a.y += bob;

    // skirt
    const kl = legs[0].kneeP, kr = legs[1].kneeP, sp = skirtGeo.attributes.position;
    const hx = 0, hy = hipC.y + bob + 0.03, hz = hipC.z;
    const mx = 0, my = (kl.y + kr.y) / 2, mz = (kl.z + kr.z) / 2;
    let ax = mx - hx, ay = my - (hy - 0.08), az = mz - hz; const al = Math.hypot(ay, az); ay /= al; az /= al;
    const ux = 0, uy = az, uz = -ay;                                     // perpendicular to the thigh axis, pointing up
    for (let j = 0; j < SR; j++) {
      const f = j / (SR - 1), g = f * 1.3, over = Math.max(0, g - 1), reach = (Math.min(g, 1) + over * 0.45) * al;        // past the knees the cloth hangs down
      const flare = 1 + 0.1 * f * f, rx = (0.205 + 0.06 * f) * flare, ry = (0.135 + 0.04 * f) * flare;
      const lf = k => ((k.kneeP.y - my) * uy + (k.kneeP.z - mz) * uz) * Math.min(g, 1.02), l0 = lf(legs[0]), l1 = lf(legs[1]), hi = Math.max(l0, l1), lo = Math.min(l0, l1);
      for (let i = 0; i <= SS; i++) {
        const a = i / SS * Math.PI * 2, c0 = Math.cos(a), s0 = Math.sin(a), ca = Math.sign(c0) * Math.pow(Math.abs(c0), 0.62), sa = Math.sign(s0) * Math.pow(Math.abs(s0), 0.62);   // squarer than an ellipse, to clear both thighs
        // one bell: the top lies across the higher thigh, the hem hangs below the lower one, pleats ripple the edge
        const tw = Math.min(1, Math.max(0, (sa + 0.35) / 0.85)), own = ca > 0 ? l1 : l0;
        const lift = lo + (hi - lo) * tw * tw * (3 - 2 * tw) + (own - (hi + lo) / 2) * 0.3 * Math.abs(ca) + Math.cos(a * 11) * 0.007 * f;
        const flut = Math.sin(t * 9 + a * 3 + f * 4) * 0.012 * f * f + (sa < 0 ? Math.sin(t * 5 + a * 2) * 0.02 * f * f : 0);
        const up = (sa < 0 ? sa * ry * (1 - 0.4 * f) - 0.02 * f : sa * ry + 0.014) + lift + flut * 1.6 - over * 0.62 * (0.55 + 0.45 * Math.max(sa, 0));
        sp.setXYZ(j * (SS + 1) + i, ca * rx, hy - 0.08 * f + ay * reach + uy * up, hz + az * reach + uz * up - 0.02 * (1 - f));
      }
    }
    sp.needsUpdate = true; skirtGeo.computeVertexNormals();

    // arms
    root.updateMatrixWorld(true);
    arms.forEach((a, i) => {
      const s = a.s, sh = T.a.set(s * 0.155 + rock, neck.y - 0.075 + bob, neck.z + 0.01);
      const hand = T.b; grips[i].getWorldPosition(hand); root.worldToLocal(hand);
      const el = ik(sh, hand, 0.25, 0.25, V3(s * 0.5, -1, -0.5), T.c);
      pose(a.upper, sh, el); pose(a.fore, el, hand);
      T.d.copy(sh).lerp(el, 0.6); pose(a.sleeve, sh, T.d);
      T.q.copy(a.sleeve.quaternion); const c0 = V3().copy(sh).lerp(el, 0.55); pose(a.cuff, c0, T.d);
      a.hand.quaternion.copy(steer.quaternion);
      a.elbow.position.copy(el); a.hand.position.copy(hand); a.shoulder.position.copy(sh);
    });

    // hair streams back in the wind: an outer and an inner layer
    for (const [geo, len, spread, ph, back] of [[hairGeo, 0.44, 2.9, 0, 1], [hairGeo2, 0.36, 2.2, 1.7, 0.75]]) {
      const hp = geo.attributes.position;
      for (let j = 0; j < HRW; j++) {
        const f = j / (HRW - 1);
        for (let i = 0; i < HC; i++) {
          const a = (i / (HC - 1) - 0.5) * spread, w = 1 - 0.2 * f;
          const rx = Math.sin(a) * HR * 1.07 * w, rz = -Math.cos(a) * HR * 1.07 * back;
          const wave = Math.sin(t * 7 - f * 6 + i * 0.9 + ph), wave2 = Math.sin(t * 4.6 - f * 4.5 + i * 1.7 + ph);
          hp.setXYZ(j * HC + i,
            rx + wave2 * 0.035 * f,
            HY + 0.03 - len * f * (0.9 - 0.25 * f) + wave * 0.03 * f * f - Math.cos(a) * 0.02,
            rz - len * f * (0.12 + 0.5 * f) * back + wave * 0.02 * f);
        }
      }
      hp.needsUpdate = true; geo.computeVertexNormals();
    }
    for (const sd of strands) {
      const hp = sd.g.attributes.position, tx = Math.cos(sd.a), tz = Math.sin(sd.a);
      for (let j = 0; j < HRW; j++) {
        const f = j / (HRW - 1), wv = Math.sin(t * 8 - f * 6 + sd.ph), wv2 = Math.sin(t * 5.3 - f * 4 + sd.ph * 1.7);
        const cx = Math.sin(sd.a) * HR * 1.09 * (1 - 0.15 * f) + wv2 * 0.05 * f;
        const cy = HY + 0.02 - sd.len * f * (0.8 - 0.25 * f) + wv * 0.05 * f * f - Math.cos(sd.a) * 0.02;
        const cz = -Math.cos(sd.a) * HR * 1.09 - sd.len * f * (0.2 + 0.6 * f) + wv * 0.03 * f;
        const hw = 0.032 * (1 - f) + 0.005;
        hp.setXYZ(j * 2, cx - tx * hw, cy, cz - tz * hw); hp.setXYZ(j * 2 + 1, cx + tx * hw, cy, cz + tz * hw);
      }
      hp.needsUpdate = true; sd.g.computeVertexNormals();
    }
    tails.forEach((tl, i) => { tl.rotation.x = -1.1 + Math.sin(t * 8 + i) * 0.25; tl.rotation.y = Math.sin(t * 6.3 + i * 2) * 0.3; });
  }

  update(0, 0, 0);
  return { root, update, ready, setLight, setStill(v) { still = v; if (v) moving = 1; } };
}
