import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SharedAnimeUniforms } from '../materials/toonMaterials';
import { CARTS, CartSpec, HALF, PLINTH_H, WALK_BOUNDS, STREET } from './config';
import { createMarketTextures } from './textures';
import { createMarketMaterials } from './materials';
import { MarketPainter } from './geometry';
import { buildBase } from './base';
import { buildBuildings, BUILDING_LIGHT_SPOTS } from './buildings';
import { buildCarts } from './carts';
import { buildProps } from './props';
import { MarketOutline } from './outline';
import {
  DustField,
  GlowField,
  GroundGlowField,
  PassingCyclist,
  SteamSystem,
  animateSway
} from './effects';
import { Player } from './player';
import { GameHUD, OrderRecord } from './ui';

const app = document.getElementById('app')!;

// 在「城市收集」的 iframe 里给外层「独立打开」按钮留出顶部安全区；单独打开时保持满屏。
if (window.self !== window.top) {
  document.body.classList.add('is-embedded');
}

/* ------------------------------------------------------------------ */
/* 渲染器                                                              */
/* ------------------------------------------------------------------ */

let renderer: THREE.WebGLRenderer;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false
  });
} catch (error) {
  const loading = document.getElementById('loading');
  if (loading) {
    loading.innerHTML =
      '<p class="loading-title">这盏灯暂时点不亮</p><p class="loading-sub">请用支持 WebGL 的浏览器打开</p>';
  }
  throw error;
}

const dpr = () => Math.min(window.devicePixelRatio || 1, 1.65);
renderer.setPixelRatio(dpr());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x05080f, 1);
renderer.domElement.setAttribute(
  'aria-label',
  '拾光夜市三维微缩街景。拖动旋转视角，滚轮缩放，点击街面走动。'
);
renderer.domElement.setAttribute('tabindex', '0');
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a0f18, 0.0068);

const shared: SharedAnimeUniforms = { uTime: { value: 0 } };
const textures = createMarketTextures();
const mats = createMarketMaterials(shared, textures);

/* ------------------------------------------------------------------ */
/* 相机与轨道                                                          */
/* ------------------------------------------------------------------ */

// 场景最近也在 2 个单位外，near 从 0.25 提到 0.8 可把深度精度提高约 3 倍，
// 对大片地板和近共面的底座顶面更稳。
const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.8, 240);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.rotateSpeed = 0.68;
controls.zoomSpeed = 0.8;
controls.enablePan = false;
controls.minDistance = 9;
controls.maxDistance = 64;
controls.minPolarAngle = 0.22;
controls.maxPolarAngle = Math.PI * 0.455;
controls.autoRotate = !reducedMotion;
controls.autoRotateSpeed = 0.18;
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

const INITIAL_AZ = THREE.MathUtils.degToRad(19);
const INITIAL_EL = THREE.MathUtils.degToRad(39);
const target = new THREE.Vector3(0, 1.28, 0.1);
controls.target.copy(target);
camera.position.set(36, 30, 40);

interface FitCorner {
  x: number;
  y: number;
  z: number;
}

const FIT_CORNERS: FitCorner[] = [];
for (const x of [-HALF, HALF]) {
  for (const z of [-HALF, HALF]) {
    for (const y of [-PLINTH_H - 0.2, 0, 6.7, 7.6]) {
      FIT_CORNERS.push({ x, y, z });
    }
  }
}
// 街尾门头比两侧楼矮，用最外侧楼顶和底座四角就足够
const probe = new THREE.Vector3();
let overviewDistance = 45;

