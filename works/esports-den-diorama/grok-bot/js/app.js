import * as THREE from 'three';
import { OrbitControls } from '../vendor/addons/controls/OrbitControls.js';
import { RoomEnvironment } from '../vendor/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';

const WEATHERS = ['sunny', 'rain', 'dusk', 'night', 'snow'];

const S = {
  base: 7.0,
  baseH: 0.36,
  margin: 0.22,
  wallT: 0.08,
  wallH: 2.58,
  roomW: 5.56,
  roomD: 5.18,
};

const state = {
  lightsOn: true,
  lightMix: 1,
  curtain: 1,
  curtainTarget: 1,
  weather: 'sunny',
  weatherIndex: 0,
  robotMode: 'idle',
  drawers: [false, false, false],
};

const dimmables = [];
const glowMats = [];
const anim = {
  fans: [],
  brushes: [],
  droplets: [],
  streaks: [],
  rain: null,
  snow: null,
  tyndall: [],
  sun: null,
  moon: null,
  cityWindows: [],
  puddles: [],
  pixel: { tex: null, ctx: null, canvas: null },
  screen: { tex: null, ctx: null, canvas: null },
  rgb: [],
  curtains: { left: null, right: null },
  buttons: [],
  drawers: [],
  robot: null,
  dock: null,
  path: [],
  robotT: 0,
  robotPhase: 'idle',
};

let renderer, scene, camera, controls, clock;
let sunLight, moonLight, hemi, coveCool, coveWarm, lampLight, cabinetLight, windowFill;
let skyMesh, skyUniforms;
let wetGround;
const pointer = { x: 0, y: 0, down: false, sx: 0, sy: 0 };
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const interactives = [];
const tmp = {
  v: new THREE.Vector3(),
  v2: new THREE.Vector3(),
  c: new THREE.Color(),
};

function seedRng(seed) {
  let s = seed | 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

function mulberry(i) {
  let t = (i += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function phys(params = {}) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.5,
    metalness: 0,
    ...params,
  });
  return mat;
}

function registerDim(mat, kind = 'furniture') {
  dimmables.push({
    mat,
    kind,
    color: mat.color ? mat.color.clone() : null,
    emissive: mat.emissive ? mat.emissive.clone() : null,
    emissiveIntensity: mat.emissiveIntensity ?? 0,
    sheen: mat.sheen ?? 0,
    sheenColor: mat.sheenColor ? mat.sheenColor.clone() : null,
  });
  return mat;
}

function registerGlow(mat, baseIntensity) {
  mat.emissiveIntensity = baseIntensity ?? mat.emissiveIntensity ?? 1;
  glowMats.push({
    mat,
    color: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
    intensity: mat.emissiveIntensity,
  });
  return mat;
}

function mesh(geo, mat, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  if (opts.scale) m.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
  if (opts.name) m.name = opts.name;
  if (opts.parent) opts.parent.add(m);
  return m;
}

function rbox(w, h, d, r = 0.02, seg = 3) {
  const radius = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  return new RoundedBoxGeometry(w, h, d, seg, Math.max(0.001, radius));
}

function contactShadow(parent, w, d, opacity = 0.32, y = 0.003) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

function markHit(obj, data) {
  obj.userData.hit = data;
  interactives.push(obj);
  return obj;
}

function makeCanvas(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = opts.linear ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = opts.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = opts.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  tex.needsUpdate = true;
  return tex;
}

function texWood(seed = 7, tone = [86, 64, 44]) {
  return makeCanvas(512, 512, (ctx, w, h) => {
    const rnd = seedRng(seed);
    ctx.fillStyle = `rgb(${tone[0]},${tone[1]},${tone[2]})`;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const n = Math.sin(y * 0.08 + rnd() * 2) * 10 + Math.sin(y * 0.31) * 5;
      const shade = 0.82 + 0.2 * Math.sin(y * 0.15 + n * 0.05) + (rnd() - 0.5) * 0.08;
      ctx.fillStyle = `rgb(${(tone[0] * shade) | 0},${(tone[1] * shade) | 0},${(tone[2] * shade) | 0})`;
      ctx.fillRect(0, y, w, 1);
      if (rnd() < 0.08) {
        ctx.globalAlpha = 0.15;
        ctx.fillStyle = '#1a120c';
        ctx.fillRect(rnd() * w, y, 40 + rnd() * 80, 1);
        ctx.globalAlpha = 1;
      }
    }
  }, { repeat: [1, 1] });
}

function texConcrete() {
  return makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2a2c31';
    ctx.fillRect(0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (mulberry(i * 13) * 28 - 14) | 0;
      d[i] = Math.max(0, Math.min(255, 42 + n));
      d[i + 1] = Math.max(0, Math.min(255, 44 + n));
      d[i + 2] = Math.max(0, Math.min(255, 49 + n));
    }
    ctx.putImageData(img, 0, 0);
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = '#000';
      ctx.beginPath();
      ctx.moveTo(mulberry(i * 3) * w, 0);
      ctx.lineTo(mulberry(i * 3 + 1) * w, h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }, { repeat: [2, 2] });
}

function texFabric(color = '#c8b8a4', seed = 3) {
  return makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const weave = ((x >> 1) + (y >> 1)) % 2 === 0 ? 8 : -6;
        const n = (mulberry(x * 31 + y * 17 + seed) - 0.5) * 16 + weave;
        d[i] = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat: [2, 2] });
}

function texMetal() {
  return makeCanvas(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#8a9098');
    g.addColorStop(0.5, '#d4d8de');
    g.addColorStop(1, '#7c828a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.18;
    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle = mulberry(y) > 0.5 ? '#fff' : '#000';
      ctx.fillRect(0, y, w, 1);
    }
    ctx.globalAlpha = 1;
  }, { repeat: [1, 1], linear: true });
}

function texRug() {
  return makeCanvas(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#3a2a22';
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const palette = ['#6b3a2a', '#8a5a3a', '#c4a078', '#2c2420', '#d9c4a0', '#5a3030'];
    for (let r = 7; r >= 1; r--) {
      ctx.strokeStyle = palette[r % palette.length];
      ctx.lineWidth = 10 + r * 2;
      ctx.strokeRect(80 + (7 - r) * 36, 80 + (7 - r) * 36, w - 160 - (7 - r) * 72, h - 160 - (7 - r) * 72);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.strokeStyle = i % 2 ? '#c4a078' : '#6b3a2a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 340, cy + Math.sin(a) * 340);
      ctx.stroke();
    }
    ctx.fillStyle = '#2a1c16';
    ctx.beginPath();
    ctx.arc(cx, cy, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d9c4a0';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#e8d7b5';
    ctx.font = '700 72px "PingFang SC","Hiragino Sans GB","Songti SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('世界和平', cx, cy);
    ctx.font = '600 28px "PingFang SC","Hiragino Sans GB",sans-serif';
    ctx.fillStyle = '#c4a078';
    ctx.fillText('WORLD PEACE', cx, cy + 58);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (mulberry(i * 9) - 0.5) * 18;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
  });
}

function texPegboard() {
  return makeCanvas(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#2b2e33';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1a1c20';
    const step = 48;
    for (let y = step / 2; y < h; y += step) {
      for (let x = step / 2; x < w; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3a3e45';
        ctx.beginPath();
        ctx.arc(x - 1, y - 1, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1a1c20';
      }
    }
  }, { repeat: [1, 1] });
}

