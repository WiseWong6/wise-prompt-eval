// 熔岩：第二张网格（深度 + 热量）。朝低处 8 方向流动，随时间冷却，入海速冷结成玄武岩并抬高地形。
import * as THREE from 'three/webgpu';
import {
  Fn, uniform, texture, uv, vec2, vec3, float, mix, smoothstep, positionWorld, positionLocal,
} from 'three/tsl';
import { TANK, ss, clamp } from './core.js';
import { U } from './uniforms.js';
import { fbm } from './tsl-noise.js';

const T_FREEZE = 0.25;     // 低于此热量冻结
const YIELD = 0.012;       // 屈服深度：更浅就不再流动
const K_FLOW = 0.9;
const SEA_GAIN = 1.45;     // 在海中堆积更快
const NB = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const NBW = [0.707, 1, 0.707, 1, 1, 0.707, 1, 0.707];

export class Lava {
  constructor(N, terrain) {
    this.N = N;
    this.terrain = terrain;
    const n = N * N;
    this.L = new Float32Array(n);     // 深度
    this.H = new Float32Array(n);     // 热量（温度 × 深度）
    this.LN = new Float32Array(n);
    this.HN = new Float32Array(n);
    this.rain = new Float32Array(n);  // 降雨冷却强度
    this.cellScale = terrain.cell / 0.081;
    this.bbox = [N, 0, N, 0];
    this.active = false;
    this.steam = 0;                   // 蒸汽强度 0..1（给声音和视觉用）
    this.volume = 0;
    this.centroid = { x: 0, z: 0, temp: 0 };
    this.coolBoost = 1;
    this.onNewLand = null;
    this.onSeaContact = null;
    this.lastBurst = -10;
    this._fs = new Float32Array(8);
    this._ks = new Int32Array(8);

    this.texData = new Uint8Array(n * 4);
    this.tex = new THREE.DataTexture(this.texData, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping;
    this.tex.needsUpdate = true;

    const mat = new THREE.MeshBasicNodeMaterial({ fog: false });
    mat.alphaTest = 0.5;
    mat.positionNode = positionLocal.add(vec3(0.0, texture(this.tex, uv()).r.mul(0.6), 0.007));
    mat.opacityNode = texture(this.tex, uv()).r;
    mat.colorNode = Fn(() => {
      const s = texture(this.tex, uv());
      const d = s.r.mul(0.6);
      const temp = s.g;
      const heat = smoothstep(0.2, 0.85, temp);
      const col = mix(vec3(0.05, 0.035, 0.03), vec3(1.0, 0.5, 0.1).mul(3.0), heat);
      // 温度下降时出现暗色结壳板块，裂缝里仍透着光
      const plate = smoothstep(0.42, 0.6, fbm(positionWorld.xz.mul(24.0), 31.0, 2).add(0.5));
      const crust = plate.mul(smoothstep(0.82, 0.4, temp));
      const edge = smoothstep(0.0, 0.03, d).mul(0.35).add(0.65);
      return mix(col, col.mul(0.05), crust).mul(edge);
    })();
    this.material = mat;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', terrain.geometry.attributes.position);
    geo.setAttribute('uv', terrain.geometry.attributes.uv);
    geo.setAttribute('normal', terrain.geometry.attributes.normal);
    geo.setIndex(terrain.geometry.index);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;

    this.light = new THREE.PointLight(new THREE.Color(1.0, 0.42, 0.1), 0, 3.4, 2);
  }

  reset() {
    this.L.fill(0); this.H.fill(0); this.rain.fill(0);
    this.active = false;
    this.mesh.visible = false;
    this.light.intensity = 0;
    this.bbox = [this.N, 0, this.N, 0];
    this.steam = 0; this.volume = 0;
    this.lastBurst = -10; this.centroid.temp = 0;
  }

  _expand(i, j) {
    const b = this.bbox;
    if (j - 1 < b[0]) b[0] = Math.max(0, j - 1);
    if (j + 1 > b[1]) b[1] = Math.min(this.N - 1, j + 1);
    if (i - 1 < b[2]) b[2] = Math.max(0, i - 1);
    if (i + 1 > b[3]) b[3] = Math.min(this.N - 1, i + 1);
  }

  // 在 (x, z) 附近加熔岩：按 3×3 固定权重分配，总量恒等于 amount，不随格子取整而重复累加
  addLava(x, z, amount, temp = 1.0) {
    const N = this.N, cell = this.terrain.cell;
    const jc = Math.round((x + TANK) / cell), ic = Math.round((z + TANK) / cell);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const j = jc + dj, i = ic + di;
        if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const w = (di === 0 ? 2 : 1) * (dj === 0 ? 2 : 1) / 16;
        const k = i * N + j;
        this.L[k] += amount * w;
        this.H[k] += amount * w * temp;
        this._expand(i, j);
      }
    }
    this.active = true;
  }

  rainAt(x, z, radius, amount) {
    const N = this.N, c = this.terrain.cell;
    const j0 = Math.max(0, Math.floor((x - radius + TANK) / c)), j1 = Math.min(N - 1, Math.ceil((x + radius + TANK) / c));
    const i0 = Math.max(0, Math.floor((z - radius + TANK) / c)), i1 = Math.min(N - 1, Math.ceil((z + radius + TANK) / c));
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const px = -TANK + j * c, pz = -TANK + i * c;
        const d = Math.hypot(px - x, pz - z);
        if (d > radius) continue;
        this.rain[i * N + j] = Math.max(this.rain[i * N + j], amount * (1 - d / radius));
      }
    }
  }

  tempAt(x, z, radius = 0) {
    const k = this.terrain.index(x, z);
    const L = this.L[k];
    if (radius <= 0) return L > 1e-5 ? this.H[k] / L : 0;
    // 邻域内最高温
    const N = this.N, c = this.terrain.cell, r = Math.ceil(radius / c);
    const jc = (x + TANK) / c, ic = (z + TANK) / c;
    let best = 0;
    for (let i = Math.max(0, Math.floor(ic - r)); i <= Math.min(N - 1, Math.ceil(ic + r)); i++) {
      for (let j = Math.max(0, Math.floor(jc - r)); j <= Math.min(N - 1, Math.ceil(jc + r)); j++) {
        const kk = i * N + j;
        if (this.L[kk] > 1e-5) best = Math.max(best, this.H[kk] / this.L[kk]);
      }
    }
    return best;
  }
  depthAt(x, z) { return this.L[this.terrain.index(x, z)]; }

  step(dt, time, rng) {
    if (!this.active) { this.steam *= 0.9; return; }
    const N = this.N, L = this.L, H = this.H, LN = this.LN, HN = this.HN, T = this.terrain.T;
    const rain = this.rain, b = this.bbox, fs = this._fs, ks = this._ks, cell = this.terrain.cell;
    LN.set(L); HN.set(H);                       // 雅可比步：全部按旧状态算流量
    const capK = 0.42 * this.cellScale;      // 单步最多流出 42%，前锋约 1.3 单位/秒
    let steam = 0, vol = 0, cx = 0, cz = 0, ct = 0;
    for (let i = b[2]; i <= b[3]; i++) {
      for (let j = b[0]; j <= b[1]; j++) {
        const k = i * N + j;
        const d = L[k];
        const rv = rain[k];
        if (rv > 0) rain[k] = rv > 0.02 ? rv * 0.94 : 0;
        if (d <= 1e-6) continue;
        const temp0 = H[k] / d;
        const inSea = T[k] < 0;
        const submerged = inSea && T[k] + d < 0;

        // 冷却：薄的冷得快；碰到海水或雨水极快
        let kc = 0.07 * (1 + 0.55 / (1 + d * 28)) * this.coolBoost;
        if (inSea) kc *= submerged ? 30 : 3;               // 没入海水：瞬间淬火，就地沉积在浅滩
        kc += rv * 1.6;
        const temp = Math.max(0, temp0 - kc * dt);
        HN[k] -= d * (temp0 - temp);

        vol += d; cx += j * d; cz += i * d; ct += temp * d;
        if (inSea && temp > 0.3) {
          steam += Math.min(d, 0.1) * temp * 0.02;
          if (rng() < 0.03 * this.cellScale) this._emitSteam(j, i, temp);
        }

        // 流动：温度决定流动性，达到屈服深度就停
        const mob = ss(0.2, 0.6, temp);
        if (d > YIELD && mob > 0.02) {
          const s = T[k] + d;
          const fMax = d * capK;
          let fSum = 0, qn = 0;
          for (let q = 0; q < 8; q++) {
            const jj = j + NB[q][0], ii = i + NB[q][1];
            if (jj < 0 || ii < 0 || jj >= N || ii >= N) { fs[q] = 0; continue; }
            const kk = ii * N + jj;
            ks[q] = kk;
            const diff = s - (T[kk] + L[kk]);
            let f = 0;
            if (diff > 0) { f = Math.min(diff * K_FLOW * mob * NBW[q], fMax * 0.25); fSum += f; qn++; }
            fs[q] = f;
          }
          if (qn > 0) {
            if (fSum > fMax) { const sc = fMax / fSum; for (let q = 0; q < 8; q++) fs[q] *= sc; fSum = fMax; }
            LN[k] -= fSum; HN[k] -= fSum * temp;
            for (let q = 0; q < 8; q++) {
              const f = fs[q];
              if (f <= 0) continue;
              const kk = ks[q];
              const firstSea = T[kk] < 0 && L[kk] <= 1e-6;
              LN[kk] += f; HN[kk] += f * temp;
              this._expand((kk / N) | 0, kk % N);
              // 第一次接触海水：一大团蒸汽
              if (firstSea && temp > 0.45 && time - this.lastBurst > 2.2) {
                this.lastBurst = time;
                if (this.onSeaContact) this.onSeaContact(-TANK + (kk % N) * cell, -TANK + ((kk / N) | 0) * cell);
              }
            }
          }
        }
      }
    }
    this.L = LN; this.H = HN; this.LN = L; this.HN = H;   // 旧数组下一轮当暂存
    this.freezePass(time);
    this.volume = vol;
    if (vol > 1e-5) {
      this.centroid.x = -TANK + (cx / vol) * cell;
      this.centroid.z = -TANK + (cz / vol) * cell;
      this.centroid.temp = ct / vol;
    }
    this.steam = clamp(this.steam + (Math.min(steam * 60, 1.4) - this.steam) * Math.min(1, dt * 6), 0, 1.2);
    this._shrink();
  }

  _shrink() {
    const b = this.bbox;
    while (b[0] < b[1] && this._colEmpty(b[0])) b[0]++;
    while (b[1] > b[0] && this._colEmpty(b[1])) b[1]--;
    while (b[2] < b[3] && this._rowEmpty(b[2])) b[2]++;
    while (b[3] > b[2] && this._rowEmpty(b[3])) b[3]--;
    if (this.volume <= 1e-5) this.active = false;
  }
  _colEmpty(j) { const N = this.N, L = this.L, b = this.bbox; for (let i = b[2]; i <= b[3]; i++) if (L[i * N + j] > 1e-6) return false; return true; }
  _rowEmpty(i) { const N = this.N, L = this.L, b = this.bbox; const r = i * N; for (let j = b[0]; j <= b[1]; j++) if (L[r + j] > 1e-6) return false; return true; }

  _emitSteam(j, i, temp) {
    if (this.onSteam) this.onSteam(-TANK + j * this.terrain.cell, -TANK + i * this.terrain.cell, temp);
  }

  // 低于热量阈值：冻结成黑色玄武岩，抬高地形
  freezePass(time) {
    const N = this.N, L = this.L, H = this.H, ter = this.terrain, T = ter.T;
    const b = this.bbox;
    let dirty = false;
    for (let i = b[2]; i <= b[3]; i++) {
      for (let j = b[0]; j <= b[1]; j++) {
        const k = i * N + j;
        const d = L[k];
        if (d <= 1e-6) continue;
        const temp = H[k] / d;
        if (temp >= T_FREEZE) continue;
        const wasSea = T[k] < 0;
        T[k] += d * 1.5 * (wasSea ? SEA_GAIN : 1);
        ter.basalt[k] = 1;
        ter.maskDirty = true;
        L[k] = 0; H[k] = 0;
        dirty = true;
        const x = -TANK + j * ter.cell, z = -TANK + i * ter.cell;
        ter.scorchAt(x, z, ter.cell * 2.2, 0.55);
        if (ter.land[k] === 0 && T[k] >= 0) {
          ter._setLand(k);
          if (this.onNewLand) this.onNewLand(x, z);
        }
      }
    }
    if (dirty) { ter.dirty = true; this.terrainDirty = true; }
  }

  upload() {
    const n = this.N * this.N, L = this.L, H = this.H, data = this.texData;
    let any = false;
    for (let k = 0; k < n; k++) {
      const d = L[k];
      if (d > 0.0015) {
        any = true;
        data[k * 4] = Math.min(255, (d / 0.6 * 255) | 0);
        const t = H[k] / d;
        data[k * 4 + 1] = Math.max(0, Math.min(255, (t * 255) | 0));
      } else {
        data[k * 4] = 0; data[k * 4 + 1] = 0;
      }
    }
    this.mesh.visible = any;
    if (any) this.tex.needsUpdate = true;
  }
}
