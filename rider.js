// The girl and her bicycle. Local space: +z forward, +y up, origin on the ground between the wheels.
import * as THREE from 'three';
import { canvasTex } from './kit.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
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
  const HIP = V3(0, 1.095, -0.31), Q = { p: new THREE.Quaternion(), i: new THREE.Quaternion(), r: new THREE.Quaternion(), f: new THREE.Quaternion() }, W3 = { a: V3(), m: V3(), t: V3(), d: V3(), pole: V3(), wind: V3(), last: V3(1e9, 0, 0), now: V3() };
  const DOWN = V3(0, -1, 0), EUL = new THREE.Euler();
  let lastT = 0, moving = 0;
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
    moving += ((dist > 0 ? 1 : 0) - moving) * 0.1;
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
    // hair and cloth: gravity plus the headwind of riding
    const sbm = vrm.springBoneManager;
    if (sbm) {
      W3.wind.set(Math.sin(t * 2.3) * 0.12, 0, -1).applyQuaternion(Q.r).multiplyScalar(2.3 * moving * (0.85 + 0.15 * Math.sin(t * 5.1))).y -= 0.45;
      const gp = W3.wind.length(); W3.wind.multiplyScalar(1 / gp);
      for (const j of sbm.joints) { if (!/hair/i.test(j.bone.name)) continue; if (j.userData === undefined) { j.userData = { g: j.settings.gravityPower }; j.settings.stiffness *= 0.3; } j.settings.gravityDir.copy(W3.wind); j.settings.gravityPower = Math.max(j.userData.g, 0.05) + gp * 1.5; }
    }
    const em = vrm.expressionManager; if (em) { const b = t % 4.3; em.setValue('blink', b < 0.14 ? Math.sin(b / 0.14 * Math.PI) : 0); }
    root.getWorldPosition(W3.now);
    if (W3.now.distanceToSquared(W3.last) > 9) { vrm.update(0); sbm?.reset(); for (let i = 0; i < 45; i++) vrm.update(1 / 30); }      // after a jump cut, let the hair settle into the wind
    else vrm.update(dt);
    W3.last.copy(W3.now);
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
  return { root, update, ready, setLight };
}
