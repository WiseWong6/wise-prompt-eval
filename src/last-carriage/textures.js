/* 最后一节车厢 · 程序化贴图（全部由 Canvas 生成，无外部素材） */
import * as THREE from 'three';
import { makeCanvas, makeRng, makeNoise, canvasTexture, roundRectPath } from './utils.js';

const cache = new Map();
const memo = (key, factory) => {
  if (!cache.has(key)) cache.set(key, factory());
  return cache.get(key);
};

function finish(canvas, repeat = 1, srgb = true) {
  const tex = canvasTexture(canvas, repeat, srgb);
  return tex;
}

function grain(ctx, w, h, rnd, amount = 26, alpha = 0.09) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#000';
  ctx.globalAlpha = 1;
}

function speckle(ctx, w, h, rnd, count, color, maxR = 1.6) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const r = rnd() * maxR + 0.2;
    ctx.globalAlpha = 0.15 + rnd() * 0.3;
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ---------- 木头（底座、车厢、道具） ---------- */
export function woodTexture(dark = true) {
  return memo(`wood:${dark}`, () => {
    const w = 512;
    const h = 512;
    const { canvas, ctx } = makeCanvas(w, h);
    const rnd = makeRng(dark ? 71 : 19);
    ctx.fillStyle = dark ? '#2a1c16' : '#5a3b27';
    ctx.fillRect(0, 0, w, h);
    // 木板
    const rows = 7;
    for (let i = 0; i < rows; i++) {
      const y = (i / rows) * h;
      const bh = h / rows;
      ctx.fillStyle = dark
        ? `hsl(${18 + rnd() * 8}, ${24 + rnd() * 8}%, ${9 + rnd() * 5}%)`
        : `hsl(${24 + rnd() * 8}, ${30 + rnd() * 10}%, ${22 + rnd() * 8}%)`;
      ctx.fillRect(0, y, w, bh - 2);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, y + bh - 2, w, 2);
      // 木纹
      for (let g = 0; g < 26; g++) {
        const yy = y + rnd() * bh;
        ctx.strokeStyle = `rgba(${dark ? '0,0,0' : '0,0,0'},${0.05 + rnd() * 0.12})`;
        ctx.lineWidth = 0.6 + rnd() * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, yy);
        for (let x = 0; x <= w; x += 16) {
          ctx.lineTo(x, yy + Math.sin(x * 0.02 + g) * (1.2 + rnd() * 1.5));
        }
        ctx.stroke();
      }
    }
    // 磨损
    speckle(ctx, w, h, rnd, 500, dark ? '#000' : '#1d120b', 1.4);
    grain(ctx, w, h, rnd, 14);
    return finish(canvas, 2);
  });
}

/* ---------- 灰泥墙面 ---------- */
export function plasterTexture(tint = '#b7a184') {
  return memo(`plaster:${tint}`, () => {
    const w = 512;
    const h = 512;
    const { canvas, ctx } = makeCanvas(w, h);
    const rnd = makeRng(133);
    const noise = makeNoise(88);
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, w, h);
    // 大块色斑
    for (let i = 0; i < 80; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 20 + rnd() * 90;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const dark = rnd() > 0.55;
      g.addColorStop(0, dark ? 'rgba(50,36,28,0.10)' : 'rgba(255,240,215,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // 水渍垂痕
    for (let i = 0; i < 18; i++) {
      const x = rnd() * w;
      const y = rnd() * h * 0.5;
      const len = 40 + rnd() * 160;
      const g = ctx.createLinearGradient(0, y, 0, y + len);
      g.addColorStop(0, 'rgba(40,34,26,0.14)');
      g.addColorStop(1, 'rgba(40,34,26,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 4 + rnd() * 14, len);
    }
    // 裂纹
    ctx.strokeStyle = 'rgba(46,36,27,0.35)';
    for (let i = 0; i < 5; i++) {
      let x = rnd() * w;
      let y = rnd() * h;
      ctx.lineWidth = 0.6 + rnd();
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 12; s++) {
        x += (rnd() - 0.5) * 26;
        y += 8 + rnd() * 18;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // 细颗粒
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.02 + rnd() * 0.05})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    grain(ctx, w, h, rnd, 12);
    // 轻微凹凸
    const bump = makeCanvas(w, h);
    const bd = bump.ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = noise.fbm(x * 0.02, y * 0.02, 4) * 0.5 + 0.5;
        const v = 140 + n * 70;
        const i = (y * w + x) * 4;
        bd.data[i] = bd.data[i + 1] = bd.data[i + 2] = v;
        bd.data[i + 3] = 255;
      }
    }
    bump.ctx.putImageData(bd, 0, 0);
    return { map: finish(canvas, 1), bump: finish(bump.canvas, 1, false) };
  });
}

