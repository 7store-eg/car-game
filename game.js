import * as THREE from './three.module.min.js';

/* =========================================================
   عربيات 7 — v1
   لعبة عربيات 3D خفيفة: حي مفتوح + مرآب تعديل + سواقة
   ========================================================= */

/* ---------------- التخزين ---------------- */
const SAVE_KEY = 'car7.v1';
const DEFAULTS = { paint: '#c2231f', rim: 'sport', rimColor: '#cfd6dc', spoiler: 0, ride: 40, engine: 60 };
let cfg = Object.assign({}, DEFAULTS);
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) cfg = Object.assign(cfg, JSON.parse(raw));
} catch (e) { /* أول مرة */ }
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(cfg)); } catch (e) {} };

/* ---------------- إعدادات الجهاز ---------------- */
const canvas = document.getElementById('c');
const isTouch = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.3 : 1.75));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc3d6e6, 70, 200);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 420);
camera.position.set(0, 4, -8);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
});

/* ---------------- الإضاءة والسماء ---------------- */
scene.add(new THREE.HemisphereLight(0xdcecff, 0x6a6f5e, 1.6));
const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
sun.position.set(50, 85, 30);
scene.add(sun);

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(380, 18, 12),
  new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color(0x3f7ec2) }, bot: { value: new THREE.Color(0xdbe9f4) } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying float h; void main(){ float t = clamp(h*1.25+0.22,0.0,1.0); gl_FragColor = vec4(mix(bot,top,t),1.0); }',
    side: THREE.BackSide, depthWrite: false, fog: false
  })
);
sky.frustumCulled = false;
scene.add(sky);