function fitOverview(az = INITIAL_AZ, el = INITIAL_EL, margin = 0.94): number {
  const dir = new THREE.Vector3(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    Math.cos(az) * Math.cos(el)
  );
  camera.position.copy(target).addScaledVector(dir, 70);
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
  let best = 70;
  for (let dist = 22; dist <= 70; dist += 0.4) {
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    camera.updateMatrixWorld(true);
    let mx = 0;
    let my = 0;
    for (const c of FIT_CORNERS) {
      probe.set(c.x, c.y, c.z).project(camera);
      mx = Math.max(mx, Math.abs(probe.x));
      my = Math.max(my, Math.abs(probe.y));
    }
    if (mx <= margin && my <= margin) {
      best = dist;
      break;
    }
  }
  camera.position.copy(target).addScaledVector(dir, best);
  camera.lookAt(target);
  controls.update();
  overviewDistance = best;
  controls.maxDistance = Math.max(overviewDistance * 1.18, 40);
  return best;
}

fitOverview();

/* ------------------------------------------------------------------ */
/* 灯光                                                                */
/* ------------------------------------------------------------------ */

const hemi = new THREE.HemisphereLight(0x96b1e2, 0x493025, 1.85);
scene.add(hemi);

const moon = new THREE.DirectionalLight(0xbfd4f4, 1.38);
moon.position.set(-15, 21, 15);
moon.target.position.set(0, 1.2, -0.4);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.near = 4;
moon.shadow.camera.far = 64;
moon.shadow.camera.left = -16;
moon.shadow.camera.right = 16;
moon.shadow.camera.top = 16;
moon.shadow.camera.bottom = -16;
moon.shadow.bias = -0.00055;
moon.shadow.normalBias = 0.03;
moon.shadow.radius = 1.4;
scene.add(moon, moon.target);

const warmFill = new THREE.DirectionalLight(0xffd0a0, 0.9);
warmFill.position.set(12, 9, 4);
warmFill.target.position.set(0, 1.5, 0);
scene.add(warmFill, warmFill.target);

const backRim = new THREE.DirectionalLight(0xff916f, 0.38);
backRim.position.set(-4, 8, -14);
backRim.target.position.set(0, 2, 0);
scene.add(backRim, backRim.target);

// 面向观众的一侧补一点很轻的暖光，让底座侧壁和入口地面不吞进黑里
const galleryFill = new THREE.DirectionalLight(0xffd9b4, 0.88);
galleryFill.position.set(8, 7, 22);
galleryFill.target.position.set(0, 0.5, 2);
scene.add(galleryFill, galleryFill.target);

const ambient = new THREE.AmbientLight(0x3b4b68, 0.4);
scene.add(ambient);

const streetWarmA = new THREE.PointLight(0xffbd76, 18.0, 12.5, 2.0);
streetWarmA.position.set(0, 4.25, -4.6);
scene.add(streetWarmA);
const streetWarmB = new THREE.PointLight(0xffc078, 17.0, 12.0, 2.0);
streetWarmB.position.set(0, 4.1, 4.5);
scene.add(streetWarmB);
const entranceWarm = new THREE.PointLight(0xffbf7a, 9.0, 8.5, 2.0);
entranceWarm.position.set(0, 2.9, 9.6);
scene.add(entranceWarm);

// 立面窗口本身是自发光；只用微弱暖光把阳台和招牌附近再托一下
const facadeGlow = new THREE.PointLight(0xffb778, 4.0, 8.5, 2.0);
facadeGlow.position.set(-5.0, 3.0, -3.8);
scene.add(facadeGlow);

/* ------------------------------------------------------------------ */
/* 世界                                                                */
/* ------------------------------------------------------------------ */

const painter = new MarketPainter();
const world = new THREE.Group();
world.name = 'night-market';
scene.add(world);

const base = buildBase(mats, textures, painter);
world.add(base.group);

const buildings = buildBuildings(painter, mats, textures);
const carts = buildCarts(painter, mats, textures);
const props = buildProps(painter, mats, textures);
world.add(carts.group, props.group);