function texPhoto(kind, seed) {
  return makeCanvas(512, 640, (ctx, w, h) => {
    const grads = {
      city: ['#1b1e3a', '#6a4a6a', '#e8a060'],
      sea: ['#0c2038', '#1a5a78', '#d8e8f0'],
      forest: ['#142016', '#2f5a30', '#c8d8a0'],
      portrait: ['#201818', '#8a4a40', '#f0d0b8'],
    };
    const gcol = grads[kind] || grads.city;
    const g = ctx.createLinearGradient(0, 0, w * 0.2, h);
    g.addColorStop(0, gcol[0]);
    g.addColorStop(0.55, gcol[1]);
    g.addColorStop(1, gcol[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const rnd = seedRng(seed);
    if (kind === 'city') {
      for (let i = 0; i < 28; i++) {
        const x = rnd() * w;
        const bw = 18 + rnd() * 36;
        const bh = 80 + rnd() * 280;
        ctx.fillStyle = `rgba(8,10,20,${0.55 + rnd() * 0.4})`;
        ctx.fillRect(x, h - bh, bw, bh);
        for (let y = h - 20; y > h - bh + 10; y -= 12) {
          if (rnd() > 0.35) {
            ctx.fillStyle = rnd() > 0.5 ? '#f0d090' : '#9ad0ff';
            ctx.fillRect(x + 3, y, bw - 6, 4);
          }
        }
      }
    } else if (kind === 'sea') {
      ctx.fillStyle = '#0a1828';
      ctx.fillRect(0, h * 0.55, w, h * 0.45);
      for (let i = 0; i < 12; i++) {
        ctx.strokeStyle = `rgba(220,240,255,${0.1 + rnd() * 0.2})`;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.55 + i * 18);
        for (let x = 0; x < w; x += 12) {
          ctx.lineTo(x, h * 0.55 + i * 18 + Math.sin(x * 0.03 + i) * 6);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#f2e4b0';
      ctx.beginPath();
      ctx.arc(w * 0.7, h * 0.28, 28, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'forest') {
      for (let i = 0; i < 20; i++) {
        const x = rnd() * w;
        ctx.fillStyle = `rgba(${20 + rnd() * 40},${50 + rnd() * 80},${20 + rnd() * 30},0.85)`;
        ctx.beginPath();
        ctx.moveTo(x, h * 0.85);
        ctx.lineTo(x + 30 + rnd() * 40, h * 0.2 + rnd() * 200);
        ctx.lineTo(x + 70, h * 0.85);
        ctx.fill();
      }
      ctx.fillStyle = '#1a2818';
      ctx.fillRect(0, h * 0.8, w, h * 0.2);
    } else {
      ctx.fillStyle = '#f0d0b8';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.38, 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a4a40';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.85, 110, 160, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#201010';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.28, 78, Math.PI, 0);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, w - 16, h - 16);
  });
}

function texKeyboard() {
  return makeCanvas(1024, 360, (ctx, w, h) => {
    ctx.fillStyle = '#16181c';
    ctx.fillRect(0, 0, w, h);
    const rows = [
      { y: 28, keys: 15, w: 58, offset: 16 },
      { y: 100, keys: 14, w: 58, offset: 40 },
      { y: 172, keys: 13, w: 58, offset: 70 },
      { y: 244, keys: 12, w: 58, offset: 100 },
    ];
    const labels = 'QWERTYUIOPASDFGHJKLZXCVBNM'.split('');
    let li = 0;
    rows.forEach((row, ri) => {
      for (let i = 0; i < row.keys; i++) {
        const x = row.offset + i * (row.w + 8);
        const accent = (ri === 1 && i >= 0 && i <= 3) || (ri === 0 && i === 0);
        ctx.fillStyle = accent ? '#e8a040' : '#2a2e34';
        roundRect(ctx, x, row.y, row.w, 58, 6);
        ctx.fill();
        ctx.fillStyle = accent ? '#2a1a08' : '#d0d4da';
        ctx.font = '600 16px ui-sans-serif, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(labels[li % labels.length], x + 8, row.y + 22);
        li++;
      }
    });
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function texSign(text, bg, fg) {
  return makeCanvas(512, 192, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = fg;
    ctx.font = '700 72px "PingFang SC","Hiragino Sans GB",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
  });
}

function texButton(label, icon) {
  return makeCanvas(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#1c1e22';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a9098';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#e8eaee';
    ctx.font = '600 28px "PingFang SC","Hiragino Sans GB",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (icon === 'robot') {
      ctx.strokeStyle = '#e8eaee';
      ctx.lineWidth = 7;
      roundRect(ctx, 88, 70, 80, 48, 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(108, 130, 10, 0, Math.PI * 2);
      ctx.arc(148, 130, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (icon === 'light') {
      ctx.beginPath();
      ctx.arc(w / 2, 100, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(116, 124, 24, 22);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(a) * 40, 100 + Math.sin(a) * 40);
        ctx.lineTo(w / 2 + Math.cos(a) * 54, 100 + Math.sin(a) * 54);
        ctx.lineWidth = 6;
        ctx.stroke();
      }
    } else if (icon === 'curtain') {
      ctx.fillRect(86, 70, 12, 90);
      ctx.fillRect(158, 70, 12, 90);
      ctx.fillRect(86, 70, 84, 10);
      for (let i = 0; i < 5; i++) ctx.fillRect(102 + i * 10, 82, 6, 78);
    } else {
      ctx.beginPath();
      ctx.arc(110, 100, 22, 0.4, Math.PI * 2 - 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(150, 112, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#d0d4da';
    ctx.font = '700 32px "PingFang SC","Hiragino Sans GB",sans-serif';
    ctx.fillText(label, w / 2, 200);
  });
}

function texPixelFrame() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  anim.pixel = { tex, ctx, canvas };
  return tex;
}

function texScreen() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  anim.screen = { tex, ctx, canvas };
  return tex;
}

function wrinklePlane(w, d, segW, segD, fn) {
  const geo = new THREE.PlaneGeometry(w, d, segW, segD);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, fn(x, y, i));
  }
  geo.computeVertexNormals();
  return geo;
}

const T = {};

function buildTextures() {
  T.woodDark = texWood(11, [62, 46, 34]);
  T.woodWarm = texWood(21, [120, 86, 54]);
  T.woodFloor = texWood(5, [38, 28, 22]);
  T.woodFloor.repeat.set(6, 6);
  T.concrete = texConcrete();
  T.fabricBed = texFabric('#d9cfc4', 4);
  T.fabricSofa = texFabric('#4a4540', 8);
  T.fabricPillow = texFabric('#ece4d8', 2);
  T.metal = texMetal();
  T.rug = texRug();
  T.pegboard = texPegboard();
  T.kb = texKeyboard();
  T.photos = [
    texPhoto('city', 11),
    texPhoto('sea', 22),
    texPhoto('forest', 33),
    texPhoto('portrait', 44),
  ];
  T.signGame = texSign('GAME ON', '#141416', '#ff4d6a');
  T.signLevel = texSign('LEVEL 01', '#101218', '#5ce1ff');
  T.signRgb = texSign('RGB', '#101010', '#c6ff4d');
  T.btn = {
    robot: texButton('清扫', 'robot'),
    light: texButton('灯光', 'light'),
    curtain: texButton('窗帘', 'curtain'),
    weather: texButton('天气', 'weather'),
  };
  T.pixel = texPixelFrame();
  T.screen = texScreen();
  T.worldPeace = makeCanvas(1024, 180, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#f4f1ea';
    ctx.font = '700 110px "PingFang SC","Hiragino Sans GB","Songti SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('世界和平', w / 2, h / 2);
  });
}

function roomBounds() {
  const half = S.base / 2;
  const innerW = S.roomW / 2;
  const back = -half + S.margin + 1.22 + S.wallT;
  const front = half - S.margin;
  const left = -innerW;
  const right = innerW;
  return { left, right, back, front, innerW, half };
}

function buildBase(root) {
  const B = roomBounds();
  const baseMat = registerDim(phys({
    color: 0x1b1d21,
    roughness: 0.42,
    metalness: 0.12,
    map: T.concrete,
    clearcoat: 0.15,
    clearcoatRoughness: 0.6,
  }));
  const lipMat = registerDim(phys({
    color: 0x16181c,
    roughness: 0.62,
    metalness: 0.08,
  }));
  const base = mesh(rbox(S.base, S.baseH, S.base, 0.06, 2), baseMat, {
    pos: [0, -S.baseH / 2, 0],
    parent: root,
    name: 'base',
  });
  mesh(rbox(S.base + 0.08, 0.045, S.base + 0.08, 0.02, 2), lipMat, {
    pos: [0, 0.01, 0],
    parent: root,
    cast: false,
  });
  const bevel = registerDim(phys({ color: 0x121416, roughness: 0.7, metalness: 0.05 }));
  mesh(new THREE.BoxGeometry(S.base - 0.1, 0.03, S.base - 0.1), bevel, {
    pos: [0, 0.018, 0],
    parent: root,
    cast: false,
  });

  const panelMat = registerDim(phys({ color: 0x15171a, roughness: 0.35, metalness: 0.25 }));
  const panel = mesh(rbox(2.55, 0.2, 0.1, 0.02, 2), panelMat, {
    pos: [0, -0.14, B.half - 0.02],
    parent: root,
    name: 'button-panel',
  });

  const labels = [
    { key: 'robot', title: '清扫' },
    { key: 'light', title: '灯光' },
    { key: 'curtain', title: '窗帘' },
    { key: 'weather', title: '天气' },
  ];
  labels.forEach((item, i) => {
    const x = -0.9 + i * 0.6;
    const grp = new THREE.Group();
    grp.position.set(x, -0.13, B.half + 0.03);
    root.add(grp);
    const bezel = mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.04, 32), phys({
      color: 0x2c3036,
      roughness: 0.3,
      metalness: 0.6,
    }), { parent: grp, cast: false });
    const btnMat = phys({
      color: 0x1a1d22,
      roughness: 0.35,
      metalness: 0.2,
      map: T.btn[item.key],
    });
    const cap = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.035, 32), btnMat, {
      pos: [0, 0.02, 0],
      parent: grp,
      name: `btn-${item.key}`,
    });
    const ledMat = registerGlow(phys({
      color: 0x111111,
      roughness: 0.3,
      emissive: new THREE.Color('#6ee0ff'),
      emissiveIntensity: 0.8,
    }), 0.8);
    const led = mesh(new THREE.TorusGeometry(0.1, 0.008, 8, 24), ledMat, {
      rot: [Math.PI / 2, 0, 0],
      pos: [0, 0.03, 0],
      parent: grp,
      cast: false,
    });
    const plate = mesh(new THREE.PlaneGeometry(0.28, 0.08), registerDim(new THREE.MeshBasicMaterial({
      map: makeCanvas(256, 64, (ctx, w, h) => {
        ctx.fillStyle = '#0e1013';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#d7dbe2';
        ctx.font = '700 34px "PingFang SC","Hiragino Sans GB",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.title, w / 2, h / 2 + 2);
      }),
      transparent: true,
    }), 'graphic'), {
      pos: [0, -0.1, 0.052],
      parent: grp,
      cast: false,
      receive: false,
    });
    markHit(cap, { type: 'button', key: item.key });
    markHit(bezel, { type: 'button', key: item.key });
    anim.buttons.push({ key: item.key, group: grp, cap, led, ledMat });
  });
  return base;
}

function buildRoom(root) {
  const B = roomBounds();
  const floorMat = registerDim(phys({
    color: 0x6a5a4a,
    map: T.woodFloor,
    roughness: 0.48,
    metalness: 0.02,
    clearcoat: 0.12,
    clearcoatRoughness: 0.5,
  }));
  const floorW = B.right - B.left;
  const floorD = B.front - B.back;
  mesh(new THREE.BoxGeometry(floorW, 0.04, floorD), floorMat, {
    pos: [(B.left + B.right) / 2, -0.02, (B.front + B.back) / 2],
    parent: root,
    name: 'floor',
    cast: false,
  });

  const wallMat = registerDim(phys({
    color: 0x2f3238,
    roughness: 0.72,
    metalness: 0.04,
  }));
  const wallOut = registerDim(phys({
    color: 0x1c1e22,
    roughness: 0.55,
    metalness: 0.08,
  }));

  const left = new THREE.Group();
  left.position.set(B.left - S.wallT / 2, S.wallH / 2, (B.front + B.back) / 2);
  root.add(left);
  mesh(new THREE.BoxGeometry(S.wallT, S.wallH, floorD + S.wallT), wallMat, { parent: left, pos: [0.005, 0, 0] });
  mesh(new THREE.BoxGeometry(S.wallT, S.wallH, floorD + S.wallT + 0.02), wallOut, {
    parent: left,
    pos: [-0.01, 0, 0],
    cast: false,
  });

  const right = new THREE.Group();
  right.position.set(B.right + S.wallT / 2, S.wallH / 2, (B.front + B.back) / 2);
  root.add(right);
  mesh(new THREE.BoxGeometry(S.wallT, S.wallH, floorD + S.wallT), wallMat, { parent: right, pos: [-0.005, 0, 0] });
  mesh(new THREE.BoxGeometry(S.wallT, S.wallH, floorD + S.wallT + 0.02), wallOut, {
    parent: right,
    pos: [0.01, 0, 0],
    cast: false,
  });

  const winW = 3.15;
  const winH = 2.28;
  const winY = 1.18;
  const winCX = 0.62;
  const backZ = B.back - S.wallT / 2;
  const backLen = floorW + S.wallT;
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0, backZ);
  root.add(backGroup);

  function wallSeg(x, y, w, h) {
    mesh(new THREE.BoxGeometry(w, h, S.wallT), wallMat, { pos: [x, y, 0], parent: backGroup });
    mesh(new THREE.BoxGeometry(w, h, S.wallT), wallOut, { pos: [x, y, -0.01], parent: backGroup, cast: false });
  }
  const leftSolidW = (B.right - B.left) / 2 + winCX - winW / 2 + S.wallT / 2;
  const leftSolidX = B.left - S.wallT / 2 + leftSolidW / 2;
  wallSeg((B.left + (winCX - winW / 2)) / 2, S.wallH / 2, (winCX - winW / 2) - B.left, S.wallH);
  wallSeg((B.right + (winCX + winW / 2)) / 2, S.wallH / 2, B.right - (winCX + winW / 2), S.wallH);
  wallSeg(winCX, winY + winH / 2 + (S.wallH - (winY + winH / 2)) / 2, winW, S.wallH - (winY + winH / 2));
  wallSeg(winCX, (winY - winH / 2) / 2, winW, Math.max(0.06, winY - winH / 2));

  const frameMat = registerDim(phys({
    color: 0x0c0d10,
    roughness: 0.3,
    metalness: 0.7,
    map: T.metal,
  }));
  const frameT = 0.045;
  mesh(rbox(winW + 0.06, frameT, 0.07, 0.005), frameMat, { pos: [winCX, winY + winH / 2, 0.02], parent: backGroup });
  mesh(rbox(winW + 0.06, frameT, 0.07, 0.005), frameMat, { pos: [winCX, winY - winH / 2, 0.02], parent: backGroup });
  mesh(rbox(frameT, winH + 0.06, 0.07, 0.005), frameMat, { pos: [winCX - winW / 2, winY, 0.02], parent: backGroup });
  mesh(rbox(frameT, winH + 0.06, 0.07, 0.005), frameMat, { pos: [winCX + winW / 2, winY, 0.02], parent: backGroup });
  mesh(rbox(frameT * 0.7, winH, 0.05, 0.004), frameMat, { pos: [winCX, winY, 0.02], parent: backGroup });

  const glassMat = phys({
    color: 0xddeeff,
    roughness: 0.06,
    metalness: 0,
    transmission: 0.86,
    thickness: 0.08,
    ior: 1.45,
    transparent: true,
    opacity: 1,
    envMapIntensity: 1.2,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    side: THREE.DoubleSide,
  });
  const glass = mesh(new THREE.PlaneGeometry(winW - 0.04, winH - 0.04), glassMat, {
    pos: [winCX, winY, 0.01],
    parent: backGroup,
    name: 'window-glass',
    cast: false,
  });

  buildWindowWeather(backGroup, winCX, winY, winW, winH);
  buildCurtains(root, winCX, winY, winW, winH, B.back);

  const coveMat = registerGlow(phys({
    color: 0x222222,
    roughness: 0.4,
    emissive: new THREE.Color('#f0e6d0'),
    emissiveIntensity: 1.1,
  }), 1.1);
  mesh(new THREE.BoxGeometry(floorW - 0.1, 0.025, 0.06), coveMat, {
    pos: [0, S.wallH - 0.04, B.back + 0.05],
    parent: root,
    cast: false,
  });
  mesh(new THREE.BoxGeometry(0.06, 0.025, floorD - 0.1), coveMat, {
    pos: [B.left + 0.05, S.wallH - 0.04, (B.front + B.back) / 2],
    parent: root,
    cast: false,
  });
  mesh(new THREE.BoxGeometry(0.06, 0.025, floorD - 0.1), coveMat, {
    pos: [B.right - 0.05, S.wallH - 0.04, (B.front + B.back) / 2],
    parent: root,
    cast: false,
  });

  return { B, winW, winH, winY, winCX };
}

function buildCurtains(root, cx, cy, winW, winH, backZ) {
  const railMat = registerDim(phys({ color: 0x2a2d32, roughness: 0.3, metalness: 0.7 }));
  mesh(new THREE.CylinderGeometry(0.015, 0.015, winW + 0.25, 12), railMat, {
    pos: [cx, cy + winH / 2 + 0.05, backZ + 0.1],
    rot: [0, 0, Math.PI / 2],
    parent: root,
  });
  const cloth = registerDim(phys({
    color: 0x2a2430,
    roughness: 0.72,
    metalness: 0,
    side: THREE.DoubleSide,
    sheen: 0.3,
    sheenColor: new THREE.Color('#6a5070'),
    map: texFabric('#2a2430', 12),
  }));
  function panel(side) {
    const g = new THREE.Group();
    const folds = 9;
    for (let i = 0; i < folds; i++) {
      const strip = mesh(new THREE.BoxGeometry(0.085, winH, 0.03), cloth, {
        pos: [i * 0.072, 0, Math.sin(i * 1.2) * 0.012],
        parent: g,
      });
      strip.rotation.y = Math.sin(i * 0.9) * 0.12;
    }
    g.userData.folds = folds;
    g.userData.side = side;
    root.add(g);
    return g;
  }
  const left = panel(-1);
  const right = panel(1);
  anim.curtains.left = left;
  anim.curtains.right = right;
  anim.curtains.meta = { cx, cy, winW, winH, backZ };
  left.position.set(cx - winW / 2 + 0.1, cy, backZ + 0.11);
  right.position.set(cx + winW / 2 - 0.7, cy, backZ + 0.11);
}