/* ---------------- أدوات بناء ---------------- */
let seed = 20261218;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + rnd() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function mergeGeoms(geoms) {
  const list = geoms.map(g => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  list.forEach(g => { total += g.attributes.position.count; });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  let off = 0;
  list.forEach(g => {
    pos.set(g.attributes.position.array, off * 3);
    nor.set(g.attributes.normal.array, off * 3);
    off += g.attributes.position.count;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
const boxGeo = (w, h, d, x, y, z) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
};
const addMerged = (geos, mat) => { if (geos.length) scene.add(new THREE.Mesh(mergeGeoms(geos), mat)); };

/* ---------------- العالم: شبكة شوارع ---------------- */
const ROADS = [-68, -34, 0, 34, 68];
const ROAD_W = 12;
const WORLD = 78;

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(520, 520),
  new THREE.MeshStandardMaterial({ color: 0x6e7a62, roughness: 1, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x35393f, roughness: 0.95, metalness: 0 });
const roadGeos = [];
ROADS.forEach(x => roadGeos.push(boxGeo(ROAD_W, 0.06, 170, x, 0.03, 0)));
ROADS.forEach(z => roadGeos.push(boxGeo(170, 0.06, ROAD_W, 0, 0.03, z)));
addMerged(roadGeos, asphaltMat);

// بلوكات المدينة (أرصفة)
const BLOCKS = [];
[-51, -17, 17, 51].forEach(bx => [-51, -17, 17, 51].forEach(bz => BLOCKS.push([bx, bz])));
const padGeos = [];
BLOCKS.forEach(([bx, bz]) => padGeos.push(boxGeo(22, 0.22, 22, bx, 0.11, bz)));
addMerged(padGeos, new THREE.MeshStandardMaterial({ color: 0x9ea39c, roughness: 0.95 }));

// خطوط الشوارع
const dashGeos = [];
ROADS.forEach(x => { for (let z = -80; z <= 80; z += 8) { if (ROADS.some(r => Math.abs(z - r) < 8)) continue; dashGeos.push(boxGeo(0.34, 0.02, 3.2, x, 0.07, z)); } });
ROADS.forEach(z => { for (let x = -80; x <= 80; x += 8) { if (ROADS.some(r => Math.abs(x - r) < 8)) continue; dashGeos.push(boxGeo(3.2, 0.02, 0.34, x, 0.07, z)); } });
addMerged(dashGeos, new THREE.MeshStandardMaterial({ color: 0xdad7c9, roughness: 0.8 }));

/* ---------------- المباني والأشجار ---------------- */
const colliders = [];
const windowGeos = [];
const roofGeos = [];
const trunkGeos = [];
const leafGeos = [];
const lampGeos = [];
const buildingPalette = [0xcac3b5, 0xb4ab9d, 0xd6d0c2, 0xa9a69d, 0xc0b3a3, 0xb8bcb6, 0xcfc6b4];

function addTree(x, z) {
  const h = rr(2.2, 3.2);
  trunkGeos.push(boxGeo(0.32, h, 0.32, x, h / 2, z));
  const leaf = new THREE.ConeGeometry(rr(1.2, 1.8), rr(2.2, 3.4), 7);
  leaf.translate(x, h + 1.2, z);
  leafGeos.push(leaf);
}

function addBuilding(cx, cz, w, d, h) {
  const mat = new THREE.MeshStandardMaterial({
    color: buildingPalette[(rnd() * buildingPalette.length) | 0], roughness: 0.92, metalness: 0.02
  });
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  b.position.set(cx, 0.22 + h / 2, cz);
  scene.add(b);
  for (let y = 2.4; y < h - 1.0; y += 3.1) windowGeos.push(boxGeo(w + 0.12, 0.8, d + 0.12, cx, 0.22 + y, cz));
  // سطح: بوكس صغير + حواف
  roofGeos.push(boxGeo(w * 0.4, rr(0.8, 2.4), d * 0.4, cx + rr(-w * 0.15, w * 0.15), 0.22 + h + 0.4, cz + rr(-d * 0.15, d * 0.15)));
  roofGeos.push(boxGeo(w + 0.3, 0.35, d + 0.3, cx, 0.22 + h, cz));
  colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
}

BLOCKS.forEach(([bx, bz]) => {
  if (rnd() < 0.14) { // بلوك فيه جنينة
    for (let k = 0; k < 4; k++) addTree(bx + rr(-7, 7), bz + rr(-7, 7));
    return;
  }
  const two = rnd() < 0.5;
  if (two) {
    const w1 = rr(7.5, 9.5), d1 = rr(8, 10), w2 = rr(7.5, 9.5), d2 = rr(8, 10);
    addBuilding(bx - 5.2, bz + rr(-1.5, 1.5), w1, d1, rr(7, 22));
    addBuilding(bx + 5.2, bz + rr(-1.5, 1.5), w2, d2, rr(7, 26));
  } else {
    addBuilding(bx + rr(-1.5, 1.5), bz + rr(-1.5, 1.5), rr(13, 17), rr(13, 17), rr(9, 30));
  }
});

// شجر على الأركان
BLOCKS.forEach(([bx, bz]) => {
  for (let k = 0; k < 2; k++) {
    addTree(bx + rr(-10, 10), bz + (rnd() < 0.5 ? -10.2 : 10.2));
    addTree(bx + (rnd() < 0.5 ? -10.2 : 10.2), bz + rr(-10, 10));
  }
});

// أعمدة نور على أطراف الشوارع
ROADS.forEach(x => {
  for (let z = -76; z <= 76; z += 24) {
    if (ROADS.some(r => Math.abs(z - r) < 7)) continue;
    lampGeos.push(boxGeo(0.16, 6.2, 0.16, x + 6.6, 3.1, z));
    lampGeos.push(boxGeo(1.4, 0.2, 0.3, x + 6.0, 6.2, z));
  }
});

// حواجز خرسانية في الأركان الفاضية
const barrierGeos = [];
for (let i = 0; i < 26; i++) {
  const x = rr(-74, 74), z = rr(-74, 74);
  if (ROADS.some(r => Math.abs(x - r) < 9) || ROADS.some(r => Math.abs(z - r) < 9)) continue;
  if (Math.abs(x) < 30 && Math.abs(z) < 30) continue;
  const w = rr(1.4, 2.4);
  barrierGeos.push(boxGeo(w, 0.7, 0.5, x, 0.36, z));
  colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - 0.26, maxZ: z + 0.26 });
}

// سور العالم
const wallGeos = [
  boxGeo(170, 1.2, 1.4, 0, 0.6, WORLD + 4), boxGeo(170, 1.2, 1.4, 0, 0.6, -WORLD - 4),
  boxGeo(1.4, 1.2, 170, WORLD + 4, 0.6, 0), boxGeo(1.4, 1.2, 170, -WORLD - 4, 0.6, 0)
];
addMerged(wallGeos, new THREE.MeshStandardMaterial({ color: 0xa9adb2, roughness: 0.9 }));
colliders.push({ minX: -200, maxX: 200, minZ: WORLD + 3.2, maxZ: 300 });
colliders.push({ minX: -200, maxX: 200, minZ: -300, maxZ: -WORLD - 3.2 });
colliders.push({ minX: WORLD + 3.2, maxX: 300, minZ: -200, maxZ: 200 });
colliders.push({ minX: -300, maxX: -WORLD - 3.2, minZ: -200, maxZ: 200 });

addMerged(windowGeos, new THREE.MeshStandardMaterial({ color: 0x4a6274, roughness: 0.4, metalness: 0.3 }));
addMerged(roofGeos, new THREE.MeshStandardMaterial({ color: 0x8f8d86, roughness: 0.95 }));
addMerged(trunkGeos, new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }));
addMerged(leafGeos, new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 1, flatShading: true }));
addMerged(lampGeos, new THREE.MeshStandardMaterial({ color: 0x6d7378, roughness: 0.6, metalness: 0.4 }));
addMerged(barrierGeos, new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.95 }));