// 把静态小件按材质合并；整条街最后只剩十来个主要 draw call
const batchSpecs: [
  Parameters<MarketPainter['build']>[0],
  THREE.Material,
  { castShadow: boolean; receiveShadow: boolean }
][] = [
  ['matte', mats.matte, { castShadow: true, receiveShadow: true }],
  ['glossy', mats.glossy, { castShadow: true, receiveShadow: true }],
  ['cloth', mats.cloth, { castShadow: true, receiveShadow: true }],
  ['window', mats.window, { castShadow: false, receiveShadow: false }],
  ['sign', mats.sign, { castShadow: false, receiveShadow: false }],
  ['neon', mats.neon, { castShadow: false, receiveShadow: false }]
];
for (const [kind, material, opts] of batchSpecs) {
  const mesh = painter.build(kind, material, opts);
  if (mesh) {
    mesh.renderOrder = kind === 'neon' ? 3 : kind === 'sign' ? 2 : 0;
    world.add(mesh);
  }
}

/* ------------------------------------------------------------------ */
/* 人物与光晕 / 蒸汽                                                   */
/* ------------------------------------------------------------------ */

const player = new Player(mats, textures);
scene.add(player.root);

const glows = [...buildings.glows, ...carts.glows, ...props.glows];
const glowField = new GlowField(glows, textures);
scene.add(glowField.mesh);

const groundSpecs: {
  x: number;
  z: number;
  w: number;
  d: number;
  color: number;
  strength: number;
  phase: number;
}[] = [];
for (const cart of CARTS) {
  const anchor = carts.anchors.find((a) => a.id === cart.id)!;
  groundSpecs.push({
    x: anchor.x * 0.82,
    z: anchor.z,
    w: 4.9,
    d: 4.2,
    color: cart.lantern,
    strength: 0.27,
    phase: cart.no * 1.31
  });
}
for (const z of [-8.15, -4.3, -0.4, 3.5, 7.35]) {
  groundSpecs.push({ x: 0, z, w: 8.2, d: 4.4, color: 0xffbd72, strength: 0.13, phase: z * 0.4 + 2 });
}
groundSpecs.push({ x: 0, z: 8.9, w: 5.6, d: 2.8, color: 0xffbf78, strength: 0.22, phase: 4.4 });
groundSpecs.push({ x: 0, z: -8.6, w: 4.2, d: 3.2, color: 0xffb96d, strength: 0.18, phase: 5.7 });
groundSpecs.push({ x: 5.1, z: 4.75, w: 3.0, d: 3.2, color: 0x9fe5d7, strength: 0.11, phase: 2.3 });
const groundGlow = new GroundGlowField(groundSpecs);
scene.add(groundGlow.mesh);

const steam = new SteamSystem(carts.emitters, textures);
scene.add(steam.group);
const dust = new DustField();
scene.add(dust.mesh);

const cyclist = new PassingCyclist();
scene.add(cyclist.group);

// 每个摊位一盏暖光；真的照到食物与人的脸，而不是只画一块亮片
const cartLights: THREE.PointLight[] = [];
for (const l of carts.lights) {
  const light = new THREE.PointLight(l.color, l.intensity, l.distance, 2.0);
  light.position.set(l.x, l.y, l.z);
  light.castShadow = false;
  scene.add(light);
  cartLights.push(light);
}
const vendingLights: THREE.PointLight[] = props.lights.map((l) => {
  const light = new THREE.PointLight(l.color, l.intensity, l.distance, 2.0);
  light.position.set(l.x, l.y, l.z);
  scene.add(light);
  return light;
});

// 每个摊位灯的基础强度，做很轻的呼吸，不要 disco
const baseCartIntensity = cartLights.map((l) => l.intensity);
const baseVendingIntensity = vendingLights.map((l) => l.intensity);
const cartFlash = new Float32Array(CARTS.length);

// 交互用的地面涟漪
const rippleMat = new THREE.MeshBasicMaterial({
  color: 0xffcc82,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  toneMapped: false
});
const ripple = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 36), rippleMat);
ripple.rotation.x = -Math.PI / 2;
ripple.position.y = 0.045;
ripple.visible = false;
ripple.layers.set(1);
ripple.renderOrder = 11;
scene.add(ripple);
let rippleTime = -1;