function buildWindowWeather(backGroup, cx, cy, winW, winH) {
  const rnd = seedRng(99);
  const dropMat = phys({
    color: 0xffffff,
    roughness: 0.02,
    metalness: 0,
    transmission: 0.9,
    thickness: 0.2,
    transparent: true,
    opacity: 0.55,
    ior: 1.33,
  });
  const dropGeo = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < 70; i++) {
    const s = 0.006 + rnd() * 0.012;
    const m = mesh(dropGeo, dropMat, {
      pos: [cx + (rnd() - 0.5) * (winW - 0.2), cy + (rnd() - 0.5) * (winH - 0.2), 0.03],
      scale: [s, s * (1.2 + rnd()), s * 0.7],
      parent: backGroup,
      cast: false,
      receive: false,
    });
    m.userData = { x: m.position.x, y0: m.position.y, speed: 0.01 + rnd() * 0.05, minY: cy - winH / 2 + 0.05, maxY: cy + winH / 2 - 0.05 };
    anim.droplets.push(m);
  }
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xcfe8ff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (let i = 0; i < 22; i++) {
    const h = 0.12 + rnd() * 0.35;
    const m = mesh(new THREE.PlaneGeometry(0.006, h), streakMat, {
      pos: [cx + (rnd() - 0.5) * (winW - 0.25), cy + (rnd() - 0.5) * (winH - 0.4), 0.028],
      parent: backGroup,
      cast: false,
      receive: false,
    });
    m.userData = { y0: m.position.y, h, speed: 0.12 + rnd() * 0.25, minY: cy - winH / 2 + 0.08, maxY: cy + winH / 2 - 0.08 };
    anim.streaks.push(m);
  }
}

function buildSkyAndCity(root, room) {
  const B = room.B;
  const cityZ0 = B.back - S.wallT;
  const cityDepth = 1.18;
  const box = new THREE.Group();
  root.add(box);

  skyUniforms = {
    topColor: { value: new THREE.Color('#7ec8ff') },
    midColor: { value: new THREE.Color('#cfe9ff') },
    botColor: { value: new THREE.Color('#eef6ff') },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 botColor;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = mix(botColor, midColor, clamp(h * 1.4 + 0.4, 0.0, 1.0));
        col = mix(col, topColor, clamp(h * 0.9 + 0.1, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  skyMesh = mesh(new THREE.SphereGeometry(18, 32, 16), skyMat, {
    pos: [0, 1, -2],
    parent: root,
    cast: false,
    receive: false,
  });
  skyMesh.renderOrder = -10;

  const sunMat = registerGlow(phys({
    color: 0xfff0c0,
    emissive: new THREE.Color('#ffe9a0'),
    emissiveIntensity: 4,
    roughness: 0.4,
  }), 4);
  anim.sun = mesh(new THREE.SphereGeometry(0.28, 24, 16), sunMat, {
    parent: root,
    cast: false,
    receive: false,
    name: 'sun',
  });
  const moonMat = registerGlow(phys({
    color: 0xe6e9f0,
    emissive: new THREE.Color('#cdd6ea'),
    emissiveIntensity: 0.7,
    roughness: 0.85,
  }), 0.7);
  anim.moon = mesh(new THREE.SphereGeometry(0.22, 24, 16), moonMat, {
    parent: root,
    cast: false,
    receive: false,
    name: 'moon',
  });
  const craters = [
    [0.07, 0.08, 0.18, 0.05],
    [-0.1, 0.04, 0.14, 0.04],
    [0.02, -0.1, 0.16, 0.035],
  ];
  const craterMat = phys({ color: 0xc5cad3, roughness: 0.9 });
  craters.forEach((c) => {
    mesh(new THREE.SphereGeometry(c[3], 10, 8), craterMat, {
      pos: [c[0], c[1], c[2] * 0.22],
      parent: anim.moon,
      cast: false,
    });
  });

  const streetMat = registerDim(phys({
    color: 0x2a2c30,
    roughness: 0.7,
    metalness: 0.1,
  }));
  mesh(new THREE.BoxGeometry(S.roomW, 0.04, cityDepth), streetMat, {
    pos: [0, -0.02, cityZ0 - cityDepth / 2],
    parent: box,
    cast: false,
  });
  wetGround = mesh(new THREE.PlaneGeometry(S.roomW - 0.1, cityDepth - 0.08), phys({
    color: 0x1a1e26,
    roughness: 0.12,
    metalness: 0.2,
    envMapIntensity: 1.4,
    transparent: true,
    opacity: 0,
  }), {
    pos: [0, 0.004, cityZ0 - cityDepth / 2],
    rot: [-Math.PI / 2, 0, 0],
    parent: box,
    cast: false,
  });
  const puddleMat = phys({
    color: 0x1a2430,
    roughness: 0.06,
    metalness: 0.15,
    envMapIntensity: 1.6,
    transparent: true,
    opacity: 0,
  });
  [[-0.7, -0.35], [0.4, -0.55], [1.2, -0.28], [-0.1, -0.8]].forEach((p, i) => {
    const puddle = mesh(new THREE.CircleGeometry(0.16 + i * 0.04, 20), puddleMat, {
      pos: [p[0] + 0.4, 0.006, cityZ0 + p[1]],
      rot: [-Math.PI / 2, 0, 0],
      parent: box,
      cast: false,
    });
    anim.puddles.push(puddle);
  });

  const blds = [
    { x: -1.9, z: -0.85, w: 0.55, d: 0.4, h: 1.7, hue: 0x2a3038 },
    { x: -1.25, z: -0.7, w: 0.45, d: 0.38, h: 2.05, hue: 0x33383f },
    { x: -0.6, z: -0.9, w: 0.6, d: 0.42, h: 1.35, hue: 0x3a2e2e },
    { x: 0.1, z: -0.65, w: 0.5, d: 0.4, h: 2.15, hue: 0x2c3340 },
    { x: 0.75, z: -0.88, w: 0.48, d: 0.36, h: 1.85, hue: 0x2a2a30 },
    { x: 1.4, z: -0.6, w: 0.58, d: 0.44, h: 2.2, hue: 0x3a3f46 },
    { x: 2.05, z: -0.8, w: 0.42, d: 0.34, h: 1.5, hue: 0x2b3036 },
    { x: -1.6, z: -0.35, w: 0.3, d: 0.22, h: 0.9, hue: 0x40444a },
    { x: 0.9, z: -0.32, w: 0.28, d: 0.2, h: 0.7, hue: 0x353038 },
  ];
  blds.forEach((b, idx) => {
    const g = new THREE.Group();
    g.position.set(b.x + 0.15, 0, cityZ0 + b.z);
    box.add(g);
    const bodyMat = registerDim(phys({ color: b.hue, roughness: 0.62, metalness: 0.15 }));
    mesh(rbox(b.w, b.h, b.d, 0.01, 1), bodyMat, { pos: [0, b.h / 2, 0], parent: g });
    const winTex = makeCanvas(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#15171c';
      ctx.fillRect(0, 0, w, h);
      for (let y = 10; y < h - 8; y += 14) {
        for (let x = 8; x < w - 6; x += 12) {
          const on = mulberry(idx * 200 + x * 9 + y * 3) > 0.35;
          ctx.fillStyle = on ? '#f2d79a' : '#3a4550';
          ctx.fillRect(x, y, 7, 8);
        }
      }
    });
    const winNight = makeCanvas(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#090a0e';
      ctx.fillRect(0, 0, w, h);
      for (let y = 10; y < h - 8; y += 14) {
        for (let x = 8; x < w - 6; x += 12) {
          const on = mulberry(idx * 200 + x * 9 + y * 3) > 0.38;
          ctx.fillStyle = on ? '#ffd37a' : '#161a22';
          ctx.fillRect(x, y, 7, 8);
        }
      }
    });
    const winMat = registerGlow(phys({
      color: 0xffffff,
      map: winTex,
      emissive: new THREE.Color('#ffcc77'),
      emissiveMap: winNight,
      emissiveIntensity: 0,
      roughness: 0.35,
    }), 0);
    winMat.userData.dayMap = winTex;
    mesh(new THREE.PlaneGeometry(b.w * 0.88, b.h * 0.82), winMat, {
      pos: [0, b.h / 2, b.d / 2 + 0.004],
      parent: g,
      cast: false,
    });
    mesh(new THREE.PlaneGeometry(b.w * 0.88, b.h * 0.82), winMat, {
      pos: [0, b.h / 2, -b.d / 2 - 0.004],
      rot: [0, Math.PI, 0],
      parent: g,
      cast: false,
    });
    anim.cityWindows.push(winMat);
  });

  const rainGeo = new THREE.BufferGeometry();
  const rainCount = 900;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (mulberry(i) - 0.5) * 5.2;
    rainPos[i * 3 + 1] = mulberry(i + 9) * 3.2;
    rainPos[i * 3 + 2] = cityZ0 - mulberry(i + 17) * 1.15;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0x9ecbff,
    size: 0.03,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  anim.rain = new THREE.Points(rainGeo, rainMat);
  anim.rain.userData.cityZ0 = cityZ0;
  box.add(anim.rain);

  const snowGeo = new THREE.BufferGeometry();
  const snowCount = 500;
  const snowPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (mulberry(i + 80) - 0.5) * 5.2;
    snowPos[i * 3 + 1] = mulberry(i + 90) * 3.2;
    snowPos[i * 3 + 2] = cityZ0 - mulberry(i + 70) * 1.15;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    color: 0xf6fbff,
    size: 0.035,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  anim.snow = new THREE.Points(snowGeo, snowMat);
  anim.snow.userData.cityZ0 = cityZ0;
  box.add(anim.snow);

  for (let i = 0; i < 4; i++) {
    const beam = mesh(new THREE.PlaneGeometry(0.55 + i * 0.1, 3.4), new THREE.MeshBasicMaterial({
      color: 0xffd2a0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }), {
      parent: root,
      cast: false,
      receive: false,
    });
    beam.userData.idx = i;
    anim.tyndall.push(beam);
  }
}


function buildLiving(root, B) {
  const living = new THREE.Group();
  living.name = 'living';
  root.add(living);

  const rugMat = registerDim(phys({
    color: 0xffffff,
    map: T.rug,
    roughness: 0.9,
    metalness: 0,
    sheen: 0.35,
    sheenColor: new THREE.Color('#d9c4a0'),
  }), 'graphic');
  const rug = mesh(new THREE.PlaneGeometry(2.35, 1.9), rugMat, {
    pos: [-1.35, 0.007, 1.15],
    rot: [-Math.PI / 2, 0, 0],
    parent: living,
    cast: false,
    name: 'rug',
  });

  const sofa = makeSofa();
  sofa.position.set(-1.82, 0, 1.12);
  sofa.rotation.y = Math.PI / 2;
  living.add(sofa);
  contactShadow(sofa, 1.35, 0.9, 0.38);

  const table = makeCoffeeTable();
  table.position.set(-0.78, 0, 1.18);
  living.add(table);
  contactShadow(table, 0.78, 0.54, 0.28);

  const bed = makeBed();
  bed.position.set(-1.78, 0, -1.2);
  living.add(bed);
  contactShadow(bed, 2.0, 1.42, 0.4);

  const dresser = makeDresser();
  dresser.position.set(-2.5, 0, 0.12);
  living.add(dresser);

  const boxes = makeShoeBoxes();
  boxes.position.set(-2.52, 0, 0.82);
  living.add(boxes);
  contactShadow(boxes, 0.4, 0.4, 0.22);

  const posters = [0.3, 0.82, 1.34, 1.86];
  posters.forEach((z, i) => {
    const frameMat = registerDim(phys({ color: 0x1a1a1c, roughness: 0.4, metalness: 0.2 }));
    const frame = mesh(rbox(0.46, 0.6, 0.03, 0.005), frameMat, {
      pos: [B.left + 0.025, 1.52, z],
      rot: [0, Math.PI / 2, 0],
      parent: living,
    });
    const photo = registerDim(phys({
      color: 0xffffff,
      map: T.photos[i],
      roughness: 0.35,
      metalness: 0,
    }), 'graphic');
    mesh(new THREE.PlaneGeometry(0.4, 0.54), photo, {
      pos: [B.left + 0.042, 1.52, z],
      rot: [0, Math.PI / 2, 0],
      parent: living,
      cast: false,
    });
  });

  const peaceMat = registerDim(new THREE.MeshBasicMaterial({
    map: T.worldPeace,
    transparent: true,
    color: 0xffffff,
  }), 'graphic');
  mesh(new THREE.PlaneGeometry(1.7, 0.28), peaceMat, {
    pos: [B.left + 0.012, 2.08, 1.08],
    rot: [0, Math.PI / 2, 0],
    parent: living,
    cast: false,
    receive: false,
    name: 'world-peace',
  });
  const peaceBack = registerDim(phys({ color: 0xf4f1ea, roughness: 0.45 }), 'graphic');
  mesh(rbox(1.72, 0.06, 0.01, 0.002), peaceBack, {
    pos: [B.left + 0.008, 2.08, 1.08],
    rot: [0, Math.PI / 2, 0],
    parent: living,
    cast: false,
  });
}

function makeSofa() {
  const g = new THREE.Group();
  const bodyMat = registerDim(phys({
    color: 0x4a4540,
    map: T.fabricSofa,
    roughness: 0.78,
    sheen: 0.4,
    sheenColor: new THREE.Color('#8a8078'),
  }));
  const woodMat = registerDim(phys({ color: 0xffffff, map: T.woodDark, roughness: 0.45 }));
  mesh(rbox(1.28, 0.36, 0.78, 0.04), bodyMat, { pos: [0, 0.28, 0], parent: g });
  mesh(rbox(1.28, 0.42, 0.18, 0.04), bodyMat, { pos: [0, 0.58, -0.3], parent: g });
  mesh(rbox(0.14, 0.38, 0.74, 0.04), bodyMat, { pos: [-0.57, 0.52, 0.02], parent: g });
  mesh(rbox(0.14, 0.38, 0.74, 0.04), bodyMat, { pos: [0.57, 0.52, 0.02], parent: g });
  const cushionFn = (x, y) => 0.03 + Math.sin(x * 7.5) * 0.012 + Math.cos(y * 6) * 0.01 + Math.sin((x + y) * 5) * 0.008;
  const cMat = registerDim(phys({
    color: 0x524c46,
    map: T.fabricSofa,
    roughness: 0.8,
    sheen: 0.45,
    sheenColor: new THREE.Color('#9a9088'),
  }));
  [-0.3, 0.3].forEach((x) => {
    const geo = wrinklePlane(0.58, 0.62, 18, 14, cushionFn);
    const c = mesh(geo, cMat, { pos: [x, 0.48, 0.04], rot: [-Math.PI / 2, 0, 0], parent: g });
  });
  mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.12, 10), woodMat, { pos: [-0.5, 0.06, 0.28], parent: g });
  mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.12, 10), woodMat, { pos: [0.5, 0.06, 0.28], parent: g });
  mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.12, 10), woodMat, { pos: [-0.5, 0.06, -0.28], parent: g });
  mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.12, 10), woodMat, { pos: [0.5, 0.06, -0.28], parent: g });
  return g;
}

