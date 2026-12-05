// 粒子：实例化的始终朝向镜头的四边形，从花椰菜图集取样。两个池：普通混合（烟/蒸汽/水滴/雨丝）、叠加发光（火/熔岩/烟花）。
import * as THREE from 'three/webgpu';
import { Fn, attribute, texture, uv, vec2, vec4, positionLocal, cameraViewMatrix, cameraProjectionMatrix } from 'three/tsl';
import { makeSmokeAtlas, CELL_DROP, CELL_STREAK, CELL_GLOW, CELL_SPARK } from './textures.js';
import { clamp, REDUCED } from './core.js';

function makeBillboardMaterial(atlas, additive) {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true, depthWrite: false, fog: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const aOff = attribute('aOff', 'vec3');
  const aSR = attribute('aSR', 'vec4');       // x、y 缩放，旋转，图集格号
  const aCol = attribute('aCol', 'vec4');
  mat.vertexNode = Fn(() => {
    const c = aSR.z.cos(), s = aSR.z.sin();
    const p = positionLocal.xy;
    const rp = vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c))).mul(aSR.xy);
    const mv = cameraViewMatrix.mul(vec4(aOff, 1.0));
    return cameraProjectionMatrix.mul(vec4(mv.xy.add(rp), mv.z, mv.w));
  })();
  const cu = aSR.w.mod(4.0).mul(0.25);
  const cv = aSR.w.greaterThan(3.5).select(0.0, 0.5);
  const tex = texture(atlas, uv().mul(vec2(0.25, 0.5)).add(vec2(cu, cv)));
  mat.colorNode = tex.rgb.mul(aCol.rgb);
  mat.opacityNode = tex.a.mul(aCol.a);
  return mat;
}