/* ---------- 石砌墙 ---------- */
export function stoneTexture(variant = 'warm') {
  return memo(`stone:${variant}`, () => {
    const w = 512;
    const h = 512;
    const { canvas, ctx } = makeCanvas(w, h);
    const bumpCanvas = makeCanvas(w, h);
    const bctx = bumpCanvas.ctx;
    const rnd = makeRng(variant === 'cold' ? 911 : 422);
    const base = variant === 'cold' ? [84, 88, 92] : [122, 112, 96];
    ctx.fillStyle = `rgb(${base[0] - 28},${base[1] - 26},${base[2] - 22})`;
    ctx.fillRect(0, 0, w, h);
    bctx.fillStyle = '#5a5a5a';
    bctx.fillRect(0, 0, w, h);
    const rows = 8;
    const rowH = h / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 46;
      let x = -offset;
      while (x < w) {
        const bw = 58 + rnd() * 52;
        const bh = rowH - 6;
        const y = r * rowH + 3;
        const tint = (rnd() - 0.5) * 24;
        ctx.fillStyle = `rgb(${base[0] + tint},${base[1] + tint * 0.9},${base[2] + tint * 0.7})`;
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 2);
        // 石块内噪点
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 2, y + 2, bw - 4, bh - 2);
        ctx.clip();
        for (let i = 0; i < 26; i++) {
          ctx.fillStyle = `rgba(${20 + rnd() * 40},${18 + rnd() * 36},${14 + rnd() * 30},${0.08 + rnd() * 0.18})`;
          ctx.beginPath();
          ctx.arc(x + rnd() * bw, y + rnd() * bh, 1 + rnd() * 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(30,25,20,0.24)';
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(x + rnd() * bw, y + rnd() * bh);
          ctx.lineTo(x + rnd() * bw, y + rnd() * bh);
          ctx.stroke();
        }
        ctx.restore();
        bctx.fillStyle = `rgb(${190 + rnd() * 30},${190 + rnd() * 30},${190 + rnd() * 30})`;
        bctx.fillRect(x + 2, y + 2, bw - 4, bh - 2);
        x += bw;
      }
    }
    // 湿痕与苔藓
    for (let i = 0; i < 22; i++) {
      const x = rnd() * w;
      const y = h * (0.6 + rnd() * 0.4);
      const r = 14 + rnd() * 50;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(48,66,38,${0.10 + rnd() * 0.16})`);
      g.addColorStop(1, 'rgba(48,66,38,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    grain(ctx, w, h, rnd, 18);
    // 砖缝压暗
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = '#000';
    for (let r = 0; r <= rows; r++) ctx.fillRect(0, r * rowH - 2, w, 4);
    ctx.globalAlpha = 1;
    return { map: finish(canvas, 1), bump: finish(bumpCanvas.canvas, 1, false) };
  });
}

/* ---------- 板岩瓦 ---------- */
export function slateTexture() {
  return memo('slate', () => {
    const w = 512;
    const h = 512;
    const { canvas, ctx } = makeCanvas(w, h);
    const rnd = makeRng(77);
    ctx.fillStyle = '#33363f';
    ctx.fillRect(0, 0, w, h);
    const rows = 10;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 30;
      for (let x = -off; x < w; x += 62) {
        const g = 42 + rnd() * 22;
        ctx.fillStyle = `rgb(${g + 2},${g + 3},${g + 8})`;
        ctx.fillRect(x + 2, r * rh + 2, 58, rh - 2);
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(x + 2, r * rh + 1, 58, 2);
      }
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#0c0e12';
    for (let r = 0; r <= rows; r++) ctx.fillRect(0, r * rh - 1, w, 3);
    ctx.globalAlpha = 1;
    speckle(ctx, w, h, rnd, 240, '#9aa0a8', 1.1);
    return finish(canvas, 2);
  });
}

/* ---------- 树皮 ---------- */
export function barkTexture() {
  return memo('bark', () => {
    const w = 256;
    const h = 256;
    const { canvas, ctx } = makeCanvas(w, h);
    const bump = makeCanvas(w, h);
    const rnd = makeRng(303);
    ctx.fillStyle = '#3a2d24';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      const x = rnd() * w;
      const len = 20 + rnd() * 120;
      ctx.strokeStyle = `rgba(${18 + rnd() * 20},${14 + rnd() * 16},${10 + rnd() * 12},${0.3 + rnd() * 0.4})`;
      ctx.lineWidth = 1 + rnd() * 4;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 8 * (rnd() - 0.5), len * 0.4, x - 8 * (rnd() - 0.5), len * 0.8, x + 4, len);
      ctx.stroke();
    }
    speckle(ctx, w, h, rnd, 300, '#6f5b45', 1.2);
    bump.ctx.fillStyle = '#777';
    bump.ctx.fillRect(0, 0, w, h);
    bump.ctx.strokeStyle = '#222';
    for (let i = 0; i < 80; i++) {
      bump.ctx.lineWidth = 1 + rnd() * 3;
      const x = rnd() * w;
      bump.ctx.beginPath();
      bump.ctx.moveTo(x, 0);
      bump.ctx.lineTo(x + 6, h);
      bump.ctx.stroke();
    }
    return { map: finish(canvas, 2), bump: finish(bump.canvas, 2, false) };
  });
}

/* ---------- 泥土 / 苔藓地面 ---------- */
export function groundTexture() {
  return memo('ground', () => {
    const w = 512;
    const h = 512;
    const { canvas, ctx } = makeCanvas(w, h);
    const noise = makeNoise(5);
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = noise.fbm(x * 0.018, y * 0.018, 5) * 0.5 + 0.5;
        const m = noise.fbm(x * 0.05 + 9, y * 0.05 - 3, 3) * 0.5 + 0.5;
        const i = (y * w + x) * 4;
        // 苔绿 / 湿土混合
        const t = Math.pow(n, 1.2);
        img.data[i] = 104 + t * 68 + m * 20;
        img.data[i + 1] = 110 + t * 62 + m * 14;
        img.data[i + 2] = 76 + t * 40;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const rnd = makeRng(61);
    speckle(ctx, w, h, rnd, 700, '#2a2018', 1.6);
    speckle(ctx, w, h, rnd, 500, '#8a7a4c', 1.1);
    // 铜色落叶斑点
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = `rgba(${140 + rnd() * 50},${70 + rnd() * 40},${28 + rnd() * 26},${0.2 + rnd() * 0.5})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 1.4 + rnd() * 3, 0.9 + rnd() * 2, rnd() * 3.14, 0, 6.28);
      ctx.fill();
    }
    return finish(canvas, 3);
  });
}

