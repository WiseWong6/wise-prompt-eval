import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createTextureLibrary } from './materials/textures';
import { createMaterialPalette, SharedAnimeUniforms } from './materials/toonMaterials';
import { setLayerRecursive } from './utils/rng';
import { AnimeOutlinePipeline } from './materials/customShaders';
import { buildDioramaBase } from './scene/buildBase';
import { buildCornerBuilding } from './scene/buildBuilding';
import { buildBuildingInterior } from './scene/buildInterior';
import { buildGiantBanyanTree } from './scene/buildBanyanTree';
import { buildStreetProps } from './scene/buildStreetProps';
import { buildWaterAndLife } from './scene/buildWaterAndLife';
import { buildAtmosphere } from './scene/buildAtmosphere';
import { buildMicroDetails } from './scene/buildMicroDetails';
import { buildFlowerDetails } from './scene/buildFlowerDetails';

const app = document.getElementById('app')!;

// 1. Renderer setup
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
const getDpr = () => Math.min(window.devicePixelRatio || 1, 1.5);
const fovForAspect = (aspect: number) => (aspect < 0.9 ? 56 : aspect < 1.3 ? 45 : 36);
renderer.setPixelRatio(getDpr());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.setAttribute('role', 'img');
renderer.domElement.setAttribute('aria-label', '被自然收回的城市街角：可拖拽旋转、滚轮缩放的微缩废土街角三维场景');
app.appendChild(renderer.domElement);

// 2. Scene & Camera (3rd-person collectible miniature diorama framing)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  fovForAspect(window.innerWidth / window.innerHeight),
  window.innerWidth / window.innerHeight,
  0.25,
  160
);
// Hero front-3/4 elevated view showcasing the L-shaped corner, interior secret base, giant banyan & cutaway plinth
camera.position.set(18.8, 12.0, 23.0);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.target.set(-0.2, 4.7, -0.05);
controls.minDistance = 7.0;
controls.maxDistance = 50;
controls.maxPolarAngle = Math.PI * 0.62; // allow peeking slightly under the hanging cutaway plinth roots!
controls.minPolarAngle = 0.14;
controls.panSpeed = 0.6;
controls.rotateSpeed = 0.85;
controls.zoomSpeed = 0.9;
controls.update();
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

// 3. Lighting direction (the backdrop is painted in the outline post pass)
const sunPosition = new THREE.Vector3(-15.5, 23.0, 13.5);

// 4. Lighting Rig: Warm Golden Sun vs Cool Teal Canopy Shade + Bright Sunlit Secret-Base Interior!
const sunLight = new THREE.DirectionalLight(0xffce8c, 4.0);
sunLight.position.copy(sunPosition);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(4096, 4096);
sunLight.shadow.camera.near = 4;
sunLight.shadow.camera.far = 56;
const sBound = 13.2;
sunLight.shadow.camera.left = -sBound;
sunLight.shadow.camera.right = sBound;
sunLight.shadow.camera.top = sBound;
sunLight.shadow.camera.bottom = -sBound;
sunLight.shadow.bias = -0.00055;
sunLight.shadow.normalBias = 0.032;
sunLight.shadow.radius = 1.15;
scene.add(sunLight);

// Soft cool sky-aqua / emerald-teal hemisphere ambient for crisp warm-vs-cool anime shading
const hemiLight = new THREE.HemisphereLight(0xa9ddd8, 0x354b3c, 0.5);
scene.add(hemiLight);

// Subtle opposite cool rim-fill directional light (no shadow) so back cutaway plinth reads cleanly when orbiting 360°
const backFill = new THREE.DirectionalLight(0x92d9e3, 0.22);

// Warm back-rim behind the tree crown; this is what makes the leaves glow like
// translucent paper and separates the model from the sky.
const crownRim = new THREE.DirectionalLight(0xffd59a, 0.62);
crownRim.position.set(12, 18, -16);
crownRim.target.position.set(-2, 8, -2);
scene.add(crownRim, crownRim.target);
backFill.position.set(-14, 9, -15);
scene.add(backFill);

// Bright, airy, warm golden sunlight bounce INSIDE the ruined building ("秘密基地" luminous glow!)
const interiorBounceF1 = new THREE.PointLight(0xffdf9a, 16.0, 13.0, 1.35);
interiorBounceF1.position.set(-2.2, 2.25, -2.1);
scene.add(interiorBounceF1);

const interiorBouncePiano = new THREE.PointLight(0xffeab9, 10.0, 9.0, 1.4);
interiorBouncePiano.position.set(-3.1, 1.85, -4.1);
scene.add(interiorBouncePiano);

const interiorBounceF2 = new THREE.PointLight(0xffe3ab, 8.0, 10.5, 1.4);
interiorBounceF2.position.set(-3.1, 4.85, -2.6);
scene.add(interiorBounceF2);

