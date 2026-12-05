// 海水：波动方程高度场（60 Hz 固定步进）+ 透明水面 + 水箱侧壁的水体切面。
import * as THREE from 'three/webgpu';
import {
  Fn, If, Discard, uniform, texture, varying, vec2, vec3, vec4, float, mix, smoothstep, sin, cos,
  pow, normalize, positionWorld, positionLocal, cameraPosition, fwidth, screenUV, ReflectorNode, nodeObject,
} from 'three/tsl';
import { TANK, Y_BOT, toHalf, clamp } from './core.js';
import { U } from './uniforms.js';

export const SUN_DIR = uniform(new THREE.Vector3(0.6, 0.5, 0.6).normalize());
export const SUN_COLOR = uniform(new THREE.Color(1.0, 0.86, 0.68));

export class Water {
  constructor(WS, hTex, terrain) {
    this.WS = WS;
    this.P = WS + 2;
    this.hTex = hTex;
    this.terrain = terrain;
    const P = this.P, n = P * P;
    this.u = new Float32Array(n);
    this.up = new Float32Array(n);
    this.un = new Float32Array(n);
    this.w = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    this.wsum = new Float32Array(n);
    this.damp = new Float32Array(n);
    this.land = new Uint8Array(n);
    this.depth = new Float32Array(WS * WS);
    this.c2v = new Float32Array(n);
    this.cw = (TANK * 2) / WS;
    this.energy = 0;

    // 波高贴图（half）
    this.waveData = new Uint16Array(WS * WS);
    this.waveTex = new THREE.DataTexture(this.waveData, WS, WS, THREE.RedFormat, THREE.HalfFloatType);
    this.waveTex.minFilter = this.waveTex.magFilter = THREE.LinearFilter;
    this.waveTex.wrapS = this.waveTex.wrapT = THREE.ClampToEdgeWrapping;
    this.waveTex.needsUpdate = true;

    this.refreshDepth();
    this.material = this._makeSurfaceMaterial();
    const geo = new THREE.PlaneGeometry(TANK * 2, TANK * 2, WS - 1, WS - 1);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.renderOrder = 10;
    this.mesh.frustumCulled = false;
    this.sideMat = this._makeSideMaterial();

    // 平面反射：一面在水面处的镜子。target 的局部 +z 朝上。
    this.reflTarget = new THREE.Object3D();
    this.reflTarget.rotation.x = -Math.PI / 2;
    this.reflTarget.updateMatrixWorld();
    this.refl = new ReflectorNode({ target: this.reflTarget, resolution: 0.5 });
    // 镜像画面要绕投影主轴水平翻转；镜头带偏移时对称轴不在屏幕正中
    this.uFlipX = uniform(1.0);
  }

  // 地形变化后：重算水深、陆地掩码、波速与阻尼
  refreshDepth() {
    const WS = this.WS, P = this.P, T = this.terrain;
    const c2 = this.c2v;
    for (let i = 0; i < WS; i++) {
      for (let j = 0; j < WS; j++) {
        const x = -TANK + (j + 0.5) * this.cw, z = -TANK + (i + 0.5) * this.cw;
        const d = Math.max(0, -T.h(x, z));
        this.depth[i * WS + j] = d;
        const k = (i + 1) * P + (j + 1);
        const isLand = d < 0.004;
        this.land[k] = isLand ? 1 : 0;
        // 波速随水深变慢，浅水阻尼更大（波浪在浅水区衰减）
        c2[k] = isLand ? 0 : 0.36 * clamp(0.25 + 0.75 * Math.min(d / 0.35, 1), 0, 1);
        this.damp[k] = isLand ? 0 : 0.9985 - 0.012 * (1 - clamp(d / 0.12, 0, 1));
      }
    }
    const w = this.w, wsum = this.wsum;
    for (let i = 1; i <= WS; i++) {
      for (let j = 1; j <= WS; j++) {
        const k = i * P + j;
        if (this.land[k]) { wsum[k] = 0; continue; }
        const nb = [k - 1, k + 1, k - P, k + P];
        let s = 0;
        for (let q = 0; q < 4; q++) {
          const kk = nb[q];
          // 岸边部分反射；玻璃壁（外圈恒为 0）近乎全反射
          const wq = this.land[kk] ? c2[k] * 0.6 : 0.5 * (c2[k] + c2[kk]);
          w[q][k] = wq; s += wq;
        }
        wsum[k] = s;
      }
    }
  }

