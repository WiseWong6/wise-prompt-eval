// 所有贴图都在启动时用 canvas 绘制：烟团图集、棕榈叶、木纹、茅草、黄铜铭牌、z 字母、环境贴图。
import * as THREE from 'three/webgpu';
import { makeRng } from './core.js';

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h, c);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ── 烟 / 汽 / 水滴 / 光斑图集：4×2 格，每格 128 ──────────────────────────
// 0–3 花椰菜烟团，4 圆水滴，5 雨丝，6 柔光，7 亮芯
export const CELL_PUFF = [0, 1, 2, 3];
export const CELL_DROP = 4;
export const CELL_STREAK = 5;
export const CELL_GLOW = 6;
export const CELL_SPARK = 7;

function drawPuff(g, x0, y0, S, rng, n) {
  const cx = x0 + S / 2, cy = y0 + S / 2 + S * 0.03, R = S * 0.36;
  const lobes = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.25, 0.25);
    const d = R * rng.range(0.5, 0.8);
    lobes.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.84, r: R * rng.range(0.44, 0.62) });
  }
  lobes.push({ x: cx, y: cy - R * 0.18, r: R * 0.84 });
  lobes.push({ x: cx, y: cy + R * 0.22, r: R * 0.7 });
  const extra = Math.round(n * 1.6);
  for (let i = 0; i < extra; i++) {
    const l = lobes[i % lobes.length];
    const a = rng.range(0, Math.PI * 2);
    lobes.push({ x: l.x + Math.cos(a) * l.r * 0.58, y: l.y + Math.sin(a) * l.r * 0.58, r: l.r * rng.range(0.4, 0.56) });
  }
  g.save();
  g.beginPath(); g.arc(cx, cy, S * 0.49, 0, Math.PI * 2); g.clip();
  for (const l of lobes) {
    const rg = g.createRadialGradient(l.x, l.y, l.r * 0.08, l.x, l.y, l.r);
    rg.addColorStop(0, 'rgba(255,255,255,0.96)');
    rg.addColorStop(0.6, 'rgba(255,255,255,0.74)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  g.restore();
  g.globalCompositeOperation = 'destination-in';
  const m = g.createRadialGradient(cx, cy, 0, cx, cy, S * 0.5);
  m.addColorStop(0, 'rgba(255,255,255,1)');
  m.addColorStop(0.68, 'rgba(255,255,255,0.94)');
  m.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = m;
  g.fillRect(x0, y0, S, S);
  g.globalCompositeOperation = 'source-over';
}

export function makeSmokeAtlas() {
  const rng = makeRng(4407);
  const S = 128;
  const tex = canvasTex(S * 4, S * 2, (g) => {
    drawPuff(g, 0, 0, S, rng, 9);
    drawPuff(g, S, 0, S, rng, 7);
    drawPuff(g, S * 2, 0, S, rng, 11);
    drawPuff(g, S * 3, 0, S, rng, 8);
    // 下排四格：圆水滴、雨丝、柔光、亮芯（画布坐标：y 从 S 到 2S，x 每格 S 宽）
    let rg = g.createRadialGradient(S * 0.46, S * 1.44, 2, S * 0.5, S * 1.5, S * 0.4);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    rg.addColorStop(0.8, 'rgba(255,255,255,0.35)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, S, S, S);
    // 雨丝（竖长）：先在细长的横向范围里画柔光带，再由着色器按 0.08 比例压窄
    rg = g.createRadialGradient(S * 1.5, S * 1.5, 0, S * 1.5, S * 1.5, S * 0.48);
    rg.addColorStop(0, 'rgba(255,255,255,0.95)');
    rg.addColorStop(0.5, 'rgba(255,255,255,0.5)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(S, S, S, S);
    // 柔光
    rg = g.createRadialGradient(S * 2.5, S * 1.5, 0, S * 2.5, S * 1.5, S * 0.5);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.22, 'rgba(255,255,255,0.62)');
    rg.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(S * 2, S, S, S);
    // 亮芯
    rg = g.createRadialGradient(S * 3.5, S * 1.5, 0, S * 3.5, S * 1.5, S * 0.5);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.16, 'rgba(255,255,255,0.95)');
    rg.addColorStop(0.36, 'rgba(255,255,255,0.35)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(S * 3, S, S, S);
  }, false);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// ── 棕榈叶：中脉 + 两侧细长小叶，alpha 镂空 ────────────────────────────
export function makeFrondTexture() {
  return canvasTex(256, 64, (g) => {
    g.clearRect(0, 0, 256, 64);
    g.lineCap = 'round';
    const N = 30;
    const cols = ['#4f8f2c', '#3e7a24', '#68a836', '#5a9a30'];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const x = 8 + t * 238;
      const len = 27 * (1 - t * 0.8);
      for (const sgn of [-1, 1]) {
        const sweep = 0.55 + t * 0.3;
        const ex = x + len * (0.55 + sweep * 0.5), ey = 32 + sgn * len * (0.92 - t * 0.25);
        g.strokeStyle = cols[(i + (sgn > 0 ? 1 : 0)) % cols.length];
        g.lineWidth = 3.6 * (1 - t * 0.55);
        g.beginPath();
        g.moveTo(x, 32);
        g.quadraticCurveTo(x + len * 0.25, 32 + sgn * len * 0.5, ex, ey);
        g.stroke();
      }
    }
    g.strokeStyle = '#a9c962';
    g.lineWidth = 3.2;
    g.beginPath(); g.moveTo(0, 32); g.lineTo(256, 32); g.stroke();
  });
}

// ── 树干：环状的段 ────────────────────────────────────────────────────
export function makeTrunkTexture() {
  const rng = makeRng(91);
  return canvasTex(64, 256, (g) => {
    g.fillStyle = '#8a6a44'; g.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 11) {
      g.fillStyle = `rgba(58,38,22,${rng.range(0.35, 0.6)})`;
      g.fillRect(0, y + rng.range(-1, 1), 64, rng.range(2.5, 4.5));
      g.fillStyle = 'rgba(214,180,130,0.22)';
      g.fillRect(0, y + 4, 64, 2);
    }
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(40,26,14,${rng.range(0.1, 0.3)})`;
      g.fillRect(rng.range(0, 64), rng.range(0, 256), rng.range(1, 3), rng.range(3, 9));
    }
  });
}

// ── 深色木底座 ────────────────────────────────────────────────────────
export function makeWoodTexture() {
  const rng = makeRng(1207);
  return canvasTex(1024, 256, (g) => {
    const base = g.createLinearGradient(0, 0, 0, 256);
    base.addColorStop(0, '#4a3020');
    base.addColorStop(0.5, '#3a2417');
    base.addColorStop(1, '#2c1a10');
    g.fillStyle = base; g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 260; i++) {
      const y = rng.range(0, 256);
      const amp = rng.range(1, 7), f = rng.range(0.004, 0.012), ph = rng.range(0, 6.28);
      g.strokeStyle = rng.next() < 0.6 ? `rgba(18,10,5,${rng.range(0.12, 0.4)})` : `rgba(122,84,52,${rng.range(0.08, 0.26)})`;
      g.lineWidth = rng.range(0.6, 2.4);
      g.beginPath();
      for (let x = 0; x <= 1024; x += 16) {
        const yy = y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.3 + ph * 2) * amp * 0.25;
        if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const x = rng.range(100, 900), y = rng.range(40, 210);
      for (let r = 3; r < 26; r += 3) {
        g.strokeStyle = `rgba(20,11,6,${0.3 - r * 0.01})`;
        g.lineWidth = 1.4;
        g.beginPath(); g.ellipse(x, y, r * 2.2, r * 0.8, 0, 0, Math.PI * 2); g.stroke();
      }
    }
    const sheen = g.createLinearGradient(0, 0, 1024, 0);
    sheen.addColorStop(0, 'rgba(255,220,180,0.07)');
    sheen.addColorStop(0.45, 'rgba(255,220,180,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.18)');
    g.fillStyle = sheen; g.fillRect(0, 0, 1024, 256);
  });
}

// ── 木屋墙板 / 茅草 ────────────────────────────────────────────────────
export function makePlankTexture() {
  const rng = makeRng(57);
  return canvasTex(256, 256, (g) => {
    const planks = 5;
    for (let i = 0; i < planks; i++) {
      const y = (i / planks) * 256;
      const tint = rng.range(-14, 14);
      g.fillStyle = `rgb(${194 + tint},${136 + tint},${80 + tint})`;
      g.fillRect(0, y, 256, 256 / planks);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(90,56,26,${rng.range(0.1, 0.3)})`;
        g.lineWidth = rng.range(0.6, 1.6);
        const yy = y + rng.range(4, 256 / planks - 4);
        g.beginPath(); g.moveTo(0, yy); g.lineTo(256, yy + rng.range(-2, 2)); g.stroke();
      }
      g.fillStyle = 'rgba(50,30,14,0.75)';
      g.fillRect(0, y, 256, 2);
      g.fillStyle = 'rgba(40,24,10,0.8)';
      g.beginPath(); g.arc(14, y + 256 / planks / 2, 2.2, 0, 6.283); g.arc(242, y + 256 / planks / 2, 2.2, 0, 6.283); g.fill();
    }
  });
}
export function makeThatchTexture() {
  const rng = makeRng(63);
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#c49644'; g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      for (let i = 0; i < 150; i++) {
        const x = rng.range(-10, 256), len = rng.range(16, 34), a = rng.range(1.2, 1.9);
        g.strokeStyle = rng.next() < 0.5 ? `rgba(140,96,36,${rng.range(0.3, 0.7)})` : `rgba(232,190,110,${rng.range(0.25, 0.6)})`;
        g.lineWidth = rng.range(1, 2.2);
        g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x + Math.cos(a) * len, y + 2 + Math.sin(a) * len); g.stroke();
      }
      g.fillStyle = 'rgba(70,44,14,0.55)'; g.fillRect(0, y, 256, 3);
      g.fillStyle = 'rgba(255,225,150,0.18)'; g.fillRect(0, y + 3, 256, 2);
    }
  });
}

