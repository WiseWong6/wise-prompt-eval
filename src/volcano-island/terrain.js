// 地形：高度场网格（桌面 124² / 手机 88² / 演示 72²）、岛屿生成、TSL 着色。
import * as THREE from 'three/webgpu';
import {
  Fn, texture, varying, vec2, vec3, vec4, float, mix, smoothstep, sin, cos, fract,
  pow, normalize, positionWorld, normalWorld, cameraViewMatrix, length, abs, fwidth,
} from 'three/tsl';
import { TANK, Y_BOT, fbm, vnoise, ss, clamp, wrapAngle, makeRng, toHalf } from './core.js';
import { U } from './uniforms.js';
import { fbm as tslFbm } from './tsl-noise.js';

const GULLY_BASE = Math.atan2(0.47, -0.88);   // 主沟壑默认朝向前左

export class Terrain {
  constructor(N, seed) {
    this.N = N;
    this.cell = (TANK * 2) / (N - 1);
    const n = N * N;
    this.T = new Float32Array(n);      // 高度
    this.T0 = new Float32Array(n);     // 初始高度（重置用）
    this.sea0 = new Uint8Array(n);     // 初始是否为海
    this.basalt = new Uint8Array(n);   // 新生玄武岩
    this.scorch = new Float32Array(n); // 焦痕 0..1
    this.land = new Uint8Array(n);     // 当前是否为陆地
    this.newLandCells = 0;
    this.dirty = true;
    this._buildGeometry(n);
    this.material = makeTerrainMaterial(this.hTex, this.maskTex);
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.generate(seed);
  }