  step() {
    const WS = this.WS, P = this.P, u = this.u, up = this.up, un = this.un;
    const w0 = this.w[0], w1 = this.w[1], w2 = this.w[2], w3 = this.w[3], wsum = this.wsum, damp = this.damp, land = this.land;
    const calm = this.calm || 1;
    let energy = 0;
    for (let i = 1; i <= WS; i++) {
      const row = i * P;
      for (let j = 1; j <= WS; j++) {
        const k = row + j;
        if (land[k]) { un[k] = 0; continue; }
        const a = u[k];
        const lap = w0[k] * u[k - 1] + w1[k] * u[k + 1] + w2[k] * u[k - P] + w3[k] * u[k + P] - wsum[k] * a;
        let v = (a + (a - up[k]) * damp[k] + lap) * calm;
        if (v > -2e-5 && v < 2e-5) v = 0;   // 静止时归零，避免抖动
        un[k] = v;
        energy += v * v;
      }
    }
    this.u = un; this.un = up; this.up = u;
    this.energy = energy;
  }

  // 写出波高贴图
  upload() {
    const WS = this.WS, P = this.P, u = this.u, data = this.waveData;
    for (let i = 0; i < WS; i++) {
      const row = (i + 1) * P;
      for (let j = 0; j < WS; j++) data[i * WS + j] = toHalf(u[row + j + 1]);
    }
    this.waveTex.needsUpdate = true;
  }