/* ---------------- العربية ---------------- */
function trapezoid(bw, bd, tw, td, h, shiftZ) {
  const b = [[-bw / 2, 0, -bd / 2], [bw / 2, 0, -bd / 2], [bw / 2, 0, bd / 2], [-bw / 2, 0, bd / 2]];
  const t = [[-tw / 2, h, -td / 2 + shiftZ], [tw / 2, h, -td / 2 + shiftZ], [tw / 2, h, td / 2 + shiftZ], [-tw / 2, h, td / 2 + shiftZ]];
  const all = b.concat(t);
  const pos = [];
  const tri = (a, c, d) => { pos.push(...all[a], ...all[c], ...all[d]); };
  [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].forEach(q => { tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); });
  tri(4, 5, 6); tri(4, 6, 7);
  tri(0, 2, 1); tri(0, 3, 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

const paintMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(cfg.paint), metalness: 0.45, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25
});
const trimMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22, metalness: 0.45, roughness: 0.55 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x141e27, metalness: 0.9, roughness: 0.1, side: THREE.DoubleSide });
const rimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(cfg.rimColor), metalness: 0.92, roughness: 0.26 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.92 });
const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff0c0, emissiveIntensity: 0.5, roughness: 0.2 });
const tailMat = new THREE.MeshStandardMaterial({ color: 0x7a1114, emissive: 0xff1a1a, emissiveIntensity: 0.35, roughness: 0.3 });

const carRoot = new THREE.Group();
const carBody = new THREE.Group();
carRoot.add(carBody);
scene.add(carRoot);

const lower = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.46, 4.24), paintMat);
lower.position.y = 0.66; carBody.add(lower);

const hood = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.16, 1.18), paintMat);
hood.position.set(0, 0.92, 1.4); carBody.add(hood);

const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.2, 0.92), paintMat);
trunk.position.set(0, 0.94, -1.62); carBody.add(trunk);

const cabin = new THREE.Mesh(trapezoid(1.7, 2.3, 1.36, 1.16, 0.52, -0.16), glassMat);
cabin.position.y = 0.86; carBody.add(cabin);

