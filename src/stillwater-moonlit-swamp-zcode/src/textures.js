// Every surface in STILLWATER is painted here, at start-up, with canvas and a
// little periodic noise. No image files, nothing from an asset store.
import * as THREE from 'three';
import { C } from './config.js';
import { TAU, clamp, lerp, makeRng, makeCanvas, canvasTexture, coverageTexture, periodicNoise } from './util.js';

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** Tileable anisotropic noise: `cx` cells across the tile, `cy` cells down it. */
function tileNoise(size, cx, cy, seed, octaves = 1, gain = 0.5) {
  const out = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const fx = cx << o, fy = cy << o;
    const n = periodicNoise(seed + o * 131, gcd(fx, fy));
    for (let y = 0; y < size; y++) {
      const v = (y / size) * fy;
      for (let x = 0; x < size; x++) out[y * size + x] += amp * n((x / size) * fx, v);
    }
    total += amp;
    amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

function dataTexture(data, size, srgb = false) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Sky noise: three Perlin frequencies plus white, in the four channels. */
export function makeSkyNoise() {
  const s = 512, data = new Uint8Array(s * s * 4);
  const r = tileNoise(s, 5, 5, 11, 2), g = tileNoise(s, 20, 20, 23, 2), b = tileNoise(s, 80, 80, 37, 1);
  const rng = makeRng(5);
  for (let i = 0; i < s * s; i++) {
    data[i * 4] = clamp(128 + r[i] * 118, 0, 255);
    data[i * 4 + 1] = clamp(128 + g[i] * 118, 0, 255);
    data[i * 4 + 2] = clamp(128 + b[i] * 118, 0, 255);
    data[i * 4 + 3] = rng() * 255;
  }
  return dataTexture(data, s);
}

/** Water ripples: RG is a slope field, BA two independent noises for breakup. */
export function makeRippleNoise() {
  const s = 256, data = new Uint8Array(s * s * 4);
  const h = tileNoise(s, 8, 8, 77, 5, 0.58), b = tileNoise(s, 6, 6, 91, 3), a = tileNoise(s, 14, 14, 103, 2);
  let max = 1e-6;
  const sx = new Float32Array(s * s), sy = new Float32Array(s * s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const i = y * s + x;
      sx[i] = h[y * s + ((x + 1) % s)] - h[y * s + ((x + s - 1) % s)];
      sy[i] = h[((y + 1) % s) * s + x] - h[((y + s - 1) % s) * s + x];
      max = Math.max(max, Math.abs(sx[i]), Math.abs(sy[i]));
    }
  }
  for (let i = 0; i < s * s; i++) {
    data[i * 4] = clamp(128 + (sx[i] / max) * 230, 0, 255);
    data[i * 4 + 1] = clamp(128 + (sy[i] / max) * 230, 0, 255);
    data[i * 4 + 2] = clamp(128 + b[i] * 150, 0, 255);
    data[i * 4 + 3] = clamp(128 + a[i] * 150, 0, 255);
  }
  return dataTexture(data, s);
}