class Pool {
  constructor(cap, atlas, additive, world) {
    this.cap = cap;
    this.n = 0;
    this.cursor = 0;
    this.hits = [];                            // 雨滴落点 { x, z, power }
    const F = () => new Float32Array(cap);
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'age', 'life', 's0', 's1', 'tc', 'rot', 'rv', 'cr', 'cg', 'cb',
      'tr', 'tg', 'tb', 'rampH', 'a0', 'grav', 'drag', 'wind', 'y0', 'fadeIn', 'floor']) this[k] = F();
    this.cell = new Uint8Array(cap);
    this.isRain = new Uint8Array(cap);

    const geo = new THREE.PlaneGeometry(1, 1);
    this.aOff = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aSR = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aOff', this.aOff);
    geo.setAttribute('aSR', this.aSR);
    geo.setAttribute('aCol', this.aCol);
    this.mesh = new THREE.InstancedMesh(geo, makeBillboardMaterial(atlas, additive), cap);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.renderOrder = additive ? 22 : 20;
    world.add(this.mesh);
    this.additive = additive;
    this.orderArr = new Array(cap).fill(0);
    this.depth = new Float32Array(cap);
  }

  spawn(o) {
    let i;
    if (this.n < this.cap) i = this.n++;
    else i = this.cursor++ % this.cap;
    const r = Math.random;
    this.x[i] = o.x; this.y[i] = o.y; this.z[i] = o.z;
    this.vx[i] = o.vx || 0; this.vy[i] = o.vy || 0; this.vz[i] = o.vz || 0;
    this.age[i] = 0; this.life[i] = o.life || 2;
    this.s0[i] = o.s0 ?? 0.1; this.s1[i] = o.s1 ?? 0.2; this.tc[i] = o.tc || 1;
    this.rot[i] = r() * 6.283; this.rv[i] = (r() - 0.5) * (o.rv ?? 0.5);
    this.cr[i] = o.r ?? 1; this.cg[i] = o.g ?? 1; this.cb[i] = o.b ?? 1;
    this.tr[i] = o.tr ?? o.r ?? 1; this.tg[i] = o.tg ?? o.g ?? 1; this.tb[i] = o.tb ?? o.b ?? 1;
    this.rampH[i] = o.rampH || 0;
    this.a0[i] = o.a ?? 0.6;
    this.grav[i] = o.grav ?? 0; this.drag[i] = o.drag ?? 0; this.wind[i] = o.wind ?? 0;
    this.y0[i] = o.y;
    this.fadeIn[i] = o.fadeIn ?? 0.15;
    this.cell[i] = o.cell ?? 0;
    this.isRain[i] = o.rain ? 1 : 0;
    this.floor[i] = o.floor ?? -1e9;
    return i;
  }

  update(dt, windX, windZ, aspect) {
    const { x, y, z, vx, vy, vz, age, life, grav, drag, wind, y0, isRain, floor } = this;
    let i = 0;
    while (i < this.n) {          // _kill 会交换删除，边界每次重新读
      age[i] += dt;
      if (age[i] >= life[i]) { this._kill(i); continue; }
      const k = 1 - Math.exp(-drag[i] * dt);
      // 高度越高，受风弯曲越明显
      const wf = wind[i] * (1 + Math.max(0, y[i] - y0[i]) * 1.6);
      vx[i] += (windX * wf - vx[i]) * k;
      vz[i] += (windZ * wf - vz[i]) * k;
      vy[i] -= grav[i] * dt;
      vy[i] *= 1 - k * 0.35;
      x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt;
      this.rot[i] += this.rv[i] * dt;
      if (isRain[i] && y[i] <= floor[i]) { this.hits.push(x[i], z[i]); this._kill(i); continue; }
      i++;
    }
  }

  _kill(i) {
    const last = --this.n;
    if (i !== last) {
      for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'age', 'life', 's0', 's1', 'tc', 'rot', 'rv', 'cr', 'cg', 'cb',
        'tr', 'tg', 'tb', 'rampH', 'a0', 'grav', 'drag', 'wind', 'y0', 'fadeIn', 'floor']) this[k][i] = this[k][last];
      this.cell[i] = this.cell[last];
      this.isRain[i] = this.isRain[last];
    }
  }

  clear() { this.n = 0; this.mesh.count = 0; this.hits.length = 0; }

  upload(camera) {
    const n = this.n;
    if (n === 0) { this.mesh.count = 0; return; }
    const e = camera.matrixWorld.elements;
    const fx = -e[8], fy = -e[9], fz = -e[10];      // 镜头朝向：越远值越大
    const { x, y, z, age, life, s0, s1, tc, rot, cr, cg, cb, tr, tg, tb, rampH, a0, fadeIn, cell } = this;
    const depth = this.depth;
    const order = this.orderArr;
    for (let i = 0; i < n; i++) { order[i] = i; depth[i] = x[i] * fx + y[i] * fy + z[i] * fz; }
    if (this.additive === false) {
      // 普通混合的粒子从远到近绘制（叠加发光与顺序无关）
      order.length = n;
      order.sort((a, b) => depth[b] - depth[a]);
    }
    const o = this.aOff.array, sr = this.aSR.array, c = this.aCol.array;
    for (let k = 0; k < n; k++) {
      const i = order[k];
      const t = age[i];
      const grow = 1 - Math.exp(-t / tc[i]);
      const size = s0[i] + (s1[i] - s0[i]) * grow;
      const fi = Math.min(1, t / fadeIn[i]);
      const fo = 1 - smooth01((t - life[i] * 0.55) / (life[i] * 0.45));
      const a = a0[i] * fi * fo;
      const hgt = rampH[i] > 0 ? Math.min(1, Math.max(0, (y[i] - this.y0[i]) / rampH[i])) : 0;
      o[k * 3] = x[i]; o[k * 3 + 1] = y[i]; o[k * 3 + 2] = z[i];
      const sx = this.isRain[i] ? size * 0.08 : size;
      sr[k * 4] = sx; sr[k * 4 + 1] = size; sr[k * 4 + 2] = rot[i]; sr[k * 4 + 3] = cell[i];
      c[k * 4] = cr[i] + (tr[i] - cr[i]) * hgt;
      c[k * 4 + 1] = cg[i] + (tg[i] - cg[i]) * hgt;
      c[k * 4 + 2] = cb[i] + (tb[i] - cb[i]) * hgt;
      c[k * 4 + 3] = a;
    }
    this.aOff.needsUpdate = true; this.aSR.needsUpdate = true; this.aCol.needsUpdate = true;
    this.mesh.count = n;
  }
}
const smooth01 = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