const roof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.09, 1.18), paintMat);
roof.position.set(0, 1.39, -0.14); carBody.add(roof);

const grille = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.17, 0.08), trimMat);
grille.position.set(0, 0.74, 2.14); carBody.add(grille);
const fBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.26, 0.28), trimMat);
fBumper.position.set(0, 0.56, 2.06); carBody.add(fBumper);
const rBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.26, 0.28), trimMat);
rBumper.position.set(0, 0.56, -2.06); carBody.add(rBumper);
const skirtL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 2.4), trimMat);
skirtL.position.set(-0.93, 0.45, 0); carBody.add(skirtL);
const skirtR = skirtL.clone(); skirtR.position.x = 0.93; carBody.add(skirtR);

const headL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.09), headMat);
headL.position.set(-0.66, 0.8, 2.13); carBody.add(headL);
const headR = headL.clone(); headR.position.x = 0.66; carBody.add(headR);
const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.09), tailMat);
tailL.position.set(-0.64, 0.84, -2.13); carBody.add(tailL);
const tailR = tailL.clone(); tailR.position.x = 0.64; carBody.add(tailR);

const mirL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.12), trimMat);
mirL.position.set(-0.96, 1.02, 0.62); carBody.add(mirL);
const mirR = mirL.clone(); mirR.position.x = 0.96; carBody.add(mirR);

const spoiler = new THREE.Group();
const spStandL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.1), trimMat);
spStandL.position.set(-0.62, 0.06, 0);
const spStandR = spStandL.clone(); spStandR.position.x = 0.62;
const spBlade = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.07, 0.36), trimMat);
spBlade.position.set(0, 0.17, -0.02);
spoiler.add(spStandL, spStandR, spBlade);
spoiler.position.set(0, 1.0, -1.95);
spoiler.rotation.x = -0.12;
carBody.add(spoiler);

const wheels = [];
function buildRim(style) {
  const g = new THREE.Group();
  if (style === 'sport') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.19, 12), rimMat);
    disc.rotation.z = Math.PI / 2; g.add(disc);
    for (let i = 0; i < 5; i++) {
      const sg = new THREE.BoxGeometry(0.05, 0.24, 0.07);
      sg.translate(0, 0.1, 0);
      const s = new THREE.Mesh(sg, rimMat);
      s.rotation.x = i * Math.PI * 2 / 5;
      g.add(s);
    }
  } else if (style === 'classic') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.16, 16), rimMat);
    disc.rotation.z = Math.PI / 2; g.add(disc);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), rimMat);
    hub.position.x = 0.06; g.add(hub);
  } else {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.17, 10), new THREE.MeshStandardMaterial({ color: 0x2a2d31, metalness: 0.7, roughness: 0.5 }));
    disc.rotation.z = Math.PI / 2; g.add(disc);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 8), rimMat);
    hub.rotation.z = Math.PI / 2; g.add(hub);
  }
  return g;
}

const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14);
tireGeo.rotateZ(Math.PI / 2);

function makeWheel(x, z, side) {
  const spin = new THREE.Group();
  spin.add(new THREE.Mesh(tireGeo, tireMat));
  const rim = buildRim(cfg.rim);
  rim.position.x = side * 0.065;
  spin.add(rim);
  const steer = new THREE.Group();
  steer.add(spin);
  steer.position.set(x, 0.36, z);
  carRoot.add(steer);
  return { steer, spin, rimGroup: rim, side, isFront: z > 0 };
}
wheels.push(makeWheel(-0.87, 1.36, -1), makeWheel(0.87, 1.36, 1), makeWheel(-0.87, -1.36, -1), makeWheel(0.87, -1.36, 1));

const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(1.9, 18),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.09;
shadow.scale.set(1, 1.6, 1);
carRoot.add(shadow);