/** Bald-cypress bark: long fibrous vertical ridges, grey-brown. */
export function makeBark() {
  const s = 512, { canvas, ctx } = makeCanvas(s, s);
  const ridge = tileNoise(s, 26, 2, 3, 1), fiber = tileNoise(s, 104, 8, 17, 2), tone = tileNoise(s, 5, 5, 29, 2);
  const dark = hex(C.barkDark), light = hex(C.bark), grey = [0x8c, 0x88, 0x80];
  const img = ctx.createImageData(s, s);
  for (let i = 0; i < s * s; i++) {
    const v = clamp(0.5 + 0.62 * ridge[i] + 0.2 * fiber[i] + 0.22 * tone[i], 0, 1);
    const k = clamp(0.5 + 0.5 * fiber[i], 0, 1) * 0.22;
    for (let c = 0; c < 3; c++) img.data[i * 4 + c] = lerp(lerp(dark[c], light[c], v), grey[c], k);
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const rng = makeRng(9);
  for (let i = 0; i < 260; i++) {
    const x = rng() * s, y = rng() * s, len = rng.range(40, 230);
    ctx.strokeStyle = rng() < 0.55 ? `rgba(18,16,14,${rng.range(0.12, 0.3)})` : `rgba(178,172,160,${rng.range(0.08, 0.2)})`;
    ctx.lineWidth = rng.range(0.6, 2.4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + rng.range(-5, 5), y + len * 0.33, x + rng.range(-5, 5), y + len * 0.66, x + rng.range(-7, 7), y + len);
    ctx.stroke();
  }
  return canvasTexture(canvas);
}

/**
 * A puff of cypress foliage: many small flat shoots of needles, dense in the heart
 * and ragged at the rim, so a card reads as a soft mass rather than a starburst.
 */
export function makeFrond() {
	const s = 512, { canvas, ctx } = makeCanvas(s, s);
	const rng = makeRng(21);
	const palette = ['#1a281b', '#263b26', '#31492c', '#3d5734', '#4a6440'];
	const pick = () => (rng() < 0.1 ? '#65512f' : palette[rng.int(palette.length)]);
	const shoot = (x, y, angle, len) => {
		const droop = rng.range(0.0006, 0.0026);
		let a = angle, px = x, py = y;
		ctx.lineWidth = 1.3;
		ctx.strokeStyle = '#241f18';
		ctx.beginPath();
		ctx.moveTo(px, py);
		for (let d = 0; d < len; d += 3) {
			px += Math.cos(a) * 3;
			py += Math.sin(a) * 3;
			a += droop * 3 * (Math.cos(a) >= 0 ? 1 : -1);
			ctx.lineTo(px, py);
		}
		ctx.stroke();
		a = angle;
		px = x; py = y;
		for (let d = 0; d < len; d += 3.2) {
			px += Math.cos(a) * 3;
			py += Math.sin(a) * 3;
			a += droop * 3 * (Math.cos(a) >= 0 ? 1 : -1);
			if (d < len * 0.1) continue;
			const t = d / len;
			for (const side of [-1, 1]) {
				const ll = (1 - t * 0.5) * rng.range(9, 15);
				const la = a + side * rng.range(0.9, 1.3);
				ctx.strokeStyle = pick();
				ctx.lineWidth = rng.range(1.3, 2.0);
				ctx.beginPath();
				ctx.moveTo(px, py);
				ctx.lineTo(px + Math.cos(la) * ll, py + Math.sin(la) * ll);
				ctx.stroke();
			}
		}
	};
	for (let i = 0; i < 72; i++) {
		const r = Math.sqrt(rng()) * 200, th = rng() * TAU;
		const x = 256 + Math.cos(th) * r, y = 250 + Math.sin(th) * r * 0.92;
		const angle = th * 0.62 + (Math.PI / 2) * 0.38;   // leaning outwards and a little down
		shoot(x, y, angle, rng.range(48, 105));
	}
	return coverageTexture(canvas, { boost: 2.8 });
}

/** A hanging tress of Spanish moss: clumps of pale filaments that part and thin towards their tips. */
export function makeMoss() {
	const w = 128, h = 512, { canvas, ctx } = makeCanvas(w, h);
	const rng = makeRng(33);
	const tones = ['#59635a', '#727c71', '#8b958a', '#a5aea2', '#bcc3b8'];
	for (let k = 0; k < 16; k++) {
		const x0 = 64 + rng.range(-30, 30), y0 = rng.range(-8, 56);
		const spread = rng.range(16, 46), n = 9 + rng.int(8), reach = rng.range(170, 470);
		for (let i = 0; i < n; i++) {
			const drift = rng.range(-1, 1) * ((spread / reach) * 3);
			const curl = rng.range(0.04, 0.22), phase = rng() * TAU, amp = rng.range(0.5, 2.2);
			let x = x0 + rng.range(-5, 5), y = y0 + rng.range(0, 30);
			const len = reach * rng.range(0.45, 1.0);
			ctx.strokeStyle = tones[rng.int(tones.length)];
			ctx.lineWidth = rng.range(0.6, 1.5);
			ctx.beginPath();
			ctx.moveTo(x, y);
			for (let d = 0; d < len; d += 3) {
				x += drift + Math.sin(d * curl + phase) * amp * (0.3 + d / len);
				y += 3;
				ctx.lineTo(x, y);
			}
			ctx.stroke();
		}
	}
	return coverageTexture(canvas, { boost: 2.6 });
}

/** A single lily pad seen from above: radial veins, rust at the rim. */
export function makePad() {
  const s = 256, { canvas, ctx } = makeCanvas(s, s);
  const rng = makeRng(41);
  const c = s / 2, R = 120, notch = 0.2;
  ctx.beginPath();
  ctx.moveTo(c, c);
  ctx.arc(c, c, R, notch, TAU - notch);
  ctx.closePath();
  const g = ctx.createRadialGradient(c - 20, c - 20, 6, c, c, R);
  g.addColorStop(0, '#4a7a4c');
  g.addColorStop(0.6, C.pad);
  g.addColorStop(1, '#16291c');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let k = 0; k < 30; k++) {
    const a = notch + 0.16 + (TAU - notch * 2 - 0.32) * (k / 29) + rng.range(-0.03, 0.03);
    ctx.strokeStyle = `rgba(176,206,150,${rng.range(0.16, 0.34)})`;
    ctx.lineWidth = rng.range(1, 2);
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 8, c + Math.sin(a) * 8);
    ctx.quadraticCurveTo(c + Math.cos(a + 0.05) * R * 0.55, c + Math.sin(a + 0.05) * R * 0.55, c + Math.cos(a) * R, c + Math.sin(a) * R);
    ctx.stroke();
  }
  for (let k = 0; k < 16; k++) {
    const a = rng() * TAU, r = rng.range(R * 0.5, R * 1.02);
    const blot = ctx.createRadialGradient(c + Math.cos(a) * r, c + Math.sin(a) * r, 0, c + Math.cos(a) * r, c + Math.sin(a) * r, rng.range(14, 34));
    blot.addColorStop(0, `rgba(104,62,38,${rng.range(0.2, 0.45)})`);
    blot.addColorStop(1, 'rgba(104,62,38,0)');
    ctx.fillStyle = blot;
    ctx.fillRect(0, 0, s, s);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(74,44,30,0.75)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(c, c, R - 2.5, notch, TAU - notch);
  ctx.stroke();
  return canvasTexture(canvas, { repeat: false });
}

