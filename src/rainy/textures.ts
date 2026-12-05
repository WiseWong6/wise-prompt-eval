import * as THREE from 'three';

const JP = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans JP","Helvetica Neue",sans-serif';

function rngFactory(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toTex(c: HTMLCanvasElement, rx = 1, ry = 1, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function speckle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  rnd: () => number,
  colors: string[],
  maxR = 1.6
) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[(rnd() * colors.length) | 0];
    const r = 0.4 + rnd() * maxR;
    ctx.fillRect(rnd() * w, rnd() * h, r, r);
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export interface RainyTextures {
  asphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  plinth: THREE.CanvasTexture;
  shopWall: THREE.CanvasTexture;
  interiorFloor: THREE.CanvasTexture;
  interiorWall: THREE.CanvasTexture;
  signFascia: THREE.CanvasTexture;
  signBlade: THREE.CanvasTexture;
  vendingFront: THREE.CanvasTexture;
  magazineGrid: THREE.CanvasTexture;
  bulletin: THREE.CanvasTexture;
  grate: THREE.CanvasTexture;
  entranceMat: THREE.CanvasTexture;
  nameplate: THREE.CanvasTexture;
  posters: THREE.CanvasTexture[];
  hangSigns: THREE.CanvasTexture[];
  windowDecal: THREE.CanvasTexture;
  slidingDoorDecal: THREE.CanvasTexture;
  hotSnack: THREE.CanvasTexture;
  tileBand: THREE.CanvasTexture;
}

export function createRainyTextures(): RainyTextures {
  /* ---------- 湿沥青 ---------- */
  const asphalt = (() => {
    const [c, ctx] = canvas(512, 512);
    const rnd = rngFactory(11);
    ctx.fillStyle = '#39424f';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 60; i++) {
      const g = ctx.createRadialGradient(rnd() * 512, rnd() * 512, 0, rnd() * 512, rnd() * 512, 40 + rnd() * 110);
      g.addColorStop(0, `rgba(${30 + rnd() * 20},${38 + rnd() * 22},${50 + rnd() * 24},0.20)`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    }
    speckle(ctx, 512, 512, 5200, rnd, ['rgba(150,166,188,0.18)', 'rgba(96,108,126,0.22)', 'rgba(26,32,40,0.42)'], 1.5);
    // 细碎裂纹
    ctx.strokeStyle = 'rgba(10,13,18,0.55)';
    for (let i = 0; i < 14; i++) {
      ctx.lineWidth = 0.7 + rnd();
      ctx.beginPath();
      let x = rnd() * 512;
      let y = rnd() * 512;
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rnd() - 0.5) * 70;
        y += (rnd() - 0.5) * 70;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    return toTex(c, 5, 5);
  })();

  /* ---------- 人行道砖 ---------- */
  const sidewalk = (() => {
    const [c, ctx] = canvas(512, 512);
    const rnd = rngFactory(23);
    ctx.fillStyle = '#333c48';
    ctx.fillRect(0, 0, 512, 512);
    const n = 4;
    const s = 512 / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const v = 0.86 + rnd() * 0.22;
        ctx.fillStyle = `rgb(${(56 * v) | 0},${(66 * v) | 0},${(78 * v) | 0})`;
        ctx.fillRect(i * s + 2.5, j * s + 2.5, s - 5, s - 5);
        // 砖面细颗粒
        for (let k = 0; k < 160; k++) {
          ctx.fillStyle = `rgba(120,134,152,${0.03 + rnd() * 0.05})`;
          ctx.fillRect(i * s + 4 + rnd() * (s - 9), j * s + 4 + rnd() * (s - 9), 1.4, 1.4);
        }
      }
    }
    // 缝隙积水
    ctx.fillStyle = 'rgba(12,16,22,0.35)';
    for (let i = 0; i <= n; i++) {
      ctx.fillRect(i * s - 2, 0, 4, 512);
      ctx.fillRect(0, i * s - 2, 512, 4);
    }
    return toTex(c, 7, 7);
  })();

  /* ---------- 底座侧面 ---------- */
  const plinth = (() => {
    const [c, ctx] = canvas(512, 256);
    const rnd = rngFactory(37);
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#232b36');
    g.addColorStop(0.24, '#1a212a');
    g.addColorStop(1, '#0e1218');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    // 层理
    for (let i = 0; i < 26; i++) {
      const y = rnd() * 256;
      ctx.fillStyle = `rgba(126,142,160,${0.015 + rnd() * 0.05})`;
      ctx.fillRect(0, y, 512, 0.6 + rnd() * 2.2);
    }
    speckle(ctx, 512, 256, 1400, rnd, ['rgba(150,166,184,0.10)', 'rgba(0,0,0,0.4)'], 1.4);
    return toTex(c, 3, 1);
  })();

  /* ---------- 店体外墙 ---------- */
  const shopWall = (() => {
    const [c, ctx] = canvas(512, 512);
    const rnd = rngFactory(53);
    ctx.fillStyle = '#f1e9d9';
    ctx.fillRect(0, 0, 512, 512);
    // 金属压条板缝
    for (let i = 0; i <= 8; i++) {
      ctx.fillStyle = 'rgba(176,166,148,0.30)';
      ctx.fillRect(i * 64 - 1, 0, 2, 512);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(i * 64 + 1, 0, 1.4, 512);
    }
    // 雨痕
    for (let i = 0; i < 40; i++) {
      const x = rnd() * 512;
      const g = ctx.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, 'rgba(150,142,124,0.12)');
      g.addColorStop(1, 'rgba(150,142,124,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 1 + rnd() * 4, 512);
    }
    speckle(ctx, 512, 512, 900, rnd, ['rgba(190,180,160,0.16)', 'rgba(255,255,255,0.35)'], 1.2);
    return toTex(c, 2, 1);
  })();

  /* ---------- 室内地砖 ---------- */
  const interiorFloor = (() => {
    const [c, ctx] = canvas(512, 512);
    const rnd = rngFactory(71);
    ctx.fillStyle = '#eae4d2';
    ctx.fillRect(0, 0, 512, 512);
    const s = 64;
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const v = 0.97 + rnd() * 0.05;
        ctx.fillStyle = `rgb(${(236 * v) | 0},${(230 * v) | 0},${(212 * v) | 0})`;
        ctx.fillRect(i * s + 1, j * s + 1, s - 2, s - 2);
      }
    }
    ctx.strokeStyle = 'rgba(186,178,158,0.55)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(i * s, 0);
      ctx.lineTo(i * s, 512);
      ctx.moveTo(0, i * s);
      ctx.lineTo(512, i * s);
      ctx.stroke();
    }
    return toTex(c, 5, 5);
  })();

  /* ---------- 室内墙板 ---------- */
  const interiorWall = (() => {
    const [c, ctx] = canvas(256, 256);
    ctx.fillStyle = '#fbf6e8';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(214,204,182,0.5)';
    ctx.fillRect(0, 200, 256, 4);
    return toTex(c, 2, 1);
  })();

  /* ---------- 主招牌 ---------- */
  const signFascia = (() => {
    const [c, ctx] = canvas(2048, 160);
    const g = ctx.createLinearGradient(0, 0, 0, 160);
    g.addColorStop(0, '#f6fffb');
    g.addColorStop(0.5, '#dcf7ee');
    g.addColorStop(1, '#b9e6d9');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 2048, 160);
    ctx.fillStyle = '#ff8371';
    ctx.fillRect(0, 0, 2048, 9);
    ctx.fillStyle = '#2f7f7a';
    ctx.fillRect(0, 151, 2048, 9);

    // 月亮徽标
    ctx.save();
    ctx.beginPath();
    ctx.arc(84, 80, 58, 0, Math.PI * 2);
    ctx.fillStyle = '#2f7f7a';
    ctx.fill();
    ctx.fillStyle = '#eafff8';
    ctx.beginPath();
    ctx.arc(84, 80, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f7f7a';
    ctx.beginPath();
    ctx.arc(96, 72, 35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8371';
    for (const [sx, sy, sr] of [[70, 92, 4], [84, 104, 3], [58, 68, 2.6]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = `800 26px ${JP}`;
    ctx.fillStyle = '#2f7f7a';
    ctx.textAlign = 'center';
    ctx.fillText('24', 84, 89);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#1f4f56';
    ctx.font = `800 92px ${JP}`;
    ctx.fillText('ほしぞらマート', 168, 112);
    ctx.fillStyle = '#57948d';
    ctx.font = `600 22px ${JP}`;
    ctx.fillText('H O S H I Z O R A   M A R T', 174, 143);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#2f7f7a';
    ctx.font = `800 52px ${JP}`;
    ctx.fillText('24時間', 1984, 78);
    ctx.font = `600 24px ${JP}`;
    ctx.fillStyle = '#57948d';
    ctx.fillText('OPEN  ALL  NIGHT', 1984, 118);
    ctx.fillStyle = '#ff8371';
    ctx.fillRect(1770, 132, 214, 6);
    return toTex(c, 1, 1);
  })();

  /* ---------- 侧挂招牌 ---------- */
  const signBlade = (() => {
    const [c, ctx] = canvas(256, 1024);
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#f6fffc');
    g.addColorStop(1, '#cdeee3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 1024);
    ctx.fillStyle = '#ff8371';
    ctx.fillRect(0, 0, 256, 26);
    ctx.fillRect(0, 998, 256, 26);

    ctx.save();
    ctx.translate(128, 118);
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fillStyle = '#2f7f7a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#eafff8';
    ctx.fill();
    ctx.fillStyle = '#2f7f7a';
    ctx.beginPath();
    ctx.arc(14, -8, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8371';
    for (const [sx, sy, sr] of [[-12, 12, 4], [4, 22, 3], [-24, -6, 2.6]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#1f4f56';
    ctx.font = `800 88px ${JP}`;
    const chars = ['ほ', 'し', 'ぞ', 'ら'];
    chars.forEach((ch, i) => ctx.fillText(ch, 128, 296 + i * 96));

    ctx.fillStyle = '#2f7f7a';
    ctx.font = `800 78px ${JP}`;
    ctx.fillText('24H', 128, 762);
    ctx.font = `600 32px ${JP}`;
    ctx.fillStyle = '#4f8f88';
    ctx.fillText('OPEN', 128, 812);
    ctx.fillStyle = '#ff8371';
    ctx.fillRect(58, 850, 140, 8);
    ctx.fillStyle = '#2f7f7a';
    ctx.font = `600 26px ${JP}`;
    ctx.fillText('自動ドア', 128, 906);
    return toTex(c, 1, 1);
  })();

  /* ---------- 自动贩卖机正面 ---------- */
  const vendingFront = (() => {
    const [c, ctx] = canvas(512, 1024);
    const rnd = rngFactory(97);
    ctx.fillStyle = '#eef3f1';
    ctx.fillRect(0, 0, 512, 1024);
    // 顶部灯箱
    const g = ctx.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, '#ff8371');
    g.addColorStop(0.55, '#ffb3a2');
    g.addColorStop(1, '#ff8371');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 148);
    ctx.fillStyle = '#fff6ee';
    ctx.font = `800 58px ${JP}`;
    ctx.textAlign = 'center';
    ctx.fillText('つめたい ドリンク', 256, 76);
    ctx.font = `600 26px ${JP}`;
    ctx.fillStyle = '#fff0e8';
    ctx.fillText('COLD  DRINK  ·  24H', 256, 116);

    // 商品格
    const cols = 4;
    const rows = 3;
    const cw = 118;
    const chh = 150;
    const ox = 24;
    const oy = 176;
    const drinks = ['#ff6f61', '#4fb3a8', '#ffd166', '#f7f3e6', '#7f8fd8', '#f28ea3', '#63b7e6', '#8fd18a', '#e05d5d', '#3f8f86', '#f2a65a', '#d9d4c5'];
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const x = ox + k * (cw + 8);
        const y = oy + r * (chh + 12);
        ctx.fillStyle = 'rgba(214,226,224,0.75)';
        roundRect(ctx, x, y, cw, chh, 6);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        roundRect(ctx, x + 6, y + 6, cw - 12, chh - 34, 4);
        ctx.fill();
        // 瓶身
        const col = drinks[(r * cols + k) % drinks.length];
        ctx.fillStyle = col;
        roundRect(ctx, x + 26, y + 26, 62, 88, 10);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.62)';
        ctx.fillRect(x + 34, y + 40, 10, 58);
        ctx.fillStyle = 'rgba(30,40,44,0.55)';
        ctx.fillRect(x + 40, y + 18, 34, 10);
        // 价格
        ctx.fillStyle = '#26363b';
        ctx.fillRect(x + 12, y + chh - 24, cw - 24, 16);
        ctx.fillStyle = '#ffe6a8';
        ctx.font = `700 13px ${JP}`;
        ctx.textAlign = 'center';
        ctx.fillText(`¥${130 + ((r * 4 + k) % 7) * 10}`, x + cw / 2, y + chh - 11);
      }
    }
    // 出货口
    ctx.fillStyle = '#1b2429';
    roundRect(ctx, 40, 760, 300, 74, 8);
    ctx.fill();
    ctx.fillStyle = '#2f3d44';
    ctx.fillRect(56, 782, 268, 30);
    // 投币面板
    ctx.fillStyle = '#d7e0dd';
    roundRect(ctx, 360, 740, 128, 128, 10);
    ctx.fill();
    ctx.fillStyle = '#39474d';
    ctx.fillRect(378, 758, 20, 42);
    ctx.fillStyle = '#8fe4d2';
    ctx.fillRect(410, 758, 60, 26);
    ctx.fillStyle = '#26363b';
    ctx.fillRect(410, 792, 60, 18);
    ctx.fillStyle = '#39474d';
    roundRect(ctx, 378, 812, 92, 34, 6);
    ctx.fill();
    // 底部
    ctx.fillStyle = '#c9d4d1';
    ctx.fillRect(0, 900, 512, 124);
    ctx.fillStyle = '#aab8b5';
    ctx.fillRect(0, 900, 512, 8);
    return toTex(c, 1, 1);
  })();

  /* ---------- 杂志墙 ---------- */
  const magazineGrid = (() => {
    const [c, ctx] = canvas(512, 512);
    const rnd = rngFactory(131);
    ctx.fillStyle = '#cfd8d4';
    ctx.fillRect(0, 0, 512, 512);
    const palette = ['#ff8f7d', '#ffd166', '#8fe4d2', '#7fb2e8', '#f7a8c4', '#b7df6b', '#ffffff', '#f2e6c9'];
    const cols = 4;
    const rows = 5;
    const w = 118;
    const h = 92;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const x = 10 + k * (w + 8);
        const y = 10 + r * (h + 8);
        ctx.fillStyle = '#f7f6f0';
        ctx.fillRect(x, y, w, h);
        const col = palette[(r * 3 + k) % palette.length];
        ctx.fillStyle = col;
        ctx.fillRect(x + 5, y + 16, w - 10, h - 34);
        ctx.fillStyle = 'rgba(28,42,48,0.78)';
        ctx.fillRect(x + 5, y + 5, w - 10, 10);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(x + 12, y + 24, 26, 30);
        ctx.fillStyle = 'rgba(28,42,48,0.55)';
        ctx.fillRect(x + 8, y + h - 16, w - 16, 3);
      }
    }
    return toTex(c, 1, 1);
  })();

  /* ---------- 公告栏 ---------- */
  const bulletin = (() => {
    const [c, ctx] = canvas(512, 384);
    const rnd = rngFactory(151);
    ctx.fillStyle = '#b08355';
    ctx.fillRect(0, 0, 512, 384);
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = `rgba(${180 + rnd() * 40},${140 + rnd() * 40},${90 + rnd() * 40},0.35)`;
      ctx.fillRect(rnd() * 512, rnd() * 384, 2, 2);
    }
    ctx.strokeStyle = '#6d7d80';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 500, 372);
    const papers: [number, number, number, number, string][] = [
      [34, 34, 130, 172, '#fdf8ea'],
      [186, 26, 118, 150, '#ffffff'],
      [322, 44, 150, 180, '#ffe8d8'],
      [46, 222, 150, 126, '#e8f5ef'],
      [224, 200, 112, 154, '#fff6d8'],
      [356, 246, 132, 108, '#ffffff'],
    ];
    papers.forEach(([x, y, w, h, col], i) => {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate((rnd() - 0.5) * 0.07);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
      ctx.fillStyle = col;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = ['#e05d5d', '#2f7f7a', '#3f6f9f'][i % 3];
      ctx.fillRect(-w / 2, -h / 2, w, 12);
      ctx.fillStyle = 'rgba(40,52,56,0.55)';
      for (let l = 0; l < 6; l++) ctx.fillRect(-w / 2 + 10, -h / 2 + 30 + l * 14, w - 20 - rnd() * 20, 3);
      if (i % 2 === 0) {
        ctx.fillStyle = ['#8fe4d2', '#ffd166', '#ff9a8a'][i % 3];
        ctx.fillRect(-w / 2 + 10, -h / 2 + 14, w - 20, 34);
      }
      ctx.beginPath();
      ctx.arc(0, -h / 2 + 6, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#e05d5d';
      ctx.fill();
      ctx.restore();
    });
    return toTex(c, 1, 1);
  })();

  /* ---------- 排水沟盖 ---------- */
  const grate = (() => {
    const [c, ctx] = canvas(128, 256);
    ctx.fillStyle = '#242c35';
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = '#0b0f14';
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(14, 10 + i * 20, 100, 11);
    }
    ctx.fillStyle = '#4a5663';
    ctx.fillRect(0, 0, 12, 256);
    ctx.fillRect(116, 0, 12, 256);
    ctx.fillRect(0, 0, 128, 6);
    ctx.fillRect(0, 250, 128, 6);
    return toTex(c, 1, 6);
  })();

  /* ---------- 门口地垫 ---------- */
  const entranceMat = (() => {
    const [c, ctx] = canvas(512, 256);
    ctx.fillStyle = '#2a3138';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#20262c';
    for (let i = 0; i < 14; i++) ctx.fillRect(0, i * 18, 512, 8);
    ctx.strokeStyle = '#8fe4d2';
    ctx.lineWidth = 8;
    ctx.strokeRect(16, 16, 480, 224);
    ctx.fillStyle = '#dff8f0';
    ctx.font = `700 52px ${JP}`;
    ctx.textAlign = 'center';
    ctx.fillText('いらっしゃいませ', 256, 146);
    return toTex(c, 1, 1);
  })();

  /* ---------- 铭牌 ---------- */
  const nameplate = (() => {
    const [c, ctx] = canvas(768, 192);
    const g = ctx.createLinearGradient(0, 0, 0, 192);
    g.addColorStop(0, '#d8b878');
    g.addColorStop(0.5, '#c49b57');
    g.addColorStop(1, '#a97f42');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = 'rgba(70,50,24,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, 744, 168);
    ctx.fillStyle = '#3c2c14';
    ctx.font = `700 54px ${JP}`;
    ctx.textAlign = 'left';
    ctx.fillText('HOSHIZORA  MART', 44, 84);
    ctx.font = `500 30px ${JP}`;
    ctx.fillStyle = 'rgba(60,44,20,0.8)';
    ctx.fillText('雨夜の角  ·  1:64  ·  DIORAMA', 46, 136);
    ctx.textAlign = 'right';
    ctx.font = `700 28px ${JP}`;
    ctx.fillText('No.07', 722, 84);
    ctx.font = `500 22px ${JP}`;
    ctx.fillText('TOKYO  NIGHT', 722, 122);
    return toTex(c, 1, 1);
  })();

  /* ---------- 海报 ---------- */
  const posterMake = (seed: number, kind: number): THREE.CanvasTexture => {
    const [c, ctx] = canvas(384, 512);
    const rnd = rngFactory(seed);
    const bg = ['#fdf6e8', '#e9f7f1', '#ffe9df', '#e7eef8'][kind % 4];
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 384, 512);
    if (kind % 3 === 0) {
      // 炸鸡
      ctx.fillStyle = '#ff8371';
      ctx.beginPath();
      ctx.arc(192, 210, 118, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(120 + rnd() * 150, 150 + rnd() * 130, 20 + rnd() * 16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#1f4f56';
      ctx.font = `800 62px ${JP}`;
      ctx.textAlign = 'center';
      ctx.fillText('からあげ', 192, 386);
      ctx.fillStyle = '#ff8371';
      ctx.font = `700 34px ${JP}`;
      ctx.fillText('新発売', 192, 440);
    } else if (kind % 3 === 1) {
      // 咖啡
      ctx.fillStyle = '#2f7f7a';
      ctx.fillRect(0, 0, 384, 150);
      ctx.fillStyle = '#fff6e6';
      ctx.font = `800 48px ${JP}`;
      ctx.textAlign = 'center';
      ctx.fillText('COFFEE', 192, 96);
      ctx.fillStyle = '#fff6e6';
      ctx.beginPath();
      ctx.moveTo(120, 210);
      ctx.lineTo(264, 210);
      ctx.lineTo(246, 344);
      ctx.lineTo(138, 344);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5a3a22';
      ctx.beginPath();
      ctx.ellipse(192, 214, 72, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 40px ${JP}`;
      ctx.fillText('HOT', 192, 410);
      ctx.fillStyle = '#7a6a52';
      ctx.font = `600 26px ${JP}`;
      ctx.fillText('あたたかい一杯を', 192, 458);
    } else {
      // 冰淇淋
      ctx.fillStyle = '#8fe4d2';
      ctx.fillRect(0, 0, 384, 512);
      ctx.fillStyle = '#fffdf6';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(192, 300 - i * 56, 78 - i * 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f2b56b';
      ctx.beginPath();
      ctx.moveTo(138, 322);
      ctx.lineTo(246, 322);
      ctx.lineTo(192, 470);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2f7f7a';
      ctx.font = `800 40px ${JP}`;
      ctx.textAlign = 'center';
      ctx.fillText('アイス', 192, 90);
    }
    return toTex(c, 1, 1);
  };
  const posters = [posterMake(211, 0), posterMake(223, 1), posterMake(227, 2), posterMake(229, 0)];

  /* ---------- 吊牌 ---------- */
  const hangMake = (label: string, accent: string): THREE.CanvasTexture => {
    const [c, ctx] = canvas(512, 128);
    ctx.fillStyle = '#fbfffd';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 108, 512, 20);
    ctx.fillStyle = '#1f4f56';
    ctx.font = `800 68px ${JP}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, 256, 84);
    return toTex(c, 1, 1);
  };
  const hangSigns = [
    hangMake('飲料', '#8fe4d2'),
    hangMake('おにぎり', '#ffd166'),
    hangMake('お弁当', '#ff9a8a'),
    hangMake('レジ', '#9ec3f0'),
  ];

  /* ---------- 玻璃门贴 ---------- */
  const windowDecal = (() => {
    const [c, ctx] = canvas(512, 512);
    ctx.clearRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(255,246,226,0.92)';
    roundRect(ctx, 40, 40, 432, 432, 26);
    ctx.fill();
    ctx.fillStyle = '#2f7f7a';
    ctx.font = `800 62px ${JP}`;
    ctx.textAlign = 'center';
    ctx.fillText('おにぎり', 256, 168);
    ctx.fillText('100円', 256, 258);
    ctx.fillStyle = '#ff8371';
    ctx.fillRect(96, 300, 320, 10);
    ctx.fillStyle = '#1f4f56';
    ctx.font = `600 34px ${JP}`;
    ctx.fillText('あたためますか？', 256, 372);
    ctx.font = `500 24px ${JP}`;
    ctx.fillStyle = '#5f8b86';
    ctx.fillText('HOSHIZORA MART', 256, 424);
    return toTex(c, 1, 1);
  })();

  const slidingDoorDecal = (() => {
    const [c, ctx] = canvas(256, 512);
    ctx.clearRect(0, 0, 256, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `700 40px ${JP}`;
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(128, 256);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('自動ドア', 0, 12);
    ctx.restore();
    return toTex(c, 1, 1);
  })();

  const hotSnack = (() => {
    const [c, ctx] = canvas(512, 256);
    ctx.fillStyle = '#2b3238';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#ffb26b';
    ctx.font = `800 54px ${JP}`;
    ctx.textAlign = 'center';
    ctx.fillText('HOT SNACK', 256, 76);
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(96 + i * 108, 156, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e8f5ef';
    ctx.font = `600 28px ${JP}`;
    ctx.fillText('できたて', 256, 228);
    return toTex(c, 1, 1);
  })();

  const tileBand = (() => {
    const [c, ctx] = canvas(256, 64);
    ctx.fillStyle = '#2f7f7a';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#8fe4d2';
    for (let i = 0; i < 8; i++) ctx.fillRect(i * 32 + 8, 18, 16, 28);
    return toTex(c, 1, 1);
  })();

  return {
    asphalt,
    sidewalk,
    plinth,
    shopWall,
    interiorFloor,
    interiorWall,
    signFascia,
    signBlade,
    vendingFront,
    magazineGrid,
    bulletin,
    grate,
    entranceMat,
    nameplate,
    posters,
    hangSigns,
    windowDecal,
    slidingDoorDecal,
    hotSnack,
    tileBand,
  };
}
