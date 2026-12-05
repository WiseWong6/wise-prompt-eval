import * as THREE from 'three';

export class RNG {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed >>> 0;
  }

  next(): number {
    let t = (this.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }

  int(a: number, b: number): number {
    return Math.floor(this.range(a, b + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.min(arr.length - 1, Math.floor(this.next() * arr.length))];
  }
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  return [canvas, ctx];
}

export function canvasTexture(
  canvas: HTMLCanvasElement,
  opts: {
    repeat?: [number, number];
    srgb?: boolean;
    nearest?: boolean;
    anisotropy?: number;
  } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(opts.repeat?.[0] ?? 1, opts.repeat?.[1] ?? 1);
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.magFilter = opts.nearest ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = opts.nearest ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
  tex.anisotropy = opts.anisotropy ?? 8;
  tex.needsUpdate = true;
  return tex;
}

export function cloneTexture(tex: THREE.Texture, repeatX = 1, repeatY = 1): THREE.Texture {
  const clone = tex.clone();
  clone.needsUpdate = true;
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.repeat.set(repeatX, repeatY);
  return clone;
}

function scatterBlobs(
  ctx: CanvasRenderingContext2D,
  rng: RNG,
  count: number,
  w: number,
  h: number,
  palette: string[],
  minR: number,
  maxR: number,
  alphaA = 0.1,
  alphaB = 0.28
) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = rng.range(alphaA, alphaB);
    ctx.fillStyle = rng.pick(palette);
    ctx.beginPath();
    const r = rng.range(minR, maxR);
    ctx.ellipse(rng.range(0, w), rng.range(0, h), r, r * rng.range(0.4, 1.2), rng.range(0, Math.PI), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function grain(ctx: CanvasRenderingContext2D, rng: RNG, w: number, h: number, count: number, alpha = 0.05) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = rng.range(alpha * 0.25, alpha);
    ctx.fillStyle = rng.chance(0.5) ? '#ffffff' : '#1d2522';
    const s = rng.range(0.6, 2.1);
    ctx.fillRect(rng.range(0, w), rng.range(0, h), s, s);
  }
  ctx.globalAlpha = 1;
}

export interface TextureLibrary {
  moss: THREE.CanvasTexture;
  gravel: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  paving: THREE.CanvasTexture;
  plaster: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  woodDark: THREE.CanvasTexture;
  woodPale: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  roof: THREE.CanvasTexture;
  shoji: THREE.CanvasTexture;
  paper: THREE.CanvasTexture;
  lantern: THREE.CanvasTexture;
  petal: THREE.CanvasTexture;
  leaf: THREE.CanvasTexture;
  maple: THREE.CanvasTexture;
  glow: THREE.CanvasTexture;
  blobShadow: THREE.CanvasTexture;
  plaque: THREE.CanvasTexture;
  offering: THREE.CanvasTexture;
  toriiPlaque: THREE.CanvasTexture;
  notice: THREE.CanvasTexture;
  leafSpray: THREE.CanvasTexture;
  blossomSpray: THREE.CanvasTexture;
  ema: THREE.CanvasTexture[];
}