function makeCoffeeTable() {
  const g = new THREE.Group();
  const wood = registerDim(phys({ map: T.woodWarm, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.3 }));
  const metal = registerDim(phys({ color: 0x8a9098, roughness: 0.25, metalness: 0.85, map: T.metal }));
  mesh(rbox(0.72, 0.03, 0.5, 0.015), wood, { pos: [0, 0.36, 0], parent: g });
  mesh(rbox(0.58, 0.02, 0.38, 0.008), wood, { pos: [0, 0.18, 0], parent: g });
  [[-0.3, -0.18], [0.3, -0.18], [-0.3, 0.18], [0.3, 0.18]].forEach((p) => {
    mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 10), metal, { pos: [p[0], 0.18, p[1]], parent: g });
  });
  return g;
}

function makeBed() {
  const g = new THREE.Group();
  const frame = registerDim(phys({ map: T.woodDark, roughness: 0.42, clearcoat: 0.15 }));
  const sheet = registerDim(phys({
    color: 0xe8e0d6,
    map: T.fabricBed,
    roughness: 0.78,
    sheen: 0.5,
    sheenColor: new THREE.Color('#fff6ea'),
  }));
  const duvetMat = registerDim(phys({
    color: 0xd4cec6,
    map: T.fabricBed,
    roughness: 0.82,
    sheen: 0.6,
    sheenColor: new THREE.Color('#f0e8dc'),
  }));
  const pillowMat = registerDim(phys({
    color: 0xf3ece3,
    map: T.fabricPillow,
    roughness: 0.75,
    sheen: 0.55,
    sheenColor: new THREE.Color('#fff'),
  }));
  mesh(rbox(1.88, 0.18, 1.32, 0.03), frame, { pos: [0, 0.16, 0], parent: g });
  mesh(rbox(1.84, 0.12, 1.26, 0.03), sheet, { pos: [0, 0.28, 0], parent: g });
  mesh(rbox(0.08, 0.62, 1.32, 0.02), frame, { pos: [-0.9, 0.46, 0], parent: g });
  const duvet = wrinklePlane(1.4, 1.24, 36, 28, (x, y) => {
    const edge = Math.max(0, 0.62 - Math.abs(y)) * 0.01;
    return 0.045
      + Math.sin(x * 4.2 + y * 1.1) * 0.02
      + Math.sin(x * 9.5) * 0.012
      + Math.cos(y * 8.0 + x * 2) * 0.014
      + Math.sin((x * x + y * y) * 3.5) * 0.01
      + edge;
  });
  mesh(duvet, duvetMat, { pos: [0.16, 0.355, 0], rot: [-Math.PI / 2, 0, 0], parent: g });
  [-0.32, 0.32].forEach((z) => {
    const pgeo = wrinklePlane(0.42, 0.36, 12, 10, (x, y) => 0.05 + Math.cos(x * 8) * 0.015 + Math.sin(y * 7) * 0.012);
    mesh(pgeo, pillowMat, { pos: [-0.68, 0.4, z], rot: [-Math.PI / 2, 0, 0.08 * Math.sign(z)], parent: g });
  });
  return g;
}

function makeDresser() {
  const g = new THREE.Group();
  const bodyMat = registerDim(phys({ map: T.woodWarm, roughness: 0.4, clearcoat: 0.2 }));
  const body = mesh(rbox(0.42, 0.5, 1.12, 0.015), bodyMat, { pos: [0, 0.25, 0], parent: g });
  contactShadow(g, 0.5, 1.2, 0.3);
  const drawerMat = registerDim(phys({ map: T.woodWarm, roughness: 0.38 }));
  const handleMat = registerDim(phys({ color: 0xc0c6ce, roughness: 0.2, metalness: 0.9 }));
  const zs = [-0.34, 0, 0.34];
  zs.forEach((z, i) => {
    const drawer = new THREE.Group();
    drawer.position.set(0.02, 0.25, z);
    g.add(drawer);
    mesh(rbox(0.4, 0.13, 0.3, 0.01), drawerMat, { parent: drawer });
    mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 10), handleMat, {
      pos: [0.205, 0, 0],
      rot: [Math.PI / 2, 0, Math.PI / 2],
      parent: drawer,
    });
    const hit = mesh(rbox(0.42, 0.14, 0.31, 0.01), new THREE.MeshBasicMaterial({ visible: false }), {
      parent: drawer,
      cast: false,
      receive: false,
    });
    markHit(hit, { type: 'drawer', index: i });
    anim.drawers.push({ group: drawer, open: 0, target: 0 });
  });
  const sneakerL = makeSneaker(0xefefef, 0x1a1a1a, 0xff4d3a);
  const sneakerR = makeSneaker(0xefefef, 0x1a1a1a, 0xff4d3a);
  sneakerL.position.set(0.0, 0.515, -0.16);
  sneakerR.position.set(0.0, 0.515, 0.0);
  sneakerR.rotation.y = 0.18;
  sneakerL.rotation.y = -0.08;
  g.add(sneakerL, sneakerR);
  const car = makeCar(0xc62828, 0x111111);
  car.position.set(0.0, 0.545, 0.32);
  car.rotation.y = Math.PI / 2;
  car.scale.setScalar(0.55);
  g.add(car);
  return g;
}

function makeShoeBoxes() {
  const g = new THREE.Group();
  const colors = [0xf2efe8, 0xe8e0d0, 0x2a2a2a];
  colors.forEach((c, i) => {
    const mat = registerDim(phys({ color: c, roughness: 0.7 }));
    const box = mesh(rbox(0.32, 0.12, 0.2, 0.006), mat, {
      pos: [0, 0.06 + i * 0.125, i * 0.02],
      rot: [0, (i - 1) * 0.08, 0],
      parent: g,
    });
    const label = registerDim(new THREE.MeshBasicMaterial({
      map: makeCanvas(256, 64, (ctx, w, h) => {
        ctx.fillStyle = i === 2 ? '#111' : '#f8f4ec';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = i === 2 ? '#eee' : '#222';
        ctx.font = '700 28px ui-sans-serif,sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(['NITE', 'VOLT', 'COURT'][i], w / 2, h / 2);
      }),
    }), 'graphic');
    mesh(new THREE.PlaneGeometry(0.22, 0.055), label, {
      pos: [0.162, 0.06 + i * 0.125, i * 0.02],
      rot: [0, Math.PI / 2, 0],
      parent: g,
      cast: false,
    });
  });
  return g;
}

function makeSneaker(upperCol, soleCol, accentCol) {
  const g = new THREE.Group();
  const sole = registerDim(phys({ color: soleCol, roughness: 0.7 }));
  const mid = registerDim(phys({ color: 0xf2f2f2, roughness: 0.55 }));
  const upper = registerDim(phys({ color: upperCol, roughness: 0.6 }));
  const accent = registerDim(phys({ color: accentCol, roughness: 0.45, metalness: 0.05 }));
  const laces = registerDim(phys({ color: 0xf5f5f5, roughness: 0.7 }));
  mesh(rbox(0.28, 0.03, 0.11, 0.012), sole, { pos: [0, 0.015, 0], parent: g });
  mesh(rbox(0.27, 0.02, 0.1, 0.01), mid, { pos: [0, 0.038, 0], parent: g });
  mesh(rbox(0.2, 0.07, 0.1, 0.03), upper, { pos: [-0.02, 0.075, 0], parent: g });
  mesh(rbox(0.1, 0.055, 0.095, 0.028), upper, { pos: [0.08, 0.065, 0], parent: g });
  mesh(rbox(0.08, 0.04, 0.018, 0.008), accent, { pos: [0.0, 0.07, 0.05], rot: [0, 0.4, 0], parent: g });
  mesh(rbox(0.08, 0.04, 0.018, 0.008), accent, { pos: [0.0, 0.07, -0.05], rot: [0, -0.4, 0], parent: g });
  mesh(rbox(0.03, 0.05, 0.08, 0.01), upper, { pos: [-0.11, 0.095, 0], parent: g });
  for (let i = 0; i < 4; i++) {
    mesh(rbox(0.06, 0.006, 0.01, 0.002), laces, { pos: [0.02 + i * 0.015, 0.11, 0], parent: g, cast: false });
  }
  return g;
}

function makeCar(bodyCol, cabinCol) {
  const g = new THREE.Group();
  const body = registerDim(phys({
    color: bodyCol,
    roughness: 0.25,
    metalness: 0.35,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  }));
  const cabin = registerDim(phys({
    color: 0x11151c,
    roughness: 0.08,
    metalness: 0.2,
    transmission: 0.35,
    thickness: 0.05,
    transparent: true,
    opacity: 0.85,
  }));
  const wheel = registerDim(phys({ color: 0x111111, roughness: 0.7, metalness: 0.2 }));
  const rim = registerDim(phys({ color: 0xcacfd6, roughness: 0.25, metalness: 0.85 }));
  mesh(rbox(0.38, 0.07, 0.18, 0.02), body, { pos: [0, 0.055, 0], parent: g });
  mesh(rbox(0.2, 0.06, 0.16, 0.02), body, { pos: [-0.02, 0.105, 0], parent: g });
  mesh(rbox(0.16, 0.05, 0.15, 0.015), cabin, { pos: [-0.02, 0.125, 0], parent: g, cast: false });
  mesh(rbox(0.04, 0.02, 0.16, 0.005), registerGlow(phys({
    color: 0xfff2c0,
    emissive: new THREE.Color('#fff2c0'),
    emissiveIntensity: 0.4,
  }), 0.4), { pos: [0.18, 0.055, 0], parent: g, cast: false });
  [[-0.11, 0.08], [0.11, 0.08], [-0.11, -0.08], [0.11, -0.08]].forEach((p) => {
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12), wheel, {
      pos: [p[0], 0.035, p[1]],
      rot: [Math.PI / 2, 0, 0],
      parent: g,
    });
    mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.042, 10), rim, {
      pos: [p[0], 0.035, p[1]],
      rot: [Math.PI / 2, 0, 0],
      parent: g,
      cast: false,
    });
  });
  return g;
}