/* ---------------- تطبيق التعديلات ---------------- */
const applyPaint = () => paintMat.color.set(cfg.paint);
function applyRimStyle() {
  wheels.forEach(w => {
    w.spin.remove(w.rimGroup);
    const nr = buildRim(cfg.rim);
    nr.position.x = w.side * 0.065;
    w.spin.add(nr);
    w.rimGroup = nr;
  });
}
const applyRimColor = () => rimMat.color.set(cfg.rimColor);
function applySpoiler() {
  spoiler.visible = cfg.spoiler > 0;
  const s = cfg.spoiler === 2 ? 1.22 : 1;
  spoiler.scale.set(s, s, s);
  spoiler.position.y = 1.0 + (cfg.spoiler === 2 ? 0.04 : 0);
}
const applyRide = () => { carBody.position.y = -0.06 + (cfg.ride / 100) * 0.2; };
const engineStats = () => {
  const e = cfg.engine / 100;
  return { maxSpeed: 22 + 16 * e, accel: 7 + 9 * e };
};
applyPaint(); applyRimColor(); applySpoiler(); applyRide();

/* ---------------- الفيزياء ---------------- */
const START = { x: 0, z: 14, yaw: 0 };
const car = { x: START.x, z: START.z, yaw: START.yaw, vx: 0, vz: 0, vf: 0, vr: 0, steer: 0, spin: 0 };
const input = { gas: false, brake: false, left: false, right: false, hand: false };

function stepPhysics(dt) {
  const st = engineStats();
  const fwdX = Math.sin(car.yaw), fwdZ = Math.cos(car.yaw);
  const rightX = Math.cos(car.yaw), rightZ = -Math.sin(car.yaw);

  let vf = car.vx * fwdX + car.vz * fwdZ;
  let vr = car.vx * rightX + car.vz * rightZ;

  if (input.gas) vf += st.accel * dt;
  if (input.brake) {
    if (vf > 0.6) vf -= 26 * dt;
    else vf -= st.accel * 0.5 * dt;
  }
  if (!input.gas && !input.brake) vf *= Math.exp(-0.6 * dt);
  if (input.hand) vf *= Math.exp(-1.1 * dt);
  vf *= Math.exp(-0.05 * dt);
  vf = clamp(vf, -st.maxSpeed * 0.3, st.maxSpeed);

  // ملاحظة: +x في العالم بيطلع شمال الكاميرا، فالضغط على يمين لازم يقلل الزاوية
  const target = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  car.steer += (target - car.steer) * Math.min(1, dt * 8);

  const spd = Math.abs(vf);
  const steerAngle = car.steer * 0.62 * (1 - 0.72 * Math.min(1, spd / st.maxSpeed));
  const wheelbase = 2.72;
  const aLatMax = input.hand ? 20 : 13.5;
  let yawRate = (vf * Math.tan(steerAngle)) / wheelbase;
  const cap = aLatMax / Math.max(2.2, spd);
  yawRate = clamp(yawRate, -cap, cap);
  if (input.hand) yawRate *= 1.35;
  car.yaw += yawRate * dt;

  const grip = input.hand ? 2.2 : 8.5;
  vr *= Math.exp(-grip * dt);

  const nfX = Math.sin(car.yaw), nfZ = Math.cos(car.yaw);
  const nrX = Math.cos(car.yaw), nrZ = -Math.sin(car.yaw);
  car.vx = nfX * vf + nrX * vr;
  car.vz = nfZ * vf + nrZ * vr;
  car.vf = vf; car.vr = vr;

  car.x += car.vx * dt;
  car.z += car.vz * dt;

  const R = 1.5;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    const cx = clamp(car.x, b.minX, b.maxX);
    const cz = clamp(car.z, b.minZ, b.maxZ);
    const dx = car.x - cx, dz = car.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < R * R) {
      let nx, nz, pen;
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2);
        nx = dx / d; nz = dz / d; pen = R - d;
      } else {
        const toL = car.x - b.minX, toR = b.maxX - car.x, toT = car.z - b.minZ, toB = b.maxZ - car.z;
        const m = Math.min(toL, toR, toT, toB);
        if (m === toL) { nx = -1; nz = 0; pen = toL + R; }
        else if (m === toR) { nx = 1; nz = 0; pen = toR + R; }
        else if (m === toT) { nx = 0; nz = -1; pen = toT + R; }
        else { nx = 0; nz = 1; pen = toB + R; }
      }
      car.x += nx * pen;
      car.z += nz * pen;
      const vn = car.vx * nx + car.vz * nz;
      if (vn < 0) {
        car.vx -= vn * nx * 1.3;
        car.vz -= vn * nz * 1.3;
        car.vx *= 0.75; car.vz *= 0.75;
      }
    }
  }

  carRoot.position.set(car.x, 0, car.z);
  carRoot.rotation.y = car.yaw;

  car.spin += (vf * dt) / 0.36;
  wheels.forEach(w => {
    w.spin.rotation.x = car.spin;
    if (w.isFront) w.steer.rotation.y = car.steer * 0.42;
  });

  const roll = clamp(-vr * 0.014, -0.075, 0.075);
  carBody.rotation.z += (roll - carBody.rotation.z) * Math.min(1, dt * 6);
  const pitch = clamp((input.brake && vf > 2 ? 0.035 : 0) - (input.gas ? 0.02 : 0), -0.05, 0.05);
  carBody.rotation.x += (pitch - carBody.rotation.x) * Math.min(1, dt * 5);

  tailMat.emissiveIntensity = input.brake ? 1.6 : 0.35;
}

