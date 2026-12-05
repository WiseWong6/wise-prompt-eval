import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createTextureLibrary } from './textures';
import { createMaterials } from './materials';
import { createToonMaterial } from './toon';
import { buildWorld } from './world';
import { AnimeOutlinePipeline } from './outline';

const app = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
});
const getDpr = () => Math.min(window.devicePixelRatio || 1, 1.55);
renderer.setPixelRatio(getDpr());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.domElement.setAttribute('role', 'img');
renderer.domElement.setAttribute(
  'aria-label',
  '博麗神社微縮模型：可拖曳旋轉、滾輪縮放的幻想鄉神社三維場景'
);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.18, 160);
const viewTarget = new THREE.Vector3(0, 2.28, 0.15);
const viewDirection = new THREE.Vector3(0.49, 0.415, 0.765).normalize();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.rotateSpeed = 0.7;
controls.zoomSpeed = 0.85;
controls.panSpeed = 0.5;
controls.enablePan = false;
controls.minPolarAngle = 0.28;
controls.maxPolarAngle = 1.44;
controls.target.copy(viewTarget);
controls.update();
renderer.domElement.addEventListener('contextmenu', (event) => event.preventDefault());

function fitCamera(): void {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const fov = aspect < 0.72 ? 58 : aspect < 1.02 ? 46 : aspect < 1.35 ? 39 : 36;
  camera.aspect = aspect;
  camera.fov = fov;
  camera.updateProjectionMatrix();
  const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect);
  const fill = aspect < 1 ? 1.0 : 0.66;
  const fitWidth = 19.2 / fill;
  const dist = Math.max(17, fitWidth / (2 * Math.tan(hfov / 2)));
  camera.position.copy(viewTarget).addScaledVector(viewDirection, dist);
  controls.target.copy(viewTarget);
  controls.minDistance = Math.max(5.6, dist * 0.33);
  controls.maxDistance = dist * 2.25;
  controls.update();
}

fitCamera();

// Lighting: warm late-morning sun from the left, cool sky fill from the right,
// and a soft warm rim so the dark roof separates from the painted sky.
const sun = new THREE.DirectionalLight(0xffe3bd, 2.82);
sun.position.set(-14.5, 18.5, 13.0);
sun.target.position.set(0, 1.3, -0.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 3;
sun.shadow.camera.far = 52;
const shadowBound = 12.4;
sun.shadow.camera.left = -shadowBound;
sun.shadow.camera.right = shadowBound;
sun.shadow.camera.top = shadowBound;
sun.shadow.camera.bottom = -shadowBound;
sun.shadow.bias = -0.00045;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 1.25;
scene.add(sun);
scene.add(sun.target);

const hemi = new THREE.HemisphereLight(0xc9e4df, 0x64694e, 1.02);
scene.add(hemi);

const coolFill = new THREE.DirectionalLight(0x9dcbd8, 0.42);
coolFill.position.set(14, 7, -14);
coolFill.target.position.set(-1, 2, 0);
scene.add(coolFill, coolFill.target);

const warmRim = new THREE.DirectionalLight(0xffcf9d, 0.28);
warmRim.position.set(3, 8, -18);
warmRim.target.position.set(0, 3, -2);
scene.add(warmRim, warmRim.target);

// Shared cel materials and all procedural canvas textures.
const shared = { uTime: { value: 0 } };
const textures = createTextureLibrary();
const mats = createMaterials(shared, textures);

// A little extra fill under the eaves avoids pitch-black interiors.
const shrineFill = new THREE.PointLight(0xffce93, 0.7, 4.5, 1.75);
shrineFill.position.set(0, 2.25, -0.35);
scene.add(shrineFill);

const world = buildWorld(mats, shared);
scene.add(world.root);

// Lights must exist on layer 1 because the final transparent pass uses that layer.
sun.layers.enable(1);
hemi.layers.enable(1);
coolFill.layers.enable(1);
warmRim.layers.enable(1);
shrineFill.layers.enable(1);

const pipeline = new AnimeOutlinePipeline(window.innerWidth, window.innerHeight, getDpr(), 0);
pipeline.setSkipNormal(world.skipNormalRoots);
pipeline.setOutlineColor(0x3a3033);

renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

let lastW = window.innerWidth;
let lastH = window.innerHeight;
let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    lastW = window.innerWidth;
    lastH = window.innerHeight;
    renderer.setPixelRatio(getDpr());
    renderer.setSize(lastW, lastH);
    fitCamera();
    pipeline.resize(lastW, lastH, getDpr());
    renderer.shadowMap.needsUpdate = true;
  }, 80);
});

const clock = new THREE.Clock();
let elapsed = 0;
let shadowTime = 0;
let firstFrame = true;

function animate(): void {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;

  shared.uTime.value = elapsed;
  world.update(elapsed, dt, camera);

  // The light itself breathes almost imperceptibly; shadows refresh lazily.
  const sunSwing = Math.sin(elapsed * 0.026) * 0.55;
  sun.position.set(-14.5 + sunSwing, 18.5 + Math.sin(elapsed * 0.018) * 0.18, 13.0 - sunSwing * 0.35);
  sun.intensity = 2.78 + Math.sin(elapsed * 0.053 + 0.6) * 0.085;
  hemi.intensity = 1.0 + Math.sin(elapsed * 0.041) * 0.02;
  coolFill.intensity = 0.4 + Math.sin(elapsed * 0.034 + 1.2) * 0.02;

  shadowTime += dt;
  if (shadowTime > 1.9) {
    shadowTime = 0;
    renderer.shadowMap.needsUpdate = true;
  }

  controls.update();
  pipeline.setTime(elapsed);
  pipeline.render(renderer, scene, camera);
  if (firstFrame) {
    firstFrame = false;
    renderer.domElement.style.opacity = '1';
  }
}

// Keep a simple invalidate when the backdrop must settle after a resize.
window.addEventListener('orientationchange', () => {
  renderer.shadowMap.needsUpdate = true;
});

animate();