export class FX {
  constructor(world, q, flashEl) {
    this.atlas = makeSmokeAtlas();
    this.puff = new Pool(q.puffCap, this.atlas, false, world);
    this.glow = new Pool(q.glowCap, this.atlas, true, world);
    this.flashEl = flashEl;
    this.flashV = 0;
    this.shakeV = 0;
    this.shakeX = 0; this.shakeY = 0; this.shakeZ = 0;
    this.rnd = Math.random;
    this.rockets = [];
    this.time = 0;
    this._buildCloud(world);
  }

  setRandom(rnd) { this.rnd = rnd; }
  r(a, b) { return a + (b - a) * this.rnd(); }
  pick(arr) { return arr[(this.rnd() * arr.length) | 0]; }

  // ── 雨云：固定的一小簇烟团 ────────────────────────────────────────────
  _buildCloud(world) {
    const cap = 7;
    const geo = new THREE.PlaneGeometry(1, 1);
    this.cloudOff = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.cloudSR = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.cloudCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    geo.setAttribute('aOff', this.cloudOff); geo.setAttribute('aSR', this.cloudSR); geo.setAttribute('aCol', this.cloudCol);
    const mesh = new THREE.InstancedMesh(geo, makeBillboardMaterial(this.atlas, false), cap);
    mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 21;
    world.add(mesh);
    this.cloud = mesh;
    const layout = [[0, 0, 0, 0.75], [0.38, 0.04, 0.1, 0.55], [-0.36, 0.02, -0.08, 0.58], [0.12, 0.12, -0.22, 0.5], [-0.14, 0.1, 0.24, 0.5], [0.05, -0.1, 0.05, 0.6], [-0.55, -0.04, 0.1, 0.42]];
    this.cloudLayout = layout;
  }
  setCloud(x, y, z, visible, windX = 0, windZ = 0) {
    this.cloud.count = visible ? this.cloudLayout.length : 0;
    if (!visible) return;
    const o = this.cloudOff.array, sr = this.cloudSR.array, c = this.cloudCol.array;
    const t = performance.now() * 0.001;
    this.cloudLayout.forEach(([dx, dy, dz, s], i) => {
      const sway = Math.sin(t * 0.9 + i) * 0.02;
      o[i * 3] = x + dx + windX * 0.25 + sway; o[i * 3 + 1] = y + dy; o[i * 3 + 2] = z + dz + windZ * 0.25;
      sr[i * 4] = s * 1.25; sr[i * 4 + 1] = s * 0.9; sr[i * 4 + 2] = 0; sr[i * 4 + 3] = i % 4;
      const g = 0.72 - dy * 1.2;
      c[i * 4] = g; c[i * 4 + 1] = g + 0.02; c[i * 4 + 2] = g + 0.05; c[i * 4 + 3] = 0.86;
    });
    this.cloudOff.needsUpdate = true; this.cloudSR.needsUpdate = true; this.cloudCol.needsUpdate = true;
  }

  // ── 各种发射器 ────────────────────────────────────────────────────────
  smoke(x, y, z, o = {}) {
    const dark = o.dark ?? 0;          // 0 浅灰 → 1 近黑
    const g = this.r(0.5, 0.66) * (1 - dark * 0.72);
    const lit = o.lit ?? 0;
    this.puff.spawn({
      x: x + this.r(-0.16, 0.16), y: y + this.r(-0.04, 0.1), z: z + this.r(-0.16, 0.16),
      vx: this.r(-0.14, 0.14), vy: this.r(0.26, 0.46), vz: this.r(-0.14, 0.14),
      life: this.r(3.6, 5.8), s0: this.r(0.09, 0.16), s1: this.r(0.5, 0.88), tc: this.r(1.2, 1.8),
      r: g + lit * (1.7 - g), g: g * 0.95 + lit * (0.62 - g * 0.95), b: g * 0.95 + lit * (0.16 - g * 0.95),
      tr: g, tg: g, tb: g + 0.02, rampH: lit > 0 ? 1.0 : 0,
      a: 0.27 + dark * 0.18, grav: -0.03, drag: 0.5, wind: 1.0, rv: 0.6,
      cell: (this.rnd() * 4) | 0, fadeIn: 0.4,
    });
  }