const outline = new MarketOutline(window.innerWidth, window.innerHeight, dpr());
outline.setExposure(1.2);

/* ------------------------------------------------------------------ */
/* UI 与游戏状态                                                       */
/* ------------------------------------------------------------------ */

let activeCartId: string | null = null;
let dismissedCartId: string | null = null;
let nearCart: CartSpec | null = null;
let walkMode = false;
let userZoomed = false;
let autoDolly = 0;
let firstMove = false;

const hud = new GameHUD({
  onOrder: (cart, index) => {
    const item = cart.items[index];
    const record: OrderRecord = {
      cartId: cart.id,
      cartName: cart.name,
      no: cart.no,
      itemIndex: index,
      itemName: item.name,
      price: item.price,
      unit: item.unit
    };
    hud.addOrder(record);
    flashStall(cart.no - 1);
  },
  onMenuClose: (cartId) => {
    activeCartId = null;
    dismissedCartId = cartId;
  }
});

function flashStall(index: number): void {
  if (index >= 0 && index < cartFlash.length) cartFlash[index] = 1.35;
}

function cartAtDistance(x: number, z: number, maxDist = 1.95): { cart: CartSpec; dist: number } | null {
  let best: { cart: CartSpec; dist: number } | null = null;
  for (const anchor of carts.anchors) {
    const dist = Math.hypot(anchor.x - x, anchor.z - z);
    if (dist <= maxDist && (!best || dist < best.dist)) {
      const cart = CARTS.find((c) => c.id === anchor.id)!;
      best = { cart, dist };
    }
  }
  return best;
}

function refreshNearbyCart(force = false): void {
  const found = cartAtDistance(player.position.x, player.position.z);
  const cart = found?.cart ?? null;
  nearCart = cart;

  if (cart) {
    if (dismissedCartId && dismissedCartId !== cart.id) dismissedCartId = null;
    if (dismissedCartId === cart.id) {
      if (activeCartId === cart.id) {
        activeCartId = null;
        hud.closeStall(false);
      }
      return;
    }
    if (force || activeCartId !== cart.id) {
      activeCartId = cart.id;
      hud.openStall(cart);
      flashStall(cart.no - 1);
    }
  } else {
    if (activeCartId) {
      activeCartId = null;
      hud.closeStall(false);
    }
    if (dismissedCartId) {
      const closeAnchor = carts.anchors.find((a) => a.id === dismissedCartId);
      if (!closeAnchor || Math.hypot(closeAnchor.x - player.position.x, closeAnchor.z - player.position.z) > 2.5) {
        dismissedCartId = null;
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* 点击走位                                                            */
/* ------------------------------------------------------------------ */

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.035);
const moveTarget = new THREE.Vector3();
let hasMoveTarget = false;

function settlePosition(x: number, z: number): { x: number; z: number } {
  let px = THREE.MathUtils.clamp(x, WALK_BOUNDS.minX, WALK_BOUNDS.maxX);
  let pz = THREE.MathUtils.clamp(z, WALK_BOUNDS.minZ, WALK_BOUNDS.maxZ);
  const playerRadius = 0.17;
  for (let pass = 0; pass < 3; pass++) {
    for (const o of props.obstacles) {
      if (Math.abs(o.x) > WALK_BOUNDS.maxX + 0.6) continue;
      const dx = px - o.x;
      const dz = pz - o.z;
      const minDist = o.r + playerRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minDist * minDist) {
        const d = Math.sqrt(d2) || 0.0001;
        px = o.x + (dx / d) * minDist;
        pz = o.z + (dz / d) * minDist;
      }
    }
    px = THREE.MathUtils.clamp(px, WALK_BOUNDS.minX, WALK_BOUNDS.maxX);
    pz = THREE.MathUtils.clamp(pz, WALK_BOUNDS.minZ, WALK_BOUNDS.maxZ);
  }
  return { x: px, z: pz };
}

function walkableTarget(clientX: number, clientY: number): THREE.Vector3 | null {
  const rect = renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
  if (hit.x < -4.4 || hit.x > 4.4 || hit.z < -9.8 || hit.z > 9.8) return null;
  const settled = settlePosition(hit.x, hit.z);
  return new THREE.Vector3(settled.x, 0.035, settled.z);
}

let pointerStart: { x: number; y: number; t: number; id: number } | null = null;
let pointerActive = false;
let activePointers = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  activePointers++;
  controls.autoRotate = false;
  document.body.classList.add('is-pointer-down');
  if (activePointers === 1) {
    pointerStart = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    pointerActive = true;
  } else {
    pointerActive = false;
  }
});