function makeFigure(opt) {
  const g = new THREE.Group();
  const skin = registerDim(phys({ color: opt.skin, roughness: 0.55 }));
  const cloth = registerDim(phys({ color: opt.cloth, roughness: 0.65 }));
  const cloth2 = registerDim(phys({ color: opt.cloth2 || opt.cloth, roughness: 0.65 }));
  const hair = registerDim(phys({ color: opt.hair, roughness: 0.5 }));
  const stand = registerDim(phys({ color: 0xc0c4ca, roughness: 0.3, metalness: 0.7 }));
  mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.012, 16), stand, { pos: [0, 0.006, 0], parent: g, cast: false });
  mesh(rbox(0.045, 0.12, 0.04, 0.01), cloth2, { pos: [-0.022, 0.07, 0], parent: g });
  mesh(rbox(0.045, 0.12, 0.04, 0.01), cloth2, { pos: [0.022, 0.07, 0], parent: g });
  mesh(rbox(0.1, 0.14, 0.06, 0.02), cloth, { pos: [0, 0.18, 0], parent: g });
  const armA = opt.pose === 'wave' ? -0.9 : -0.25;
  const armB = opt.pose === 'wave' ? 0.2 : 0.25;
  const la = new THREE.Group();
  la.position.set(-0.07, 0.23, 0);
  la.rotation.z = armA;
  g.add(la);
  mesh(rbox(0.03, 0.12, 0.03, 0.01), cloth, { pos: [0, -0.05, 0], parent: la });
  mesh(new THREE.SphereGeometry(0.016, 10, 8), skin, { pos: [0, -0.12, 0], parent: la });
  const ra = new THREE.Group();
  ra.position.set(0.07, 0.23, 0);
  ra.rotation.z = armB;
  g.add(ra);
  mesh(rbox(0.03, 0.12, 0.03, 0.01), cloth, { pos: [0, -0.05, 0], parent: ra });
  mesh(new THREE.SphereGeometry(0.016, 10, 8), skin, { pos: [0, -0.12, 0], parent: ra });
  mesh(new THREE.SphereGeometry(0.05, 16, 12), skin, { pos: [0, 0.3, 0], parent: g });
  mesh(new THREE.SphereGeometry(0.055, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hair, {
    pos: [0, 0.315, 0],
    parent: g,
  });
  if (opt.hairTail) {
    mesh(rbox(0.04, 0.08, 0.03, 0.012), hair, { pos: [0, 0.29, -0.05], parent: g });
  }
  const eye = registerDim(phys({ color: 0x111111, roughness: 0.3 }));
  mesh(new THREE.SphereGeometry(0.007, 8, 8), eye, { pos: [-0.016, 0.305, 0.04], parent: g, cast: false });
  mesh(new THREE.SphereGeometry(0.007, 8, 8), eye, { pos: [0.016, 0.305, 0.04], parent: g, cast: false });
  g.scale.setScalar(opt.scale || 1);
  return g;
}

function buildGaming(root, B) {
  const gaming = new THREE.Group();
  gaming.name = 'gaming';
  root.add(gaming);

  const deskMat = registerDim(phys({
    color: 0x1a1d22,
    roughness: 0.35,
    metalness: 0.15,
    clearcoat: 0.3,
    clearcoatRoughness: 0.4,
  }));
  const deskWood = registerDim(phys({ map: T.woodDark, roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.25 }));
  const desk = new THREE.Group();
  desk.position.set(2.02, 0, 0.35);
  gaming.add(desk);
  mesh(rbox(0.86, 0.05, 2.15, 0.02), deskWood, { pos: [0, 0.74, 0], parent: desk });
  const legMat = registerDim(phys({ color: 0x111214, roughness: 0.3, metalness: 0.7 }));
  [[-0.36, -0.95], [0.36, -0.95], [-0.36, 0.95], [0.36, 0.95]].forEach((p) => {
    mesh(rbox(0.06, 0.72, 0.06, 0.008), legMat, { pos: [p[0], 0.36, p[1]], parent: desk });
  });
  contactShadow(desk, 0.95, 2.25, 0.35);

  const monitor = makeMonitor();
  monitor.position.set(0.16, 0.765, 0.05);
  monitor.rotation.y = Math.PI / 2;
  desk.add(monitor);

  const lamp = makeDeskLamp();
  lamp.position.set(-0.22, 0.765, -0.85);
  desk.add(lamp);

  const kb = makeMechanicalKeyboard();
  kb.position.set(-0.2, 0.775, 0.02);
  kb.rotation.y = Math.PI / 2;
  desk.add(kb);

  const mouse = makeMouse();
  mouse.position.set(-0.2, 0.775, 0.22);
  mouse.rotation.y = Math.PI / 2;
  desk.add(mouse);

  const pixel = makePixelLight();
  pixel.position.set(0.28, 0.82, -0.88);
  desk.add(pixel);

  const lightbar = makeLightBar();
  lightbar.position.set(0.34, 0.8, 0.05);
  lightbar.rotation.y = Math.PI / 2;
  desk.add(lightbar);

  const pc = makePC();
  pc.position.set(-0.08, 0, 1.02);
  desk.add(pc);
  contactShadow(pc, 0.45, 0.5, 0.3);

  const chair = makeChair();
  chair.position.set(1.15, 0, 0.45);
  chair.rotation.y = Math.PI * 0.55;
  gaming.add(chair);
  contactShadow(chair, 0.7, 0.7, 0.32);

  const matMat = registerDim(phys({ color: 0x1a1a1e, roughness: 0.85 }));
  mesh(new THREE.BoxGeometry(0.32, 0.008, 0.7), matMat, {
    pos: [-0.2, 0.771, 0.1],
    parent: desk,
    cast: false,
  });

  buildPegboard(gaming, B);
  buildCabinet(gaming, B);
}

function makeMonitor() {
  const g = new THREE.Group();
  const bezel = registerDim(phys({ color: 0x111113, roughness: 0.3, metalness: 0.4 }));
  const screenMat = registerGlow(phys({
    color: 0x111111,
    map: T.screen,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: T.screen,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0,
  }), 0.85);
  const radius = 2.4;
  const width = 1.32;
  const height = 0.5;
  const theta = width / radius;
  const shell = new THREE.CylinderGeometry(radius, radius, height + 0.04, 72, 1, true, Math.PI - theta / 2, theta);
  const screenGeo = new THREE.CylinderGeometry(radius - 0.012, radius - 0.012, height, 72, 1, true, Math.PI - theta / 2 + 0.008, theta - 0.016);
  const frame = new THREE.Mesh(shell, bezel);
  frame.rotation.z = Math.PI / 2;
  frame.position.z = radius;
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);
  const scr = new THREE.Mesh(screenGeo, screenMat);
  scr.rotation.z = Math.PI / 2;
  scr.position.z = radius;
  scr.castShadow = false;
  scr.receiveShadow = false;
  g.add(scr);
  const stand = registerDim(phys({ color: 0x1a1c20, roughness: 0.3, metalness: 0.6 }));
  mesh(rbox(0.08, 0.18, 0.04, 0.008), stand, { pos: [0, -0.32, 0.02], parent: g });
  mesh(rbox(0.3, 0.02, 0.14, 0.008), stand, { pos: [0, -0.41, 0.05], parent: g });
  g.position.y = 0.42;
  return g;
}

function makeMechanicalKeyboard() {
  const g = new THREE.Group();
  const caseMat = registerDim(phys({ color: 0x15171b, roughness: 0.4, metalness: 0.2 }));
  mesh(rbox(0.42, 0.022, 0.15, 0.008), caseMat, { pos: [0, 0.011, 0], parent: g });
  const keyGeo = rbox(0.018, 0.008, 0.018, 0.002, 1);
  const keyMat = registerDim(phys({ color: 0x2a2e34, roughness: 0.45 }));
  const accentMat = registerDim(phys({ color: 0xe8a040, roughness: 0.4 }));
  const inst = new THREE.InstancedMesh(keyGeo, keyMat, 80);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let n = 0;
  for (let r = 0; r < 5; r++) {
    const cols = 14 - (r === 4 ? 2 : 0);
    const off = r * 0.008;
    for (let c = 0; c < cols; c++) {
      dummy.position.set(-0.185 + off + c * 0.027, 0.026, -0.052 + r * 0.026);
      dummy.updateMatrix();
      inst.setMatrixAt(n++, dummy.matrix);
    }
  }
  inst.count = n;
  g.add(inst);
  [[-0.185, -0.026], [-0.158, -0.026], [-0.131, -0.026], [-0.185, 0]].forEach((p) => {
    mesh(keyGeo, accentMat, { pos: [p[0], 0.026, p[1]], parent: g });
  });
  return g;
}

function makeMouse() {
  const g = new THREE.Group();
  const mat = registerDim(phys({ color: 0x1a1d22, roughness: 0.35, metalness: 0.15, clearcoat: 0.4 }));
  const geo = new THREE.SphereGeometry(0.032, 16, 12);
  const m = mesh(geo, mat, { pos: [0, 0.016, 0], parent: g });
  m.scale.set(0.7, 0.55, 1.15);
  mesh(rbox(0.004, 0.006, 0.03, 0.001), registerDim(phys({ color: 0x44474e, roughness: 0.3 })), {
    pos: [0, 0.03, -0.005],
    parent: g,
    cast: false,
  });
  return g;
}

function makeDeskLamp() {
  const g = new THREE.Group();
  const metal = registerDim(phys({ color: 0x2a2d32, roughness: 0.28, metalness: 0.75 }));
  mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.012, 16), metal, { pos: [0, 0.006, 0], parent: g });
  mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 10), metal, { pos: [0, 0.12, 0], parent: g });
  const arm = new THREE.Group();
  arm.position.set(0, 0.22, 0);
  arm.rotation.z = -0.7;
  g.add(arm);
  mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 10), metal, { pos: [0, 0.09, 0], parent: arm });
  const head = new THREE.Group();
  head.position.set(0, 0.18, 0);
  head.rotation.z = 1.1;
  arm.add(head);
  mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.05, 16), metal, { parent: head });
  const glow = registerGlow(phys({
    color: 0xfff1d0,
    emissive: new THREE.Color('#ffe8b0'),
    emissiveIntensity: 1.6,
    roughness: 0.6,
  }), 1.6);
  mesh(new THREE.CircleGeometry(0.028, 16), glow, { rot: [Math.PI / 2, 0, 0], pos: [0, -0.026, 0], parent: head, cast: false });
  lampLight = new THREE.SpotLight(0xffe4b5, 0, 2.4, 0.55, 0.4, 1);
  lampLight.position.set(0, -0.03, 0);
  lampLight.target.position.set(0, -0.6, 0.2);
  head.add(lampLight);
  head.add(lampLight.target);
  return g;
}

function makeLightBar() {
  const g = new THREE.Group();
  const shell = registerDim(phys({ color: 0x16181c, roughness: 0.35, metalness: 0.5 }));
  mesh(rbox(0.9, 0.02, 0.03, 0.006), shell, { parent: g });
  const led = registerGlow(phys({
    color: 0x111111,
    emissive: new THREE.Color('#66ddff'),
    emissiveIntensity: 1.4,
    roughness: 0.3,
  }), 1.4);
  mesh(rbox(0.86, 0.012, 0.016, 0.004), led, { pos: [0, 0.01, 0], parent: g, cast: false });
  anim.rgb.push(led);
  return g;
}

function makePixelLight() {
  const g = new THREE.Group();
  const body = registerDim(phys({ color: 0x1a1c20, roughness: 0.4, metalness: 0.3 }));
  mesh(rbox(0.16, 0.16, 0.04, 0.01), body, { pos: [0, 0.08, 0], parent: g });
  const pix = registerGlow(phys({
    color: 0xffffff,
    map: T.pixel,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: T.pixel,
    emissiveIntensity: 0.9,
    roughness: 0.35,
  }), 0.9);
  mesh(new THREE.PlaneGeometry(0.14, 0.14), pix, { pos: [0, 0.08, 0.022], parent: g, cast: false });
  mesh(rbox(0.04, 0.04, 0.02, 0.004), body, { pos: [0, 0.01, 0], parent: g });
  return g;
}

function makeFan(size = 0.09) {
  const g = new THREE.Group();
  const ring = registerDim(phys({ color: 0x1c1e22, roughness: 0.35, metalness: 0.4 }));
  mesh(new THREE.TorusGeometry(size * 0.48, size * 0.04, 8, 20), ring, { parent: g, cast: false });
  const bladeMat = registerDim(phys({ color: 0x8ab8d8, roughness: 0.3, metalness: 0.2, transparent: true, opacity: 0.55 }));
  const blades = new THREE.Group();
  g.add(blades);
  for (let i = 0; i < 7; i++) {
    const b = mesh(rbox(size * 0.42, 0.004, size * 0.1, 0.002), bladeMat, {
      parent: blades,
      cast: false,
    });
    b.position.x = size * 0.2;
    b.rotation.y = 0.35;
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / 7) * Math.PI * 2;
    g.add(pivot);
    pivot.add(b);
  }
  anim.fans.push(g);
  const led = registerGlow(phys({
    color: 0x111,
    emissive: new THREE.Color('#59f0ff'),
    emissiveIntensity: 1.1,
  }), 1.1);
  mesh(new THREE.TorusGeometry(size * 0.42, 0.004, 6, 16), led, { parent: g, cast: false });
  anim.rgb.push(led);
  return g;
}