/* ---------- 南瓜皮 ---------- */
export function pumpkinTexture() {
  return memo('pumpkin', () => {
    const w = 512;
    const h = 256;
    const { canvas, ctx } = makeCanvas(w, h);
    const bump = makeCanvas(w, h);
    const rnd = makeRng(515);
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const rib = Math.cos((x / w) * Math.PI * 2 * 11) * 0.5 + 0.5;
        const shade = 0.82 + rib * 0.28;
        const n = (rnd() - 0.5) * 10;
        img.data[i] = Math.min(255, 198 * shade + n);
        img.data[i + 1] = Math.min(255, 112 * shade + n);
        img.data[i + 2] = Math.min(255, 38 * shade + n * 0.4);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // 斑点与蜡质纹
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(${70 + rnd() * 60},${40 + rnd() * 40},${14 + rnd() * 20},${0.06 + rnd() * 0.13})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 8, 1 + rnd() * 4, rnd() * 3, 0, 6.28);
      ctx.fill();
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(255,220,170,${0.03 + rnd() * 0.05})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    // 凹凸：纵向沟槽 + 粗糙
    const b = bump.ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const groove = Math.pow(Math.abs(Math.cos((x / w) * Math.PI * 11)), 5);
        const n = rnd() * 18;
        const v = 120 + groove * 90 + n;
        b.data[i] = b.data[i + 1] = b.data[i + 2] = v;
        b.data[i + 3] = 255;
      }
    }
    bump.ctx.putImageData(b, 0, 0);
    return { map: finish(canvas, 1), bump: finish(bump.canvas, 1, false) };
  });
}