  steam(x, y, z, o = {}) {
    const s = o.size ?? 1;
    this.puff.spawn({
      x: x + this.r(-0.06, 0.06) * s, y, z: z + this.r(-0.06, 0.06) * s,
      vx: this.r(-0.16, 0.16) * s, vy: this.r(0.42, 0.72) * s, vz: this.r(-0.16, 0.16) * s,
      life: this.r(2.6, 4.2), s0: this.r(0.09, 0.15) * s, s1: this.r(0.55, 0.9) * s, tc: this.r(0.7, 1.1),
      r: 0.9, g: 0.94, b: 0.97, a: 0.4, grav: -0.02, drag: 1.4, wind: 1.3, rv: 0.5,
      cell: (this.rnd() * 4) | 0, fadeIn: 0.12,
    });
  }

  steamBurst(x, z, y = 0) {
    for (let i = 0; i < 30; i++) {
      const a = this.rnd() * 6.283, d = this.r(0, 0.3);
      const s = this.r(0.9, 1.7);
      this.puff.spawn({
        x: x + Math.cos(a) * d, y: y + this.r(0, 0.12), z: z + Math.sin(a) * d,
        vx: Math.cos(a) * this.r(0.15, 0.6), vy: this.r(0.8, 1.5), vz: Math.sin(a) * this.r(0.15, 0.6),
        life: this.r(3.2, 5.2), s0: 0.2 * s, s1: this.r(1.0, 1.7) * s, tc: this.r(0.8, 1.3),
        r: 0.93, g: 0.96, b: 0.98, a: 0.56, grav: -0.03, drag: 1.5, wind: 1.4, rv: 0.5,
        cell: (this.rnd() * 4) | 0, fadeIn: 0.1,
      });
    }
  }

  fire(x, y, z, scale = 1) {
    this.glow.spawn({
      x: x + this.r(-0.05, 0.05) * scale, y, z: z + this.r(-0.05, 0.05) * scale,
      vx: this.r(-0.12, 0.12), vy: this.r(0.35, 0.75), vz: this.r(-0.12, 0.12),
      life: this.r(0.35, 0.6), s0: this.r(0.1, 0.16) * scale, s1: 0.02, tc: 0.4,
      r: 1.5, g: 0.5, b: 0.06, a: 0.75, grav: -0.4, drag: 1.5, cell: CELL_GLOW, fadeIn: 0.04,
    });
    this.glow.spawn({
      x: x + this.r(-0.04, 0.04) * scale, y: y + 0.01, z: z + this.r(-0.04, 0.04) * scale,
      vx: this.r(-0.08, 0.08), vy: this.r(0.3, 0.6), vz: this.r(-0.08, 0.08),
      life: this.r(0.22, 0.4), s0: this.r(0.045, 0.07) * scale, s1: 0.012, tc: 0.3,
      r: 2.4, g: 1.7, b: 0.5, a: 0.9, grav: -0.3, drag: 1.5, cell: CELL_SPARK, fadeIn: 0.03,
    });
  }

  smokeWisp(x, y, z, scale = 1, dark = 0.3) {
    this.puff.spawn({
      x: x + this.r(-0.06, 0.06), y, z: z + this.r(-0.06, 0.06),
      vx: this.r(-0.08, 0.08), vy: this.r(0.3, 0.55), vz: this.r(-0.08, 0.08),
      life: this.r(1.8, 3.2), s0: 0.08 * scale, s1: this.r(0.4, 0.6) * scale, tc: 0.9,
      r: 0.2 * (1 - dark * 0.5), g: 0.19 * (1 - dark * 0.5), b: 0.18 * (1 - dark * 0.5),
      a: 0.4, grav: -0.05, drag: 0.9, wind: 1.1, rv: 0.8, cell: (this.rnd() * 4) | 0, fadeIn: 0.2,
    });
  }