function makePC() {
  const g = new THREE.Group();
  const frame = registerDim(phys({ color: 0x16181c, roughness: 0.32, metalness: 0.55 }));
  const w = 0.22, h = 0.46, d = 0.38;
  mesh(rbox(w, 0.02, d, 0.004), frame, { pos: [0, 0.01, 0], parent: g });
  mesh(rbox(w, 0.02, d, 0.004), frame, { pos: [0, h - 0.01, 0], parent: g });
  mesh(rbox(0.02, h, d, 0.004), frame, { pos: [w / 2 - 0.01, h / 2, 0], parent: g });
  mesh(rbox(w, h, 0.015, 0.003), frame, { pos: [0, h / 2, -d / 2 + 0.008], parent: g });
  mesh(rbox(0.012, h, d, 0.002), frame, { pos: [-w / 2 + 0.006, h / 2, 0], parent: g });
  const glass = phys({
    color: 0xddeeff,
    roughness: 0.04,
    metalness: 0,
    transmission: 0.9,
    thickness: 0.04,
    ior: 1.5,
    transparent: true,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    side: THREE.DoubleSide,
  });
  mesh(new THREE.PlaneGeometry(d - 0.03, h - 0.04), glass, {
    pos: [-w / 2 + 0.012, h / 2, 0],
    rot: [0, Math.PI / 2, 0],
    parent: g,
    cast: false,
    name: 'pc-glass',
  });
  const mb = registerDim(phys({ color: 0x1a3328, roughness: 0.6 }));
  mesh(rbox(0.01, 0.32, 0.28, 0.002), mb, { pos: [0.06, 0.26, -0.02], parent: g });
  const gpu = registerDim(phys({ color: 0x1a1c22, roughness: 0.35, metalness: 0.4 }));
  mesh(rbox(0.04, 0.09, 0.22, 0.004), gpu, { pos: [0.0, 0.22, 0.0], parent: g });
  const strip = registerGlow(phys({
    color: 0x111,
    emissive: new THREE.Color('#ff4fd8'),
    emissiveIntensity: 1.5,
  }), 1.5);
  mesh(rbox(0.005, 0.4, 0.006, 0.001), strip, { pos: [0.04, 0.24, 0.17], parent: g, cast: false });
  mesh(rbox(0.005, 0.4, 0.006, 0.001), strip, { pos: [0.04, 0.24, -0.17], parent: g, cast: false });
  anim.rgb.push(strip);
  const fan1 = makeFan(0.1);
  fan1.position.set(0.0, 0.22, 0.0);
  fan1.rotation.y = Math.PI / 2;
  g.add(fan1);
  const fan2 = makeFan(0.1);
  fan2.position.set(0.0, 0.38, -0.15);
  g.add(fan2);
  const fan3 = makeFan(0.1);
  fan3.position.set(0.0, 0.38, 0.15);
  g.add(fan3);
  g.position.y = 0;
  const footing = 0;
  g.children.forEach(() => {});
  g.position.set(0, 0, 0);
  const wrapper = new THREE.Group();
  g.position.set(0, 0, 0);
  wrapper.add(g);
  wrapper.position.y = 0;
  return g;
}

function makeChair() {
  const g = new THREE.Group();
  const leather = registerDim(phys({
    color: 0x141416,
    roughness: 0.45,
    metalness: 0.05,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
    sheen: 0.2,
    sheenColor: new THREE.Color('#3a3a40'),
  }));
  const stitch = registerDim(phys({ color: 0xe07a2f, roughness: 0.5 }));
  const metal = registerDim(phys({ color: 0x2a2d32, roughness: 0.25, metalness: 0.8 }));
  mesh(rbox(0.46, 0.08, 0.44, 0.04), leather, { pos: [0, 0.5, 0], parent: g });
  const back = mesh(rbox(0.46, 0.7, 0.1, 0.04), leather, { pos: [0, 0.95, -0.2], rot: [-0.12, 0, 0], parent: g });
  mesh(rbox(0.42, 0.16, 0.08, 0.03), leather, { pos: [0, 1.32, -0.16], rot: [-0.05, 0, 0], parent: g });
  mesh(rbox(0.44, 0.01, 0.01, 0.002), stitch, { pos: [0, 0.55, 0.2], parent: g, cast: false });
  mesh(rbox(0.01, 0.6, 0.01, 0.002), stitch, { pos: [-0.2, 0.95, -0.15], rot: [-0.12, 0, 0], parent: g, cast: false });
  mesh(rbox(0.01, 0.6, 0.01, 0.002), stitch, { pos: [0.2, 0.95, -0.15], rot: [-0.12, 0, 0], parent: g, cast: false });
  [[-0.28, 0.62], [0.28, 0.62]].forEach((p) => {
    const arm = mesh(rbox(0.08, 0.05, 0.32, 0.02), leather, { pos: [p[0], p[1], -0.02], parent: g });
    mesh(rbox(0.04, 0.18, 0.04, 0.008), metal, { pos: [p[0], 0.52, 0.08], parent: g });
  });
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.32, 12), metal, { pos: [0, 0.28, 0], parent: g });
  const base = new THREE.Group();
  base.position.y = 0.08;
  g.add(base);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.y = a;
    base.add(arm);
    mesh(rbox(0.28, 0.03, 0.04, 0.01), metal, { pos: [0.16, 0, 0], parent: arm });
    const wheel = mesh(new THREE.TorusGeometry(0.03, 0.012, 8, 12), registerDim(phys({ color: 0x111, roughness: 0.5, metalness: 0.2 })), {
      pos: [0.3, -0.04, 0],
      rot: [Math.PI / 2, 0, 0],
      parent: arm,
    });
  }
  return g;
}

function buildPegboard(root, B) {
  const g = new THREE.Group();
  root.add(g);
  const boardMat = registerDim(phys({
    color: 0xffffff,
    map: T.pegboard,
    roughness: 0.55,
    metalness: 0.1,
  }));
  mesh(rbox(0.05, 1.35, 1.7, 0.01), boardMat, {
    pos: [B.right - 0.08, 1.7, 0.2],
    parent: g,
  });
  const hookMat = registerDim(phys({ color: 0x9aa0a8, roughness: 0.3, metalness: 0.8 }));
  const hangZ = [-0.45, -0.05, 0.4, 0.8];
  hangZ.forEach((z) => {
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 8), hookMat, {
      pos: [B.right - 0.12, 2.05, z],
      rot: [0, 0, Math.PI / 2],
      parent: g,
    });
  });
  const kbHang = mesh(rbox(0.05, 0.16, 0.46, 0.008), registerDim(phys({ color: 0x2a2e36, roughness: 0.4 })), {
    pos: [B.right - 0.22, 1.85, -0.35],
    rot: [0.15, 0, 0.15],
    parent: g,
  });
  const hp = makeHeadphones();
  hp.position.set(B.right - 0.24, 1.95, 0.05);
  hp.rotation.y = -Math.PI / 2;
  hp.scale.setScalar(1.7);
  g.add(hp);
  const pad = makeController(0x1c1e22);
  pad.position.set(B.right - 0.24, 1.82, 0.48);
  pad.rotation.set(-0.4, Math.PI / 2, 0);
  pad.scale.setScalar(1.5);
  g.add(pad);
  const pad2 = makeController(0xe8e8ea);
  pad2.position.set(B.right - 0.24, 1.82, 0.72);
  pad2.rotation.set(-0.4, Math.PI / 2, 0);
  pad2.scale.setScalar(1.5);
  g.add(pad2);

  const signs = [
    { tex: T.signGame, z: 0.05, y: 2.15, emissive: '#ff4d6a' },
    { tex: T.signLevel, z: 0.55, y: 2.15, emissive: '#5ce1ff' },
    { tex: T.signRgb, z: 0.85, y: 1.45, emissive: '#c6ff4d' },
  ];
  signs.forEach((s) => {
    const mat = registerGlow(phys({
      color: 0xffffff,
      map: s.tex,
      emissive: new THREE.Color(s.emissive),
      emissiveMap: s.tex,
      emissiveIntensity: 1.15,
      roughness: 0.35,
    }), 1.15);
    mesh(new THREE.PlaneGeometry(0.46, 0.18), mat, {
      pos: [B.right - 0.11, s.y, s.z],
      rot: [0, -Math.PI / 2, 0],
      parent: g,
      cast: false,
    });
  });
  const wallWash = registerGlow(phys({
    color: 0x111,
    emissive: new THREE.Color('#6ab0ff'),
    emissiveIntensity: 1.2,
  }), 1.2);
  mesh(rbox(0.02, 0.02, 1.7, 0.004), wallWash, {
    pos: [B.right - 0.1, 2.35, 0.2],
    parent: g,
    cast: false,
  });
  anim.rgb.push(wallWash);
}

function makeHeadphones() {
  const g = new THREE.Group();
  const mat = registerDim(phys({ color: 0x1a1c20, roughness: 0.4, metalness: 0.15 }));
  const accent = registerDim(phys({ color: 0xe8a040, roughness: 0.4 }));
  const band = new THREE.TorusGeometry(0.08, 0.012, 8, 18, Math.PI);
  mesh(band, mat, { rot: [0, 0, 0], parent: g });
  mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.04, 16), mat, { pos: [-0.08, 0, 0], rot: [0, 0, Math.PI / 2], parent: g });
  mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.04, 16), mat, { pos: [0.08, 0, 0], rot: [0, 0, Math.PI / 2], parent: g });
  mesh(new THREE.TorusGeometry(0.04, 0.008, 8, 14), accent, { pos: [-0.08, 0, 0], rot: [0, Math.PI / 2, 0], parent: g, cast: false });
  mesh(new THREE.TorusGeometry(0.04, 0.008, 8, 14), accent, { pos: [0.08, 0, 0], rot: [0, Math.PI / 2, 0], parent: g, cast: false });
  return g;
}

function makeController(col) {
  const g = new THREE.Group();
  const mat = registerDim(phys({ color: col, roughness: 0.45 }));
  const body = mesh(rbox(0.16, 0.04, 0.1, 0.02), mat, { parent: g });
  mesh(new THREE.SphereGeometry(0.035, 10, 8), mat, { pos: [-0.07, -0.01, 0.02], parent: g });
  mesh(new THREE.SphereGeometry(0.035, 10, 8), mat, { pos: [0.07, -0.01, 0.02], parent: g });
  const btn = registerDim(phys({ color: 0x4aa3ff, roughness: 0.3 }));
  mesh(new THREE.SphereGeometry(0.008, 8, 8), btn, { pos: [0.04, 0.022, -0.01], parent: g, cast: false });
  mesh(new THREE.SphereGeometry(0.008, 8, 8), registerDim(phys({ color: 0x50d878, roughness: 0.3 })), {
    pos: [0.06, 0.022, 0.01],
    parent: g,
    cast: false,
  });
  return g;
}

function buildCabinet(root, B) {
  const g = new THREE.Group();
  g.position.set(2.1, 0, -1.58);
  root.add(g);
  const frame = registerDim(phys({ color: 0x1a1c20, roughness: 0.35, metalness: 0.4 }));
  const w = 0.7, h = 1.85, d = 0.38;
  mesh(rbox(w, 0.04, d, 0.008), frame, { pos: [0, 0.02, 0], parent: g });
  mesh(rbox(w, 0.04, d, 0.008), frame, { pos: [0, h, 0], parent: g });
  mesh(rbox(0.04, h, d, 0.006), frame, { pos: [-w / 2 + 0.02, h / 2, 0], parent: g });
  mesh(rbox(0.04, h, d, 0.006), frame, { pos: [w / 2 - 0.02, h / 2, 0], parent: g });
  mesh(rbox(w, h, 0.02, 0.004), frame, { pos: [0, h / 2, -d / 2 + 0.01], parent: g });
  const shelfMat = registerDim(phys({ map: T.woodDark, roughness: 0.4 }));
  [0.48, 0.96, 1.42].forEach((y) => {
    mesh(rbox(w - 0.08, 0.02, d - 0.04, 0.004), shelfMat, { pos: [0, y, 0], parent: g });
  });
  const glass = phys({
    color: 0xe8f4ff,
    roughness: 0.05,
    metalness: 0,
    transmission: 0.88,
    thickness: 0.04,
    ior: 1.5,
    transparent: true,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
  });
  mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.08), glass, {
    pos: [0, h / 2, d / 2 - 0.01],
    parent: g,
    cast: false,
  });
  const led = registerGlow(phys({
    color: 0x111,
    emissive: new THREE.Color('#9ad0ff'),
    emissiveIntensity: 1.1,
  }), 1.1);
  mesh(rbox(w - 0.12, 0.008, 0.008, 0.002), led, { pos: [0, h - 0.05, d / 2 - 0.08], parent: g, cast: false });
  anim.rgb.push(led);
  cabinetLight = new THREE.PointLight(0xb8dcff, 0, 1.6, 2);
  cabinetLight.position.set(0, 1.6, 0);
  g.add(cabinetLight);

  const f1 = makeFigure({ skin: 0xf0c9b0, cloth: 0x2a6adf, cloth2: 0x1a1a22, hair: 0x1a1210, pose: 'wave', scale: 1.05 });
  f1.position.set(-0.16, 0.48, 0.02);
  g.add(f1);
  const f2 = makeFigure({ skin: 0xe8b89a, cloth: 0xd23a5a, cloth2: 0x222, hair: 0x3a1a10, pose: 'idle', hairTail: true, scale: 1.0 });
  f2.position.set(0.16, 0.48, 0.04);
  g.add(f2);
  const f3 = makeFigure({ skin: 0xf5d4be, cloth: 0x222328, cloth2: 0x444, hair: 0xc8c8c8, pose: 'idle', scale: 0.95 });
  f3.position.set(0, 0.96, 0);
  g.add(f3);
  const car1 = makeCar(0x1565c0, 0x111);
  car1.position.set(-0.14, 1.46, 0);
  car1.rotation.y = 0.4;
  car1.scale.setScalar(0.7);
  g.add(car1);
  const car2 = makeCar(0xf5f5f5, 0x111);
  car2.position.set(0.16, 1.46, 0.02);
  car2.rotation.y = -0.3;
  car2.scale.setScalar(0.7);
  g.add(car2);
  contactShadow(g, 0.8, 0.48, 0.3);
}