export function createTextureLibrary(): TextureLibrary {
  const rng = new RNG(20261118);

  const moss = (() => {
    const [c, ctx] = makeCanvas(768, 768);
    const grad = ctx.createLinearGradient(0, 0, 768, 768);
    grad.addColorStop(0, '#739460');
    grad.addColorStop(0.42, '#648655');
    grad.addColorStop(0.72, '#78965e');
    grad.addColorStop(1, '#5b7b51');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 768, 768);
    scatterBlobs(ctx, rng, 320, 768, 768, ['#4b714b', '#8caa68', '#9cb573', '#5e8455', '#3f6547'], 7, 62, 0.06, 0.28);
    // Dry, sun-warmed patches
    scatterBlobs(ctx, rng, 72, 768, 768, ['#a6ad78', '#b2b383', '#8f9965'], 12, 58, 0.06, 0.17);
    // Tiny clover flecks
    for (let i = 0; i < 600; i++) {
      ctx.globalAlpha = rng.range(0.08, 0.25);
      ctx.fillStyle = rng.pick(['#b4c78a', '#4f744e', '#d2d6a4']);
      const x = rng.range(0, 768);
      const y = rng.range(0, 768);
      ctx.beginPath();
      ctx.arc(x, y, rng.range(1.2, 3.1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Soft raked contour lines so the lawn has hand-painted direction
    ctx.lineWidth = 1.15;
    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = `rgba(230, 235, 194, ${rng.range(0.045, 0.11)})`;
      ctx.beginPath();
      const y = rng.range(0, 768);
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(180, y + rng.range(-30, 30), 520, y + rng.range(-35, 35), 768, y + rng.range(-18, 18));
      ctx.stroke();
    }
    grain(ctx, rng, 768, 768, 2200, 0.045);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const gravel = (() => {
    const [c, ctx] = makeCanvas(768, 768);
    const grad = ctx.createLinearGradient(0, 0, 0, 768);
    grad.addColorStop(0, '#d9cfb9');
    grad.addColorStop(0.55, '#d1c6ad');
    grad.addColorStop(1, '#c7bca7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 768, 768);
    scatterBlobs(ctx, rng, 150, 768, 768, ['#bcb099', '#e4dac6', '#c2b7a2', '#aeb09c'], 18, 76, 0.05, 0.14);
    for (let i = 0; i < 1300; i++) {
      ctx.globalAlpha = rng.range(0.08, 0.3);
      ctx.fillStyle = rng.pick(['#f0e7d7', '#a99e8b', '#8d8578', '#ded4c0']);
      ctx.beginPath();
      ctx.arc(rng.range(0, 768), rng.range(0, 768), rng.range(0.7, 2.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Extremely light rake lines
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = `rgba(248, 241, 226, ${rng.range(0.075, 0.17)})`;
      ctx.lineWidth = rng.range(1, 2.6);
      ctx.beginPath();
      const y = rng.range(0, 768);
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(220, y + rng.range(-8, 8), 500, y + rng.range(-8, 8), 768, y + rng.range(-4, 4));
      ctx.stroke();
    }
    grain(ctx, rng, 768, 768, 1800, 0.05);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const stone = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#c6bfae';
    ctx.fillRect(0, 0, 512, 512);
    scatterBlobs(ctx, rng, 180, 512, 512, ['#b3ac9b', '#d4cdbc', '#a6a392', '#d9d2c1', '#8e9487'], 4, 36, 0.06, 0.18);
    // Faintly chiselled strata
    for (let i = 0; i < 9; i++) {
      ctx.strokeStyle = `rgba(104, 103, 94, ${rng.range(0.08, 0.2)})`;
      ctx.lineWidth = rng.range(0.8, 2.1);
      ctx.beginPath();
      let y = rng.range(0, 512);
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 48) {
        y += rng.range(-7, 7);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Hairline cracks
    ctx.strokeStyle = 'rgba(85, 84, 77, 0.32)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      let x = rng.range(20, 490);
      let y = rng.range(20, 490);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += rng.range(-22, 22);
        y += rng.range(8, 28);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    scatterBlobs(ctx, rng, 28, 512, 512, ['#7f9467', '#91a074', '#667e5e'], 4, 24, 0.05, 0.14);
    grain(ctx, rng, 512, 512, 900, 0.06);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const paving = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#c9c2b2';
    ctx.fillRect(0, 0, 512, 512);
    // Irregular fitted flagstones, 4 x 5 grid with jittered mortar joints
    const cols = 4;
    const rows = 5;
    const cw = 512 / cols;
    const ch = 512 / rows;
    for (let ry = 0; ry < rows; ry++) {
      for (let cx = 0; cx < cols; cx++) {
        const x = cx * cw + rng.range(1.5, 4);
        const y = ry * ch + rng.range(1.5, 4);
        const w = cw - rng.range(4, 7);
        const h = ch - rng.range(4, 7);
        ctx.fillStyle = rng.pick(['#cec7b7', '#c2bbaa', '#d5cebe', '#b9b4a6', '#c9c1af']);
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(90, 88, 79, 0.24)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, w, h);
        ctx.globalAlpha = rng.range(0.03, 0.1);
        ctx.fillStyle = rng.chance(0.5) ? '#f4eddd' : '#7c8477';
        ctx.fillRect(x + rng.range(2, 20), y + rng.range(2, 20), rng.range(10, 60), rng.range(4, 30));
        ctx.globalAlpha = 1;
      }
    }
    scatterBlobs(ctx, rng, 40, 512, 512, ['#788c64', '#657b5b'], 3, 16, 0.04, 0.11);
    grain(ctx, rng, 512, 512, 800, 0.05);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const plaster = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#f7efdf');
    grad.addColorStop(0.6, '#f0e7d5');
    grad.addColorStop(1, '#e7ddc8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    scatterBlobs(ctx, rng, 110, 512, 512, ['#dfd4bf', '#fff7e8', '#e8ddc9'], 5, 32, 0.04, 0.11);
    // Soft trowel arcs
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = `rgba(194, 181, 159, ${rng.range(0.04, 0.11)})`;
      ctx.lineWidth = rng.range(1, 4);
      ctx.beginPath();
      ctx.arc(rng.range(0, 512), rng.range(0, 512), rng.range(25, 160), rng.range(0, 1.5), rng.range(2.5, 5.8));
      ctx.stroke();
    }
    grain(ctx, rng, 512, 512, 1000, 0.035);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const wood = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#a87b52');
    grad.addColorStop(0.45, '#b98b5d');
    grad.addColorStop(1, '#9e704a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    // Cedar grain runs along U
    for (let i = 0; i < 80; i++) {
      const y = rng.range(0, 512);
      ctx.strokeStyle = rng.chance(0.7)
        ? `rgba(90, 54, 32, ${rng.range(0.04, 0.18)})`
        : `rgba(238, 199, 146, ${rng.range(0.04, 0.14)})`;
      ctx.lineWidth = rng.range(0.5, 2.2);
      ctx.beginPath();
      ctx.moveTo(-40, y);
      for (let x = 0; x <= 552; x += 48) {
        ctx.lineTo(x, y + Math.sin((x + i * 17) * 0.018) * rng.range(1.5, 4.5) + rng.range(-1.2, 1.2));
      }
      ctx.stroke();
    }
    // Knots
    for (let i = 0; i < 3; i++) {
      const x = rng.range(60, 450);
      const y = rng.range(60, 450);
      for (let k = 0; k < 4; k++) {
        ctx.strokeStyle = `rgba(82, 49, 30, ${0.12 - k * 0.02})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(x, y, 8 + k * 5, 3 + k * 2.4, 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    grain(ctx, rng, 512, 512, 800, 0.04);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const woodDark = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#5d4030';
    ctx.fillRect(0, 0, 512, 512);
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, 'rgba(30, 19, 15, 0.38)');
    grad.addColorStop(0.5, 'rgba(115, 75, 49, 0.1)');
    grad.addColorStop(1, 'rgba(29, 19, 14, 0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 55; i++) {
      const y = rng.range(0, 512);
      ctx.strokeStyle = `rgba(28, 17, 12, ${rng.range(0.08, 0.23)})`;
      ctx.lineWidth = rng.range(0.6, 2.4);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 42) {
        ctx.lineTo(x, y + Math.sin(x * 0.03 + i) * rng.range(1, 4));
      }
      ctx.stroke();
    }
    grain(ctx, rng, 512, 512, 600, 0.035);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const woodPale = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#d1ae7d';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) {
      const y = rng.range(0, 512);
      ctx.strokeStyle = `rgba(114, 79, 48, ${rng.range(0.035, 0.13)})`;
      ctx.lineWidth = rng.range(0.5, 1.8);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 50) {
        ctx.lineTo(x, y + Math.sin(x * 0.016 + i * 0.8) * rng.range(1, 3.2));
      }
      ctx.stroke();
    }
    grain(ctx, rng, 512, 512, 520, 0.04);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const bark = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#6f5742';
    ctx.fillRect(0, 0, 512, 512);
    scatterBlobs(ctx, rng, 120, 512, 512, ['#7d654e', '#5d4838', '#8b7359', '#4e3c30'], 4, 22, 0.06, 0.2);
    for (let i = 0; i < 95; i++) {
      const x = rng.range(0, 512);
      ctx.strokeStyle = rng.chance(0.7)
        ? `rgba(47, 33, 24, ${rng.range(0.1, 0.32)})`
        : `rgba(194, 165, 123, ${rng.range(0.04, 0.14)})`;
      ctx.lineWidth = rng.range(1, 4.5);
      ctx.beginPath();
      ctx.moveTo(x, -20);
      for (let y = 0; y <= 532; y += 36) {
        ctx.lineTo(x + Math.sin(y * 0.04 + i) * rng.range(1.5, 4), y);
      }
      ctx.stroke();
    }
    // Pale lichen speckles
    for (let i = 0; i < 80; i++) {
      ctx.globalAlpha = rng.range(0.04, 0.14);
      ctx.fillStyle = rng.pick(['#b2b88e', '#7f956b']);
      ctx.beginPath();
      ctx.ellipse(rng.range(0, 512), rng.range(0, 512), rng.range(3, 14), rng.range(2, 6), rng.range(0, 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const roof = (() => {
    const [c, ctx] = makeCanvas(768, 768);
    ctx.fillStyle = '#303842';
    ctx.fillRect(0, 0, 768, 768);
    const rows = 12;
    const cols = 14;
    const rh = 768 / rows;
    const cw = 768 / cols;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw + (r % 2 ? cw * 0.5 : 0);
        const y = r * rh;
        // Rounded pan-tile sheen
        const grad = ctx.createLinearGradient(x, y, x + cw, y);
        grad.addColorStop(0, rng.chance(0.5) ? '#28313b' : '#2c3540');
        grad.addColorStop(0.48, '#3d4856');
        grad.addColorStop(0.56, '#596475');
        grad.addColorStop(0.7, '#38424e');
        grad.addColorStop(1, '#242c35');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, cw + 1, rh + 1);
        ctx.strokeStyle = 'rgba(14, 20, 26, 0.46)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 1, y + 0.5);
        ctx.lineTo(x + 1, y + rh);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 160, 174, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 3, y + 1);
        ctx.lineTo(x + 3, y + rh - 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(11, 16, 21, 0.5)';
      ctx.fillRect(0, r * rh + rh - 2, 768, 2.3);
      ctx.fillStyle = 'rgba(126, 141, 158, 0.14)';
      ctx.fillRect(0, r * rh + 1, 768, 1.2);
    }
    // Soft weather mottling
    scatterBlobs(ctx, rng, 90, 768, 768, ['#202831', '#5b6570', '#3f4a52', '#69736b'], 4, 26, 0.03, 0.12);
    grain(ctx, rng, 768, 768, 1600, 0.03);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const shoji = (() => {
    const [c, ctx] = makeCanvas(256, 384);
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#f8f0dc');
    grad.addColorStop(1, '#e7dcc2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 384);
    scatterBlobs(ctx, rng, 30, 256, 384, ['#fffaf0', '#dfd2b8', '#efe4cf'], 2, 13, 0.03, 0.08);
    // Fine fibrous mulberry paper
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = `rgba(149, 127, 95, ${rng.range(0.015, 0.05)})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      const y = rng.range(0, 384);
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + rng.range(-8, 8));
      ctx.stroke();
    }
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const paper = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#f6eedb';
    ctx.fillRect(0, 0, 256, 256);
    scatterBlobs(ctx, rng, 40, 256, 256, ['#fff8e9', '#e9dfc9', '#f0e6d3'], 3, 18, 0.04, 0.1);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const lantern = (() => {
    const [c, ctx] = makeCanvas(256, 384);
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#b7453d');
    grad.addColorStop(0.25, '#d96754');
    grad.addColorStop(0.55, '#e98563');
    grad.addColorStop(0.8, '#c95349');
    grad.addColorStop(1, '#9e3835');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 384);
    for (let x = 0; x < 256; x += 20) {
      ctx.strokeStyle = 'rgba(96, 30, 30, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 384);
      ctx.stroke();
    }
    for (let y = 0; y < 384; y += 28) {
      ctx.strokeStyle = 'rgba(255, 204, 163, 0.1)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 228, 174, 0.86)';
    ctx.font = 'bold 88px "Hiragino Mincho ProN", "Yu Mincho", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('祭', 128, 193);
    grain(ctx, rng, 256, 384, 350, 0.04);
    return canvasTexture(c, { repeat: [1, 1] });
  })();

  const petal = (() => {
    const [c, ctx] = makeCanvas(64, 64);
    ctx.clearRect(0, 0, 64, 64);
    ctx.translate(32, 32);
    ctx.rotate(-0.35);
    const grad = ctx.createLinearGradient(-16, -12, 16, 14);
    grad.addColorStop(0, '#fff5f5');
    grad.addColorStop(0.5, '#f6d3da');
    grad.addColorStop(1, '#e8a8ba');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.bezierCurveTo(18, -18, 20, 6, 5, 22);
    ctx.lineTo(0, 25);
    ctx.lineTo(-5, 22);
    ctx.bezierCurveTo(-20, 6, -18, -18, 0, -24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(128, 66, 84, 0.34)';
    ctx.lineWidth = 2;
    ctx.stroke();
    return canvasTexture(c, { srgb: true });
  })();

  const leaf = (() => {
    const [c, ctx] = makeCanvas(64, 64);
    ctx.clearRect(0, 0, 64, 64);
    ctx.translate(32, 32);
    const grad = ctx.createLinearGradient(-18, -18, 18, 18);
    grad.addColorStop(0, '#dca45b');
    grad.addColorStop(0.55, '#c07a43');
    grad.addColorStop(1, '#8f5136');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.bezierCurveTo(20, -13, 22, 10, 0, 27);
    ctx.bezierCurveTo(-22, 10, -20, -13, 0, -26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(86, 45, 30, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248, 213, 151, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(0, 20);
    ctx.stroke();
    return canvasTexture(c, { srgb: true });
  })();

  const maple = (() => {
    const [c, ctx] = makeCanvas(64, 64);
    ctx.clearRect(0, 0, 64, 64);
    ctx.translate(32, 33);
    const grad = ctx.createLinearGradient(-20, -20, 20, 20);
    grad.addColorStop(0, '#e9bd6a');
    grad.addColorStop(0.6, '#d97d4e');
    grad.addColorStop(1, '#b84e42');
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? 24 : 10;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(103, 43, 36, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    return canvasTexture(c, { srgb: true });
  })();

  const glow = (() => {
    const [c, ctx] = makeCanvas(128, 128);
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 246, 208, 1)');
    grad.addColorStop(0.2, 'rgba(255, 222, 150, 0.72)');
    grad.addColorStop(0.55, 'rgba(255, 189, 108, 0.2)');
    grad.addColorStop(1, 'rgba(255, 180, 100, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return canvasTexture(c, { srgb: true });
  })();

  const blobShadow = (() => {
    const [c, ctx] = makeCanvas(128, 128);
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, 'rgba(32, 31, 28, 0.62)');
    grad.addColorStop(0.42, 'rgba(38, 36, 31, 0.34)');
    grad.addColorStop(0.76, 'rgba(42, 39, 34, 0.09)');
    grad.addColorStop(1, 'rgba(42, 39, 34, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return canvasTexture(c, { srgb: true });
  })();

  const makeLabel = (
    text: string,
    w: number,
    h: number,
    opts: {
      bg?: [string, string];
      fg?: string;
      border?: string;
      vertical?: boolean;
      fontScale?: number;
      subText?: string;
      subScale?: number;
    } = {}
  ) => {
    const [c, ctx] = makeCanvas(w, h);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    const bg = opts.bg ?? ['#493326', '#2f211c'];
    grad.addColorStop(0, bg[0]);
    grad.addColorStop(1, bg[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = opts.border ?? 'rgba(213, 174, 96, 0.9)';
    ctx.lineWidth = Math.max(2, w * 0.018);
    ctx.strokeRect(ctx.lineWidth * 1.2, ctx.lineWidth * 1.2, w - ctx.lineWidth * 2.4, h - ctx.lineWidth * 2.4);
    ctx.strokeStyle = 'rgba(228, 194, 128, 0.26)';
    ctx.lineWidth = 1;
    ctx.strokeRect(w * 0.07, h * 0.1, w * 0.86, h * 0.8);
    ctx.fillStyle = opts.fg ?? '#edd9a8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 1.8;
    if (opts.vertical) {
      const chars = [...text];
      const fs = Math.min(w * 0.66, (h * 0.8) / Math.max(chars.length, 1));
      ctx.font = `600 ${fs}px "Hiragino Mincho ProN", "Yu Mincho", "Songti SC", serif`;
      const gap = (h * 0.78) / Math.max(chars.length, 1);
      chars.forEach((ch, i) => ctx.fillText(ch, w / 2, h * 0.13 + gap * (i + 0.5)));
    } else {
      const fs = Math.min(h * (opts.fontScale ?? 0.54), (w * 1.45) / Math.max([...text].length, 1));
      ctx.font = `600 ${fs}px "Hiragino Mincho ProN", "Yu Mincho", "Songti SC", serif`;
      ctx.fillText(text, w / 2, h * (opts.subText ? 0.43 : 0.51));
      if (opts.subText) {
        ctx.font = `500 ${h * (opts.subScale ?? 0.18)}px "Hiragino Sans", "Yu Gothic", sans-serif`;
        ctx.fillStyle = 'rgba(232, 209, 164, 0.84)';
        ctx.fillText(opts.subText, w / 2, h * 0.72);
      }
    }
    // Slight weathered fade
    ctx.globalAlpha = 0.06;
    scatterBlobs(ctx, rng, 12, w, h, ['#f0d7a0', '#140f0d'], 2, 12, 0.4, 0.8);
    ctx.globalAlpha = 1;
    return canvasTexture(c, { srgb: true });
  };

  const plaque = makeLabel('博麗神社', 640, 192, {
    bg: ['#4c3529', '#2b1e19'],
    fg: '#efd79e',
    border: 'rgba(215, 173, 93, 0.92)',
    fontScale: 0.52,
  });

  const offering = makeLabel('賽銭', 420, 160, {
    bg: ['#3c2a21', '#251a16'],
    fg: '#eed59a',
    border: 'rgba(205, 164, 82, 0.9)',
    fontScale: 0.56,
  });

  const toriiPlaque = makeLabel('博麗神社', 192, 512, {
    vertical: true,
    bg: ['#2e2622', '#161311'],
    fg: '#ead39a',
    border: 'rgba(201, 157, 75, 0.86)',
  });

  const notice = (() => {
    const [c, ctx] = makeCanvas(384, 512);
    ctx.fillStyle = '#dfd1ae';
    ctx.fillRect(0, 0, 384, 512);
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, 'rgba(255, 250, 232, 0.48)');
    grad.addColorStop(1, 'rgba(168, 140, 90, 0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 384, 512);
    ctx.strokeStyle = 'rgba(98, 78, 51, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, 360, 488);
    // Handwritten-ish notice lines
    ctx.fillStyle = '#4d3a2c';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '600 44px "Hiragino Mincho ProN", "Yu Mincho", serif';
    ctx.fillText('参拝のしおり', 32, 78);
    ctx.strokeStyle = 'rgba(89, 65, 44, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 108);
    ctx.lineTo(340, 108);
    ctx.stroke();
    ctx.font = '400 25px "Hiragino Mincho ProN", "Yu Mincho", serif';
    const lines = ['一、心を静かに', '二、手水にて清め', '三、鈴を鳴らし', '四、二礼二拍手', '　　一礼をもって', '　　お参りください。', '', '博麗神社'];
    lines.forEach((line, i) => {
      ctx.fillStyle = i === lines.length - 1 ? '#7d3d33' : '#4f3b2c';
      ctx.font = i === lines.length - 1
        ? '600 29px "Hiragino Mincho ProN", "Yu Mincho", serif'
        : '400 25px "Hiragino Mincho ProN", "Yu Mincho", serif';
      ctx.fillText(line, 38, 160 + i * 40);
    });
    // tiny red seal
    ctx.fillStyle = 'rgba(168, 58, 48, 0.8)';
    ctx.beginPath();
    ctx.arc(316, 458, 24, 0, Math.PI * 2);
    ctx.fill();
    grain(ctx, rng, 384, 512, 500, 0.035);
    return canvasTexture(c, { srgb: true });
  })();


  const leafSpray = (() => {
    const [c, ctx] = makeCanvas(160, 160);
    ctx.clearRect(0, 0, 160, 160);
    ctx.translate(80, 80);
    const leaves = [
      [-0.9, -0.8, 27, 12, '#7f9d63'],
      [-0.3, -1.0, 30, 12, '#93ae6e'],
      [0.55, -0.75, 26, 11, '#6d905b'],
      [0.9, -0.1, 25, 11, '#89a768'],
      [0.55, 0.55, 24, 10, '#5e8358'],
      [-0.2, 0.86, 27, 11, '#98b071'],
      [-1.0, 0.15, 23, 10, '#6f955f'],
    ];
    ctx.strokeStyle = 'rgba(72, 82, 52, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(8, 10, 3, 22);
    ctx.stroke();
    for (const [a, r, len, wid, fill] of leaves as Array<[number, number, number, number, string]>) {
      const x = Math.cos(a * 2.1) * (20 + r * 20);
      const y = Math.sin(a * 2.1) * (20 + r * 20);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a * 2.1 + 0.35);
      ctx.fillStyle = fill;
      ctx.strokeStyle = 'rgba(56, 68, 48, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.bezierCurveTo(-len * 0.55, -wid, len * 0.6, -wid, len, 0);
      ctx.bezierCurveTo(len * 0.6, wid, -len * 0.55, wid, -len, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(218, 231, 173, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-len * 0.8, 0);
      ctx.lineTo(len * 0.8, 0);
      ctx.stroke();
      ctx.restore();
    }
    return canvasTexture(c, { srgb: true });
  })();

  const blossomSpray = (() => {
    const [c, ctx] = makeCanvas(160, 160);
    ctx.clearRect(0, 0, 160, 160);
    ctx.translate(80, 82);
    ctx.strokeStyle = 'rgba(112, 73, 64, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, 22);
    ctx.quadraticCurveTo(-15, 2, -2, -24);
    ctx.moveTo(-8, 18);
    ctx.quadraticCurveTo(19, 20, 27, 4);
    ctx.stroke();
    const flowers = [
      [-20, -22, 19], [18, -30, 17], [-33, 2, 16], [8, 15, 18], [31, 20, 15], [-6, -8, 14], [26, -2, 13],
    ];
    for (const [x, y, r] of flowers as Array<[number, number, number]>) {
      ctx.save();
      ctx.translate(x, y);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.fillStyle = i % 2 === 0 ? '#f4cbd5' : '#eab3c2';
        ctx.strokeStyle = 'rgba(150, 92, 108, 0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, r * 0.52, r * 0.36, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#e8c77b';
      ctx.beginPath();
      ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return canvasTexture(c, { srgb: true });
  })();

  const ema = Array.from({ length: 3 }, (_, variant) => {
    const [c, ctx] = makeCanvas(160, 128);
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#e7c791');
    grad.addColorStop(0.55, '#d8b277');
    grad.addColorStop(1, '#c79d64');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 160, 128);
    // Wood grain
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = `rgba(111, 75, 43, ${rng.range(0.04, 0.14)})`;
      ctx.lineWidth = rng.range(0.6, 1.6);
      ctx.beginPath();
      const y = rng.range(0, 128);
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(50, y + rng.range(-5, 5), 100, y + rng.range(-7, 7), 160, y + rng.range(-5, 5));
      ctx.stroke();
    }
    // Pentagonal shrine ema shape suggestion
    ctx.strokeStyle = 'rgba(113, 72, 42, 0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, 20);
    ctx.lineTo(142, 20);
    ctx.lineTo(142, 104);
    ctx.lineTo(80, 118);
    ctx.lineTo(18, 104);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = variant === 0 ? '#b34b3f' : variant === 1 ? '#4f6e63' : '#b4863f';
    if (variant === 0) {
      // Red torii pictogram
      ctx.fillRect(44, 42, 72, 7);
      ctx.fillRect(37, 36, 86, 6);
      ctx.fillRect(52, 49, 7, 49);
      ctx.fillRect(101, 49, 7, 49);
    } else if (variant === 1) {
      ctx.beginPath();
      ctx.arc(80, 66, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2dfb2';
      ctx.beginPath();
      ctx.arc(80, 66, 11, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(52, 52, 56, 8);
      ctx.fillRect(52, 72, 56, 8);
      ctx.fillRect(52, 92, 38, 7);
    }
    ctx.fillStyle = 'rgba(67, 44, 30, 0.7)';
    ctx.font = '600 17px "Hiragino Mincho ProN", "Yu Mincho", serif';
    ctx.textAlign = 'center';
    ctx.fillText(variant === 0 ? '家内安全' : variant === 1 ? '心願成就' : '博麗神社', 80, 112);
    // String hole
    ctx.fillStyle = '#58402d';
    ctx.beginPath();
    ctx.arc(80, 14, 4, 0, Math.PI * 2);
    ctx.fill();
    grain(ctx, rng, 160, 128, 220, 0.03);
    return canvasTexture(c, { srgb: true });
  });

  return {
    moss,
    gravel,
    stone,
    paving,
    plaster,
    wood,
    woodDark,
    woodPale,
    bark,
    roof,
    shoji,
    paper,
    lantern,
    petal,
    leaf,
    maple,
    glow,
    blobShadow,
    plaque,
    offering,
    toriiPlaque,
    notice,
    leafSpray,
    blossomSpray,
    ema,
  };
}
