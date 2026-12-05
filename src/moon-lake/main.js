import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SPEC } from './constants.js';
import { MoonField } from './field.js';
import { createWaterUniforms } from './shaders.js';
import { makeEnvironmentMap, makeGlowTexture, makeContactShadowTexture } from './textures.js';
import { buildTerrain } from './terrain.js';
import { buildGeology } from './geology.js';
import { buildFacilities } from './habitat.js';
import { buildWater, addRipple, triggerSettle, updateWater, waterAtPoint } from './water.js';
import { buildResin, updateResin } from './resin.js';
import { createGroundMaterial } from './shaders.js';

const app = document.getElementById('app');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  premultipliedAlpha: false,
  powerPreference: 'high-performance',
});
let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.9);
if (window.innerWidth < 760) pixelRatio = Math.min(pixelRatio, 1.6);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.10;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(0x000000, 0);
renderer.domElement.setAttribute('role', 'img');
renderer.domElement.setAttribute(
  'aria-label',
  '月栖：封存在透明树脂展示块中的月面湖泊与地质剖面。可拖动旋转，滚轮缩放；轻点湖面会荡开涟漪。'
);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 140);
const target = new THREE.Vector3(0.0, 2.63, 0.02);
const wideDir = new THREE.Vector3(0.49, 0.47, 0.73).normalize();
// On tall screens the model is wide and low, so the resting view looks down a
// little more steeply; that keeps the slab filling the frame instead of
// floating in empty space.
const tallDir = new THREE.Vector3(0.16, 0.76, 0.63).normalize();
let baseDir = wideDir.clone();

// Fit by the projected extents of the slab rather than raw world size: from a
// three-quarter view the near corners sit closer to the lens and the block
// spans more than its footprint. Numbers are tuned against 16:10, 4:3 and
// 9:19.5 viewports.
function fitDistance(aspect, fov) {
  const vFov = (fov * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const fitWidth = aspect < 0.82 ? 18.6 : 19.4;
  const fitHeight = aspect < 0.82 ? 13.0 : 11.6;
  const dW = (fitWidth / 2) / Math.tan(hFov / 2);
  const dH = (fitHeight / 2) / Math.tan(vFov / 2);
  // On phones, keep the model comfortably inside the narrow frame.
  const pad = aspect < 0.82 ? 1.0 : 1.0;
  return Math.max(dW, dH, aspect < 0.82 ? 36 : 19.5) * pad;
}

function configureCameraForAspect(initial = false) {
  const aspect = window.innerWidth / window.innerHeight;
  baseDir.copy(aspect < 0.82 ? tallDir : wideDir);
  camera.aspect = aspect;
  camera.fov = aspect < 0.74 ? 36 : aspect < 1.08 ? 33 : aspect < 1.5 ? 31 : 30;
  const dist = fitDistance(aspect, camera.fov);
  camera.position.copy(target).addScaledVector(baseDir, dist);
  camera.updateProjectionMatrix();
  controls.minDistance = Math.max(11.5, dist * 0.55);
  controls.maxDistance = Math.max(34, dist * 1.9);
  layoutDistance = dist;
  if (initial) controls.target.copy(target);
  controls.update();
}

let layoutDistance = 22;
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.72;
controls.minPolarAngle = 0.14;
controls.maxPolarAngle = 1.23;
controls.target.copy(target);
controls.update();
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

let userMovedCamera = false;
let introActive = true;
let introT = 0;
controls.addEventListener('start', () => {
  introActive = false;
  userMovedCamera = true;
});

configureCameraForAspect(true);
camera.position.copy(target).addScaledVector(baseDir, layoutDistance * 1.055);
camera.updateProjectionMatrix();
controls.update();

scene.environment = makeEnvironmentMap(renderer);
scene.environmentIntensity = 0.58;

const hemi = new THREE.HemisphereLight('#c5d9de', '#2c3234', 0.56);
scene.add(hemi);

const key = new THREE.DirectionalLight('#f4f2e6', 2.85);
key.position.set(-12.5, 19.0, 11.5);
key.target.position.set(0, 2.0, -0.4);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
// The shadow frustum must enclose the whole slab with margin; otherwise its
// edge draws a straight seam of light across the terrain.
key.shadow.camera.left = -15.5;
key.shadow.camera.right = 15.5;
key.shadow.camera.top = 15.5;
key.shadow.camera.bottom = -15.5;
key.shadow.camera.near = 1;
key.shadow.camera.far = 70;
key.shadow.camera.updateProjectionMatrix();
key.shadow.bias = -0.00042;
key.shadow.normalBias = 0.075;
key.shadow.radius = 2.8;
scene.add(key);
scene.add(key.target);

const fill = new THREE.DirectionalLight('#aed2df', 0.94);
fill.position.set(11.5, 8.5, 7.0);
scene.add(fill);

const backRim = new THREE.DirectionalLight('#d5e1dc', 0.54);
backRim.position.set(-4.0, 8.0, -13.0);
scene.add(backRim);

const under = new THREE.DirectionalLight('#6d8a92', 0.16);
under.position.set(1.0, -5.0, 2.0);
scene.add(under);

// The object floor is only a soft pool of shadow and reflected studio light.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), createGroundMaterial());
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.045;
floor.renderOrder = 0;
floor.name = 'studio-floor';
scene.add(floor);

const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(23.5, 18.2),
  new THREE.MeshBasicMaterial({
    map: makeContactShadowTexture(),
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    toneMapped: false,
    color: '#ffffff',
  })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.set(0.2, 0.001, 0.28);
shadow.renderOrder = 1;
shadow.name = 'contact-shadow';
scene.add(shadow);

/* ------------------------------------------------------------------ */
/* Build                                                               */
/* ------------------------------------------------------------------ */

const field = new MoonField();
const fieldTexture = field.makeWaterFieldTexture(1024, 720);
const waterUniforms = createWaterUniforms(fieldTexture);
const glowTexture = makeGlowTexture();

const envMap = scene.environment;
const terrain = buildTerrain(field, envMap, waterUniforms);
scene.add(terrain.group);

const geology = buildGeology(field, envMap);
scene.add(geology);

const facilities = buildFacilities(field, glowTexture);
scene.add(facilities);

const water = buildWater(field, waterUniforms);
scene.add(water);

const resin = buildResin(envMap);
scene.add(resin);

// Keep the habitat light local; it is a soft warm ember in the cold hillside.
const habitatLight = facilities.userData.habitatLight;
if (habitatLight) {
  habitatLight.intensity = 1.35;
  habitatLight.distance = 2.4;
  habitatLight.decay = 2.0;
}

/* ------------------------------------------------------------------ */
/* Interaction                                                         */
/* ------------------------------------------------------------------ */

const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -SPEC.waterY);
const waterHit = new THREE.Vector3();
const occluders = [terrain.group, facilities, geology];

