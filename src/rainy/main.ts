import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SharedAnimeUniforms } from '../materials/toonMaterials';
import { createRainyTextures } from './textures';
import { createRainyMaterials, GLOW_TEX } from './materials';
import { NightOutlinePipeline } from './nightOutline';
import { buildBase } from './base';
import { buildStore } from './store';
import { buildInterior } from './interior';
import { buildProps } from './props';
import { buildWeather } from './weather';
import { STORE, HALF, PLINTH_H } from './config';

const app = document.getElementById('app')!;

/* ---------------- 渲染器 ---------------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const dprOf = () => Math.min(window.devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(dprOf());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x080b12, 1);
renderer.domElement.setAttribute('role', 'img');
renderer.domElement.setAttribute(
  'aria-label',
  '雨夜便利店街角：一个可拖拽旋转、滚轮缩放的微缩三维场景'
);
app.appendChild(renderer.domElement);

/* ---------------- 场景与相机 ---------------- */
const scene = new THREE.Scene();
const aspect = window.innerWidth / window.innerHeight;
const fovOf = (a: number) => (a < 0.85 ? 44 : a < 1.25 ? 33 : 27);
const camera = new THREE.PerspectiveCamera(fovOf(aspect), aspect, 0.3, 220);
camera.position.set(-27.7, 15.3, 34.2);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.target.set(0.5, 2.05, -1.1);
controls.minDistance = 9;
controls.maxDistance = 72;
controls.minPolarAngle = 0.16;
controls.maxPolarAngle = Math.PI * 0.47;
controls.panSpeed = 0.55;
controls.rotateSpeed = 0.78;
controls.zoomSpeed = 0.85;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.28;
controls.update();
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

/** 根据当前画幅自动调整机位距离，保证整个方形底座始终完整入画（含 iframe 窄画幅） */
const BASE_CORNERS: THREE.Vector3[] = [];
for (const x of [-HALF, HALF]) {
  for (const z of [-HALF, HALF]) {
    for (const y of [0, -PLINTH_H]) BASE_CORNERS.push(new THREE.Vector3(x, y, z));
  }
}
const baseProbe = new THREE.Vector3();

function fitCameraToBase(margin = 0.9) {
  const dir = new THREE.Vector3().subVectors(camera.position, controls.target).normalize();
  let best = 120;
  for (let d = 18; d <= 120; d += 0.5) {
    camera.position.copy(controls.target).addScaledVector(dir, d);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld(true);
    let maxX = 0;
    let maxY = 0;
    for (const c of BASE_CORNERS) {
      baseProbe.copy(c).project(camera);
      maxX = Math.max(maxX, Math.abs(baseProbe.x));
      maxY = Math.max(maxY, Math.abs(baseProbe.y));
    }
    if (maxX <= margin && maxY <= margin) {
      best = d;
      break;
    }
  }
  camera.position.copy(controls.target).addScaledVector(dir, best);
  controls.update();
}

fitCameraToBase();

let autoRotateOn = true;
const stopAuto = () => {
  if (!autoRotateOn) return;
  autoRotateOn = false;
  controls.autoRotate = false;
};
renderer.domElement.addEventListener('pointerdown', stopAuto, { once: true });
renderer.domElement.addEventListener('wheel', stopAuto, { once: true });

/* ---------------- 灯光 ---------------- */
const hemi = new THREE.HemisphereLight(0x54749f, 0x0e131c, 0.8);
scene.add(hemi);

const key = new THREE.DirectionalLight(0xa8bfe8, 1.62);
key.position.set(-9.5, 19.0, 12.0);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 4;
key.shadow.camera.far = 60;
const sb = 15.5;
key.shadow.camera.left = -sb;
key.shadow.camera.right = sb;
key.shadow.camera.top = sb;
key.shadow.camera.bottom = -sb;
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.03;
key.shadow.radius = 1.2;
key.target.position.set(0, 1.5, -1);
scene.add(key, key.target);

// 冷色补光：让背离主光的墙面保留一点蓝调层次
const fill = new THREE.DirectionalLight(0x7c9ccf, 0.5);
fill.position.set(14, 9, -14);
scene.add(fill);