// Soft crystal aqua water-bounce glow over the sunken street pond
// Simulated sunlight pouring through the roof break into the 'secret base'.
// No shadows: it acts like bounced, diffused interior daylight.
const roofLight = new THREE.SpotLight(0xffdf9f, 32, 19, 0.48, 0.8, 1.55);
roofLight.position.set(2.8, 10.8, 2.0);
roofLight.target.position.set(-2.4, 0.5, -2.2);
scene.add(roofLight, roofLight.target);

const pianoLight = new THREE.SpotLight(0xffe6b0, 22, 12, 0.4, 0.9, 1.6);
pianoLight.position.set(1.2, 6.8, 1.1);
pianoLight.target.position.set(-1.0, 0.4, -3.9);
scene.add(pianoLight, pianoLight.target);

const pondGlow = new THREE.PointLight(0xaef7ed, 1.3, 7.0, 1.4);
pondGlow.position.set(4.5, 1.0, 5.0);
scene.add(pondGlow);

// 5. Shared Anime Shader Uniforms, Procedural Textures & Toon Palette
const sharedUniforms: SharedAnimeUniforms = {
  uTime: { value: 0 },
};
const textures = createTextureLibrary();
const mats = createMaterialPalette(sharedUniforms, textures);

// 6. Assemble Every Layer of the Miniature Diorama!
const dioramaRoot = new THREE.Group();
scene.add(dioramaRoot);

// 6a. Complete square cutaway diorama base (broken asphalt, concrete, rebar, pipes, hanging roots/vines)
const base = buildDioramaBase(mats);
dioramaRoot.add(base.group);

// 6b. 3.5-story half-collapsed Japanese corner concrete building (graffiti, ivy, bougainvillea, caustics, broken glass)
const building = buildCornerBuilding(mats, sharedUniforms);
dioramaRoot.add(building.group);
setLayerRecursive(building.transparentGroup, 1);
dioramaRoot.add(building.transparentGroup);

// 6c. Rich bright interior storytelling props (piano, sofa, freezer, shelves, tables/chairs, chandelier, clock, frames, crates, pages, ferns)
const interior = buildBuildingInterior(mats);
dioramaRoot.add(interior);

// 6d. Giant ancient banyan tree bursting through building center with lush Ghibli canopy & aerial roots
const banyan = buildGiantBanyanTree(mats);
dioramaRoot.add(banyan);

// 6e. All Japanese street corner props (overpass, tilted traffic light & lamp, bus stop, vending machine, kiosk, billboard, dead neon, bike, tires, barricades, steps, planters, manhole, half-buried car, vine-draped power lines)
const streetProps = buildStreetProps(mats);
dioramaRoot.add(streetProps.group);
setLayerRecursive(streetProps.transparentGroup, 1);
dioramaRoot.add(streetProps.transparentGroup);

// 6f. Clear stream, sunken pond, pebbles, aquatic plants, 6 animated fish, & interior shallow pond
const waterAndLife = buildWaterAndLife(mats, sharedUniforms);
dioramaRoot.add(waterAndLife.solidGroup);
setLayerRecursive(waterAndLife.transparentGroup, 1);
dioramaRoot.add(waterAndLife.transparentGroup);

// 6g. Volumetric Tyndall god rays, floating golden dust motes, drifting dandelion fluff & sunlit petals
const atmosphere = buildAtmosphere(sharedUniforms, sunPosition);
// Fine-scale ground cover, fallen leaves, cracks, puddles and dappled light pools
const flowerDetails = buildFlowerDetails(mats);
dioramaRoot.add(flowerDetails);
const microDetails = buildMicroDetails(mats, sharedUniforms);
dioramaRoot.add(microDetails.group);
setLayerRecursive(microDetails.fxGroup, 1);
dioramaRoot.add(microDetails.fxGroup);
setLayerRecursive(atmosphere.transparentGroup, 1);
dioramaRoot.add(atmosphere.transparentGroup);

// 7. Anime Depth + Normal Soft Crisp Outline Post-Processor
const outlinePipeline = new AnimeOutlinePipeline(
  window.innerWidth,
  window.innerHeight,
  getDpr()
);

// Resize handler
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = getDpr();
  camera.aspect = w / h;
  camera.fov = fovForAspect(w / h);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
  outlinePipeline.resize(w, h, dpr);
  renderer.shadowMap.needsUpdate = true;
});

// Shadows are static (the canopy sways only microscopically), so update once.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

// 8. Main Animation Loop
const clock = new THREE.Clock();
let warmupFrames = 0;

function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();
  sharedUniforms.uTime.value = elapsed;

  waterAndLife.update(elapsed);
  atmosphere.update(elapsed, camera);
  controls.update();

  if (warmupFrames < 2) {
    renderer.shadowMap.needsUpdate = true;
    warmupFrames++;
  }
  outlinePipeline.render(renderer, scene, camera, null);
}

animate();