/* ---------------- الكاميرا ---------------- */
const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3();
let camMode = 'chase';
let orbit = 0;

function blockedAt(x, z, r) {
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true;
  }
  return false;
}
function clearCamera(px, pz, out) {
  const steps = 7;
  let t = 1;
  for (let i = 1; i <= steps; i++) {
    const tt = i / steps;
    if (blockedAt(car.x + (px - car.x) * tt, car.z + (pz - car.z) * tt, 0.7)) { t = (i - 1) / steps; break; }
  }
  t = Math.max(t, 0.28);
  out.x = car.x + (px - car.x) * t;
  out.z = car.z + (pz - car.z) * t;
  return t;
}

function updateCamera(dt) {
  if (camMode === 'orbit') {
    orbit += dt * 0.4;
    const r = 9.5;
    camPos.set(car.x + Math.sin(orbit) * r, 2.4, car.z + Math.cos(orbit) * r);
    camera.position.lerp(camPos, Math.min(1, dt * 5));
    camTarget.set(car.x, -1.9, car.z);
    camera.lookAt(camTarget);
    camera.fov += (60 - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
    return;
  }
  const spd = Math.abs(car.vf);
  const dist = 7.4 + Math.min(1.6, spd * 0.045);
  const height = 3.7 + Math.min(0.3, spd * 0.008);
  const wx = car.x - Math.sin(car.yaw) * dist;
  const wz = car.z - Math.cos(car.yaw) * dist;
  const clear = { x: wx, z: wz };
  const tClear = clearCamera(wx, wz, clear);
  camPos.set(clear.x, height + (1 - tClear) * 3.2, clear.z);
  camera.position.lerp(camPos, 1 - Math.exp(-dt * 6));
  if (blockedAt(camera.position.x, camera.position.z, 0.55)) {
    const c2 = { x: camera.position.x, z: camera.position.z };
    const t2 = clearCamera(camera.position.x, camera.position.z, c2);
    camera.position.x = c2.x; camera.position.z = c2.z;
    camera.position.y = Math.max(camera.position.y, height + (1 - t2) * 3.2);
  }
  camTarget.set(car.x + Math.sin(car.yaw) * 10, 1.0, car.z + Math.cos(car.yaw) * 10);
  camera.lookAt(camTarget);
  const wantFov = 60 + Math.min(11, spd * 0.28);
  camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 3);
  camera.updateProjectionMatrix();
}