// 室内暖光（透过玻璃溢出到人行道）
const warmA = new THREE.PointLight(0xffcd92, 12.0, 9.0, 2.0);
warmA.position.set(1.2, 2.55, -1.1);
scene.add(warmA);
const warmB = new THREE.PointLight(0xffd199, 10.5, 8.8, 2.0);
warmB.position.set(4.9, 2.55, -3.8);
scene.add(warmB);
const warmC = new THREE.PointLight(0xffc98c, 9.0, 7.6, 2.0);
warmC.position.set(1.6, 2.4, -6.5);
scene.add(warmC);

// 雨棚下的灯带
const awningLight = new THREE.PointLight(0xffe3b8, 6.0, 6.4, 2.0);
awningLight.position.set(3.0, 2.62, 1.35);
scene.add(awningLight);

// 自动贩卖机冷白
const vmLight = new THREE.PointLight(0xd8f0ff, 3.2, 4.2, 2.0);
vmLight.position.set(8.3, 1.3, 2.0);
scene.add(vmLight);
const vmLight2 = new THREE.PointLight(0xffdcb8, 3.0, 4.0, 2.0);
vmLight2.position.set(-9.3, 1.3, 3.6);
scene.add(vmLight2);

// 路灯
const lampLight = new THREE.PointLight(0xffcf9a, 7.0, 11.0, 2.0);
lampLight.position.set(-0.25, 4.35, 5.35);
scene.add(lampLight);
const lampLight2 = new THREE.PointLight(0xffcf9a, 5.0, 8.0, 2.0);
lampLight2.position.set(2.6, 4.4, 9.1);
scene.add(lampLight2);

// 小巷门灯
const alleyLight = new THREE.PointLight(0xffc98f, 4.2, 5.0, 2.0);
alleyLight.position.set(7.6, 2.4, -4.1);
scene.add(alleyLight);

/* ---------------- 组装场景 ---------------- */
const shared: SharedAnimeUniforms = { uTime: { value: 0 } };
const tex = createRainyTextures();
const mats = createRainyMaterials(shared, tex);

const root = new THREE.Group();
scene.add(root);

const base = buildBase(mats, tex);
root.add(base.group);

const store = buildStore(mats, tex);
root.add(store.group);
root.add(store.transparent);

const interior = buildInterior(mats, tex);
root.add(interior.group);
root.add(interior.transparent);

const props = buildProps(mats, tex);
root.add(props.group);
root.add(props.transparent);

const weather = buildWeather(mats, shared);
root.add(weather.group);

/* ---------------- 光晕（体积感） ---------------- */
const glowTex = GLOW_TEX;
const addGlow = (x: number, y: number, z: number, size: number, color: number, opacity: number) => {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sp.position.set(x, y, z);
  sp.scale.set(size, size, 1);
  sp.layers.set(1);
  scene.add(sp);
  return sp;
};
// 底座下的柔光，让模型像摆在展台上
const halo = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 34),
  new THREE.MeshBasicMaterial({
    map: GLOW_TEX,
    color: 0x35496b,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
halo.rotation.x = -Math.PI / 2;
halo.position.set(0, -1.75, 0);
halo.layers.set(1);
scene.add(halo);

addGlow(2.6, 2.6, 1.4, 11, 0xffb877, 0.1);
addGlow(2.9, 3.1, 1.0, 9, 0xffd9a8, 0.07);
addGlow(8.3, 1.5, 2.0, 4.2, 0xcfe8ff, 0.06);
addGlow(-0.25, 4.3, 5.3, 3.6, 0xffcf9a, 0.08);

/* ---------------- 描边后处理 ---------------- */
const pipeline = new NightOutlinePipeline(window.innerWidth, window.innerHeight, dprOf());

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = dprOf();
  camera.aspect = w / h;
  camera.fov = fovOf(camera.aspect);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
  pipeline.resize(w, h, dpr);
  renderer.shadowMap.needsUpdate = true;
  if (autoRotateOn) fitCameraToBase();
});

renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

/* ---------------- 动态细节 ---------------- */
const doorW = (STORE.doorX1 - STORE.doorX0) / 2;
const doorLeftX = store.doorLeft.position.x;
const doorRightX = store.doorRight.position.x;
const doorCycle = 15.5;