window.addEventListener('pointerup', (e) => {
  activePointers = Math.max(0, activePointers - 1);
  document.body.classList.remove('is-pointer-down');
  if (!pointerActive || !pointerStart || pointerStart.id !== e.pointerId) return;
  pointerActive = false;
  const moved = Math.hypot(e.clientX - pointerStart.x, e.clientY - pointerStart.y);
  const held = performance.now() - pointerStart.t;
  pointerStart = null;
  if (moved > 7 || held > 700) return;
  const hit = walkableTarget(e.clientX, e.clientY);
  if (!hit) return;
  moveTo(hit);
});

function moveTo(point: THREE.Vector3): void {
  moveTarget.copy(point);
  hasMoveTarget = true;
  hud.hideStartHint();
  ripple.position.set(point.x, 0.045, point.z);
  ripple.visible = true;
  ripple.scale.setScalar(0.6);
  rippleTime = 0;
  if (!firstMove) {
    firstMove = true;
    walkMode = true;
    autoDolly = 0;
    // 从「看整条街」自然过渡到可以陪主角逛的近景
    if (camera.position.distanceTo(controls.target) > 26) autoDolly = 1;
  }
}

function cancelAutoDolly(): void {
  if (autoDolly > 0) {
    autoDolly = 0;
    userZoomed = true;
  }
}
renderer.domElement.addEventListener('wheel', () => {
  controls.autoRotate = false;
  cancelAutoDolly();
}, { passive: true });
renderer.domElement.addEventListener('touchmove', cancelAutoDolly, { passive: true });

/* ------------------------------------------------------------------ */
/* 循环                                                                */
/* ------------------------------------------------------------------ */

const clock = new THREE.Clock();
let elapsed = 0;
let ready = false;
let proximityTimer = 0;
let followTarget = new THREE.Vector3();
let stuckTime = 0;
let lastWalkedX = 0;
let lastWalkedZ = 0;

function updatePlayer(dt: number, time: number): void {
  const p = player.position;
  let moving = false;
  const beforeX = p.x;
  const beforeZ = p.z;
  if (hasMoveTarget) {
    const dx = moveTarget.x - p.x;
    const dz = moveTarget.z - p.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.055) {
      p.x = moveTarget.x;
      p.z = moveTarget.z;
      hasMoveTarget = false;
    } else {
      const speed = 2.05;
      const step = Math.min(distance, speed * dt);
      const nx = dx / distance;
      const nz = dz / distance;
      p.x += nx * step;
      p.z += nz * step;
      player.setTargetYawFromDirection(nx, nz);
      moving = true;
      // 贴边和街边矮桌都不要穿过去
      const settled = settlePosition(p.x, p.z);
      p.x = settled.x;
      p.z = settled.z;
    }
  }
  if (moving) {
    const progressed = Math.hypot(p.x - beforeX, p.z - beforeZ);
    if (progressed < 0.0016) {
      stuckTime += dt;
      if (stuckTime > 0.55) {
        hasMoveTarget = false;
        stuckTime = 0;
      }
    } else {
      stuckTime = 0;
    }
  } else {
    stuckTime = 0;
    if (nearCart) {
      const anchor = carts.anchors.find((a) => a.id === nearCart!.id);
      if (anchor) {
        player.setTargetYawFromDirection(anchor.x - p.x, anchor.z - p.z);
      }
    }
  }
  player.root.position.set(p.x, 0.035, p.z);
  player.update(dt, time, moving, 1);

  // 相机跟随：只把轨道中心平移到人物旁边，保留用户自己转出来的角度
  if (walkMode) {
    followTarget.set(p.x * 0.9, 1.0, p.z * 0.92);
    const shift = followTarget.clone().sub(controls.target).multiplyScalar(Math.min(1, dt * 2.6));
    controls.target.add(shift);
    camera.position.add(shift);
  }

  if (autoDolly > 0) {
    const currentOffset = camera.position.clone().sub(controls.target);
    const curDist = currentOffset.length();
    const desired = Math.min(curDist, Math.max(24, overviewDistance * 0.58));
    if (curDist - desired > 0.1) {
      const nextDist = THREE.MathUtils.lerp(curDist, desired, Math.min(1, dt * 1.45));
      camera.position.copy(controls.target).add(currentOffset.normalize().multiplyScalar(nextDist));
    } else {
      autoDolly = 0;
    }
  }

  proximityTimer -= dt;
  if (proximityTimer <= 0) {
    proximityTimer = 0.16;
    refreshNearbyCart();
  }
}