// ── 黄铜铭牌：刻着岛屿编号 ─────────────────────────────────────────────
export function makeBrassTexture(seed) {
  const draw = (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#f3d98a'); grad.addColorStop(0.28, '#c99b45'); grad.addColorStop(0.55, '#efd07f'); grad.addColorStop(1, '#9c6d22');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    const rng = makeRng(7);
    for (let i = 0; i < 380; i++) {
      g.fillStyle = `rgba(${rng.next() < 0.5 ? '255,245,200' : '70,45,10'},${rng.range(0.03, 0.1)})`;
      g.fillRect(0, rng.range(0, h), w, rng.range(0.5, 1.6));
    }
    g.strokeStyle = 'rgba(70,45,10,0.55)'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    g.strokeStyle = 'rgba(255,245,200,0.5)'; g.lineWidth = 2; g.strokeRect(12, 12, w - 24, h - 24);
    for (const [x, y] of [[26, 26], [w - 26, 26], [26, h - 26], [w - 26, h - 26]]) {
      const rg = g.createRadialGradient(x - 3, y - 3, 1, x, y, 11);
      rg.addColorStop(0, '#fbe9ad'); rg.addColorStop(0.6, '#a9772c'); rg.addColorStop(1, '#6b4713');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, 10, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(50,30,6,0.8)'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(x - 6, y - 2); g.lineTo(x + 6, y + 2); g.stroke();
    }
    const label = `ISLAND Nº ${seed}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 60px "Fredoka", "Avenir Next Rounded", "Hiragino Maru Gothic ProN", "Yuanti SC", "PingFang SC", sans-serif';
    g.fillStyle = 'rgba(255,240,190,0.75)';
    g.fillText(label, w / 2, h / 2 + 3);
    g.fillStyle = '#3b2809';
    g.fillText(label, w / 2, h / 2);
  };
  const tex = canvasTex(512, 128, draw);
  // Fredoka 到位后重绘一次（失败也无妨，仍用回退字体）
  try {
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        const c = tex.image; const g = c.getContext('2d');
        g.clearRect(0, 0, c.width, c.height);
        draw(g, c.width, c.height);
        tex.needsUpdate = true;
      }).catch(() => {});
    }
  } catch (e) { /* 字体不可用 */ }
  return tex;
}

// ── 小龙的 “z” ─────────────────────────────────────────────────────────
export function makeZTexture() {
  return canvasTex(128, 128, (g) => {
    g.font = '700 96px "Fredoka", "Avenir Next Rounded", "Hiragino Maru Gothic ProN", "Yuanti SC", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,170,80,0.9)'; g.shadowBlur = 18;
    g.lineWidth = 10; g.strokeStyle = '#fff6e4'; g.lineJoin = 'round';
    g.strokeText('z', 64, 66);
    g.fillStyle = '#fff6e4';
    g.fillText('z', 64, 66);
  });
}

// ── 环境贴图（等距柱状）：摄影棚渐变 + 柔光箱 ──────────────────────────
export function makeEnvTexture() {
  const tex = canvasTex(512, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#b4bcc6');
    grad.addColorStop(0.42, '#7c828b');
    grad.addColorStop(0.52, '#4a4c52');
    grad.addColorStop(0.7, '#1e1f22');
    grad.addColorStop(1, '#0e0e10');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    const soft = (x, y, r, a) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, `rgba(255,252,245,${a})`); rg.addColorStop(0.4, `rgba(255,250,240,${a * 0.45})`); rg.addColorStop(1, 'rgba(255,250,240,0)');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    soft(w * 0.62, h * 0.3, 46, 1.0);      // 太阳方向的柔光箱
    soft(w * 0.18, h * 0.22, 90, 0.55);    // 大柔光箱
    soft(w * 0.9, h * 0.36, 60, 0.4);
  });
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

// ── 接触阴影 ───────────────────────────────────────────────────────────
export function makeContactShadow() {
  const tex = canvasTex(256, 256, (g, w, h) => {
    const rg = g.createRadialGradient(w / 2, h / 2, w * 0.16, w / 2, h / 2, w * 0.5);
    rg.addColorStop(0, 'rgba(0,0,0,0.82)');
    rg.addColorStop(0.5, 'rgba(0,0,0,0.55)');
    rg.addColorStop(0.8, 'rgba(0,0,0,0.16)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
  }, false);
  return tex;
}
