/* 最后一节车厢 · 主入口 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createAtmosphere } from './atmosphere.js';
import { Track } from './track.js';
import { createTerrain, groundHeightWithTrack } from './terrain.js';
import { CameraRig } from './camera.js';
import { PumpkinPatch } from './pumpkins.js';
import { Train } from './train.js';
import { createStation } from './station.js';
import { createVillage } from './village.js';
import { createTunnel } from './tunnel.js';
import { createVegetation } from './vegetation.js';
import { createEffects } from './effects.js';
import { createStory } from './story.js';
import { Soundscape } from './audio.js';
import { mergeStatic } from './optimize.js';
import { STORY } from './config.js';
import { clamp } from './utils.js';

const canvas = document.getElementById('scene');
const boot = document.getElementById('boot');
const hint = document.getElementById('hint');
const statusChip = document.getElementById('statusChip');
const viewLabel = document.getElementById('viewLabel');
const pauseLabel = document.getElementById('pauseLabel');
const playGate = document.getElementById('playGate');
const playBtn = document.getElementById('playBtn');
const fallback = document.getElementById('fallback');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 unavailable');
} catch (err) {
  fallback.classList.add('on');
  boot.classList.add('done');
  console.error(err);
  throw err;
}

const DPR_CAP = Math.min(window.devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(DPR_CAP);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.36;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(31, window.innerWidth / window.innerHeight, 0.05, 400);

const atmosphere = createAtmosphere(scene, renderer);
const track = new Track();
track.build(scene);
createTerrain(scene, track);

const pumpkinPatch = new PumpkinPatch(scene, (x, z) => groundHeightWithTrack(track, x, z));
pumpkinPatch.addHeroes();
// 前景铁轨旁的小南瓜与木箱
pumpkinPatch.add(-4.05, 4.4, 0.19, { mood: 'cat', seed: 141, faceX: 0.5, faceZ: 0.85 });
pumpkinPatch.add(-0.55, 5.35, 0.17, { mood: 'sly', seed: 142, faceX: 0.3, faceZ: 0.9 });
pumpkinPatch.add(0.2, 5.0, 0.12, { mood: 'o', seed: 143, faceX: 0.2, faceZ: 0.95 });
const train = new Train(scene, track);
const station = createStation(scene);
const village = createVillage(scene, (x, z) => groundHeightWithTrack(track, x, z));
const tunnel = createTunnel(scene, track, (x, z) => groundHeightWithTrack(track, x, z));
const vegetation = createVegetation(scene, (x, z) => groundHeightWithTrack(track, x, z));
const effects = createEffects(scene, {
  train,
  village,
  groundAt: (x, z) => groundHeightWithTrack(track, x, z),
  renderer,
});
// 合并静态几何，减少 draw call
mergeStatic(village.group, { minCount: 2 });
mergeStatic(station.group, { minCount: 2 });
mergeStatic(tunnel.group, { minCount: 2 });
mergeStatic(vegetation.group, { minCount: 2 });

const story = createStory({ track, train, station, village, pumpkins: pumpkinPatch });
const plinthLight = new THREE.PointLight(0xffc88c, 3.2, 9, 2);
plinthLight.position.set(-1.0, -0.15, 7.2);
scene.add(plinthLight);
const soundApi = new Soundscape();

const rig = new CameraRig(camera, canvas, {
  onManual: () => {
    hint.classList.add('faded');
  },
});
rig.resize(window.innerWidth, window.innerHeight);
rig.manual = false;
rig.zoom = 1;
rig.zoomTarget = 1;

// ---- 后处理：克制的泛光 + 胶片颗粒 + 暗角 ----
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.18,
  0.55,
  1.35
);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grainPass = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAmount: { value: 0.028 },
    uVignette: { value: 0.42 },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uTime, uAmount, uVignette;
    uniform vec2 uResolution;
    float hash(vec2 p) {
      p = fract(p * vec2(443.897, 441.423));
      p += dot(p, p.yx + 19.19);
      return fract((p.x + p.y) * p.x);
    }
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec2 q = vUv - 0.5;
      vec2 ar = vec2(uResolution.x / uResolution.y, 1.0);
      float v = smoothstep(0.34, 0.92, length(q * ar) * 1.25);
      vec3 col = tex.rgb * (1.0 - v * uVignette);
      float n = hash(vUv * uResolution * 0.5 + fract(uTime * 13.37));
      float n2 = hash(vUv * uResolution * 0.25 + fract(uTime * 7.11) + 3.1);
      float grain = (n - 0.5) * 0.65 + (n2 - 0.5) * 0.35;
      col += grain * uAmount;
      // 极轻的暖色肩部，不让高光变白
      col = mix(col, col * vec3(1.02, 1.0, 0.96), smoothstep(0.55, 1.0, col.r));
      gl_FragColor = vec4(col, tex.a);
    }
  `,
});
composer.addPass(grainPass);

// ---- 状态 ----
const state = {
  time: 0,
  playing: true,
  pausedByReducedMotion: false,
  sound: false,
  hiddenUI: false,
  quality: 1,
  story: 0,
  fps: 60,
};

if (window.matchMedia('(max-width: 640px)').matches) {
  document.getElementById('hintText').textContent = '单指旋转 · 双指缩放';
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotionOn = reduceMotion.matches;

function setStatus(text) {
  statusChip.textContent = text;
  statusChip.classList.toggle('on', Boolean(text));
}

function updatePauseUI() {
  const paused = !state.playing;
  pauseLabel.textContent = paused ? '继续' : '暂停';
  document.querySelector('[data-action="pause"]').setAttribute('aria-pressed', String(paused));
  const bars = document.querySelector('.pause-bars');
  const tri = document.querySelector('.play-tri');
  if (bars && tri) {
    bars.style.display = paused ? 'none' : '';
    tri.style.display = paused ? '' : 'none';
  }
  if (paused && !state.hiddenUI) {
    setStatus(reduceMotionOn && state.pausedByReducedMotion ? '已按系统偏好静止' : '已暂停 · 空格继续');
  } else {
    setStatus('');
  }
}

function setPlaying(playing) {
  state.playing = playing;
  if (playing) state.pausedByReducedMotion = false;
  if (soundApi && state.sound) soundApi.setMuted(!playing);
  updatePauseUI();
}

function togglePause() {
  if (reduceMotionOn && state.pausedByReducedMotion && !state.playing) {
    playGate.classList.add('leaving');
    state.playing = true;
    state.pausedByReducedMotion = false;
    updatePauseUI();
    return;
  }
  setPlaying(!state.playing);
}

function restartStory() {
  state.time = 0;
  setPlaying(true);
  if (reduceMotionOn) {
    state.pausedByReducedMotion = false;
    playGate.classList.remove('on', 'leaving');
  }
  if (story && story.seek) story.seek(0);
}

function applyPresetLabel() {
  viewLabel.textContent = `视角 · ${rig.preset.toUpperCase()}`;
}

// ---- 控制 ----
const actions = {
  sound: async () => {
    const want = !state.sound;
    const ok = await soundApi.setEnabled(want);
    state.sound = want && ok !== false;
    document.querySelector('[data-action="sound"]').setAttribute('aria-pressed', String(state.sound));
    setStatus(state.sound ? '声音已开启' : '声音已关闭');
    window.clearTimeout(actions._soundTimer);
    actions._soundTimer = window.setTimeout(() => {
      if (!state.hiddenUI && state.playing) setStatus('');
    }, 1300);
  },
  view: () => {
    rig.cyclePreset();
    applyPresetLabel();
    setStatus(`视角 · ${rig.preset.toUpperCase()}`);
    window.clearTimeout(actions._viewTimer);
    actions._viewTimer = window.setTimeout(() => {
      if (!state.hiddenUI && state.playing) setStatus('');
    }, 1300);
  },
  reset: () => {
    rig.reset();
    applyPresetLabel();
    setStatus('视角已重置');
    window.clearTimeout(actions._resetTimer);
    actions._resetTimer = window.setTimeout(() => {
      if (!state.hiddenUI && state.playing) setStatus('');
    }, 1100);
  },
  restart: () => {
    restartStory();
    setStatus('故事重新开始');
    window.clearTimeout(actions._restartTimer);
    actions._restartTimer = window.setTimeout(() => {
      if (!state.hiddenUI && state.playing) setStatus('');
    }, 1100);
  },
  pause: () => togglePause(),
  hide: () => setUIHidden(true),
};

function setUIHidden(hidden) {
  state.hiddenUI = hidden;
  document.body.classList.toggle('ui-hidden', hidden);
  if (hidden) setStatus('');
  else updatePauseUI();
}

document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const fn = actions[btn.dataset.action];
    if (fn) fn();
  });
});

document.getElementById('restoreUi').addEventListener('click', () => setUIHidden(false));

// 站台灯：轻点让它变暗并浮现幽灵脚印
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointerStart = null;
canvas.addEventListener('pointerdown', (e) => {
  pointerStart = { x: e.clientX, y: e.clientY, t: performance.now() };
});
canvas.addEventListener('pointerup', (e) => {
  if (!pointerStart) return;
  const moved = Math.hypot(e.clientX - pointerStart.x, e.clientY - pointerStart.y);
  const elapsedClick = performance.now() - pointerStart.t;
  pointerStart = null;
  if (moved > 6 || elapsedClick > 500) return;
  ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
  ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(station.pickables, false);
  if (hits.length) {
    station.clickLamp();
    hint.classList.add('faded');
  }
});

function toggleSound() {
  actions.sound();
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') {
    if (e.key === 'Escape') setUIHidden(false);
    return;
  }
  switch (e.key.toLowerCase()) {
    case 's':
      e.preventDefault();
      toggleSound();
      break;
    case 'c':
      e.preventDefault();
      actions.view();
      break;
    case '0':
      e.preventDefault();
      actions.reset();
      break;
    case 'r':
      e.preventDefault();
      actions.restart();
      break;
    case 'h':
      e.preventDefault();
      setUIHidden(!state.hiddenUI);
      break;
    case 'escape':
      e.preventDefault();
      setUIHidden(false);
      break;
    case ' ':
    case 'spacebar':
      e.preventDefault();
      togglePause();
      break;
    default:
      break;
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state.playing) {
      state.resumeAfterHidden = true;
      setPlaying(false);
    }
    soundApi.setMuted(true);
  } else {
    soundApi.setMuted(false);
    if (state.resumeAfterHidden) {
      state.resumeAfterHidden = false;
      setStatus('已暂停 · 空格继续');
    }
  }
});

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.resolution.set(w, h);
  grainPass.uniforms.uResolution.value.set(w, h);
  rig.resize(w, h);
}
window.addEventListener('resize', onResize);

// ---- 减少动态效果：静止在开场画面，等待明确的播放 ----
if (reduceMotionOn) {
  state.playing = false;
  state.pausedByReducedMotion = true;
  playGate.classList.add('on');
  updatePauseUI();
}
playBtn.addEventListener('click', () => {
  playGate.classList.add('leaving');
  state.playing = true;
  state.pausedByReducedMotion = false;
  updatePauseUI();
  window.setTimeout(() => {
    playGate.classList.remove('on', 'leaving');
  }, 900);
});
reduceMotion.addEventListener('change', (e) => {
  reduceMotionOn = e.matches;
});

// ---- 主循环 ----
let elapsed = 0;
let firstFrame = true;
let lastTs = performance.now();
let fpsFrames = 0;
let fpsTime = 0;
let slowTime = 0;

function frame(now) {
  const rawDt = (now - lastTs) / 1000;
  lastTs = now;
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  elapsed += dt;
  if (state.playing) {
    state.time = (state.time + dt) % STORY.loop;
    state.story = state.time;
  }
  const storyDt = state.playing ? dt : 0;
  const ambientTime = reduceMotionOn && !state.playing ? 0 : elapsed;
  const storyState = story.update(state.story, storyDt);
  atmosphere.update(dt, ambientTime);
  grainPass.uniforms.uTime.value = ambientTime;
  train.update(state.story, storyDt);
  pumpkinPatch.update(storyDt, state.story, storyState);
  station.update(dt, ambientTime, { lampLevel: storyState.lamp });
  village.update(dt, ambientTime);
  effects.update(dt, ambientTime, { story: state.story, reduced: !state.playing, camera });
  soundApi.update(storyDt, state.story, { train, track });
  if (rig.preset === 'follow') {
    const p = train.getLocoWorld(new THREE.Vector3());
    const tan = track.tangentAt(train.getHeadS(state.story) - 0.72);
    rig.setFollow(p, Math.atan2(tan.x, tan.z));
  }
  rig.update(dt, ambientTime);
  composer.render();

  // 自适应画质：持续掉帧时先降 DPR，再关掉泛光
  fpsFrames++;
  fpsTime += rawDt;
  if (fpsTime > 1.4) {
    state.fps = fpsFrames / fpsTime;
    if (state.fps < 42 && state.playing) slowTime += fpsTime;
    else slowTime = 0;
    if (slowTime > 4 && state.quality > 0) {
      state.quality -= 1;
      slowTime = 0;
      if (state.quality === 0) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
        composer.setSize(window.innerWidth, window.innerHeight);
      } else {
        bloom.enabled = false;
      }
    }
    fpsFrames = 0;
    fpsTime = 0;
  }

  if (firstFrame) {
    firstFrame = false;
    requestAnimationFrame(() => {
      boot.classList.add('done');
      document.body.classList.add('loaded');
      document.body.classList.add('ready');
      window.setTimeout(() => {
        if (!state.manual) hint.classList.remove('faded');
      }, 200);
    });
  }
  requestAnimationFrame(frame);
}

updatePauseUI();
applyPresetLabel();
requestAnimationFrame(frame);

// 调试与验收接口
window.__lastCarriage = {
  state,
  scene,
  camera,
  rig,
  track,
  train,
  pumpkinPatch,
  station,
  village,
  tunnel,
  vegetation,
  effects,
  atmosphere,
  THREE,
  setTime: (t) => {
    state.time = ((t % STORY.loop) + STORY.loop) % STORY.loop;
    state.story = state.time;
    if (story.seek) story.seek(state.story);
  },
  setPlaying,
  story,
  sound: soundApi,
  setCamera: (pos, target, fov = 32) => {
    rig.enabled = false;
    camera.position.set(...pos);
    camera.lookAt(new THREE.Vector3(...target));
    camera.fov = fov;
    camera.updateProjectionMatrix();
  },
  enableRig: (on = true) => {
    rig.enabled = on;
  },
  getInfo: () => ({
    time: state.time,
    playing: state.playing,
    preset: rig.preset,
    camera: rig.getState(),
    tunnel: { back: track.sBackPortal, grand: track.sGrandPortal },
    length: track.length,
    fps: state.fps,
  }),
};