function noisyBase(size, base, amount, seed) {
  const { canvas, ctx } = makeCanvas(size, size);
  const n = tileNoise(size, 4, 4, seed, 3, 0.55);
  const rgb = hex(base);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 1 + n[i] * amount;
    for (let c = 0; c < 3; c++) img.data[i * 4 + c] = clamp(rgb[c] * v, 0, 255);
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, ctx };
}

/**
 * Deep blue working-boat paint: scuffs, chalky wear, rust weeping down, and the
 * registration number forward on each flank. Each flank reads one half of the
 * texture with the opposite U direction, so its number is the right way round.
 */
export function makeHullSkin(number) {
	const W = 1024, H = 512;
	const base = noisyBase(256, C.hull, 0.16, 51);
	const { canvas, ctx } = makeCanvas(W, H);
	for (let i = 0; i < (W / 256) * (H / 256); i++) ctx.drawImage(base.canvas, (i % 4) * 256, Math.floor(i / 4) * 256);
	const rng = makeRng(53);
	for (let i = 0; i < 300; i++) {
		const x = rng() * W, y = rng() * H, len = rng.range(8, 70);
		ctx.strokeStyle = rng() < 0.7 ? `rgba(196,206,214,${rng.range(0.05, 0.2)})` : `rgba(8,14,26,${rng.range(0.1, 0.3)})`;
		ctx.lineWidth = rng.range(0.5, 2);
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(x + len, y + rng.range(-3, 3));
		ctx.stroke();
	}
	for (let i = 0; i < 90; i++) {
		const x = rng() * W, y = rng() * H * 0.7, len = rng.range(20, 130);
		ctx.strokeStyle = `rgba(132,74,36,${rng.range(0.08, 0.26)})`;
		ctx.lineWidth = rng.range(1, 4);
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(x + rng.range(-4, 4), y + len);
		ctx.stroke();
	}
	// starboard reads the top half (x = 870), port the bottom half (x = 154)
	for (const [cx, top] of [[870, 28], [154, 284]]) {
		ctx.save();
		ctx.beginPath();
		ctx.rect(cx - 60, top, 120, 88);
		ctx.clip();
		ctx.fillStyle = '#e6e1d3';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.font = '700 78px "Helvetica Neue", "Arial Narrow", Arial, sans-serif';
		ctx.fillText(number, cx, top + 45);
		for (let i = 0; i < 40; i++) {
			ctx.strokeStyle = rng() < 0.75 ? C.hull : 'rgba(8,14,26,0.6)';
			ctx.lineWidth = rng.range(0.6, 2.6);
			const x = cx - 60 + rng() * 120, y = top + rng() * 88;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x + rng.range(-22, 22), y + rng.range(-6, 6));
			ctx.stroke();
		}
		ctx.restore();
	}
	return canvasTexture(canvas, { repeat: false });
}

