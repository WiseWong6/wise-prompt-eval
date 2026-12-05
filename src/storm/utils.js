// 通用工具：噪声、画布贴图、数学辅助
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// 帧率无关的指数趋近
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 3D 值噪声（用于岩石位移等 CPU 端造型）
const P = new Uint8Array(512);
{
  const rnd = mulberry32(1337);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function grad(h, x, y, z) {
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
}
export function noise3(x, y, z) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
  x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
  const u = fade(x), v = fade(y), w = fade(z);
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z;
  const B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  return lerp(
    lerp(
      lerp(grad(P[AA] & 15, x, y, z), grad(P[BA] & 15, x - 1, y, z), u),
      lerp(grad(P[AB] & 15, x, y - 1, z), grad(P[BB] & 15, x - 1, y - 1, z), u), v),
    lerp(
      lerp(grad(P[AA + 1] & 15, x, y, z - 1), grad(P[BA + 1] & 15, x - 1, y, z - 1), u),
      lerp(grad(P[AB + 1] & 15, x, y - 1, z - 1), grad(P[BB + 1] & 15, x - 1, y - 1, z - 1), u), v), w);
}
export function fbm3(x, y, z, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * noise3(x * f, y * f, z * f); f *= 2.03; a *= 0.5; }
  return s;
}

// GLSL 共享噪声块（值噪声 + fbm）
export const NOISE_GLSL = /* glsl */`
float hash21(vec2 p){
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++){
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return s;
}
float fbm3o(vec2 p){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++){
    s += a * vnoise(p);
    p = p * 2.11 + vec2(11.7, 5.3);
    a *= 0.5;
  }
  return s;
}
`;

// 柔和圆形粒子贴图（水雾/泡沫用）
export function makeSoftTexture(size = 64, hardness = 0.0) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35 + hardness * 0.3, 'rgba(255,255,255,0.85)');
  grd.addColorStop(0.75, 'rgba(255,255,255,0.25)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 驾驶室窗户：暖光 + 窗棂
export function makeWindowTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#101418';
  g.fillRect(0, 0, 256, 128);
  const rnd = mulberry32(7);
  const cols = 6, rows = 2;
  const pw = 256 / cols, ph = 128 / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const warm = 0.75 + rnd() * 0.25;
      const grd = g.createLinearGradient(0, j * ph, 0, (j + 1) * ph);
      grd.addColorStop(0, `rgba(255,${(214 * warm) | 0},${(150 * warm) | 0},1)`);
      grd.addColorStop(1, `rgba(255,${(170 * warm) | 0},${(96 * warm) | 0},1)`);
      g.fillStyle = grd;
      g.fillRect(i * pw + 5, j * ph + 6, pw - 10, ph - 12);
      // 窗内暗影（仪表台剪影）
      g.fillStyle = 'rgba(30,20,10,0.55)';
      g.fillRect(i * pw + 5, j * ph + ph - 16, pw - 10, 10);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 石砌纹理：砂浆缝 + 斑驳
export function makeStoneTexture(base = '#e6e1d5', joint = '#9a958a') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(21);
  // 斑驳
  for (let i = 0; i < 900; i++) {
    const a = rnd() * 0.09;
    g.fillStyle = rnd() > 0.5 ? `rgba(40,42,46,${a})` : `rgba(255,255,255,${a * 0.8})`;
    const s = 1 + rnd() * 5;
    g.fillRect(rnd() * 256, rnd() * 256, s, s);
  }
  // 水平砂浆缝
  g.strokeStyle = joint;
  g.lineWidth = 2;
  for (let y = 0; y <= 256; y += 22) {
    g.globalAlpha = 0.55;
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
  }
  // 竖直错缝
  g.lineWidth = 1.6;
  let row = 0;
  for (let y = 0; y < 256; y += 22) {
    const off = (row % 2) * 21;
    for (let x = off; x <= 256; x += 42) {
      g.globalAlpha = 0.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 22); g.stroke();
    }
    row++;
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// 渔网纹理
export function makeNetTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#2c3a2e';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(16,22,16,0.9)';
  g.lineWidth = 2;
  for (let i = -128; i < 256; i += 10) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
    g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke();
  }
  g.strokeStyle = 'rgba(120,140,110,0.25)';
  g.lineWidth = 1;
  for (let i = -128; i < 256; i += 10) {
    g.beginPath(); g.moveTo(i + 1, 0); g.lineTo(i + 129, 128); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// 甲板防滑纹理
export function makeDeckTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#4d5348';
  g.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(5);
  for (let i = 0; i < 1600; i++) {
    const a = rnd() * 0.12;
    g.fillStyle = rnd() > 0.5 ? `rgba(20,24,20,${a})` : `rgba(150,150,140,${a * 0.6})`;
    g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 3);
  }
  g.strokeStyle = 'rgba(25,28,25,0.5)';
  g.lineWidth = 2;
  for (let y = 0; y <= 256; y += 32) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}