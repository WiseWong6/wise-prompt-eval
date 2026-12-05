// 基础常量与工具：坐标、随机、噪声、半精度浮点、存储兜底、环境判断。
import { Vector3 } from 'three/webgpu';

export const TANK = 5;        // 水箱内壁半宽
export const Y_BOT = -2.5;    // 水箱内底
export const Y_TOP = 3.1;     // 玻璃上沿
export const SEA = 0;         // 海平面
export const STEP = 1 / 60;   // 模拟固定步长
export const DEFAULT_SEED = 1207;
export const LAND_TARGET = 0.5; // 造陆目标面积（世界单位²）

const params = new URLSearchParams(location.search);
export const DEMO = params.has('demo') || /demo/.test(location.hash);
// ?embed=1：被目录页内嵌时隐藏自身界面，只留可交互的场景（完整界面走「独立打开」的 href）
export const EMBED = !DEMO && params.get('embed') === '1';
export const FORCE_WEBGL = params.get('webgl') === '1';
export const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function pickQuality() {
  if (DEMO) return { N: 72, WS: 112, puffCap: 260, glowCap: 420, pixelCap: 1 };
  const mobile = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) ||
    Math.min(innerWidth, innerHeight) < 620 || innerWidth < 760;
  if (mobile) return { N: 88, WS: 128, puffCap: 380, glowCap: 520, pixelCap: 1.5 };
  return { N: 124, WS: 176, puffCap: 720, glowCap: 900, pixelCap: 1.5 };
}

// ── 随机与噪声（全部确定性，演示模式可复现）────────────────
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function makeRng(seed) {
  const r = mulberry32(seed >>> 0);
  return {
    next: r,
    range: (a, b) => a + (b - a) * r(),
    int: (a, b) => a + Math.floor(r() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(r() * arr.length)],
    sign: () => (r() < 0.5 ? -1 : 1),
  };
}

function ihash(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s | 0, 1103515245)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vnoise(x, y, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = ihash(ix, iy, s), b = ihash(ix + 1, iy, s);
  const c = ihash(ix, iy + 1, s), d = ihash(ix + 1, iy + 1, s);
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1;
}
export function fbm(x, y, s = 0, oct = 4) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * vnoise(x * f, y * f, s + i * 101);
    norm += amp; amp *= 0.5; f *= 2.03;
  }
  return sum / norm;
}

// ── 数学 ─────────────────────────────────────────────────
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
// smoothstep，支持 a>b 的反向写法
export function ss(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));

// ── 半精度浮点（half）编码：贴图用 HalfFloatType，设备无需 float32-filterable ──
const _f32 = new Float32Array(1);
const _u32 = new Uint32Array(_f32.buffer);
export function toHalf(v) {
  _f32[0] = v;
  const x = _u32[0];
  const sign = (x >>> 16) & 0x8000;
  const E = (x >>> 23) & 0xff;
  if (E === 0) return sign;
  const e = E - 112;
  if (e >= 31) return sign | 0x7bff;
  if (e <= 0) {
    const sh = 14 - e;
    return sh >= 24 ? sign : sign | ((((x & 0x7fffff) | 0x800000) >>> sh) & 0x3ff);
  }
  return sign | (e << 10) | ((x & 0x7fffff) >>> 13);
}

// ── 存储：沙盒 iframe 里 localStorage 会抛 SecurityError，退回内存 ──
const mem = new Map();
export function storeGet(key) {
  try { const v = localStorage.getItem(key); if (v !== null && v !== undefined) return v; } catch (e) { /* 沙盒中不可用 */ }
  return mem.has(key) ? mem.get(key) : null;
}
export function storeSet(key, value) {
  mem.set(key, value);
  try { localStorage.setItem(key, value); } catch (e) { /* 保存在内存里 */ }
}

// 屏幕坐标 → 世界，供 “×N” 弹窗使用
export function projectToScreen(camera, x, y, z, out) {
  const v = _proj.set(x, y, z).project(camera);
  out.x = (v.x * 0.5 + 0.5) * innerWidth;
  out.y = (-v.y * 0.5 + 0.5) * innerHeight;
  out.visible = v.z < 1;
  return out;
}
const _proj = new Vector3();
