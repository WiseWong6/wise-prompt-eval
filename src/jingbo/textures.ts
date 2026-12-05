import * as THREE from 'three';
import { fbm, mulberry32, valueNoise } from './utils';

function makeCanvas(w: number, h = w) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finish(canvas: HTMLCanvasElement, repeat = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  return tex;
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, alpha = 0.12) {
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (Math.random() * 2 - 1) * amount;
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
    if (alpha < 0.2) data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

/* Warm lime plaster: mottled, very low contrast, never cold white. */
export function makePlasterTexture() {
  const { canvas, ctx } = makeCanvas(512);
  const rng = mulberry32(401);
  ctx.fillStyle = '#e4d2ba';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 3 + rng() * 42;
    const light = rng() > 0.5;
    ctx.fillStyle = light
      ? `rgba(255,244,218,${0.012 + rng() * 0.035})`
      : `rgba(129,98,68,${0.008 + rng() * 0.025})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.4 + rng()), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine trowel strokes.
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 260; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    ctx.strokeStyle = `rgba(120,92,64,${0.02 + rng() * 0.04})`;
    ctx.beginPath();
    ctx.arc(x, y, 16 + rng() * 100, rng() * 6, rng() * 1.2 + 0.3);
    ctx.stroke();
  }
  grain(ctx, 512, 512, 8);
  return finish(canvas);
}

/* Irregular limestone ashlar, warm sand / pale umber. */
export function makeStoneTexture() {
  const { canvas, ctx } = makeCanvas(512);
  const rng = mulberry32(177);
  ctx.fillStyle = '#95836d';
  ctx.fillRect(0, 0, 512, 512);
  let y = -8;
  let row = 0;
  while (y < 512) {
    const h = 38 + rng() * 24;
    let x = row % 2 === 0 ? -30 : -70;
    while (x < 512) {
      const w = 52 + rng() * 54;
      const pad = 2.5;
      const shade = 0.9 + rng() * 0.17;
      const r = Math.round(193 * shade);
      const g = Math.round(178 * shade);
      const b = Math.round(156 * shade);
      const grd = ctx.createLinearGradient(x, y, x + w, y + h);
      grd.addColorStop(0, `rgb(${r + 9},${g + 8},${b + 6})`);
      grd.addColorStop(0.55, `rgb(${r},${g},${b})`);
      grd.addColorStop(1, `rgb(${r - 14},${g - 16},${b - 15})`);
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, w - pad * 2, h - pad * 2, 2 + rng() * 4);
      ctx.fill();
      // Speckled, weathered faces.
      for (let k = 0; k < 18; k++) {
        ctx.fillStyle = rng() > 0.4 ? `rgba(255,244,218,${rng() * 0.12})` : `rgba(62,50,38,${rng() * 0.12})`;
        ctx.fillRect(x + 4 + rng() * (w - 8), y + 4 + rng() * (h - 8), 0.8 + rng() * 2.2, 0.8 + rng() * 2.2);
      }
      // hairline crack in some stones
      if (rng() > 0.83) {
        ctx.strokeStyle = 'rgba(63,50,38,0.18)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.25, y + pad);
        ctx.lineTo(x + w * 0.45, y + h * 0.5);
        ctx.lineTo(x + w * 0.38, y + h - pad);
        ctx.stroke();
      }
      x += w;
    }
    y += h;
    row++;
  }
  grain(ctx, 512, 512, 12);
  return finish(canvas);
}

/* Continuous Mediterranean barrel tiles: narrow half-round runs down the
   slope, broken only by the shallow horizontal laps of each course. */
export function makeRoofTexture() {
  const { canvas, ctx } = makeCanvas(512);
  const rng = mulberry32(813);
  ctx.fillStyle = '#8f6c5b';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 10;
  const cw = 512 / cols;
  for (let col = 0; col < cols; col++) {
    const x = col * cw;
    const tint = 0.88 + rng() * 0.2;
    const grd = ctx.createLinearGradient(x, 0, x + cw, 0);
    grd.addColorStop(0, `rgba(${Math.round(98 * tint)},${Math.round(72 * tint)},${Math.round(60 * tint)},1)`);
    grd.addColorStop(0.16, `rgba(${Math.round(197 * tint)},${Math.round(163 * tint)},${Math.round(142 * tint)},1)`);
    grd.addColorStop(0.46, `rgba(${Math.round(241 * tint)},${Math.round(217 * tint)},${Math.round(195 * tint)},1)`);
    grd.addColorStop(0.72, `rgba(${Math.round(214 * tint)},${Math.round(177 * tint)},${Math.round(151 * tint)},1)`);
    grd.addColorStop(1, `rgba(${Math.round(104 * tint)},${Math.round(77 * tint)},${Math.round(64 * tint)},1)`);
    ctx.fillStyle = grd;
    ctx.fillRect(x, 0, cw + 0.5, 512);

    // A few soft patina streaks follow the fall of the tile.
    for (let i = 0; i < 5; i++) {
      const sx = x + cw * (0.22 + rng() * 0.56);
      ctx.strokeStyle = rng() > 0.5
        ? `rgba(255,241,219,${0.03 + rng() * 0.08})`
        : `rgba(74,52,42,${0.02 + rng() * 0.06})`;
      ctx.lineWidth = 1 + rng() * 5;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.bezierCurveTo(sx + (rng() - 0.5) * 9, 170, sx + (rng() - 0.5) * 11, 340, sx + (rng() - 0.5) * 8, 512);
      ctx.stroke();
    }
  }

  // The shallow laps between tile courses.
  const rows = 8;
  const rh = 512 / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rh;
    const shadow = ctx.createLinearGradient(0, y, 0, y + 11);
    shadow.addColorStop(0, 'rgba(50,33,26,0)');
    shadow.addColorStop(0.55, 'rgba(50,33,26,0.42)');
    shadow.addColorStop(1, 'rgba(50,33,26,0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(0, y, 512, 12);
    ctx.fillStyle = 'rgba(255,241,216,0.14)';
    ctx.fillRect(0, y + 12, 512, 2.3);
    // Chipped lower edges on a few tiles.
    for (let col = 0; col < cols; col++) {
      if (rng() > 0.78) {
        ctx.fillStyle = `rgba(76,54,43,${0.2 + rng() * 0.18})`;
        ctx.beginPath();
        ctx.ellipse(col * cw + cw * (0.2 + rng() * 0.6), y + 4, cw * 0.16, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Sparse lime bloom and weathering.
  for (let i = 0; i < 36; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    ctx.fillStyle = `rgba(255,243,218,${0.03 + rng() * 0.07})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + rng() * 22, 2 + rng() * 6, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  grain(ctx, 512, 512, 7);
  return finish(canvas);
}

/* Weathered timber: fine long grain and warm grey-brown. */
export function makeWoodTexture() {
  const { canvas, ctx } = makeCanvas(512);
  const rng = mulberry32(905);
  ctx.fillStyle = '#8d6446';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) {
    const x = rng() * 512;
    const w = 0.7 + rng() * 3.2;
    const light = rng() > 0.48;
    ctx.strokeStyle = light
      ? `rgba(216,178,135,${0.03 + rng() * 0.11})`
      : `rgba(56,38,27,${0.03 + rng() * 0.13})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    let xx = x;
    for (let y = -10; y < 522; y += 16) {
      xx += Math.sin(y * 0.026 + i) * 1.5;
      if (y === -10) ctx.moveTo(xx, y);
      else ctx.lineTo(xx, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 7; i++) {
    ctx.strokeStyle = `rgba(53,34,24,${0.18 + rng() * 0.12})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const x = rng() * 512;
    ctx.ellipse(x, rng() * 512, 4 + rng() * 8, 1.6 + rng() * 2, rng(), 0, Math.PI * 2);
    ctx.stroke();
  }
  grain(ctx, 512, 512, 11);
  return finish(canvas);
}