/** Off-white cabin paint gone soft at the edges, streaked by rain. */
export function makeCabinPaint() {
  const s = 256, { canvas, ctx } = noisyBase(s, C.cabin, 0.05, 61);
  const rng = makeRng(63);
  for (let i = 0; i < 70; i++) {
    const x = rng() * s, y = rng() * s * 0.6, len = rng.range(30, 220);
    ctx.strokeStyle = rng() < 0.8 ? `rgba(62,56,46,${rng.range(0.03, 0.11)})` : `rgba(146,84,42,${rng.range(0.08, 0.2)})`;
    ctx.lineWidth = rng.range(1, 7);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.range(-3, 3), y + len);
    ctx.stroke();
  }
  return canvasTexture(canvas);
}

/** Worn deck planks. */
export function makeDeck() {
  const s = 256, { canvas, ctx } = makeCanvas(s, s);
  const rng = makeRng(71);
  const board = 32;
  for (let r = 0; r < s / board; r++) {
    const v = rng.range(0.8, 1.15);
    ctx.fillStyle = `rgb(${Math.round(123 * v)},${Math.round(106 * v)},${Math.round(85 * v)})`;
    ctx.fillRect(0, r * board, s, board);
    for (let k = 0; k < 16; k++) {
      const y = r * board + rng.range(2, board - 2);
      ctx.strokeStyle = `rgba(40,30,20,${rng.range(0.08, 0.24)})`;
      ctx.lineWidth = rng.range(0.5, 1.4);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(s * 0.3, y + rng.range(-2, 2), s * 0.7, y + rng.range(-2, 2), s, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(12,9,6,0.6)';
    ctx.fillRect(0, r * board, s, 2);
    ctx.fillRect(rng() * s, r * board, 2, board);
  }
  return canvasTexture(canvas);
}

/** A lit cabin window: warm inside, a shelf, something on it. */
export function makeWindow() {
  const s = 128, { canvas, ctx } = makeCanvas(s, s);
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#ffd99c');
  g.addColorStop(1, '#f08c3e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const lamp = ctx.createRadialGradient(38, 34, 2, 38, 34, 74);
  lamp.addColorStop(0, 'rgba(255,248,224,0.85)');
  lamp.addColorStop(1, 'rgba(255,248,224,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(110,44,8,0.6)';
  ctx.fillRect(0, 96, s, 5);
  ctx.fillRect(26, 74, 15, 22);
  ctx.fillRect(84, 80, 22, 16);
  ctx.fillStyle = 'rgba(14,12,11,0.96)';
  ctx.fillRect(61, 0, 6, s);
  ctx.fillRect(0, 60, s, 5);
  return canvasTexture(canvas, { repeat: false });
}

/** The boat's number, painted on, then chipped. */
export function makeNumber(text, color = '#e6e1d3') {
  const { canvas, ctx } = makeCanvas(256, 160);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 124px "Helvetica Neue", "Arial Narrow", Arial, sans-serif';
  ctx.fillText(text, 128, 86);
  const rng = makeRng(87);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = `rgba(0,0,0,${rng.range(0.25, 0.8)})`;
    ctx.lineWidth = rng.range(0.6, 3);
    const x = rng() * 256, y = rng() * 160;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.range(-26, 26), y + rng.range(-8, 8));
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(22,58,99,0.22)';
  ctx.fillRect(0, 0, 256, 160);
  ctx.globalCompositeOperation = 'source-over';
  return canvasTexture(canvas, { repeat: false });
}
