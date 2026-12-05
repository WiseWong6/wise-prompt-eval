import * as THREE from 'three';
import { BLOCK, mulberry32 } from './constants.js';

function canvas2d(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

function textureFromCanvas(canvas, { srgb = true, anisotropy = 8 } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function addFineNoise(ctx, w, h, amount, seed = 1, alpha = 0.08) {
  const r = mulberry32(seed);
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (r() - 0.5) * amount;
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
    if (alpha < 1) {
      // Mostly used on already opaque surfaces; this keeps the call cheap.
      data[i + 3] = Math.min(255, data[i + 3]);
    }
  }
  ctx.putImageData(image, 0, 0);
}

/* ----------------------------------------------------------------------- */
/* Concrete apron                                                          */
/* ----------------------------------------------------------------------- */

export function makeConcreteTextures() {
  const W = 2048;
  const H = 640;
  const { canvas, ctx } = canvas2d(W, H);
  const r = mulberry32(51781);

  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#b5b6ae');
  g.addColorStop(0.45, '#c0c0b7');
  g.addColorStop(1, '#a9aca4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Broad, faint pour patches and damp tonal variation.
  for (let i = 0; i < 24; i++) {
    const x = r() * W;
    const y = r() * H;
    const rad = 80 + r() * 360;
    const rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() > 0.46;
    rg.addColorStop(0, dark ? 'rgba(78,84,78,0.09)' : 'rgba(242,241,229,0.12)');
    rg.addColorStop(1, 'rgba(120,124,116,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Continuous slab joints.
  ctx.lineWidth = 2;
  for (let x = 118; x < W; x += 228) {
    ctx.strokeStyle = 'rgba(67,73,68,0.30)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (r() - 0.5) * 7, H);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(247,245,231,0.16)';
    ctx.beginPath();
    ctx.moveTo(x + 2, 0);
    ctx.lineTo(x + 2 + (r() - 0.5) * 7, H);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(65,71,66,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.54);
  ctx.lineTo(W, H * 0.55);
  ctx.stroke();

  // Faint hairline cracks and patch repairs.
  for (let i = 0; i < 30; i++) {
    let x = r() * W;
    let y = r() * H;
    ctx.strokeStyle = `rgba(69,73,66,${0.08 + r() * 0.14})`;
    ctx.lineWidth = 0.7 + r() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 5; j++) {
      x += 10 + r() * 42;
      y += (r() - 0.5) * 24;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = `rgba(86,90,83,${0.03 + r() * 0.06})`;
    ctx.beginPath();
    ctx.ellipse(r() * W, r() * H, 15 + r() * 80, 7 + r() * 26, r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Darker wheel paths parallel to the quay edge.
  for (const yy of [H * 0.72, H * 0.82, H * 0.90]) {
    const tyre = ctx.createLinearGradient(0, yy - 8, 0, yy + 8);
    tyre.addColorStop(0, 'rgba(55,57,53,0)');
    tyre.addColorStop(0.5, 'rgba(55,57,53,0.09)');
    tyre.addColorStop(1, 'rgba(55,57,53,0)');
    ctx.fillStyle = tyre;
    ctx.fillRect(0, yy - 8, W, 16);
  }

  // Painted safety line close to the water edge.
  const edgeY = H * 0.938;
  ctx.save();
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(213,184,73,0.78)';
  ctx.beginPath();
  ctx.moveTo(0, edgeY);
  ctx.lineTo(W, edgeY);
  ctx.stroke();
  for (let i = 0; i < 90; i++) {
    const x = r() * W;
    const w = 8 + r() * 38;
    ctx.fillStyle = `rgba(${160 + r() * 30},${150 + r() * 20},${120 + r() * 25},${0.08 + r() * 0.16})`;
    ctx.fillRect(x, edgeY + (r() - 0.5) * 9, w, 1.6 + r() * 2.2);
  }
  ctx.restore();

  // Weathered white bay markings and the berth number.
  ctx.save();
  ctx.translate(W * 0.735, H * 0.18);
  ctx.rotate(-0.006);
  ctx.font = '700 116px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(237,235,220,0.25)';
  ctx.lineWidth = 3;
  ctx.strokeText('07', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(236,235,223,0.34)';
  ctx.lineWidth = 4;
  ctx.setLineDash([36, 28]);
  ctx.beginPath();
  ctx.moveTo(40, H * 0.64);
  ctx.lineTo(W * 0.40, H * 0.64);
  ctx.stroke();
  ctx.restore();

  // Small hatched safety patch near the landside crane rail.
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = '#d8c36e';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(W * 0.48 + i * 18, H * 0.455);
    ctx.lineTo(W * 0.48 + i * 18 - 16, H * 0.49);
    ctx.stroke();
  }
  ctx.restore();

  // Track grout lines, aligned with the 3D crane rails.
  for (const yv of [H * 0.915, H * 0.553]) {
    ctx.fillStyle = 'rgba(51,56,51,0.22)';
    ctx.fillRect(0, yv - 12, W, 24);
    ctx.fillStyle = 'rgba(233,229,210,0.12)';
    ctx.fillRect(0, yv - 9, W, 2);
  }

  addFineNoise(ctx, W, H, 24, 19);

  const map = textureFromCanvas(canvas, { anisotropy: 16 });

  // Separate low-contrast bump map so paint markings do not look embossed.
  const B = 1024;
  const b = canvas2d(B, Math.round(B * H / W));
  const bctx = b.ctx;
  bctx.fillStyle = '#858585';
  bctx.fillRect(0, 0, B, b.canvas.height);
  const br = mulberry32(1142);
  for (let i = 0; i < 2600; i++) {
    const shade = 100 + br() * 80;
    bctx.fillStyle = `rgba(${shade},${shade},${shade},${0.06 + br() * 0.15})`;
    bctx.fillRect(br() * B, br() * b.canvas.height, 1 + br() * 3, 1 + br() * 2);
  }
  for (let x = 59; x < B; x += 114) {
    bctx.fillStyle = 'rgba(30,30,30,0.27)';
    bctx.fillRect(x, 0, 2, b.canvas.height);
  }
  const bump = textureFromCanvas(b.canvas, { srgb: false, anisotropy: 8 });

  return { map, bump };
}

/* ----------------------------------------------------------------------- */
/* Container atlas                                                         */
/* ----------------------------------------------------------------------- */

export const CONTAINER_REGIONS = {
  side40: { x: 12, y: 12, w: 1000, h: 296 },
  side20: { x: 12, y: 324, w: 500, h: 296 },
  end: { x: 524, y: 324, w: 228, h: 296 },
  top: { x: 12, y: 636, w: 1000, h: 192 },
  bottom: { x: 524, y: 636, w: 220, h: 192 },
};

function nrStencil(seed) {
  const letters = 'NISUBCELM';
  const r = mulberry32(seed + 7);
  let out = '';
  for (let i = 0; i < 4; i++) out += letters[Math.floor(r() * letters.length)];
  out += ' ' + String(100000 + Math.floor(r() * 899999));
  return out;
}

function drawCorrugatedSide(ctx, x, y, w, h, ribs, seed, withDoors = false) {
  const r = mulberry32(seed);
  ctx.fillStyle = '#e9e9e2';
  ctx.fillRect(x, y, w, h);

  const ribW = w / ribs;
  for (let i = 0; i < ribs; i++) {
    const rx = x + i * ribW;
    const shade = 188 + ((i * 37) % 25);
    const grad = ctx.createLinearGradient(rx, 0, rx + ribW, 0);
    grad.addColorStop(0, 'rgba(76,80,75,0.40)');
    grad.addColorStop(0.16, 'rgba(119,123,116,0.18)');
    grad.addColorStop(0.30, `rgba(${shade + 53},${shade + 53},${shade + 47},0.34)`);
    grad.addColorStop(0.50, 'rgba(255,255,248,0.28)');
    grad.addColorStop(0.68, 'rgba(111,114,107,0.22)');
    grad.addColorStop(0.84, 'rgba(238,237,228,0.14)');
    grad.addColorStop(1, 'rgba(80,84,78,0.33)');
    ctx.fillStyle = grad;
    ctx.fillRect(rx, y + 2, ribW + 1, h - 4);
    ctx.fillStyle = 'rgba(58,62,57,0.30)';
    ctx.fillRect(rx, y + 2, 1.5, h - 4);
    ctx.fillStyle = 'rgba(255,255,247,0.11)';
    ctx.fillRect(rx + ribW * 0.44, y + 4, 1, h - 8);
  }

  // Top and bottom rails.
  const railH = Math.max(8, h * 0.055);
  ctx.fillStyle = 'rgba(77,81,76,0.32)';
  ctx.fillRect(x, y, w, railH);
  ctx.fillRect(x, y + h - railH, w, railH);
  ctx.fillStyle = 'rgba(253,252,242,0.24)';
  ctx.fillRect(x, y + railH, w, 2);
  ctx.fillRect(x, y + h - railH - 2, w, 2);

  // End frames.
  const endW = Math.max(9, w * 0.018);
  ctx.fillStyle = 'rgba(74,78,73,0.38)';
  ctx.fillRect(x, y, endW, h);
  ctx.fillRect(x + w - endW, y, endW, h);
  ctx.fillStyle = 'rgba(246,244,233,0.18)';
  ctx.fillRect(x + endW + 1, y + railH, 2, h - railH * 2);
  ctx.fillRect(x + w - endW - 3, y + railH, 2, h - railH * 2);

  if (withDoors) {
    const seam = x + w * 0.5;
    ctx.strokeStyle = 'rgba(65,69,64,0.33)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(seam, y + railH + 4);
    ctx.lineTo(seam, y + h - railH - 4);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const bx = x + w * (0.19 + i * 0.205);
      ctx.fillStyle = 'rgba(86,89,83,0.50)';
      ctx.fillRect(bx, y + railH + 5, 3, h - railH * 2 - 10);
      ctx.fillStyle = 'rgba(54,58,54,0.65)';
      ctx.beginPath();
      ctx.arc(bx + 1.5, y + h * 0.56, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(bx - 3, y + h * 0.48, 10, 2.2);
    }
    ctx.fillStyle = 'rgba(70,74,69,0.30)';
    ctx.fillRect(x + endW, y + railH, 4, h - railH * 2);
    ctx.fillRect(x + w - endW - 4, y + railH, 4, h - railH * 2);
  }

  // A faint length/ID stencil and the tiny capacity placard.
  ctx.save();
  ctx.fillStyle = 'rgba(62,66,61,0.27)';
  ctx.font = `600 ${Math.max(7, h * 0.030)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText(nrStencil(seed), x + w * 0.11, y + h * 0.785);
  ctx.restore();

  ctx.save();
  ctx.translate(x + w * 0.055, y + h * 0.82);
  ctx.fillStyle = 'rgba(63,67,63,0.42)';
  ctx.fillRect(0, 0, w * 0.052, h * 0.11);
  ctx.fillStyle = 'rgba(246,244,233,0.36)';
  ctx.font = `600 ${Math.max(7, h * 0.036)}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText('MAX 30,480 KG', 4, h * 0.045);
  ctx.fillText('TARE 3,760 KG', 4, h * 0.09);
  ctx.restore();

  // Dirt, chips, and thin oxide runs.
  for (let i = 0; i < 50; i++) {
    const px = x + r() * w;
    const py = y + h * (0.25 + r() * 0.7);
    ctx.fillStyle = `rgba(${55 + r() * 40},${58 + r() * 35},${48 + r() * 30},${0.025 + r() * 0.075})`;
    ctx.fillRect(px, py, 1 + r() * 7, 1 + r() * 2);
  }
  for (let i = 0; i < 6; i++) {
    const px = x + r() * w;
    const grd = ctx.createLinearGradient(0, y + h * 0.2, 0, y + h * 0.86);
    grd.addColorStop(0, 'rgba(91,62,43,0.0)');
    grd.addColorStop(0.35, `rgba(91,62,43,${0.08 + r() * 0.09})`);
    grd.addColorStop(1, 'rgba(91,62,43,0.0)');
    ctx.fillStyle = grd;
    ctx.fillRect(px, y + h * 0.2, 1 + r() * 3, h * 0.66);
  }

  ctx.strokeStyle = 'rgba(247,246,236,0.16)';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

export function makeContainerAtlas() {
  const W = 1024;
  const H = 1024;
  const { canvas, ctx } = canvas2d(W, H);
  ctx.fillStyle = '#e9e9e2';
  ctx.fillRect(0, 0, W, H);

  const r = CONTAINER_REGIONS;

  drawCorrugatedSide(ctx, r.side40.x, r.side40.y, r.side40.w, r.side40.h, 33, 38001);
  drawCorrugatedSide(ctx, r.side20.x, r.side20.y, r.side20.w, r.side20.h, 17, 38002);
  drawCorrugatedSide(ctx, r.end.x, r.end.y, r.end.w, r.end.h, 2, 38003, true);

  // Container roof: corrugated sheet running across the short axis.
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.top.x, r.top.y, r.top.w, r.top.h);
  ctx.clip();
  ctx.fillStyle = '#deded5';
  ctx.fillRect(r.top.x, r.top.y, r.top.w, r.top.h);
  const tr = mulberry32(338);
  for (let i = 0; i < 26; i++) {
    const yy = r.top.y + 8 + (i / 26) * (r.top.h - 16);
    ctx.fillStyle = i % 2
      ? 'rgba(87,91,84,0.18)'
      : 'rgba(255,255,247,0.20)';
    ctx.fillRect(r.top.x + 4, yy, r.top.w - 8, 2 + tr() * 2);
  }
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = `rgba(70,73,66,${0.025 + tr() * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(r.top.x + tr() * r.top.w, r.top.y + tr() * r.top.h, 2 + tr() * 17, 1 + tr() * 4, tr() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(68,72,67,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(r.top.x + 3, r.top.y + 3, r.top.w - 6, r.top.h - 6);
  ctx.fillStyle = 'rgba(76,80,75,0.25)';
  ctx.fillRect(r.top.x, r.top.y, 10, r.top.h);
  ctx.fillRect(r.top.x + r.top.w - 10, r.top.y, 10, r.top.h);
  ctx.restore();

  ctx.fillStyle = '#4d504a';
  ctx.fillRect(r.bottom.x, r.bottom.y, r.bottom.w, r.bottom.h);
  ctx.fillStyle = 'rgba(213,211,196,0.12)';
  for (let i = 0; i < 15; i++) {
    ctx.fillRect(r.bottom.x + 10, r.bottom.y + 10 + i * 11, r.bottom.w - 20, 3);
  }

  // A few shared scuffs in the padding zones are harmless and add grain.
  addFineNoise(ctx, W, H, 10, 8831);

  const texture = textureFromCanvas(canvas, { anisotropy: 16 });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return { texture, regions: CONTAINER_REGIONS, size: { w: W, h: H } };
}

export function applyContainerFaceUVs(geometry, atlas, type = '40ft') {
  const uv = geometry.attributes.uv;
  const W = atlas.size.w;
  const H = atlas.size.h;

  // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z.
  // +X / -X use the door end, +Y the roof, -Y the underside,
  // and the long sides use their length-specific corrugation.
  const sides = type === '20ft' ? atlas.regions.side20 : atlas.regions.side40;
  const rects = [
    atlas.regions.end,
    atlas.regions.end,
    atlas.regions.top,
    atlas.regions.bottom,
    sides,
    sides,
  ];

  for (let f = 0; f < 6; f++) {
    const rect = rects[f];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      const u = uv.getX(idx);
      const v = uv.getY(idx);
      const nu = (rect.x + u * rect.w) / W;
      const nv = 1 - (rect.y + (1 - v) * rect.h) / H;
      uv.setXY(idx, nu, nv);
    }
  }
  uv.needsUpdate = true;
}

/* ----------------------------------------------------------------------- */
/* Hull paint                                                              */
/* ----------------------------------------------------------------------- */

export function makeHullTexture() {
  const W = 1024;
  const H = 512;
  const { canvas, ctx } = canvas2d(W, H);
  const r = mulberry32(9032);

  // v=1 is the deck, v=0 the keel. The hull texture is drawn full colour.
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#345558');
  g.addColorStop(0.42, '#294b50');
  g.addColorStop(0.47, '#2f5255');
  g.addColorStop(0.50, '#d8d6c8');
  g.addColorStop(0.525, '#d8d6c8');
  g.addColorStop(0.55, '#6b3f35');
  g.addColorStop(0.72, '#55332d');
  g.addColorStop(1, '#3a2925');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Plate seams.
  ctx.strokeStyle = 'rgba(13,27,27,0.33)';
  ctx.lineWidth = 1.2;
  for (let x = 0; x < W; x += W / 22) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (r() - 0.5) * 4, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += H / 12) {
    ctx.strokeStyle = 'rgba(140,168,161,0.07)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Drain stains and oxidation down the topsides.
  for (let i = 0; i < 25; i++) {
    const x = r() * W;
    const top = H * (0.10 + r() * 0.28);
    const grad = ctx.createLinearGradient(0, top, 0, top + H * (0.15 + r() * 0.25));
    grad.addColorStop(0, 'rgba(130,85,57,0.00)');
    grad.addColorStop(0.45, `rgba(130,85,57,${0.04 + r() * 0.09})`);
    grad.addColorStop(1, 'rgba(130,85,57,0.00)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, top, 1 + r() * 4, H * 0.38);
  }

  // Boot stripe wear.
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(40,71,70,${0.04 + r() * 0.1})`;
    ctx.fillRect(r() * W, H * (0.455 + r() * 0.09), 4 + r() * 30, 1 + r() * 2);
  }

  // Ship name on the forward topside, in quiet white capitals.
  ctx.save();
  ctx.translate(W * 0.79, H * 0.385);
  ctx.font = '600 19px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(225,226,213,0.78)';
  ctx.letterSpacing = '2px';
  ctx.fillText('BEIYU TRADER', 0, 0);
  ctx.font = '500 10px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(222,224,212,0.48)';
  ctx.fillText('NORTH ISLE · 07', 0, 18);
  ctx.restore();

  // Draught marks near the bow.
  ctx.save();
  ctx.translate(W * 0.905, H * 0.44);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = 'rgba(225,226,213,0.54)';
    ctx.fillRect(0, i * 16, 8 + (i % 2) * 8, 9);
  }
  ctx.restore();

  addFineNoise(ctx, W, H, 15, 118);
  return textureFromCanvas(canvas, { anisotropy: 8 });
}

/* ----------------------------------------------------------------------- */
/* Small utility maps                                                      */
/* ----------------------------------------------------------------------- */


export function makeConcreteSideTexture() {
  const W = 512;
  const H = 512;
  const { canvas, ctx } = canvas2d(W, H);
  const r = mulberry32(4491);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#8d938a');
  g.addColorStop(0.55, '#7b8279');
  g.addColorStop(0.82, '#6b746c');
  g.addColorStop(1, '#59625c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Faint formwork panels.
  for (let x = 32; x < W; x += 116) {
    ctx.strokeStyle = 'rgba(43,50,47,0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(213,218,204,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 2, 0);
    ctx.lineTo(x + 2, H);
    ctx.stroke();
  }
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = `rgba(32,38,34,${0.06 + r() * 0.10})`;
    ctx.beginPath();
    ctx.ellipse(r() * W, r() * H, 20 + r() * 80, 6 + r() * 30, r() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Damp, darker base and a pale salt bloom near the top edge.
  const base = ctx.createLinearGradient(0, H * 0.65, 0, H);
  base.addColorStop(0, 'rgba(25,44,41,0)');
  base.addColorStop(1, 'rgba(16,35,34,0.50)');
  ctx.fillStyle = base;
  ctx.fillRect(0, H * 0.6, W, H * 0.4);
  const bloom = ctx.createLinearGradient(0, 0, 0, H * 0.22);
  bloom.addColorStop(0, 'rgba(226,227,213,0.22)');
  bloom.addColorStop(1, 'rgba(226,227,213,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, W, H * 0.22);

  for (let i = 0; i < 2800; i++) {
    const shade = 50 + r() * 150;
    ctx.fillStyle = `rgba(${shade},${shade + 3},${shade},${0.02 + r() * 0.05})`;
    ctx.fillRect(r() * W, r() * H, 1 + r() * 2.5, 1 + r() * 1.5);
  }
  const tex = textureFromCanvas(canvas, { anisotropy: 8 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2.4, 1);
  return tex;
}

export function makeHazardTexture() {
  const W = 128;
  const H = 128;
  const { canvas, ctx } = canvas2d(W, H);
  ctx.fillStyle = '#242a27';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.rotate(-0.7);
  ctx.fillStyle = '#d5ad4f';
  for (let i = -W; i < W * 2; i += 34) {
    ctx.fillRect(i, -H, 16, H * 3);
  }
  ctx.restore();
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(38,39,33,${Math.random() * 0.14})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, Math.random() * 5, Math.random() * 2);
  }
  const tex = textureFromCanvas(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}

export function makeSoftBlobTexture() {
  const { canvas, ctx } = canvas2d(256, 256);
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  g.addColorStop(0, 'rgba(30,34,30,0.56)');
  g.addColorStop(0.42, 'rgba(31,35,31,0.25)');
  g.addColorStop(0.72, 'rgba(31,35,31,0.07)');
  g.addColorStop(1, 'rgba(31,35,31,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return textureFromCanvas(canvas);
}

export function makeFloorShadowTexture() {
  const W = 1024;
  const H = 768;
  const { canvas, ctx } = canvas2d(W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.filter = 'blur(54px)';
  ctx.fillStyle = 'rgba(42,54,51,0.36)';
  ctx.beginPath();
  ctx.roundRect(150, 132, 724, 504, 48);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.filter = 'blur(24px)';
  ctx.fillStyle = 'rgba(38,48,46,0.20)';
  ctx.beginPath();
  ctx.roundRect(230, 216, 564, 350, 38);
  ctx.fill();
  ctx.restore();
  return textureFromCanvas(canvas);
}

export function makeSparkleTexture() {
  const { canvas, ctx } = canvas2d(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,253,236,1)');
  g.addColorStop(0.16, 'rgba(255,249,218,0.95)');
  g.addColorStop(0.4, 'rgba(255,240,198,0.20)');
  g.addColorStop(1, 'rgba(255,240,198,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return textureFromCanvas(canvas);
}

export function makeEnvironmentMap(renderer) {
  const W = 1024;
  const H = 512;
  const { canvas, ctx } = canvas2d(W, H);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#c5d9d8');
  sky.addColorStop(0.20, '#e4ebe5');
  sky.addColorStop(0.42, '#f8f2e5');
  sky.addColorStop(0.53, '#f1e6d1');
  sky.addColorStop(0.62, '#9ba9a2');
  sky.addColorStop(0.80, '#5e6a64');
  sky.addColorStop(1, '#39433f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const sun = ctx.createRadialGradient(W * 0.23, H * 0.27, 2, W * 0.23, H * 0.27, 170);
  sun.addColorStop(0, 'rgba(255,252,232,1)');
  sun.addColorStop(0.11, 'rgba(255,245,208,0.72)');
  sun.addColorStop(0.38, 'rgba(255,236,190,0.14)');
  sun.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);

  // Large, soft studio reflections to give the glass long clean highlights.
  for (let i = 0; i < 3; i++) {
    const g = ctx.createLinearGradient(W * (0.55 + i * 0.10), 0, W * (0.62 + i * 0.10), 0);
    g.addColorStop(0, 'rgba(255,255,246,0)');
    g.addColorStop(0.44, `rgba(255,255,248,${0.10 + i * 0.025})`);
    g.addColorStop(1, 'rgba(255,255,246,0)');
    ctx.fillStyle = g;
    ctx.fillRect(W * 0.45, H * (0.10 + i * 0.10), W * 0.45, H * 0.13);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}

export { textureFromCanvas };
