// 片尾混响拖尾：音乐 51.3 s 起的尾音 ⊛ 合成脉冲响应（指数衰减噪声，越往后越暗）
// 输出 assets/audio/reverb-tail.wav：51.3 → 61.5 s，淡入 51.3→54.0、淡出 59.8→61.5，峰值（400 ms RMS）-20 dBFS
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 48000;
const PROJ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../showreel-gpt62-sol-astra');
const T0 = 51.3;            // 源起点（全片时间）
const OUT_LEN = 10.5;       // 输出时长：51.3 → 61.8（覆盖告别三连 + 关机尾声）
const FADE_IN = 2.7;        // 51.3 → 54.0：音乐尾音快没时拖尾才接上
const FADE_OUT = [8.8, 10.5]; // 60.1 → 61.8（相对 T0）
const RT60 = 14;            // 衰减 60 dB 的时间
const IR_LEN = 11;          // 脉冲响应长度（秒）
const PRE = 0.03;           // 预延迟
const PEAK_DB = -20;        // 峰值 400 ms RMS（片内 data-volume 0.5，实际约 -26）

// ── 源：music.wav 51.3 s 起的立体声 ──
const buf = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', PROJ + '/assets/audio/music.wav', '-vn', '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
const n = Math.floor(buf.byteLength / 8);
const f = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + n * 8));
const src = [new Float64Array(n), new Float64Array(n)];
for (let i = 0; i < n; i++) { src[0][i] = f[2 * i]; src[1][i] = f[2 * i + 1]; }
const i0 = Math.round(T0 * SR);
const srcLen = n - i0;

// ── 脉冲响应 ──
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function gauss(r) { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
function makeIR(seed) {
  const r = rng(seed);
  const len = Math.round(IR_LEN * SR), pre = Math.round(PRE * SR);
  const x = new Float64Array(len);
  let lp = 0, hp = 0;
  const aHp = 1 - Math.exp((-2 * Math.PI * 150) / SR);
  for (let i = pre; i < len; i++) {
    const t = (i - pre) / SR;
    const fc = 5000 * Math.pow(900 / 5000, t / IR_LEN);          // 时变低通：5 kHz → 900 Hz
    const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
    lp += a * (gauss(r) - lp);
    hp += aHp * (lp - hp);                                         // 150 Hz 高通
    x[i] = lp - hp;
  }
  // 低通越窄能量越少：按 50 ms 分块归一到单位 RMS，包络才严格按 RT60 走
  const B = Math.round(0.05 * SR);
  for (let s = pre; s < len; s += B) {
    const e = Math.min(len, s + B);
    let p = 0; for (let i = s; i < e; i++) p += x[i] * x[i];
    const k = 1 / Math.sqrt(p / (e - s) + 1e-30);
    for (let i = s; i < e; i++) {
      const t = (i - pre) / SR;
      x[i] *= k * Math.exp((-6.908 * t) / RT60) * Math.min(1, t / 0.01);
    }
  }
  return x;
}

// ── FFT 卷积 ──
function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const tr = re[i]; re[i] = re[j]; re[j] = tr; const ti = im[i]; im[i] = im[j]; im[j] = ti; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
const N = 1 << Math.ceil(Math.log2(srcLen + Math.round(IR_LEN * SR)));
const outLen = Math.round(OUT_LEN * SR);
const out = [new Float64Array(outLen), new Float64Array(outLen)];
for (let ch = 0; ch < 2; ch++) {
  const a = new Float64Array(N), b = new Float64Array(N), c = new Float64Array(N), d = new Float64Array(N);
  for (let i = 0; i < srcLen; i++) a[i] = src[ch][i0 + i];
  c.set(makeIR(20261206 + ch * 7919));
  fft(a, b, false); fft(c, d, false);
  for (let i = 0; i < N; i++) { const re = a[i] * c[i] - b[i] * d[i], im = a[i] * d[i] + b[i] * c[i]; a[i] = re; b[i] = im; }
  fft(a, b, true);
  for (let i = 0; i < outLen; i++) out[ch][i] = a[i];
}

// ── 淡入淡出 ──
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
for (let i = 0; i < outLen; i++) {
  const t = i / SR;
  const g = smooth(t / FADE_IN) * (1 - smooth((t - FADE_OUT[0]) / (FADE_OUT[1] - FADE_OUT[0])));
  out[0][i] *= g; out[1][i] *= g;
}

// ── 归一：峰值 400 ms RMS（两声道平均功率）= PEAK_DB ──
const W = Math.round(0.4 * SR);
let peak = 0;
for (let s = 0; s + W <= outLen; s += W / 4) {
  let p = 0;
  for (let i = s; i < s + W; i++) p += out[0][i] * out[0][i] + out[1][i] * out[1][i];
  peak = Math.max(peak, p / (2 * W));
}
const gain = Math.pow(10, PEAK_DB / 20) / Math.sqrt(peak);
for (let ch = 0; ch < 2; ch++) for (let i = 0; i < outLen; i++) out[ch][i] *= gain;

// ── 写 24 bit / 48 kHz 立体声 WAV ──
const data = Buffer.alloc(outLen * 6);
for (let i = 0; i < outLen; i++) {
  for (let ch = 0; ch < 2; ch++) {
    const v = Math.max(-8388608, Math.min(8388607, Math.round(out[ch][i] * 8388607)));
    data.writeIntLE(v, i * 6 + ch * 3, 3);
  }
}
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8);
head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
head.writeUInt32LE(SR, 24); head.writeUInt32LE(SR * 6, 28); head.writeUInt16LE(6, 32); head.writeUInt16LE(24, 34);
head.write('data', 36); head.writeUInt32LE(data.length, 40);
fs.writeFileSync(PROJ + '/assets/audio/reverb-tail.wav', Buffer.concat([head, data]));

// ── 电平剖面（每 0.5 s）──
const prof = [];
for (let s = 0; s < outLen; s += SR / 2) {
  const e = Math.min(outLen, s + SR / 2);
  let p = 0; for (let i = s; i < e; i++) p += out[0][i] * out[0][i] + out[1][i] * out[1][i];
  prof.push((T0 + s / SR).toFixed(1) + ':' + (10 * Math.log10(p / (2 * (e - s)) + 1e-20)).toFixed(1));
}
console.log('gain', gain.toFixed(4), '| RMS dB 每 0.5 s：', prof.join(' '));