/* ---------------- التحكم ---------------- */
const KEYMAP = {
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'hand'
};
addEventListener('keydown', e => { const k = KEYMAP[e.code]; if (k) { input[k] = true; e.preventDefault(); } });
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) { input[k] = false; e.preventDefault(); } });
addEventListener('blur', () => { Object.keys(input).forEach(k => input[k] = false); });

document.querySelectorAll('.pad button').forEach(btn => {
  const key = btn.dataset.k;
  const on = e => {
    e.preventDefault();
    input[key] = true;
    btn.classList.add('on');
    if (btn.setPointerCapture && e.pointerId !== undefined) { try { btn.setPointerCapture(e.pointerId); } catch (_) {} }
  };
  const off = () => { input[key] = false; btn.classList.remove('on'); };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointercancel', off);
  btn.addEventListener('pointerleave', off);
  btn.addEventListener('contextmenu', e => e.preventDefault());
});

/* ---------------- المرآب ---------------- */
const PAINTS = ['#101215', '#eef1f4', '#b9c0c7', '#c2231f', '#1b4fa8', '#1d5a3a', '#e2701b', '#c9a227', '#5a2b7a'];
const RIMCOLORS = ['#cfd6dc', '#1a1c1f', '#c8a951', '#8a3b2e'];
const paintsEl = document.getElementById('paints');
const rimsEl = document.getElementById('rims');
const rimColorsEl = document.getElementById('rimcolors');
const spoilersEl = document.getElementById('spoilers');

PAINTS.forEach(c => {
  const d = document.createElement('button');
  d.className = 'sw' + (c === cfg.paint ? ' on' : '');
  d.style.background = c; d.dataset.v = c; d.setAttribute('aria-label', 'دهان ' + c);
  paintsEl.appendChild(d);
});
RIMCOLORS.forEach(c => {
  const d = document.createElement('button');
  d.className = 'sw' + (c === cfg.rimColor ? ' on' : '');
  d.style.background = c; d.dataset.v = c; d.setAttribute('aria-label', 'لون جنط ' + c);
  rimColorsEl.appendChild(d);
});
[['sport', 'رياضية'], ['classic', 'كلاسيك'], ['steel', 'فولاذ']].forEach(([v, label]) => {
  const b = document.createElement('button');
  b.className = 'opt' + (v === cfg.rim ? ' on' : '');
  b.textContent = label; b.dataset.v = v; rimsEl.appendChild(b);
});
[['0', 'بدون'], ['1', 'صغير'], ['2', 'كبير']].forEach(([v, label]) => {
  const b = document.createElement('button');
  b.className = 'opt' + (Number(v) === cfg.spoiler ? ' on' : '');
  b.textContent = label; b.dataset.v = v; spoilersEl.appendChild(b);
});

const selectIn = (container, btn) => { container.querySelectorAll('.on').forEach(e => e.classList.remove('on')); btn.classList.add('on'); };
paintsEl.addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; cfg.paint = b.dataset.v; selectIn(paintsEl, b); applyPaint(); save(); });
rimColorsEl.addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; cfg.rimColor = b.dataset.v; selectIn(rimColorsEl, b); applyRimColor(); save(); });
rimsEl.addEventListener('click', e => { const b = e.target.closest('.opt'); if (!b) return; cfg.rim = b.dataset.v; selectIn(rimsEl, b); applyRimStyle(); save(); });
spoilersEl.addEventListener('click', e => { const b = e.target.closest('.opt'); if (!b) return; cfg.spoiler = Number(b.dataset.v); selectIn(spoilersEl, b); applySpoiler(); save(); });

const rideEl = document.getElementById('ride');
const engEl = document.getElementById('engine');
const rideVal = document.getElementById('rideVal');
const statSpeed = document.getElementById('statSpeed');

