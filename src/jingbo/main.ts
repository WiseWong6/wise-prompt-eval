import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makePalette } from './materials';
import { buildCausticLayer, buildTerrain, heightAt } from './terrain';
import { buildWater, updateWater, addFoamCollars } from './water';
import { buildResinBlock, updateResin, RESIN_BOTTOM } from './resin';
import { buildVillage } from './buildings';
import { buildHarbor, updateHarbor } from './harbor';
import { buildVegetation } from './vegetation';
import { buildProps } from './props';

const app = document.getElementById('app')!;
const palette = makePalette();

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
const dpr = Math.min(window.devicePixelRatio || 1, 1.65);
renderer.setPixelRatio(dpr);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.setAttribute('role', 'img');
renderer.domElement.setAttribute('aria-label', '静泊：封在透明树脂里的地中海海湾小村，可拖拽旋转、滚轮缩放观看');
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(31, window.innerWidth / window.innerHeight, 0.1, 120);
const target = new THREE.Vector3(0, 1.38, 0.35);
const viewDir = new THREE.Vector3(14.4, 11.3, 19.6).normalize();
const aspect = () => window.innerWidth / window.innerHeight;
let baseDistance = 28.4;

function layoutForAspect(a: number) {
  if (a < 0.72) {
    camera.fov = 46;
    baseDistance = 42.5;
  } else if (a < 1.08) {
    camera.fov = 37;
    baseDistance = 37.0;
  } else {
    camera.fov = 31;
    baseDistance = 28.4;
  }
  camera.aspect = a;
  camera.updateProjectionMatrix();
}
layoutForAspect(aspect());
camera.position.copy(target).addScaledVector(viewDir, baseDistance * 1.028);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 14;
controls.maxDistance = 58;
controls.minPolarAngle = 0.2;
controls.maxPolarAngle = Math.PI * 0.46;
controls.rotateSpeed = 0.72;
controls.zoomSpeed = 0.82;
controls.target.copy(target);
controls.update();
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

/* A quiet procedural studio sky gives glass, water and white paint a soft
   horizon to reflect. No external image files. */
function makeEnvironment() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#dcebe4');
  g.addColorStop(0.35, '#f1ebdd');
  g.addColorStop(0.53, '#f6eddd');
  g.addColorStop(0.63, '#d9c7ad');
  g.addColorStop(1, '#8f7e68');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  const sun = ctx.createRadialGradient(300, 170, 5, 300, 170, 170);
  sun.addColorStop(0, 'rgba(255,246,218,0.98)');
  sun.addColorStop(0.18, 'rgba(255,236,192,0.5)');
  sun.addColorStop(1, 'rgba(255,236,192,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 1024, 512);
  // Soft broad studio strips.
  for (let i = 0; i < 3; i++) {
    const s = ctx.createLinearGradient(0, 120 + i * 100, 0, 220 + i * 100);
    s.addColorStop(0, 'rgba(255,255,250,0)');
    s.addColorStop(0.5, `rgba(255,255,250,${0.05 + i * 0.015})`);
    s.addColorStop(1, 'rgba(255,255,250,0)');
    ctx.fillStyle = s;
    ctx.fillRect(0, 120 + i * 100, 1024, 100);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}
scene.environment = makeEnvironment();
scene.environmentIntensity = 0.58;

const hemi = new THREE.HemisphereLight('#dfeee7', '#a78868', 0.9);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#ffe8c3', 2.8);
sun.position.set(-13.5, 17.5, 12.5);
sun.target.position.set(0, 0.6, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.camera.left = -13.5;
sun.shadow.camera.right = 13.5;
sun.shadow.camera.top = 13.5;
sun.shadow.camera.bottom = -13.5;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 48;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.018;
sun.shadow.radius = 1.8;
scene.add(sun);
scene.add(sun.target);

const fill = new THREE.DirectionalLight('#c8e4e1', 0.5);
fill.position.set(12, 7, 12);
scene.add(fill);

const rim = new THREE.DirectionalLight('#ffd9a7', 0.55);
rim.position.set(-4, 9, -16);
scene.add(rim);

/* The scene is assembled as one monolithic resin block. */
const resin = buildResinBlock();
scene.add(resin);

const terrain = buildTerrain(palette);
scene.add(terrain);
const caustics = buildCausticLayer(terrain);
scene.add(caustics);

const water = buildWater(palette);
scene.add(water);

const village = buildVillage(palette);
scene.add(village);

const harbor = buildHarbor(palette);
scene.add(harbor);
addFoamCollars(water, palette, harbor.userData.foam as [number, number, number][]);

const vegetation = buildVegetation(palette);
scene.add(vegetation);

const props = buildProps(palette);
scene.add(props);

function makeContactShadow() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 768;
  const ctx = c.getContext('2d')!;
  // A soft rectangular throw of shadow that follows the resin slab rather
  // than a generic circular blob.
  ctx.filter = 'blur(44px)';
  const g = ctx.createLinearGradient(0, 0, 0, 768);
  g.addColorStop(0, 'rgba(45,37,28,0.34)');
  g.addColorStop(0.55, 'rgba(45,37,28,0.5)');
  g.addColorStop(1, 'rgba(45,37,28,0.26)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(168, 176, 688, 416, 56);
  ctx.fill();
  ctx.filter = 'none';
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(22.4, 18.2), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = RESIN_BOTTOM - 0.12;
  m.renderOrder = 2;
  return m;
}
scene.add(makeContactShadow());

const clock = new THREE.Clock();
let intro = 0;
let introActive = true;

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (introActive) {
    intro += dt / 1.8;
    const e = 1 - Math.pow(1 - Math.min(1, intro), 3);
    const start = target.clone().addScaledVector(viewDir, baseDistance * 1.028);
    const end = target.clone().addScaledVector(viewDir, baseDistance);
    camera.position.copy(start.lerp(end, e));
    controls.update();
    if (intro >= 1) introActive = false;
  }

  updateWater(water, t);
  updateResin(resin, t);
  updateHarbor(harbor, t);
  palette.terrainUniforms.uTime.value = t;
  (caustics.material as THREE.ShaderMaterial).uniforms.uTime.value = t;

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.72 ? 46 : camera.aspect < 1.08 ? 37 : 31;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', onResize);

window.addEventListener('pointerdown', () => {
  introActive = false;
}, { once: true });

// Hooks used only for local visual validation.
(window as unknown as Record<string, unknown>).__jingbo = {
  camera,
  controls,
  scene,
  renderer,
  heightAt,
  setView: (cx: number, cy: number, cz: number, tx = 0, ty = 1.1, tz = 0.4) => {
    introActive = false;
    camera.position.set(cx, cy, cz);
    controls.target.set(tx, ty, tz);
    controls.update();
  },
};

animate();