/* ---------- 窗户暖光 ---------- */
export function windowGlowTexture(hue = 'warm') {
  return memo(`window:${hue}`, () => {
    const w = 128;
    const h = 160;
    const { canvas, ctx } = makeCanvas(w, h);
    const warm = hue !== 'pale';
    const g = ctx.createRadialGradient(w * 0.5, h * 0.58, 4, w * 0.5, h * 0.58, w * 0.78);
    if (warm) {
      g.addColorStop(0, '#ffe6b0');
      g.addColorStop(0.45, '#f7b968');
      g.addColorStop(0.8, '#b96a2c');
      g.addColorStop(1, '#5b2c16');
    } else {
      g.addColorStop(0, '#e6f4f5');
      g.addColorStop(0.45, '#a9c6cc');
      g.addColorStop(0.8, '#4d6a74');
      g.addColorStop(1, '#1c2c33');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // 窗帘暗部
    ctx.fillStyle = warm ? 'rgba(90,45,22,0.28)' : 'rgba(20,40,46,0.3)';
    ctx.fillRect(0, 0, 12, h);
    ctx.fillRect(w - 12, 0, 12, h);
    ctx.fillStyle = 'rgba(40,24,14,0.22)';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    return finish(canvas, 1);
  });
}

/* ---------- 站钟 ---------- */
export function clockFaceTexture() {
  return memo('clock', () => {
    const s = 256;
    const { canvas, ctx } = makeCanvas(s, s);
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s / 2 - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(80,60,38,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.translate(s / 2, s / 2);
    ctx.strokeStyle = '#2c241c';
    ctx.fillStyle = '#2c241c';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const r1 = 104;
      const r2 = i % 5 === 0 ? 88 : 96;
      ctx.lineWidth = i % 5 === 0 ? 4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * r1, -Math.cos(a) * r1);
      ctx.lineTo(Math.sin(a) * r2, -Math.cos(a) * r2);
      ctx.stroke();
    }
    ctx.font = '600 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const nums = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    nums.forEach((n, i) => {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillText(n, Math.sin(a) * 68, -Math.cos(a) * 68);
    });
    // 11:59
    const hourA = ((11 + 59 / 60) / 12) * Math.PI * 2;
    const minA = (59 / 60) * Math.PI * 2;
    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(hourA) * 44, -Math.cos(hourA) * 44);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(minA) * 76, -Math.cos(minA) * 76);
    ctx.stroke();
    ctx.fillStyle = '#5c4529';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, 6.28);
    ctx.fill();
    // 玻璃反光
    ctx.globalAlpha = 0.12;
    const g = ctx.createLinearGradient(-100, -100, 80, 100);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, 6.28);
    ctx.fill();
    return finish(canvas, 1);
  });
}