export function makePavingTexture() {
  const { canvas, ctx } = makeCanvas(512);
  const rng = mulberry32(309);
  ctx.fillStyle = '#7d6c56';
  ctx.fillRect(0, 0, 512, 512);
  const cell = 64;
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      const x = col * cell + (row % 2) * cell * 0.5 - 20;
      const y = row * cell - 12;
      const shade = 0.78 + rng() * 0.4;
      ctx.fillStyle = `rgb(${Math.round(186 * shade)},${Math.round(168 * shade)},${Math.round(140 * shade)})`;
      ctx.beginPath();
      ctx.roundRect(
        x + 2 + rng() * 4,
        y + 2 + rng() * 4,
        cell - 7 - rng() * 6,
        cell - 7 - rng() * 6,
        7 + rng() * 10
      );
      ctx.fill();
      ctx.strokeStyle = `rgba(255,243,220,${0.06 + rng() * 0.12})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  grain(ctx, 512, 512, 10);
  return finish(canvas);
}

export function makeSandDetailTexture() {
  const { canvas, ctx } = makeCanvas(512);
  const img = ctx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const n =
        0.55 * valueNoise(x * 0.055, y * 0.055) +
        0.3 * valueNoise(x * 0.15 + 31, y * 0.15 - 14) +
        0.15 * valueNoise(x * 0.42, y * 0.42 + 9);
      const v = Math.round(188 + n * 68);
      const i = (y * 512 + x) * 4;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(canvas);
}

/* Small soft foam collar used on flat quads at the waterline. */
export function makeFoamTexture() {
  const { canvas, ctx } = makeCanvas(256);
  const rng = mulberry32(44);
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2;
    const r = 72 + rng() * 34;
    const x = 128 + Math.cos(a) * r;
    const y = 128 + Math.sin(a) * r * 0.75;
    const size = 6 + rng() * 24;
    const g = ctx.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, 'rgba(255,255,250,0.7)');
    g.addColorStop(0.45, 'rgba(255,255,250,0.30)');
    g.addColorStop(1, 'rgba(255,255,250,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * 0.45, a, 0, Math.PI * 2);
    ctx.fill();
  }
  // A faint broken ring.
  ctx.strokeStyle = 'rgba(255,255,248,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(128, 128, 77, 55, 0, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeGlassTexture() {
  const { canvas, ctx } = makeCanvas(256, 512);
  const grd = ctx.createLinearGradient(0, 0, 256, 512);
  grd.addColorStop(0, '#758d83');
  grd.addColorStop(0.38, '#375451');
  grd.addColorStop(0.62, '#213b3a');
  grd.addColorStop(1, '#3d5b52');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 256, 512);
  // A pale sky reflection sliding across the pane.
  const shine = ctx.createLinearGradient(0, 0, 256, 512);
  shine.addColorStop(0, 'rgba(240,246,226,0)');
  shine.addColorStop(0.38, 'rgba(240,246,226,0.32)');
  shine.addColorStop(0.52, 'rgba(240,246,226,0.06)');
  shine.addColorStop(1, 'rgba(240,246,226,0)');
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, 256, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeRopeTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  ctx.fillStyle = '#b49a73';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = -128; i < 256; i += 10) {
    ctx.strokeStyle = 'rgba(76,58,38,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 80, 128);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,205,0.25)';
    ctx.beginPath();
    ctx.moveTo(i + 4, 0);
    ctx.lineTo(i + 84, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