const blink = (t: number, seed: number) => {
  const n = Math.sin(t * 3.1 + seed) * Math.sin(t * 7.7 + seed * 2.3) * Math.sin(t * 1.3 + seed * 0.7);
  return n;
};

let signFlickerT = 0;
let signLevel = 1;

function animateDoor(t: number) {
  const p = t % doorCycle;
  let open = 0;
  if (p > 8.2 && p < 9.0) open = (p - 8.2) / 0.8;
  else if (p >= 9.0 && p < 11.4) open = 1;
  else if (p >= 11.4 && p < 12.3) open = 1 - (p - 11.4) / 0.9;
  const eased = open * open * (3 - 2 * open);
  store.doorLeft.position.x = doorLeftX - eased * (doorW - 0.04);
  store.doorRight.position.x = doorRightX + eased * (doorW - 0.04);
  return eased;
}

function animateTraffic(t: number) {
  const cycle = t % 17;
  const green = cycle < 8.5;
  const yellow = cycle >= 8.5 && cycle < 10.5;
  const red = cycle >= 10.5;
  const set = (lamp: { mesh: THREE.Mesh; color: number }, on: boolean) => {
    const m = lamp.mesh.material as THREE.MeshBasicMaterial;
    const target = on ? 1.0 : 0.14;
    m.opacity += (target - m.opacity) * 0.25;
  };
  set(props.trafficLamps[0], green);
  set(props.trafficLamps[1], yellow);
  set(props.trafficLamps[2], red);
  set(props.pedestrianLamps[0], green || yellow);
  set(props.pedestrianLamps[1], red);
}

const clock = new THREE.Clock();
let shadowFrames = 0;

function frame() {
  requestAnimationFrame(frame);
  const t = clock.getElapsedTime();
  shared.uTime.value = t;

  const open = animateDoor(t);
  animateTraffic(t);
  weather.update(t);

  // 招牌偶发闪烁
  signFlickerT -= 1 / 60;
  if (signFlickerT <= 0) {
    signFlickerT = 2.6 + Math.random() * 5.5;
    if (Math.random() < 0.45) signLevel = 0.62 + Math.random() * 0.12;
    else signLevel = 1;
  }
  const flick = signLevel + Math.sin(t * 41) * 0.012;
  mats.blade.emissiveIntensity = 0.9 * flick;
  mats.fascia.emissiveIntensity = 0.9 + Math.sin(t * 0.7) * 0.02;

  // 门开时室内光溢出增强
  awningLight.intensity = 6.4 + open * 3.4;
  warmA.intensity = 11.4 + open * 1.6;

  // 小巷灯泡的微弱不稳定
  props.flickerLamps.forEach((m, i) => {
    const b = 0.86 + Math.max(0, blink(t, i * 3.7)) * 0.22;
    (m.material as THREE.MeshBasicMaterial).opacity = 1;
    m.scale.setScalar(b);
  });
  alleyLight.intensity = 3.8 + Math.max(0, blink(t, 5.1)) * 1.4;

  // 灯晕呼吸
  props.lampGlows.forEach((g, i) => {
    (g.material as THREE.MeshBasicMaterial).opacity = 0.34 + Math.sin(t * 1.4 + i) * 0.02;
  });

  controls.update();

  // 平移范围限制在底座附近
  const tg = controls.target;
  tg.x = THREE.MathUtils.clamp(tg.x, -6, 6);
  tg.y = THREE.MathUtils.clamp(tg.y, 0.5, 5.5);
  tg.z = THREE.MathUtils.clamp(tg.z, -6, 6);

  if (shadowFrames < 3) {
    renderer.shadowMap.needsUpdate = true;
    shadowFrames++;
  }

  pipeline.render(renderer, scene, camera);
}

// 入场：淡入
const veil = document.getElementById('veil');
if (veil) {
  requestAnimationFrame(() => {
    veil.style.opacity = '0';
    setTimeout(() => veil.remove(), 1600);
  });
}

// 调试用（截图取景）
(window as unknown as Record<string, unknown>).__rainy = { camera, controls, scene, renderer };

frame();
