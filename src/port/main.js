import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BLOCK, SHIP } from './constants.js';
import { makeEnvironmentMap, makeFloorShadowTexture } from './textures.js';
import { buildResinBlock, updateResin } from './resin.js';
import { buildWater, addRipple, triggerSlosh, updateWater, sampleWaterHeight } from './water.js';
import { buildQuay, updateQuay } from './land.js';
import { createContainerLibrary, buildYardContainers } from './containers.js';
import { buildCrane } from './crane.js';
import { buildShip, updateShip } from './ship.js';

const app = document.getElementById('app');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  premultipliedAlpha: false,
});
let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.85);
if (window.innerWidth < 760) pixelRatio = Math.min(pixelRatio, 1.6);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);
renderer.domElement.setAttribute('role', 'img');
renderer.domElement.setAttribute(
  'aria-label',
  '集装箱港口：封存在透明树脂里的集装箱码头微缩模型，可拖拽旋转、滚轮缩放，点击水面产生涟漪'
);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 120);
const target = new THREE.Vector3(0.05, 1.56, -0.12);
const baseDir = new THREE.Vector3(0.54, 0.54, 0.86).normalize();

function layoutForAspect(a) {
  if (a < 0.72) {
    camera.fov = 42;
    return 28.6;
  }
  if (a < 1.06) {
    camera.fov = 36;
    return 26.8;
  }
  camera.fov = 30;
  return 22.9;
}

let layoutDistance = layoutForAspect(window.innerWidth / window.innerHeight);
camera.aspect = window.innerWidth / window.innerHeight;
camera.position.copy(target).addScaledVector(baseDir, layoutDistance * 1.045);
camera.updateProjectionMatrix();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.rotateSpeed = 0.68;
controls.zoomSpeed = 0.8;
controls.minDistance = 12.5;
controls.maxDistance = 40;
controls.minPolarAngle = 0.16;
controls.maxPolarAngle = Math.PI * 0.455;
controls.target.copy(target);
controls.update();
renderer.domElement.addEventListener('contextmenu', (event) => event.preventDefault());

let introActive = true;
let introTime = 0;
let userMovedCamera = false;
controls.addEventListener('start', () => {
  introActive = false;
  userMovedCamera = true;
});

scene.environment = makeEnvironmentMap(renderer);
scene.environmentIntensity = 0.50;

const hemi = new THREE.HemisphereLight('#e4f0eb', '#5b6b63', 0.44);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#ffe5c0', 3.05);
sun.position.set(-11.5, 17.5, 10.5);
sun.target.position.set(0, 1.25, -0.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -9.5;
sun.shadow.camera.right = 9.5;
sun.shadow.camera.top = 9.5;
sun.shadow.camera.bottom = -9.5;
sun.shadow.camera.near = 4;
sun.shadow.camera.far = 40;
sun.shadow.bias = -0.00018;
sun.shadow.normalBias = 0.028;
sun.shadow.radius = 2.2;
scene.add(sun);
scene.add(sun.target);

const fill = new THREE.DirectionalLight('#c6e5e5', 0.68);
fill.position.set(11, 7.5, 8);
scene.add(fill);

const rim = new THREE.DirectionalLight('#f8e9cf', 0.36);
rim.position.set(-6, 9, -11);
scene.add(rim);

// A soft halo of studio light on the floor, with the object's contact shadow
// laid just above it. This keeps the resin slab visually seated in space.
const haloCanvas = document.createElement('canvas');
haloCanvas.width = 512;
haloCanvas.height = 512;
{
  const ctx = haloCanvas.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 6, 256, 256, 256);
  g.addColorStop(0, 'rgba(255,250,236,0.42)');
  g.addColorStop(0.35, 'rgba(248,244,230,0.26)');
  g.addColorStop(0.72, 'rgba(241,239,226,0.06)');
  g.addColorStop(1, 'rgba(241,239,226,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
}
const haloTexture = new THREE.CanvasTexture(haloCanvas);
haloTexture.colorSpace = THREE.SRGBColorSpace;
const halo = new THREE.Mesh(
  new THREE.PlaneGeometry(36, 36),
  new THREE.MeshBasicMaterial({
    map: haloTexture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    opacity: 0.18,
    color: '#cfe2da',
  })
);
halo.rotation.x = -Math.PI / 2;
halo.position.y = -0.075;
halo.renderOrder = 0;
halo.name = 'floor-halo';
scene.add(halo);

const floorShadowTexture = makeFloorShadowTexture();
const floorShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(20.8, 15.1),
  new THREE.MeshBasicMaterial({
    map: floorShadowTexture,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    toneMapped: false,
  })
);
floorShadow.rotation.x = -Math.PI / 2;
floorShadow.position.set(0.15, -0.055, 0.15);
floorShadow.renderOrder = 1;
floorShadow.name = 'contact-shadow';
scene.add(floorShadow);

const containerLibrary = createContainerLibrary();

const quay = buildQuay();
scene.add(quay);