const rideLabel = v => (v < 25 ? 'واطي' : v < 60 ? 'وسط' : v < 85 ? 'عالي' : 'عالي جدًا');
function updateStats() {
  statSpeed.textContent = Math.round(engineStats().maxSpeed * 3.6) + ' كم/س';
}
rideEl.value = cfg.ride; engEl.value = cfg.engine;
rideVal.textContent = rideLabel(cfg.ride);
updateStats();

rideEl.addEventListener('input', () => { cfg.ride = Number(rideEl.value); rideVal.textContent = rideLabel(cfg.ride); applyRide(); save(); });
engEl.addEventListener('input', () => { cfg.engine = Number(engEl.value); updateStats(); save(); });

const garageEl = document.getElementById('garage');
function openGarage() {
  garageEl.classList.add('open');
  document.body.classList.add('garage-open');
  camMode = 'orbit';
  Object.keys(input).forEach(k => input[k] = false);
  document.querySelectorAll('.pad button').forEach(b => b.classList.remove('on'));
}
function closeGarage() { garageEl.classList.remove('open'); document.body.classList.remove('garage-open'); camMode = 'chase'; }
document.getElementById('btnGarage').addEventListener('click', openGarage);
document.getElementById('gclose').addEventListener('click', closeGarage);
document.getElementById('gx').addEventListener('click', closeGarage);
garageEl.addEventListener('click', e => { if (e.target === garageEl) closeGarage(); });
document.getElementById('btnReset').addEventListener('click', () => {
  car.x = START.x; car.z = START.z; car.yaw = START.yaw;
  car.vx = car.vz = car.vf = car.vr = 0; car.steer = 0;
});

/* ---------------- الخريطة الصغيرة ---------------- */
const mapEl = document.getElementById('minimap');
const mctx = mapEl.getContext('2d');
const MAP_R = 90;
function drawMap() {
  const s = mapEl.width / (MAP_R * 2);
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.clearRect(0, 0, mapEl.width, mapEl.height);
  mctx.fillStyle = 'rgba(10,12,15,.72)';
  mctx.fillRect(0, 0, mapEl.width, mapEl.height);
  mctx.strokeStyle = 'rgba(150,160,170,.55)';
  mctx.lineWidth = Math.max(2, 12 * s);
  ROADS.forEach(r => {
    mctx.beginPath();
    mctx.moveTo((r + MAP_R) * s, 0); mctx.lineTo((r + MAP_R) * s, mapEl.height);
    mctx.moveTo(0, (r + MAP_R) * s); mctx.lineTo(mapEl.width, (r + MAP_R) * s);
    mctx.stroke();
  });
  mctx.fillStyle = 'rgba(190,200,210,.35)';
  BLOCKS.forEach(([bx, bz]) => {
    mctx.fillRect((bx - 8 + MAP_R) * s, (bz - 8 + MAP_R) * s, 16 * s, 16 * s);
  });
  // العربية
  const px = (car.x + MAP_R) * s, py = (car.z + MAP_R) * s;
  mctx.save();
  mctx.translate(px, py);
  mctx.rotate(-car.yaw + Math.PI);
  mctx.fillStyle = '#d4af37';
  mctx.beginPath();
  mctx.moveTo(0, -6); mctx.lineTo(4, 5); mctx.lineTo(-4, 5);
  mctx.closePath(); mctx.fill();
  mctx.restore();
}
setInterval(drawMap, 120);

/* ---------------- الحلقة ---------------- */
const spdEl = document.getElementById('spd');
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
let shownSpeed = -1;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;

  if (camMode !== 'orbit') {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 5) { stepPhysics(STEP); acc -= STEP; }
  } else {
    acc = 0;
  }
  updateCamera(dt);

  const kmh = Math.round(Math.abs(car.vf) * 3.6);
  if (kmh !== shownSpeed) { spdEl.textContent = kmh; shownSpeed = kmh; }

  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

const hint = document.getElementById('hint');
setTimeout(() => hint.classList.add('hide'), 8000);
document.body.classList.toggle('nokb', isTouch);

window.__carGame = { car, cfg, input, openGarage, closeGarage, save, scene, renderer };