  splash(x, z, y, size = 1) {
    const n = Math.round(6 + 10 * size);
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.283, sp = this.r(0.15, 0.75) * size;
      this.puff.spawn({
        x, y: y + 0.02, z,
        vx: Math.cos(a) * sp, vy: this.r(1.0, 2.6) * Math.sqrt(size), vz: Math.sin(a) * sp,
        life: this.r(0.4, 0.85), s0: this.r(0.022, 0.045) * Math.sqrt(size), s1: this.r(0.014, 0.03) * Math.sqrt(size), tc: 1,
        r: 0.78, g: 0.93, b: 0.97, a: 0.85, grav: 6.5, drag: 0.2, cell: CELL_DROP, fadeIn: 0.02, rv: 0,
      });
    }
  }

  fountain(x, y, z, n, power) {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.283, h = this.r(0, 1.1) * (0.4 + power);
      const up = this.r(2.0, 4.4) * (0.55 + power * 0.6);
      const s = this.r(0.035, 0.085);
      this.glow.spawn({
        x: x + this.r(-0.08, 0.08), y, z: z + this.r(-0.08, 0.08),
        vx: Math.cos(a) * h, vy: up, vz: Math.sin(a) * h,
        life: this.r(1.1, 1.8), s0: s, s1: s * 0.35, tc: 1.5,
        r: 4.2, g: 1.9, b: 0.4, a: 0.95, grav: 6.2, drag: 0.05, cell: this.rnd() < 0.5 ? CELL_SPARK : CELL_GLOW, fadeIn: 0.02, rv: 0,
      });
    }
  }

  spark(x, y, z, vx, vy, vz, life = 0.6, r = 3, g = 1.4, b = 0.3, size = 0.05) {
    this.glow.spawn({ x, y, z, vx, vy, vz, life, s0: size, s1: size * 0.3, tc: 1, r, g, b, a: 0.9, grav: 6.2, drag: 0.05, cell: CELL_SPARK, fadeIn: 0.02, rv: 0 });
  }

  ember(x, y, z) {
    this.glow.spawn({
      x, y, z, vx: this.r(-0.5, 0.5), vy: this.r(0.8, 2.2), vz: this.r(-0.5, 0.5),
      life: this.r(0.8, 1.6), s0: 0.025, s1: 0.008, tc: 1, r: 3.2, g: 1.2, b: 0.25, a: 0.9,
      grav: 3.5, drag: 0.6, wind: 0.6, cell: CELL_SPARK, fadeIn: 0.02, rv: 0,
    });
  }

  rain(x, y, z, floorY) {
    this.puff.spawn({
      x, y, z, vx: 0, vy: -5.2, vz: 0, life: (y - floorY) / 5.2 + 0.05,
      s0: 0.3, s1: 0.3, tc: 1, r: 0.78, g: 0.9, b: 0.96, a: 0.42, cell: CELL_STREAK, fadeIn: 0.02, rv: 0, rain: true, floor: floorY,
    });
  }

  snore(x, y, z, dx = 0, dz = 1) {
    this.puff.spawn({
      x, y, z, vx: dx * 0.12, vy: 0.1, vz: dz * 0.12,
      life: 1.7, s0: 0.035, s1: 0.15, tc: 1.4, r: 0.82, g: 0.8, b: 0.84, a: 0.5, grav: -0.02, drag: 1.0, wind: 0.3, rv: 0.8, cell: 1, fadeIn: 0.2,
    });
  }

  dragonFlame(x, y, z, dx, dy, dz) {
    for (let i = 0; i < 26; i++) {
      const s = this.r(0.05, 0.1);
      this.glow.spawn({
        x, y, z, vx: dx * this.r(0.8, 2.2) + this.r(-0.3, 0.3), vy: dy * this.r(0.6, 1.6) + this.r(-0.1, 0.35), vz: dz * this.r(0.8, 2.2) + this.r(-0.3, 0.3),
        life: this.r(0.35, 0.7), s0: s, s1: s * 0.4, tc: 0.5, r: 3.4, g: 1.5, b: 0.35, a: 0.9, grav: -0.4, drag: 1.8, cell: CELL_GLOW, fadeIn: 0.03, rv: 0,
      });
    }
    for (let i = 0; i < 6; i++) this.smokeWisp(x + dx * 0.4, y + 0.1, z + dz * 0.4, 0.8, 0.5);
  }

  // 烟花：一枚升空后炸开
  firework(x, y, z, color) {
    const [r, g, b] = color || this.pick([[1.0, 0.55, 0.15], [1.0, 0.85, 0.3], [0.4, 0.9, 1.0], [1.0, 0.45, 0.7], [0.6, 1.0, 0.5], [0.95, 0.95, 1.0]]);
    const n = 84;
    for (let i = 0; i < n; i++) {
      const u = this.rnd() * 2 - 1, a = this.rnd() * 6.283, q = Math.sqrt(1 - u * u);
      const sp = this.r(2.4, 3.7);
      this.glow.spawn({
        x, y, z, vx: q * Math.cos(a) * sp, vy: u * sp, vz: q * Math.sin(a) * sp,
        life: this.r(1.5, 2.3), s0: 0.17, s1: 0.02, tc: 1.7, r: r * 3.0, g: g * 3.0, b: b * 3.0, a: 1,
        grav: 1.4, drag: 1.1, wind: 0.3, cell: CELL_GLOW, fadeIn: 0.02, rv: 0,
      });
    }
    this.glow.spawn({ x, y, z, life: 0.25, s0: 0.05, s1: 0.9, tc: 0.2, r: 3, g: 2.6, b: 2.2, a: 1, cell: CELL_GLOW, fadeIn: 0.01, rv: 0 });
  }
  fireworkRocket(x, z, targetY, color, delay) {
    // 火箭拖着尾迹升到 targetY 再炸
    const startX = x, startZ = z;
    const t0 = this.time + delay;
    this.rockets.push({ x: startX, z: startZ, y: Y_ROCKET, targetY, color, t0, done: false });
  }

  flash(v) { this.flashV = Math.min(1, this.flashV + v); }
  shake(v) { this.shakeV = Math.min(0.25, this.shakeV + v * (REDUCED ? 0.3 : 1)); }

  update(dt, camera, wind) {
    this.time = (this.time || 0) + dt;
    this.puff.update(dt, wind.x, wind.z);
    this.glow.update(dt, wind.x * 0.3, wind.z * 0.3);
    // 火箭
    if (this.rockets) {
      for (const r of this.rockets) {
        const t = this.time - r.t0;
        if (t < 0 || r.done) continue;
        if (t >= 1.1) {
          r.done = true;
          this.firework(r.x, r.targetY, r.z, r.color);
        } else {
          const y = Y_ROCKET + (r.targetY - Y_ROCKET) * (t / 1.1);
          this.glow.spawn({ x: r.x, y, z: r.z, vx: 0, vy: 0, vz: 0, life: 0.35, s0: 0.05, s1: 0.01, tc: 1, r: 3.2, g: 2.2, b: 0.9, a: 0.9, cell: CELL_SPARK, fadeIn: 0.01, rv: 0 });
        }
      }
      this.rockets = this.rockets.filter((r) => !r.done || this.time - r.t0 < 1.2);
    }
    this.puff.upload(camera);
    this.glow.upload(camera);
    // 闪光与抖动衰减
    this.flashV *= Math.exp(-dt * 7);
    this.shakeV *= Math.exp(-dt * 5.5);
    const s = this.shakeV;
    this.shakeX = (this.rnd() - 0.5) * s; this.shakeY = (this.rnd() - 0.5) * s * 0.7; this.shakeZ = (this.rnd() - 0.5) * s;
    if (this.flashEl) this.flashEl.style.opacity = this.flashV > 0.004 ? (this.flashV * 0.75).toFixed(3) : '0';
  }

  clear() { this.puff.clear(); this.glow.clear(); this.rockets = []; this.flashV = 0; this.shakeV = 0; }
}
const Y_ROCKET = 2.6;