function buildRobot(root, B) {
  const dock = new THREE.Group();
  dock.position.set(0.7, 0, 2.72);
  root.add(dock);
  anim.dock = dock;
  const dockMat = registerDim(phys({ color: 0x1c1e22, roughness: 0.4, metalness: 0.25 }));
  const inner = registerDim(phys({ color: 0x101114, roughness: 0.5 }));
  mesh(rbox(0.5, 0.04, 0.46, 0.01), dockMat, { pos: [0, 0.02, 0], parent: dock, cast: false });
  mesh(rbox(0.5, 0.16, 0.03, 0.008), dockMat, { pos: [0, 0.1, 0.215], parent: dock });
  mesh(rbox(0.03, 0.16, 0.44, 0.008), dockMat, { pos: [-0.235, 0.1, 0], parent: dock });
  mesh(rbox(0.03, 0.16, 0.44, 0.008), dockMat, { pos: [0.235, 0.1, 0], parent: dock });
  mesh(rbox(0.48, 0.02, 0.42, 0.004), inner, { pos: [0, 0.045, -0.01], parent: dock, cast: false });
  const contact = registerGlow(phys({
    color: 0x221,
    emissive: new THREE.Color('#ffaa55'),
    emissiveIntensity: 0.5,
  }), 0.5);
  mesh(rbox(0.08, 0.01, 0.02, 0.002), contact, { pos: [0, 0.07, 0.19], parent: dock, cast: false });
  mesh(rbox(0.46, 0.015, 0.05, 0.004), dockMat, { pos: [0, 0.175, 0.2], parent: dock });

  const robot = new THREE.Group();
  robot.position.set(0.7, 0, 2.76);
  root.add(robot);
  anim.robot = robot;
  const bodyMat = registerDim(phys({ color: 0xd8dde4, roughness: 0.35, metalness: 0.2, clearcoat: 0.4, clearcoatRoughness: 0.3 }));
  const dark = registerDim(phys({ color: 0x222428, roughness: 0.4, metalness: 0.3 }));
  mesh(new THREE.CylinderGeometry(0.155, 0.16, 0.06, 28), bodyMat, { pos: [0, 0.065, 0], parent: robot });
  mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.015, 24), dark, { pos: [0, 0.098, 0], parent: robot });
  mesh(rbox(0.1, 0.03, 0.04, 0.01), dark, { pos: [0, 0.07, 0.145], parent: robot });
  const eye = registerGlow(phys({
    color: 0x111,
    emissive: new THREE.Color('#5ce1ff'),
    emissiveIntensity: 1.2,
  }), 1.2);
  mesh(rbox(0.06, 0.012, 0.01, 0.003), eye, { pos: [0, 0.078, 0.16], parent: robot, cast: false });
  function sideBrush(x) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.02, 0.1);
    robot.add(pivot);
    const hub = registerDim(phys({ color: 0x222, roughness: 0.4 }));
    mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.016, 10), hub, { parent: pivot, cast: false });
    const bristle = registerDim(phys({ color: 0x222, roughness: 0.6 }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      mesh(rbox(0.085, 0.004, 0.012, 0.002), bristle, {
        pos: [Math.cos(a) * 0.04, -0.002, Math.sin(a) * 0.04],
        rot: [0, -a, 0],
        parent: pivot,
        cast: false,
      });
    }
    anim.brushes.push(pivot);
    return pivot;
  }
  sideBrush(-0.17);
  sideBrush(0.17);
  contactShadow(robot, 0.38, 0.38, 0.25, 0.002);

  const path = [];
  const dockPos = { x: 0.7, z: 2.76 };
  const exit = { x: 0.7, z: 2.28 };
  path.push({ x: dockPos.x, z: dockPos.z, dock: true });
  path.push({ x: exit.x, z: exit.z });
  const rows = [2.28, 2.04, 1.8];
  const xLeft = -2.15;
  const xRight = 1.55;
  rows.forEach((z, i) => {
    if (i % 2 === 0) {
      path.push({ x: xLeft, z });
      path.push({ x: xRight, z });
    } else {
      path.push({ x: xRight, z });
      path.push({ x: xLeft, z });
    }
  });
  const aisleX = [-0.05, 0.28, 0.61, 0.94];
  const zFront = 1.8;
  const zBack = -0.35;
  aisleX.forEach((x, i) => {
    if (i % 2 === 0) {
      path.push({ x, z: zFront });
      path.push({ x, z: zBack });
    } else {
      path.push({ x, z: zBack });
      path.push({ x, z: zFront });
    }
  });
  path.push({ x: exit.x, z: exit.z });
  path.push({ x: dockPos.x, z: dockPos.z, dock: true, last: true });
  anim.path = path;
  anim.robotState = {
    index: 0,
    t: 0,
    mode: 'idle',
    yaw: 0,
  };
}

function buildLights(root, room) {
  hemi = new THREE.HemisphereLight(0xcfe6ff, 0x2a241c, 0.45);
  root.add(hemi);
  sunLight = new THREE.DirectionalLight(0xfff3d0, 1.6);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.03;
  sunLight.shadow.camera.left = -5;
  sunLight.shadow.camera.right = 5;
  sunLight.shadow.camera.top = 5;
  sunLight.shadow.camera.bottom = -5;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 22;
  sunLight.target.position.set(0, 0.2, 0);
  root.add(sunLight);
  root.add(sunLight.target);
  moonLight = new THREE.DirectionalLight(0xc5d4ff, 0);
  moonLight.castShadow = false;
  root.add(moonLight);
  coveWarm = new THREE.PointLight(0xffe1b8, 0.8, 6, 2);
  coveWarm.position.set(-1.2, 2.4, 0.2);
  root.add(coveWarm);
  coveCool = new THREE.PointLight(0xb8d8ff, 0.45, 6, 2);
  coveCool.position.set(1.6, 2.4, 0.4);
  root.add(coveCool);
  windowFill = new THREE.DirectionalLight(0xd8ecff, 0.35);
  windowFill.position.set(0.6, 2.2, -4);
  windowFill.target.position.set(0.6, 1, 0);
  root.add(windowFill);
  root.add(windowFill.target);
}

function applyCurtainPose(t) {
  const meta = anim.curtains.meta;
  if (!meta) return;
  const { cx, cy, winW, backZ } = meta;
  const left = anim.curtains.left;
  const right = anim.curtains.right;
  const packed = 0.036;
  const spread = 0.072;
  const spacing = THREE.MathUtils.lerp(packed, spread, t);
  left.children.forEach((ch, i) => {
    ch.position.x = i * spacing;
  });
  right.children.forEach((ch, i) => {
    ch.position.x = i * spacing;
  });
  const panelWidth = (left.children.length - 1) * spacing + 0.085;
  const leftOpen = cx - winW / 2 + 0.03;
  const leftClosed = cx - panelWidth - 0.01;
  const rightOpen = cx + winW / 2 - 0.03 - panelWidth;
  const rightClosed = cx + 0.01;
  left.position.set(THREE.MathUtils.lerp(leftClosed, leftOpen, t), cy, backZ + 0.11);
  right.position.set(THREE.MathUtils.lerp(rightClosed, rightOpen, t), cy, backZ + 0.11);
}

function setButtonLed(key, on) {
  const btn = anim.buttons.find((b) => b.key === key);
  if (!btn) return;
  const colors = {
    robot: '#6ee0ff',
    light: '#ffe08a',
    curtain: '#d2b0ff',
    weather: '#8affc1',
  };
  btn.ledMat.emissive.set(colors[key] || '#6ee0ff');
  btn.ledMat.emissiveIntensity = on ? 1.3 : 0.18;
}

function updateButtons() {
  setButtonLed('robot', state.robotMode !== 'idle');
  setButtonLed('light', state.lightsOn);
  setButtonLed('curtain', state.curtainTarget > 0.5);
  setButtonLed('weather', true);
  anim.buttons.forEach((b) => {
    const active = (b.key === 'robot' && state.robotMode !== 'idle')
      || (b.key === 'light' && state.lightsOn)
      || (b.key === 'curtain' && state.curtainTarget > 0.5)
      || (b.key === 'weather');
    b.cap.position.y = active && b.key !== 'weather' ? 0.01 : 0.02;
  });
}

function dimFactor() {
  return state.lightMix;
}

function applyMaterialsDim(dt) {
  const target = state.lightsOn ? 1 : 0;
  state.lightMix = THREE.MathUtils.damp(state.lightMix, target, 6, dt);
  const m = state.lightMix;
  dimmables.forEach((d) => {
    if (!d.color) return;
    if (d.kind === 'graphic') {
      const f = 0.18 + 0.82 * m;
      d.mat.color.copy(d.color).multiplyScalar(f);
    } else {
      const f = 0.22 + 0.78 * m;
      d.mat.color.copy(d.color).multiplyScalar(f);
    }
  });
  glowMats.forEach((g) => {
    g.mat.emissiveIntensity = g.intensity * m;
  });
  if (coveWarm) coveWarm.intensity = 0.85 * m;
  if (coveCool) coveCool.intensity = 0.5 * m;
  if (lampLight) lampLight.intensity = 1.6 * m;
  if (cabinetLight) cabinetLight.intensity = 0.7 * m;
}

const WEATHER_PALETTE = {
  sunny: {
    top: '#5aa8ff',
    mid: '#b9deff',
    bot: '#f3f7ff',
    sun: [ -6.4, 5.8, -5.2 ],
    sunColor: '#fff4d2',
    sunInt: 1.35,
    hemiSky: '#cfe8ff',
    hemiGround: '#3a3228',
    hemiInt: 0.55,
    moon: false,
    rain: false,
    snow: false,
    tyndall: 0.08,
    windowFill: 0.45,
  },
  rain: {
    top: '#5a6a7a',
    mid: '#8a9aaa',
    bot: '#c5ced4',
    sun: [ -4.5, 6.5, -4.0 ],
    sunColor: '#d5dbe2',
    sunInt: 0.35,
    hemiSky: '#9aa8b4',
    hemiGround: '#2a2a2c',
    hemiInt: 0.4,
    moon: false,
    rain: true,
    snow: false,
    tyndall: 0,
    windowFill: 0.2,
  },
  dusk: {
    top: '#3a1a58',
    mid: '#c45a40',
    bot: '#ffb070',
    sun: [ -8.2, 0.85, -2.6 ],
    sunColor: '#ff9a48',
    sunInt: 2.15,
    hemiSky: '#e8a070',
    hemiGround: '#3a2018',
    hemiInt: 0.32,
    moon: false,
    rain: false,
    snow: false,
    tyndall: 0.85,
    windowFill: 0.28,
  },
  night: {
    top: '#070b18',
    mid: '#152044',
    bot: '#243056',
    sun: [ -6, 8, -5 ],
    sunColor: '#8899bb',
    sunInt: 0,
    hemiSky: '#1a2848',
    hemiGround: '#101014',
    hemiInt: 0.22,
    moon: true,
    rain: false,
    snow: false,
    tyndall: 0,
    windowFill: 0.08,
  },
  snow: {
    top: '#9aa8b8',
    mid: '#d5dde6',
    bot: '#eef2f6',
    sun: [ -5, 6.5, -4.5 ],
    sunColor: '#eef2f6',
    sunInt: 0.45,
    hemiSky: '#dfe6ee',
    hemiGround: '#3a3a40',
    hemiInt: 0.5,
    moon: false,
    rain: false,
    snow: true,
    tyndall: 0,
    windowFill: 0.25,
  },
};