function updateRipple(dt: number): void {
  if (rippleTime < 0) return;
  rippleTime += dt;
  const t = rippleTime / 0.8;
  if (t >= 1) {
    ripple.visible = false;
    rippleTime = -1;
    return;
  }
  ripple.scale.setScalar(0.6 + t * 2.1);
  (ripple.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.55;
}

function animate(): void {
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;
  shared.uTime.value = elapsed;
  controls.update();

  updatePlayer(dt, elapsed);
  updateRipple(dt);

  // 摊位灯的呼吸与点单后的小小回应
  for (let i = 0; i < cartLights.length; i++) {
    const flicker = 0.965 + 0.025 * Math.sin(elapsed * 1.9 + i * 1.77) + 0.012 * Math.sin(elapsed * 6.2 + i * 0.8);
    cartFlash[i] = Math.max(0, cartFlash[i] - dt * 1.7);
    cartLights[i].intensity = baseCartIntensity[i] * (flicker + cartFlash[i] * 0.28);
  }
  for (let i = 0; i < vendingLights.length; i++) {
    vendingLights[i].intensity = baseVendingIntensity[i] * (0.97 + 0.03 * Math.sin(elapsed * 0.7 + i));
  }
  streetWarmA.intensity = 18.0 * (0.97 + 0.03 * Math.sin(elapsed * 0.73));
  streetWarmB.intensity = 17.0 * (0.97 + 0.03 * Math.sin(elapsed * 0.61 + 1.2));
  entranceWarm.intensity = 9.0 * (0.96 + 0.04 * Math.sin(elapsed * 0.83 + 2.2));

  animateSway(carts.sway, elapsed);
  animateSway(props.sway, elapsed);
  glowField.update(elapsed);
  groundGlow.update(elapsed);
  dust.update(elapsed);
  steam.update(dt, elapsed);
  cyclist.update(elapsed);

  outline.render(renderer, scene, camera);
  if (!ready) {
    ready = true;
    window.setTimeout(() => hud.showReady(), 420);
  }
  requestAnimationFrame(animate);
}

/* ------------------------------------------------------------------ */
/* 尺寸                                                                */
/* ------------------------------------------------------------------ */

function fovForAspect(aspect: number): number {
  if (aspect < 0.7) return 42;
  if (aspect < 1.0) return 38;
  if (aspect < 1.35) return 34;
  return 32;
}

function setPixelScale(): void {
  const h = renderer.domElement.height;
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const scale = h / (2 * Math.tan(fov / 2));
  glowField.setPixelScale(scale);
  steam.setPixelScale(scale);
  dust.setPixelScale(scale);
}

function onResize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const nextDpr = dpr();
  renderer.setPixelRatio(nextDpr);
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = fovForAspect(camera.aspect);
  camera.updateProjectionMatrix();
  outline.resize(w, h, nextDpr);
  setPixelScale();
  if (!walkMode) {
    fitOverview(INITIAL_AZ, INITIAL_EL, w / h < 0.8 ? 0.9 : 0.94);
  }
}

