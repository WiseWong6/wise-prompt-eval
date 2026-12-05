// 30 米钢制拖网船：程序化船体 + 上层建筑 + 渔具 + 四点浮力物理 + 尾流
import * as THREE from 'three';
import { clamp, damp, fbm3, makeDeckTexture, makeNetTexture, makeWindowTexture, mulberry32 } from './utils.js';

const rnd = mulberry32(31);

// ---------- 船体线型 ----------
const ST_Z = [-15, -13, -10, -6, -2, 2, 6, 10, 13, 15];
const ST_B = [3.1, 3.6, 3.9, 4.0, 4.0, 3.85, 3.4, 2.6, 1.5, 0.12];
const ST_K = [-1.9, -2.1, -2.3, -2.4, -2.4, -2.35, -2.2, -1.9, -1.4, -0.5];
const ST_D = [2.0, 1.9, 1.8, 1.75, 1.75, 1.8, 2.0, 2.85, 3.25, 3.6]; // 尾楼与船首楼抬高
const XF = [0.06, 0.42, 0.72, 0.9, 0.985, 1.03];
const YF = [0, 0.1, 0.3, 0.58, 0.82, 1.0];
const PTS = 16; // 每站顶点数

function stationPoints(i) {
  const b = ST_B[i], k = ST_K[i], d = ST_D[i];
  const pts = [];
  pts.push([-b * 0.95, d + 0.8], [-b * 1.03, d + 0.8]);
  for (let j = 5; j >= 0; j--) pts.push([-b * XF[j], k + (d - k) * YF[j]]);
  for (let j = 0; j <= 5; j++) pts.push([b * XF[j], k + (d - k) * YF[j]]);
  pts.push([b * 1.03, d + 0.8], [b * 0.95, d + 0.8]);
  return pts;
}