  _buildGeometry(n) {
    const N = this.N;
    const pos = new Float32Array(n * 3);
    const nrm = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const idx = new Uint32Array((N - 1) * (N - 1) * 6);
    const c = this.cell;
    let k = 0;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const o = i * N + j;
        pos[o * 3] = -TANK + j * c;
        pos[o * 3 + 1] = 0;
        pos[o * 3 + 2] = -TANK + i * c;
        nrm[o * 3 + 1] = 1;
        uv[o * 2] = j / (N - 1);
        uv[o * 2 + 1] = i / (N - 1);
      }
    }
    for (let i = 0; i < N - 1; i++) {
      for (let j = 0; j < N - 1; j++) {
        const a = i * N + j, b = a + 1, d = a + N, e = d + 1;
        idx[k++] = a; idx[k++] = d; idx[k++] = b;
        idx[k++] = b; idx[k++] = d; idx[k++] = e;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geometry = g;
    this.pos = pos; this.nrm = nrm;

    // 高度贴图（half）与掩码贴图（basalt / scorch）
    this.hData = new Uint16Array(n);
    this.hTex = new THREE.DataTexture(this.hData, N, N, THREE.RedFormat, THREE.HalfFloatType);
    this.hTex.minFilter = this.hTex.magFilter = THREE.LinearFilter;
    this.hTex.wrapS = this.hTex.wrapT = THREE.ClampToEdgeWrapping;
    this.hTex.needsUpdate = true;
    this.maskData = new Uint8Array(n * 4);
    this.maskTex = new THREE.DataTexture(this.maskData, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.maskTex.minFilter = this.maskTex.magFilter = THREE.LinearFilter;
    this.maskTex.wrapS = this.maskTex.wrapT = THREE.ClampToEdgeWrapping;
    this.maskTex.needsUpdate = true;
  }

  // ── 岛屿生成 ─────────────────────────────────────────────────────────
  generate(seed) {
    const N = this.N, T = this.T;
    const rng = makeRng(seed * 7919 + 13);
    const V = { x: rng.range(-0.5, -0.12), z: rng.range(-0.46, -0.1) };
    const gullyAng = GULLY_BASE + rng.range(-0.28, 0.28);
    const p = {
      s1: rng.int(1, 9000), s2: rng.int(1, 9000), s3: rng.int(1, 9000), s4: rng.int(1, 9000),
      wob: rng.range(0.055, 0.085),
    };
    this.seed = seed; this.V = V; this.gullyAng = gullyAng; this.p = p;
    U.volcano.value.set(V.x, V.z);

    const height = (x, z) => {
      const dx = x - V.x, dz = z - V.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const r = Math.sqrt(x * x + z * z);
      const wob = 1 + p.wob * vnoise(x * 0.52 + 3.1, z * 0.52 - 1.7, p.s1) + 0.028 * vnoise(x * 1.7 - 2, z * 1.7 + 4, p.s2);
      const rw = r / wob;
      const land = 0.24 * ss(3.08, 2.5, rw);
      const shelf = -1.25 * ss(2.95, 4.95, rw);
      const theta = Math.atan2(dz, dx);
      const ad = wrapAngle(theta - gullyAng);
      const gAng = Math.exp(-(ad * ad) / (2 * 0.165 * 0.165));     // 沟壑的角向宽度
      // 主沟壑：从火山口缺口一路挖到水线，河床始终略高于海平面
      const gWin = ss(0.3, 0.5, d) * ss(3.5, 2.8, d);
      const und = 0.05 * fbm(x * 1.15, z * 1.15, p.s3, 3) * ss(2.75, 2.35, rw) * (1 - 0.95 * gAng * gWin);
      const pleat = fbm(Math.cos(theta) * 2.3 + 5, Math.sin(theta) * 2.3 + 5, p.s4, 3);
      const de = d * (1 + 0.065 * pleat);
      const t = clamp(1 - (de - 0.42) / 1.62, 0, 1);
      const cone = 2.26 * Math.pow(t, 1.3);
      const carve = (0.34 * ss(0.3, 0.5, d) - 0.17 * ss(1.3, 2.2, d)) * gAng;
      const crater = 0.32 * ss(0.42, 0.17, d);
      return land + shelf + und + cone - carve - crater;
    };
    this.heightFn = height;

    // 主沟壑中线：保证单调下降（熔岩才能一路入海）
    const mono = [];
    let prev = Infinity;
    for (let d = 0.5; d <= 3.5; d += 0.02) {
      const h = height(V.x + Math.cos(gullyAng) * d, V.z + Math.sin(gullyAng) * d);
      prev = Math.min(prev - 0.004, h);
      mono.push({ d, c: h - prev });
    }
    const monoAt = (d) => {
      if (d < 0.5 || d > 3.5) return 0;
      const k = Math.min(mono.length - 1, Math.round((d - 0.5) / 0.02));
      return mono[k].c;
    };

    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const x = -TANK + j * this.cell, z = -TANK + i * this.cell;
        let h = height(x, z);
        const dx = x - V.x, dz = z - V.z;
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d > 0.5 && d < 3.5) {
          const ad = wrapAngle(Math.atan2(dz, dx) - gullyAng);
          const g = Math.exp(-(ad * ad) / (2 * 0.13 * 0.13));
          if (g > 0.02) h -= monoAt(d) * g;
        }
        T[i * N + j] = h;
      }
    }
    this.T0.set(T);
    this.basalt.fill(0);
    this.scorch.fill(0);
    this.newLandCells = 0;
    for (let k = 0; k < T.length; k++) {
      this.sea0[k] = T[k] < 0 ? 1 : 0;
      this.land[k] = T[k] >= 0 ? 1 : 0;
    }
    this.dirty = true;
  }

  // ── 采样 ─────────────────────────────────────────────────────────────
  h(x, z) {
    const N = this.N, c = this.cell;
    const fx = clamp((x + TANK) / c, 0, N - 1.001), fz = clamp((z + TANK) / c, 0, N - 1.001);
    const j = fx | 0, i = fz | 0, tx = fx - j, tz = fz - i;
    const T = this.T, a = T[i * N + j], b = T[i * N + j + 1], d = T[(i + 1) * N + j], e = T[(i + 1) * N + j + 1];
    return (a + (b - a) * tx) * (1 - tz) + (d + (e - d) * tx) * tz;
  }
  index(x, z) {
    const N = this.N;
    const j = clamp(Math.round((x + TANK) / this.cell), 0, N - 1);
    const i = clamp(Math.round((z + TANK) / this.cell), 0, N - 1);
    return i * N + j;
  }
  flat(x, z) {
    const e = 0.06;
    const hx = (this.h(x + e, z) - this.h(x - e, z)) / (2 * e);
    const hz = (this.h(x, z + e) - this.h(x, z - e)) / (2 * e);
    return 1 / Math.sqrt(1 + hx * hx + hz * hz);
  }
  // 沟壑两侧更宽的缓冲带（布置棕榈、木屋时避让）
  inGullyWide(x, z) {
    const dx = x - this.V.x, dz = z - this.V.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const ad = Math.abs(wrapAngle(Math.atan2(dz, dx) - this.gullyAng));
    return d > 0.4 && d < 3.3 && ad < 0.46;
  }
  inGully(x, z) {
    const dx = x - this.V.x, dz = z - this.V.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const ad = Math.abs(wrapAngle(Math.atan2(dz, dx) - this.gullyAng));
    return d > 0.4 && d < 3.3 && ad < 0.3;
  }

  // 把某个格子抬成陆地：记录“新陆地”
  _setLand(k) {
    if (this.land[k]) return;
    this.land[k] = 1;
    if (this.sea0[k]) this.newLandCells++;
  }
  get landProgress() {
    return clamp((this.newLandCells * this.cell * this.cell) / 0.5, 0, 1);
  }

  scorchAt(x, z, radius, amount) {
    const N = this.N, c = this.cell;
    const j0 = Math.max(0, Math.floor((x - radius + TANK) / c)), j1 = Math.min(N - 1, Math.ceil((x + radius + TANK) / c));
    const i0 = Math.max(0, Math.floor((z - radius + TANK) / c)), i1 = Math.min(N - 1, Math.ceil((z + radius + TANK) / c));
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const px = -TANK + j * c, pz = -TANK + i * c;
        const d = Math.hypot(px - x, pz - z);
        if (d > radius) continue;
        const k = i * N + j;
        this.scorch[k] = Math.max(this.scorch[k], amount * (1 - d / radius));
        this.maskDirty = true;
      }
    }
  }

  // 地形变化后：重建几何、法线与贴图
  rebuild() {
    const N = this.N, T = this.T, pos = this.pos, nrm = this.nrm, c = this.cell;
    const inv = 1 / c;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const k = i * N + j;
        pos[k * 3 + 1] = T[k];
        const jl = j > 0 ? 1 : 0, jr = j < N - 1 ? 1 : 0, iu = i > 0 ? 1 : 0, id = i < N - 1 ? 1 : 0;
        const hx = (T[k + jr] * jr - T[k - jl] * jl) / ((jl + jr) * c);
        const hz = (T[k + id * N] * id - T[k - iu * N] * iu) / ((iu + id) * c);
        const il = 1 / Math.sqrt(hx * hx + hz * hz + 1);
        nrm[k * 3] = -hx * il; nrm[k * 3 + 1] = il; nrm[k * 3 + 2] = -hz * il;
        this.hData[k] = toHalf(T[k]);
        this.maskData[k * 4] = this.basalt[k] ? 255 : 0;
        const s = this.scorch[k];
        this.maskData[k * 4 + 1] = s > 1 ? 255 : (s * 255) | 0;
        this.maskData[k * 4 + 3] = 255;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
    this.geometry.computeBoundingSphere();
    this.hTex.needsUpdate = true;
    this.maskTex.needsUpdate = true;
    this.dirty = false;
    this.maskDirty = false;
  }
}