window.addEventListener('resize', onResize);
onResize();

// 初始机位由 fit 定；首帧之前把通知 UI 需要的视口信息准备好
setPixelScale();

/* ------------------------------------------------------------------ */
/* 调试 / 截图 API（不影响正常游玩）                                    */
/* ------------------------------------------------------------------ */

interface MarketDebugAPI {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  renderer: THREE.WebGLRenderer;
  player: Player;
  carts: CartSpec[];
  fitOverview: (az?: number, el?: number, margin?: number) => number;
  setCamera: (pos: [number, number, number], target: [number, number, number]) => void;
  setPlayer: (x: number, z: number) => void;
  openStall: (id: string) => void;
  hideHud: (hidden: boolean) => void;
  getOverviewDistance: () => number;
  objectAtPixel: (x: number, y: number) => unknown;
  worldToScreen: (x: number, y: number, z: number) => [number, number];
}

const debugApi: MarketDebugAPI = {
  scene,
  camera,
  controls,
  renderer,
  player,
  carts: CARTS,
  fitOverview: (az = INITIAL_AZ, el = INITIAL_EL, margin = 0.94) => fitOverview(az, el, margin),
  setCamera: (pos, tgt) => {
    controls.autoRotate = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(tgt[0], tgt[1], tgt[2]);
    controls.update();
  },
  setPlayer: (x, z) => {
    player.setPosition(x, z);
    hasMoveTarget = false;
    walkMode = true;
    autoDolly = 0;
    controls.target.set(x * 0.82, 0.95, z * 0.9);
    const offset = camera.position.clone().sub(controls.target);
    if (offset.length() > 24) {
      camera.position.copy(controls.target).add(offset.normalize().multiplyScalar(22));
      controls.update();
    }
    refreshNearbyCart(true);
  },
  openStall: (id) => {
    const cart = CARTS.find((c) => c.id === id);
    if (!cart) return;
    const anchor = carts.anchors.find((a) => a.id === id);
    if (anchor) player.setPosition(anchor.x * 0.78, anchor.z);
    walkMode = true;
    activeCartId = id;
    hud.openStall(cart);
  },
  hideHud: (hidden) => {
    const node = document.getElementById('hud');
    if (node) node.style.display = hidden ? 'none' : '';
    const ambient = document.querySelector<HTMLElement>('.ambient');
    if (ambient) ambient.style.display = hidden ? 'none' : '';
  },
  getOverviewDistance: () => overviewDistance,
  objectAtPixel: (x, y) => {
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((x - rect.left) / rect.width) * 2 - 1,
      -((y - rect.top) / rect.height) * 2 + 1
    );
    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, camera);
    const hits = rc.intersectObjects(scene.children, true);
    return hits.slice(0, 8).map((h) => ({
      distance: Number(h.distance.toFixed(2)),
      point: [Number(h.point.x.toFixed(2)), Number(h.point.y.toFixed(2)), Number(h.point.z.toFixed(2))],
      name: h.object.name,
      type: h.object.type,
      parent: h.object.parent?.name
    }));
  },
  worldToScreen: (x, y, z) => {
    const p = new THREE.Vector3(x, y, z).project(camera);
    return [
      ((p.x + 1) / 2) * renderer.domElement.clientWidth,
      ((1 - p.y) / 2) * renderer.domElement.clientHeight
    ];
  }
};
(window as unknown as { __market: MarketDebugAPI }).__market = debugApi;

// 不再需要的神奇常量：这里保留 userZoomed 的语义，右侧缩放不触发自动回拉
void userZoomed;

requestAnimationFrame(animate);
