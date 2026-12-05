// 北大西洋风暴 · 主入口
import * as THREE from 'three';
import { clamp, damp } from './utils.js';
import { WaveField, WIND_DIR } from './waves.js';
import { createAtmosphere, createSky } from './sky.js';
import { createOcean } from './ocean.js';
import { createRain, createParticles, createLightning } from './weather.js';
import { createShip } from './ship.js';
import { createIsland } from './island.js';
import { createBirds } from './birds.js';
import { createDirector, SHOT_NAMES } from './director.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const fogColor = new THREE.Color('#4d5761');
scene.fog = new THREE.FogExp2(fogColor, 0.00135);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 9500);

// ---- 大气与光照 ----
const atmo = createAtmosphere();
const waves = new WaveField();
const hemi = new THREE.HemisphereLight('#68788a', '#242c34', 2.3);
scene.add(hemi);
const fill = new THREE.AmbientLight('#39434f', 0.5);
scene.add(fill);
const sun = new THREE.DirectionalLight('#8a929e', 1.25);
sun.position.copy(atmo.uSunDir.value).multiplyScalar(1000);
scene.add(sun);
const lightningLight = new THREE.DirectionalLight('#cdd8ff', 0);
scene.add(lightningLight);
scene.add(lightningLight.target);

// ---- 场景对象 ----
const sky = createSky(atmo);
scene.add(sky);
const ocean = createOcean(atmo, waves);
scene.add(ocean.mesh);
const particles = createParticles();
scene.add(particles.points);
const rain = createRain(atmo);
scene.add(rain.mesh);
const audio = createAudio();
const island = createIsland(scene, waves, particles);
const ship = createShip(scene, waves, particles, audio);
const birds = createBirds(scene);
const director = createDirector(camera, waves, ship, island);

const lightning = createLightning(atmo, scene, (dir, power) => {
  const dist = 400 + Math.random() * 1500;
  audio.thunder(dist / 343, power * clamp(1.4 - dist / 2000, 0.35, 1));
});

// ---- 状态 ----
let started = false;
let stormTarget = 0.78;
let storm = 0.78;
let simTime = 0;
let hudTimer = 0;
let fpsFrames = 0, fpsTime = 0, fps = 60;
const windVec = new THREE.Vector3();
const _probe = new THREE.Vector3();

// ---- HUD ----
const $ = (id) => document.getElementById(id);
const hud = {
  stormBar: $('stormBar'), stormPct: $('stormPct'), waveH: $('waveH'),
  windKn: $('windKn'), shotName: $('shotName'), autoBadge: $('autoBadge'),
  muteState: $('muteState'), panel: $('hud'), hint: $('hint'),
};
function updateHUD() {
  const pct = Math.round(storm * 100);
  hud.stormBar.style.width = pct + '%';
  hud.stormPct.textContent = pct + '%';
  hud.waveH.textContent = waves.hs().toFixed(1) + ' m';
  hud.windKn.textContent = Math.round(16 + 42 * storm) + ' kn';
  const info = director.info;
  hud.shotName.textContent = (info.auto ? '自动 · ' : '手动 · ') + info.shotName;
  hud.autoBadge.classList.toggle('on', info.auto);
  hud.muteState.textContent = audio.isMuted() ? '声音关' : '声音开';
}

// ---- 启动 ----
function start() {
  if (started) return;
  started = true;
  audio.init();
  audio.setStorm(storm);
  document.getElementById('startOverlay').classList.add('hidden');
  document.body.classList.add('ready');
  director.forceAuto();
}
document.getElementById('startBtn').addEventListener('click', start);