let elapsed = 0;
let lastFrame = performance.now();

function pointerToWater(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(pointerNdc, camera);
  if (!raycaster.ray.intersectPlane(waterPlane, waterHit)) return null;
  if (!waterAtPoint(field, waterHit.x, waterHit.z, 0.015)) return null;

  const rayDist = waterHit.distanceTo(camera.position);
  const hits = raycaster.intersectObjects(occluders, true);
  for (const hit of hits) {
    if (!hit.object.visible) continue;
    if (hit.object === water || hit.object === water.userData.surface) continue;
    if (hit.distance > 0.01 && hit.distance < rayDist - 0.045) return null;
  }
  return waterHit.clone();
}

function addTapRipple(point) {
  if (!point) return;
  const camDist = point.distanceTo(camera.position);
  const amp = THREE.MathUtils.clamp(0.72 + camDist * 0.004, 0.64, 0.92);
  addRipple(water, point.x, point.z, elapsed, amp);
}

function addSettle(dx, dy) {
  triggerSettle(water, dx, dy, 1.0);
  // A very low, broad pulse under the lake, so the surface keeps breathing a
  // moment after an orbit instead of stopping on a hard frame.
  const center = new THREE.Vector3(2.6, 0, 1.9);
  addRipple(water, center.x, center.z, elapsed + 0.22, 0.22);
}

const activePointers = new Set();
const gesture = {
  active: false,
  id: null,
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  startTime: 0,
  maxDistance: 0,
  multi: false,
  dragged: false,
};

function onPointerDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  activePointers.add(e.pointerId);
  if (activePointers.size > 1) {
    gesture.multi = true;
    return;
  }
  gesture.active = true;
  gesture.id = e.pointerId;
  gesture.startX = e.clientX;
  gesture.startY = e.clientY;
  gesture.lastX = e.clientX;
  gesture.lastY = e.clientY;
  gesture.startTime = performance.now();
  gesture.maxDistance = 0;
  gesture.multi = false;
  gesture.dragged = false;
}

function onPointerMove(e) {
  if (!gesture.active || e.pointerId !== gesture.id) return;
  gesture.lastX = e.clientX;
  gesture.lastY = e.clientY;
  const d = Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY);
  gesture.maxDistance = Math.max(gesture.maxDistance, d);
  if (gesture.maxDistance > 8) gesture.dragged = true;
}