/* ---------- 木牌文字 ---------- */
export function signTexture(lines, opts = {}) {
  const key = `sign:${lines.join('|')}:${JSON.stringify(opts)}`;
  return memo(key, () => {
    const w = opts.width || 512;
    const h = opts.height || 256;
    const { canvas, ctx } = makeCanvas(w, h);
    ctx.fillStyle = opts.bg || '#1c2a22';
    ctx.fillRect(0, 0, w, h);
    // 木纹
    const rnd = makeRng(88);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = `rgba(255,235,200,${0.02 + rnd() * 0.05})`;
      ctx.lineWidth = 1 + rnd() * 2;
      ctx.beginPath();
      ctx.moveTo(0, rnd() * h);
      ctx.lineTo(w, rnd() * h);
      ctx.stroke();
    }
    ctx.strokeStyle = opts.border || 'rgba(200,170,110,0.55)';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = opts.color || '#ead9b4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size = opts.fontSize || 62;
    ctx.font = opts.font || `600 ${size}px Georgia, serif`;
    const gap = opts.letterSpacing ?? 10;
    const totalH = lines.length * (size * 1.25);
    let y = h / 2 - totalH / 2 + size * 0.65;
    for (const line of lines) {
      const chars = [...line];
      const widths = chars.map((c) => ctx.measureText(c).width + gap);
      const total = widths.reduce((a, b) => a + b, 0) - gap;
      let x = w / 2 - total / 2;
      ctx.textAlign = 'left';
      chars.forEach((c, i) => {
        ctx.fillText(c, x, y);
        x += widths[i];
      });
      y += size * 1.25;
    }
    // 做旧
    const rnd2 = makeRng(19);
    speckle(ctx, w, h, rnd2, 160, '#000', 2);
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#4a2b14';
    ctx.fillRect(0, h - 30, w, 30);
    ctx.globalAlpha = 1;
    return finish(canvas, 1);
  });
}