const water = buildWater();
scene.add(water);

const resin = buildResinBlock();
scene.add(resin);

const containers = buildYardContainers(containerLibrary);
scene.add(containers);

const crane = buildCrane(containerLibrary);
scene.add(crane);

const ship = buildShip(containerLibrary);
scene.add(ship.group);
if (ship.moorings) scene.add(ship.moorings);

if (resin.userData.shellMaterial) {
  resin.userData.shellMaterial.uniforms.uTime.value = 0;
}

const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BLOCK.waterY);
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hitPoint = new THREE.Vector3();
const occluders = [quay, containers, crane, ship.group];

const pointerState = {
  active: false,
  id: null,
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  startTime: 0,
  maxDistance: 0,
  multi: false,
};
const activePointers = new Set();

function withinBasin(x, z) {
  return Math.abs(x) < BLOCK.basinHalfX - 0.08
    && z > BLOCK.quayEdgeZ + 0.04
    && z < BLOCK.basinFrontZ - 0.06;
}

function handleWaterTap(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);
  if (!raycaster.ray.intersectPlane(waterPlane, hitPoint)) return;
  if (!withinBasin(hitPoint.x, hitPoint.z)) return;

  const hits = raycaster.intersectObjects(occluders, true);
  const blocker = hits.find(
    (hit) => hit.object.isMesh && hit.distance < hitPoint.distanceTo(camera.position) - 0.02
  );
  if (blocker) return;

  const camDistance = hitPoint.distanceTo(camera.position);
  const amplitude = clamp(0.061 + camDistance * 0.0009, 0.058, 0.085);
  addRipple(water, hitPoint.x, hitPoint.z, amplitude);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function onPointerDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  activePointers.add(event.pointerId);
  if (activePointers.size > 1) {
    pointerState.multi = true;
    return;
  }
  pointerState.active = true;
  pointerState.id = event.pointerId;
  pointerState.startX = event.clientX;
  pointerState.startY = event.clientY;
  pointerState.lastX = event.clientX;
  pointerState.lastY = event.clientY;
  pointerState.startTime = performance.now();
  pointerState.maxDistance = 0;
  pointerState.multi = false;
}

function onPointerMove(event) {
  if (!activePointers.has(event.pointerId)) return;
  pointerState.lastX = event.clientX;
  pointerState.lastY = event.clientY;
  const dx = event.clientX - pointerState.startX;
  const dy = event.clientY - pointerState.startY;
  pointerState.maxDistance = Math.max(pointerState.maxDistance, Math.hypot(dx, dy));
}

function endPointer(event) {
  if (!activePointers.has(event.pointerId)) return;
  activePointers.delete(event.pointerId);
  if (activePointers.size > 0) {
    pointerState.multi = true;
    return;
  }
  if (!pointerState.active || pointerState.id !== event.pointerId) {
    pointerState.active = false;
    return;
  }

  const elapsed = performance.now() - pointerState.startTime;
  const dx = event.clientX - pointerState.startX;
  const dy = event.clientY - pointerState.startY;
  const distance = Math.max(pointerState.maxDistance, Math.hypot(dx, dy));
  pointerState.active = false;

  if (pointerState.multi) {
    return;
  }

  if (distance <= 7 && elapsed <= 380 && event.type === 'pointerup') {
    handleWaterTap(event);
  } else if (distance > 7) {
    // Releasing after an orbit gives the water a single, low, damped sway.
    const strength = Math.min(2.6, 0.55 + distance / 90);
    triggerSlosh(water, dx, dy, strength);
  }
}

renderer.domElement.addEventListener('pointerdown', onPointerDown);
window.addEventListener('pointermove', onPointerMove, { passive: true });
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', (event) => {
  activePointers.delete(event.pointerId);
  pointerState.active = false;
});

window.addEventListener('resize', () => {
  const a = window.innerWidth / window.innerHeight;
  camera.aspect = a;
  const newDistance = layoutForAspect(a);
  layoutDistance = newDistance;
  if (!userMovedCamera) {
    const dir = camera.position.clone().sub(target).normalize();
    camera.position.copy(target).addScaledVector(dir, newDistance * 1.0);
    introActive = false;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.6 : 1.85));
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.updateProjectionMatrix();
});

const clock = new THREE.Clock();
updateWater(water, 0, 1 / 60);
updateQuay(quay, 0);
updateResin(resin, 0);

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  if (introActive) {
    introTime += dt;
    const p = Math.min(1, introTime / 1.8);
    const e = 1 - Math.pow(1 - p, 3);
    const dist = layoutDistance * (1.045 - 0.045 * e);
    camera.position.copy(target).addScaledVector(baseDir, dist);
    controls.update();
    if (p >= 1) introActive = false;
  } else {
    controls.update();
  }

  updateWater(water, time, dt);
  updateQuay(quay, time);
  updateResin(resin, time);
  updateShip(ship, water, time, dt, sampleWaterHeight);

  renderer.render(scene, camera);
}

animate();