function onPointerUp(e) {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.delete(e.pointerId);
  if (!gesture.active || e.pointerId !== gesture.id) {
    gesture.active = false;
    return;
  }
  const dt = performance.now() - gesture.startTime;
  const d = Math.max(
    gesture.maxDistance,
    Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY)
  );
  const wasMulti = gesture.multi;
  gesture.active = false;
  gesture.id = null;

  if (wasMulti || e.pointerType === 'touch' && activePointers.size > 0) return;

  if (!gesture.dragged && d <= 7 && dt <= 380) {
    const point = pointerToWater(e.clientX, e.clientY);
    if (point) addTapRipple(point);
    return;
  }

  if (d > 7 || gesture.dragged) {
    const dx = gesture.lastX - gesture.startX;
    const dy = gesture.lastY - gesture.startY;
    addSettle(dx, dy);
  }
}

function onPointerCancel(e) {
  activePointers.delete(e.pointerId);
  if (gesture.id === e.pointerId) {
    gesture.active = false;
    gesture.id = null;
  }
}

renderer.domElement.addEventListener('pointerdown', onPointerDown);
window.addEventListener('pointermove', onPointerMove, { passive: true });
window.addEventListener('pointerup', onPointerUp);
window.addEventListener('pointercancel', onPointerCancel);

window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.6 : 1.9)
  );
  renderer.setSize(window.innerWidth, window.innerHeight);

  const fov = aspect < 0.74 ? 36 : aspect < 1.08 ? 33 : aspect < 1.5 ? 31 : 30;
  camera.fov = fov;
  baseDir.copy(aspect < 0.82 ? tallDir : wideDir);
  const newDist = fitDistance(aspect, fov);
  if (!userMovedCamera) {
    camera.position.copy(target).addScaledVector(baseDir, newDist);
    controls.target.copy(target);
    layoutDistance = newDist;
    controls.minDistance = Math.max(11.5, newDist * 0.55);
    controls.maxDistance = Math.max(34, newDist * 1.9);
    controls.update();
  }
  camera.updateProjectionMatrix();
});

/* ------------------------------------------------------------------ */
/* Test surface                                                        */
/* ------------------------------------------------------------------ */

window.__moon = {
  THREE,
  scene,
  camera,
  controls,
  renderer,
  water,
  field,
  terrain,
  geology,
  facilities,
  resin,
  addRippleAt(x, z, amp = 0.8) {
    return addRipple(water, x, z, elapsed, amp);
  },
  addRippleScreen(clientX, clientY) {
    const p = pointerToWater(clientX, clientY);
    if (!p) return false;
    addTapRipple(p);
    return true;
  },
  triggerSettle(dx = 55, dy = -30) {
    addSettle(dx, dy);
  },
  setCamera(position, lookAt = [0, 2.63, 0.02]) {
    introActive = false;
    userMovedCamera = true;
    camera.position.set(position[0], position[1], position[2]);
    controls.target.set(lookAt[0], lookAt[1], lookAt[2]);
    controls.update();
  },
  resetCamera() {
    introActive = false;
    userMovedCamera = false;
    camera.position.copy(target).addScaledVector(baseDir, layoutDistance);
    controls.target.copy(target);
    controls.update();
  },
  getRippleCount() {
    return water.userData.ripples.length;
  },
  getSlosh() {
    return water.userData.slosh.amp;
  },
  getState() {
    return {
      camera: camera.position.toArray(),
      target: controls.target.toArray(),
      ripples: water.userData.ripples.length,
      slosh: water.userData.slosh.amp,
      time: elapsed,
      layoutDistance,
    };
  },
};

/* ------------------------------------------------------------------ */
/* Render                                                              */
/* ------------------------------------------------------------------ */

let firstFrame = true;
const veil = document.querySelector('.veil');

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  elapsed += dt;

  if (introActive) {
    introT += dt;
    const p = Math.min(1, introT / 1.75);
    const e = 1 - Math.pow(1 - p, 3);
    const dist = layoutDistance * (1.055 - 0.055 * e);
    camera.position.copy(target).addScaledVector(baseDir, dist);
    controls.target.copy(target);
    controls.update();
    if (p >= 1) introActive = false;
  } else {
    controls.update();
  }

  updateWater(water, elapsed, dt);
  updateResin(resin, elapsed);

  const warmPulse = 0.5 + 0.5 * Math.sin(elapsed * 0.48 + 0.6);
  if (habitatLight) habitatLight.intensity = 1.26 + warmPulse * 0.12;
  if (facilities.userData.windowGlow) {
    facilities.userData.windowGlow.material.opacity = 0.38 + warmPulse * 0.035;
  }

  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    document.body.classList.add('ready');
    if (veil) veil.classList.add('gone');
  }
}

// Let the browser commit the CSS stage before the heavier field build paints.
requestAnimationFrame(() => {
  animate();
});