  // 对速度场加冲量（水花、落物）
  splash(x, z, amp = 0.03, radius = 0.12) {
    const WS = this.WS, P = this.P, cw = this.cw;
    const j0 = Math.max(0, Math.floor((x - radius + TANK) / cw)), j1 = Math.min(WS - 1, Math.ceil((x + radius + TANK) / cw));
    const i0 = Math.max(0, Math.floor((z - radius + TANK) / cw)), i1 = Math.min(WS - 1, Math.ceil((z + radius + TANK) / cw));
    const inv = 2 / (radius * radius);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const px = -TANK + (j + 0.5) * cw, pz = -TANK + (i + 0.5) * cw;
        const dd = (px - x) * (px - x) + (pz - z) * (pz - z);
        if (dd > radius * radius) continue;
        const k = (i + 1) * P + (j + 1);
        if (this.land[k]) continue;
        this.up[k] -= amp * Math.exp(-dd * inv);
      }
    }
  }

  // 压下一个凹坑（光标尾流）
  dent(x, z, amp = 0.009, radius = 0.07) {
    const WS = this.WS, P = this.P, cw = this.cw;
    const j0 = Math.max(0, Math.floor((x - radius + TANK) / cw)), j1 = Math.min(WS - 1, Math.ceil((x + radius + TANK) / cw));
    const i0 = Math.max(0, Math.floor((z - radius + TANK) / cw)), i1 = Math.min(WS - 1, Math.ceil((z + radius + TANK) / cw));
    const inv = 2 / (radius * radius);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const px = -TANK + (j + 0.5) * cw, pz = -TANK + (i + 0.5) * cw;
        const dd = (px - x) * (px - x) + (pz - z) * (pz - z);
        if (dd > radius * radius) continue;
        const k = (i + 1) * P + (j + 1);
        if (this.land[k]) continue;
        this.u[k] -= amp * Math.exp(-dd * inv);
      }
    }
  }

  isWater(x, z) {
    const WS = this.WS;
    const j = Math.floor((x + TANK) / this.cw), i = Math.floor((z + TANK) / this.cw);
    if (i < 0 || j < 0 || i >= WS || j >= WS) return false;
    return !this.land[(i + 1) * this.P + (j + 1)];
  }
  waveHeight(x, z) {
    const WS = this.WS;
    const fx = clamp((x + TANK) / this.cw - 0.5, 0, WS - 1.001), fz = clamp((z + TANK) / this.cw - 0.5, 0, WS - 1.001);
    const j = fx | 0, i = fz | 0, tx = fx - j, tz = fz - i, P = this.P, u = this.u;
    const a = u[(i + 1) * P + j + 1], b = u[(i + 1) * P + j + 2], c = u[(i + 2) * P + j + 1], d = u[(i + 2) * P + j + 2];
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  }

  // ── 水面材质：按深度着色、菲涅耳反射、波纹法线、拍岸泡沫 ────────────────
  _makeSurfaceMaterial() {
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    const WS = this.WS;
    const uvXZ = positionLocal.xz.add(TANK).mul(1 / (TANK * 2));
    mat.positionNode = positionLocal.add(vec3(0.0, texture(this.waveTex, uvXZ).r, 0.0));
    const vUv = varying(uvXZ, 'vWUv');
    const alphaVar = float(1).toVar('wAlpha');

    mat.colorNode = Fn(() => {
      const p = positionWorld;
      const e = 1 / WS;
      const hL = texture(this.waveTex, vUv.add(vec2(-e, 0.0))).r;
      const hR = texture(this.waveTex, vUv.add(vec2(e, 0.0))).r;
      const hD = texture(this.waveTex, vUv.add(vec2(0.0, -e))).r;
      const hU = texture(this.waveTex, vUv.add(vec2(0.0, e))).r;
      const gx = hR.sub(hL).mul(0.5 * WS / (TANK * 2));
      const gz = hU.sub(hD).mul(0.5 * WS / (TANK * 2));
      const depth = texture(this.hTex, vUv).r.negate().max(0.0);

      // 细小的动态波纹（解析梯度），按像素足迹淡出避免摩尔纹
      const wx = p.x, wz = p.z;
      const t = U.time;
      const px = fwidth(wx).add(fwidth(wz));
      const ripple = (kx, kz, speed, amp) => {
        const a = wx.mul(kx).add(wz.mul(kz)).add(t.mul(speed));
        const k = Math.hypot(kx, kz);
        const fade = smoothstep(2.5, 7.0, float(6.283 / k).div(px.max(1e-5)));   // 每个波长的像素数
        return vec2(cos(a).mul(kx * amp), cos(a).mul(kz * amp)).mul(fade);
      };
      const rip = ripple(11.0, 5.0, 1.9, 0.0028)
        .add(ripple(-7.0, 14.0, -1.5, 0.0019))
        .add(ripple(25.0, -18.0, 2.7, 0.0007));
      const nW = normalize(vec3(gx.add(rip.x).negate(), 1.0, gz.add(rip.y).negate()));

      const V = cameraPosition.sub(p).normalize();
      const L = SUN_DIR;
      const Hv = L.add(V).normalize();
      const ndv = nW.dot(V).clamp(0.0, 1.0);
      const fres = ndv.oneMinus().pow(5.0).mul(0.8).add(0.04);
      const spec = nW.dot(Hv).clamp(0.0, 1.0).pow(380.0).mul(5.0);
      const R = nW.mul(nW.dot(V).mul(2.0)).sub(V);
      // 反射的是摄影棚：上方暗灰、四围略亮
      const sky = mix(vec3(0.07, 0.075, 0.09), vec3(0.20, 0.215, 0.24), R.y.clamp(0.0, 1.0).oneMinus().pow(2.0));
      const refl = sky.mul(U.day).add(vec3(0.02, 0.03, 0.06).mul(U.night));

      // 深度着色：浅滩迅速变成绿松石，再过渡到深蓝
      const dk = depth.min(1.15).div(1.15).pow(0.5);
      const shallowK = smoothstep(0.0, 0.22, depth).pow(0.6);
      const dayTint = vec3(0.28, 0.3, 0.42).mul(U.night).add(U.day);
      const base = mix(mix(vec3(0.5, 0.9, 0.86), vec3(0.1, 0.62, 0.72), shallowK), vec3(0.03, 0.26, 0.42), dk).mul(dayTint);

      // 拍岸泡沫：随时间翻滚推进的窄环带 + 波浪翻涌处
      const wob = sin(t.mul(2.3).add(wx.mul(3.1)).add(wz.mul(2.2))).mul(0.014).add(sin(t.mul(1.1).sub(wx.mul(1.3))).mul(0.008));
      const band = smoothstep(0.062, 0.012, depth.sub(wob));
      const foamN = sin(wx.mul(150.0).add(sin(wz.mul(41.0)).mul(3.0)).add(wz.mul(128.0)).sub(t.mul(1.6))).mul(0.5).add(0.5);
      const surge = smoothstep(0.012, 0.04, texture(this.waveTex, vUv).r.abs());
      const foam = band.mul(foamN.mul(0.6).add(0.4)).mul(0.85).add(surge.mul(0.8)).min(1.0);

      // 火山、棕榈、木屋的平面倒影，被波纹法线揉碎
      this.refl.uvNode = vec2(this.uFlipX.sub(screenUV.x), screenUV.y).add(vec2(nW.x, nW.z).mul(0.028));
      const mirror = nodeObject(this.refl).rgb;
      const reflK = fres.mul(1.5).add(0.12).min(0.92);
      let col = mix(base, mix(refl, mirror, 0.82), reflK);
      col = col.add(SUN_COLOR.mul(spec).mul(U.day));
      col = col.add(vec3(1.0, 0.45, 0.1).mul(U.eruption).mul(0.22).mul(fres));
      col = mix(col, vec3(0.93, 0.97, 0.97).mul(dayTint), foam);

      const a = mix(0.42, 0.96, shallowK.mul(0.75).add(dk.mul(0.25))).add(fres.mul(0.75)).min(1.0);
      alphaVar.assign(mix(a, 1.0, foam).mul(smoothstep(0.0, 0.02, depth)));
      return vec3(col);
    })();
    mat.opacityNode = alphaVar;
    return mat;
  }

  // ── 侧壁水体切面：浅青 → 深藏青 ──────────────────────────────────────
  _makeSideMaterial() {
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const tVar = float(0).toVar('sideT');
    mat.colorNode = Fn(() => {
      const p = positionWorld;
      const uvT = p.xz.add(TANK).mul(1 / (TANK * 2));
      const hs = texture(this.hTex, uvT).r;
      If(p.y.lessThan(hs.sub(0.004)), () => { Discard(); });
      If(hs.greaterThan(-0.004), () => { Discard(); });
      const t = p.y.div(hs).clamp(0.0, 1.0);
      tVar.assign(t);
      const col = mix(vec3(0.55, 0.92, 0.93), vec3(0.012, 0.055, 0.19), pow(t, 0.65));
      return vec3(col.add(vec3(0.6, 0.95, 1.0).mul(smoothstep(0.03, 0.0, t)).mul(0.55)).mul(U.ambient));
    })();
    mat.opacityNode = mix(0.9, 0.985, tVar);
    return mat;
  }

  buildSides(world) {
    const H = -Y_BOT;
    const geo = new THREE.PlaneGeometry(TANK * 2, H);
    const defs = [
      [0, Y_BOT / 2, TANK, 0], [0, Y_BOT / 2, -TANK, Math.PI],
      [TANK, Y_BOT / 2, 0, Math.PI / 2], [-TANK, Y_BOT / 2, 0, -Math.PI / 2],
    ];
    this.sides = [];
    for (const [x, y, z, ry] of defs) {
      const m = new THREE.Mesh(geo, this.sideMat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.renderOrder = 12;
      m.frustumCulled = false;
      world.add(m);
      this.sides.push(m);
    }
  }
}
