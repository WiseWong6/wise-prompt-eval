// 分层波谱：3 道长涌浪 + 3 道风浪 + 6 道细碎波
// GPU 顶点着色器与 CPU 浮力采样共用同一组参数，保证船体与可见海面一致。
import * as THREE from 'three';

const DEG = Math.PI / 180;

// [传播方位角(从 +Z 北顺时针), 振幅 m, 波长 m]
// 风暴满强度时的基准值；主浪来自 WSW（约 245° 来风，向 65° 传播）
export const WAVE_DEFS = [
  [62, 3.2, 230],   // 主涌浪
  [78, 2.2, 160],   // 次涌浪
  [55, 1.4, 105],   // 短涌浪
  [70, 1.3, 60],    // 风浪
  [88, 0.9, 36],
  [58, 0.6, 22],
  [75, 0.35, 13],   // 碎波
  [95, 0.2, 7.5],
  [50, 0.11, 4.6],
  [80, 0.06, 2.8],
  [110, 0.035, 1.7],
  [35, 0.022, 1.1],
];
export const WAVE_COUNT = WAVE_DEFS.length;
export const GRAVITY = 9.81;
export const STEEPNESS = 0.92;

// 风向（波浪传播方向），用于雨丝倾斜、水雾漂移、泡沫带
export const WIND_DIR = new THREE.Vector2(Math.sin(68 * DEG), Math.cos(68 * DEG)).normalize();

// 当前风暴强度下的缩放振幅（storm: 0.15..1）
export function ampScale(storm) {
  return 0.22 + 0.73 * Math.pow(storm, 1.15);
}

export class WaveField {
  constructor() {
    this.uniform = { value: WAVE_DEFS.map(() => new THREE.Vector4()) };
    this.time = { value: 0 };
    this.steep = { value: STEEPNESS };
    this.amps = new Float32Array(WAVE_COUNT);
    this.dirs = WAVE_DEFS.map(([az]) => [Math.sin(az * DEG), Math.cos(az * DEG)]);
    this.ks = WAVE_DEFS.map(([, , L]) => (2 * Math.PI) / L);
    this.cs = this.ks.map((k) => Math.sqrt(GRAVITY / k));
    this.ampSum = 0;
    this.setStorm(0.78);
  }
  setStorm(storm) {
    const s = ampScale(storm);
    this.ampSum = 0;
    for (let i = 0; i < WAVE_COUNT; i++) {
      const a = WAVE_DEFS[i][1] * s;
      this.amps[i] = a;
      this.ampSum += a;
      const [dx, dz] = this.dirs[i];
      this.uniform.value[i].set(dx, dz, a, WAVE_DEFS[i][2]);
    }
  }
  // 有效浪高 Hs = 4√m0（谱矩）
  hs() {
    let m0 = 0;
    for (let i = 0; i < WAVE_COUNT; i++) m0 += this.amps[i] * this.amps[i] * 0.5;
    return 4 * Math.sqrt(m0);
  }
  // CPU 采样：某世界坐标处的波面高度（与 GPU Gerstner 垂直位移一致）
  height(x, z, t) {
    let y = 0;
    for (let i = 0; i < WAVE_COUNT; i++) {
      const [dx, dz] = this.dirs[i];
      const k = this.ks[i];
      const f = k * (dx * x + dz * z - this.cs[i] * t);
      y += this.amps[i] * Math.sin(f);
    }
    return y;
  }
  // 归一化波峰高度 -1..1（用于浪尖水雾生成）
  crest(x, z, t) {
    return this.height(x, z, t) / Math.max(0.001, this.ampSum);
  }
}

// GPU Gerstner 求和（顶点着色器内联调用）
export const GERSTNER_GLSL = /* glsl */`
uniform vec4 uWaves[${WAVE_COUNT}];
uniform float uWaveTime;
uniform float uSteep;

vec3 gerstner(vec2 p, out vec3 outNormal, out float outCrest, out float outJac){
  vec3 disp = vec3(0.0);
  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);
  float hsum = 0.0;
  float amax = 0.0;
  for (int i = 0; i < ${WAVE_COUNT}; i++){
    vec2 d = uWaves[i].xy;
    float a = uWaves[i].z;
    float L = uWaves[i].w;
    float k = 6.28318530718 / L;
    float c = sqrt(9.81 / k);
    float f = k * (dot(d, p) - c * uWaveTime);
    float q = uSteep / (k * max(a, 1e-4) * ${WAVE_COUNT}.0);
    float sf = sin(f);
    float cf = cos(f);
    disp += vec3(q * a * d.x * cf, a * sf, q * a * d.y * cf);
    float wa = k * a;
    tangent  += vec3(-q * d.x * d.x * wa * sf, d.x * wa * cf, -q * d.x * d.y * wa * sf);
    binormal += vec3(-q * d.x * d.y * wa * sf, d.y * wa * cf, -q * d.y * d.y * wa * sf);
    hsum += a * sf;
    amax += a;
  }
  outNormal = normalize(cross(binormal, tangent));
  outCrest = hsum / max(amax, 1e-4);
  outJac = tangent.x * binormal.z - tangent.z * binormal.x;
  return disp;
}
`;