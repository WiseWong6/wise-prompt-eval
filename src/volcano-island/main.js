// 火山岛 · Volcano Island —— 主程序：渲染器（WebGPU，自动回退 WebGL2）、后期 Bloom、昼夜、镜头、固定步长循环、质量缩放。
import * as THREE from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  TANK, Y_BOT, Y_TOP, STEP, DEMO, EMBED, FORCE_WEBGL, REDUCED, DEFAULT_SEED, pickQuality,
  clamp, lerp, ss, storeGet, makeRng, wrapAngle,
} from './core.js';
import { U } from './uniforms.js';
import { Terrain } from './terrain.js';
import { buildTank } from './tank.js';
import { Water, SUN_DIR, SUN_COLOR } from './water.js';
import { Lava } from './lava.js';
import { FX } from './fx.js';
import { Erupt } from './erupt.js';
import { Life } from './life.js';
import { Dragon } from './dragon.js';
import { Props } from './props.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { Demo } from './demo.js';
import { makeBrassTexture } from './textures.js';

const AZ0 = Math.PI / 6;          // 默认：右前方 30°
const POL0 = 1.33;
const POL_MIN = 1.32;             // 镜头极角不能低于 1.32 弧度
const POL_MAX = 1.58;
const TARGET0 = new THREE.Vector3(0, 0.15, 0);
const MAX_STEPS = 5;

async function makeRenderer(canvas) {
  const opts = { canvas, antialias: true };
  if (!FORCE_WEBGL && navigator.gpu) {
    try {
      const r = new THREE.WebGPURenderer(opts);
      await r.init();
      return r;
    } catch (e) {
      console.warn('WebGPU 不可用，回退到 WebGL2：', e && e.message);
    }
  }
  const r = new THREE.WebGPURenderer({ ...opts, forceWebGL: true });
  await r.init();
  return r;
}

const smooth01 = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const lerpAngle = (a, b, k) => a + wrapAngle(b - a) * k;

class App {
  constructor() {
    this.q = pickQuality();
    this.simT = 0;
    this.time = 0;
    this.paused = false;
    this.rng = Math.random;
    this.seed = DEFAULT_SEED;
    this.celebrated = false;
    this.hintShown = false;
    this.dayTime = 0.345;
    this.windKmh = 8;
    this.windAngle = 0.45;
    this.windVec = { x: 0, z: 0 };
    this.acc = 0;
    this.tween = null;
    this.userMoved = false;
    this.pixelCap = DEMO ? 1 : Math.min(devicePixelRatio || 1, this.q.pixelCap);
    this.pixelRatio = this.pixelCap;
    this.ftAvg = 16.7;
    this.cool = 2;
    this.mobile = matchMedia('(max-width: 760px), (max-height: 560px)').matches;
    this.sound = new Sound();
    this._base = new THREE.Vector3(); this._sph = new THREE.Spherical();
  }

  async boot() {
    const canvas = document.getElementById('view');
    this.renderer = await makeRenderer(canvas);
    const r = this.renderer;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = false;         // 每帧只画一次阴影（倒影那一遍不再重画）
    r.setPixelRatio(this.pixelRatio);
    r.setSize(innerWidth, innerHeight, false);
    this.isWebGPU = r.backend.isWebGPUBackend === true;

    this.scene = new THREE.Scene();
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 700);