function buildHull() {
  const n = ST_Z.length;
  const pos = [], col = [], idx = [];
  const cRed = new THREE.Color('#7d2a1f');
  const cBoot = new THREE.Color('#17181a');
  const cRail = new THREE.Color('#3c4043');
  const cInner = new THREE.Color('#4a5046');
  for (let i = 0; i < n; i++) {
    const pts = stationPoints(i);
    for (let p = 0; p < PTS; p++) {
      const [x, y] = pts[p];
      pos.push(x, y, ST_Z[i]);
      let c;
      if (p === 0 || p === 15) c = cInner;
      else if (p === 1 || p === 14) c = cRail;
      else if (y < -0.35) c = cBoot;
      else c = cRed;
      // 轻微锈蚀斑驳
      const v = 0.9 + fbm3(x * 0.8, y * 0.8, ST_Z[i] * 0.3) * 0.22;
      col.push(c.r * v, c.g * v, c.b * v);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let p = 0; p < PTS - 1; p++) {
      const a = i * PTS + p, b = (i + 1) * PTS + p;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  // 尾封板
  const c0 = pos.length / 3;
  pos.push(0, 0.1, ST_Z[0]);
  col.push(cRed.r * 0.8, cRed.g * 0.8, cRed.b * 0.8);
  for (let p = 0; p < PTS - 1; p++) idx.push(c0, p + 1, p);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildDeck() {
  const pos = [], uv = [], idx = [];
  const n = ST_Z.length, W = 5;
  for (let i = 0; i < n; i++) {
    const b = ST_B[i] * 0.95, d = ST_D[i];
    for (let j = 0; j < W; j++) {
      const t = j / (W - 1);
      const x = (t - 0.5) * 2 * b;
      pos.push(x, d + 0.06 + 0.12 * (1 - (x / b) ** 2), ST_Z[i]);
      uv.push(t * 2, ST_Z[i] * 0.25);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < W - 1; j++) {
      const a = i * W + j, b = (i + 1) * W + j;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function lumpyRock(r, detail = 1, seed = 0) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = 1 + fbm3(x * 0.9 + seed, y * 0.9, z * 0.9) * 0.35;
    p.setXYZ(i, x * d, y * d * 0.72, z * d);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- 组装 ----------
export function createShip(scene, waves, particles, audio) {
  const group = new THREE.Group();
  scene.add(group);

  const hullMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.12, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(buildHull(), hullMat));

  const deckTex = makeDeckTexture();
  deckTex.repeat.set(1.5, 4);
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, color: '#6a7062', roughness: 0.85, metalness: 0.08, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(buildDeck(), deckMat));

  const white = new THREE.MeshStandardMaterial({ color: '#d6d2c8', roughness: 0.6, metalness: 0.05 });
  const steel = new THREE.MeshStandardMaterial({ color: '#5a5e62', roughness: 0.5, metalness: 0.3 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: '#2e3134', roughness: 0.6, metalness: 0.25 });
  const redPaint = new THREE.MeshStandardMaterial({ color: '#b8402f', roughness: 0.6, metalness: 0.08 });

  const box = (w, h, l, mat, x, y, z, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat);
    m.position.set(x, y, z); m.rotation.x = rx;
    group.add(m); return m;
  };

  // 主甲板室 + 驾驶室
  box(6.4, 2.6, 5.6, white, 0, 3.05, -7);
  box(5.0, 2.2, 3.2, white, 0, 5.45, -6.2);
  box(5.4, 0.16, 3.7, steel, 0, 6.63, -6.2);
  const winTex = makeWindowTexture();
  const winMat = new THREE.MeshStandardMaterial({
    map: winTex, emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 1.9,
    color: '#222222', roughness: 0.3, metalness: 0.1,
  });
  box(4.6, 1.0, 0.07, winMat, 0, 5.62, -4.58);           // 前窗
  box(0.07, 1.0, 2.6, winMat, -2.51, 5.62, -6.2);         // 左窗
  box(0.07, 1.0, 2.6, winMat, 2.51, 5.62, -6.2);          // 右窗
  box(3.6, 0.8, 0.07, winMat, 0, 5.62, -7.82);            // 后窗
  // 驾驶室翼桥
  box(7.2, 0.14, 1.0, steel, 0, 4.42, -5.4);
  // 烟囱
  box(1.2, 2.3, 0.9, redPaint, 0, 4.9, -10.3, -0.07);
  box(1.24, 0.4, 0.94, darkSteel, 0, 6.05, -10.38, -0.07);

  // 桅杆与雷达
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 9.8, 8), steel);
  mast.position.set(0, 6.7, -3.2); group.add(mast);
  box(4.4, 0.09, 0.09, steel, 0, 9.3, -3.2);
  const radar = box(1.7, 0.09, 0.24, white, 0, 7.5, -6.2);
  const radarPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6), steel);
  radarPole.position.set(0, 7.05, -6.2); group.add(radarPole);

  // 航行灯（自发光：左红右绿 + 桅顶白）
  const navMat = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.7, roughness: 0.4 });
  const navGeo = new THREE.SphereGeometry(0.1, 8, 8);
  const navP = new THREE.Mesh(navGeo, navMat('#ff3b30')); navP.position.set(-2.2, 9.3, -3.2); group.add(navP);
  const navS = new THREE.Mesh(navGeo, navMat('#34d058')); navS.position.set(2.2, 9.3, -3.2); group.add(navS);
  const navM = new THREE.Mesh(navGeo, navMat('#fff2d8')); navM.position.set(0, 11.7, -3.2); group.add(navM);
  const navSt = new THREE.Mesh(navGeo, navMat('#fff2d8')); navSt.position.set(0, 3.4, -15.1); group.add(navSt);

  // 索具
  const rigPts = [
    [0, 11.4, -3.2], [0, 4.0, 14.2],
    [0, 11.4, -3.2], [-2.6, 3.4, -14.4],
    [0, 11.4, -3.2], [2.6, 3.4, -14.4],
    [0, 9.3, -3.2], [-3.9, 2.7, -3.2],
    [0, 9.3, -3.2], [3.9, 2.7, -3.2],
    [0, 11.4, -3.2], [0, 6.7, -8.0],
    [-2.2, 9.3, -3.2], [-2.2, 6.7, -5.0],
    [2.2, 9.3, -3.2], [2.2, 6.7, -5.0],
  ];
  const rigGeo = new THREE.BufferGeometry();
  rigGeo.setAttribute('position', new THREE.Float32BufferAttribute(rigPts.flat(), 3));
  group.add(new THREE.LineSegments(rigGeo, new THREE.LineBasicMaterial({ color: '#1c1e20', transparent: true, opacity: 0.85 })));

  // 网机滚筒 + 渔网
  const netTex = makeNetTexture();
  netTex.repeat.set(4, 2);
  const netMat = new THREE.MeshStandardMaterial({ map: netTex, color: '#4a5c48', roughness: 0.95, metalness: 0 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.2, 18), netMat);
  drum.rotation.z = Math.PI / 2; drum.position.set(0, 3.0, 1.8); group.add(drum);
  for (const sx of [-1.7, 1.7]) {
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.12, 18), darkSteel);
    fl.rotation.z = Math.PI / 2; fl.position.set(sx, 3.0, 1.8); group.add(fl);
  }
  box(3.6, 0.5, 1.2, steel, 0, 2.1, 1.8);
  const netPileMat = new THREE.MeshStandardMaterial({ color: '#2c3a2e', roughness: 1, metalness: 0 });
  [[-1.8, 4.9, 1.3], [1.7, 5.2, 1.5], [0.3, 7.0, 1.6]].forEach(([x, z, r], i) => {
    const m = new THREE.Mesh(lumpyRock(r, 1, i * 13), netPileMat);
    m.position.set(x, ST_D[5] + 0.55, z);
    group.add(m);
  });

  // 尾门架（A 形架）
  const legMat = steel;
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 5.0, 8), legMat);
    leg.position.set(sx * 2.2, 4.1, -14.5);
    leg.rotation.z = sx * 0.24; leg.rotation.x = 0.26;
    group.add(leg);
  }
  box(3.6, 0.22, 0.22, steel, 0, 6.3, -15.1);
  box(0.4, 0.5, 0.3, darkSteel, 0, 5.9, -15.1);
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.0, 10), darkSteel);
  roller.rotation.z = Math.PI / 2; roller.position.set(0, 2.35, -15.0); group.add(roller);

  // 甲板泛光灯（暖色，唯一暖光源之一）
  const lampMat = new THREE.MeshStandardMaterial({ color: '#3a3d40', emissive: '#ffb066', emissiveIntensity: 2.6, roughness: 0.5 });
  const lampPositions = [[-2.6, 6.78, -4.7], [2.6, 6.78, -4.7]];
  const deckSpots = [];
  for (const [x, y, z] of lampPositions) {
    box(0.34, 0.26, 0.3, lampMat, x, y, z);
    const sp = new THREE.SpotLight('#ffb066', 26, 45, 0.72, 0.75, 1);
    sp.position.set(x, y, z);
    sp.target.position.set(x * 0.4, 1.9, 7);
    group.add(sp); group.add(sp.target);
    deckSpots.push(sp);
  }
  // 船首楼小灯
  const bowLamp = new THREE.PointLight('#ffc07a', 8, 20, 1);
  bowLamp.position.set(0, 4.6, 12.5); group.add(bowLamp);

  // 拖纲（两根，每帧更新垂曲线）
  const warpMat = new THREE.LineBasicMaterial({ color: '#3a3d40' });
  const warps = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 3), 3));
    const line = new THREE.Line(g, warpMat);
    line.frustumCulled = false;
    scene.add(line);
    warps.push({ line, sx });
  }

  // ---------- 尾流丝带 ----------
  const WN = 140;
  const wakePos = new Float32Array(WN * 2 * 3);
  const wakeUv = new Float32Array(WN * 2 * 2);
  const wakeIdx = [];
  for (let i = 0; i < WN - 1; i++) {
    const a = i * 2, b = (i + 1) * 2;
    wakeIdx.push(a, b + 1, b, a, a + 1, b + 1);
  }
  for (let i = 0; i < WN; i++) {
    wakeUv[i * 4] = 0; wakeUv[i * 4 + 1] = i / (WN - 1);
    wakeUv[i * 4 + 2] = 1; wakeUv[i * 4 + 3] = i / (WN - 1);
  }
  const wakeGeo = new THREE.BufferGeometry();
  wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3).setUsage(THREE.DynamicDrawUsage));
  wakeGeo.setAttribute('uv', new THREE.BufferAttribute(wakeUv, 2));
  wakeGeo.setIndex(wakeIdx);
  wakeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6000);
  const wakeUniforms = {
    uTime: waves.time,
    uFlash: { value: 0 },
    uStrength: { value: 0.8 },
  };
  const wakeMat = new THREE.ShaderMaterial({
    uniforms: wakeUniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vWp;
      void main(){
        vUv = uv;
        vWp = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uFlash;
      uniform float uStrength;
      varying vec2 vUv;
      varying vec3 vWp;
      float hash21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash21(i), hash21(i+vec2(1,0)), f.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), f.x), f.y);
      }
      void main(){
        float age = vUv.y;
        float cx = abs(vUv.x - 0.5) * 2.0;
        float n = vnoise(vWp.xz * 0.25 + uTime * 0.35) * 0.6 + vnoise(vWp.xz * 0.9 - uTime * 0.5) * 0.4;
        float center = (1.0 - smoothstep(0.0, 0.55, cx)) * (1.0 - age);
        float armPos = 0.2 + 0.42 * age;
        float arm = exp(-pow((cx - armPos) * 5.5, 2.0));
        float pattern = center * 1.15 + arm * 0.65;
        float a = pattern * pow(1.0 - age, 1.55) * (0.5 + 0.5 * n) * uStrength;
        vec3 col = vec3(0.8, 0.85, 0.87) * (0.5 + uFlash * 1.3);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const wake = new THREE.Mesh(wakeGeo, wakeMat);
  wake.frustumCulled = false;
  wake.renderOrder = 1;
  scene.add(wake);
  const trail = []; // {x,z,h}
  let trailTimer = 0;

  // ---------- 物理状态 ----------
  const state = {
    pos: new THREE.Vector3(190, 0, 0),
    fwd: new THREE.Vector3(0, 0, 1),
    right: new THREE.Vector3(1, 0, 0),
    heading: 0, pitch: 0, roll: 0, y: 0,
    speed: 3.2, theta: 0, bowSub: 0,
    slamCooldown: 0, washCooldown: 0,
  };
  const ROUTE_A = 190, ROUTE_B = 140;
  const spring = { heave: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, roll: { x: 0, v: 0 } };
  function stepSpring(s, target, k, d, dt) {
    s.v += (target - s.x) * k * dt;
    s.v *= Math.exp(-d * dt);
    s.x += s.v * dt;
  }

  const _bow = new THREE.Vector3(), _stern = new THREE.Vector3(), _tmp = new THREE.Vector3(), _wash = new THREE.Vector3();
  let prevBowSub = 0;
  let elapsed = 0;

  function update(dt, t, storm, onSlam) {
    elapsed += dt;
    // 航线：绕灯塔岛椭圆，船速随风暴略降
    const targetSpeed = (3.5 - 1.0 * storm) * (1 - 0.18 * Math.max(0, Math.sin(state.pitch)));
    state.speed = damp(state.speed, targetSpeed, 0.5, dt);
    const th = state.theta;
    const R = Math.hypot(ROUTE_A * Math.sin(th), ROUTE_B * Math.cos(th));
    state.theta += (state.speed / Math.max(R, 1)) * dt;
    const px = ROUTE_A * Math.cos(state.theta);
    const pz = ROUTE_B * Math.sin(state.theta);
    const dx = -ROUTE_A * Math.sin(state.theta);
    const dz = ROUTE_B * Math.cos(state.theta);
    state.heading = Math.atan2(dx, dz);
    state.pos.set(px, 0, pz);
    state.fwd.set(Math.sin(state.heading), 0, Math.cos(state.heading));
    state.right.set(state.fwd.z, 0, -state.fwd.x);

    // 四点 + 中心波面采样
    const hb = waves.height(px + state.fwd.x * 14, pz + state.fwd.z * 14, t);
    const hs = waves.height(px - state.fwd.x * 14, pz - state.fwd.z * 14, t);
    const hl = waves.height(px - state.right.x * 3.6, pz - state.right.z * 3.6, t);
    const hr = waves.height(px + state.right.x * 3.6, pz + state.right.z * 3.6, t);
    const hc = waves.height(px, pz, t);
    const heaveT = (hb + hs + hl + hr + 2 * hc) / 6 + 0.12;
    const pitchT = clamp(Math.atan2(hs - hb, 28) * 1.25, -0.34, 0.34);
    const rollT = clamp(Math.atan2(hr - hl, 7.2) * 1.3, -0.52, 0.52);
    stepSpring(spring.heave, heaveT, 5.0, 3.1, dt);
    stepSpring(spring.pitch, pitchT, 6.0, 3.4, dt);
    stepSpring(spring.roll, rollT, 5.4, 3.0, dt);
    state.y = spring.heave.x;
    state.pitch = spring.pitch.x;
    state.roll = spring.roll.x;

    group.position.set(px, state.y, pz);
    group.rotation.set(state.pitch, state.heading + Math.sin(t * 0.31) * 0.02, state.roll, 'YXZ');
    group.updateMatrixWorld();

    // 船头扎浪检测
    _bow.set(0, 0.4, 14).applyMatrix4(group.matrixWorld);
    const bowSub = hb - _bow.y;
    state.bowSub = bowSub;
    state.slamCooldown -= dt;
    state.washCooldown -= dt;
    const dSub = (bowSub - prevBowSub) / Math.max(dt, 1e-4);
    prevBowSub = bowSub;
    if (bowSub > 0.9 && dSub > 2.2 && state.slamCooldown <= 0) {
      state.slamCooldown = 1.4;
      const intensity = clamp(bowSub * 0.55, 0.6, 1.6);
      _tmp.set(_bow.x, hb + 0.3, _bow.z);
      particles.bowSplash(_tmp, state.fwd, intensity);
      audio.slam(clamp(intensity * 0.7, 0.3, 1));
      if (onSlam) onSlam(intensity, _tmp);
    }
    if (bowSub > 1.6 && state.washCooldown <= 0) {
      state.washCooldown = 0.9;
      _wash.set(0, ST_D[8] + 0.4, 12.5).applyMatrix4(group.matrixWorld);
      _tmp.copy(state.fwd).multiplyScalar(-1);
      particles.deckWash(_wash, _tmp);
    }
    // 船尾搅动
    _stern.set(0, 0.1, -15).applyMatrix4(group.matrixWorld);
    const sternH = waves.height(_stern.x, _stern.z, t);
    _stern.y = sternH + 0.15;
    if (Math.random() < 0.85) {
      _tmp.copy(state.fwd).multiplyScalar(-1);
      particles.churn(_stern, _tmp);
      particles.churn(_stern, _tmp);
    }

    // 拖纲垂曲
    for (const { line, sx } of warps) {
      const p0 = _tmp.set(sx * 1.3, 3.6, 1.8).applyMatrix4(group.matrixWorld).clone();
      const p1 = new THREE.Vector3(sx * 1.6, 6.1, -15.1).applyMatrix4(group.matrixWorld);
      const end = new THREE.Vector3().copy(state.pos).addScaledVector(state.fwd, -34);
      end.x += sx * 3; end.y = waves.height(end.x, end.z, t) - 0.6;
      const mid = new THREE.Vector3().copy(p1).lerp(end, 0.5); mid.y -= 3.5;
      const arr = line.geometry.attributes.position.array;
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const a = new THREE.Vector3().copy(p0).lerp(p1, u);
        arr[i * 3] = a.x; arr[i * 3 + 1] = a.y; arr[i * 3 + 2] = a.z;
      }
      for (let i = 9; i <= 16; i++) {
        const u = (i - 8) / 8;
        const a = new THREE.Vector3().copy(p1).multiplyScalar((1 - u) * (1 - u))
          .addScaledVector(mid, 2 * (1 - u) * u).addScaledVector(end, u * u);
        arr[i * 3] = a.x; arr[i * 3 + 1] = a.y; arr[i * 3 + 2] = a.z;
      }
      line.geometry.attributes.position.needsUpdate = true;
    }

    // 尾流采样
    trailTimer -= dt;
    if (trailTimer <= 0) {
      trailTimer = 0.12;
      trail.unshift({ x: _stern.x, z: _stern.z, h: state.heading });
      if (trail.length > WN) trail.pop();
    }
    for (let i = 0; i < WN; i++) {
      const s = trail[Math.min(i, trail.length - 1)] || { x: _stern.x, z: _stern.z, h: state.heading };
      const age = i / (WN - 1);
      const w = 2.4 + age * 12;
      const rx = Math.cos(s.h), rz = -Math.sin(s.h);
      const y = waves.height(s.x, s.z, t) + 0.14;
      wakePos[i * 6] = s.x - rx * w / 2; wakePos[i * 6 + 1] = y; wakePos[i * 6 + 2] = s.z - rz * w / 2;
      wakePos[i * 6 + 3] = s.x + rx * w / 2; wakePos[i * 6 + 4] = y; wakePos[i * 6 + 5] = s.z + rz * w / 2;
    }
    wakeGeo.attributes.position.needsUpdate = true;
    wakeUniforms.uStrength.value = 0.5 + 0.4 * storm;

    radar.rotation.y = t * 2.2;
    return state;
  }

  // 甲板灯世界坐标（供海面暖色高光）
  const lightWorld = new THREE.Vector3();
  function deckLightWorld() {
    lightWorld.set(0, 6.8, -4.7).applyMatrix4(group.matrixWorld);
    return lightWorld;
  }

  return { group, update, state, deckLightWorld, wakeUniforms, deckSpots };
}