// ---- 输入 ----
let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
  director.notifyInput();
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  director.drag(e.clientX - lastX, e.clientY - lastY);
  lastX = e.clientX; lastY = e.clientY;
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  director.wheel(e.deltaY);
}, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { start(); return; }
  if (!started) return;
  director.notifyInput();
  switch (e.code) {
    case 'Digit1': case 'Numpad1': director.setShot(0); break;
    case 'Digit2': case 'Numpad2': director.setShot(1); break;
    case 'Digit3': case 'Numpad3': director.setShot(2); break;
    case 'Digit4': case 'Numpad4': director.setShot(3); break;
    case 'ArrowUp': case 'Equal': case 'NumpadAdd':
      stormTarget = clamp(stormTarget + 0.1, 0.15, 1); e.preventDefault(); break;
    case 'ArrowDown': case 'Minus': case 'NumpadSubtract':
      stormTarget = clamp(stormTarget - 0.1, 0.15, 1); e.preventDefault(); break;
    case 'KeyM': audio.toggleMute(); break;
    case 'KeyH':
      hud.panel.classList.toggle('hidden');
      hud.hint.classList.toggle('hidden');
      hud.autoBadge.classList.toggle('hidden');
      break;
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- 主循环 ----
let lastNow = performance.now();
function frame() {
  const nowMs = performance.now();
  const dt = Math.min((nowMs - lastNow) / 1000, 0.05);
  lastNow = nowMs;
  simTime += dt;
  const t = simTime;

  // 风暴强度平滑过渡
  storm = damp(storm, stormTarget, 0.55, dt);
  waves.setStorm(storm);
  waves.time.value = t;
  atmo.uTime.value = t;
  atmo.uStorm.value = storm;
  windVec.set(WIND_DIR.x, 0, WIND_DIR.y).multiplyScalar(10 + 17 * storm);

  // 物理与场景
  ship.update(dt, t, storm, (intensity, at) => {
    if (camera.position.distanceTo(at) < 140) director.addShake(intensity * 0.22);
  });
  island.update(t, dt, storm);
  birds.update(t, dt, windVec, storm);
  const flash = lightning.update(t, storm);

  // 闪电光照
  lightningLight.intensity = flash * 5.5;
  lightningLight.position.copy(atmo.uFlashDir.value).multiplyScalar(1200);
  hemi.intensity = 2.3 + flash * 1.6;
  island.beamUniforms.uFlash.value = flash;
  ship.wakeUniforms.uFlash.value = flash;

  // 浪尖水雾：镜头附近探针
  const probes = 5;
  for (let i = 0; i < probes; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 15 + Math.random() * 95;
    const x = camera.position.x + Math.cos(a) * r;
    const z = camera.position.z + Math.sin(a) * r;
    const c = waves.crest(x, z, t);
    if (c > 0.5 && Math.random() < 0.28 + storm * 0.4) {
      _probe.set(x, waves.height(x, z, t) + 0.6, z);
      particles.mist(_probe, windVec);
    }
  }
  particles.update(dt, windVec, flash);
  rain.update(camera, storm);

  // 海面 uniforms
  ocean.uniforms.uCenter.value.set(camera.position.x, camera.position.z);
  ocean.uniforms.uBeamPos.value.copy(island.lanternPos);
  ocean.uniforms.uBeamDir.value.copy(island.getBeamDir());
  ocean.uniforms.uBeamPower.value = 0.7 + 0.5 * storm;
  ocean.uniforms.uShipLightPos.value.copy(ship.deckLightWorld());
  ocean.uniforms.uShipLightPower.value = 1;

  // 镜头
  director.update(dt, t, storm);
  sky.position.copy(camera.position);
  particles.uniforms.uPixelScale.value =
    window.innerHeight * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov) * 0.5);

  // FPS 与 HUD
  fpsFrames++; fpsTime += dt;
  if (fpsTime >= 1) { fps = Math.round(fpsFrames / fpsTime); fpsFrames = 0; fpsTime = 0; }
  hudTimer -= dt;
  if (hudTimer <= 0) { hudTimer = 0.25; updateHUD(); }

  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
updateHUD();

// ---- 调试/验收钩子 ----
window.__storm = {
  start,
  setStorm(v) { stormTarget = clamp(v, 0.15, 1); },
  setShot(i) { director.setShot(i); },
  setCamera(p, t) { director.setCamera(p, t); },
  strike() { lightning.strikeNow(); },
  mute() { return audio.toggleMute(); },
  get state() {
    return {
      started, storm, stormTarget, fps, simTime,
      waveHs: waves.hs(),
      ship: { x: ship.state.pos.x, z: ship.state.pos.z, y: ship.state.y, pitch: ship.state.pitch, roll: ship.state.roll, bowSub: ship.state.bowSub },
      camera: director.info,
      flash: atmo.uFlash.value,
    };
  },
  counts: { waves: waves.amps.length, rain: 9000, particles: 2600, birds: 7 },
  debug: { ocean, waves, atmo, renderer, scene, camera, ship, island },
};
document.body.classList.add('loaded');
// 收藏页 iframe 内自带操作提示，隐藏本作提示避免重叠
if (window.self !== window.top) hud.hint.classList.add('hidden');