function applyWeather(dt) {
  const pal = WEATHER_PALETTE[state.weather];
  skyUniforms.topColor.value.lerp(tmp.c.set(pal.top), 1 - Math.exp(-dt * 2.5));
  skyUniforms.midColor.value.lerp(tmp.c.set(pal.mid), 1 - Math.exp(-dt * 2.5));
  skyUniforms.botColor.value.lerp(tmp.c.set(pal.bot), 1 - Math.exp(-dt * 2.5));
  hemi.color.lerp(tmp.c.set(pal.hemiSky), 1 - Math.exp(-dt * 2.5));
  hemi.groundColor.lerp(tmp.c.set(pal.hemiGround), 1 - Math.exp(-dt * 2.5));
  hemi.intensity = THREE.MathUtils.damp(hemi.intensity, pal.hemiInt, 3, dt);

  const curtainBlock = THREE.MathUtils.smoothstep(state.curtain, 0.15, 0.85);
  const sunInt = pal.sunInt * curtainBlock;
  sunLight.color.lerp(tmp.c.set(pal.sunColor), 1 - Math.exp(-dt * 2));
  sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, sunInt, 3, dt);
  sunLight.position.lerp(tmp.v.set(pal.sun[0], pal.sun[1], pal.sun[2]), 1 - Math.exp(-dt * 2));
  sunLight.castShadow = sunInt > 0.08;
  windowFill.intensity = THREE.MathUtils.damp(windowFill.intensity, pal.windowFill * curtainBlock, 3, dt);

  if (anim.sun) {
    anim.sun.position.set(pal.sun[0] * 0.85, pal.sun[1] * 0.7 + 1.2, pal.sun[2] * 0.7);
    anim.sun.visible = pal.sunInt > 0.2 && (state.weather === 'sunny' || state.weather === 'dusk');
    anim.sun.material.emissiveIntensity = state.weather === 'dusk' ? 5 : 3.5;
    anim.sun.scale.setScalar(state.weather === 'dusk' ? 1.25 : 1);
  }
  if (anim.moon) {
    anim.moon.visible = !!pal.moon;
    anim.moon.position.set(2.4, 3.15, -5.2);
    moonLight.position.copy(anim.moon.position);
    moonLight.intensity = pal.moon ? 0.45 : 0;
  }

  const rainOn = pal.rain ? 1 : 0;
  const snowOn = pal.snow ? 1 : 0;
  if (anim.rain) {
    anim.rain.material.opacity = THREE.MathUtils.damp(anim.rain.material.opacity, rainOn * 0.85, 4, dt);
    anim.rain.visible = anim.rain.material.opacity > 0.02;
  }
  if (anim.snow) {
    anim.snow.material.opacity = THREE.MathUtils.damp(anim.snow.material.opacity, snowOn * 0.9, 4, dt);
    anim.snow.visible = anim.snow.material.opacity > 0.02;
  }
  anim.droplets.forEach((d) => {
    d.visible = pal.rain;
    d.material.opacity = pal.rain ? 0.55 : 0;
  });
  anim.streaks.forEach((s) => {
    s.visible = pal.rain;
  });
  const puddleT = pal.rain ? 0.72 : 0;
  if (wetGround) wetGround.material.opacity = THREE.MathUtils.damp(wetGround.material.opacity, puddleT * 0.55, 2, dt);
  anim.puddles.forEach((p) => {
    p.material.opacity = THREE.MathUtils.damp(p.material.opacity, puddleT, 2, dt);
  });
  const nightGlow = state.weather === 'night' || state.weather === 'dusk' ? (state.weather === 'night' ? 1.1 : 0.45) : 0;
  anim.cityWindows.forEach((m) => {
    m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, nightGlow, 3, dt);
  });

  const beamAmt = pal.tyndall * curtainBlock;
  anim.tyndall.forEach((beam, i) => {
    beam.position.set(-1.6 + i * 0.18, 1.35, -2.35);
    beam.rotation.set(0.15, 0.7, 0.55 + i * 0.04);
    beam.material.opacity = beamAmt * (0.18 - i * 0.03);
    beam.material.color.set(state.weather === 'dusk' ? '#ffd2a0' : '#fff3d0');
    beam.visible = beam.material.opacity > 0.01;
  });
}

function animateWeatherFX(dt) {
  if (state.weather === 'rain' && anim.rain) {
    const pos = anim.rain.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * (5.5 + (i % 7) * 0.3);
      if (y < 0) y = 3.2;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
    anim.droplets.forEach((d, i) => {
      d.position.y -= d.userData.speed * dt * 0.25;
      if (d.position.y < d.userData.minY) d.position.y = d.userData.maxY;
    });
    anim.streaks.forEach((s) => {
      s.position.y -= s.userData.speed * dt;
      if (s.position.y < s.userData.minY) s.position.y = s.userData.maxY;
    });
  }
  if (state.weather === 'snow' && anim.snow) {
    const pos = anim.snow.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * 0.35;
      let x = pos.getX(i) + Math.sin(y * 2 + i) * dt * 0.08;
      if (y < 0) {
        y = 3.2;
        x = (mulberry(i + ((Date.now() / 1000) | 0)) - 0.5) * 5.2;
      }
      pos.setY(i, y);
      pos.setX(i, x);
    }
    pos.needsUpdate = true;
  }
}

function paintScreen(t) {
  const { ctx, canvas, tex } = anim.screen;
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#102040');
  g.addColorStop(1, '#1a1030');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i++) {
    const x = ((i * 140 + t * 40) % (w + 80)) - 40;
    ctx.fillStyle = `hsla(${200 + i * 8},80%,65%,0.18)`;
    ctx.beginPath();
    ctx.ellipse(x, h * 0.55 + Math.sin(t * 0.8 + i) * 40, 50, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7dffb3';
  ctx.font = '600 28px ui-monospace, Menlo, monospace';
  const lines = [
    'const flock = new BoidSystem(240);',
    'flock.align = 1.0; flock.cohere = 0.8;',
    'renderer.render(scene, camera);',
    `frame  ${String((t * 60) | 0).padStart(6, '0')}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, 36, 70 + i * 36));
  ctx.fillStyle = '#e8f6ff';
  ctx.font = '700 48px "PingFang SC",sans-serif';
  ctx.fillText('NIGHT RAID  //  03', 36, h - 60);
  tex.needsUpdate = true;
}

function paintPixel(t) {
  const { ctx, canvas, tex } = anim.pixel;
  if (!ctx) return;
  const n = 16;
  const s = canvas.width / n;
  ctx.fillStyle = '#080808';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const cx = x - 7.5;
      const cy = y - 7.5;
      const wave = Math.sin(Math.sqrt(cx * cx + cy * cy) * 0.7 - t * 3);
      if (wave > 0.15) {
        const hue = (t * 60 + x * 12 + y * 8) % 360;
        ctx.fillStyle = `hsl(${hue},90%,60%)`;
        ctx.fillRect(x * s + 1, y * s + 1, s - 2, s - 2);
      }
    }
  }
  tex.needsUpdate = true;
}

function updateRGB(t) {
  anim.rgb.forEach((mat, i) => {
    const c = new THREE.Color().setHSL((t * 0.12 + i * 0.15) % 1, 0.85, 0.55);
    mat.emissive.copy(c);
  });
}

function startRobot() {
  if (state.robotMode !== 'idle') return;
  state.robotMode = 'cleaning';
  anim.robotState.mode = 'cleaning';
  anim.robotState.index = 0;
  anim.robotState.t = 0;
  updateButtons();
}

function updateRobot(dt) {
  const st = anim.robotState;
  const robot = anim.robot;
  if (!robot) return;
  const cleaning = st.mode !== 'idle';
  anim.brushes.forEach((b, i) => {
    if (cleaning) b.rotation.y += dt * (12 * (i === 0 ? 1 : -1));
  });
  if (!cleaning) return;
  const path = anim.path;
  if (st.index >= path.length - 1) {
    st.mode = 'idle';
    state.robotMode = 'idle';
    robot.position.set(path[path.length - 1].x, 0, path[path.length - 1].z);
    updateButtons();
    return;
  }
  const a = path[st.index];
  const b = path[st.index + 1];
  const dist = Math.hypot(b.x - a.x, b.z - a.z) || 0.001;
  const speed = b.last || b.dock || a.dock ? 0.35 : 0.55;
  st.t += (dt * speed) / dist;
  if (st.t >= 1) {
    st.t = 0;
    st.index += 1;
    if (st.index >= path.length - 1) {
      st.mode = 'idle';
      state.robotMode = 'idle';
      robot.position.set(path[path.length - 1].x, 0, path[path.length - 1].z);
      const last = path[path.length - 1];
      const prev = path[path.length - 2];
      robot.rotation.y = Math.atan2(last.x - prev.x, last.z - prev.z);
      updateButtons();
      return;
    }
  }
  const i = Math.min(st.index, path.length - 2);
  const p0 = path[i];
  const p1 = path[i + 1];
  const x = THREE.MathUtils.lerp(p0.x, p1.x, st.t);
  const z = THREE.MathUtils.lerp(p0.z, p1.z, st.t);
  robot.position.set(x, 0, z);
  const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
  robot.rotation.y = yaw;
}

function updateDrawers(dt) {
  anim.drawers.forEach((d, i) => {
    d.target = state.drawers[i] ? 0.28 : 0;
    d.open = THREE.MathUtils.damp(d.open, d.target, 8, dt);
    d.group.position.x = 0.02 + d.open;
  });
}

function onPointerDown(e) {
  pointer.down = true;
  pointer.sx = e.clientX;
  pointer.sy = e.clientY;
  renderer.domElement.classList.add('is-dragging');
}

function onPointerUp(e) {
  renderer.domElement.classList.remove('is-dragging');
  if (!pointer.down) return;
  pointer.down = false;
  const dx = e.clientX - pointer.sx;
  const dy = e.clientY - pointer.sy;
  if (Math.hypot(dx, dy) > 6) return;
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(interactives, true);
  if (!hits.length) return;
  let obj = hits[0].object;
  while (obj && !obj.userData.hit) obj = obj.parent;
  if (!obj) return;
  const hit = obj.userData.hit;
  if (hit.type === 'button') {
    if (hit.key === 'robot') startRobot();
    if (hit.key === 'light') state.lightsOn = !state.lightsOn;
    if (hit.key === 'curtain') state.curtainTarget = state.curtainTarget > 0.5 ? 0 : 1;
    if (hit.key === 'weather') {
      state.weatherIndex = (state.weatherIndex + 1) % WEATHERS.length;
      state.weather = WEATHERS[state.weatherIndex];
    }
    const btn = anim.buttons.find((b) => b.key === hit.key);
    if (btn) {
      btn.cap.position.y = 0.005;
      setTimeout(() => updateButtons(), 120);
    }
    updateButtons();
  }
  if (hit.type === 'drawer') {
    state.drawers[hit.index] = !state.drawers[hit.index];
  }
}

function init() {
  const canvas = document.getElementById('view');
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x090a0c, 1);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.08, 80);
  camera.position.set(3.55, 5.55, 8.35);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.55;

  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.target.set(0.05, 0.85, 0.25);
  controls.minDistance = 3.2;
  controls.maxDistance = 16;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();

  clock = new THREE.Clock();
  buildTextures();

  const root = new THREE.Group();
  scene.add(root);
  buildBase(root);
  const room = buildRoom(root);
  buildSkyAndCity(root, room);
  buildLiving(root, room.B);
  buildGaming(root, room.B);
  buildRobot(root, room.B);
  buildLights(root, room);
  applyCurtainPose(1);
  updateButtons();
  applyWeather(1);

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('resize', onResize);
  canvas.__den = {
    state,
    startRobot,
    setWeather(name) {
      const i = WEATHERS.indexOf(name);
      if (i >= 0) {
        state.weatherIndex = i;
        state.weather = name;
      }
    },
    setLights(on) { state.lightsOn = !!on; updateButtons(); },
    setCurtain(open) { state.curtainTarget = open ? 1 : 0; updateButtons(); },
    camera,
    controls,
  };
  renderer.setAnimationLoop(tick);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  controls.update();
  state.curtain = THREE.MathUtils.damp(state.curtain, state.curtainTarget, 3.2, dt);
  applyCurtainPose(state.curtain);
  applyMaterialsDim(dt);
  applyWeather(dt);
  animateWeatherFX(dt);
  updateRobot(dt);
  updateDrawers(dt);
  if (state.lightMix > 0.05) {
    paintScreen(t);
    paintPixel(t);
    updateRGB(t);
    anim.fans.forEach((f) => { f.rotation.z += dt * 4 * state.lightMix; });
  }
  renderer.render(scene, camera);
}

init();