/* ---------- 丰收旗 ---------- */
export function bannerTexture() {
  return memo('banner', () => {
    const w = 512;
    const h = 256;
    const { canvas, ctx } = makeCanvas(w, h);
    const rnd = makeRng(707);
    ctx.fillStyle = '#8d6a41';
    ctx.fillRect(0, 0, w, h);
    // 布料明暗
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(${rnd() > 0.5 ? '40,26,14' : '220,190,140'},${0.03 + rnd() * 0.09})`;
      ctx.fillRect(0, rnd() * h, w, 1 + rnd() * 22);
    }
    ctx.strokeStyle = 'rgba(60,36,18,0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    // 月亮与南瓜
    ctx.fillStyle = 'rgba(238,216,172,0.75)';
    ctx.beginPath();
    ctx.arc(88, 86, 42, 0, 6.28);
    ctx.fill();
    ctx.fillStyle = '#8d6a41';
    ctx.beginPath();
    ctx.arc(104, 74, 40, 0, 6.28);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,66,26,0.7)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(400 + i * 22, 92 + (i % 2) * 8, 17 - i * 3, 14 - i * 2, 0, 0, 6.28);
      ctx.fill();
    }
    ctx.fillStyle = '#efdcb2';
    ctx.textAlign = 'center';
    ctx.font = '600 54px Georgia, serif';
    ctx.fillText('HARVEST', w / 2, 118);
    ctx.font = '600 26px Georgia, serif';
    ctx.fillText('F E S T I V A L', w / 2, 158);
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('ALL HALLOWS EVE', w / 2, 196);
    // 撕裂
    ctx.fillStyle = 'rgba(20,12,8,0.5)';
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w - 30, 40);
    ctx.lineTo(w, 80);
    ctx.closePath();
    ctx.fill();
    return finish(canvas, 1);
  });
}

/* ---------- 底座铜牌 ---------- */
export function nameplateTexture() {
  return memo('nameplate', () => {
    const w = 512;
    const h = 128;
    const { canvas, ctx } = makeCanvas(w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#a98752');
    g.addColorStop(0.5, '#8a6a3c');
    g.addColorStop(1, '#6f512c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(30,22,12,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.fillStyle = '#241c11';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 34px Georgia, serif';
    ctx.fillText('T H E   L A S T   C A R R I A G E', w / 2, 52);
    ctx.font = '19px Georgia, serif';
    ctx.fillText('ALL HALLOWS · MDCCCXCIII', w / 2, 90);
    const rnd = makeRng(3);
    speckle(ctx, w, h, rnd, 100, '#2a2014', 1.2);
    return finish(canvas, 1);
  });
}

/* ---------- 雾 ---------- */
export function mistTexture() {
  return memo('mist', () => {
    const w = 512;
    const h = 256;
    const { canvas, ctx } = makeCanvas(w, h);
    const noise = makeNoise(17);
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const nx = x / w;
        const ny = y / h;
        const n = noise.fbm(nx * 4, ny * 4, 4) * 0.5 + 0.5;
        const edge = Math.pow(Math.sin(Math.PI * ny), 1.4) * Math.pow(Math.sin(Math.PI * nx), 0.7);
        const a = Math.pow(n, 2.2) * edge;
        img.data[i] = 190;
        img.data[i + 1] = 205;
        img.data[i + 2] = 220;
        img.data[i + 3] = Math.min(255, a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    return finish(canvas, 1, false);
  });
}

/* ---------- 烟 ---------- */
export function smokeTexture() {
  return memo('smoke', () => {
    const s = 128;
    const { canvas, ctx } = makeCanvas(s, s);
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.42)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const rnd = makeRng(9);
    for (let i = 0; i < 24; i++) {
      const x = s / 2 + (rnd() - 0.5) * s * 0.5;
      const y = s / 2 + (rnd() - 0.5) * s * 0.5;
      const r = 4 + rnd() * 16;
      const g2 = ctx.createRadialGradient(x, y, 0, x, y, r);
      g2.addColorStop(0, 'rgba(255,255,255,0.14)');
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    return finish(canvas, 1, false);
  });
}

/* ---------- 幽灵倒影（苍白面孔） ---------- */
export function ghostFaceTexture() {
  return memo('ghostface', () => {
    const w = 256;
    const h = 256;
    const { canvas, ctx } = makeCanvas(w, h);
    ctx.clearRect(0, 0, w, h);
    // 肩与脸
    ctx.fillStyle = 'rgba(214,232,230,0.5)';
    ctx.beginPath();
    ctx.ellipse(128, 214, 82, 64, 0, 0, 6.28);
    ctx.fill();
    const g = ctx.createRadialGradient(128, 108, 6, 128, 112, 86);
    g.addColorStop(0, 'rgba(236,244,240,0.85)');
    g.addColorStop(0.55, 'rgba(210,226,224,0.55)');
    g.addColorStop(1, 'rgba(200,220,220,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(128, 112, 62, 78, 0, 0, 6.28);
    ctx.fill();
    // 五官：极轻
    ctx.fillStyle = 'rgba(24,34,36,0.5)';
    ctx.beginPath();
    ctx.ellipse(106, 104, 7, 10, 0, 0, 6.28);
    ctx.ellipse(150, 104, 7, 10, 0, 0, 6.28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,52,52,0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(112, 146);
    ctx.quadraticCurveTo(128, 152, 144, 146);
    ctx.stroke();
    ctx.fillStyle = 'rgba(214,232,230,0.22)';
    ctx.fillRect(52, 172, 152, 2);
    return finish(canvas, 1, false);
  });
}

/* ---------- 冷调环境反射贴图 ---------- */
export function environmentTexture() {
  return memo('env', () => {
    const w = 512;
    const h = 256;
    const { canvas, ctx } = makeCanvas(w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#121a30');
    g.addColorStop(0.42, '#273451');
    g.addColorStop(0.55, '#4a4058');
    g.addColorStop(0.66, '#6b4a3a');
    g.addColorStop(1, '#17141c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // 地平线暖光（村庄灯火的反射）
    const warm = ctx.createRadialGradient(w * 0.28, h * 0.58, 2, w * 0.28, h * 0.58, w * 0.34);
    warm.addColorStop(0, 'rgba(255,180,100,0.5)');
    warm.addColorStop(1, 'rgba(255,180,100,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, w, h);
    const moon = ctx.createRadialGradient(w * 0.72, h * 0.28, 2, w * 0.72, h * 0.28, 120);
    moon.addColorStop(0, 'rgba(205,220,255,0.5)');
    moon.addColorStop(1, 'rgba(205,220,255,0)');
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, w, h);
    const tex = new THREE.CanvasTexture(canvas);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

/* ---------- 烟囱/窗户小招牌 ---------- */
export function ticketSignTexture() {
  return signTexture(['TICKETS'], {
    width: 384,
    height: 128,
    bg: '#2b241a',
    color: '#e8d3a7',
    fontSize: 54,
    letterSpacing: 12,
    border: 'rgba(190,150,90,0.5)',
  });
}