// ── 地形材质 ───────────────────────────────────────────────────────────
function makeTerrainMaterial(hTex, maskTex) {
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  const vPos = varying(positionWorld, 'vTerPos');
  const vNrm = varying(normalWorld, 'vTerNrm');
  const roughVar = float(0.9).toVar('terRough');
  const nViewVar = vec3(0, 0, 1).toVar('terNormal');
  const causVar = float(0).toVar('terCaustic');

  const detail = Fn(([p, grassW]) => {
    const base = tslFbm(p.mul(19.0), 11.0, 2).mul(0.016);
    const tuft = tslFbm(p.mul(44.0), 12.0, 2).mul(0.045).mul(grassW);
    return base.add(tuft);
  });

  mat.colorNode = Fn(() => {
    const xz = vPos.xz;
    const h = vPos.y;
    const nG = normalize(vNrm);
    const flatness = nG.y;
    const uvT = xz.add(TANK).mul(1 / (TANK * 2));
    const m = texture(maskTex, uvT);
    const basalt = m.r;
    const scorch = m.g;
    const dv = length(xz.sub(U.volcano));
    const nBig = tslFbm(xz.mul(1.9), 1.0, 3);
    const nMid = tslFbm(xz.mul(7.0), 2.0, 3);
    const nFine = tslFbm(xz.mul(34.0), 3.0, 2);
    const depth = h.negate().max(0.0);
    const bands = sin(h.mul(21.0).add(nBig.mul(4.0))).mul(0.5).add(0.5);
    const halfMid = nMid.mul(0.5).add(0.5);

    // 分区权重
    const grassW = smoothstep(0.13, 0.19, h.add(nMid.mul(0.03)))
      .mul(smoothstep(0.62, 0.8, flatness))
      .mul(smoothstep(1.5, 1.95, dv))
      .mul(smoothstep(-0.25, 0.1, nBig));
    const coneW = smoothstep(1.95, 1.45, dv);
    const steepW = smoothstep(0.72, 0.5, flatness).mul(coneW.oneMinus());
    const sandW = smoothstep(0.0, 0.03, h).mul(grassW.oneMinus()).mul(coneW.oneMinus()).mul(steepW.oneMinus())
      .add(depth.mul(4.0).min(1.0).mul(coneW.oneMinus()));

    // 沙滩
    let col = mix(vec3(0.78, 0.66, 0.42), vec3(0.92, 0.82, 0.57), halfMid);
    // 海床：随深度变暗偏绿
    col = mix(col, vec3(0.40, 0.45, 0.33), smoothstep(0.0, 0.9, depth));
    // 潮湿带
    col = mix(col, col.mul(0.6), smoothstep(0.05, 0.0, h).mul(smoothstep(-0.01, 0.01, h)));

    // 草地
    const grassCol = mix(vec3(0.215, 0.32, 0.048), vec3(0.41, 0.385, 0.073), nMid.mul(0.6).add(0.5));
    col = mix(col, grassCol, grassW);

    // 火山锥：深色火山岩 + 细微岩层条带 + 近火山口的灰色火山灰 + 锈色氧化斑
    let rock = mix(vec3(0.075, 0.062, 0.055), vec3(0.17, 0.145, 0.125), halfMid);
    rock.mulAssign(bands.mul(0.16).add(0.92));
    const ash = smoothstep(0.5, 0.66, tslFbm(xz.mul(3.3), 5.0, 3).add(0.5)).mul(smoothstep(1.55, 0.6, dv));
    rock = mix(rock, vec3(0.33, 0.325, 0.315).mul(nFine.mul(0.2).add(0.9)), ash);
    const rust = smoothstep(0.48, 0.66, tslFbm(xz.mul(2.6).add(vec2(7.0, 1.0)), 6.0, 3).add(0.5)).mul(smoothstep(2.0, 1.0, dv)).mul(smoothstep(0.35, 0.75, dv));
    rock = mix(rock, mix(vec3(0.34, 0.12, 0.04), vec3(0.52, 0.22, 0.07), halfMid), rust);
    col = mix(col, rock, coneW);
    // 陡坡露出岩层
    col = mix(col, mix(vec3(0.085, 0.06, 0.045), vec3(0.17, 0.12, 0.09), bands), steepW.mul(0.9));

    // 细颗粒
    col.mulAssign(nFine.mul(0.08).add(1.0));
    // 焦痕
    col = mix(col, vec3(0.02, 0.016, 0.014), scorch.mul(0.85));
    // 新生玄武岩
    const basaltCol = mix(vec3(0.012, 0.011, 0.014), vec3(0.04, 0.038, 0.045), smoothstep(0.3, 0.7, halfMid));
    col = mix(col, basaltCol, basalt);

    // 浅海焦散（随深度衰减）
    const t = U.time;
    const c1 = abs(tslFbm(xz.mul(7.0).add(vec2(t.mul(0.12), t.mul(0.07))), 8.0, 2)).oneMinus().pow(7.0);
    const c2 = abs(tslFbm(xz.mul(9.5).add(vec2(t.mul(-0.09), t.mul(0.11))), 9.0, 2)).oneMinus().pow(7.0);
    // 只出现在浅水：陆地（depth=0）为 0，深处衰减
    causVar.assign(c1.add(c2).mul(smoothstep(0.015, 0.05, depth)).mul(smoothstep(0.55, 0.06, depth)).mul(basalt.oneMinus()).mul(U.day));

    // 粗糙度
    const wet = smoothstep(0.05, 0.0, h).mul(smoothstep(-0.01, 0.01, h));
    roughVar.assign(mix(mix(0.95, 0.82, grassW), 0.5, basalt).sub(wet.mul(0.4).mul(basalt.oneMinus())).max(0.05));

    // 程序化法线扰动：沙纹（解析梯度）+ 草簇/碎石（有限差分）+ 岩台（沿 ∇h 的阶梯）
    const e = 0.012;
    const d0 = detail(xz, grassW);
    const gx = detail(xz.add(vec2(e, 0.0)), grassW).sub(d0).div(e);
    const gz = detail(xz.add(vec2(0.0, e)), grassW).sub(d0).div(e);
    const rk = 34.0;   // 沙纹波数（波长 0.18）
    const px = fwidth(xz.x).add(fwidth(xz.y));
    const rFade = smoothstep(3.0, 9.0, float(6.283 / rk).div(px.max(1e-5)));
    const ph = xz.x.mul(0.8).add(xz.y.mul(0.6)).mul(rk).add(nMid.mul(9.0));
    const rs = cos(ph).mul(0.0022 * rk).mul(sandW).mul(rFade);
    const s = fract(h.mul(11.0));
    const ledge = s.mul(s.oneMinus()).mul(0.05 * 11.0 * 6.0).mul(coneW).mul(flatness.oneMinus().min(1.0));
    const invNy = nG.y.max(0.2).oneMinus();
    const nW = normalize(vec3(
      nG.x.sub(gx).sub(rs.mul(0.8)).sub(nG.x.mul(invNy).mul(ledge)),
      nG.y,
      nG.z.sub(gz).sub(rs.mul(0.6)).sub(nG.z.mul(invNy).mul(ledge)),
    ));
    nViewVar.assign(normalize(cameraViewMatrix.mul(vec4(nW, 0.0)).xyz));

    return vec4(col, 1.0);
  })();

  mat.roughnessNode = roughVar;
  mat.normalNode = nViewVar;
  mat.emissiveNode = vec3(1.0, 0.93, 0.78).mul(causVar).mul(0.2);
  return mat;
}
