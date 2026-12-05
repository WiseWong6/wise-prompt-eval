import * as THREE from 'three';
import { mulberry32 } from './constants.js';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function addNoise(ctx, w, h, seed, amount = 16, alpha = 1) {
  const rng = mulberry32(seed);
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (rng() - 0.5) * amount;
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
    data[i + 3] = Math.round(data[i + 3] * alpha);
  }
  ctx.putImageData(image, 0, 0);
}

export function makeRegolithTextures() {
  const W = 1024;
  const H = 768;
  const { canvas, ctx } = makeCanvas(W, H);
  const rng = mulberry32(40961);

  ctx.fillStyle = '#c8c8c2';
  ctx.fillRect(0, 0, W, H);

  // Broad dust drifts, with just enough colour to feel mineral.
  for (let i = 0; i < 80; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const rx = 30 + rng() * 230;
    const ry = 18 + rng() * 150;
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    const warm = rng() > 0.48;
    g.addColorStop(0, warm ? 'rgba(130,123,112,0.06)' : 'rgba(180,198,201,0.075)');
    g.addColorStop(1, 'rgba(168,171,164,0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
    ctx.restore();
  }

  // Dry, granular scree and glassy dust pins.
  for (let i = 0; i < 5400; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const s = rng() * rng() * 2.8 + 0.35;
    const dark = rng() > 0.34;
    ctx.fillStyle = dark
      ? `rgba(64,66,64,${0.045 + rng() * 0.15})`
      : `rgba(243,245,238,${0.035 + rng() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * (0.5 + rng() * 0.7), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // A few pebbles and tiny impact pits.
  for (let i = 0; i < 210; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 3 + rng() * rng() * 17;
    const g = ctx.createRadialGradient(x - r * 0.36, y - r * 0.4, 1, x, y, r);
    g.addColorStop(0, 'rgba(233,236,228,0.48)');
    g.addColorStop(0.45, 'rgba(103,107,103,0.24)');
    g.addColorStop(1, 'rgba(65,70,69,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.45 + rng() * 0.6), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 32; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 8 + rng() * 36;
    ctx.strokeStyle = `rgba(232,240,235,${0.04 + rng() * 0.055})`;
    ctx.lineWidth = 1 + rng();
    ctx.beginPath();
    ctx.arc(x, y, r, 0.1, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = 'rgba(71,76,74,0.06)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.9, r * 0.55, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  addNoise(ctx, W, H, 1977, 13, 1);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  // The terrain UVs run 0..1 across the slab, so any repeat other than 1
  // introduces a hard seam where the texture wraps. Clamp instead.
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(1, 1);
  map.anisotropy = 8;

  // A separate low-contrast bump field for the powdery surface.
  const bw = 512;
  const bh = 384;
  const bump = makeCanvas(bw, bh);
  bump.ctx.fillStyle = '#808080';
  bump.ctx.fillRect(0, 0, bw, bh);
  for (let i = 0; i < 7000; i++) {
    const x = rng() * bw;
    const y = rng() * bh;
    const r = 0.35 + rng() * rng() * 2.6;
    const light = rng() > 0.5;
    bump.ctx.fillStyle = light
      ? `rgba(255,255,255,${0.04 + rng() * 0.10})`
      : `rgba(0,0,0,${0.04 + rng() * 0.09})`;
    bump.ctx.beginPath();
    bump.ctx.ellipse(x, y, r, r * (0.5 + rng() * 0.65), rng() * Math.PI, 0, Math.PI * 2);
    bump.ctx.fill();
  }
  addNoise(bump.ctx, bw, bh, 821, 12, 1);
  const bumpMap = new THREE.CanvasTexture(bump.canvas);
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.repeat.set(1, 1);
  bumpMap.anisotropy = 8;

  return { map, bumpMap };
}

export function makeStoneTexture(seed = 1221, tint = '#b0aaa0', size = 512) {
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(seed);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 6 + rng() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rng() > 0.5 ? 'rgba(255,248,232,0.08)' : 'rgba(38,44,44,0.08)');
    g.addColorStop(1, 'rgba(120,120,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 1900; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.5 + rng() * 2.5;
    ctx.fillStyle = `rgba(55,52,48,${0.02 + rng() * 0.13})`;
    ctx.fillRect(x, y, r, r);
  }
  addNoise(ctx, size, size, seed + 7, 13, 1);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

export function makeEnvironmentMap(renderer) {
  const W = 1024;
  const H = 512;
  const { canvas, ctx } = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#25343f');
  g.addColorStop(0.26, '#6a7d89');
  g.addColorStop(0.49, '#bac7cc');
  g.addColorStop(0.55, '#73828d');
  g.addColorStop(0.72, '#29363d');
  g.addColorStop(1, '#0a1116');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const glow = (x, y, rx, ry, color) => {
    const gg = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    gg.addColorStop(0, color);
    gg.addColorStop(0.34, color.replace(/[\d.]+\)$/, '0.38)'));
    gg.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = gg;
    ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
    ctx.restore();
  };

  // A cool studio softbox above-left, a dim warm bounce at the front.
  glow(W * 0.32, H * 0.18, W * 0.28, H * 0.24, 'rgba(255,250,234,0.96)');
  glow(W * 0.8, H * 0.38, W * 0.18, H * 0.2, 'rgba(170,215,225,0.5)');
  glow(W * 0.45, H * 0.8, W * 0.45, H * 0.24, 'rgba(255,191,128,0.15)');
  ctx.fillStyle = 'rgba(255,255,248,0.12)';
  ctx.fillRect(W * 0.06, H * 0.08, W * 0.12, H * 0.5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

export function makeGlowTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,226,185,0.95)');
  g.addColorStop(0.18, 'rgba(255,190,125,0.55)');
  g.addColorStop(0.48, 'rgba(255,170,95,0.15)');
  g.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function makeContactShadowTexture() {
  const size = 1024;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(1.0, 0.72);
  ctx.filter = 'blur(32px)';
  const r = 345;
  const rr = 88;
  ctx.beginPath();
  ctx.moveTo(-r + rr, -r);
  ctx.lineTo(r - rr, -r);
  ctx.quadraticCurveTo(r, -r, r, -r + rr);
  ctx.lineTo(r, r - rr);
  ctx.quadraticCurveTo(r, r, r - rr, r);
  ctx.lineTo(-r + rr, r);
  ctx.quadraticCurveTo(-r, r, -r, r - rr);
  ctx.lineTo(-r, -r + rr);
  ctx.quadraticCurveTo(-r, -r, -r + rr, -r);
  ctx.closePath();
  const g = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r * 1.05);
  g.addColorStop(0, 'rgba(6,10,13,0.78)');
  g.addColorStop(0.58, 'rgba(8,12,15,0.68)');
  g.addColorStop(0.82, 'rgba(11,17,20,0.34)');
  g.addColorStop(1, 'rgba(12,20,24,0)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  // A faint pooling of cool light right under the resin, like a tabletop.
  const h = ctx.createRadialGradient(
    size * 0.52,
    size * 0.53,
    size * 0.04,
    size * 0.52,
    size * 0.53,
    size * 0.38
  );
  h.addColorStop(0, 'rgba(147,180,189,0.05)');
  h.addColorStop(0.6, 'rgba(100,135,148,0.018)');
  h.addColorStop(1, 'rgba(60,90,100,0)');
  ctx.fillStyle = h;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

