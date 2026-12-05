// 道具：卵石（可抓起打水漂）、椰子（漂浮、随风、会烧）、巨石（搬不动，落下有大水花）。
import * as THREE from 'three/webgpu';
import { TANK, makeRng, clamp } from './core.js';

const G = 6.0;
const MAX_PEBBLES = 36, MAX_NUTS = 14, MAX_BOULDERS = 3;

const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardNodeMaterial({ color, roughness, metalness: 0, ...extra });

function lumpy(geo, amount, seed) {
  const p = geo.attributes.position, rng = makeRng(seed);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + (rng.next() - 0.5) * amount;
    // 同一位置的顶点保持一致：按方向哈希
    const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) * 43758.5453;
    const kk = 1 + ((h - Math.floor(h)) - 0.5) * amount;
    v.multiplyScalar(kk);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export class Props {
  constructor(world, ctx) {
    this.world = world;
    this.ctx = ctx;               // terrain / water / fx / audio / ui / lava
    this.rng = Math.random;
    this.pebbles = []; this.nuts = []; this.boulders = [];
    this.best = 0;
    this.held = null;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._e = new THREE.Euler();
    this._c = new THREE.Color();

    const pebGeo = lumpy(new THREE.IcosahedronGeometry(1, 1), 0.35, 3);
    this.pebMesh = new THREE.InstancedMesh(pebGeo, std(0xffffff, 0.75), MAX_PEBBLES);
    const nutGeo = new THREE.SphereGeometry(1, 12, 10);
    nutGeo.scale(1, 0.9, 1.05);
    this.nutMesh = new THREE.InstancedMesh(nutGeo, std(0x6a4420, 0.8), MAX_NUTS);
    this.boulderMesh = new THREE.InstancedMesh(lumpy(new THREE.IcosahedronGeometry(1, 2), 0.3, 9), std(0x6f6a63, 0.92), MAX_BOULDERS);
    for (const m of [this.pebMesh, this.nutMesh, this.boulderMesh]) {
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
      world.add(m);
    }
  }
  setRandom(rnd) { this.rng = rnd; }
  r(a, b) { return a + (b - a) * this.rng(); }

  reset() {
    this.pebbles.length = 0; this.nuts.length = 0; this.boulders.length = 0;
    this.held = null;
    const T = this.ctx.terrain;
    let tries = 0;
    while (this.pebbles.length < 26 && tries++ < 3000) {
      const a = this.r(0, 6.283), r = this.r(2.5, 3.1);
      const x = Math.cos(a) * r, z = Math.sin(a) * r, h = T.h(x, z);
      if (h < 0.03 || h > 0.11 || T.flat(x, z) < 0.88) continue;
      this._addPebble(x, z, true);
    }
    for (let i = 0; i < 3; i++) {
      const a = this.r(0, 6.283), r = this.r(3.6, 4.4);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const n = this._addNut(x, z);
      if (n) { n.state = 'float'; n.y = -0.02; }
    }
    this.sync();
  }

  _addPebble(x, z, resting = false) {
    if (this.pebbles.length >= MAX_PEBBLES) return null;
    const T = this.ctx.terrain;
    const r0 = this.r(0.032, 0.055);
    const p = { type: 'pebble', x, y: resting ? T.h(x, z) + r0 * 0.6 : 2.9, z, vx: 0, vy: 0, vz: 0, r: r0,
      state: resting ? 'rest' : 'fly', rx: this.r(0, 6), ry: this.r(0, 6), rz: this.r(0, 6), sx: this.r(2, 5), sy: this.r(2, 5),
      skips: 0, tone: this.r(0, 1), settle: 0 };
    this.pebbles.push(p);
    return p;
  }
  _addNut(x, z) {
    if (this.nuts.length >= MAX_NUTS) return null;
    const n = { type: 'coconut', x, y: 2.9, z, vx: 0, vy: 0, vz: 0, r: 0.062, state: 'fly', rx: this.r(0, 6), rz: this.r(0, 6), sx: this.r(2, 5), sz: this.r(2, 5), burnT: 0, acc: 0 };
    this.nuts.push(n);
    return n;
  }
  _addBoulder(x, z) {
    if (this.boulders.length >= MAX_BOULDERS) this.boulders.shift();   // 最多同时三块
    const b = { type: 'boulder', x, y: 2.9, z, vx: 0, vy: 0, vz: 0, r: 0.4, state: 'fly', rx: this.r(0, 6), rz: this.r(0, 6), sx: 0.6, sz: 0.5 };
    this.boulders.push(b);
    return b;
  }

  // “投放”：在光标上方（不在水面上就放到岛前的海面）生成
  spawn(type, x, z) {
    const T = this.ctx.terrain;
    if (x === undefined || T.h(x, z) > -0.05 || Math.abs(x) > 4.6 || Math.abs(z) > 4.6) { x = 1.3; z = 3.6; }
    let it;
    if (type === 'pebble') it = this._addPebble(x, z);
    else if (type === 'coconut') it = this._addNut(x, z);
    else it = this._addBoulder(x, z);
    this.ctx.audio.pick();
    return it;
  }

  all() { return [...this.pebbles, ...this.nuts]; }

  // 拾取：离射线最近的可抓物（卵石 / 椰子）
  pick(ray, maxDist = 0.09) {
    let best = null, bd = Infinity;
    const v = this._p;
    for (const it of this.all()) {
      if (it.state === 'burning') continue;
      v.set(it.x, it.y, it.z).sub(ray.origin);
      const t = v.dot(ray.direction);
      if (t < 0) continue;
      const d = Math.sqrt(Math.max(0, v.lengthSq() - t * t));
      if (d < maxDist + it.r && t < bd) { bd = t; best = it; }
    }
    return best;
  }
  grab(it) { it.state = 'held'; it.skips = 0; this.held = it; this.ctx.audio.pick(); }
  carryTo(x, z, dt) {
    const it = this.held;
    if (!it) return;
    const T = this.ctx.terrain;
    const lim = TANK - 0.1;
    x = clamp(x, -lim, lim); z = clamp(z, -lim, lim);
    const ty = Math.max(T.h(x, z), 0) + 0.2;
    const k = Math.min(1, dt * 26);
    it.vx = (x - it.x) / Math.max(dt, 1e-4) * k; it.vz = (z - it.z) / Math.max(dt, 1e-4) * k;
    it.x += (x - it.x) * k; it.z += (z - it.z) * k;
    it.y += (ty - it.y) * k;
  }
  throwHeld(vx, vy, vz) {
    const it = this.held;
    if (!it) return;
    const sp = Math.hypot(vx, vz);
    const sc = sp > 7 ? 7 / sp : 1;
    it.vx = vx * sc; it.vz = vz * sc;
    it.vy = clamp(vy, -1, 2.5) + Math.min(1.2, sp * 0.09) + 0.1;
    it.state = 'fly'; it.settle = 0;
    this.held = null;
    this.ctx.audio.whoosh(0.25);
  }
  dropHeld() {
    const it = this.held;
    if (!it) return;
    it.state = 'fly'; it.vx = it.vy = it.vz = 0; it.settle = 0;
    this.held = null;
  }

  _remove(arr, it) { const i = arr.indexOf(it); if (i >= 0) arr.splice(i, 1); }

  step(dt) {
    const { terrain: T, water, fx, audio, ui, lava } = this.ctx;
    const wind = this.ctx.getWind ? this.ctx.getWind() : { x: 0, z: 0 };
    for (const arr of [this.pebbles, this.nuts, this.boulders]) {
      for (let i = arr.length - 1; i >= 0; i--) {
        const it = arr[i];
        if (it.state === 'rest' || it.state === 'held') continue;
        if (it.state === 'burning') {
          it.burnT -= dt;
          if (it.burnT <= 0) this._remove(arr, it);
          continue;
        }
        if (it.state === 'float') {
          // 椰子：随浪起伏，被风和浪推着走
          const wh = water.waveHeight(it.x, it.z);
          it.vy += ((wh - it.r * 0.3) - it.y) * 28 * dt - it.vy * 5 * dt;
          it.y += it.vy * dt;
          it.vx += (wind.x * 0.9 - it.vx) * Math.min(1, dt * 0.9);
          it.vz += (wind.z * 0.9 - it.vz) * Math.min(1, dt * 0.9);
          it.x += it.vx * dt; it.z += it.vz * dt; it.rx += dt * 0.8;
          const g = T.h(it.x, it.z);
          if (g > -it.r * 0.8) { it.state = 'rest'; it.y = g + it.r * 0.7; it.vx = it.vz = 0; }
        } else if (it.state === 'sunk') {
          it.vy += (-0.5 - it.vy) * Math.min(1, dt * 4);
          it.vx *= 1 - Math.min(1, dt * 3); it.vz *= 1 - Math.min(1, dt * 3);
          it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
          const g = T.h(it.x, it.z);
          if (it.y - it.r * 0.7 <= g) { it.state = 'rest'; it.y = g + it.r * 0.7; }
        } else if (it.state === 'fly') {
          it.vy -= G * dt;
          it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
          it.rx += it.sx * dt; it.rz += it.sz * dt;
          // 玻璃壁
          const lim = TANK - 0.06 - it.r;
          let clink = false;
          if (it.x > lim) { it.x = lim; it.vx = -Math.abs(it.vx) * 0.55; clink = true; }
          if (it.x < -lim) { it.x = -lim; it.vx = Math.abs(it.vx) * 0.55; clink = true; }
          if (it.z > lim) { it.z = lim; it.vz = -Math.abs(it.vz) * 0.55; clink = true; }
          if (it.z < -lim) { it.z = -lim; it.vz = Math.abs(it.vz) * 0.55; clink = true; }
          if (clink) audio.clink(it.type === 'pebble' ? 1 : 0.4);
          const g = T.h(it.x, it.z);
          const overWater = g < 0;
          const surf = overWater ? Math.max(water.waveHeight(it.x, it.z), g + it.r) : g;
          if (it.y - it.r * 0.7 <= surf) {
            const vh = Math.hypot(it.vx, it.vz), up = -it.vy;
            const skim = it.type === 'pebble' && overWater && vh > 1.2 && up < 0.62 * vh && it.skips < 9 && it.y - it.r * 0.7 > g + 0.01;
            if (skim) {
              // 打水漂
              it.skips++;
              it.vy = Math.max(0.42, up * 0.55);
              const dec = 0.8 - it.skips * 0.004;
              it.vx *= dec; it.vz *= dec;
              it.y = surf + it.r * 0.7;
              water.splash(it.x, it.z, 0.006 + vh * 0.003, 0.1 + it.r * 1.6);
              fx.splash(it.x, it.z, 0, 0.22 + vh * 0.07);
              audio.skim(it.skips);
              ui.popup(it.x, it.y, it.z, '×' + it.skips);
            } else {
              // 扑通 / 砰
              const size = it.type === 'boulder' ? 6 : it.type === 'coconut' ? 1.3 : 0.6 + Math.min(1.5, vh * 0.25);
              if (overWater) {
                water.splash(it.x, it.z, 0.012 * size, 0.12 + it.r * 1.8);
                fx.splash(it.x, it.z, 0, size);
                audio.plop(size);
              } else {
                for (let k = 0; k < 3; k++) fx.smokeWisp(it.x + this.r(-0.08, 0.08), surf + 0.02, it.z + this.r(-0.08, 0.08), 0.7 + size * 0.12, 0.2);
                audio.thud(size * 0.25);
              }
              if (it.type === 'boulder') { fx.shake(0.02); fx.splash(it.x, it.z, 0, size * 0.8); audio.thud(1.2); }
              if (it.skips > 0) this._endSkim(it.skips);
              it.skips = 0;
              it.vx *= 0.2; it.vz *= 0.2; it.vy = 0;
              it.state = it.type === 'coconut' && overWater ? 'float' : 'sunk';
              if (it.type === 'coconut' && overWater) it.vy = 0.5;
            }
          }
        }
        // 碰到热熔岩：椰子烧起来
        if (it.type === 'coconut' && it.state !== 'burning' && lava.tempAt(it.x, it.z, it.r + 0.06) > 0.4) {
          it.state = 'burning'; it.burnT = 2.0; it.acc = 0;
          audio.whoosh(0.5);
        }
      }
    }
  }

  _endSkim(n) {
    if (n > this.best) {
      this.best = n;
      this.ctx.ui.setBest(n);
      this.ctx.ui.toast(`最佳打水漂 ×${n}！`, 'gold');
      this.ctx.audio.bestSkim();
    }
  }

  update(dt) {
    const fx = this.ctx.fx;
    for (const it of this.nuts) {
      if (it.state !== 'burning') continue;
      it.acc += dt * 30;
      while (it.acc >= 1) { it.acc -= 1; fx.fire(it.x, it.y + 0.03, it.z, 0.55); if (Math.random() < 0.2) fx.smokeWisp(it.x, it.y + 0.1, it.z, 0.6, 0.7); }
    }
    this.sync();
  }

  sync() {
    const put = (mesh, arr, i, it, sc, squash) => {
      this._e.set(it.rx, it.ry || 0, it.rz, 'XYZ');
      this._q.setFromEuler(this._e);
      let s = sc;
      if (it.state === 'burning') s *= Math.max(0.05, it.burnT / 2);
      this._s.set(s * (squash ? 0.92 : 1), s * (squash ? 0.7 : 1), s * (squash ? 1.0 : 1.0));
      this._p.set(it.x, it.y, it.z);
      this._m.compose(this._p, this._q, this._s);
      mesh.setMatrixAt(i, this._m);
    };
    this.pebbles.forEach((it, i) => {
      put(this.pebMesh, this.pebbles, i, it, it.r, true);
      const t = it.tone;
      this._c.setRGB(0.5 + t * 0.3, 0.47 + t * 0.24, 0.42 + t * 0.2);
      if (it.state === 'burning') this._c.setRGB(0.05, 0.04, 0.04);
      this.pebMesh.setColorAt(i, this._c);
    });
    this.nuts.forEach((it, i) => {
      put(this.nutMesh, this.nuts, i, it, it.r, false);
      this._c.setHex(it.state === 'burning' ? 0x1a0f08 : 0x6a4420);
      this.nutMesh.setColorAt(i, this._c);
    });
    this.boulders.forEach((it, i) => put(this.boulderMesh, this.boulders, i, it, it.r, false));
    this.pebMesh.count = this.pebbles.length; this.nutMesh.count = this.nuts.length; this.boulderMesh.count = this.boulders.length;
    this.pebMesh.instanceMatrix.needsUpdate = true; this.nutMesh.instanceMatrix.needsUpdate = true; this.boulderMesh.instanceMatrix.needsUpdate = true;
    if (this.pebMesh.instanceColor) this.pebMesh.instanceColor.needsUpdate = true;
    if (this.nutMesh.instanceColor) this.nutMesh.instanceColor.needsUpdate = true;
  }
}