    // 灯光：低角度暖阳（长阴影）+ 半球环境
    this.sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.86, 0.68), 3.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 60;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(new THREE.Color(0.62, 0.74, 0.95), new THREE.Color(0.4, 0.3, 0.22), 0.8);
    this.scene.add(this.hemi);

    // 世界
    this.terrain = new Terrain(this.q.N, this.seed);
    this.world.add(this.terrain.mesh);
    this.terrain.rebuild();
    this.tank = buildTank(this.scene, this.world, this.terrain.hTex, this.seed, this.terrain.V);
    this.scene.environment = this.tank.env;
    this.water = new Water(this.q.WS, this.terrain.hTex, this.terrain);
    this.world.add(this.water.mesh);
    this.water.buildSides(this.world);
    this.lava = new Lava(this.q.N, this.terrain);
    this.world.add(this.lava.mesh, this.lava.light);
    this.fx = new FX(this.world, this.q, document.getElementById('flash'));
    this.ui = new UI(this);
    this.ctx = {
      terrain: this.terrain, water: this.water, lava: this.lava, fx: this.fx, audio: this.sound, ui: this.ui,
      getWind: () => this.windVec,
    };
    this.erupt = new Erupt(this.world, this.ctx);
    this.life = new Life(this.world, this.ctx);
    this.props = new Props(this.world, this.ctx);
    this.dragon = new Dragon(this.world, this.ctx);
    Object.assign(this.ctx, { erupt: this.erupt, life: this.life, props: this.props, dragon: this.dragon });
    this.lava.onSteam = (x, z) => this.fx.steam(x, 0.03, z, { size: 1 });
    this.lava.onSeaContact = (x, z) => this.onSeaContact(x, z);
    this.lava.onNewLand = (x, z) => this.onNewLand(x, z);
    this.loadIsland(this.seed, true);

    // 后期：轻微 Bloom，只有熔岩和火焰会发光
    this.post = new THREE.PostProcessing(r);
    this.scenePass = pass(this.scene, this.camera);
    this.sceneColor = this.scenePass.getTextureNode('output');
    this.bloomPass = bloom(this.sceneColor, 0.4, 0.22, 1.7);   // 强度约 0.4、阈值约 1.7：只有熔岩和火焰发光，扩散收小避免整屏发雾
    this.post.outputNode = this.sceneColor.add(this.bloomPass);

    this.ui.setRendererLabel((this.isWebGPU ? 'WEBGPU' : 'WEBGL2') + ' · LIVE');
    if (EMBED) document.body.classList.add('embed');
    if (this.mobile && !DEMO && !EMBED) document.getElementById('card').classList.add('collapsed');   // 手机上卡片收成底部小抽屉
    this.ui.setTool('hand');
    this.ui.setDrop('pebble');
    this.ui.setTimeLabel(this.dayTime);
    const best = parseInt(storeGet('volcano.bestSkim') || '0', 10);
    if (best > 0 && Number.isFinite(best)) { this.props.best = best; this.ui.setBest(best); }

    this.computeFit();
    this.placeDefault();
    if (!DEMO) {
      this.input = new Input(this);
      this.controls = new OrbitControls(this.camera, canvas);
      this.setupControls();
    } else {
      document.body.classList.add('demo');
      this.demo = new Demo(this);
      this.demo.start();
      this.demo.restore();
    }
    window.addEventListener('resize', () => this.onResize());
    this.last = performance.now();
    r.setAnimationLoop(() => this.frame());
    this.ui.hideBoot(true);
    this.exposeDebug();
  }

  setupControls() {
    const c = this.controls;
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.zoomToCursor = true;
    c.screenSpacePanning = false;
    c.minPolarAngle = POL_MIN;
    c.maxPolarAngle = POL_MAX;
    c.rotateSpeed = REDUCED ? 0.35 : 0.6;
    c.zoomSpeed = 0.9;
    c.panSpeed = 0.8;
    c.autoRotateSpeed = REDUCED ? 0.3 : 0.7;
    c.target.copy(TARGET0);
    c.addEventListener('start', () => { this.tween = null; this.userMoved = true; this.firstGesture(); if (this.ui.state.cinema) this.setCinema(false); });
    this.input.attach(c);
  }

  // ── 镜头适配：把整个微缩景观放进“可用区域”（避开标题、卡片、提示条）──────────
  safeRect() {
    const W = innerWidth, H = innerHeight;
    let L = 16, R = W - 16, T = 16, B = H - 16;
    if (!DEMO && !EMBED) {
      const brand = document.querySelector('.brand').getBoundingClientRect();
      const card = document.getElementById('card').getBoundingClientRect();
      if (this.mobile) { T = brand.bottom + 10; B = card.top - 66; L = 10; R = W - 10; }
      else {
        L = Math.max(L, brand.right + 16);
        R = Math.min(R, card.left - 16);
        B = Math.min(B, document.getElementById('hint').getBoundingClientRect().top - 6);
      }
      if (R - L < 220) { L = 10; R = W - 10; }
      if (B - T < 160) B = H - 10;
    }
    return { L, R, T, B };
  }

  computeFit() {
    const cam = this.camera, W = innerWidth, H = innerHeight;
    const { L, R, T, B } = this.safeRect();
    cam.aspect = W / H;
    cam.setViewOffset(W, H, W / 2 - (L + R) / 2, H / 2 - (T + B) / 2, W, H);
    const pts = [];
    for (const x of [-5.5, 5.5]) for (const y of [Y_BOT - 0.8, Y_TOP + 0.05]) for (const z of [-5.5, 5.5]) pts.push(new THREE.Vector3(x, y, z));
    const v = new THREE.Vector3();
    const ok = (dist) => {
      cam.position.set(Math.sin(POL0) * Math.sin(AZ0), Math.cos(POL0), Math.sin(POL0) * Math.cos(AZ0)).multiplyScalar(dist).add(TARGET0);
      cam.lookAt(TARGET0);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      for (const p of pts) { v.copy(p).project(cam); if (v.x < -1 || v.x > 1 || v.y < -1 || v.y > 1) return false; }
      return true;
    };
    let lo = 3, hi = 90;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
    this.fit = hi;
    if (this.controls) {
      this.controls.minDistance = this.fit * 0.14;
      this.controls.maxDistance = this.fit * 2.4;
    }
  }

  placeDefault() {
    const cam = this.camera;
    cam.position.set(Math.sin(POL0) * Math.sin(AZ0), Math.cos(POL0), Math.sin(POL0) * Math.cos(AZ0)).multiplyScalar(this.fit).add(TARGET0);
    cam.lookAt(TARGET0);
    if (this.controls) { this.controls.target.copy(TARGET0); this.controls.update(); }
    this.userMoved = false;
    this.tween = null;
  }

  onResize() {
    this.mobile = matchMedia('(max-width: 760px), (max-height: 560px)').matches;
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.computeFit();
    if (!this.userMoved || DEMO) this.placeDefault();
  }

  // ── 岛屿 ─────────────────────────────────────────────────────────────
  loadIsland(seed, first) {
    this.seed = seed;
    const T = this.terrain;
    if (!first) T.generate(seed);
    T.rebuild();
    this.water.u.fill(0); this.water.up.fill(0); this.water.un.fill(0); this.water.calm = 1;
    this.water.refreshDepth();
    this.lava.reset();
    this.erupt.reset();
    this.props.reset();
    this.life.reset(seed);
    this.tank.setVolcano(T.V);
    if (!first) {
      const m = this.tank.plate.material;
      if (m.map) m.map.dispose();
      m.map = makeBrassTexture(seed);
      m.needsUpdate = true;
      this.dragon.place();
      this.dragon.state = 'sleep';
      this.dragon.path = null;
    }
    // 风向随岛而变
    const wr = makeRng(seed * 13 + 5);
    this.windAngle = wr.range(0, Math.PI * 2);
    const dir = { x: Math.cos(this.windAngle), z: Math.sin(this.windAngle) };
    U.windDir.value.set(dir.x, dir.z);
    const rx = Math.cos(AZ0), rz = -Math.sin(AZ0), fx2 = -Math.sin(AZ0), fz2 = -Math.cos(AZ0);
    this.ui.setWindArrow(Math.atan2(dir.x * rx + dir.z * rz, dir.x * fx2 + dir.z * fz2) * 180 / Math.PI);
    this.setWind(this.ui.state.wind);
    this.celebrated = false;
    this.simT = 0; this.acc = 0;
    this.fx.clear();
  }
  resetIsland() { this.loadIsland(this.seed); this.ui.toast('岛屿已重置'); }
  newIsland() {
    this.loadIsland(1 + Math.floor(Math.random() * 9999));
    this.ui.toast(`新岛屿 Nº ${this.seed}`);
  }

  // ── 事件 ─────────────────────────────────────────────────────────────
  onSeaContact(x, z) {
    // 熔岩第一次碰到海水：一大团蒸汽
    this.fx.steamBurst(x, z);
    this.fx.splash(x, z, 0, 1.5);
    this.water.splash(x, z, 0.03, 0.3);
    this.sound.hissBurst();
    if (DEMO && this.demo.stats.seaContact < 0) this.demo.stats.seaContact = this.demo.stepCount * STEP;
  }
  onNewLand(x, z) {
    this.life.cheer(2.0);
    this.fx.steam(x, 0.06, z, { size: 1.3 });
    if (DEMO) {
      const s = this.demo.stats;
      s.firstLand = s.firstLand < 0 ? this.demo.stepCount * STEP : s.firstLand;
      s.landCells = this.terrain.newLandCells;
    }
    if (this.terrain.landProgress >= 1 && !this.celebrated) this.celebrate();
  }
  celebrate() {
    this.celebrated = true;
    const fx = this.fx;
    // 在箱口上方炸开（默认取景能看到的高度）
    fx.fireworkRocket(-2.3, 0.8, 3.7, [1.0, 0.55, 0.15], 0.0);
    fx.fireworkRocket(1.9, -0.9, 4.0, [0.4, 0.9, 1.0], 0.38);
    fx.fireworkRocket(0.3, 1.9, 3.9, [1.0, 0.85, 0.3], 0.76);
    fx.flash(0.12);
    this.sound.arpeggio();
    this.life.cheer(5);
    this.ui.toast('岛屿完成！', 'gold', 5);
  }

  // ── 界面回调 ─────────────────────────────────────────────────────────
  firstGesture() {
    if (DEMO || EMBED) return;                       // 演示与目录内嵌都不创建 AudioContext
    this.sound.init();
    this.sound.resume();
  }
  setTool(t) { this.ui.setTool(t); }
  setDrop(d) { this.ui.setDrop(d); }
  spawnDrop(type) {
    const h = this.input && this.input.cursor.hit;
    const p = h && h.type === 'water' ? { x: h.x, z: h.z } : undefined;
    this.props.spawn(type, p && p.x, p && p.z);
  }
  togglePause() { this.setPaused(!this.paused); }
  setPaused(p) { this.paused = p; this.ui.setPaused(p); }
  toggleMute() { this.setMuted(!this.sound.muted); }
  setMuted(m) { this.sound.setMuted(m); this.ui.setMuted(m); }
  setSound(v) { this.sound.setVolume(v); }
  setTime(t) { this.dayTime = t; this.ui.setTimeLabel(t); }
  setWind(kmh) {
    this.windKmh = kmh;
    U.wind.value = kmh / 40;
    const s = 0.05 + kmh * 0.012;
    this.windVec.x = Math.cos(this.windAngle) * s;
    this.windVec.z = Math.sin(this.windAngle) * s;
  }
  setCritters(v) { this.ui.state.critters = v; this.ui.syncToggle('tg-critters', v); }
  setGlow(v) { this.ui.state.glow = v; U.glow.value = v ? 1 : 0; this.ui.syncToggle('tg-glow', v); }
  setSlow(v) { this.ui.state.slow = v; this.ui.syncToggle('tg-slow', v); }
  setCinema(v) {
    this.ui.state.cinema = v;
    this.ui.syncToggle('tg-cinema', v);
    document.body.classList.toggle('cinema', v);
    if (this.controls) this.controls.autoRotate = v;
    if (v) { this.tween = null; this.setPaused(false); }
  }
  dig(x0, z0, x1, z1) {
    const T = this.terrain, N = T.N, c = T.cell, r = 0.17;
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(len / (r * 0.4)));
    const L = this.lava;
    for (let s = 0; s <= n; s++) {
      const k = s / n, px = x0 + (x1 - x0) * k, pz = z0 + (z1 - z0) * k;
      const j0 = Math.max(0, Math.floor((px - r + TANK) / c)), j1 = Math.min(N - 1, Math.ceil((px + r + TANK) / c));
      const i0 = Math.max(0, Math.floor((pz - r + TANK) / c)), i1 = Math.min(N - 1, Math.ceil((pz + r + TANK) / c));
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const cx = -TANK + j * c, cz = -TANK + i * c;
          const d = Math.hypot(cx - px, cz - pz);
          if (d > r) continue;
          const idx = i * N + j;
          if (L.L[idx] > 0.004 && L.H[idx] / L.L[idx] > 0.35) continue;      // 挖不动高温熔岩
          T.T[idx] = Math.max(-1.4, T.T[idx] - 0.05 * (1 - d / r) * 0.6);
        }
      }
    }
    T.dirty = true;
    this.water.refreshDepth();                                             // 挖到海平面以下，海水灌入
    this.sound.dig();
  }

  // ── 镜头栏 / 键盘 ─────────────────────────────────────────────────────
  _pose() {
    const c = this.controls;
    this._off = this._off || new THREE.Vector3();
    this._off.copy(this.camera.position).sub(c.target);
    this._sph.setFromVector3(this._off);
    return { r: this._sph.radius, th: this._sph.theta, ph: this._sph.phi, x: c.target.x, y: c.target.y, z: c.target.z };
  }
  camTween(to, dur = 0.6) {
    const p = this._pose();
    this.tween = { t: 0, dur: REDUCED ? dur * 2 : dur, from: p, to: { ...p, ...to } };
    this.userMoved = true;
  }
  camZoom(f) {
    const p = this._pose();
    this.camTween({ r: clamp(p.r * f, this.fit * 0.14, this.fit * 2.4) }, 0.45);
  }
  camOrbit(d) { const p = this._pose(); this.camTween({ th: p.th + d }, 0.6); }
  camPolar(d) { const p = this._pose(); this.camTween({ ph: clamp(p.ph + d, POL_MIN, POL_MAX) }, 0.4); }
  camPan(dx, dz) {
    const p = this._pose();
    const amt = p.r * 0.09;
    const rx = Math.cos(p.th), rz = -Math.sin(p.th), fx2 = -Math.sin(p.th), fz2 = -Math.cos(p.th);
    this.camTween({
      x: clamp(p.x + (dx * rx + dz * fx2) * amt, -4.5, 4.5),
      y: clamp(p.y, Y_BOT + 0.3, Y_TOP - 0.3),
      z: clamp(p.z + (dx * rz + dz * fz2) * amt, -4.5, 4.5),
    }, 0.4);
  }
  camReset() { this.camTween({ r: this.fit, th: AZ0, ph: POL0, x: TARGET0.x, y: TARGET0.y, z: TARGET0.z }, 0.8); }

  // ── 模拟 ─────────────────────────────────────────────────────────────
  step(dt) {
    this.simT += dt;
    this.water.step();
    this.lava.step(dt, this.simT, this.rng);
    this.erupt.step(dt, this.simT);
    this.life.step(dt);
    this.props.step(dt);
  }

  perFrame(dt) {
    const t = this.simT;
    this.time = t;
    if (this.terrain.dirty || this.terrain.maskDirty) { this.terrain.rebuild(); this.water.refreshDepth(); }
    this.water.upload();
    this.lava.upload();
    U.time.value = t;
    this.updateSun();
    // 熔岩的橙光照亮周围
    const lv = this.lava;
    if (lv.active && lv.volume > 0.005) {
      lv.light.position.set(lv.centroid.x, this.terrain.h(lv.centroid.x, lv.centroid.z) + 0.28, lv.centroid.z);
      lv.light.intensity = Math.min(4.2, lv.volume * 14 * lv.centroid.temp);
    } else lv.light.intensity = 0;
    this.erupt.update(dt, t);
    this.life.update(dt, t);
    this.props.update(dt);
    this.dragon.update(dt, t);
    this.fx.update(dt, this.camera, this.windVec);

    // 循环音效
    const au = this.sound;
    au.setLoop('sea', 0.55 + Math.min(0.9, Math.sqrt(this.water.energy) * 10));
    au.setLoop('rumble', this.erupt.pressure * 0.9 + this.erupt.active);
    au.setLoop('sub', this.erupt.pressure * 0.8 + this.erupt.active * 0.7);
    au.setLoop('hiss', lv.steam);
    au.setLoop('lava', lv.volume > 0.01 ? Math.min(1, lv.volume * 2.5) * lv.centroid.temp : 0);
    au.update(dt, this.ui.state.critters && !DEMO);

    // 读数
    this.ui.updateLand(this.terrain.landProgress);
    this.ui.updateHuts(this.life.hutsStanding);
    this.ui.setPressure(this.erupt.pressure);
    if (!this.dragon.found && !this.hintShown && this.dragon.age > 40 && !DEMO) {
      this.hintShown = true;
      this.ui.toast('水面下的悬崖里……好像有什么在打呼噜。', '', 6.5);
    }
  }

  updateSun() {
    const t = this.dayTime;
    const ang = (t - 0.25) * Math.PI * 2;
    const elev = Math.sin(ang) * 1.05;
    const day = ss(-0.12, 0.14, elev);
    const az = t < 0.5 ? lerp(1.2, 0.2, clamp((t - 0.25) / 0.25, 0, 1)) : lerp(0.2, -0.9, clamp((t - 0.5) / 0.25, 0, 1));
    const ce = Math.cos(elev);
    const sd = this._sd || (this._sd = new THREE.Vector3());
    sd.set(ce * Math.sin(az), Math.sin(elev), ce * Math.cos(az));
    const warm = 1 - ss(0.25, 0.85, elev);          // 低角度时阳光更暖
    const moon = this._md || (this._md = new THREE.Vector3(-0.35, 0.62, -0.7).normalize());
    const k = ss(0.35, 0.0, day);
    const dir = this._dd || (this._dd = new THREE.Vector3());
    dir.copy(sd).lerp(moon, k).normalize();
    this.sun.target.position.set(0, 0, 0);
    this.sun.position.copy(dir).multiplyScalar(26).add(this.sun.target.position);
    const a = this._ca || (this._ca = new THREE.Color()), b = this._cb || (this._cb = new THREE.Color());
    a.setRGB(1.0, 0.95, 0.86).lerp(b.setRGB(1.0, 0.64, 0.3), warm);
    a.lerp(b.setRGB(0.45, 0.58, 0.95), k);
    this.sun.color.copy(a);
    this.sun.intensity = lerp(day * 3.6, (1 - day) * 0.55, k);
    this.hemi.color.setRGB(0.62, 0.74, 0.95).lerp(b.setRGB(0.1, 0.13, 0.25), 1 - day);
    this.hemi.groundColor.setRGB(0.4, 0.3, 0.22).lerp(b.setRGB(0.05, 0.05, 0.08), 1 - day);
    this.hemi.intensity = 0.3 + 0.55 * day;
    this.scene.environmentIntensity = 0.15 + 0.5 * day;
    U.day.value = day;
    U.night.value = 1 - day;
    const amb = ss(0, 0.5, day);
    U.ambient.value.setRGB(lerp(0.3, 1, amb), lerp(0.34, 1, amb), lerp(0.5, 1, amb));
    const bgK = 0.45 + 0.55 * day;
    U.bgTop.value.setRGB(0.105 * bgK, 0.113 * bgK, 0.133 * bgK * 1.1);
    U.bgBottom.value.setRGB(0.0125 * bgK, 0.013 * bgK, 0.0175 * bgK * 1.15);
    // 水面高光用的太阳方向与颜色
    SUN_DIR.value.copy(dir);
    SUN_COLOR.value.copy(a).multiplyScalar(Math.min(1.4, this.sun.intensity / 3.6));
  }

  frame() {
    const now = performance.now();
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.25) dt = 0.25;
    if (dt <= 0) dt = 1 / 60;

    if (DEMO) {
      this.demo.frame();
      this.perFrame(this.demo.freeze ? 0 : Math.min(dt, 1 / 15));
    } else {
      const scale = this.ui.state.slow ? 0.25 : 1;
      if (!this.paused) {
        this.acc += dt * scale;
        let n = 0;
        while (this.acc >= STEP && n < MAX_STEPS) { this.step(STEP); this.acc -= STEP; n++; }
        if (this.acc > STEP * MAX_STEPS) this.acc = 0;      // 帧率太低：丢弃模拟时间，避免模拟爆炸
      }
      this.input.update(Math.min(dt, 0.05));
      this.perFrame(dt);
      this.camUpdate(dt);
    }

    // 镜头抖动
    const cam = this.camera;
    this._base.copy(cam.position);
    this.renderer.shadowMap.needsUpdate = true;
    // 倒影镜子跟着镜头的投影主轴走
    const view = cam.view;
    this.water.uFlipX.value = view && view.enabled ? 1 - (2 * view.offsetX) / view.fullWidth : 1;
    // 镜头在水面以下时 ReflectorNode 会跳过倒影渲染；若此时渲染尺寸刚变，倒影贴图会被销毁而不重建。
    // 让镜子法线朝向镜头所在的一侧，它就会照常补渲一帧。
    this.water.reflTarget.rotation.x = cam.position.y < 0.02 ? Math.PI / 2 : -Math.PI / 2;
    this.water.reflTarget.updateMatrixWorld();
    cam.position.x += this.fx.shakeX; cam.position.y += this.fx.shakeY; cam.position.z += this.fx.shakeZ;
    this.post.render();
    cam.position.copy(this._base);

    // 质量缩放：帧率低时降低像素比
    if (!DEMO) {
      this.ftAvg = lerp(this.ftAvg, Math.min(dt, 0.2) * 1000, 0.06);
      this.cool -= dt;
      if (this.cool <= 0) {
        if (this.ftAvg > 26 && this.pixelRatio > 0.6) { this.pixelRatio = Math.max(0.6, this.pixelRatio - 0.25); this.applyPixelRatio(); this.cool = 1.5; }
        else if (this.ftAvg < 15 && this.pixelRatio < this.pixelCap) { this.pixelRatio = Math.min(this.pixelCap, this.pixelRatio + 0.25); this.applyPixelRatio(); this.cool = 3; }
      }
    }
  }
  applyPixelRatio() {
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(innerWidth, innerHeight, false);
  }

  camUpdate(dt) {
    const c = this.controls, cam = this.camera;
    if (this.tween) {
      const tw = this.tween;
      tw.t += dt;
      const k = smooth01(tw.t / tw.dur);
      const r = lerp(tw.from.r, tw.to.r, k), th = lerpAngle(tw.from.th, tw.to.th, k), ph = lerp(tw.from.ph, tw.to.ph, k);
      c.target.set(lerp(tw.from.x, tw.to.x, k), lerp(tw.from.y, tw.to.y, k), lerp(tw.from.z, tw.to.z, k));
      cam.position.set(c.target.x + r * Math.sin(ph) * Math.sin(th), c.target.y + r * Math.cos(ph), c.target.z + r * Math.sin(ph) * Math.cos(th));
      cam.lookAt(c.target);
      if (k >= 1) this.tween = null;
    } else c.update();
    // 目标点始终在箱体内部
    const tg = c.target;
    const cx = clamp(tg.x, -4.5, 4.5), cy = clamp(tg.y, Y_BOT + 0.3, Y_TOP - 0.3), cz = clamp(tg.z, -4.5, 4.5);
    if (cx !== tg.x || cy !== tg.y || cz !== tg.z) {
      cam.position.x += cx - tg.x; cam.position.y += cy - tg.y; cam.position.z += cz - tg.z;
      tg.set(cx, cy, cz);
    }
    this.ui.setZoom(this.fit / cam.position.distanceTo(tg) * 100);
  }

  // ── 回归脚本用的调试接口 ──────────────────────────────────────────────
  exposeDebug() {
    const self = this;
    window.__volc = {
      ready: true,
      get renderer() { return self.renderer; },
      get scene() { return self.scene; },
      camera: this.camera, world: this.world, terrain: this.terrain, water: this.water, lava: this.lava,
      erupt: this.erupt, life: this.life, props: this.props, dragon: this.dragon, fx: this.fx, ui: this.ui,
      get controls() { return self.controls; },
      get demo() { return self.demo; },
      app: this,
      get fit() { return self.fit; },
      setCamera(pos, target) {
        self.tween = null; self.userMoved = true;
        self.camera.position.set(pos[0], pos[1], pos[2]);
        if (self.controls) { self.controls.target.set(target[0], target[1], target[2]); self.controls.update(); }
        self.camera.lookAt(target[0], target[1], target[2]);
      },
      resetCamera() { self.placeDefault(); },
      sim(seconds) { const n = Math.round(seconds / STEP); for (let i = 0; i < n; i++) { self.step(STEP); self.perFrame(STEP); } },
      demoSeek(t) { if (self.demo) { self.demo.seek(t); self.perFrame(0); } return self.demo ? { ...self.demo.stats } : null; },
      hideHud(hide) { document.body.classList.toggle('demo', !!hide); },
      state() {
        return {
          seed: self.seed, webgpu: self.isWebGPU, land: +(self.terrain.landProgress * 100).toFixed(1), landCells: self.terrain.newLandCells,
          huts: self.life.hutsStanding, pressure: +self.erupt.pressure.toFixed(3), active: +self.erupt.active.toFixed(2),
          lavaVol: +self.lava.volume.toFixed(3), lavaTemp: +self.lava.centroid.temp.toFixed(2), steam: +self.lava.steam.toFixed(2),
          best: self.props.best, paused: self.paused, tool: self.ui.state.tool, pr: self.pixelRatio, fps: +(1000 / self.ftAvg).toFixed(1),
          palms: self.life.palms.length, villagers: self.life.villagers.length, pebbles: self.props.pebbles.length,
          simT: +self.simT.toFixed(2), dragon: self.dragon.state, found: self.dragon.found,
          demo: self.demo ? { ...self.demo.stats } : null,
          audio: self.sound.ok,
        };
      },
    };
  }
}

const app = new App();
app.boot().catch((e) => {
  console.error(e);
  try {
    const b = document.getElementById('boot');
    b.classList.add('error');
    b.textContent = '无法启动渲染器：这个浏览器需要 WebGPU 或 WebGL2。';
  } catch (err) { /* 忽略 */ }
});
