import * as THREE from 'three';
import { CARTS, CartSpec, PALETTE } from './config';

export interface UVRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export interface MarketTextures {
  asphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  plinth: THREE.CanvasTexture;
  nameplate: THREE.CanvasTexture;
  vending: THREE.CanvasTexture;
  windowWarm: THREE.CanvasTexture;
  glow: THREE.CanvasTexture;
  smoke: THREE.CanvasTexture;
  shadow: THREE.CanvasTexture;
  signAtlas: THREE.CanvasTexture;
  neonAtlas: THREE.CanvasTexture;
  signUVs: Record<string, UVRect>;
  neonUVs: Record<string, UVRect>;
}

const SANS =
  '"PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
const SERIF = '"Songti SC", "STSong", "Noto Serif CJK SC", "SimSun", serif';
const HAND = '"Hannotate SC", "Kaiti SC", "STKaiti", "KaiTi", cursive';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function canvasTexture(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  return t;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function hex(n: number): string {
  return '#' + n.toString(16).padStart(6, '0');
}

function shade(n: number, factor: number): string {
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

/* ---------------- 地面与材质 ---------------- */

function makeAsphalt(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#34363d';
  ctx.fillRect(0, 0, 512, 512);

  // 大块冷暖斑驳，让马路不是一整片死黑
  for (let i = 0; i < 36; i++) {
    const x = hash(i * 3.1 + 1) * 512;
    const y = hash(i * 7.3 + 4) * 512;
    const r = 30 + hash(i * 11.7) * 100;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const warm = hash(i * 1.9) > 0.58;
    g.addColorStop(0, warm ? 'rgba(120,95,70,.16)' : 'rgba(60,70,86,.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const img = ctx.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 16;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n * 1.1));
  }
  ctx.putImageData(img, 0, 0);

  // 细碎石子与旧补丁
  // 控制高频小石子的对比，避免镜头环绕时地面出现“沙沙”的闪烁
  for (let i = 0; i < 1100; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const a = 0.035 + Math.random() * 0.085;
    ctx.fillStyle = `rgba(${150 + Math.random() * 55},${140 + Math.random() * 50},${125 + Math.random() * 42},${a})`;
    ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }

  // 井盖边缘和地下管线的浅痕
  ctx.strokeStyle = 'rgba(20,22,27,.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(66, 512);
  ctx.bezierCurveTo(84, 360, 151, 302, 246, 244);
  ctx.stroke();

  const t = canvasTexture(c, true);
  t.repeat.set(2.6, 6.2);
  return t;
}

function makeSidewalk(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#564d43';
  ctx.fillRect(0, 0, 512, 512);
  const size = 128;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const n = hash(x * 3 + y * 17);
      ctx.fillStyle = `rgb(${126 + Math.floor(n * 16)},${113 + Math.floor(n * 14)},${97 + Math.floor(n * 12)})`;
      ctx.fillRect(x * size + 3, y * size + 3, size - 6, size - 6);
      ctx.strokeStyle = 'rgba(255,238,204,.07)';
      ctx.strokeRect(x * size + 8, y * size + 8, size - 16, size - 16);
      for (let i = 0; i < 22; i++) {
        ctx.fillStyle = `rgba(55,43,33,${0.03 + Math.random() * 0.06})`;
        ctx.fillRect(x * size + Math.random() * size, y * size + Math.random() * size, 1 + Math.random() * 12, 1);
      }
    }
  }
  // 砖缝里的一点暖色
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = `rgba(190,145,88,${0.03 + Math.random() * 0.06})`;
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 26, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = canvasTexture(c, true);
  t.repeat.set(2, 8);
  return t;
}

function makeWood(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#8b6241';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    const v = 0.88 + hash(y * 0.4) * 0.18;
    ctx.fillStyle = shade(0xa47750, v);
    ctx.fillRect(0, y, 512, 60);
    ctx.fillStyle = 'rgba(55,33,21,.36)';
    ctx.fillRect(0, y + 60, 512, 4);
    for (let i = 0; i < 12; i++) {
      ctx.strokeStyle = `rgba(70,43,25,${0.04 + Math.random() * 0.07})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const yy = y + 4 + Math.random() * 50;
      ctx.moveTo(0, yy);
      for (let x = 0; x < 512; x += 32) {
        ctx.lineTo(x, yy + Math.sin(x * 0.02 + i) * 2.5);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 2; i++) {
      const kx = hash(y * 3.1 + i * 19) * 512;
      ctx.strokeStyle = 'rgba(61,35,20,.35)';
      ctx.beginPath();
      ctx.ellipse(kx, y + 30 + i * 9, 11, 4, 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  return canvasTexture(c, true);
}

function makePlinth(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#2f2620';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) {
    const y = hash(i * 5.3) * 512;
    const h = 1 + hash(i * 2.4) * 5;
    ctx.fillStyle = `rgba(${80 + Math.random() * 54},${57 + Math.random() * 34},${37 + Math.random() * 22},${0.05 + Math.random() * 0.13})`;
    ctx.fillRect(0, y, 512, h);
  }
  // 木纹抽屉般的暗线
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = 'rgba(16,12,10,.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const y = 42 + i * 78;
    ctx.moveTo(0, y);
    for (let x = 0; x < 512; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 3);
    ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, 'rgba(255,220,170,.14)');
  g.addColorStop(0.4, 'rgba(255,220,170,.03)');
  g.addColorStop(1, 'rgba(0,0,0,.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  return canvasTexture(c, true);
}

function makeNameplate(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);
  const bg = ctx.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#2c3739');
  bg.addColorStop(0.5, '#1d2729');
  bg.addColorStop(1, '#303a3a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = 'rgba(211,169,105,.72)';
  ctx.lineWidth = 5;
  roundRect(ctx, 10, 10, 1004, 236, 18);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(211,169,105,.24)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 27, 27, 970, 202, 12);
  ctx.stroke();

  ctx.fillStyle = '#f1d8a8';
  ctx.textAlign = 'center';
  ctx.font = `600 76px ${SERIF}`;
  ctx.fillText('拾 光 夜 市', 512, 114);
  ctx.fillStyle = 'rgba(241,216,168,.72)';
  ctx.font = `500 23px ${SANS}`;
  ctx.letterSpacing = '9px';
  ctx.fillText('SHIGUANG NIGHT MARKET  ·  STREET FOOD CARS', 512, 166);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = 'rgba(211,169,105,.72)';
  ctx.font = `500 17px ${SANS}`;
  ctx.fillText('NO. 07    1:150    LANTERN DISTRICT', 512, 208);
  ctx.fillStyle = '#d94e37';
  roundRect(ctx, 860, 52, 86, 86, 8);
  ctx.fill();
  ctx.fillStyle = '#f4e1bf';
  ctx.font = `700 30px ${SERIF}`;
  ctx.fillText('夜', 903, 103);
  ctx.font = `600 15px ${SANS}`;
  ctx.fillText('拾光', 903, 127);
  return canvasTexture(c);
}

function makeVending(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#d8d7ca';
  ctx.fillRect(0, 0, 256, 512);
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#edf2e8');
  bg.addColorStop(1, '#c6d3cb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#395c60';
  ctx.fillRect(0, 0, 256, 54);
  ctx.fillStyle = '#d8f3dc';
  ctx.font = `700 30px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('冷 饮', 128, 40);

  const drinks = ['#e46949', '#f0b847', '#77b68b', '#5e7ea7', '#e9ddd0', '#b85648', '#8dbfb2', '#dd9f44'];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = 20 + col * 56;
      const y = 80 + row * 78;
      ctx.fillStyle = 'rgba(48,68,68,.22)';
      ctx.fillRect(x + 2, y + 6, 38, 56);
      ctx.fillStyle = drinks[(row * 4 + col) % drinks.length];
      roundRect(ctx, x, y, 38, 56, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillRect(x + 7, y + 7, 5, 28);
      ctx.fillStyle = 'rgba(41,49,46,.82)';
      ctx.fillRect(x + 6, y + 36, 26, 11);
    }
  }
  ctx.fillStyle = '#46595a';
  ctx.fillRect(18, 410, 220, 66);
  ctx.fillStyle = '#d6eaea';
  ctx.font = `500 15px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText('请投入硬币 · COLD DRINKS', 28, 438);
  ctx.fillStyle = '#87d8c1';
  roundRect(ctx, 28, 449, 96, 14, 3);
  ctx.fill();
  ctx.fillStyle = '#202322';
  ctx.fillRect(156, 442, 52, 25);
  ctx.fillStyle = '#eee9dc';
  ctx.font = `600 14px ${SANS}`;
  ctx.fillText('¥ 3', 166, 459);
  return canvasTexture(c);
}

function makeWindowWarm(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#ffdb9a');
  g.addColorStop(0.55, '#e8aa61');
  g.addColorStop(1, '#a75d3e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // 窗内的窗帘、暖灯与一点生活剪影
  ctx.fillStyle = 'rgba(108,60,42,.35)';
  ctx.fillRect(18, 0, 38, 256);
  ctx.fillRect(200, 0, 38, 256);
  ctx.fillStyle = 'rgba(255,244,203,.65)';
  ctx.beginPath();
  ctx.arc(128, 94, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(87,49,37,.4)';
  ctx.fillRect(0, 188, 256, 10);
  ctx.fillRect(76, 196, 6, 60);
  ctx.fillRect(174, 196, 6, 60);
  const t = canvasTexture(c);
  return t;
}

function makeRadial(
  size: number,
  stops: [number, string][],
  power = 1
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) g.addColorStop(Math.min(1, at), col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  if (power !== 1) {
    // 无需额外处理，保留简单柔光
  }
  return canvasTexture(c);
}

function makeSmoke(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,.72)');
  g.addColorStop(0.28, 'rgba(255,249,236,.42)');
  g.addColorStop(0.62, 'rgba(255,245,230,.13)');
  g.addColorStop(1, 'rgba(255,245,230,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(64, 64, 63, 0, Math.PI * 2);
  ctx.fill();
  // 一点破碎的边缘，蒸汽才不呆板
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.12})`;
    ctx.beginPath();
    ctx.arc(20 + Math.random() * 88, 20 + Math.random() * 88, 3 + Math.random() * 12, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvasTexture(c);
}

function makeShadow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,.58)');
  g.addColorStop(0.45, 'rgba(0,0,0,.32)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return canvasTexture(c);
}

/* ---------------- 招牌图集 ---------------- */

function makeSignAtlas(): {
  texture: THREE.CanvasTexture;
  uvs: Record<string, UVRect>;
} {
  const W = 2048;
  const H = 2048;
  const [c, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  const uvs: Record<string, UVRect> = {};
  const uv = (x: number, y: number, w: number, h: number): UVRect => ({
    u0: x / W,
    v0: 1 - (y + h) / H,
    u1: (x + w) / W,
    v1: 1 - y / H
  });

  // 主灯箱招牌：10 个，512×160
  CARTS.forEach((cart, i) => {
    const x = (i % 4) * 512;
    const y = Math.floor(i / 4) * 168;
    const w = 512;
    const h = 160;
    uvs[`sign:${cart.id}`] = uv(x, y, w, h);

    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#fff8e3');
    g.addColorStop(1, '#f2d8a7');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = shade(cart.awning, 0.82);
    ctx.fillRect(x, y, 15, h);
    ctx.fillStyle = shade(cart.awning, 1.06);
    ctx.fillRect(x + 15, y, 9, h);
    ctx.strokeStyle = '#39271c';
    ctx.lineWidth = 6;
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
    ctx.strokeStyle = 'rgba(123,81,43,.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 17, y + 17, w - 34, h - 34);

    // 红色小印章
    ctx.fillStyle = '#b74330';
    roundRect(ctx, x + 49, y + 25, 58, 58, 8);
    ctx.fill();
    ctx.fillStyle = '#f3dcae';
    ctx.font = `600 27px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(cart.no).padStart(2, '0'), x + 78, y + 64);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#2b211b';
    ctx.font = `700 62px ${SERIF}`;
    ctx.fillText(cart.name, x + 130, y + 83, 340);

    ctx.fillStyle = '#8e5940';
    ctx.font = `600 17px ${SANS}`;
    ctx.letterSpacing = '3px';
    ctx.fillText(cart.en, x + 133, y + 113, 320);
    ctx.letterSpacing = '0px';

    ctx.fillStyle = shade(cart.awning, 0.76);
    ctx.font = `600 23px ${HAND}`;
    ctx.textAlign = 'right';
    ctx.fillText(cart.signature, x + 468, y + 122);

    // 小灯泡点
    ctx.fillStyle = '#fff1c0';
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.arc(x + 400 + (k % 3) * 16, y + 35 + Math.floor(k / 3) * 15, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 菜牌：10 个竖版，256×320
  CARTS.forEach((cart, i) => {
    const x = (i % 4) * 256;
    const y = 520 + Math.floor(i / 4) * 320;
    const w = 256;
    const h = 312;
    uvs[`menu:${cart.id}`] = uv(x, y, w, h);
    ctx.fillStyle = '#24302d';
    roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 12);
    ctx.fill();
    ctx.strokeStyle = shade(cart.body, 0.8);
    ctx.lineWidth = 8;
    roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(222,208,175,.16)';
    ctx.lineWidth = 2;
    roundRect(ctx, x + 18, y + 18, w - 36, h - 36, 6);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ead6ac';
    ctx.font = `700 27px ${HAND}`;
    ctx.fillText(cart.name.length > 6 ? cart.name.slice(0, 6) : cart.name, x + 128, y + 58);
    ctx.fillStyle = 'rgba(234,214,172,.55)';
    ctx.font = `500 13px ${SANS}`;
    ctx.fillText(cart.tag, x + 128, y + 80);
    ctx.strokeStyle = 'rgba(226,204,160,.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 38, y + 95);
    ctx.lineTo(x + 218, y + 95);
    ctx.stroke();

    cart.items.forEach((item, k) => {
      const iy = y + 130 + k * 50;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(240,227,201,.9)';
      ctx.font = `500 17px ${HAND}`;
      ctx.fillText(item.name.length > 8 ? item.name.slice(0, 8) : item.name, x + 35, iy);
      ctx.fillStyle = '#e7b96e';
      ctx.font = `700 19px ${SANS}`;
      ctx.textAlign = 'right';
      ctx.fillText(`¥${item.price}`, x + 220, iy);
      ctx.strokeStyle = 'rgba(230,215,180,.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 35, iy + 16);
      ctx.lineTo(x + 220, iy + 16);
      ctx.stroke();
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = shade(cart.awning, 1.1);
    ctx.font = `500 14px ${HAND}`;
    ctx.fillText('今 夜 也 要 好 好 吃 饭', x + 128, y + 288);
  });

  // 手写价签，10+ 个，256×128
  CARTS.forEach((cart, i) => {
    const x = (i % 5) * 256;
    const y = 1500 + Math.floor(i / 5) * 128;
    const w = 256;
    const h = 128;
    uvs[`tag:${cart.id}`] = uv(x, y, w, h);
    ctx.fillStyle = i % 3 === 0 ? '#f1ddb4' : i % 3 === 1 ? '#f5e7c8' : '#ead3a8';
    ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
    ctx.strokeStyle = 'rgba(93,63,40,.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
    ctx.fillStyle = 'rgba(80,52,35,.38)';
    ctx.beginPath();
    ctx.arc(x + 128, y + 18, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#513426';
    ctx.textAlign = 'center';
    ctx.font = `600 27px ${HAND}`;
    ctx.fillText(cart.items[0].name, x + 128, y + 57, 218);
    ctx.fillStyle = '#bb4833';
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText(`${cart.items[0].price} 元`, x + 128, y + 98);
    ctx.strokeStyle = 'rgba(125,75,45,.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 25, y + 74);
    ctx.bezierCurveTo(x + 80, y + 69, x + 175, y + 79, x + 231, y + 72);
    ctx.stroke();
  });

  // 街头小告示 / 贴纸
  const miscSigns = [
    { key: 'notice:market', text: '夜市入口', sub: 'NIGHT MARKET · ALL NIGHT' },
    { key: 'notice:hygiene', text: '今日食材 · 新鲜', sub: 'FRESH EVERY EVENING' },
    { key: 'notice:open', text: '营业中', sub: 'OPEN · 17:00—02:00' },
    { key: 'notice:photos', text: '慢慢吃，慢慢逛', sub: 'NO RUSH · STAY A LITTLE LONGER' }
  ];
  miscSigns.forEach((s, i) => {
    const w = 512;
    const h = 128;
    const x = (i % 2) * 512;
    const y = 1780 + Math.floor(i / 2) * 128;
    uvs[s.key] = uv(x, y, w, h);
    ctx.fillStyle = i === 1 ? '#ecd8b6' : '#1f2a2b';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.strokeStyle = i === 1 ? '#5f4230' : '#d7b576';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
    ctx.fillStyle = i === 1 ? '#4d3324' : '#edd7ab';
    ctx.textAlign = 'center';
    ctx.font = `600 38px ${HAND}`;
    ctx.fillText(s.text, x + 256, y + 57);
    ctx.fillStyle = i === 1 ? 'rgba(77,51,36,.6)' : 'rgba(237,215,171,.52)';
    ctx.font = `500 16px ${SANS}`;
    ctx.fillText(s.sub, x + 256, y + 89);
  });

  const t = canvasTexture(c);
  return { texture: t, uvs };
}

/* ---------------- 霓虹图集 ---------------- */

function makeNeonAtlas(): {
  texture: THREE.CanvasTexture;
  uvs: Record<string, UVRect>;
} {
  const W = 1024;
  const H = 1024;
  const [c, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  const uvs: Record<string, UVRect> = {};
  const uv = (x: number, y: number, w: number, h: number): UVRect => ({
    u0: x / W,
    v0: 1 - (y + h) / H,
    u1: (x + w) / W,
    v1: 1 - y / H
  });

  const signs = [
    { key: 'neon:bar', text: '酒場', color: '#ff6f9d', sub: 'OPEN LATE', x: 20, y: 20, w: 300, h: 440 },
    { key: 'neon:tea', text: '茶', color: '#7ce6cf', sub: 'TEA & TALK', x: 350, y: 20, w: 300, h: 440 },
    { key: 'neon:night', text: '夜', color: '#ffc061', sub: 'NIGHT', x: 680, y: 20, w: 300, h: 440 },
    { key: 'neon:music', text: '♪', color: '#d7a8ff', sub: 'LIVE', x: 20, y: 490, w: 300, h: 300 },
    { key: 'neon:hotel', text: '宿', color: '#8db9ff', sub: 'ROOMS', x: 350, y: 490, w: 300, h: 300 }
  ];
  signs.forEach((s) => {
    uvs[s.key] = uv(s.x, s.y, s.w, s.h);
    ctx.save();
    ctx.translate(s.x + s.w / 2, s.y + 30);
    ctx.textAlign = 'center';
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 34;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 8;
    ctx.fillStyle = 'rgba(13,18,27,.78)';
    roundRect(ctx, -s.w / 2 + 14, 20, s.w - 28, s.h - 58, 18);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 24;
    ctx.fillStyle = s.color;
    ctx.font = `600 ${s.text.length > 1 ? 118 : 150}px ${SERIF}`;
    if (s.text.length > 1) {
      ctx.fillText(s.text[0], 0, 200);
      ctx.fillText(s.text[1], 0, 330);
    } else {
      ctx.fillText(s.text, 0, 280);
    }
    ctx.shadowBlur = 12;
    ctx.font = `600 22px ${SANS}`;
    ctx.fillText(s.sub, 0, s.h - 92);
    ctx.restore();
  });
  // 横向灯牌：汤
  uvs['neon:soup'] = uv(680, 490, 320, 190);
  ctx.save();
  ctx.translate(840, 585);
  ctx.shadowColor = '#ffab55';
  ctx.shadowBlur = 30;
  ctx.strokeStyle = '#ffab55';
  ctx.lineWidth = 6;
  ctx.fillStyle = 'rgba(13,18,27,.72)';
  roundRect(ctx, -150, -78, 300, 156, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffce8e';
  ctx.textAlign = 'center';
  ctx.font = `600 78px ${SERIF}`;
  ctx.fillText('汤  ·  面', 0, 18);
  ctx.font = `500 18px ${SANS}`;
  ctx.fillText('HOT SOUP', 0, 54);
  ctx.restore();

  const t = canvasTexture(c);
  return { texture: t, uvs };
}

export function createMarketTextures(): MarketTextures {
  const signs = makeSignAtlas();
  const neon = makeNeonAtlas();
  return {
    asphalt: makeAsphalt(),
    sidewalk: makeSidewalk(),
    wood: makeWood(),
    plinth: makePlinth(),
    nameplate: makeNameplate(),
    vending: makeVending(),
    windowWarm: makeWindowWarm(),
    glow: makeRadial(128, [
      [0, 'rgba(255,255,255,1)'],
      [0.16, 'rgba(255,242,206,.95)'],
      [0.42, 'rgba(255,196,116,.42)'],
      [0.7, 'rgba(255,158,76,.09)'],
      [1, 'rgba(255,150,70,0)']
    ]),
    smoke: makeSmoke(),
    shadow: makeShadow(),
    signAtlas: signs.texture,
    neonAtlas: neon.texture,
    signUVs: signs.uvs,
    neonUVs: neon.uvs
  };
}

/** 餐车招牌小灯箱的边框色，给场景建筑与灯牌用 */
export const CART_SIGN_TINTS = CARTS.map((c) => c.awning);
