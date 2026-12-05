// 喷发：按住蓄压（颤动、烟雾变暗、岩浆室变亮、村民抬头），松开后按压力喷发——喷泉、熔岩弹、火山灰柱、闪光与抖动、熔岩溢流。
import * as THREE from 'three/webgpu';
import { Fn, vec3, float, mix, smoothstep, positionWorld, sin } from 'three/tsl';
import { TANK, REDUCED } from './core.js';
import { U } from './uniforms.js';
import { fbm } from './tsl-noise.js';

const G = 6.2;

export class Erupt {
  constructor(world, ctx) {
    this.ctx = ctx;                 // terrain / lava / water / fx / audio / life
    this.rng = Math.random;
    this.holding = false;
    this.pressure = 0;
    this.active = 0;                // 喷发余势 0..1（村民抬头、熔岩室发亮的依据）
    this.mag = 0;
    this.lavaT = 0; this.lavaRate = 0; this.ashT = 0; this.smokeAcc = 0; this.fountainT = 0;
    this.bombs = [];
    this.trembleT = 0;
    this.world = world;

    // 火山口岩浆池
    const poolMat = new THREE.MeshBasicNodeMaterial({ fog: false });
    const inten = float(1.0).add(U.pressure.mul(2.4)).add(U.eruption.mul(5.5));
    const n = smoothstep(0.3, 0.75, fbm(positionWorld.xz.mul(13.0).add(vec3(U.time.mul(0.05), U.time.mul(-0.04), 0).xy), 41.0, 2).add(0.5));
    poolMat.colorNode = mix(vec3(0.9, 0.24, 0.03), vec3(1.0, 0.74, 0.28), n).mul(inten);
    this.pool = new THREE.Mesh(new THREE.CircleGeometry(0.235, 32), poolMat);
    this.pool.rotation.x = -Math.PI / 2;
    world.add(this.pool);

    this.light = new THREE.PointLight(new THREE.Color(1.0, 0.42, 0.1), 0.6, 4.5, 2);
    world.add(this.light);

    // 熔岩弹
    const bombMat = new THREE.MeshBasicNodeMaterial({ fog: false });
    bombMat.colorNode = vec3(1.0, 0.52, 0.12).mul(3.4);
    this.bombMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), bombMat, 96);
    this.bombMesh.count = 0;
    this.bombMesh.frustumCulled = false;
    world.add(this.bombMesh);
    this._m = new THREE.Matrix4();
    this.place();
  }

  setRandom(rnd) { this.rng = rnd; }
  r(a, b) { return a + (b - a) * this.rng(); }

  place() {
    const V = this.ctx.terrain.V;
    const y = this.ctx.terrain.h(V.x, V.z);
    this.pool.position.set(V.x, y + 0.07, V.z);
    this.light.position.set(V.x, y + 0.55, V.z);
    this.craterY = y;
  }

  reset() {
    this.holding = false; this.pressure = 0; this.active = 0; this.mag = 0;
    this.lavaT = 0; this.ashT = 0; this.smokeAcc = 0; this.fountainT = 0;
    this.bombs.length = 0; this.bombMesh.count = 0;
    this.place();
  }

  start() { this.holding = true; }
  stop() {
    this.holding = false;
    const p = this.pressure;
    this.pressure = 0;
    if (p > 0.06) this.erupt(p);
    else if (p > 0.004) this.fizzle();
  }

  fizzle() {
    const { terrain, fx, audio } = this.ctx;
    const V = terrain.V;
    fx.fountain(V.x, this.craterY + 0.1, V.z, 10, 0.15);
    for (let i = 0; i < 4; i++) fx.smoke(V.x, this.craterY + 0.3, V.z, { dark: 0.5, lit: 0.3 });
    audio.puff();
    this.active = Math.max(this.active, 0.15);
  }

  erupt(p) {
    const { terrain, lava, fx, audio } = this.ctx;
    const V = terrain.V;
    const mag = this.mag = Math.min(1, Math.max(0.08, (p - 0.05) / 0.95));
    const y = this.craterY;
    this.active = 1;
    U.eruption.value = 1;
    // 喷泉、熔岩弹、火山灰柱、闪光、抖动
    this.fountainT = 0.55 + 0.35 * mag;
    this.ashT = 0.9 + 2.6 * mag;
    const nb = Math.round(6 + 16 * mag);
    const gully = terrain.gullyAng;
    const vil = this.ctx.life && this.ctx.life.village;
    const vilAng = vil ? Math.atan2(vil.z - V.z, vil.x - V.x) : null;
    for (let i = 0; i < nb; i++) {
      // 多数朝沟壑一侧（背离村庄）飞，并且不朝村子
      let a = this.rng() < 0.7 ? gully + this.r(-1.3, 1.3) : this.rng() * Math.PI * 2;
      if (vilAng !== null) { for (let k = 0; k < 4 && Math.abs(Math.atan2(Math.sin(a - vilAng), Math.cos(a - vilAng))) < 0.6; k++) a = gully + this.r(-1.3, 1.3); }
      const sp = this.r(3.4, 6.2) * (0.6 + 0.45 * mag);
      const el = this.r(0.9, 1.25);
      this.bombs.push({
        x: V.x, y: y + 0.25, z: V.z,
        vx: Math.cos(a) * Math.cos(el) * sp, vy: Math.sin(el) * sp, vz: Math.sin(a) * Math.cos(el) * sp,
        r: this.r(0.035, 0.065),
      });
    }
    fx.flash(0.22 + 0.4 * mag);
    fx.shake(0.018 + 0.07 * mag);
    // 熔岩溢流：先灌满火山口，再按压力持续流出
    // 火山口只灌到略低于口沿（高于沟壑口的缺口），熔岩只会从缺口溢出
    lava.addLava(V.x, V.z, 0.36 + 0.2 * mag, 1.0);
    // 沟壑源头先放一坨，让熔岩舌尽快出发
    lava.addLava(V.x + Math.cos(gully) * 0.78, V.z + Math.sin(gully) * 0.78, (0.2 + 0.2 * mag) * lava.cellScale, 1.0);
    this.lavaT = 1.2 + 3.8 * mag;
    this.lavaRate = 0.016 + 0.014 * mag;
    audio.boom(mag);
  }

  // 固定步长
  step(dt, time) {
    const { terrain, lava, water, fx, audio, life } = this.ctx;
    const V = terrain.V;
    const y = this.craterY;
    if (this.holding) this.pressure = Math.min(1, this.pressure + dt / 2.2);
    this.trembleT += dt;

    // 熔岩溢流
    if (this.lavaT > 0) {
      this.lavaT -= dt;
      lava.addLava(V.x, V.z, this.lavaRate * dt * 60, 1.0);
    }
    // 喷泉
    if (this.fountainT > 0) {
      this.fountainT -= dt;
      fx.fountain(V.x, y + 0.2, V.z, Math.round(4 + 10 * this.mag), this.mag * (0.4 + this.fountainT));
    }
    // 平时的烟 + 蓄压时变暗变密 + 喷发时的火山灰柱
    const rate = 2.6 + this.pressure * 12 + (this.ashT > 0 ? 26 + 80 * this.mag : 0);
    this.smokeAcc += rate * dt;
    while (this.smokeAcc >= 1) {
      this.smokeAcc -= 1;
      fx.smoke(V.x + this.r(-0.06, 0.06), y + 0.34, V.z + this.r(-0.06, 0.06), {
        dark: Math.min(1, 0.12 + this.pressure * 0.75 + (this.ashT > 0 ? 0.35 : 0)),
        lit: this.ashT > 0 ? 0.85 : this.pressure * 0.4,
      });
    }
    if (this.ashT > 0) this.ashT -= dt;

    // 熔岩弹
    const T = terrain;
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.vy -= G * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      // 玻璃壁
      const lim = TANK - 0.08;
      if (b.x > lim) { b.x = lim; b.vx = -Math.abs(b.vx) * 0.5; audio.clink(); }
      if (b.x < -lim) { b.x = -lim; b.vx = Math.abs(b.vx) * 0.5; audio.clink(); }
      if (b.z > lim) { b.z = lim; b.vz = -Math.abs(b.vz) * 0.5; audio.clink(); }
      if (b.z < -lim) { b.z = -lim; b.vz = Math.abs(b.vz) * 0.5; audio.clink(); }
      if (this.rng() < 0.6) fx.spark(b.x, b.y, b.z, this.r(-0.1, 0.1), this.r(-0.1, 0.1), this.r(-0.1, 0.1), this.r(0.25, 0.5), 3.4, 1.5, 0.3, b.r * 0.9);
      const ground = T.h(b.x, b.z);
      const surf = Math.max(ground, 0);
      if (b.y <= surf + b.r * 0.5) {
        if (ground < 0) {
          // 落海：水花 + 蒸汽
          water.splash(b.x, b.z, 0.02 + b.r * 0.5, 0.16 + b.r);
          fx.splash(b.x, b.z, 0, 0.8 + b.r * 8);
          for (let k = 0; k < 7; k++) fx.steam(b.x, 0.05, b.z, { size: 1.2 });
          lava.addLava(b.x, b.z, 0.22, 0.9);
          audio.plop(0.6 + b.r * 4);
        } else {
          // 落地：焦痕 + 火
          T.scorchAt(b.x, b.z, 0.28, 0.8);
          lava.addLava(b.x, b.z, 0.1, 0.95);
          for (let k = 0; k < 5; k++) fx.fire(b.x, ground + 0.05, b.z, 0.9);
          for (let k = 0; k < 6; k++) fx.ember(b.x, ground + 0.1, b.z);
          if (life) life.igniteNear(b.x, b.z, 0.3);
          audio.thud(0.35);
        }
        this.bombs.splice(i, 1);
      }
    }
    this.active = Math.max(0, this.active - dt / 3.2);
    U.eruption.value = Math.max(0, U.eruption.value - dt * 2.0);
  }

  // 每帧：岩浆池与灯光、熔岩弹矩阵、颤动
  update(dt, time) {
    const pr = this.pressure, act = Math.max(pr, this.active);
    U.pressure.value = pr;
    U.activity.value = Math.max(pr * 0.9, this.active);
    const flick = 0.92 + Math.sin(time * 23) * 0.04 + Math.sin(time * 7.3) * 0.04;
    this.light.intensity = (1.7 + pr * 4.2 + this.active * 7 * this.mag + (this.lavaT > 0 ? 2.0 : 0)) * flick;
    this.pool.scale.setScalar(1 + pr * 0.08 + this.active * 0.05);
    this.pool.position.y = this.craterY + 0.07 + pr * 0.03;

    // 整个微缩景观颤动
    const amp = (pr > 0.01 ? 0.003 + pr * 0.011 : 0) + this.active * 0.004 * this.mag;
    const k = REDUCED ? 0.3 : 1;
    this.world.position.set(Math.sin(this.trembleT * 97) * amp * k, Math.sin(this.trembleT * 131) * amp * 0.6 * k, Math.cos(this.trembleT * 83) * amp * k);

    const n = Math.min(this.bombs.length, 96);
    for (let i = 0; i < n; i++) {
      const b = this.bombs[i];
      this._m.makeScale(b.r, b.r, b.r).setPosition(b.x, b.y, b.z);
      this.bombMesh.setMatrixAt(i, this._m);
    }
    if (n !== this.bombMesh.count) this.bombMesh.count = n;
    if (n) this.bombMesh.instanceMatrix.needsUpdate = true;
  }
}
